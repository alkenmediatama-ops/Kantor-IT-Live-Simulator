import React, { useState } from 'react';
import {
  Award,
  Check,
  Crown,
  Lock,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  CAREER_MILESTONES,
  CAREER_RANKS,
  getCareerRankByMilestones,
  PRESTIGE_INCOME_BONUS_PER_LEVEL,
  SKILL_CATALOG,
} from '../data/officeData';
import { MilestoneId, OfficeTier, SkillId } from '../types/game';

type CareerTab = 'skills' | 'milestones' | 'prestige';

interface CareerModalProps {
  milestonesUnlocked: MilestoneId[];
  skillPoints: number;
  unlockedSkills: SkillId[];
  prestigeCount: number;
  reputation: number;
  officeTier: OfficeTier;
  totalProjectsCompleted: number;
  onUnlockSkill: (skillId: SkillId) => void;
  onTriggerPrestige: () => void;
  onClose: () => void;
}

export const CareerModal: React.FC<CareerModalProps> = ({
  milestonesUnlocked,
  skillPoints,
  unlockedSkills,
  prestigeCount,
  reputation,
  officeTier,
  totalProjectsCompleted,
  onUnlockSkill,
  onTriggerPrestige,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<CareerTab>('skills');
  const [confirmPrestige, setConfirmPrestige] = useState(false);

  const currentRank = getCareerRankByMilestones(milestonesUnlocked.length);
  const nextRank = CAREER_RANKS.find(
    (r) => r.minMilestones > milestonesUnlocked.length
  );
  const canPrestige = reputation >= 85 || officeTier >= 3;
  const currentPrestigePct = Math.round(
    prestigeCount * PRESTIGE_INCOME_BONUS_PER_LEVEL * 100
  );
  const nextPrestigePct = Math.round(
    (prestigeCount + 1) * PRESTIGE_INCOME_BONUS_PER_LEVEL * 100
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/84 p-3 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `${currentRank.accentHex}20`,
                borderColor: `${currentRank.accentHex}55`,
                color: currentRank.accentHex,
              }}
            >
              <Trophy size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-50 truncate">
                  {currentRank.title}
                </h2>
                {prestigeCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-extrabold font-mono-tabular">
                    Prestige Lv.{prestigeCount} (+{currentPrestigePct}%)
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Bonus Fee Tugas: +{Math.round(currentRank.feeBonusRatio * 100)}%
                {nextRank
                  ? ` · Berikutnya: ${nextRank.title} (${milestonesUnlocked.length}/${nextRank.minMilestones} Pencapaian)`
                  : ' · Pangkat Tertinggi Tercapai!'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="px-3 py-1.5 rounded-xl bg-slate-950/85 border border-slate-800 text-right">
              <div className="text-[10px] text-slate-400">Skill Points</div>
              <div className="text-sm font-extrabold font-mono-tabular text-amber-300">
                {skillPoints} SP
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Panel Karier"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 3-Tab Navigation */}
        <div className="px-4 sm:px-6 pt-3 pb-2.5 border-b border-slate-800 bg-slate-950/60 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('skills')}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'skills'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/90 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Zap size={15} />
            <span>Toko Skill</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular ${
                activeTab === 'skills'
                  ? 'bg-slate-950/20 text-slate-950'
                  : 'bg-slate-900 text-amber-300'
              }`}
            >
              {unlockedSkills.length}/{SKILL_CATALOG.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('milestones')}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'milestones'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-slate-800/90 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Award size={15} />
            <span>Pencapaian</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular ${
                activeTab === 'milestones'
                  ? 'bg-slate-950/20 text-slate-950'
                  : 'bg-slate-900 text-sky-300'
              }`}
            >
              {milestonesUnlocked.length}/{CAREER_MILESTONES.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('prestige')}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'prestige'
                ? 'bg-violet-500 text-slate-950'
                : 'bg-slate-800/90 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Crown size={15} />
            <span>Prestige</span>
            {prestigeCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular ${
                  activeTab === 'prestige'
                    ? 'bg-slate-950/20 text-slate-950'
                    : 'bg-slate-900 text-violet-300'
                }`}
              >
                Lv.{prestigeCount}
              </span>
            )}
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {activeTab === 'skills' && (
            <div className="space-y-3.5">
              <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Buka skill permanen menggunakan{' '}
                  <strong className="text-amber-300">Skill Points (SP)</strong>{' '}
                  dari Pencapaian. Skill tetap aktif walau melakukan Prestige.
                </span>
                <span className="font-mono-tabular font-bold text-amber-300">
                  Tersedia: {skillPoints} SP
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {SKILL_CATALOG.map((skill) => {
                  const isUnlocked = unlockedSkills.includes(skill.id);
                  const canAfford = skillPoints >= skill.costSp;

                  return (
                    <div
                      key={skill.id}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                        isUnlocked
                          ? 'bg-emerald-950/25 border-emerald-700/60'
                          : 'bg-slate-950/85 border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div>
                            <h3 className="text-sm font-bold text-slate-100">
                              {skill.name}
                            </h3>
                            <div
                              className="text-xs font-semibold mt-0.5"
                              style={{ color: skill.accentHex }}
                            >
                              {skill.effectSummary}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-xs font-mono-tabular font-extrabold text-amber-300 shrink-0">
                            {skill.costSp} SP
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {skill.description}
                        </p>
                      </div>

                      {isUnlocked ? (
                        <div className="w-full min-h-[42px] py-2 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                          <Check size={15} />
                          <span>Skill Aktif Permanen</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onUnlockSkill(skill.id)}
                          className={`w-full min-h-[42px] py-2 px-3 rounded-lg text-xs font-extrabold transition-colors ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {canAfford
                            ? `Aktifkan (${skill.costSp} SP)`
                            : `SP Belum Cukup (Butuh ${skill.costSp} SP)`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'milestones' && (
            <div className="space-y-3">
              {/* Career Rank Ladder */}
              <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Jenjang Pangkat PM ({milestonesUnlocked.length}/12 Pencapaian ·{' '}
                  {totalProjectsCompleted} Proyek Selesai)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CAREER_RANKS.map((rank) => {
                    const reached = milestonesUnlocked.length >= rank.minMilestones;
                    const isCurrent = currentRank.id === rank.id;
                    return (
                      <div
                        key={rank.id}
                        className={`rounded-lg border px-2.5 py-2 text-xs ${
                          isCurrent
                            ? 'bg-amber-500/15 border-amber-400/60 text-amber-100'
                            : reached
                              ? 'bg-emerald-950/30 border-emerald-700/50 text-emerald-200'
                              : 'bg-slate-900/70 border-slate-800 text-slate-500'
                        }`}
                      >
                        <div className="font-extrabold truncate">{rank.title}</div>
                        <div className="text-[10px] font-mono-tabular mt-0.5">
                          +{Math.round(rank.feeBonusRatio * 100)}% Fee ·{' '}
                          {rank.minMilestones} Pencapaian
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 12 Milestones Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CAREER_MILESTONES.map((ms) => {
                  const unlocked = milestonesUnlocked.includes(ms.id);
                  return (
                    <div
                      key={ms.id}
                      className={`rounded-xl border p-3 flex items-start justify-between gap-2.5 ${
                        unlocked
                          ? 'bg-emerald-950/25 border-emerald-700/55'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-slate-400">
                          {ms.category}
                        </div>
                        <div
                          className={`text-xs font-bold mt-0.5 ${
                            unlocked ? 'text-emerald-200' : 'text-slate-100'
                          }`}
                        >
                          {ms.title}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                          {ms.description}
                        </div>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-1">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular font-extrabold ${
                            unlocked
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-slate-900 text-amber-300 border border-slate-800'
                          }`}
                        >
                          +{ms.rewardSp} SP
                        </span>
                        {unlocked && (
                          <Check size={14} className="text-emerald-400" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'prestige' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-violet-950/30 border border-violet-500/45 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-violet-200 font-extrabold text-sm">
                    <Sparkles size={17} className="text-violet-300" />
                    <span>Ganti Profesi / Prestige Karier</span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-violet-500/40 text-xs font-mono-tabular font-extrabold text-amber-300">
                    Saat Ini: +{currentPrestigePct}% → Berikutnya: +
                    {nextPrestigePct}%
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Mulai babak karier baru dari Hari ke-1 dengan bonus permanen{' '}
                  <strong className="text-amber-300">
                    +15% Pendapatan Proyek &amp; Fee Tugas PM
                  </strong>{' '}
                  yang menumpuk setiap level Prestige.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-950/85 border border-emerald-700/45 p-3.5 space-y-1.5">
                  <div className="font-bold text-emerald-300">
                    Tetap Tersimpan Permanen:
                  </div>
                  <ul className="space-y-1 text-slate-300 text-[11px]">
                    <li>• Seluruh Skill Points (SP) &amp; Skill Terbuka</li>
                    <li>• Daftar 12 Pencapaian &amp; Pangkat Karier</li>
                    <li>• Level Prestige (+{nextPrestigePct}% Pendapatan)</li>
                  </ul>
                </div>

                <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3.5 space-y-1.5">
                  <div className="font-bold text-amber-300">
                    Diulang untuk Babak Baru:
                  </div>
                  <ul className="space-y-1 text-slate-300 text-[11px]">
                    <li>• Hari ke-1 · Saldo Kas Kantor &amp; Dompet Awal</li>
                    <li>• Tier Kantor, Hunian &amp; Staf Rekrutan</li>
                    <li>• Upgrade Meja &amp; Proyek Aktif</li>
                  </ul>
                </div>
              </div>

              <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-300">
                  Syarat Prestige: Reputasi Studio ≥ 85% atau Kantor Tier 3
                </span>
                <span
                  className={`font-mono-tabular font-bold ${
                    canPrestige ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  Reputasi {reputation}% · Kantor Tier {officeTier}/3
                </span>
              </div>

              {!canPrestige ? (
                <div className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-400 text-xs font-bold flex items-center justify-center gap-2">
                  <Lock size={15} />
                  <span>
                    Terkunci · Capai Reputasi 85% atau Bangun Tech Hub HQ (Tier
                    3)
                  </span>
                </div>
              ) : !confirmPrestige ? (
                <button
                  type="button"
                  onClick={() => setConfirmPrestige(true)}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-violet-500 hover:bg-violet-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
                >
                  <Crown size={18} />
                  <span>
                    Mulai Babak Prestige (+{nextPrestigePct}% Bonus Permanen)
                  </span>
                </button>
              ) : (
                <div className="rounded-xl bg-rose-950/40 border border-rose-500/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-rose-200">
                    Yakin mulai ulang ke Hari 1 dengan bonus permanen +
                    {nextPrestigePct}%?
                  </span>
                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => setConfirmPrestige(false)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmPrestige(false);
                        onTriggerPrestige();
                      }}
                      className="min-h-[38px] px-4 py-1.5 rounded-lg bg-violet-500 hover:bg-violet-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw size={14} />
                      <span>Ya, Naik Prestige!</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
