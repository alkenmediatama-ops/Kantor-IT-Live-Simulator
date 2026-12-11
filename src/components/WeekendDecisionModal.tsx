import React from 'react';
import {
  Briefcase,
  CalendarDays,
  Coffee,
  Moon,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  formatRupiah,
  getCalendarInfo,
  OVERTIME_PAY_MULTIPLIER,
} from '../data/officeData';

interface WeekendDecisionModalProps {
  dayNumber: number;
  currentEnergy: number;
  officeBalance: number;
  personalWallet: number;
  activeProjectTitle: string | null;
  pendingTasksCount: number;
  onChooseRestAtHome: () => void;
  onChooseWeekendOvertime: () => void;
}

export const WeekendDecisionModal: React.FC<WeekendDecisionModalProps> = ({
  dayNumber,
  currentEnergy,
  officeBalance,
  personalWallet,
  activeProjectTitle,
  pendingTasksCount,
  onChooseRestAtHome,
  onChooseWeekendOvertime,
}) => {
  const cal = getCalendarInfo(dayNumber);
  const nextCal = getCalendarInfo(dayNumber + 1);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-xl max-h-[92dvh] overflow-y-auto bg-slate-900 border border-amber-500/40 rounded-2xl p-4 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <CalendarDays size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-amber-300">
                  {cal.calendarLabel} · 09:00
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-extrabold tracking-wider">
                  AKHIR PEKAN
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-50 mt-0.5">
                Akhir Pekan Tiba!
              </h2>
            </div>
          </div>
        </div>

        {/* Status Snapshot */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 mb-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Energi PM</div>
            <div className="text-sm font-extrabold font-mono-tabular text-sky-300 mt-0.5">
              {currentEnergy}%
            </div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Kas Kantor</div>
            <div
              className={`text-sm font-extrabold font-mono-tabular mt-0.5 ${
                officeBalance < 0 ? 'text-rose-400' : 'text-emerald-300'
              }`}
            >
              {formatRupiah(officeBalance)}
            </div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Dompet Pribadi</div>
            <div className="text-sm font-extrabold font-mono-tabular text-amber-300 mt-0.5">
              {formatRupiah(personalWallet)}
            </div>
          </div>
        </div>

        {activeProjectTitle && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-sky-950/35 border border-sky-700/50 text-xs text-sky-200 flex items-center gap-2">
            <Briefcase size={15} className="text-sky-400 shrink-0" />
            <span>
              Proyek aktif: <strong>{activeProjectTitle}</strong>
              {pendingTasksCount > 0
                ? ` · ${pendingTasksCount} tugas PM menunggu.`
                : ' · PIC divisi aktif siap dipanggil saat Anda di kantor.'}
            </span>
          </div>
        )}

        {/* Two Weekend Choices */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Option 1: Libur & Istirahat di Rumah */}
          <div className="bg-emerald-950/25 border border-emerald-600/50 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm mb-2">
                <Coffee size={17} className="text-emerald-400 shrink-0" />
                <span>Libur &amp; Istirahat di Rumah</span>
              </div>
              <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed">
                <li>
                  • Melewati shift hari ini dan langsung menuju{' '}
                  <strong className="text-slate-100">
                    {nextCal.calendarLabel} (09:00)
                  </strong>
                  .
                </li>
                <li className="text-emerald-300 font-medium">
                  • Energi PM pulih penuh ke 100% &amp; stres kerja mereda.
                </li>
                <li className="text-slate-400">
                  • Tidak ada penalti reputasi saat libur akhir pekan.
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={onChooseRestAtHome}
              className="w-full min-h-[46px] py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles size={15} />
              <span>Libur &amp; Istirahat di Rumah</span>
            </button>
          </div>

          {/* Option 2: Masuk Lembur Akhir Pekan */}
          <div className="bg-amber-950/25 border border-amber-500/50 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm mb-2">
                <Moon size={17} className="text-amber-400 shrink-0" />
                <span>Masuk Lembur Akhir Pekan</span>
              </div>
              <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed">
                <li>
                  • Kantor buka untuk lembur{' '}
                  <strong className="text-slate-100">09:00 – 17:00</strong>.
                </li>
                <li className="text-sky-300">
                  • Hanya PIC divisi tahap aktif yang hadir lembur di meja (+Rp 50rb tunjangan Kas Kantor); divisi lain tetap libur.
                </li>
                <li className="text-amber-300 font-semibold flex items-start gap-1">
                  <Wallet size={13} className="shrink-0 mt-0.5" />
                  <span>
                    Upah Lembur Pribadi{' '}
                    <strong>{OVERTIME_PAY_MULTIPLIER}× per tugas</strong>{' '}
                    (Fee + Bonus Kecepatan) langsung ke{' '}
                    <strong>Dompet Pribadi</strong>!
                  </span>
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={onChooseWeekendOvertime}
              className="w-full min-h-[46px] py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Briefcase size={15} />
              <span>Masuk Lembur Akhir Pekan</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
