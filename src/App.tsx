import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GameHud,
  MobileHudFooter,
  MobileHudHeader,
  MobileStageOverlay,
} from './components/GameHud';
import { LoadingScreen } from './components/LoadingScreen';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ScrapHangar } from './components/ScrapHangar';
import { ContinueModal, HighScoresModal, PauseModal, RunEndModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { detectIsIOS, detectIsStandalone } from './hooks/usePWAInstall';
import {
  getArtLoadProgress,
  isArtAssetsReady,
  preloadAllArtAssets,
  subscribeArtLoadProgress,
  type ArtLoadProgress,
} from './game/artAssets';
import { PLAYFIELD_HEIGHT, PLAYFIELD_WIDTH, STAGES } from './game/constants';
import { StarXEngine } from './game/engine';
import {
  createInitialUpgrades,
  insertHighScore,
  loadHighScores,
  MAX_ARCADE_LIVES,
  saveHighScores,
} from './game/rules';
import type {
  Difficulty,
  GamepadUiCommand,
  HighScoreEntry,
  HudSnapshot,
  RunSummary,
  ShopItemId,
  UpgradeState,
  WeaponId,
} from './game/types';

const DIFFICULTY_ORDER: Difficulty[] = ['cadet', 'arcade', 'ace'];

function moveGamepadFocus(menuName: string, delta: number): HTMLButtonElement | null {
  const root = document.querySelector(`[data-gamepad-menu="${menuName}"]`);
  if (!root) return null;
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
  if (buttons.length === 0) return null;
  const activeIdx = buttons.indexOf(document.activeElement as HTMLButtonElement);
  const nextIdx =
    activeIdx < 0
      ? delta >= 0
        ? 0
        : buttons.length - 1
      : (activeIdx + delta + buttons.length) % buttons.length;
  const target = buttons[nextIdx];
  target.focus();
  target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  return target;
}

function clickFocusedMenuButton(menuName: string): boolean {
  const root = document.querySelector(`[data-gamepad-menu="${menuName}"]`);
  if (!root) return false;
  const active = document.activeElement;
  if (active instanceof HTMLButtonElement && !active.disabled && root.contains(active)) {
    active.click();
    return true;
  }
  return false;
}

function makeDefaultHud(highScore: number): HudSnapshot {
  return {
    phase: 'title',
    difficulty: 'arcade',
    loop: 1,
    stageNumber: 1,
    stageName: STAGES[0].name,
    biome: STAGES[0].biome,
    waveNumber: 1,
    totalWaves: STAGES[0].wavesCount,
    score: 0,
    highScore,
    scrap: 0,
    combo: 0,
    multiplier: 1,
    overdrive: 0,
    overdriveActive: false,
    hull: 4,
    maxHull: 4,
    shield: 1,
    maxShield: 1,
    lives: 1,
    maxLives: MAX_ARCADE_LIVES,
    coinsUsed: 1,
    continueCountdown: 0,
    empBombs: 3,
    maxEmpBombs: 5,
    activeWeapon: 'vulcan',
    weapons: { vulcan: 1, plasma: 0, wave: 0, missiles: 0 },
    wingmen: 0,
    shieldTier: 1,
    magnetTier: 1,
    autoFire: true,
    muted: false,
    musicMuted: false,
    gamepadConnected: false,
    bossWarning: false,
    bossWarningText: '',
    bossActive: false,
    bossName: '',
    bossTitle: '',
    bossHpRatio: 0,
    bossPhase: 1,
    stageBanner: '',
    powerSurgeTimer: 0,
    lastClearBonus: null,
  };
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 639px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function isEmbeddedInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

function useFullscreen(): {
  isFullscreen: boolean;
  isTheaterMode: boolean;
  fullscreenNotice: string | null;
  toggleFullscreen: () => void;
} {
  const [nativeFullscreen, setNativeFullscreen] = useState<boolean>(() =>
    Boolean(getFullscreenElement())
  );
  const [theaterMode, setTheaterMode] = useState<boolean>(false);
  const [fullscreenNotice, setFullscreenNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setFullscreenNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setFullscreenNotice(null);
      noticeTimerRef.current = null;
    }, 3800);
  }, []);

  useEffect(() => {
    const sync = () => {
      const active = Boolean(getFullscreenElement());
      setNativeFullscreen(active);
      if (active) {
        setTheaterMode(false);
        setFullscreenNotice(null);
      }
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync as EventListener);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync as EventListener);
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const activateTheaterFallback = useCallback(() => {
    setTheaterMode((prev) => {
      const next = !prev;
      if (next) {
        if (isEmbeddedInIframe()) {
          showNotice('THEATER MODE · OPEN APP IN NEW TAB FOR TRUE FULLSCREEN');
        } else if (detectIsIOS() && !detectIsStandalone()) {
          showNotice('FOR IPHONE FULLSCREEN: SAFARI SHARE → ADD TO HOME SCREEN');
        } else {
          showNotice('THEATER MODE · BROWSER BLOCKED NATIVE FULLSCREEN');
        }
      } else {
        setFullscreenNotice(null);
      }
      return next;
    });
  }, [showNotice]);

  const toggleFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenEnabled?: boolean;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    if (getFullscreenElement()) {
      try {
        if (document.exitFullscreen) {
          void document.exitFullscreen().catch(() => {});
        } else if (doc.webkitExitFullscreen) {
          void Promise.resolve(doc.webkitExitFullscreen()).catch(() => {});
        }
      } catch {
        // Ignore exit error
      }
      return;
    }

    if (theaterMode) {
      setTheaterMode(false);
      setFullscreenNotice(null);
      return;
    }

    const nativeAllowed =
      typeof document.fullscreenEnabled === 'boolean'
        ? document.fullscreenEnabled
        : doc.webkitFullscreenEnabled === true;

    if (!nativeAllowed) {
      activateTheaterFallback();
      return;
    }

    try {
      if (root.requestFullscreen) {
        void root
          .requestFullscreen()
          .then(() => {
            if (!getFullscreenElement()) {
              activateTheaterFallback();
            }
          })
          .catch(() => {
            activateTheaterFallback();
          });
      } else if (root.webkitRequestFullscreen) {
        void Promise.resolve(root.webkitRequestFullscreen())
          .then(() => {
            window.setTimeout(() => {
              if (!getFullscreenElement()) {
                activateTheaterFallback();
              }
            }, 120);
          })
          .catch(() => {
            activateTheaterFallback();
          });
      } else {
        activateTheaterFallback();
      }
    } catch {
      activateTheaterFallback();
    }
  }, [activateTheaterFallback, theaterMode]);

  return {
    isFullscreen: nativeFullscreen || theaterMode,
    isTheaterMode: theaterMode,
    fullscreenNotice,
    toggleFullscreen,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StarXEngine | null>(null);
  const isMobile = useIsMobileViewport();
  const { isFullscreen, isTheaterMode, fullscreenNotice, toggleFullscreen } = useFullscreen();

  const [highScores, setHighScores] = useState<HighScoreEntry[]>(() => loadHighScores());
  const [loadProgress, setLoadProgress] = useState<ArtLoadProgress>(() => getArtLoadProgress());
  const [assetsReady, setAssetsReady] = useState<boolean>(() => isArtAssetsReady());
  const [hud, setHud] = useState<HudSnapshot>(() =>
    makeDefaultHud(loadHighScores()[0]?.score ?? 0)
  );
  const [upgrades, setUpgrades] = useState<UpgradeState>(() => createInitialUpgrades('arcade'));
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [showHighScores, setShowHighScores] = useState(false);

  const onHudUpdateRef = useRef<(snap: HudSnapshot) => void>(() => {});
  const onRunEndRef = useRef<(sum: RunSummary) => void>(() => {});
  const onGamepadUiCommandRef = useRef<(cmd: GamepadUiCommand) => void>(() => {});
  const onToggleFullscreenRef = useRef<() => void>(() => {});
  const lastUpgradesVersionRef = useRef<number>(-1);

  onToggleFullscreenRef.current = toggleFullscreen;

  onHudUpdateRef.current = (snap: HudSnapshot) => {
    setHud(snap);
    const engine = engineRef.current;
    if (engine) {
      const nextVer = engine.getUpgradesVersion();
      if (nextVer !== lastUpgradesVersionRef.current) {
        lastUpgradesVersionRef.current = nextVer;
        const upg = engine.getUpgrades();
        setUpgrades({
          ...upg,
          weapons: { ...upg.weapons },
        });
      }
    }
  };

  onRunEndRef.current = (summary: RunSummary) => {
    setRunSummary(summary);
  };

  onGamepadUiCommandRef.current = (cmd: GamepadUiCommand) => {
    const engine = engineRef.current;
    if (!engine) return;

    if (showHighScores) {
      if (cmd === 'cancel' || cmd === 'confirm' || cmd === 'highScores' || cmd === 'start') {
        setShowHighScores(false);
      }
      return;
    }

    const phase = engine.getPhase();
    if (phase === 'title') {
      if (cmd === 'navLeft' || cmd === 'navRight') {
        const curIdx = DIFFICULTY_ORDER.indexOf(hud.difficulty);
        const nextIdx =
          (curIdx + (cmd === 'navRight' ? 1 : -1) + DIFFICULTY_ORDER.length) %
          DIFFICULTY_ORDER.length;
        engine.setDifficulty(DIFFICULTY_ORDER[nextIdx]);
      } else if (cmd === 'start' || cmd === 'confirm') {
        setShowHighScores(false);
        setRunSummary(null);
        engine.startNewRun();
      } else if (cmd === 'highScores') {
        setShowHighScores(true);
      }
    } else if (phase === 'continue') {
      if (cmd === 'confirm' || cmd === 'start') {
        engine.insertCoin();
      } else if (cmd === 'cancel') {
        engine.declineContinue();
      }
    } else if (phase === 'paused') {
      if (cmd === 'start' || cmd === 'cancel') {
        engine.resume();
      } else if (cmd === 'navUp' || cmd === 'navLeft') {
        moveGamepadFocus('pause', -1);
      } else if (cmd === 'navDown' || cmd === 'navRight') {
        moveGamepadFocus('pause', 1);
      } else if (cmd === 'confirm') {
        if (!clickFocusedMenuButton('pause')) {
          engine.resume();
        }
      }
    } else if (phase === 'shop') {
      if (cmd === 'start') {
        setRunSummary(null);
        engine.launchNextStage();
      } else if (cmd === 'navUp' || cmd === 'navLeft') {
        moveGamepadFocus('shop', -1);
      } else if (cmd === 'navDown' || cmd === 'navRight') {
        moveGamepadFocus('shop', 1);
      } else if (cmd === 'confirm') {
        if (!clickFocusedMenuButton('shop')) {
          moveGamepadFocus('shop', 1);
        }
      }
    } else if (phase === 'gameover' || phase === 'victory') {
      if (cmd === 'start') {
        setRunSummary(null);
        engine.startNewRun();
      } else if (cmd === 'cancel') {
        setRunSummary(null);
        engine.goToTitle();
      } else if (cmd === 'navUp' || cmd === 'navLeft') {
        moveGamepadFocus('runend', -1);
      } else if (cmd === 'navDown' || cmd === 'navRight') {
        moveGamepadFocus('runend', 1);
      } else if (cmd === 'confirm') {
        if (!clickFocusedMenuButton('runend')) {
          setRunSummary(null);
          engine.startNewRun();
        }
      }
    }
  };

  // Preload all 29 high-detail art assets before mounting the engine or showing the title screen
  useEffect(() => {
    if (isArtAssetsReady()) {
      setAssetsReady(true);
      setLoadProgress(getArtLoadProgress());
      return;
    }

    document.body.dataset.state = 'loading';
    const unsubscribe = subscribeArtLoadProgress((progress) => {
      setLoadProgress(progress);
    });

    let active = true;
    void preloadAllArtAssets().then(() => {
      if (active) {
        setAssetsReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Mount canvas engine exactly once after all art assets finish preloading
  useEffect(() => {
    if (!assetsReady) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    document.body.dataset.state = 'title';
    document.body.dataset.stage = '1';
    document.body.dataset.biome = 'jungle';
    document.body.dataset.gamepad = 'none';

    const engine = new StarXEngine(canvas, {
      onHudUpdate: (snap) => onHudUpdateRef.current(snap),
      onRunEnd: (sum) => onRunEndRef.current(sum),
      onGamepadUiCommand: (cmd) => onGamepadUiCommandRef.current(cmd),
    });
    engineRef.current = engine;
    engine.startLoop();

    // Support ?autostart=1, ?stage=1..5, ?boss=1, ?shop=1, and ?continue=1 query parameters
    const params = new URLSearchParams(window.location.search);
    if (params.get('continue') === '1') {
      const stageParam = Number(params.get('stage') || '1');
      const stage = Number.isFinite(stageParam) ? Math.max(1, Math.min(5, stageParam)) : 1;
      engine.openContinueForStage(stage);
    } else if (params.get('shop') === '1') {
      engine.openShopForStage(1, 720);
    } else if (params.get('autostart') === '1') {
      const stageParam = Number(params.get('stage') || '1');
      const stage = Number.isFinite(stageParam) ? Math.max(1, Math.min(5, stageParam)) : 1;
      engine.startNewRun('arcade', stage);
      if (params.get('boss') === '1') {
        engine.spawnStageBossNow();
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
      ) {
        e.preventDefault();
      }
      if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        onToggleFullscreenRef.current();
        return;
      }
      engine.handleKeyDown(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engine.handleKeyUp(e.code);
    };
    const onBlur = () => {
      engine.clearInputs();
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        engine.clearInputs();
      } else {
        engine.unlockAudio(false);
      }
    };
    const onPageShow = () => {
      engine.unlockAudio(false);
    };
    const onUnlockGesture = () => {
      engine.unlockAudio(true);
    };
    const onGamepadChange = () => {
      engine.syncGamepadConnection();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('mousedown', onUnlockGesture, { capture: true, passive: true });
    window.addEventListener('mouseup', onUnlockGesture, { capture: true, passive: true });
    window.addEventListener('touchend', onUnlockGesture, { capture: true, passive: true });
    window.addEventListener('click', onUnlockGesture, { capture: true, passive: true });
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('gamepadconnected', onGamepadChange);
    window.addEventListener('gamepaddisconnected', onGamepadChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    engine.syncGamepadConnection();

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('mousedown', onUnlockGesture, { capture: true });
      window.removeEventListener('mouseup', onUnlockGesture, { capture: true });
      window.removeEventListener('touchend', onUnlockGesture, { capture: true });
      window.removeEventListener('click', onUnlockGesture, { capture: true });
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('gamepadconnected', onGamepadChange);
      window.removeEventListener('gamepaddisconnected', onGamepadChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      engine.destroy();
      engineRef.current = null;
    };
  }, [assetsReady]);

  const handleSelectDifficulty = useCallback((d: Difficulty) => {
    engineRef.current?.setDifficulty(d);
  }, []);

  const handleStart = useCallback(() => {
    setShowHighScores(false);
    setRunSummary(null);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    engineRef.current?.startNewRun();
  }, []);

  const handleSelectWeapon = useCallback((w: WeaponId) => {
    engineRef.current?.selectWeapon(w);
  }, []);

  const handleTriggerEmp = useCallback(() => {
    engineRef.current?.triggerEmp();
  }, []);

  const handleInsertCoin = useCallback(() => {
    engineRef.current?.insertCoin();
  }, []);

  const handleDeclineContinue = useCallback(() => {
    engineRef.current?.declineContinue();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleToggleMusicMute = useCallback(() => {
    engineRef.current?.toggleMusicMute();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleRestart = useCallback(() => {
    setRunSummary(null);
    engineRef.current?.startNewRun();
  }, []);

  const handleGoTitle = useCallback(() => {
    setRunSummary(null);
    engineRef.current?.goToTitle();
  }, []);

  const handleBuyShopItem = useCallback((item: ShopItemId) => {
    engineRef.current?.buyShopItem(item);
  }, []);

  const handleLaunchNextStage = useCallback(() => {
    setRunSummary(null);
    engineRef.current?.launchNextStage();
  }, []);

  const handleSaveInitials = useCallback(
    (initials: string) => {
      if (!runSummary) return;
      const updated = insertHighScore(highScores, {
        initials,
        score: runSummary.score,
        stageReached: runSummary.stageReached,
        loop: runSummary.loop,
        weapon: runSummary.favoriteWeapon,
        difficulty: runSummary.difficulty,
        date: new Date().toISOString().slice(0, 10),
      });
      setHighScores(updated);
      saveHighScores(updated);
    },
    [highScores, runSummary]
  );

  const showHud =
    assetsReady &&
    (hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'continue');
  const useStackedMobileHud = isMobile && showHud;

  return (
    <main
      data-theater={isTheaterMode ? 'true' : 'false'}
      className={`app-shell relative w-full overflow-hidden flex ${
        isTheaterMode ? 'bg-black' : 'bg-[#050814]'
      } ${useStackedMobileHud ? 'flex-col' : 'items-center justify-center'}`}
    >
      {/* Subtle 16-bit Arcade Flank Atmosphere on Widescreen Desktops (hidden on Title & Theater Mode) */}
      {hud.phase !== 'title' && !isTheaterMode && (
        <div
          className="hidden lg:flex fixed left-5 top-1/2 -translate-y-1/2 flex-col gap-3 w-48 pointer-events-none select-none opacity-85"
          aria-hidden="true"
        >
        <div className="border-2 border-slate-800 bg-[#080E22]/90 p-3">
          <div className="font-pixel text-[9px] text-cyan-300 mb-2">CAMPAIGN ROUTE</div>
          <ol className="space-y-1.5 text-xs font-semibold">
            {STAGES.map((st) => {
              const current = hud.stageNumber === st.stageNumber && hud.phase !== 'title';
              const cleared = hud.stageNumber > st.stageNumber && hud.phase !== 'title';
              return (
                <li
                  key={st.stageNumber}
                  className={`flex items-center justify-between ${
                    current
                      ? 'text-amber-300'
                      : cleared
                        ? 'text-emerald-400'
                        : 'text-slate-400'
                  }`}
                >
                  <span>
                    {st.stageNumber}. {st.name}
                  </span>
                  {current && <span className="font-pixel text-[8px]">NOW</span>}
                </li>
              );
            })}
          </ol>
        </div>
        </div>
      )}

      {hud.phase !== 'title' && !isTheaterMode && (
        <div
          className="hidden lg:flex fixed right-5 top-1/2 -translate-y-1/2 flex-col gap-3 w-48 pointer-events-none select-none opacity-85"
          aria-hidden="true"
        >
        <div className="border-2 border-slate-800 bg-[#080E22]/90 p-3 space-y-2 text-xs">
          <div className="font-pixel text-[9px] text-amber-300">
            {hud.gamepadConnected ? 'JOYPAD CONTROLS' : 'FLIGHT CONTROLS'}
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Move</span>
            <span className="font-pixel text-[9px] text-white">
              {hud.gamepadConnected ? 'STICK / D-PAD' : 'WASD / ARROWS'}
            </span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Focus Core</span>
            <span className="font-pixel text-[9px] text-cyan-300">
              {hud.gamepadConnected ? 'LT / X' : 'SHIFT'}
            </span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Weapons</span>
            <span className="font-pixel text-[9px] text-amber-300">
              {hud.gamepadConnected ? 'LB · RB' : '1–4 / Q E'}
            </span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>EMP Nova</span>
            <span className="font-pixel text-[9px] text-cyan-300">
              {hud.gamepadConnected ? 'B / Y' : 'X / R-CLICK'}
            </span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Insert Coin</span>
            <span className="font-pixel text-[9px] text-amber-300">
              {hud.gamepadConnected ? 'SELECT' : 'C / 5'}
            </span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Pause</span>
            <span className="font-pixel text-[9px] text-white">
              {hud.gamepadConnected ? 'START' : 'P / ESC'}
            </span>
          </div>
          {!hud.gamepadConnected && (
            <div className="flex justify-between text-slate-300">
              <span>Fullscreen</span>
              <span className="font-pixel text-[9px] text-cyan-300">F</span>
            </div>
          )}
          </div>
        </div>
      )}

      {/* Mobile Non-Overlapping Top Header (keeps score & boss bar strictly above playfield) */}
      {useStackedMobileHud ? (
        <MobileHudHeader
          hud={hud}
          isFullscreen={isFullscreen}
          onInsertCoin={handleInsertCoin}
          onToggleMute={handleToggleMute}
          onToggleMusicMute={handleToggleMusicMute}
          onToggleFullscreen={toggleFullscreen}
          onTogglePause={handleTogglePause}
          onRestart={handleRestart}
        />
      ) : null}

      {/* Isolated Crisp 3:4 16-Bit Arcade Playfield Canvas */}
      <div
        className={`playfield-stage relative w-full flex items-center justify-center ${
          useStackedMobileHud ? 'playfield-stage-mobile' : 'h-full'
        }`}
        onPointerDown={(e) => {
          if (e.button === 2) {
            engineRef.current?.triggerEmp();
            return;
          }
          if (!e.isPrimary) return;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Synthetic or unsupported pointer capture
          }
          engineRef.current?.setPointerPosition(e.clientX, e.clientY, true, e.pointerType);
        }}
        onPointerMove={(e) => {
          if (!e.isPrimary) return;
          if (e.buttons > 0 || e.pointerType === 'touch') {
            engineRef.current?.setPointerPosition(e.clientX, e.clientY, true, e.pointerType);
          }
        }}
        onPointerUp={(e) => {
          if (!e.isPrimary) return;
          engineRef.current?.setPointerPosition(0, 0, false, e.pointerType);
        }}
        onPointerCancel={(e) => {
          if (!e.isPrimary) return;
          engineRef.current?.setPointerPosition(0, 0, false, e.pointerType);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
        }}
      >
        <div
          className={`playfield-frame relative ${
            isTheaterMode
              ? 'ring-0 shadow-none'
              : 'ring-2 ring-cyan-500/35 shadow-[0_0_60px_rgba(6,182,212,0.18)]'
          }`}
        >
          <canvas
            ref={canvasRef}
            width={PLAYFIELD_WIDTH}
            height={PLAYFIELD_HEIGHT}
            data-testid="game-canvas"
            className="block w-full h-full pixelated"
          />
          {useStackedMobileHud ? <MobileStageOverlay hud={hud} /> : null}
        </div>
      </div>

      {/* Mobile Non-Overlapping Bottom Controls Dock */}
      {useStackedMobileHud ? (
        <MobileHudFooter
          hud={hud}
          onSelectWeapon={handleSelectWeapon}
          onTriggerEmp={handleTriggerEmp}
        />
      ) : null}

      {/* Preload Gate Overlay: keeps game hidden until every sprite & biome tile is ready */}
      {!assetsReady && <LoadingScreen progress={loadProgress} />}

      {/* Phase Overlays */}
      {assetsReady && hud.phase === 'title' && (
        <TitleScreen
          difficulty={hud.difficulty}
          highScore={highScores[0]?.score ?? 0}
          lives={hud.lives}
          maxLives={hud.maxLives}
          musicMuted={hud.musicMuted}
          isFullscreen={isFullscreen}
          gamepadConnected={hud.gamepadConnected}
          onSelectDifficulty={handleSelectDifficulty}
          onStart={handleStart}
          onInsertCoin={handleInsertCoin}
          onOpenHighScores={() => setShowHighScores(true)}
          onToggleMusicMute={handleToggleMusicMute}
          onToggleFullscreen={toggleFullscreen}
        />
      )}

      {showHud && !isMobile && (
        <GameHud
          hud={hud}
          isFullscreen={isFullscreen}
          onSelectWeapon={handleSelectWeapon}
          onTriggerEmp={handleTriggerEmp}
          onInsertCoin={handleInsertCoin}
          onToggleMute={handleToggleMute}
          onToggleMusicMute={handleToggleMusicMute}
          onToggleFullscreen={toggleFullscreen}
          onTogglePause={handleTogglePause}
          onRestart={handleRestart}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          stageNumber={hud.stageNumber}
          stageName={hud.stageName}
          onResume={() => engineRef.current?.resume()}
          onRestart={handleRestart}
          onTitle={handleGoTitle}
        />
      )}

      {hud.phase === 'continue' && (
        <ContinueModal
          countdown={hud.continueCountdown}
          stageNumber={hud.stageNumber}
          stageName={hud.stageName}
          coinsUsed={hud.coinsUsed}
          gamepadConnected={hud.gamepadConnected}
          onInsertCoin={handleInsertCoin}
          onEndRun={handleDeclineContinue}
        />
      )}

      {hud.phase === 'shop' && (
        <ScrapHangar
          hud={hud}
          upgrades={upgrades}
          onBuy={handleBuyShopItem}
          onLaunchNext={handleLaunchNextStage}
        />
      )}

      {(hud.phase === 'gameover' || hud.phase === 'victory') && runSummary && (
        <RunEndModal
          summary={runSummary}
          onSaveInitials={handleSaveInitials}
          onPlayAgain={handleRestart}
          onLoop2={hud.phase === 'victory' ? handleLaunchNextStage : undefined}
          onTitle={handleGoTitle}
        />
      )}

      {showHighScores && (
        <HighScoresModal
          entries={highScores}
          onClose={() => setShowHighScores(false)}
        />
      )}

      {fullscreenNotice && (
        <div
          role="status"
          aria-live="polite"
          data-testid="fullscreen-notice"
          className="fixed bottom-12 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none max-w-[92vw] bg-[#080E22]/95 border-2 border-cyan-400/80 px-3 py-1.5 text-center shadow-[0_6px_24px_rgba(0,0,0,0.8)]"
        >
          <span className="font-pixel text-[8px] sm:text-[9px] text-cyan-200 tracking-wide">
            {fullscreenNotice}
          </span>
        </div>
      )}

      <OfflineIndicator />
    </main>
  );
}
