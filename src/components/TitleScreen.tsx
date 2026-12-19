import { Music } from 'lucide-react';
import { DIFFICULTY_CONFIGS } from '../game/constants';
import type { Difficulty } from '../game/types';
import { ArcadeCoinIcon, StarXTitleEmblem } from './Icons';

interface TitleScreenProps {
  difficulty: Difficulty;
  highScore: number;
  lives: number;
  maxLives: number;
  musicMuted: boolean;
  gamepadConnected: boolean;
  onSelectDifficulty: (d: Difficulty) => void;
  onStart: () => void;
  onInsertCoin: () => void;
  onOpenHighScores: () => void;
  onToggleMusicMute: () => void;
}

const DIFFICULTIES: Difficulty[] = ['cadet', 'arcade', 'ace'];

export function TitleScreen({
  difficulty,
  highScore,
  lives,
  maxLives,
  musicMuted,
  gamepadConnected,
  onSelectDifficulty,
  onStart,
  onInsertCoin,
  onOpenHighScores,
  onToggleMusicMute,
}: TitleScreenProps) {
  const activeDiff = DIFFICULTY_CONFIGS[difficulty];
  const atMaxCoins = lives >= maxLives;

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-7 sm:py-10 pointer-events-none">
      {/* Upper Calm Region: Bespoke Arcade Title Lockup */}
      <div className="flex flex-col items-center gap-3 w-full max-w-lg pointer-events-auto">
        <StarXTitleEmblem />
        <p className="font-pixel text-[11px] sm:text-xs text-amber-300 hud-stroke tracking-wider">
          TOP SCORE {highScore.toLocaleString()}
        </p>
      </div>

      {/* Center Action Deck (compact so live Jungle parallax flyover shines behind) */}
      <div className="flex flex-col items-center gap-3.5 w-full max-w-sm pointer-events-auto bg-[#080E22]/90 border-2 border-cyan-400/70 px-5 py-4.5 shadow-[0_12px_36px_rgba(0,0,0,0.75)]">
        <div className="w-full">
          <div className="flex items-center justify-between mb-2">
            <span className="font-pixel text-[10px] text-cyan-300 tracking-wider">DIFFICULTY</span>
            <span className="text-xs font-semibold text-slate-300">{activeDiff.summary}</span>
          </div>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Select difficulty">
            {DIFFICULTIES.map((d) => {
              const cfg = DIFFICULTY_CONFIGS[d];
              const selected = d === difficulty;
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelectDifficulty(d)}
                  className={`py-2 px-2 font-pixel text-[10px] border-2 transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-cyan-400 text-[#060917] border-cyan-200'
                      : 'bg-[#0E1734] text-slate-300 border-slate-700 hover:border-cyan-500/70 hover:text-white'
                  }`}
                >
                  {cfg.label.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>

        {/* Classic Arcade Cabinet Coin Slot Strip */}
        <div className="w-full flex items-center justify-between gap-2 bg-[#0C1329] border-2 border-amber-500/60 px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <ArcadeCoinIcon className="w-4 h-4 shrink-0" />
            <span
              className="font-pixel text-[10px] text-amber-300 whitespace-nowrap"
              data-testid="title-credits"
            >
              CREDIT {String(lives).padStart(2, '0')}
            </span>
          </div>
          <button
            type="button"
            disabled={atMaxCoins}
            onClick={onInsertCoin}
            className={`px-2.5 py-1.5 font-pixel text-[9px] border-2 transition-colors whitespace-nowrap ${
              atMaxCoins
                ? 'bg-[#171B2E] border-slate-700 text-slate-500 cursor-not-allowed'
                : 'bg-[#2A1B05] hover:bg-[#3F2908] text-amber-200 border-amber-400 cursor-pointer'
            }`}
          >
            {atMaxCoins ? 'MAX 09' : 'INSERT COIN [C]'}
          </button>
        </div>

        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="w-full py-3.5 px-6 bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-[#090D1C] font-pixel text-sm tracking-wide border-2 border-amber-200 shadow-[0_4px_0_#92400E] transition-all cursor-pointer whitespace-nowrap"
        >
          START GAME
        </button>

        <div className="grid grid-cols-2 gap-2 w-full">
          <button
            type="button"
            onClick={onOpenHighScores}
            className="py-2.5 px-2 bg-[#101A3B] hover:bg-[#172554] text-cyan-200 font-pixel text-[10px] border-2 border-cyan-500/50 transition-colors cursor-pointer whitespace-nowrap"
          >
            HIGH SCORES
          </button>

          <button
            type="button"
            aria-pressed={musicMuted}
            onClick={onToggleMusicMute}
            className={`py-2.5 px-2 font-pixel text-[10px] border-2 transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
              musicMuted
                ? 'bg-[#210D1B] hover:bg-[#321428] text-rose-300 border-rose-500/70'
                : 'bg-[#101A3B] hover:bg-[#172554] text-cyan-200 border-cyan-500/50'
            }`}
          >
            <span className="relative inline-flex items-center justify-center shrink-0" aria-hidden="true">
              <Music className="w-3.5 h-3.5" />
              {musicMuted && (
                <span className="absolute w-4 h-0.5 bg-rose-400 rotate-45 pointer-events-none" />
              )}
            </span>
            <span>{musicMuted ? 'MUSIC: OFF' : 'MUSIC: ON'}</span>
          </button>
        </div>
      </div>

      {/* Bottom Safe Margin: Flat Borderless Inline Control Hint */}
      <p className="text-center text-xs sm:text-sm font-semibold text-slate-100 hud-stroke tracking-wide">
        {gamepadConnected
          ? 'Joypad Ready · A / Start Play · Select Coin · D-Pad Difficulty · Y High Scores'
          : 'WASD / Arrows Move · Shift Focus · 1–4 Weapon · X EMP · C Coin · Gamepad Supported'}
      </p>
    </div>
  );
}
