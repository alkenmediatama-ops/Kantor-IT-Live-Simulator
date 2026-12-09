import React from 'react';
import {
  BatteryCharging,
  ChefHat,
  Clock,
  ShoppingBag,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import {
  COOK_DURATION_MIN,
  COOK_ENERGY_RESTORE,
  formatGameClock,
  formatRupiah,
  GROCERY_PACK_PORTIONS,
  GROCERY_PACK_PRICE_RP,
  HUNGER_COOK_RESTORE,
  LOW_HUNGER_THRESHOLD,
} from '../data/officeData';

interface KitchenModalProps {
  minutesFromMidnight: number;
  hunger: number;
  energy: number;
  groceryStock: number;
  personalWallet: number;
  onCookAndEat: () => void;
  onBuyGroceries: () => void;
  onClose: () => void;
}

export const KitchenModal: React.FC<KitchenModalProps> = ({
  minutesFromMidnight,
  hunger,
  energy,
  groceryStock,
  personalWallet,
  onCookAndEat,
  onBuyGroceries,
  onClose,
}) => {
  const canCook = groceryStock > 0 && (hunger < 100 || energy < 100);
  const canBuyGroceries = personalWallet >= GROCERY_PACK_PRICE_RP;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl p-4 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <ChefHat size={21} />
            </div>
            <div className="min-w-0">
              <div className="text-xs text-amber-300 font-semibold flex items-center gap-1">
                <Clock size={12} />
                <span>Pukul {formatGameClock(minutesFromMidnight)}</span>
              </div>
              <h2 className="text-lg font-extrabold text-slate-50 truncate">
                Dapur &amp; Kulkas Kos
              </h2>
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

        {/* Status Cards */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 space-y-3 mb-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                <Utensils size={13} className="text-orange-400" />
                <span>Kenyang</span>
              </span>
              <span
                className={`font-mono-tabular font-bold ${
                  hunger < LOW_HUNGER_THRESHOLD
                    ? 'text-rose-400'
                    : 'text-orange-300'
                }`}
              >
                {hunger}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  hunger < LOW_HUNGER_THRESHOLD
                    ? 'bg-rose-500'
                    : 'bg-orange-400'
                }`}
                style={{ width: `${hunger}%` }}
              />
            </div>
            {hunger < LOW_HUNGER_THRESHOLD && (
              <div className="text-[11px] text-rose-300 mt-1">
                Lapar! Energi PM akan terkuras 1,5× lebih cepat di kantor.
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                <BatteryCharging size={13} className="text-emerald-400" />
                <span>Energi PM</span>
              </span>
              <span className="font-mono-tabular font-bold text-emerald-300">
                {energy}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-200"
                style={{ width: `${energy}%` }}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-400">Stok Bahan Masak:</span>
              <span className="ml-1.5 font-mono-tabular font-extrabold text-sky-300">
                {groceryStock} porsi
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Wallet size={13} className="text-amber-400" />
              <span className="font-mono-tabular font-extrabold text-amber-300">
                {formatRupiah(personalWallet)}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={!canCook}
            onClick={onCookAndEat}
            className={`w-full min-h-[48px] py-3 px-4 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors ${
              canCook
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer shadow-lg'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <span className="flex items-center gap-2">
              <Utensils size={16} />
              <span>Masak &amp; Makan (+{COOK_DURATION_MIN} Menit)</span>
            </span>
            <span className="font-mono-tabular text-[11px]">
              +{HUNGER_COOK_RESTORE}% Kenyang · +{COOK_ENERGY_RESTORE}% Energi
            </span>
          </button>

          {groceryStock <= 0 && (
            <div className="text-[11px] text-rose-300 text-center">
              Stok bahan masak habis! Pesan bahan masak terlebih dahulu.
            </div>
          )}

          <button
            type="button"
            disabled={!canBuyGroceries}
            onClick={onBuyGroceries}
            className={`w-full min-h-[46px] py-2.5 px-4 rounded-xl border font-bold text-xs flex items-center justify-between gap-2 transition-colors ${
              canBuyGroceries
                ? 'bg-emerald-950/40 hover:bg-emerald-900/50 border-emerald-500/60 text-emerald-200 cursor-pointer'
                : 'bg-slate-950/50 border-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <span className="flex items-center gap-2">
              <ShoppingBag size={15} className="text-emerald-400" />
              <span>
                Pesan Bahan Masak (+{GROCERY_PACK_PORTIONS} porsi)
              </span>
            </span>
            <span className="font-mono-tabular text-amber-300">
              {formatRupiah(GROCERY_PACK_PRICE_RP)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
