import type { ArtLoadProgress } from '../game/artAssets';
import { StarXTitleEmblem } from './Icons';

interface LoadingScreenProps {
  progress: ArtLoadProgress;
}

export function LoadingScreen({ progress }: LoadingScreenProps) {
  const pct = Math.max(0, Math.min(100, progress.percent));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Loading game assets ${pct} percent`}
      data-testid="loading-screen"
      className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-6 px-4 bg-[#050814]"
    >
      <div className="w-full max-w-md flex flex-col items-center">
        <StarXTitleEmblem />
      </div>

      <div className="w-full max-w-sm bg-[#080E22] border-2 border-cyan-400/75 px-4 py-4 shadow-[0_12px_36px_rgba(0,0,0,0.75)]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="font-pixel text-[9px] sm:text-[10px] text-cyan-300 tracking-wider truncate">
            {progress.label}
          </span>
          <span
            className="font-pixel text-[10px] sm:text-xs text-amber-300 whitespace-nowrap shrink-0"
            data-testid="loading-percent"
          >
            {pct}%
          </span>
        </div>

        <div
          className="w-full h-3.5 bg-[#050814] border-2 border-slate-700 p-0.5 overflow-hidden"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300 transition-[width] duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-slate-300 tracking-wide">
          <span>PRELOADING SPRITES &amp; SECTORS</span>
          <span className="font-pixel text-[9px] text-slate-400">
            {progress.loaded}/{progress.total}
          </span>
        </div>
      </div>
    </div>
  );
}
