import React from 'react';
import { Clock, Home, Moon } from 'lucide-react';
import { OVERTIME_PAY_MULTIPLIER } from '../data/officeData';

interface OvertimeDecisionModalProps {
  remainingTasksCount: number;
  completedTasksCount: number;
  activeProjectTitle: string | null;
  currentEnergy: number;
  reputation: number;
  onChooseGoHome: () => void;
  onChooseOvertime: () => void;
}

export const OvertimeDecisionModal: React.FC<OvertimeDecisionModalProps> = ({
  remainingTasksCount,
  completedTasksCount,
  activeProjectTitle,
  currentEnergy,
  reputation,
  onChooseGoHome,
  onChooseOvertime,
}) => {
  const hasPendingPmTasks = remainingTasksCount > 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <Clock size={22} />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-amber-400 font-semibold truncate">
              {hasPendingPmTasks
                ? `Pukul 17:00 · Masih Ada ${remainingTasksCount} Tugas PM Belum Selesai`
                : activeProjectTitle
                  ? `Pukul 17:00 · Proyek "${activeProjectTitle}" Sedang Berjalan`
                  : 'Pukul 17:00 · Jam Kerja Reguler Berakhir'}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-50">
              Jam Pulang Kantor (17:00)
            </h2>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed mb-4">
          Tugas PM selesai:{' '}
          <strong className="text-slate-100">{completedTasksCount}</strong> ·
          Energi tersisa{' '}
          <strong className="text-sky-300 font-mono-tabular">
            {currentEnergy}%
          </strong>{' '}
          · Reputasi Studio{' '}
          <strong className="text-emerald-300 font-mono-tabular">
            {reputation}%
          </strong>
          .
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Option 1: Lembur (17:00 - 21:00) */}
          <div className="bg-indigo-950/40 border border-indigo-500/50 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm mb-2">
                <Moon size={16} className="text-amber-400" />
                <span>Lembur (17:00 – 21:00)</span>
              </div>
              <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed">
                <li>• Perpanjang kerja kantor hingga malam pukul 21:00.</li>
                <li className="text-emerald-300 font-medium">
                  • Upah tugas PM dikali {OVERTIME_PAY_MULTIPLIER}× (Fee Dasar +
                  Bonus Kecepatan) langsung masuk ke Dompet Pribadi.
                </li>
                <li className="text-sky-300">
                  • Tim tetap bekerja melanjutkan progres proyek aktif.
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={onChooseOvertime}
              className="w-full min-h-[44px] py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
            >
              Lembur (17:00 – 21:00)
            </button>
          </div>

          {/* Option 2: Pulang ke Rumah */}
          <div className="bg-slate-950/85 border border-slate-700 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-slate-100 font-bold text-sm mb-2">
                <Home size={16} className="text-sky-400" />
                <span>Pulang ke Rumah</span>
              </div>
              <ul className="text-xs text-slate-400 space-y-1.5 leading-relaxed">
                <li>
                  • Berjalan menuju Pintu Keluar Kantor dan memilih transportasi
                  pulang.
                </li>
                {hasPendingPmTasks ? (
                  <li className="text-emerald-400 font-medium">
                    • Aman: Sisa tugas PM dapat dilanjutkan esok hari tanpa penalti Reputasi (selama masih dalam batas deadline).
                  </li>
                ) : (
                  <li className="text-emerald-400">
                    • Progres proyek aman dilanjutkan esok hari.
                  </li>
                )}
                <li className="text-sky-300">
                  • Bisa masak, mandi, dan tidur di Kos untuk pulih 100%.
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={onChooseGoHome}
              className="w-full min-h-[44px] py-2.5 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
            >
              Pulang ke Rumah
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
