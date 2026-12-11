import React from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  FolderPlus,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { formatRupiah } from '../data/officeData';
import { ProjectCompletionData } from '../types/game';

interface ProjectCompleteModalProps {
  completion: ProjectCompletionData;
  onTakeNewProject: () => void;
  onContinueDay: () => void;
}

export const ProjectCompleteModal: React.FC<ProjectCompleteModalProps> = ({
  completion,
  onTakeNewProject,
  onContinueDay,
}) => {
  const gradeColors =
    completion.grade === 'S'
      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
      : completion.grade === 'A'
        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
        : 'bg-sky-500/20 border-sky-400 text-sky-300';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-slate-900 border border-emerald-500/50 rounded-2xl p-4 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <Trophy size={24} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                <Sparkles size={13} />
                <span>Estafet Tim Tuntas!</span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-50 truncate">
                Proyek Selesai &amp; Rilis!
              </h2>
            </div>
          </div>

          <div
            className={`px-3 py-1.5 rounded-xl border text-center shrink-0 ${gradeColors}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-85">
              Peringkat
            </div>
            <div className="text-xl font-black font-mono-tabular leading-none mt-0.5">
              {completion.grade}
            </div>
          </div>
        </div>

        {/* Project Identity */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 mb-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-100 truncate">
                {completion.title}
              </div>
              <div className="text-xs text-slate-400 truncate">
                Klien: {completion.clientName} · Skala {completion.scale}
              </div>
            </div>
            <span
              className={`px-2 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                completion.onDeadline
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              }`}
            >
              {completion.daysTaken}/{completion.deadlineDays} Hari
            </span>
          </div>
        </div>

        {/* Quality Score Breakdown */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 sm:p-4 mb-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Award size={14} className="text-amber-400" />
              <span>Kualitas Produk ({completion.qualityPct}%)</span>
            </span>
            <span className="text-lg font-extrabold font-mono-tabular text-amber-300">
              {completion.totalQualityScore} Poin
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2.5 py-2 flex items-center justify-between">
              <span className="text-amber-300 font-medium">Perencanaan PM</span>
              <span className="font-mono-tabular font-bold text-slate-100">
                +{completion.pmScore}
              </span>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2.5 py-2 flex items-center justify-between">
              <span className="text-pink-300 font-medium">+Desain (Alya)</span>
              <span className="font-mono-tabular font-bold text-slate-100">
                +{completion.designScore}
              </span>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2.5 py-2 flex items-center justify-between">
              <span className="text-sky-300 font-medium">+Kode (Arga)</span>
              <span className="font-mono-tabular font-bold text-slate-100">
                +{completion.codeScore}
              </span>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2.5 py-2 flex items-center justify-between">
              <span className="text-emerald-300 font-medium">+Kualitas (Tim QA)</span>
              <span className="font-mono-tabular font-bold text-slate-100">
                +{completion.qaScore}
              </span>
            </div>
            {completion.hqQualityBonusPoints && completion.hqQualityBonusPoints > 0 ? (
              <div className="col-span-2 bg-amber-500/10 border border-amber-500/35 rounded-lg px-2.5 py-2 flex items-center justify-between">
                <span className="text-amber-300 font-semibold">
                  Bonus Ruang Server Kaca (+15% Kualitas)
                </span>
                <span className="font-mono-tabular font-bold text-amber-200">
                  +{completion.hqQualityBonusPoints} Poin
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Payout Summary (100% Kas Kantor) */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-2 text-xs sm:text-sm mb-4">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Pembayaran Kontrak Klien</span>
            <span className="font-mono-tabular font-semibold text-slate-200">
              {formatRupiah(completion.basePayout)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Bonus Kualitas Studio</span>
            <span className="font-mono-tabular font-semibold text-amber-300">
              {completion.qualityBonus > 0
                ? `+${formatRupiah(completion.qualityBonus)}`
                : 'Rp 0'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Total Nilai Proyek</span>
            <span className="font-mono-tabular font-bold text-slate-100">
              {formatRupiah(completion.totalPayout)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Reputasi Studio</span>
            <span
              className={`font-mono-tabular font-semibold ${
                completion.reputationDelta < 0
                  ? 'text-rose-400'
                  : 'text-sky-300'
              }`}
            >
              {completion.newReputation}%{' '}
              {completion.reputationDelta > 0
                ? `(+${completion.reputationDelta}%)`
                : completion.reputationDelta < 0
                  ? `(${completion.reputationDelta}%)`
                  : ''}
            </span>
          </div>
          <div className="pt-2.5 border-t border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-100 flex items-center gap-1.5">
                <Building2 size={15} className="text-emerald-400" />
                <span>100% Kas Kantor</span>
              </span>
              <span className="text-sm sm:text-base font-extrabold font-mono-tabular text-emerald-300">
                +{formatRupiah(completion.officeSharePayout)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Saldo Kas Kantor Sekarang</span>
              <span className="font-mono-tabular font-bold text-emerald-300">
                {formatRupiah(completion.newOfficeBalance)}
              </span>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-400 leading-relaxed">
            Seluruh pembayaran kontrak (100%) masuk ke Kas Kantor. Penghasilan
            Dompet Pribadi berasal murni dari fee tugas &amp; bonus kecepatan PM.
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onTakeNewProject}
            className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
          >
            <FolderPlus size={18} />
            <span>Ambil Proyek Baru</span>
          </button>
          <button
            type="button"
            onClick={onContinueDay}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <CheckCircle2 size={15} className="text-emerald-400" />
            <span>Kembali</span>
          </button>
        </div>
      </div>
    </div>
  );
};
