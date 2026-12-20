import { Maximize, Minimize, Music, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { STAGES, WEAPON_LIST } from '../game/constants';
import type { HudSnapshot, WeaponId } from '../game/types';
import {
  ArcadeCoinIcon,
  EmpBombIcon,
  HullCoreIcon,
  ScrapGearIcon,
  ShieldSocketIcon,
  WeaponGlyph,
} from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  isFullscreen: boolean;
  onSelectWeapon: (w: WeaponId) => void;
  onTriggerEmp: () => void;
  onInsertCoin: () => void;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onToggleFullscreen: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export function GameHud({
  hud,
  isFullscreen,
  onSelectWeapon,
  onTriggerEmp,
  onInsertCoin,
  onToggleMute,
  onToggleMusicMute,
  onToggleFullscreen,
  onTogglePause,
  onRestart,
}: GameHudProps) {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2 sm:p-4">
      {/* TOP PERIMETER BAR */}
      <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-1.5 sm:gap-2 w-full">
        {/* Top-Left: Score, Combo & Stage */}
        <div className="flex flex-col gap-0.5 sm:gap-1 bg-[#080D20]/85 border-2 border-cyan-500/50 px-2 py-1.5 sm:px-3 sm:py-2 sm:min-w-[196px] shrink-0 max-w-[54vw] sm:max-w-none">
          <div className="flex items-baseline justify-between gap-2 sm:gap-3">
            <span className="font-pixel text-[8px] sm:text-[9px] text-cyan-300">SCORE</span>
            {hud.multiplier > 1 && (
              <span className="font-pixel text-[8px] sm:text-[9px] text-amber-300 whitespace-nowrap">
                ×{hud.multiplier}
                <span className="hidden sm:inline"> CHAIN</span>
              </span>
            )}
          </div>
          <div
            className="font-pixel text-xs sm:text-base text-white hud-stroke"
            data-testid="hud-score"
          >
            {hud.score.toLocaleString()}
          </div>
          <div className="text-[10px] sm:text-[11px] leading-tight font-semibold text-slate-300 tracking-wide truncate">
            Stage {hud.stageNumber}: {hud.stageName}
            {hud.loop > 1 ? ` · Loop ${hud.loop}` : ''}
          </div>
          <div className="mt-1 pt-1 sm:pt-1.5 border-t border-slate-700/80 flex items-center justify-between gap-1.5 sm:gap-2 pointer-events-auto">
            <div
              className="flex items-center gap-1 sm:gap-1.5 min-w-0"
              aria-label={`Lives ${hud.lives} of ${hud.maxLives}`}
            >
              <ArcadeCoinIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span
                className="font-pixel text-[8px] sm:text-[9px] text-amber-300 whitespace-nowrap"
                data-testid="hud-lives"
              >
                <span className="hidden sm:inline">LIVES </span>×{hud.lives}
              </span>
            </div>
            <button
              type="button"
              tabIndex={-1}
              disabled={hud.lives >= hud.maxLives}
              aria-label="Insert coin to add life"
              title="Insert Coin (+1 Life) [C]"
              onClick={(e) => {
                e.currentTarget.blur();
                onInsertCoin();
              }}
              className={`px-1.5 py-0.5 font-pixel text-[7px] sm:text-[8px] border transition-colors whitespace-nowrap shrink-0 ${
                hud.lives >= hud.maxLives
                  ? 'bg-[#0B1226] border-slate-700 text-slate-500 cursor-not-allowed'
                  : 'bg-[#2A1B05]/95 hover:bg-[#3F2908] border-amber-400 text-amber-200 cursor-pointer'
              }`}
            >
              {hud.lives >= hud.maxLives ? (
                'MAX'
              ) : (
                <>
                  +COIN<span className="hidden sm:inline"> [C]</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Top-Center: Boss HP Bar OR Stage Banner (wraps cleanly onto Row 2 on mobile) */}
        <div className="order-last sm:order-none w-full sm:w-auto sm:flex-1 flex flex-col items-center px-0 sm:px-1 sm:max-w-md sm:mx-auto">
          {hud.bossActive && (
            <div className="w-full bg-[#13081F]/90 border-2 border-rose-500/80 px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-lg">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-pixel text-[8px] sm:text-[10px] text-rose-300 truncate">
                  {hud.bossName}
                </span>
                <span className="font-pixel text-[8px] sm:text-[9px] text-amber-300 whitespace-nowrap shrink-0">
                  PHASE {hud.bossPhase}
                </span>
              </div>
              <div className="w-full h-2.5 sm:h-3 bg-[#090410] border border-rose-900 overflow-hidden">
                <div
                  className="h-full bg-rose-500"
                  style={{ width: `${Math.max(0, Math.min(100, Math.round(hud.bossHpRatio * 100)))}%` }}
                />
              </div>
            </div>
          )}

          {hud.bossWarning && (
            <div className="mt-0.5 sm:mt-1 bg-[#2A0812]/95 border-2 border-amber-400 px-3 py-1.5 sm:px-4 sm:py-2 text-center animate-warning">
              <div className="font-pixel text-[10px] sm:text-sm text-amber-300">
                WARNING · BOSS APPROACHING
              </div>
              <div className="text-[11px] sm:text-xs font-bold text-rose-200 mt-0.5">
                {hud.bossWarningText}
              </div>
            </div>
          )}

          {!hud.bossActive && !hud.bossWarning && hud.stageBanner && (
            <div className="bg-[#080F24]/90 border-2 border-cyan-400/75 px-3 py-1.5 sm:px-4 sm:py-2 text-center">
              <div className="font-pixel text-[10px] sm:text-xs text-cyan-200">{hud.stageBanner}</div>
              <div className="text-[10px] sm:text-[11px] font-semibold text-amber-300 mt-0.5">
                {STAGES[hud.stageNumber - 1]?.subtitle}
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Scrap, Hull/Shield Sockets & Compact Utility Buttons */}
        <div className="flex items-start gap-1.5 sm:gap-2 shrink-0">
          <div className="flex flex-col items-end gap-1 sm:gap-1.5 bg-[#080D20]/85 border-2 border-amber-400/55 px-2 py-1.5 sm:px-3 sm:py-2">
            <div className="flex items-center gap-1 sm:gap-1.5">
              <ScrapGearIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="font-pixel text-[8px] sm:text-[9px] text-amber-300">SCRAP</span>
              <span
                className="font-pixel text-[10px] sm:text-sm text-amber-200 ml-0.5 sm:ml-1"
                data-testid="hud-scrap"
              >
                {hud.scrap}G
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5">
              <div className="flex items-center gap-0.5" aria-label={`Hull ${hud.hull} of ${hud.maxHull}`}>
                {Array.from({ length: hud.maxHull }).map((_, i) => (
                  <HullCoreIcon key={`hull-${i}`} filled={i < hud.hull} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                ))}
              </div>
              <div className="flex items-center gap-0.5" aria-label={`Shield ${hud.shield} of ${hud.maxShield}`}>
                {Array.from({ length: hud.maxShield }).map((_, i) => (
                  <ShieldSocketIcon
                    key={`sh-${i}`}
                    filled={i < hud.shield}
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-row gap-1 sm:gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-pressed={hud.musicMuted}
              aria-label={hud.musicMuted ? 'Turn music on' : 'Cut music'}
              title={hud.musicMuted ? 'Music Off (Click to enable)' : 'Cut Music'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMusicMute();
              }}
              className={`relative w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center border-2 cursor-pointer ${
                hud.musicMuted
                  ? 'bg-[#210D1B]/90 hover:bg-[#321428] border-rose-500/70 text-rose-300'
                  : 'bg-[#0A1128]/90 hover:bg-[#172554] border-cyan-500/60 text-cyan-200'
              }`}
            >
              <Music className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {hud.musicMuted && (
                <span
                  aria-hidden="true"
                  className="absolute w-4 sm:w-5 h-0.5 bg-rose-400 rotate-45 pointer-events-none"
                />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              title="Mute All (M)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center bg-[#0A1128]/90 hover:bg-[#172554] border-2 border-cyan-500/60 text-cyan-200 cursor-pointer"
            >
              {hud.muted ? (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-pressed={isFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center bg-[#0A1128]/90 hover:bg-[#172554] border-2 border-cyan-500/60 text-cyan-200 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <Maximize className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              title="Pause (P / Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center bg-[#0A1128]/90 hover:bg-[#172554] border-2 border-cyan-500/60 text-cyan-200 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart run"
              title="Restart (R)"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center bg-[#0A1128]/90 hover:bg-[#172554] border-2 border-amber-500/60 text-amber-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM PERIMETER DOCK: Weapon Selector + EMP Nova + Overdrive */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5 sm:gap-2 w-full">
        {/* Bottom-Left: Weapon Switcher (1-4) & EMP Bomb Trigger (X) */}
        <div className="order-2 sm:order-1 flex items-end justify-between sm:justify-start gap-1.5 sm:gap-2 w-full sm:w-auto pointer-events-auto">
          <div className="flex items-center gap-1 bg-[#080D20]/88 border-2 border-slate-700 p-1">
            {WEAPON_LIST.map((w) => {
              const lv = hud.weapons[w.id];
              const unlocked = lv > 0;
              const active = hud.activeWeapon === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  tabIndex={-1}
                  disabled={!unlocked}
                  aria-label={`${w.name} level ${lv}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectWeapon(w.id);
                  }}
                  className={`flex flex-col items-center justify-center px-1.5 sm:px-2 py-1 min-w-[46px] sm:min-w-[64px] border transition-colors ${
                    active
                      ? 'bg-[#16254A] border-cyan-300 text-white'
                      : unlocked
                        ? 'bg-[#0C142B] border-slate-700 text-slate-300 hover:border-cyan-500 cursor-pointer'
                        : 'bg-[#070B18] border-slate-800/80 text-slate-600 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-0.5 sm:gap-1">
                    <span className="font-pixel text-[7px] sm:text-[8px] text-slate-400">
                      {w.keyNum}
                    </span>
                    <WeaponGlyph weapon={w.id} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <span className="font-pixel text-[7px] sm:text-[8px] mt-0.5 whitespace-nowrap">
                    {unlocked ? `LV${lv}` : 'LOCK'}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            tabIndex={-1}
            disabled={hud.empBombs <= 0}
            aria-label={`Trigger EMP Nova (${hud.empBombs} remaining)`}
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerEmp();
            }}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 border-2 transition-colors shrink-0 ${
              hud.empBombs > 0
                ? 'bg-[#0A1836]/92 border-cyan-400 text-cyan-100 hover:bg-[#102652] cursor-pointer'
                : 'bg-[#080D1E]/80 border-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-0.5">
              {Array.from({ length: Math.min(5, Math.max(3, hud.empBombs)) }).map((_, i) => (
                <EmpBombIcon key={`emp-${i}`} filled={i < hud.empBombs} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ))}
            </div>
            <span className="font-pixel text-[8px] sm:text-[9px] whitespace-nowrap">
              EMP<span className="hidden sm:inline"> [X]</span>
            </span>
          </button>
        </div>

        {/* Bottom-Right: Overdrive Gauge & Wave Status */}
        <div className="order-1 sm:order-2 self-end flex flex-col items-end gap-1 bg-[#080D20]/88 border-2 border-slate-700 px-2.5 py-1.5 sm:px-3 sm:py-2 min-w-[144px] sm:min-w-[180px]">
          <div className="flex items-center justify-between w-full gap-2">
            <span
              className={`font-pixel text-[8px] sm:text-[9px] ${
                hud.overdriveActive ? 'text-amber-300' : 'text-cyan-300'
              }`}
            >
              {hud.overdriveActive ? 'OVERDRIVE 2X' : 'OVERDRIVE'}
            </span>
            <span className="font-pixel text-[8px] sm:text-[9px] text-slate-300">
              {hud.bossActive ? 'BOSS' : `W${hud.waveNumber}/${hud.totalWaves}`}
            </span>
          </div>
          <div className="w-full h-2 sm:h-2.5 bg-[#060917] border border-slate-700 overflow-hidden">
            <div
              className={`h-full ${
                hud.overdriveActive ? 'bg-amber-400' : 'bg-cyan-400'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, hud.overdrive))}%` }}
            />
          </div>
          {hud.powerSurgeTimer > 0 && (
            <span className="font-pixel text-[7px] sm:text-[8px] text-amber-300">
              POWER SURGE {hud.powerSurgeTimer.toFixed(1)}S
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

interface MobileHudHeaderProps {
  hud: HudSnapshot;
  isFullscreen: boolean;
  onInsertCoin: () => void;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onToggleFullscreen: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export function MobileHudHeader({
  hud,
  isFullscreen,
  onInsertCoin,
  onToggleMute,
  onToggleMusicMute,
  onToggleFullscreen,
  onTogglePause,
  onRestart,
}: MobileHudHeaderProps) {
  const bossPct = Math.max(0, Math.min(100, Math.round(hud.bossHpRatio * 100)));

  return (
    <header
      data-testid="mobile-hud-header"
      className="relative z-10 shrink-0 w-full bg-[#050814] border-b border-slate-800/80 px-1.5 pb-1 safe-top select-none"
    >
      {/* Row 1: Compact Score/Lives + Scrap/Vitality + 2x2 Utility Controls */}
      <div className="flex items-stretch justify-between gap-1.5 w-full">
        {/* Score & Credits */}
        <div className="flex-1 min-w-0 flex flex-col justify-between bg-[#080D20] border-2 border-cyan-500/50 px-1.5 py-1">
          <div className="flex items-baseline justify-between gap-1">
            <span className="font-pixel text-[7px] text-cyan-300">SCORE</span>
            {hud.multiplier > 1 && (
              <span className="font-pixel text-[7px] text-amber-300 whitespace-nowrap">
                ×{hud.multiplier}
              </span>
            )}
          </div>
          <div
            className="font-pixel text-[11px] leading-tight text-white hud-stroke truncate"
            data-testid="hud-score"
          >
            {hud.score.toLocaleString()}
          </div>
          <div className="mt-0.5 pt-0.5 border-t border-slate-700/80 flex items-center justify-between gap-1">
            <div
              className="flex items-center gap-1 shrink-0"
              aria-label={`Lives ${hud.lives} of ${hud.maxLives}`}
            >
              <ArcadeCoinIcon className="w-3 h-3 shrink-0" />
              <span
                className="font-pixel text-[8px] text-amber-300 whitespace-nowrap"
                data-testid="hud-lives"
              >
                ×{hud.lives}
              </span>
            </div>
            <button
              type="button"
              tabIndex={-1}
              disabled={hud.lives >= hud.maxLives}
              aria-label="Insert coin to add life"
              title="Insert Coin (+1 Life)"
              onClick={(e) => {
                e.currentTarget.blur();
                onInsertCoin();
              }}
              className={`px-1.5 py-0.5 font-pixel text-[7px] border transition-colors whitespace-nowrap shrink-0 ${
                hud.lives >= hud.maxLives
                  ? 'bg-[#0B1226] border-slate-700 text-slate-500 cursor-not-allowed'
                  : 'bg-[#2A1B05] hover:bg-[#3F2908] border-amber-400 text-amber-200 cursor-pointer'
              }`}
            >
              {hud.lives >= hud.maxLives ? 'MAX' : '+COIN'}
            </button>
          </div>
        </div>

        {/* Scrap, Hull/Shield & Utility Controls */}
        <div className="flex items-stretch gap-1 shrink-0">
          <div className="flex flex-col justify-between items-end bg-[#080D20] border-2 border-amber-400/55 px-1.5 py-1 shrink-0">
            <div className="flex items-center gap-1">
              <ScrapGearIcon className="w-3 h-3 shrink-0" />
              <span
                className="font-pixel text-[9px] text-amber-200 whitespace-nowrap"
                data-testid="hud-scrap"
              >
                {hud.scrap}G
              </span>
            </div>

            <div className="flex items-center gap-1">
              <div className="flex items-center gap-0.5" aria-label={`Hull ${hud.hull} of ${hud.maxHull}`}>
                {Array.from({ length: hud.maxHull }).map((_, i) => (
                  <HullCoreIcon key={`m-hull-${i}`} filled={i < hud.hull} className="w-3 h-3" />
                ))}
              </div>
              <div className="flex items-center gap-0.5" aria-label={`Shield ${hud.shield} of ${hud.maxShield}`}>
                {Array.from({ length: hud.maxShield }).map((_, i) => (
                  <ShieldSocketIcon
                    key={`m-sh-${i}`}
                    filled={i < hud.shield}
                    className="w-3 h-3"
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              aria-pressed={hud.musicMuted}
              aria-label={hud.musicMuted ? 'Turn music on' : 'Cut music'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMusicMute();
              }}
              className={`relative w-7 h-7 flex items-center justify-center border-2 cursor-pointer ${
                hud.musicMuted
                  ? 'bg-[#210D1B] border-rose-500/70 text-rose-300'
                  : 'bg-[#0A1128] border-cyan-500/60 text-cyan-200'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              {hud.musicMuted && (
                <span
                  aria-hidden="true"
                  className="absolute w-4 h-0.5 bg-rose-400 rotate-45 pointer-events-none"
                />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-7 h-7 flex items-center justify-center bg-[#0A1128] border-2 border-cyan-500/60 text-cyan-200 cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-7 h-7 flex items-center justify-center bg-[#0A1128] border-2 border-cyan-500/60 text-cyan-200 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart run"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-7 h-7 flex items-center justify-center bg-[#0A1128] border-2 border-amber-500/60 text-amber-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Constant-Height Stage Status / Boss HP Strip + Fullscreen Toggle (never resizes playfield) */}
      <div className="mt-1 flex items-center gap-1 w-full h-7">
        <div className="flex-1 min-w-0 h-full">
          {hud.bossActive ? (
            <div className="relative w-full h-full bg-[#13081F] border border-rose-500/80 overflow-hidden flex items-center justify-between px-2">
              <div
                className="absolute inset-y-0 left-0 bg-rose-600/85"
                style={{ width: `${bossPct}%` }}
              />
              <span className="relative z-10 font-pixel text-[8px] text-white hud-stroke truncate pr-2">
                {hud.bossName}
              </span>
              <span className="relative z-10 font-pixel text-[8px] text-amber-200 hud-stroke whitespace-nowrap shrink-0">
                P{hud.bossPhase}
              </span>
            </div>
          ) : (
            <div className="w-full h-full bg-[#080D20] border border-slate-700/80 px-2 flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold text-slate-200 tracking-wide truncate">
                Stage {hud.stageNumber}: {hud.stageName}
                {hud.loop > 1 ? ` · L${hud.loop}` : ''}
              </span>
              <span className="font-pixel text-[8px] text-cyan-300 whitespace-nowrap shrink-0">
                {hud.powerSurgeTimer > 0
                  ? `SURGE ${hud.powerSurgeTimer.toFixed(1)}S`
                  : `W${hud.waveNumber}/${hud.totalWaves}`}
              </span>
            </div>
          )}
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-pressed={isFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleFullscreen();
          }}
          className="w-7 h-7 shrink-0 flex items-center justify-center bg-[#0A1128] border-2 border-cyan-500/60 text-cyan-200 cursor-pointer"
        >
          {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
}

export function MobileStageOverlay({ hud }: { hud: HudSnapshot }) {
  if (!hud.bossWarning && (hud.bossActive || !hud.stageBanner)) return null;

  return (
    <div className="pointer-events-none absolute inset-x-2 top-3 z-10 flex flex-col items-center">
      {hud.bossWarning && (
        <div className="bg-[#2A0812]/95 border-2 border-amber-400 px-3 py-1.5 text-center animate-warning">
          <div className="font-pixel text-[9px] text-amber-300">
            WARNING · BOSS APPROACHING
          </div>
          <div className="text-[10px] font-bold text-rose-200 mt-0.5">
            {hud.bossWarningText}
          </div>
        </div>
      )}

      {!hud.bossActive && !hud.bossWarning && hud.stageBanner && (
        <div className="bg-[#080F24]/90 border-2 border-cyan-400/75 px-3 py-1.5 text-center">
          <div className="font-pixel text-[9px] text-cyan-200">{hud.stageBanner}</div>
          <div className="text-[10px] font-semibold text-amber-300 mt-0.5">
            {STAGES[hud.stageNumber - 1]?.subtitle}
          </div>
        </div>
      )}
    </div>
  );
}

interface MobileHudFooterProps {
  hud: HudSnapshot;
  onSelectWeapon: (w: WeaponId) => void;
  onTriggerEmp: () => void;
}

export function MobileHudFooter({
  hud,
  onSelectWeapon,
  onTriggerEmp,
}: MobileHudFooterProps) {
  return (
    <footer
      data-testid="mobile-hud-footer"
      className="relative z-10 shrink-0 w-full bg-[#050814] border-t border-slate-800/80 px-1.5 pt-1 safe-bottom select-none"
    >
      {/* Slim Overdrive Bar */}
      <div className="flex items-center gap-2 mb-1 px-0.5">
        <span
          className={`font-pixel text-[7px] whitespace-nowrap shrink-0 ${
            hud.overdriveActive ? 'text-amber-300' : 'text-cyan-300'
          }`}
        >
          {hud.overdriveActive ? 'OVERDRIVE 2X' : 'OVERDRIVE'}
        </span>
        <div className="flex-1 h-2 bg-[#060917] border border-slate-700 overflow-hidden">
          <div
            className={`h-full ${hud.overdriveActive ? 'bg-amber-400' : 'bg-cyan-400'}`}
            style={{ width: `${Math.max(0, Math.min(100, hud.overdrive))}%` }}
          />
        </div>
      </div>

      {/* Weapons 1-4 + EMP Trigger */}
      <div className="flex items-stretch gap-1.5 w-full">
        <div className="flex-1 grid grid-cols-4 gap-1 bg-[#080D20] border-2 border-slate-700 p-0.5">
          {WEAPON_LIST.map((w) => {
            const lv = hud.weapons[w.id];
            const unlocked = lv > 0;
            const active = hud.activeWeapon === w.id;
            return (
              <button
                key={w.id}
                type="button"
                tabIndex={-1}
                disabled={!unlocked}
                aria-label={`${w.name} level ${lv}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectWeapon(w.id);
                }}
                className={`flex flex-col items-center justify-center py-1 px-0.5 border transition-colors ${
                  active
                    ? 'bg-[#16254A] border-cyan-300 text-white'
                    : unlocked
                      ? 'bg-[#0C142B] border-slate-700 text-slate-300 cursor-pointer'
                      : 'bg-[#070B18] border-slate-800/80 text-slate-600 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-0.5">
                  <span className="font-pixel text-[7px] text-slate-400">{w.keyNum}</span>
                  <WeaponGlyph weapon={w.id} className="w-3.5 h-3.5" />
                </div>
                <span className="font-pixel text-[7px] mt-0.5 whitespace-nowrap">
                  {unlocked ? `LV${lv}` : 'LOCK'}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          tabIndex={-1}
          disabled={hud.empBombs <= 0}
          aria-label={`Trigger EMP Nova (${hud.empBombs} remaining)`}
          onClick={(e) => {
            e.currentTarget.blur();
            onTriggerEmp();
          }}
          className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 border-2 transition-colors shrink-0 ${
            hud.empBombs > 0
              ? 'bg-[#0A1836] border-cyan-400 text-cyan-100 active:bg-[#102652] cursor-pointer'
              : 'bg-[#080D1E] border-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <div className="flex items-center gap-0.5">
            {Array.from({ length: Math.min(5, Math.max(3, hud.empBombs)) }).map((_, i) => (
              <EmpBombIcon key={`m-emp-${i}`} filled={i < hud.empBombs} className="w-3 h-3" />
            ))}
          </div>
          <span className="font-pixel text-[7px] whitespace-nowrap">EMP</span>
        </button>
      </div>
    </footer>
  );
}
