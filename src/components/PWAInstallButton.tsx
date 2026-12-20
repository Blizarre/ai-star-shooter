import { Download, PlusSquare, Share, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Already running as an installed Home Screen / standalone PWA
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop native install prompt
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="w-full py-2 px-3 bg-[#0C1D3A] hover:bg-[#14305E] text-cyan-200 font-pixel text-[9px] sm:text-[10px] border-2 border-cyan-400/70 transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>INSTALL FULLSCREEN APP</span>
      </button>
    );
  }

  // iOS Safari Add to Home Screen fullscreen flow
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full py-2 px-3 bg-[#0C1D3A] hover:bg-[#14305E] text-cyan-200 font-pixel text-[8px] sm:text-[9px] border-2 border-cyan-400/70 transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <PlusSquare className="w-3.5 h-3.5 shrink-0" />
          <span>ADD TO HOME SCREEN (FULLSCREEN)</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#040712]/88 p-4 pointer-events-auto"
          >
            <div className="w-full max-w-sm bg-[#090F24] border-2 border-cyan-400 p-4 sm:p-5 shadow-[0_16px_48px_rgba(0,0,0,0.85)]">
              <div className="flex items-center gap-3 mb-3 pb-3 border-b border-slate-700/80">
                <img
                  src={`${import.meta.env.BASE_URL}apple-touch-icon.png`}
                  alt="STAR-X 7 app icon"
                  className="w-12 h-12 border-2 border-cyan-400/70 shrink-0 pixelated"
                />
                <div className="min-w-0">
                  <h2
                    id="ios-install-title"
                    className="font-pixel text-[11px] text-amber-300 leading-snug"
                  >
                    IPHONE FULLSCREEN
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Launch STAR-X 7 without Safari bars
                  </p>
                </div>
              </div>

              <ol className="space-y-2.5 text-xs sm:text-sm text-slate-200">
                <li className="flex items-start gap-2.5">
                  <span className="font-pixel text-[9px] text-cyan-300 bg-[#0F1B3B] border border-cyan-500/50 px-1.5 py-0.5 shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Tap the{' '}
                    <strong className="inline-flex items-center gap-1 text-white">
                      <Share className="w-3.5 h-3.5 text-cyan-300 inline" />
                      Share
                    </strong>{' '}
                    button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-pixel text-[9px] text-cyan-300 bg-[#0F1B3B] border border-cyan-500/50 px-1.5 py-0.5 shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-pixel text-[9px] text-cyan-300 bg-[#0F1B3B] border border-cyan-500/50 px-1.5 py-0.5 shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Open <strong className="text-amber-300">STAR-X 7</strong> from your Home Screen
                    for edge-to-edge fullscreen play.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-[#090D1C] font-pixel text-[10px] border-2 border-amber-200 cursor-pointer"
              >
                GOT IT
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 left-3 z-50 pointer-events-none flex items-center gap-1.5 bg-[#2A1B05]/95 border-2 border-amber-400 px-2.5 py-1 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span className="font-pixel text-[8px] text-amber-200">OFFLINE MODE</span>
    </div>
  );
}
