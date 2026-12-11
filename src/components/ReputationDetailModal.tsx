import React from 'react';
import { CheckCircle2, Info, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { getCalendarInfo } from '../data/officeData';
import { DailyTask, ReputationLogEntry } from '../types/game';

interface ReputationDetailModalProps {
  dayNumber: number;
  reputation: number;
  tasks: DailyTask[];
  isOvertime: boolean;
  reputationLogs: ReputationLogEntry[];
  onClose: () => void;
}

export const ReputationDetailModal: React.FC<ReputationDetailModalProps> = ({
  dayNumber,
  reputation,
  tasks,
  isOvertime,
  reputationLogs,
  onClose,
}) => {
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const totalTasks = tasks.length;
  const allCompleted = totalTasks > 0 && completedCount === totalTasks;
  const totalDelta = reputation - 100;
  const cal = getCalendarInfo(dayNumber);

  const statusTier =
    reputation >= 90
      ? {
          label: 'Sangat Baik',
          badgeClass:
            'bg-emerald-500/20 border-emerald-500/40 text-emerald-300',
          barClass: 'bg-emerald-400',
        }
      : reputation >= 70
        ? {
            label: 'Stabil',
            badgeClass: 'bg-amber-500/20 border-amber-500/40 text-amber-300',
            barClass: 'bg-amber-400',
          }
        : {
            label: 'Perlu Perhatian',
            badgeClass: 'bg-rose-500/20 border-rose-500/40 text-rose-300',
            barClass: 'bg-rose-500',
          };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl p-4 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400 shrink-0">
              {reputation >= 70 ? (
                <ShieldCheck size={22} />
              ) : (
                <ShieldAlert size={22} />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-sky-400 truncate">
                Papan Kaca Flowchart · {cal.calendarLabel}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-50 truncate">
                Detail Perhitungan Reputasi
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Detail Reputasi"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Score Overview Card */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 sm:p-4 mb-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <div className="text-xs text-slate-400">Reputasi Proyek Saat Ini</div>
              <div className="text-2xl font-extrabold font-mono-tabular text-slate-50">
                {reputation}%
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${statusTier.badgeClass}`}
            >
              {statusTier.label}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full ${statusTier.barClass} transition-all duration-300`}
              style={{ width: `${reputation}%` }}
            />
          </div>
        </div>

        {/* Formula & Live Breakdown */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-2.5 text-xs mb-4">
          <div className="text-xs font-bold text-slate-200 mb-1">
            Rincian Perhitungan
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Reputasi Dasar Awal</span>
            <span className="font-mono-tabular font-semibold text-slate-100">
              100%
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Perubahan Reputasi Bersih</span>
            <span
              className={`font-mono-tabular font-semibold ${
                totalDelta < 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {totalDelta > 0 ? `+${totalDelta}%` : `${totalDelta}%`}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">
              Progres Tugas ({cal.dayName})
            </span>
            <span className="font-mono-tabular font-semibold text-amber-300">
              {completedCount}/{totalTasks} tugas
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Status Pulang Pukul 17:00</span>
            <span
              className={`font-semibold text-right ${
                allCompleted
                  ? 'text-emerald-400'
                  : isOvertime
                    ? 'text-sky-300'
                    : 'text-emerald-300'
              }`}
            >
              {isOvertime
                ? 'Lembur aktif (progres dipercepat)'
                : 'Aman (0% penalti pulang tepat waktu)'}
            </span>
          </div>
          <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
            <span className="font-bold text-slate-100">Reputasi Studio Saat Ini</span>
            <span className="font-mono-tabular font-extrabold text-sky-300">
              {reputation}%
            </span>
          </div>
        </div>

        {/* Reputation Rules */}
        <div className="bg-slate-950/65 border border-slate-800/90 rounded-xl p-3.5 text-xs mb-4 space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-slate-200 mb-1">
            <Info size={14} className="text-sky-400 shrink-0" />
            <span>Aturan Penilaian Reputasi</span>
          </div>
          <div className="text-slate-300 flex items-start gap-2">
            <CheckCircle2
              size={14}
              className="text-emerald-400 shrink-0 mt-0.5"
            />
            <span>
              Rilis proyek sesuai deadline &amp; kualitas ≥ 50%: reputasi naik{' '}
              <strong className="text-emerald-300">+2% s.d. +3%</strong> (maks. 100%).
            </span>
          </div>
          <div className="text-slate-300 flex items-start gap-2">
            <CheckCircle2 size={14} className="text-sky-400 shrink-0 mt-0.5" />
            <span>
              Pulang tepat waktu pukul 17:00 sebelum deadline: reputasi aman{' '}
              <strong className="text-emerald-300">(0% penalti)</strong>, sisa tugas lanjut esok hari.
            </span>
          </div>
          <div className="text-slate-300 flex items-start gap-2">
            <ShieldAlert size={14} className="text-rose-400 shrink-0 mt-0.5" />
            <span>
              Penalti hanya berlaku jika melewati deadline proyek{' '}
              <strong className="text-rose-400">-8%</strong>, kualitas produk &lt; 50%{' '}
              <strong className="text-rose-400">-5%</strong>, atau terlambat masuk kantor &gt; 09:00 di Hari Kerja{' '}
              <strong className="text-rose-400">-2%</strong>.
            </span>
          </div>
        </div>

        {/* Daily History */}
        <div className="mb-4">
          <div className="text-xs font-bold text-slate-200 mb-2">
            Riwayat Reputasi per Hari
          </div>
          {reputationLogs.length === 0 ? (
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 text-xs text-slate-400">
              Belum ada rekap akhir hari. Selesaikan shift hari pertama untuk
              melihat riwayat perhitungan reputasi di sini.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {reputationLogs.map((entry, idx) => (
                <div
                  key={`${entry.dayNumber}-${idx}`}
                  className="bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-100 truncate">
                      {getCalendarInfo(entry.dayNumber).calendarLabel} ·{' '}
                      {entry.tasksCompleted}/{entry.totalTasks} tugas
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {entry.reason}
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono-tabular">
                    <div
                      className={`font-bold ${
                        entry.delta < 0 ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {entry.delta > 0
                        ? `+${entry.delta}%`
                        : entry.delta < 0
                          ? `${entry.delta}%`
                          : '±0%'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Jadi {entry.resultingReputation}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
        >
          Tutup
        </button>
      </div>
    </div>
  );
};
