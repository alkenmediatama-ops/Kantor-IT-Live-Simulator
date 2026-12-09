import React from 'react';
import {
  Briefcase,
  Lock,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatRupiah, getCalendarInfo, PROFESSIONS } from '../data/officeData';
import { ActiveScene, ProfessionId } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  selectedProfession: ProfessionId;
  onSelectProfession: (id: ProfessionId) => void;
  onStartGame: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  officeBalance: number;
  personalWallet: number;
  currentDay: number;
  hasSavedCareer: boolean;
  activeScene?: ActiveScene;
  onResetCareer: () => void;
  onSecretTitleTap?: () => void;
  isDebugUnlocked?: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedProfession,
  onSelectProfession,
  onStartGame,
  isMuted,
  onToggleMute,
  officeBalance,
  personalWallet,
  currentDay,
  hasSavedCareer,
  activeScene = 'HOME',
  onResetCareer,
  onSecretTitleTap,
  isDebugUnlocked = false,
}) => {
  const activeRole =
    PROFESSIONS.find((p) => p.id === selectedProfession) ?? PROFESSIONS[0];
  const cal = getCalendarInfo(currentDay);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/68 p-2.5 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-lg max-h-[94dvh] overflow-y-auto bg-slate-900/96 border border-slate-700/80 rounded-2xl p-3.5 sm:p-6 md:p-7 shadow-2xl">
        {/* Header with SVG Logo */}
        <div className="flex items-center justify-between gap-3 mb-3 sm:mb-5">
          <button
            type="button"
            onClick={onSecretTitleTap}
            className="flex items-center gap-3 min-w-0 text-left cursor-pointer touch-manipulation-strict"
          >
            <svg
              width="40"
              height="40"
              viewBox="0 0 42 42"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="42" height="42" rx="10" fill="#F59E0B" />
              <path
                d="M11 29V15L21 10L31 15V29"
                stroke="#0F172A"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <rect
                x="16"
                y="20"
                width="10"
                height="9"
                rx="1.5"
                fill="#0F172A"
              />
              <path
                d="M15 16H27"
                stroke="#0F172A"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-slate-50 leading-tight truncate">
                Kantor Agent 3D
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Simulasi Kerja Harian · v1.0 Playtest
                {isDebugUnlocked && (
                  <span className="ml-1.5 text-fuchsia-400 font-bold">
                    (Debug)
                  </span>
                )}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? 'Nyalakan Suara' : 'Matikan Suara'}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>

        {(currentDay > 1 || hasSavedCareer) && (
          <div className="flex items-center justify-between gap-2 text-xs text-amber-400 font-mono-tabular mb-4 pb-3 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{cal.calendarLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-300">
                Kas Kantor: {formatRupiah(officeBalance)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">
                Dompet: {formatRupiah(personalWallet)}
              </span>
            </div>
            {hasSavedCareer && (
              <button
                type="button"
                onClick={onResetCareer}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-sans font-semibold text-slate-300 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            )}
          </div>
        )}

        {/* Role Selector */}
        <div className="mb-4">
          <div className="text-xs font-semibold text-slate-300 mb-2">
            Pilih Peran Anda untuk Proyek Ini
          </div>
          <div className="space-y-2">
            {PROFESSIONS.map((prof) => {
              const isSelected = prof.id === selectedProfession;
              return (
                <button
                  key={prof.id}
                  type="button"
                  disabled={!prof.available}
                  onClick={() => prof.available && onSelectProfession(prof.id)}
                  className={`w-full min-h-[48px] text-left px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500 text-slate-50 cursor-pointer'
                      : prof.available
                        ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-slate-600 cursor-pointer'
                        : 'bg-slate-950/60 border-slate-800/70 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: prof.accentHex }}
                      />
                      <span className="text-sm font-bold truncate">
                        {prof.title}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 truncate">
                      {prof.statusText}
                    </div>
                  </div>
                  {prof.available ? (
                    <Briefcase size={17} className="text-amber-400 shrink-0" />
                  ) : (
                    <Lock size={15} className="text-slate-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="text-xs text-slate-300 leading-relaxed bg-slate-950/70 border border-slate-800 rounded-xl p-3 mb-4">
          <span className="font-semibold text-amber-400">
            {activeRole.title}:{' '}
          </span>
          {activeRole.summary}
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onStartGame}
            className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
          >
            <Play size={18} fill="currentColor" />
            <span>
              {hasSavedCareer
                ? activeScene === 'HOME'
                  ? 'Lanjutkan di Kos'
                  : activeScene === 'NEIGHBORHOOD'
                    ? 'Lanjutkan di Lingkungan Rumah'
                    : activeScene === 'PUBLIC_SPACE'
                      ? 'Lanjutkan di Ruang Publik'
                      : 'Lanjutkan di Kantor'
                : 'Mulai Hari di Kos (06:30)'}
            </span>
          </button>

          <PWAInstallButton />
        </div>

        <p className="mt-3 text-center text-[11px] text-slate-400">
          Ketuk Meja PM atau Daftar Tugas · Cubit layar untuk zoom · Seret untuk
          putar kamera
        </p>
      </div>
    </div>
  );
};
