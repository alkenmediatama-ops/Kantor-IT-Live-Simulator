import React from 'react';
import {
  BatteryCharging,
  Brain,
  PackagePlus,
  ShoppingBag,
  Sparkles,
  Store,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { formatGameClock, formatRupiah } from '../data/officeData';
import { OutdoorShopItem, OutdoorShopVenue } from '../types/game';

interface OutdoorShopModalProps {
  venue: OutdoorShopVenue;
  items: OutdoorShopItem[];
  personalWallet: number;
  groceryStock: number;
  energy: number;
  hunger: number;
  stress: number;
  minutesFromMidnight: number;
  onBuyItem: (item: OutdoorShopItem) => void;
  onClose: () => void;
}

const VENUE_META: Record<
  OutdoorShopVenue,
  {
    title: string;
    subtitle: string;
    accentBadge: string;
    accentBorder: string;
  }
> = {
  WARUNG: {
    title: 'Warung Kelontong Bu Sari',
    subtitle: 'Belanja stok bahan masak kos, minuman energi, atau camilan hangat',
    accentBadge: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
    accentBorder: 'border-emerald-500/40',
  },
  WARTEG: {
    title: 'Kantin / Warteg Nusantara',
    subtitle: 'Makan siang atau malam hemat yang mengenyangkan dan memulihkan energi',
    accentBadge: 'bg-orange-500/20 border-orange-400/50 text-orange-300',
    accentBorder: 'border-orange-500/40',
  },
  SWALAYAN: {
    title: 'Swalayan Segar 24 Jam',
    subtitle: 'Stok kulkas, minuman isotonik, camilan, hingga suplemen anti-stress',
    accentBadge: 'bg-sky-500/20 border-sky-400/50 text-sky-300',
    accentBorder: 'border-sky-500/40',
  },
};

export const OutdoorShopModal: React.FC<OutdoorShopModalProps> = ({
  venue,
  items,
  personalWallet,
  groceryStock,
  energy,
  hunger,
  stress,
  minutesFromMidnight,
  onBuyItem,
  onClose,
}) => {
  const meta = VENUE_META[venue];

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
                className={`px-2 py-0.5 rounded text-[10px] font-extrabold border flex items-center gap-1 ${meta.accentBadge}`}
              >
                <Store size={11} />
                <span>{venue}</span>
              </span>
              <span className="text-xs text-slate-400 font-mono-tabular">
                Pukul {formatGameClock(minutesFromMidnight)}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-50 mt-1">
              {meta.title}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{meta.subtitle}</p>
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

        {/* Status Snapshot */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
          <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Wallet size={11} className="text-amber-400" />
              <span>Dompet</span>
            </div>
            <div className="text-xs font-extrabold font-mono-tabular text-amber-300 mt-0.5 truncate">
              {formatRupiah(personalWallet)}
            </div>
          </div>

          <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <PackagePlus size={11} className="text-sky-400" />
              <span>Stok Kos</span>
            </div>
            <div className="text-xs font-extrabold font-mono-tabular text-sky-300 mt-0.5">
              {groceryStock} porsi
            </div>
          </div>

          <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Utensils size={11} className="text-orange-400" />
              <span>Kenyang / Energi</span>
            </div>
            <div className="text-xs font-extrabold font-mono-tabular text-slate-100 mt-0.5 flex items-center gap-1">
              <span className="text-orange-300">{hunger}%</span>
              <span className="text-slate-600">/</span>
              <span className="text-emerald-300 inline-flex items-center gap-0.5">
                <BatteryCharging size={11} />
                {energy}%
              </span>
            </div>
          </div>

          <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Brain size={11} className="text-rose-400" />
              <span>Stress</span>
            </div>
            <div
              className={`text-xs font-extrabold font-mono-tabular mt-0.5 ${
                stress > 75
                  ? 'text-rose-400'
                  : stress >= 45
                    ? 'text-amber-300'
                    : 'text-teal-300'
              }`}
            >
              {stress}%
            </div>
          </div>
        </div>

        {/* Item List */}
        <div className="space-y-2.5">
          {items.map((item) => {
            const canAfford = personalWallet >= item.price;

            return (
              <div
                key={item.id}
                className={`p-3.5 rounded-xl border bg-slate-950/85 ${meta.accentBorder} flex items-center justify-between gap-3`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-slate-100">
                      {item.name}
                    </span>
                    {item.badgeText && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-amber-300 text-[10px] font-bold inline-flex items-center gap-1">
                        <Sparkles size={10} />
                        <span>{item.badgeText}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuyItem(item)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 flex flex-col items-end justify-center transition-colors ${
                    canAfford
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <ShoppingBag size={13} />
                    <span>Beli</span>
                  </span>
                  <span className="font-mono-tabular text-[11px]">
                    {formatRupiah(item.price)}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] mt-4 py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer"
        >
          Selesai &amp; Kembali Jalan
        </button>
      </div>
    </div>
  );
};
