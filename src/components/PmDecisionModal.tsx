import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  MessageSquareWarning,
  ShieldCheck,
} from 'lucide-react';
import { PmDecisionEvent, PmDecisionOption } from '../types/game';

interface PmDecisionModalProps {
  event: PmDecisionEvent;
  projectTitle: string;
  reputation: number;
  qualityScore: number;
  onChoose: (option: PmDecisionOption) => void;
}

export const PmDecisionModal: React.FC<PmDecisionModalProps> = ({
  event,
  projectTitle,
  reputation,
  qualityScore,
  onChoose,
}) => {
  const isBugEvent = event.id === 'bug_kritis_jumat';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/86 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-slate-900 border border-amber-500/50 rounded-2xl p-4 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start gap-3 mb-4">
          <div
            className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
              isBugEvent
                ? 'bg-rose-500/20 border-rose-500/45 text-rose-300'
                : 'bg-amber-500/20 border-amber-500/45 text-amber-300'
            }`}
          >
            {isBugEvent ? (
              <AlertTriangle size={22} />
            ) : (
              <MessageSquareWarning size={22} />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-amber-400 truncate">
              Keputusan PM (Waktu Dijeda) · {event.senderLabel}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-50 leading-snug mt-0.5">
              {event.title}
            </h2>
          </div>
        </div>

        {/* Project & Current Metrics Strip */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl px-3.5 py-2.5 mb-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-200 truncate">
            Proyek: <strong className="text-white">{projectTitle}</strong>
          </span>
          <div className="flex items-center gap-3 font-mono-tabular shrink-0">
            <span className="text-emerald-300 font-bold">
              Kualitas: {qualityScore}%
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-sky-300 font-bold flex items-center gap-1">
              <ShieldCheck size={13} />
              <span>Rep {reputation}%</span>
            </span>
          </div>
        </div>

        {/* Dilemma Description */}
        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed mb-4 bg-slate-950/60 border border-slate-800/80 rounded-xl p-3.5">
          {event.description}
        </p>

        {/* Decision Options */}
        <div className="space-y-2.5">
          {event.options.map((opt) => {
            const minRep = opt.minReputation ?? 0;
            const locked = reputation < minRep;

            return (
              <button
                key={opt.id}
                type="button"
                disabled={locked}
                onClick={() => onChoose(opt)}
                className={`w-full min-h-[56px] text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                  locked
                    ? 'bg-slate-950/60 border-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-slate-950/90 border-slate-700 hover:border-amber-400 hover:bg-slate-800/90 text-slate-100 cursor-pointer active:scale-[0.99]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-extrabold flex items-center gap-2">
                    <span>{opt.label}</span>
                    {locked && (
                      <span className="text-[10px] font-bold text-rose-300 font-mono-tabular">
                        (Reputasi {reputation}% / {minRep}%)
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      locked ? 'text-slate-500' : 'text-amber-300 font-medium'
                    }`}
                  >
                    {opt.effectSummary}
                  </div>
                </div>

                <div className="shrink-0">
                  {locked ? (
                    <Lock size={18} className="text-slate-500" />
                  ) : (
                    <CheckCircle2 size={20} className="text-emerald-400" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
