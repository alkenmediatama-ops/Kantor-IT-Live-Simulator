import React from 'react';
import {
  AlertTriangle,
  Bike,
  Bus,
  Clock,
  Footprints,
  Moon,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  ANGKOT_COMMUTE_DELAY_MIN,
  ANGKOT_COMMUTE_MIN,
  ANGKOT_DELAY_CHANCE,
  ANGKOT_FARE_RP,
  formatGameClock,
  formatRupiah,
  getCalendarInfo,
  LATE_ARRIVAL_REP_PENALTY,
  OFFICE_START_MINUTES,
  OJEK_COMMUTE_MIN,
  OJEK_FARE_RP,
  OVERTIME_PAY_MULTIPLIER,
  WALK_COMMUTE_MIN,
} from '../data/officeData';
import { CommuteOptionId } from '../types/game';

interface CommuteModalProps {
  dayNumber: number;
  minutesFromMidnight: number;
  personalWallet: number;
  hasFreshBuff: boolean;
  hunger: number;
  onSelectCommute: (option: CommuteOptionId) => void;
  onClose: () => void;
}

export const CommuteModal: React.FC<CommuteModalProps> = ({
  dayNumber,
  minutesFromMidnight,
  personalWallet,
  hasFreshBuff,
  hunger,
  onSelectCommute,
  onClose,
}) => {
  const cal = getCalendarInfo(dayNumber);
  const isEveningClosed = minutesFromMidnight >= 17 * 60;
  const canAffordAngkot = personalWallet >= ANGKOT_FARE_RP;
  const canAffordOjek = personalWallet >= OJEK_FARE_RP;
  const maxClock = 23 * 60 + 55;
  const estAngkot = Math.min(maxClock, minutesFromMidnight + ANGKOT_COMMUTE_MIN);
  const estAngkotDelay = Math.min(
    maxClock,
    minutesFromMidnight + ANGKOT_COMMUTE_DELAY_MIN
  );
  const estOjek = Math.min(maxClock, minutesFromMidnight + OJEK_COMMUTE_MIN);
  const estWalk = Math.min(maxClock, minutesFromMidnight + WALK_COMMUTE_MIN);
  const angkotNormalLate = !cal.isWeekend && estAngkot > OFFICE_START_MINUTES;
  const angkotDelayLate =
    !cal.isWeekend && estAngkotDelay > OFFICE_START_MINUTES;
  const ojekLate = !cal.isWeekend && estOjek > OFFICE_START_MINUTES;
  const walkLate = !cal.isWeekend && estWalk > OFFICE_START_MINUTES;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl p-4 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                  cal.isWeekend
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                    : 'bg-teal-500/20 border-teal-400/50 text-teal-300'
                }`}
              >
                {cal.dayTypeLabel}
              </span>
              <span className="text-xs text-slate-400 font-medium">
                {cal.calendarLabel} · {formatGameClock(minutesFromMidnight)}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-50 mt-1">
              {cal.isWeekend
                ? 'Berangkat Lembur Akhir Pekan?'
                : 'Pilih Transportasi ke Kantor'}
            </h2>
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

        {/* Dompet & Status Persiapan */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Wallet size={13} className="text-amber-400" />
              <span>Dompet Pribadi</span>
            </div>
            <div className="text-sm sm:text-base font-extrabold font-mono-tabular text-amber-300 mt-0.5">
              {formatRupiah(personalWallet)}
            </div>
          </div>

          <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Sparkles size={13} className="text-sky-400" />
              <span>Kondisi Pagi</span>
            </div>
            <div className="text-xs font-bold mt-1 flex flex-wrap items-center gap-1.5">
              <span
                className={
                  hasFreshBuff ? 'text-emerald-300' : 'text-slate-400'
                }
              >
                {hasFreshBuff ? 'Segar & Rapi (+15%)' : 'Belum Mandi'}
              </span>
              <span className="text-slate-600">·</span>
              <span
                className={
                  hunger < 25 ? 'text-rose-400' : 'text-amber-300'
                }
              >
                Kenyang {hunger}%
              </span>
            </div>
          </div>
        </div>

        {cal.isWeekend && !isEveningClosed && (
          <div className="mb-3.5 px-3 py-2.5 rounded-xl bg-amber-950/35 border border-amber-500/45 text-xs text-amber-200 flex items-start gap-2">
            <Moon size={15} className="text-amber-400 shrink-0 mt-0.5" />
            <span>
              Hari ini Akhir Pekan! Jika berangkat ke kantor, Anda masuk mode{' '}
              <strong className="text-amber-100">Lembur Akhir Pekan</strong>{' '}
              (hanya PIC divisi proyek aktif yang hadir jika ada tahap tim berjalan · Rp 50rb tunjangan Kas Kantor, upah tugas PM {OVERTIME_PAY_MULTIPLIER}× ke Dompet Pribadi).
            </span>
          </div>
        )}

        {isEveningClosed ? (
          <div className="rounded-xl bg-slate-950/90 border border-indigo-500/40 p-4 text-center space-y-3">
            <Moon size={28} className="text-indigo-400 mx-auto" />
            <div className="text-sm font-bold text-slate-100">
              Jam Kerja Kantor Sudah Berakhir
            </div>
            <p className="text-xs text-slate-400">
              Sekarang sudah pukul {formatGameClock(minutesFromMidnight)}.
              Gunakan Kasur di rumah untuk tidur sampai besok pagi (06:30) dan
              memulihkan Energi PM menjadi 100%.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs cursor-pointer"
            >
              Kembali ke Lingkungan Rumah
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Option 1: Angkot / KRL */}
            <button
              type="button"
              disabled={!canAffordAngkot}
              onClick={() => onSelectCommute('angkot')}
              className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                canAffordAngkot
                  ? 'bg-slate-950/85 border-slate-700 hover:border-sky-400 hover:bg-slate-800/80 cursor-pointer'
                  : 'bg-slate-950/40 border-slate-800 opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-300 shrink-0">
                  <Bus size={20} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-slate-100">
                    Naik Angkot / KRL
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-1.5">
                    <Clock size={12} className="text-sky-400 shrink-0" />
                    <span>
                      Tiba {formatGameClock(estAngkot)} (+{ANGKOT_COMMUTE_MIN} mnt)
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-amber-300">
                      {Math.round(ANGKOT_DELAY_CHANCE * 100)}% macet →{' '}
                      {formatGameClock(estAngkotDelay)} (+{ANGKOT_COMMUTE_DELAY_MIN} mnt)
                      {(angkotNormalLate || angkotDelayLate) &&
                        ` · Risiko terlambat -${LATE_ARRIVAL_REP_PENALTY}% Reputasi`}
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs sm:text-sm font-extrabold font-mono-tabular text-amber-300">
                  {formatRupiah(ANGKOT_FARE_RP)}
                </div>
                <div className="text-[10px] text-slate-400">Hemat</div>
              </div>
            </button>

            {/* Option 2: Ojek Online */}
            <button
              type="button"
              disabled={!canAffordOjek}
              onClick={() => onSelectCommute('ojek')}
              className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                canAffordOjek
                  ? 'bg-emerald-950/25 border-emerald-600/60 hover:border-emerald-400 hover:bg-emerald-950/45 cursor-pointer'
                  : 'bg-slate-950/40 border-slate-800 opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shrink-0">
                  <Bike size={20} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-100">
                      Naik Ojek Online
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                      Cepat
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-1.5">
                    <Clock size={12} className="text-emerald-400 shrink-0" />
                    <span>
                      Estimasi tiba {formatGameClock(estOjek)} (+{OJEK_COMMUTE_MIN} menit · anti macet)
                    </span>
                    {ojekLate && (
                      <span className="text-amber-300">
                        · Melewati 09:00 (-{LATE_ARRIVAL_REP_PENALTY}% Reputasi)
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs sm:text-sm font-extrabold font-mono-tabular text-amber-300">
                  {formatRupiah(OJEK_FARE_RP)}
                </div>
                <div className="text-[10px] text-emerald-300">
                  {ojekLate ? 'Tercepat' : 'Aman 100%'}
                </div>
              </div>
            </button>

            {/* Emergency Free Fallback only when personalWallet < Rp 10.000 */}
            {!canAffordAngkot && (
              <button
                type="button"
                onClick={() => onSelectCommute('walk')}
                className="w-full text-left p-3.5 rounded-xl border bg-rose-950/25 border-rose-500/50 hover:border-rose-400 transition-all flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-300 shrink-0">
                    <Footprints size={20} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-100">
                      Jalan Kaki ke Kantor (Darurat)
                    </div>
                    <div className="text-xs text-rose-300 mt-0.5 flex items-center gap-1">
                      <AlertTriangle size={12} className="shrink-0" />
                      <span>
                        Dompet kurang dari Rp 10.000 · Tiba{' '}
                        {formatGameClock(estWalk)} (+{WALK_COMMUTE_MIN} mnt)
                        {walkLate &&
                          ` (-${LATE_ARRIVAL_REP_PENALTY}% Reputasi)`}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-extrabold text-emerald-300">
                    Gratis
                  </div>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[42px] py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer mt-1"
            >
              {cal.isWeekend ? 'Tetap di Lingkungan Rumah' : 'Batal · Tetap di Halte Lingkungan'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
