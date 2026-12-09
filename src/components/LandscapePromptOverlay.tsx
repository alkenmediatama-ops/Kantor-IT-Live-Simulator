import React, { useEffect, useState } from 'react';
import { RotateCw, Smartphone } from 'lucide-react';

function checkNarrowPortrait(): boolean {
  if (typeof window === 'undefined') return false;
  const isPortrait = window.innerHeight > window.innerWidth;
  const isMobileSizeOrCoarse =
    window.innerWidth < 768 ||
    window.matchMedia('(pointer: coarse)').matches;
  return isPortrait && isMobileSizeOrCoarse;
}

export const LandscapePromptOverlay: React.FC = () => {
  const [showPrompt, setShowPrompt] = useState<boolean>(() =>
    checkNarrowPortrait()
  );

  useEffect(() => {
    let delayedTimer = 0;
    const syncOrientation = () => {
      setShowPrompt(checkNarrowPortrait());
    };
    const handleOrientation = () => {
      syncOrientation();
      window.clearTimeout(delayedTimer);
      delayedTimer = window.setTimeout(syncOrientation, 180);
    };

    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', handleOrientation);
    return () => {
      window.clearTimeout(delayedTimer);
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', handleOrientation);
    };
  }, []);

  if (!showPrompt) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-slate-950/96 backdrop-blur-md p-6 text-center select-none"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div className="relative mb-5 flex items-center justify-center w-20 h-20 rounded-2xl bg-amber-500/15 border border-amber-400/45 text-amber-300 shadow-2xl">
        <Smartphone size={40} className="-rotate-90" />
        <RotateCw
          size={20}
          className="absolute -top-2 -right-2 text-sky-300 bg-slate-900 rounded-full p-0.5 border border-sky-400/50"
        />
      </div>

      <h2 className="text-base sm:text-lg font-extrabold text-slate-50 max-w-xs leading-snug">
        Putar Layar HP ke Posisi Landscape (Miring) untuk Bermain
      </h2>
      <p className="mt-2 text-xs text-slate-400 max-w-xs leading-relaxed">
        Tampilan horizontal memberi ruang pandang studio 3D yang lega dan
        kontrol sentuh yang nyaman.
      </p>
    </div>
  );
};
