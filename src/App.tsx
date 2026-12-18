import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { ScrapHangar } from './components/ScrapHangar';
import { HighScoresModal, PauseModal, RunEndModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { PLAYFIELD_HEIGHT, PLAYFIELD_WIDTH, STAGES } from './game/constants';
import { StarXEngine } from './game/engine';
import {
  createInitialUpgrades,
  insertHighScore,
  loadHighScores,
  saveHighScores,
} from './game/rules';
import type {
  Difficulty,
  HighScoreEntry,
  HudSnapshot,
  RunSummary,
  ShopItemId,
  UpgradeState,
  WeaponId,
} from './game/types';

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

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StarXEngine | null>(null);

  const [highScores, setHighScores] = useState<HighScoreEntry[]>(() => loadHighScores());
  const [hud, setHud] = useState<HudSnapshot>(() =>
    makeDefaultHud(loadHighScores()[0]?.score ?? 0)
  );
  const [upgrades, setUpgrades] = useState<UpgradeState>(() => createInitialUpgrades('arcade'));
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [showHighScores, setShowHighScores] = useState(false);

  const onHudUpdateRef = useRef<(snap: HudSnapshot) => void>(() => {});
  const onRunEndRef = useRef<(sum: RunSummary) => void>(() => {});
  const lastUpgradesVersionRef = useRef<number>(-1);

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

  // Mount canvas engine exactly once; never tear down on HUD updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    document.body.dataset.state = 'title';
    document.body.dataset.stage = '1';
    document.body.dataset.biome = 'jungle';

    const engine = new StarXEngine(canvas, {
      onHudUpdate: (snap) => onHudUpdateRef.current(snap),
      onRunEnd: (sum) => onRunEndRef.current(sum),
    });
    engineRef.current = engine;
    engine.startLoop();

    // Support ?autostart=1, ?stage=1..5, ?boss=1, and ?shop=1 query parameters
    const params = new URLSearchParams(window.location.search);
    if (params.get('shop') === '1') {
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
      engine.handleKeyDown(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engine.handleKeyUp(e.code);
    };
    const onBlur = () => {
      engine.clearInputs();
    };
    const onVisibilityChange = () => {
      if (document.hidden) engine.clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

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

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#050814] flex items-center justify-center">
      {/* Subtle 16-bit Arcade Flank Atmosphere on Widescreen Desktops (hidden on Title for clean negative space) */}
      {hud.phase !== 'title' && (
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

      {hud.phase !== 'title' && (
        <div
          className="hidden lg:flex fixed right-5 top-1/2 -translate-y-1/2 flex-col gap-3 w-48 pointer-events-none select-none opacity-85"
          aria-hidden="true"
        >
        <div className="border-2 border-slate-800 bg-[#080E22]/90 p-3 space-y-2 text-xs">
          <div className="font-pixel text-[9px] text-amber-300">FLIGHT CONTROLS</div>
          <div className="flex justify-between text-slate-300">
            <span>Move</span>
            <span className="font-pixel text-[9px] text-white">WASD / ARROWS</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Focus Core</span>
            <span className="font-pixel text-[9px] text-cyan-300">SHIFT</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Weapons</span>
            <span className="font-pixel text-[9px] text-amber-300">1–4 / Q E</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>EMP Nova</span>
            <span className="font-pixel text-[9px] text-cyan-300">X / R-CLICK</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Pause</span>
            <span className="font-pixel text-[9px] text-white">P / ESC</span>
          </div>
          </div>
        </div>
      )}

      {/* Isolated Crisp 3:4 16-Bit Arcade Playfield Canvas */}
      <div className="relative h-full w-full flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={PLAYFIELD_WIDTH}
          height={PLAYFIELD_HEIGHT}
          data-testid="game-canvas"
          onPointerDown={(e) => {
            if (e.button === 2) {
              engineRef.current?.triggerEmp();
              return;
            }
            engineRef.current?.setPointerPosition(e.clientX, e.clientY, true);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') {
              engineRef.current?.setPointerPosition(e.clientX, e.clientY, true);
            }
          }}
          onPointerUp={() => {
            engineRef.current?.setPointerPosition(0, 0, false);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
          }}
          className="h-full max-h-screen w-auto max-w-full aspect-[3/4] pixelated border-x-2 border-cyan-500/35 shadow-[0_0_60px_rgba(6,182,212,0.18)]"
        />
      </div>

      {/* Phase Overlays */}
      {hud.phase === 'title' && (
        <TitleScreen
          difficulty={hud.difficulty}
          highScore={highScores[0]?.score ?? 0}
          musicMuted={hud.musicMuted}
          onSelectDifficulty={handleSelectDifficulty}
          onStart={handleStart}
          onOpenHighScores={() => setShowHighScores(true)}
          onToggleMusicMute={handleToggleMusicMute}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          onSelectWeapon={handleSelectWeapon}
          onTriggerEmp={handleTriggerEmp}
          onToggleMute={handleToggleMute}
          onToggleMusicMute={handleToggleMusicMute}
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
    </main>
  );
}
