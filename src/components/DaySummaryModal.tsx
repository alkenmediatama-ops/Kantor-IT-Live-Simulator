import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Home,
  Store,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../data/officeData';
import { DaySummaryData } from '../types/game';

interface DaySummaryModalProps {
  summary: DaySummaryData;
  onOpenShop: () => void;
  onNextDay: () => void;
  onReturnTitle: () => void;
}

export const DaySummaryModal: React.FC<DaySummaryModalProps> = ({
  summary,
  onOpenShop,
  onNextDay,
  onReturnTitle,
}) => {
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const weekly = summary.weeklyReport;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
            <CheckCircle2 size={22} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-sky-400 font-semibold">
                {summary.isWeekend
                  ? 'Lembur Akhir Pekan (17:00)'
                  : summary.wasOvertime
                    ? 'Selesai Lembur (21:00)'
                    : summary.leftEarly
                      ? 'Pulang Pukul 17:00'
                      : 'Pukul 17:00 · Shift Berakhir'}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                  summary.isWeekend
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                }`}
              >
                {summary.dayTypeLabel}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-50 truncate mt-0.5">
              Rekap Harian · {summary.calendarLabel}
            </h2>
          </div>
        </div>

        {/* Weekly Summary Report (Friday 17:00 - Project-Based, No Fixed Payroll Drain) */}
        {weekly && (
          <div className="rounded-xl border bg-amber-950/25 border-amber-500/45 p-3.5 sm:p-4 mb-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800/80">
              <div className="flex items-center gap-2 font-extrabold text-amber-300 text-xs sm:text-sm">
                <BarChart3 size={16} className="shrink-0" />
                <span>Ringkasan Mingguan (Minggu ke-{weekly.weekNumber})</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] font-bold">
                {summary.wasOvertime ? 'JUMAT 21:00' : 'JUMAT 17:00'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300">Proyek Tuntas Minggu Ini</span>
              <span className="font-mono-tabular font-bold text-slate-100">
                {weekly.projectsCompletedThisWeek} proyek
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300">
                Pemasukan Kas Kantor Minggu Ini
              </span>
              <span className="font-mono-tabular font-bold text-emerald-300">
                +{formatRupiah(weekly.officeEarnedThisWeek)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300">
                Pendapatan Dompet Pribadi Minggu Ini
              </span>
              <span className="font-mono-tabular font-bold text-amber-300">
                +{formatRupiah(weekly.personalEarnedThisWeek)}
              </span>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/90 p-2.5 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-300">
                Rincian Pemasukan Proyek (Senin – Jumat)
              </div>
              {weekly.revenueItems.length === 0 ? (
                <div className="text-[11px] text-slate-500">
                  Belum ada proyek yang dirilis ke Kas Kantor minggu ini.
                </div>
              ) : (
                <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                  {weekly.revenueItems.map((item, idx) => (
                    <div
                      key={`${item.contractTitle}-${idx}`}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="text-slate-300 truncate">
                        {item.dayLabel} · {item.contractTitle}
                      </span>
                      <span className="font-mono-tabular font-bold text-emerald-300 shrink-0">
                        +{formatRupiah(item.totalOfficeIncome)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="pt-0.5 text-[11px] text-slate-400">
              Akumulasi 100% pemasukan proyek ke Kas Kantor · Tanpa potongan gaji tetap saat studio kosong.
            </div>
          </div>
        )}

        {/* Daily Metrics */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-2 text-xs sm:text-sm mb-4">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Tugas PM Selesai</span>
            <span className="font-mono-tabular font-semibold text-slate-100">
              {summary.tasksCompleted} / {summary.totalTasks} tugas
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Proyek Dirilis Hari Ini</span>
            <span className="font-mono-tabular font-semibold text-amber-300">
              {summary.contractsCompletedToday} proyek
            </span>
          </div>
          {summary.activeProjectTitle && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2.5 py-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Proyek Berjalan</span>
                <span className="font-semibold text-sky-300 truncate">
                  {summary.activeProjectTitle}
                </span>
              </div>
              {summary.activeProjectStageLabel && (
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {summary.activeProjectStageLabel} (dilanjutkan hari berikutnya)
                </div>
              )}
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-slate-400">
              Pemasukan Kas Kantor Hari Ini (100%)
            </span>
            <span className="font-mono-tabular font-semibold text-emerald-400">
              +{formatRupiah(summary.officeEarningsToday)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">
              Pemasukan Dompet Pribadi Hari Ini
            </span>
            <span className="font-mono-tabular font-semibold text-amber-300">
              +{formatRupiah(summary.personalEarningsToday)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Reputasi Studio</span>
            <span
              className={`font-mono-tabular font-semibold ${
                summary.reputationChange < 0
                  ? 'text-rose-400'
                  : 'text-emerald-300'
              }`}
            >
              {summary.newReputation}%{' '}
              {summary.reputationChange < 0 ? `(${summary.reputationChange}%)` : ''}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Pemulihan Energi (Tidur)</span>
            <span className="font-mono-tabular font-semibold text-sky-300">
              100% saat Tidur di Kos
            </span>
          </div>

          {/* Dual Wallets Closing Balances */}
          <div className="pt-2.5 border-t border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-100 flex items-center gap-1.5">
                <Building2 size={15} className="text-emerald-400" />
                <span>Saldo Kas Kantor</span>
              </span>
              <span className="text-sm sm:text-base font-extrabold font-mono-tabular text-emerald-300">
                {formatRupiah(summary.newOfficeBalance)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-100 flex items-center gap-1.5">
                <Wallet size={15} className="text-amber-400" />
                <span>Saldo Dompet Pribadi</span>
              </span>
              <span className="text-sm sm:text-base font-extrabold font-mono-tabular text-amber-300">
                {formatRupiah(summary.newPersonalWallet)}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onNextDay}
            className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
          >
            <Home size={17} />
            <span>Pulang ke Rumah</span>
            <ArrowRight size={17} />
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Store size={17} />
            <span>Toko Upgrade &amp; Ekspansi</span>
          </button>

          {!confirmResetOpen ? (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="w-full min-h-[40px] py-2 px-4 rounded-xl bg-slate-800/85 hover:bg-slate-800 text-slate-300 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Home size={14} />
              <span>Ganti Peran (Reset Karier)</span>
            </button>
          ) : (
            <div className="rounded-xl bg-rose-950/45 border border-rose-500/50 p-3 space-y-2">
              <div className="text-[11px] text-rose-200 text-center font-medium">
                Kembali ke menu Pilih Peran akan mereset progres karier, kas,
                upgrade, dan reputasi ke awal. Lanjutkan?
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="min-h-[38px] py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="min-h-[38px] py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  Ya, Reset Karier
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
