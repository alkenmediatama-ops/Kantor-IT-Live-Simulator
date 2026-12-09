import React, { useEffect, useState } from 'react';
import {
  Armchair,
  Building2,
  Check,
  Coffee,
  Home,
  Lock,
  Monitor,
  ShieldAlert,
  Sparkles,
  Store,
  Trophy,
  UserPlus,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  BASE_ROSTER_COUNT,
  COWORKER_LIST,
  formatRupiah,
  getHomeTierDef,
  getOfficeTierDef,
  HOME_TIERS,
  OFFICE_TIERS,
  STAFF_CANDIDATES,
  UPGRADE_CATALOG,
  WORKSTATION_SLOTS,
} from '../data/officeData';
import {
  HiredStaffMember,
  HiredStaffRole,
  HomeTier,
  OfficeTier,
  StaffCandidate,
  UpgradeId,
} from '../types/game';

export type ShopTab = 'desk' | 'office' | 'recruitment' | 'home';
type RoleFilter = 'all' | HiredStaffRole;

interface UpgradeShopModalProps {
  officeBalance: number;
  personalWallet: number;
  ownedUpgrades: UpgradeId[];
  officeTier: OfficeTier;
  homeTier: HomeTier;
  hiredStaff: HiredStaffMember[];
  initialTab?: ShopTab;
  onBuyUpgrade: (upgradeId: UpgradeId) => void;
  onUpgradeOfficeTier: (targetTier: OfficeTier) => void;
  onUpgradeHomeTier: (targetTier: HomeTier) => void;
  onHireCandidate: (candidate: StaffCandidate) => void;
  onOpenCareer?: () => void;
  onClose: () => void;
}

const UPGRADE_ICONS: Record<UpgradeId, React.FC<{ size?: number }>> = {
  ultrawide_monitor: Monitor,
  ergonomic_chair: Armchair,
  personal_espresso: Coffee,
  desk_decor: Sparkles,
};

const ROLE_BADGE_CLASS: Record<HiredStaffRole, string> = {
  uiux: 'bg-pink-500/15 text-pink-300 border-pink-500/40',
  programmer: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  qa: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
};

