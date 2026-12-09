import React from 'react';
import {
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Crown,
  FolderPlus,
  Layers,
  Lock,
  X,
} from 'lucide-react';
import {
  formatRupiah,
  getCalendarInfo,
  getProjectDifficultyLabel,
  getPuzzleTierConfig,
  PRESTIGE_INCOME_BONUS_PER_LEVEL,
  PROJECT_CONTRACTS,
} from '../data/officeData';
import { ProjectContract } from '../types/game';

interface ProjectSelectModalProps {
  currentDay: number;
  reputation?: number;
  prestigeCount?: number;
  hasNetworkingSkill?: boolean;
  hasActiveProject?: boolean;
  activeProjectTitle?: string | null;
  canClose: boolean;
  onAcceptProject: (contract: ProjectContract) => void;
  onClose: () => void;
}

export const ProjectSelectModal: React.FC<ProjectSelectModalProps> = ({
  currentDay,
  reputation = 100,
  prestigeCount = 0,
  hasNetworkingSkill = false,
  hasActiveProject = false,
  activeProjectTitle = null,
  canClose,
  onAcceptProject,
  onClose,
}) => {
  const cal = getCalendarInfo(currentDay);
  const contractMult =
    (1 + prestigeCount * PRESTIGE_INCOME_BONUS_PER_LEVEL) *
    (hasNetworkingSkill ? 1.05 : 1);

  const getScaleStyle = (scale: ProjectContract['scale']) => {
    switch (scale) {
      case 'Kecil':
        return 'bg-sky-500/20 border-sky-500/40 text-sky-300';
      case 'Menengah':
        return 'bg-amber-500/20 border-amber-500/40 text-amber-300';
      case 'Besar':
        return 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300';
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (canClose) onClose();
      }}
    >
      <div
        className="w-full max-w-5xl max-h-[92dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl p-4 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4 sm:mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <FolderPlus size={22} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-semibold text-amber-400 truncate">
                {cal.calendarLabel} · Papan Kontrak Klien · Reputasi {reputation}%
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-50 truncate">
                Pilih Kontrak Proyek
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                100% nilai kontrak masuk Kas Kantor. Dompet Pribadi murni dari
                fee tugas PM + Bonus Kecepatan (1,5× saat lembur/akhir pekan).
              </p>
            </div>
          </div>

          {canClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Pemilihan Proyek"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Pipeline Overview Strip */}
        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-slate-950/85 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-300 font-semibold">
            <Layers size={14} className="text-sky-400 shrink-0" />
            <span>Alur Produksi Tim:</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
              1. PM (Anda)
            </span>
            <span className="text-slate-500">→</span>
            <span className="px-2 py-0.5 rounded bg-pink-500/20 text-pink-300 border border-pink-500/30">
              2. UI/UX (Alya)
            </span>
            <span className="text-slate-500">→</span>
            <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
              3. Programmer (Arga)
            </span>
            <span className="text-slate-500">→</span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              4. QA (Bimo &amp; Naya)
            </span>
          </div>
        </div>

        {hasActiveProject && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-200 text-xs font-bold flex items-center gap-2">
            <Lock size={15} className="text-amber-300 shrink-0" />
            <span>
              Selesaikan proyek aktif saat ini terlebih dahulu
              {activeProjectTitle ? ` ("${activeProjectTitle}")` : ''} sebelum
              mengambil proyek baru!
            </span>
          </div>
        )}

        {/* Contract Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {PROJECT_CONTRACTS.map((contract) => {
            const tierCfg = getPuzzleTierConfig(contract.scale);
            const difficultyLabel = getProjectDifficultyLabel(contract.scale);
            const minRep = contract.minReputation ?? 0;
            const isLocked = reputation < minRep;
            const adjustedPayout = Math.round(contract.payout * contractMult);

            return (
              <div
                key={contract.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                  isLocked
                    ? 'bg-slate-950/60 border-slate-800/80 opacity-85'
                    : contract.isEnterprise
                      ? 'bg-slate-950/92 border-violet-500/45 hover:border-violet-400'
                      : 'bg-slate-950/88 border-slate-800 hover:border-amber-500/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${getScaleStyle(contract.scale)}`}
                    >
                      {difficultyLabel} · {tierCfg.gridSize}×{tierCfg.gridSize} ·{' '}
                      {contract.workloadPerStage.toLocaleString('id-ID')} Poin
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-slate-400 font-mono-tabular">
                      <CalendarClock size={13} className="text-sky-400" />
                      {contract.deadlineDays} Hari
                    </span>
                  </div>

                  {contract.isEnterprise && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-500/15 border border-violet-500/40 text-violet-300 text-[10px] font-extrabold mb-1.5">
                      <Crown size={11} />
                      <span>Enterprise · Reputasi ≥ {minRep}%</span>
                    </div>
                  )}

                  <h3 className="text-base font-bold text-slate-50 leading-snug">
                    {contract.title}
                  </h3>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-1">
                    <Briefcase size={12} className="text-slate-500 shrink-0" />
                    <span className="truncate">{contract.clientName}</span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed mt-2.5">
                    {contract.description}
                  </p>

                  <div className="mt-3.5 pt-3 border-t border-slate-800/90 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-400">
                      <span>Tugas PM ({contract.pmTasks.length} Dokumen):</span>
                      {contract.scale !== 'Kecil' && (
                        <span className="text-[10px] font-bold text-amber-300">
                          + Check-In 50%
                        </span>
                      )}
                    </div>
                    {contract.pmTasks.map((t, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-1.5 text-[11px] text-slate-200"
                      >
                        <CheckCircle2
                          size={12}
                          className="text-amber-400 shrink-0"
                        />
                        <span className="truncate">{t.title}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/90 space-y-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Kontrak (100% Kas Kantor)
                      </span>
                      <span className="text-base font-extrabold font-mono-tabular text-emerald-400">
                        {formatRupiah(adjustedPayout)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-300 font-mono-tabular">
                      <span>Fee Tugas: {formatRupiah(tierCfg.baseFeeRp)}</span>
                      <span className="text-amber-300">
                        +{formatRupiah(tierCfg.speedBonusRp)} &lt;
                        {tierCfg.speedLimitSec} dtk
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isLocked || hasActiveProject}
                    onClick={() => onAcceptProject(contract)}
                    className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 ${
                      isLocked || hasActiveProject
                        ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                        : 'bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 cursor-pointer shadow-lg'
                    }`}
                  >
                    {isLocked ? (
                      <>
                        <Lock size={14} />
                        <span>Perlu Reputasi {minRep}%</span>
                      </>
                    ) : hasActiveProject ? (
                      <>
                        <Lock size={14} />
                        <span>Selesaikan Proyek Aktif Dulu</span>
                      </>
                    ) : (
                      <span>Terima Proyek</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
