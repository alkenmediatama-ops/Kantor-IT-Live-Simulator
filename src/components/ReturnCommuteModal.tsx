import React from 'react';
import {
  AlertTriangle,
  Bike,
  Bus,
  Clock,
  Footprints,
  Home,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  formatGameClock,
  formatRupiah,
  getCalendarInfo,
  RETURN_ANGKOT_ENERGY_COST,
  RETURN_ANGKOT_FARE_RP,
  RETURN_ANGKOT_MIN,
  RETURN_ANGKOT_TRAFFIC_CHANCE,
  RETURN_ANGKOT_TRAFFIC_MIN,
  RETURN_OJEK_FARE_RP,
  RETURN_OJEK_MIN,
  RETURN_WALK_ENERGY_COST,
  RETURN_WALK_MIN,
} from '../data/officeData';
import { CommuteOptionId } from '../types/game';

interface ReturnCommuteModalProps {
  dayNumber: number;
  minutesFromMidnight: number;
  personalWallet: number;
  energy: number;
  canCancel?: boolean;
  onSelectReturnCommute: (option: CommuteOptionId) => void;
  onClose?: () => void;
}

const HOME_MAX_CLOCK_MINUTES = 23 * 60 + 55;

export const ReturnCommuteModal: React.FC<ReturnCommuteModalProps> = ({
  dayNumber,
  minutesFromMidnight,
  personalWallet,
  energy,
  canCancel = false,
  onSelectReturnCommute,
  onClose,
}) => {
  const cal = getCalendarInfo(dayNumber);
  const canAffordAngkot = personalWallet >= RETURN_ANGKOT_FARE_RP;
  const canAffordOjek = personalWallet >= RETURN_OJEK_FARE_RP;

  const angkotNormalClock = formatGameClock(
    Math.min(HOME_MAX_CLOCK_MINUTES, minutesFromMidnight + RETURN_ANGKOT_MIN)
  );
  const angkotTrafficClock = formatGameClock(
    Math.min(
      HOME_MAX_CLOCK_MINUTES,
      minutesFromMidnight + RETURN_ANGKOT_TRAFFIC_MIN
    )
  );
  const ojekClock = formatGameClock(
    Math.min(HOME_MAX_CLOCK_MINUTES, minutesFromMidnight + RETURN_OJEK_MIN)
  );
  const walkClock = formatGameClock(
    Math.min(HOME_MAX_CLOCK_MINUTES, minutesFromMidnight + RETURN_WALK_MIN)
  );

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
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-50 mt-1 flex items-center gap-2">
              <Home size={20} className="text-amber-400 shrink-0" />
              <span>Pilih Transportasi Pulang</span>
            </h2>
          </div>

          {canCancel && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Dompet & Energi Snapshot */}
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
              <Zap size={13} className="text-sky-400" />
              <span>Energi PM Saat Ini</span>
            </div>
            <div className="text-sm sm:text-base font-extrabold font-mono-tabular text-sky-300 mt-0.5">
              {energy}%
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {/* Option 1: Naik Angkot / KRL */}
          <button
            type="button"
            disabled={!canAffordAngkot}
            onClick={() => onSelectReturnCommute('angkot')}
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
                <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <Clock size={12} className="text-sky-400 shrink-0" />
                  <span>Tiba ~{angkotNormalClock} (45–60 mnt)</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-amber-300">
                    {Math.round(RETURN_ANGKOT_TRAFFIC_CHANCE * 100)}% macet (
                    {angkotTrafficClock}) · -{RETURN_ANGKOT_ENERGY_COST}% Energi
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs sm:text-sm font-extrabold font-mono-tabular text-amber-300">
                {formatRupiah(RETURN_ANGKOT_FARE_RP)}
              </div>
              <div className="text-[10px] text-slate-400">Hemat</div>
            </div>
          </button>

          {/* Option 2: Naik Ojek Online */}
          <button
            type="button"
            disabled={!canAffordOjek}
            onClick={() => onSelectReturnCommute('ojek')}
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
                <div className="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5">
                  <Clock size={12} className="text-emerald-400 shrink-0" />
                  <span>
                    Tiba pukul {ojekClock} (20 menit · Tanpa kuras energi ekstra)
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs sm:text-sm font-extrabold font-mono-tabular text-amber-300">
                {formatRupiah(RETURN_OJEK_FARE_RP)}
              </div>
              <div className="text-[10px] text-emerald-300">Nyaman</div>
            </div>
          </button>

          {/* Free Emergency Fallback only if Dompet Pribadi < Rp 10.000 */}
          {!canAffordAngkot && (
            <button
              type="button"
              onClick={() => onSelectReturnCommute('walk')}
              className="w-full text-left p-3.5 rounded-xl border bg-rose-950/25 border-rose-500/50 hover:border-rose-400 transition-all flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-300 shrink-0">
                  <Footprints size={20} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-slate-100">
                    Jalan Kaki Pulang (Darurat)
                  </div>
                  <div className="text-xs text-rose-300 mt-0.5 flex items-center gap-1">
                    <AlertTriangle size={12} className="shrink-0" />
                    <span>
                      Dompet kurang dari Rp 10.000 · Tiba {walkClock} (-
                      {RETURN_WALK_ENERGY_COST}% Energi)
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

          {canCancel && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[42px] py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer mt-1"
            >
              Batal · Tetap di Kantor
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
