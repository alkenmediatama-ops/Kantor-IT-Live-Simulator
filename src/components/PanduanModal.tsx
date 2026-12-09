import React, { useState } from 'react';
import {
  Building2,
  Compass,
  HelpCircle,
  Home,
  RotateCcw,
  Trophy,
  Users,
  Wallet,
  X,
} from 'lucide-react';

interface PanduanModalProps {
  onClose: () => void;
  onResetProgress: () => void;
  onSecretVersionTap: () => void;
  onOpenCareer?: () => void;
  isDebugUnlocked: boolean;
}

export const PanduanModal: React.FC<PanduanModalProps> = ({
  onClose,
  onResetProgress,
  onSecretVersionTap,
  onOpenCareer,
  isDebugUnlocked,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/84 p-2.5 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3 sticky top-0 z-10 bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
              <HelpCircle size={19} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-50 truncate">
                  Panduan Cepat · Kantor Agent 3D
                </h2>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={onSecretVersionTap}
                  title="Versi Aplikasi v1.0"
                  aria-label="Versi v1.0"
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-mono-tabular font-semibold transition-colors cursor-pointer touch-manipulation-strict shrink-0 ${
                    isDebugUnlocked
                      ? 'bg-fuchsia-500/20 border-fuchsia-500/60 text-fuchsia-300'
                      : 'bg-slate-800/85 hover:bg-slate-700/80 border-slate-700 text-slate-300'
                  }`}
                >
                  v1.0{isDebugUnlocked ? ' · Debug' : ''}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Ringkasan kontrol, karier, dan fasilitas studio
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Panduan"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* 1-Page Compact Guide Grid */}
        <div className="p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-amber-300">
              <Compass size={15} className="shrink-0" />
              <span>Rutinitas Harian &amp; Kontrol</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Gerakkan karakter lewat{' '}
              <strong className="text-white">Joystick Sentuh / Ketuk Lantai</strong>{' '}
              (atau WASD di PC). Putar kamera dengan seret 1 jari &amp; cubit
              2 jari untuk zoom. Mandi &amp; sarapan di rumah memberi buff hemat
              energi, lalu berangkat ke kantor lewat{' '}
              <strong className="text-amber-300">Halte</strong> (09:00–17:00)
              dan santai di <strong className="text-emerald-300">Taman Kota</strong>{' '}
              untuk menurunkan Stress.
            </p>
          </div>

          <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-emerald-300">
              <Wallet size={15} className="shrink-0" />
              <span>Dual Dompet: Kantor vs Pribadi</span>
            </div>
            <ul className="space-y-1 text-[11px] text-slate-300 leading-relaxed">
              <li>
                <strong className="text-emerald-300">Kas Kantor:</strong>{' '}
                Menerima <strong className="text-white">100%</strong> nilai
                kontrak proyek klien. Dipakai untuk Ekspansi Kantor, Rekrut
                Staf, &amp; Upgrade Meja Kerja.
              </li>
              <li>
                <strong className="text-amber-300">Dompet Pribadi:</strong>{' '}
                Murni dari fee tugas PM (Rp 40rb–Rp 100rb + Bonus Kecepatan,{' '}
                <strong className="text-amber-200">1,5×</strong> saat Lembur /
                Akhir Pekan).
              </li>
            </ul>
          </div>

          <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-sky-300">
              <Users size={15} className="shrink-0" />
              <span>Alur Proyek Client &amp; PMO</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Di hari kerja, tamu <strong className="text-white">Client</strong>{' '}
              datang ke kantor dan duduk briefing bersama{' '}
              <strong className="text-sky-300">Clara (PMO)</strong> selama 5
              detik sebelum proyek masuk daftar tugas. Selesaikan puzzle tugas
              PM, lalu tim UI/UX → Programmer → QA bekerja otomatis (klik NPC
              untuk memberi semangat!).
            </p>
          </div>

          <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-violet-300">
              <Home size={15} className="shrink-0" />
              <span>Upgrade Hunian &amp; Studio</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Gunakan <strong className="text-amber-300">Dompet Pribadi</strong>{' '}
              untuk upgrade kos menjadi{' '}
              <strong className="text-violet-300">Rumah Minimalis</strong> (Rp
              3,5 Jt) atau{' '}
              <strong className="text-violet-300">Executive Villa</strong> (Rp
              8,5 Jt) lengkap dengan Meja Home Office remote, Ruang TV, &amp;
              Plunge Pool. Progres otomatis tersimpan di browser Anda.
            </p>
          </div>
        </div>

        {/* Footer Actions: Reset Progres + Continue */}
        <div className="px-4 py-3 border-t border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-2.5">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-500/60 text-slate-300 hover:text-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Reset Progres</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-rose-300 font-semibold">
                Hapus semua save &amp; mulai dari Hari 1?
              </span>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  onClose();
                }}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
              >
                Ya, Reset
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 ml-auto">
            {onOpenCareer && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCareer();
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/50 text-violet-200 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trophy size={14} />
                <span>Karier &amp; SP</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Building2 size={15} />
              <span>Kembali Bermain</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
