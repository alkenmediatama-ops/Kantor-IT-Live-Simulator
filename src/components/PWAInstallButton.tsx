import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Pasang ke Layar Utama Android"
        className={`flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-bold transition-all cursor-pointer whitespace-nowrap ${
          compact
            ? 'min-h-[40px] px-2.5 py-1.5 text-[11px]'
            : 'min-h-[44px] w-full py-2.5 px-4 text-xs'
        }`}
      >
        <Download size={compact ? 14 : 16} />
        <span>{compact ? 'Pasang App' : 'Pasang di Android (PWA)'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            compact
              ? 'min-h-[40px] px-2.5 py-1.5 text-[11px]'
              : 'min-h-[44px] w-full py-2.5 px-4 text-xs'
          }`}
        >
          <Smartphone size={14} />
          <span>Pasang di Layar Utama</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-2xl">
              <h3 className="text-base font-bold text-slate-50 mb-2">
                Tambahkan ke Layar Utama
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                1. Ketuk tombol <strong>Bagikan (Share)</strong> di Safari.
                <br />
                2. Pilih <strong>Tambahkan ke Layar Utama</strong> untuk
                bermain layar penuh.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-bold shadow-lg flex items-center gap-1.5 whitespace-nowrap">
      <WifiOff size={13} />
      <span>Mode Offline · Progres tersimpan lokal</span>
    </div>
  );
};
