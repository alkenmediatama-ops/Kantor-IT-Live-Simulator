import React from 'react';
import {
  Brain,
  Lightbulb,
  MessageCircleHeart,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { ParkCitizenProfile } from '../types/game';

interface CitizenDialogModalProps {
  citizen: ParkCitizenProfile;
  greetingText: string;
  alreadyChattedToday: boolean;
  stressReliefAmount: number;
  onClose: () => void;
}

export const CitizenDialogModal: React.FC<CitizenDialogModalProps> = ({
  citizen,
  greetingText,
  alreadyChattedToday,
  stressReliefAmount,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-4 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300 shrink-0">
              <MessageCircleHeart size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[10px] font-extrabold">
                  WARGA TAMAN KOTA
                </span>
              </div>
              <h2 className="text-lg font-extrabold text-slate-50 mt-1 truncate">
                {citizen.name}
              </h2>
              <div className="text-xs text-slate-400">{citizen.role}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Friendly Quote */}
        <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 text-sm text-slate-100 leading-relaxed mb-3">
          &ldquo;{greetingText}&rdquo;
        </div>

        {/* Local Tip */}
        <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2 mb-3.5">
          <Lightbulb size={15} className="text-amber-400 shrink-0 mt-0.5" />
          <span>{citizen.localTip}</span>
        </div>

        {/* Stress Relief Status Badge */}
        {alreadyChattedToday ? (
          <div className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300 flex items-center gap-2 mb-4">
            <UserCheck size={15} className="text-sky-400 shrink-0" />
            <span>
              Sudah mengobrol dengan {citizen.name.split(' ')[0]} hari ini. Sapa
              warga lain untuk relaksasi tambahan!
            </span>
          </div>
        ) : (
          <div className="px-3 py-2 rounded-xl bg-teal-950/45 border border-teal-500/50 text-xs text-teal-200 font-bold flex items-center justify-between gap-2 mb-4">
            <span className="flex items-center gap-2">
              <Brain size={15} className="text-teal-300 shrink-0" />
              <span>Obrolan hangat meredakan penat kerja!</span>
            </span>
            <span className="px-2 py-0.5 rounded bg-teal-500/20 text-teal-200 font-mono-tabular inline-flex items-center gap-1 shrink-0">
              <Sparkles size={11} />-{stressReliefAmount}% Stress
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer transition-colors"
        >
          Pamit &amp; Lanjutkan Jalan
        </button>
      </div>
    </div>
  );
};
