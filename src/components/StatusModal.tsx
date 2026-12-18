import { useState } from 'react';
import { WEAPON_MAP } from '../game/constants';
import type { HighScoreEntry, RunSummary } from '../game/types';

interface PauseModalProps {
  stageNumber: number;
  stageName: string;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  stageNumber,
  stageName,
  onResume,
  onRestart,
  onTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#040816]/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div className="w-full max-w-sm bg-[#0A132C] border-2 border-cyan-400 p-6 shadow-[0_16px_44px_rgba(0,0,0,0.8)] flex flex-col gap-4">
        <div className="text-center">
          <h2 className="font-pixel text-base text-white">PAUSED</h2>
          <p className="text-xs font-semibold text-cyan-300 mt-1.5">
            Stage {stageNumber} · {stageName}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 mt-1">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 bg-cyan-400 hover:bg-cyan-300 text-[#060917] font-pixel text-xs border-2 border-cyan-200 cursor-pointer"
          >
            RESUME
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 bg-[#121F44] hover:bg-[#1A2D63] text-amber-300 font-pixel text-[11px] border-2 border-amber-400/60 cursor-pointer"
          >
            RESTART RUN
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 bg-[#0D1631] hover:bg-[#172554] text-slate-200 font-pixel text-[11px] border-2 border-slate-600 cursor-pointer"
          >
            TITLE SCREEN
          </button>
        </div>
      </div>
    </div>
  );
}

interface RunEndModalProps {
  summary: RunSummary;
  onSaveInitials: (initials: string) => void;
  onPlayAgain: () => void;
  onLoop2?: () => void;
  onTitle: () => void;
}

export function RunEndModal({
  summary,
  onSaveInitials,
  onPlayAgain,
  onLoop2,
  onTitle,
}: RunEndModalProps) {
  const [initials, setInitials] = useState('ACE');
  const [saved, setSaved] = useState(false);

  const isVictory = summary.outcome === 'victory';
  const mins = Math.floor(summary.clearTimeSeconds / 60);
  const secs = String(summary.clearTimeSeconds % 60).padStart(2, '0');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (saved) return;
    onSaveInitials(initials);
    setSaved(true);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#040816]/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Campaign Victory' : 'Game Over'}
    >
      <div
        className={`w-full max-w-md bg-[#0A132C] border-2 ${
          isVictory ? 'border-amber-400' : 'border-rose-500'
        } p-6 shadow-[0_18px_52px_rgba(0,0,0,0.85)] flex flex-col gap-4`}
      >
        <div className="text-center">
          <h2
            className={`font-pixel text-base sm:text-lg ${
              isVictory ? 'text-amber-300' : 'text-rose-400'
            }`}
          >
            {isVictory ? 'CAMPAIGN CLEARED!' : 'GAME OVER'}
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-slate-300 mt-1">
            {isVictory
              ? `Vespera Hive defeated · Loop ${summary.loop} Complete`
              : `Downed on Stage ${summary.stageReached}: ${summary.stageName}${
                  summary.bossHpRemainingPct !== null
                    ? ` · Boss HP Left ${summary.bossHpRemainingPct}%`
                    : ''
                }`}
          </p>
        </div>

        {/* 3 Clean Tabular Stat Tiles */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-[#070D20] border border-slate-700 p-2.5 text-center">
            <div className="font-pixel text-[8px] text-cyan-300">FINAL SCORE</div>
            <div className="font-pixel text-xs text-white mt-1.5">
              {summary.score.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#070D20] border border-slate-700 p-2.5 text-center">
            <div className="font-pixel text-[8px] text-amber-300">BEST SCORE</div>
            <div className="font-pixel text-xs text-amber-200 mt-1.5">
              {summary.bestScore.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#070D20] border border-slate-700 p-2.5 text-center">
            <div className="font-pixel text-[8px] text-slate-400">
              {isVictory ? 'CLEAR TIME' : 'STAGE'}
            </div>
            <div className="font-pixel text-xs text-white mt-1.5">
              {isVictory ? `${mins}:${secs}` : `${summary.stageReached}/5`}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-300 px-1">
          <span>Scrap Harvested: {summary.scrapEarned}G</span>
          <span>Top Weapon: {WEAPON_MAP[summary.favoriteWeapon].shortName}</span>
        </div>

        {/* Classic 3-Letter Arcade Leaderboard Entry */}
        <form onSubmit={handleSave} className="bg-[#070D20] border border-cyan-500/40 p-3 flex items-center justify-between gap-2">
          <label htmlFor="arcade-initials" className="font-pixel text-[9px] text-cyan-200">
            PILOT INITIALS
          </label>
          <div className="flex items-center gap-2">
            <input
              id="arcade-initials"
              type="text"
              maxLength={3}
              value={initials}
              disabled={saved}
              onChange={(e) => setInitials(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              className="w-16 px-2 py-1.5 bg-[#0D1838] border-2 border-cyan-400 text-center font-pixel text-xs text-white uppercase focus:outline-none"
            />
            <button
              type="submit"
              disabled={saved}
              className={`px-3 py-1.5 font-pixel text-[9px] border-2 ${
                saved
                  ? 'bg-emerald-900/60 border-emerald-500 text-emerald-300 cursor-default'
                  : 'bg-cyan-400 hover:bg-cyan-300 text-[#060917] border-cyan-200 cursor-pointer'
              }`}
            >
              {saved ? 'SAVED' : 'SAVE'}
            </button>
          </div>
        </form>

        <div className="flex flex-col gap-2">
          {isVictory && onLoop2 && (
            <button
              type="button"
              onClick={onLoop2}
              className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-[#090D1C] font-pixel text-xs border-2 border-amber-200 cursor-pointer"
            >
              ENTER ARCADE LOOP {summary.loop + 1}
            </button>
          )}
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className={`w-full py-3 font-pixel text-xs border-2 cursor-pointer ${
              isVictory
                ? 'bg-cyan-400 hover:bg-cyan-300 text-[#060917] border-cyan-200'
                : 'bg-amber-400 hover:bg-amber-300 text-[#090D1C] border-amber-200'
            }`}
          >
            {isVictory ? 'PLAY AGAIN' : 'TRY AGAIN'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 bg-[#0D1631] hover:bg-[#172554] text-slate-200 font-pixel text-[10px] border-2 border-slate-600 cursor-pointer"
          >
            TITLE SCREEN
          </button>
        </div>
      </div>
    </div>
  );
}

interface HighScoresModalProps {
  entries: HighScoreEntry[];
  onClose: () => void;
}

export function HighScoresModal({ entries, onClose }: HighScoresModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#040816]/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Arcade High Scores"
    >
      <div className="w-full max-w-lg bg-[#0A132C] border-2 border-amber-400 p-5 sm:p-6 shadow-[0_18px_50px_rgba(0,0,0,0.85)] flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-pixel text-sm sm:text-base text-amber-300">ARCADE HIGH SCORES</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 bg-[#121F44] hover:bg-[#1E336E] text-cyan-200 font-pixel text-[10px] border border-cyan-500/60 cursor-pointer"
          >
            CLOSE
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700 font-pixel text-[9px] text-cyan-300">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 px-2">PILOT</th>
                <th className="py-2 px-2 text-right">SCORE</th>
                <th className="py-2 px-2 text-center">STAGE</th>
                <th className="py-2 pl-2 text-right">WEAPON</th>
              </tr>
            </thead>
            <tbody className="text-xs sm:text-sm font-semibold">
              {entries.map((entry, idx) => (
                <tr key={entry.id} className="border-b border-slate-800/80">
                  <td className="py-2 pr-2 font-pixel text-[10px] text-amber-300">{idx + 1}</td>
                  <td className="py-2 px-2 font-pixel text-[11px] text-white">{entry.initials}</td>
                  <td className="py-2 px-2 text-right font-pixel text-[11px] text-amber-200">
                    {entry.score.toLocaleString()}
                  </td>
                  <td className="py-2 px-2 text-center text-slate-300">
                    S{entry.stageReached}
                    {entry.loop > 1 ? ` L${entry.loop}` : ''}
                  </td>
                  <td className="py-2 pl-2 text-right text-cyan-300">
                    {WEAPON_MAP[entry.weapon]?.shortName ?? 'VULCAN'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