export const UpgradeShopModal: React.FC<UpgradeShopModalProps> = ({
  officeBalance,
  personalWallet,
  ownedUpgrades,
  officeTier,
  homeTier,
  hiredStaff,
  initialTab = 'desk',
  onBuyUpgrade,
  onUpgradeOfficeTier,
  onUpgradeHomeTier,
  onHireCandidate,
  onOpenCareer,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ShopTab>(initialTab);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const currentTierDef = getOfficeTierDef(officeTier);
  const currentHomeDef = getHomeTierDef(homeTier);
  const unlockedWorkstations = WORKSTATION_SLOTS.filter(
    (s) => s.minTier <= officeTier
  );
  const occupiedSlotIds = new Set(hiredStaff.map((m) => m.deskId));
  const freeDeskSlots = unlockedWorkstations.filter(
    (s) => !occupiedSlotIds.has(s.id)
  );
  const maxStaffCapacity = Math.max(
    currentTierDef.maxStaff,
    BASE_ROSTER_COUNT + unlockedWorkstations.length
  );
  const totalStaffCount = BASE_ROSTER_COUNT + hiredStaff.length;
  const remainingSlots = freeDeskSlots.length;
  const hiredCandidateIds = new Set(hiredStaff.map((m) => m.candidateId));

  const filteredCandidates = STAFF_CANDIDATES.filter((cand) =>
    roleFilter === 'all' ? true : cand.role === roleFilter
  ).sort((a, b) => a.hireCost - b.hireCost);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/84 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <Store size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-50 truncate">
                Toko Upgrade &amp; Ekspansi Kantor
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {currentTierDef.name} · Kapasitas {totalStaffCount}/
                {maxStaffCapacity} Staf
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-1.5">
              <div className="text-right">
                <div className="text-[10px] text-slate-400">Kas Kantor</div>
                <div className="text-xs font-extrabold font-mono-tabular text-emerald-400">
                  {formatRupiah(officeBalance)}
                </div>
              </div>
              <div className="h-6 w-px bg-slate-800" />
              <div className="text-right">
                <div className="text-[10px] text-slate-400">Dompet Pribadi</div>
                <div className="text-xs font-extrabold font-mono-tabular text-amber-400">
                  {formatRupiah(personalWallet)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Tutup"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 3-Tab Navigation */}
        <div className="px-4 sm:px-6 pt-3 pb-2.5 border-b border-slate-800 bg-slate-950/60 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('desk')}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'desk'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/90 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Monitor size={15} />
            <span>Upgrade Meja</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular ${
                activeTab === 'desk'
                  ? 'bg-slate-950/20 text-slate-950'
                  : 'bg-slate-900 text-slate-300'
              }`}
            >
              {ownedUpgrades.length}/{UPGRADE_CATALOG.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('office')}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'office'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-slate-800/90 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Building2 size={15} />
            <span>Upgrade Kantor</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular ${
                activeTab === 'office'
                  ? 'bg-slate-950/20 text-slate-950'
                  : 'bg-slate-900 text-sky-300'
              }`}
            >
              Tier {officeTier}/3
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('recruitment')}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'recruitment'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800/90 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <UserPlus size={15} />
            <span>Rekrutmen</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular ${
                activeTab === 'recruitment'
                  ? 'bg-slate-950/20 text-slate-950'
                  : 'bg-slate-900 text-emerald-300'
              }`}
            >
              {totalStaffCount}/{currentTierDef.maxStaff}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'home'
                ? 'bg-violet-500 text-slate-950'
                : 'bg-slate-800/90 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Home size={15} />
            <span>Upgrade Hunian</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular ${
                activeTab === 'home'
                  ? 'bg-slate-950/20 text-slate-950'
                  : 'bg-slate-900 text-violet-300'
              }`}
            >
              Lv {homeTier}/3
            </span>
          </button>

          {onOpenCareer && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCareer();
              }}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ml-auto"
            >
              <Trophy size={14} />
              <span>Karier &amp; SP</span>
            </button>
          )}
        </div>

        {/* Tab Content */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {/* TAB 1: UPGRADE MEJA PM */}
          {activeTab === 'desk' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              {UPGRADE_CATALOG.map((item) => {
                const isOwned = ownedUpgrades.includes(item.id);
                const canAfford = officeBalance >= item.price;
                const Icon = UPGRADE_ICONS[item.id];

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                      isOwned
                        ? 'bg-emerald-950/25 border-emerald-700/60'
                        : 'bg-slate-950/80 border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: `${item.accentHex}20`,
                              color: item.accentHex,
                            }}
                          >
                            <Icon size={18} />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-100 leading-snug">
                              {item.name}
                            </h3>
                            <div className="text-xs font-mono-tabular font-bold text-amber-400">
                              {formatRupiah(item.price)}
                            </div>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-200 leading-relaxed mb-1.5">
                        <span className="font-semibold text-emerald-400">
                          Buff:{' '}
                        </span>
                        {item.buffText}
                      </p>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {item.visualText}
                      </p>
                    </div>

                    {isOwned ? (
                      <div className="w-full min-h-[44px] py-2 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                        <Check size={15} />
                        <span>Terpasang</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyUpgrade(item.id)}
                        className={`w-full min-h-[44px] py-2.5 px-3 rounded-lg text-xs font-bold transition-colors ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {canAfford
                          ? 'Beli & Pasang [Bayar via Kas Kantor]'
                          : 'Kas Kantor Belum Cukup'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: UPGRADE KANTOR (3 TIERS) */}
          {activeTab === 'office' && (
            <div className="space-y-3.5">
              <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-200">
                  <Building2 size={16} className="text-sky-400 shrink-0" />
                  <span>
                    Status Studio:{' '}
                    <strong className="text-sky-300">
                      Tier {officeTier} · {currentTierDef.name}
                    </strong>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular">
                  <span className="px-2 py-1 rounded-md bg-slate-900 border border-slate-800 text-emerald-300">
                    Maks {currentTierDef.maxStaff} Staf
                  </span>
                  {currentTierDef.speedBonusRatio > 0 && (
                    <span className="px-2 py-1 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-300">
                      +{Math.round(currentTierDef.speedBonusRatio * 100)}% Cepat
                    </span>
                  )}
                  {currentTierDef.qualityBonusRatio > 0 && (
                    <span className="px-2 py-1 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300">
                      +{Math.round(currentTierDef.qualityBonusRatio * 100)}%
                      Kualitas
                    </span>
                  )}
                  {currentTierDef.burnoutReductionPct > 0 && (
                    <span className="px-2 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                      -{currentTierDef.burnoutReductionPct}% Kendala
                    </span>
                  )}
                </div>
              </div>

              {OFFICE_TIERS.map((tierDef) => {
                const isActive = officeTier === tierDef.tier;
                const isOwned = officeTier >= tierDef.tier;
                const isNextStep = tierDef.tier === officeTier + 1;
                const isLocked = tierDef.tier > officeTier + 1;
                const canAfford = officeBalance >= tierDef.price;

                return (
                  <div
                    key={tierDef.tier}
                    className={`rounded-xl border p-4 transition-colors ${
                      isActive
                        ? 'bg-sky-950/35 border-sky-500/60'
                        : isOwned
                          ? 'bg-emerald-950/20 border-emerald-700/50'
                          : 'bg-slate-950/85 border-slate-800'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2.5">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border"
                            style={{
                              backgroundColor: `${tierDef.accentHex}20`,
                              borderColor: `${tierDef.accentHex}55`,
                              color: tierDef.accentHex,
                            }}
                          >
                            Tier {tierDef.tier}
                          </span>
                          <h3 className="text-sm sm:text-base font-extrabold text-slate-50">
                            {tierDef.name}
                          </h3>
                          {isActive && (
                            <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/50 text-sky-300 text-[10px] font-bold">
                              Aktif Saat Ini
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                          {tierDef.summary}
                        </p>
                      </div>

                      <div className="sm:text-right shrink-0">
                        <div className="text-[10px] text-slate-400">
                          Biaya Ekspansi
                        </div>
                        <div className="text-sm sm:text-base font-extrabold font-mono-tabular text-amber-400">
                          {tierDef.price === 0
                            ? 'Bawaan Awal'
                            : formatRupiah(tierDef.price)}
                        </div>
                      </div>
                    </div>

                    {/* Buff Chips */}
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      <span className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-200 flex items-center gap-1">
                        <Users size={12} className="text-emerald-400" />
                        <span>Maks. {tierDef.maxStaff} Staf</span>
                      </span>
                      <span className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-200 flex items-center gap-1">
                        <Monitor size={12} className="text-sky-400" />
                        <span>{tierDef.workstationCount} Meja Utama</span>
                      </span>
                      {tierDef.speedBonusRatio > 0 && (
                        <span className="px-2 py-1 rounded-lg bg-sky-500/15 border border-sky-500/35 text-[11px] text-sky-300 font-semibold flex items-center gap-1">
                          <Zap size={12} />
                          <span>
                            Kecepatan NPC +
                            {Math.round(tierDef.speedBonusRatio * 100)}%
                          </span>
                        </span>
                      )}
                      {tierDef.qualityBonusRatio > 0 && (
                        <span className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-[11px] text-amber-300 font-semibold flex items-center gap-1">
                          <Sparkles size={12} />
                          <span>
                            Bonus Kualitas +
                            {Math.round(tierDef.qualityBonusRatio * 100)}%
                          </span>
                        </span>
                      )}
                      {tierDef.burnoutReductionPct > 0 && (
                        <span className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-[11px] text-emerald-300 font-semibold flex items-center gap-1">
                          <ShieldAlert size={12} />
                          <span>
                            Kendala Tim -{tierDef.burnoutReductionPct}%
                          </span>
                        </span>
                      )}
                    </div>

                    {/* Facility Checklist */}
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-300 mb-3.5">
                      {tierDef.facilities.map((fac) => (
                        <li
                          key={fac}
                          className="flex items-start gap-1.5 bg-slate-900/75 border border-slate-800/80 rounded-lg px-2.5 py-1.5"
                        >
                          <Check
                            size={13}
                            className="text-emerald-400 shrink-0 mt-0.5"
                          />
                          <span>{fac}</span>
                        </li>
                      ))}
                    </ul>

                    {/* CTA */}
                    {isOwned ? (
                      <div className="w-full min-h-[42px] py-2 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                        <Check size={15} />
                        <span>
                          {isActive ? 'Kantor Sedang Digunakan' : 'Sudah Terbangun'}
                        </span>
                      </div>
                    ) : isLocked ? (
                      <div className="w-full min-h-[42px] py-2 px-3 rounded-lg bg-slate-800/90 border border-slate-700 text-slate-400 text-xs font-semibold flex items-center justify-center gap-1.5">
                        <Lock size={14} />
                        <span>Terkunci · Bangun Kantor Startup (Tier 2) Dulu</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!isNextStep || !canAfford}
                        onClick={() => onUpgradeOfficeTier(tierDef.tier)}
                        className={`w-full min-h-[44px] py-2.5 px-4 rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-colors ${
                          canAfford
                            ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer shadow-lg'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Building2 size={15} />
                        <span>
                          {canAfford
                            ? `Bangun ${tierDef.name} [Bayar via Kas Kantor]`
                            : `Kas Kantor Belum Cukup (Butuh ${formatRupiah(tierDef.price)})`}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: REKRUTMEN STAF */}
          {activeTab === 'recruitment' && (
            <div className="space-y-4">
              {/* Capacity & Active Team Overview */}
              <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users size={16} className="text-emerald-400" />
                    <span className="text-xs sm:text-sm font-bold text-slate-100">
                      Kapasitas Tim ({totalStaffCount}/{maxStaffCapacity}{' '}
                      Staf)
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    Meja Kosong Tersedia:{' '}
                    <strong className="text-emerald-300">
                      {freeDeskSlots.length}
                    </strong>{' '}
                    · Sisa Slot Tier:{' '}
                    <strong className="text-sky-300">{remainingSlots}</strong>
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (totalStaffCount / maxStaffCapacity) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>

                {freeDeskSlots.length === 0 && officeTier < 3 && (
                  <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-2 flex items-center justify-between gap-2">
                    <span>
                      Semua workstation di {currentTierDef.name} sudah terisi.
                      Ekspansi kantor untuk menambah meja baru!
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('office')}
                      className="px-2.5 py-1 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold shrink-0 cursor-pointer"
                    >
                      Lihat Tier
                    </button>
                  </div>
                )}

                {hiredStaff.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-1.5">
                    {hiredStaff.map((member) => (
                      <span
                        key={member.id}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 ${ROLE_BADGE_CLASS[member.role]}`}
                      >
                        <span>{member.name}</span>
                        <span className="opacity-75">· {member.roleLabel}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Core Team Traits Overview */}
              <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3.5 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Karakter &amp; Sifat Tim Inti Studio
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {COWORKER_LIST.map((cw) => (
                    <div
                      key={cw.id}
                      className="rounded-lg bg-slate-900/90 border border-slate-800 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 truncate">
                          {cw.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {cw.role.split('(')[0].trim()}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[10px] font-extrabold ${cw.trait.badgeClass}`}
                        >
                          {cw.trait.name}
                        </span>
                        <div className="text-[10px] text-slate-300 mt-0.5">
                          {cw.trait.effectLabel}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Role Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'Semua Kandidat' },
                    { id: 'uiux', label: 'UI/UX Designer' },
                    { id: 'programmer', label: 'Programmer' },
                    { id: 'qa', label: 'QA / Tester' },
                  ] as { id: RoleFilter; label: string }[]
                ).map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setRoleFilter(filter.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      roleFilter === filter.id
                        ? 'bg-slate-100 text-slate-950'
                        : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>

              {/* Candidate Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredCandidates.map((cand) => {
                  const isHired = hiredCandidateIds.has(cand.id);
                  const canAfford = officeBalance >= cand.hireCost;
                  const hasCapacity = freeDeskSlots.length > 0;
                  const canHire = !isHired && canAfford && hasCapacity;

                  return (
                    <div
                      key={cand.id}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                        isHired
                          ? 'bg-emerald-950/25 border-emerald-700/60'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-slate-100">
                              {cand.name}
                            </h4>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${ROLE_BADGE_CLASS[cand.role]}`}
                              >
                                {cand.roleLabel}
                              </span>
                              {cand.trait.tierLabel && (
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${
                                    cand.trait.tierLabel === 'Senior'
                                      ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                                      : cand.trait.tierLabel === 'Menengah'
                                        ? 'bg-sky-500/15 text-sky-200 border-sky-400/40'
                                        : 'bg-slate-800 text-slate-300 border-slate-700'
                                  }`}
                                >
                                  Tier {cand.trait.tierLabel}
                                </span>
                              )}
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${cand.trait.badgeClass}`}
                              >
                                {cand.trait.name} · {cand.trait.effectLabel}
                              </span>
                            </div>
                          </div>
                          <div className="text-xs font-extrabold font-mono-tabular text-amber-400 shrink-0">
                            {formatRupiah(cand.hireCost)}
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          Keahlian: {cand.specialty}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Membantu progres paralel di tahap{' '}
                          <strong className="text-slate-200">
                            {cand.role === 'uiux'
                              ? 'Desain UI/UX'
                              : cand.role === 'programmer'
                                ? 'Pengembangan Kode'
                                : 'Pengujian QA'}
                          </strong>
                          .
                        </p>
                      </div>

                      {isHired ? (
                        <div className="w-full min-h-[40px] py-2 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                          <Check size={14} />
                          <span>Sudah Bergabung di Tim</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canHire}
                          onClick={() => onHireCandidate(cand)}
                          className={`w-full min-h-[42px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                            canHire
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <UserPlus size={14} />
                          <span>
                            {!hasCapacity
                              ? 'Meja Penuh · Upgrade Kantor'
                              : !canAfford
                                ? 'Kas Kantor Belum Cukup'
                                : 'Rekrut Staf [Bayar via Kas Kantor]'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: UPGRADE HUNIAN (3 TIERS VIA DOMPET PRIBADI) */}
          {activeTab === 'home' && (
            <div className="space-y-3.5">
              <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-200">
                  <Home size={16} className="text-violet-400 shrink-0" />
                  <span>
                    Hunian Saat Ini:{' '}
                    <strong className="text-violet-300">
                      Level {homeTier} · {currentHomeDef.name}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 font-bold">
                  <Wallet size={13} />
                  <span>Dibayar via Dompet Pribadi: {formatRupiah(personalWallet)}</span>
                </div>
              </div>

              {HOME_TIERS.map((tierDef) => {
                const isActive = homeTier === tierDef.tier;
                const isOwned = homeTier >= tierDef.tier;
                const isNextStep = tierDef.tier === homeTier + 1;
                const isLocked = tierDef.tier > homeTier + 1;
                const canAfford = personalWallet >= tierDef.price;

                return (
                  <div
                    key={tierDef.tier}
                    className={`rounded-xl border p-4 transition-colors ${
                      isActive
                        ? 'bg-violet-950/35 border-violet-500/60'
                        : isOwned
                          ? 'bg-emerald-950/20 border-emerald-700/50'
                          : 'bg-slate-950/85 border-slate-800'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2.5">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border"
                            style={{
                              backgroundColor: `${tierDef.accentHex}20`,
                              borderColor: `${tierDef.accentHex}55`,
                              color: tierDef.accentHex,
                            }}
                          >
                            Level {tierDef.tier}
                          </span>
                          <h3 className="text-sm sm:text-base font-extrabold text-slate-50">
                            {tierDef.name}
                          </h3>
                          {isActive && (
                            <span className="px-2 py-0.5 rounded-md bg-violet-500/20 border border-violet-400/50 text-violet-300 text-[10px] font-bold">
                              Hunian Aktif
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                          {tierDef.summary}
                        </p>
                      </div>

                      <div className="sm:text-right shrink-0">
                        <div className="text-[10px] text-slate-400">
                          Harga Properti (Pribadi)
                        </div>
                        <div className="text-sm sm:text-base font-extrabold font-mono-tabular text-amber-400">
                          {tierDef.price === 0
                            ? 'Bawaan Awal'
                            : formatRupiah(tierDef.price)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {tierDef.tier >= 2 && (
                        <span className="px-2 py-1 rounded-lg bg-sky-500/15 border border-sky-500/35 text-[11px] text-sky-300 font-semibold flex items-center gap-1">
                          <Monitor size={12} />
                          <span>Remote Work &amp; Progres Tim Siang (09:00–17:00)</span>
                        </span>
                      )}
                      {tierDef.tier === 2 && (
                        <span className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-[11px] text-amber-300 font-semibold flex items-center gap-1">
                          <Sparkles size={12} />
                          <span>Ruang TV (-25% Stress Gratis)</span>
                        </span>
                      )}
                      {tierDef.tier >= 3 && (
                        <span className="px-2 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-[11px] text-cyan-300 font-semibold flex items-center gap-1">
                          <Sparkles size={12} />
                          <span>Plunge Pool (-50% Stress + Bugar +20%)</span>
                        </span>
                      )}
                      {tierDef.tier >= 3 && (
                        <span className="px-2 py-1 rounded-lg bg-violet-500/15 border border-violet-500/35 text-[11px] text-violet-300 font-semibold flex items-center gap-1">
                          <Zap size={12} />
                          <span>Dual Ultrawide Hint Puzzle</span>
                        </span>
                      )}
                    </div>

                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-300 mb-3.5">
                      {tierDef.facilities.map((fac) => (
                        <li
                          key={fac}
                          className="flex items-start gap-1.5 bg-slate-900/75 border border-slate-800/80 rounded-lg px-2.5 py-1.5"
                        >
                          <Check
                            size={13}
                            className="text-emerald-400 shrink-0 mt-0.5"
                          />
                          <span>{fac}</span>
                        </li>
                      ))}
                    </ul>

                    {isOwned ? (
                      <div className="w-full min-h-[42px] py-2 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                        <Check size={15} />
                        <span>
                          {isActive ? 'Hunian Sedang Ditempati' : 'Sudah Dimiliki'}
                        </span>
                      </div>
                    ) : isLocked ? (
                      <div className="w-full min-h-[42px] py-2 px-3 rounded-lg bg-slate-800/90 border border-slate-700 text-slate-400 text-xs font-semibold flex items-center justify-center gap-1.5">
                        <Lock size={14} />
                        <span>Terkunci · Upgrade ke Rumah Minimalis (Level 2) Dulu</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!isNextStep || !canAfford}
                        onClick={() => onUpgradeHomeTier(tierDef.tier)}
                        className={`w-full min-h-[44px] py-2.5 px-4 rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-colors ${
                          canAfford
                            ? 'bg-violet-500 hover:bg-violet-400 text-slate-950 cursor-pointer shadow-lg'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Home size={15} />
                        <span>
                          {canAfford
                            ? `Upgrade ke ${tierDef.name} [Bayar via Dompet Pribadi]`
                            : `Dompet Pribadi Belum Cukup (Butuh ${formatRupiah(tierDef.price)})`}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
