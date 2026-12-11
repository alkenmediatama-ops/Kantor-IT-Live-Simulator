import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  Brain,
  Bug,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Droplets,
  FolderPlus,
  HelpCircle,
  Home,
  ListTodo,
  MapPin,
  Moon,
  Pause,
  Play,
  Puzzle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Store,
  Trees,
  Trophy,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import {
  BASE_ROSTER_COUNT,
  COFFEE_PRICE_RP,
  COWORKERS,
  formatCompactRupiah,
  formatGameClock,
  formatRupiah,
  getCalendarInfo,
  getHomeTierDef,
  getOfficeTierDef,
  getPipelineStageLabel,
  getProjectDifficultyLabel,
  getPuzzleTierConfig,
  HIGH_STRESS_THRESHOLD,
  LOW_HUNGER_THRESHOLD,
  NPC_MOTIVATE_COOLDOWN_SEC,
  NPC_MOTIVATE_ENERGY_COST,
  NPC_MOTIVATE_PROGRESS_POINTS,
  OVERTIME_PAY_MULTIPLIER,
  PIPELINE_RELAY_NPCS,
  PIPELINE_STAGE_NPCS,
} from '../data/officeData';
import {
  ActiveProjectState,
  ActiveScene,
  DailyTask,
  HiredStaffMember,
  HomeTier,
  InteractionTarget,
  OfficeTier,
  PipelineStage,
  RewardToast,
} from '../types/game';
import { TouchJoystick } from './TouchJoystick';

interface OfficeHUDProps {
  activeScene: ActiveScene;
  dayNumber: number;
  minutesFromMidnight: number;
  isOvertime: boolean;
  isWeekendOvertime: boolean;
  isClockPaused: boolean;
  isCommuting: boolean;
  officeBalance: number;
  personalWallet: number;
  energy: number;
  hunger: number;
  hygiene: number;
  stress: number;
  hasFreshBuff: boolean;
  sportBuffPct: number;
  hasTeamBriefingBuff?: boolean;
  groceryStock: number;
  reputation: number;
  careerRankTitle?: string;
  skillPoints?: number;
  prestigeCount?: number;
  hasFreeCoffeeToday: boolean;
  taskEnergyCost: number;
  officeTier: OfficeTier;
  homeTier: HomeTier;
  hiredStaff: HiredStaffMember[];
  npcBoostCooldowns: Record<string, number>;
  activeProject: ActiveProjectState | null;
  tasks: DailyTask[];
  nearestTarget: InteractionTarget | null;
  isMuted: boolean;
  isDebugUnlocked: boolean;
  onSecretVersionTap?: () => void;
  statusBanner: string | null;
  rewardToasts: RewardToast[];
  isTasksOpen: boolean;
  onSetTasksOpen: (open: boolean) => void;
  onToggleClockPause: () => void;
  onBuyCoffee: () => void;
  onOpenShop: () => void;
  onOpenHomeUpgradeShop: () => void;
  onOpenProjectSelect: () => void;
  onOpenPanduan: () => void;
  onOpenCareer?: () => void;
  onFinishOvertimeEarly: () => void;
  onToggleMute: () => void;
  onResetCamera: () => void;
  onSelectTask: (task: DailyTask) => void;
  onOpenReputationDetail: () => void;
  onTriggerInteract: () => void;
  onJoystickMove: (x: number, z: number) => void;
  onDebugAddOfficeBalance: (amount: number) => void;
  onDebugResetOfficeBalance: () => void;
  onDebugAddPersonalWallet: (amount: number) => void;
  onDebugResetPersonalWallet: () => void;
  onDebugResetStress: () => void;
  onDebugFullEnergy: () => void;
  onDebugSkipToEvening: () => void;
  onDebugAdvanceToWeekend: () => void;
  onDebugSummonClient?: () => void;
}

export const OfficeHUD: React.FC<OfficeHUDProps> = React.memo(({
  activeScene,
  dayNumber,
  minutesFromMidnight,
  isOvertime,
  isWeekendOvertime,
  isClockPaused,
  isCommuting,
  officeBalance,
  personalWallet,
  energy,
  hunger,
  hygiene,
  stress,
  hasFreshBuff,
  sportBuffPct,
  hasTeamBriefingBuff = false,
  groceryStock,
  reputation,
  careerRankTitle = 'Junior PM',
  skillPoints = 0,
  prestigeCount = 0,
  hasFreeCoffeeToday,
  taskEnergyCost,
  officeTier,
  homeTier,
  hiredStaff,
  npcBoostCooldowns,
  activeProject,
  tasks,
  nearestTarget,
  isMuted,
  isDebugUnlocked,
  onSecretVersionTap,
  statusBanner,
  rewardToasts,
  isTasksOpen,
  onSetTasksOpen,
  onToggleClockPause,
  onBuyCoffee,
  onOpenShop,
  onOpenHomeUpgradeShop,
  onOpenProjectSelect,
  onOpenPanduan,
  onOpenCareer,
  onFinishOvertimeEarly,
  onToggleMute,
  onResetCamera,
  onSelectTask,
  onOpenReputationDetail,
  onTriggerInteract,
  onJoystickMove,
  onDebugAddOfficeBalance,
  onDebugResetOfficeBalance,
  onDebugAddPersonalWallet,
  onDebugResetPersonalWallet,
  onDebugResetStress,
  onDebugFullEnergy,
  onDebugSkipToEvening,
  onDebugAdvanceToWeekend,
  onDebugSummonClient,
}) => {
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [isProjectExpandedMobile, setIsProjectExpandedMobile] = useState(false);
  const [isTouchOrCompact, setIsTouchOrCompact] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth < 768 ||
      window.innerHeight <= 520
    );
  });

  useEffect(() => {
    const syncViewportMode = () => {
      setIsTouchOrCompact(
        window.matchMedia('(pointer: coarse)').matches ||
          window.innerWidth < 768 ||
          window.innerHeight <= 520
      );
    };
    window.addEventListener('resize', syncViewportMode);
    window.addEventListener('orientationchange', syncViewportMode);
    return () => {
      window.removeEventListener('resize', syncViewportMode);
      window.removeEventListener('orientationchange', syncViewportMode);
    };
  }, []);

  useEffect(() => {
    setIsDebugOpen(isDebugUnlocked);
  }, [isDebugUnlocked]);

  useEffect(() => {
    setIsProjectExpandedMobile(false);
  }, [activeProject?.contractId]);
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const cal = getCalendarInfo(dayNumber);
  const tierDef = getOfficeTierDef(officeTier);
  const homeDef = getHomeTierDef(homeTier);
  const canRemoteWorkAtHome = activeScene === 'HOME' && homeTier >= 2;
  const isHomeDaytime = minutesFromMidnight >= 540 && minutesFromMidnight < 1020;
  const showWorkUi = activeScene === 'OFFICE' || canRemoteWorkAtHome;
  const totalStaffCount = BASE_ROSTER_COUNT + hiredStaff.length;
  const extraUiuxCount = hiredStaff.filter((s) => s.role === 'uiux').length;
  const extraDevCount = hiredStaff.filter((s) => s.role === 'programmer').length;
  const extraQaCount = hiredStaff.filter((s) => s.role === 'qa').length;

  const uiuxIds = [
    ...PIPELINE_STAGE_NPCS.DESIGNER_WORK,
    ...hiredStaff.filter((s) => s.role === 'uiux').map((s) => s.id),
  ];
  const devIds = [
    ...PIPELINE_STAGE_NPCS.DEV_WORK,
    ...hiredStaff.filter((s) => s.role === 'programmer').map((s) => s.id),
  ];
  const qaIds = [
    ...PIPELINE_STAGE_NPCS.QA_WORK,
    ...hiredStaff.filter((s) => s.role === 'qa').map((s) => s.id),
  ];
  const tierMult =
    1 + tierDef.speedBonusRatio + (hasTeamBriefingBuff ? 0.1 : 0);
  const calcStageSpeedMult = (ids: string[]) => ids.length * tierMult;

  const computeOverallProjectProgress = (
    proj: ActiveProjectState | null
  ): number => {
    if (!proj) return 0;
    const pmPct =
      tasks.length > 0 ? (completedCount / tasks.length) * 25 : 0;
    switch (proj.stage) {
      case 'PM_TASKS':
        return Math.round(pmPct);
      case 'PM_TO_DESIGNER':
        return 25;
      case 'DESIGNER_WORK':
        return Math.round(25 + proj.stageProgress * 0.25);
      case 'DESIGNER_TO_DEV':
      case 'DESIGNER_TO_PM':
      case 'PM_MID_SPRINT':
      case 'PM_TO_DEV':
        return 50;
      case 'DEV_WORK':
        return Math.round(50 + proj.stageProgress * 0.25);
      case 'DEV_TO_QA':
        return 75;
      case 'QA_WORK':
        return Math.round(75 + proj.stageProgress * 0.23);
      case 'QA_TO_PM':
        return 98;
      case 'COMPLETED':
        return 100;
    }
  };

  const getStageStepState = (
    stage: PipelineStage,
    stepIndex: 0 | 1 | 2 | 3
  ): 'done' | 'active' | 'todo' => {
    if (stage === 'DESIGNER_TO_PM' || stage === 'PM_MID_SPRINT') {
      if (stepIndex === 0) return 'active';
      if (stepIndex === 1) return 'done';
      return 'todo';
    }
    if (stage === 'PM_TO_DEV') {
      if (stepIndex === 0 || stepIndex === 1) return 'done';
      if (stepIndex === 2) return 'active';
      return 'todo';
    }
    const stageOrder: Record<PipelineStage, number> = {
      PM_TASKS: 0,
      PM_TO_DESIGNER: 0.5,
      DESIGNER_WORK: 1,
      DESIGNER_TO_DEV: 1.5,
      DESIGNER_TO_PM: 0.2,
      PM_MID_SPRINT: 0,
      PM_TO_DEV: 1.8,
      DEV_WORK: 2,
      DEV_TO_QA: 2.5,
      QA_WORK: 3,
      QA_TO_PM: 3.5,
      COMPLETED: 4,
    };
    const pos = stageOrder[stage];
    if (pos > stepIndex + 0.6) return 'done';
    if (pos >= stepIndex - 0.1 && pos <= stepIndex + 0.6) return 'active';
    return 'todo';
  };

  const overallPercent = computeOverallProjectProgress(activeProject);

  const getCompactStageBadge = (
    stage: PipelineStage
  ): { label: string; badgeClass: string; barClass: string } => {
    switch (stage) {
      case 'PM_TASKS':
        return {
          label: `PM ${completedCount}/${tasks.length}`,
          badgeClass: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
          barClass: 'bg-amber-400',
        };
      case 'PM_TO_DESIGNER':
        return {
          label: 'Oper UI',
          badgeClass: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
          barClass: 'bg-amber-400',
        };
      case 'DESIGNER_WORK':
        return {
          label: 'UI/UX',
          badgeClass: 'bg-pink-500/20 border-pink-400/50 text-pink-200',
          barClass: 'bg-pink-400',
        };
      case 'DESIGNER_TO_DEV':
      case 'DESIGNER_TO_PM':
        return {
          label: 'Oper',
          badgeClass: 'bg-sky-500/20 border-sky-400/50 text-sky-200',
          barClass: 'bg-sky-400',
        };
      case 'PM_MID_SPRINT':
        return {
          label: `Cek ${completedCount}/${tasks.length}`,
          badgeClass: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
          barClass: 'bg-amber-400',
        };
      case 'PM_TO_DEV':
        return {
          label: 'Oper Dev',
          badgeClass: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
          barClass: 'bg-amber-400',
        };
      case 'DEV_WORK':
        return {
          label: 'Dev',
          badgeClass: 'bg-sky-500/20 border-sky-400/50 text-sky-200',
          barClass: 'bg-sky-400',
        };
      case 'DEV_TO_QA':
        return {
          label: 'Oper QA',
          badgeClass: 'bg-sky-500/20 border-sky-400/50 text-sky-200',
          barClass: 'bg-sky-400',
        };
      case 'QA_WORK':
        return {
          label: 'QA',
          badgeClass: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
          barClass: 'bg-emerald-400',
        };
      case 'QA_TO_PM':
        return {
          label: 'Serah PM',
          badgeClass: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
          barClass: 'bg-emerald-400',
        };
      case 'COMPLETED':
        return {
          label: 'Selesai',
          badgeClass: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
          barClass: 'bg-emerald-400',
        };
    }
  };

  const energyBarColor =
    energy <= 25
      ? 'bg-rose-500'
      : energy <= 55
        ? 'bg-amber-400'
        : 'bg-emerald-400';

  const hungerBarColor =
    hunger < LOW_HUNGER_THRESHOLD
      ? 'bg-rose-500'
      : hunger <= 55
        ? 'bg-orange-400'
        : 'bg-amber-400';

  const hygieneBarColor =
    hygiene <= 35
      ? 'bg-amber-400'
      : 'bg-sky-400';

  const stressBarColor =
    stress > HIGH_STRESS_THRESHOLD
      ? 'bg-rose-500'
      : stress >= 45
        ? 'bg-amber-400'
        : 'bg-teal-400';

  const canBuyCoffee =
    energy < 100 && (hasFreeCoffeeToday || personalWallet >= COFFEE_PRICE_RP);

  const renderTaskListContent = () => (
    <div className="p-2.5 space-y-2 max-h-[38dvh] md:max-h-68 overflow-y-auto">
      {isCommuting && (
        <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[11px] text-amber-300 font-medium">
          Berjalan menuju Meja Kerja PM...
        </div>
      )}

      {!activeProject ? (
        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-center space-y-2.5">
          <div className="text-xs text-slate-300 font-medium">
            Belum ada proyek aktif. Ambil kontrak proyek terlebih dahulu untuk membuka daftar tugas PM!
          </div>
          <button
            type="button"
            onClick={() => {
              onSetTasksOpen(false);
              onOpenProjectSelect();
            }}
            className="w-full min-h-[42px] py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <FolderPlus size={15} />
            <span>Pilih Kontrak Proyek</span>
          </button>
        </div>
      ) : (
        <>
          {tasks.map((task) => {
            const cw = COWORKERS[task.targetCoworkerId];
            const isDone = task.status === 'completed';

            return (
              <button
                key={task.id}
                type="button"
                disabled={isDone}
                onClick={() => {
                  onSetTasksOpen(false);
                  onSelectTask(task);
                }}
                className={`w-full min-h-[44px] text-left p-2.5 rounded-lg border transition-all flex items-center justify-between gap-2.5 ${
                  isDone
                    ? 'bg-emerald-950/35 border-emerald-800/60 opacity-80 cursor-default'
                    : 'bg-slate-900/90 border-slate-800 hover:border-amber-500/70 hover:bg-slate-900 cursor-pointer'
                }`}
              >
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold truncate ${
                      isDone ? 'line-through text-slate-400' : 'text-slate-100'
                    }`}
                  >
                    {task.title}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                    <span>
                      Oper ke {cw.name.split(' ')[0]} (
                      {task.targetCoworkerId === PIPELINE_RELAY_NPCS.dev
                        ? 'Programmer'
                        : 'UI/UX'}
                      )
                    </span>
                    <span className="mx-1" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-amber-300 font-semibold">
                      {activeProject.stage === 'PM_MID_SPRINT'
                        ? 'Check-In 50%'
                        : 'Tahap PM'}
                    </span>
                  </div>
                </div>

                {isDone ? (
                  <CheckCircle2
                    size={17}
                    className="text-emerald-400 shrink-0"
                  />
                ) : (
                  <span className="px-2.5 py-1.5 rounded-md bg-amber-500 text-slate-950 text-[11px] font-bold flex items-center gap-1 shrink-0">
                    <Puzzle size={12} />
                    <span>Kerjakan</span>
                  </span>
                )}
              </button>
            );
          })}

          {activeProject.stage !== 'PM_TASKS' &&
            activeProject.stage !== 'PM_MID_SPRINT' && (
              <div className="px-2.5 py-2 rounded-lg bg-sky-950/50 border border-sky-700/50 text-[11px] text-sky-200 flex items-center gap-2">
                <Sparkles size={14} className="text-sky-400 shrink-0" />
                <span className="truncate">
                  {getPipelineStageLabel(activeProject.stage)}
                </span>
              </div>
            )}
        </>
      )}

      {(isOvertime || isWeekendOvertime) && activeProject === null && (
        <button
          type="button"
          onClick={onFinishOvertimeEarly}
          className="w-full min-h-[44px] py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
        >
          Lembur Selesai · Pulang &amp; Rekap Hari
        </button>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2 sm:p-4 md:p-5 pt-safe pb-safe px-safe">
      {/* Top HUD Stack: Row 1 Full-Width Global Bar + Row 2 Separated Corner Cards */}
      <div className="flex flex-col gap-1.5 sm:gap-2.5 w-full pointer-events-none">
        {/* ROW 1 (Full-Width Top Bar): Left Calendar/Clock | Center Dual Wallets | Right Actions */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="relative pointer-events-auto w-full max-w-full"
        >
          <div className="hud-top-bar w-full max-w-full h-9 min-[960px]:h-auto box-border overflow-hidden bg-slate-950/92 backdrop-blur-md border border-slate-800 rounded-xl px-2 py-1 min-[960px]:px-3.5 min-[960px]:py-2 text-xs shadow-xl flex flex-nowrap items-center justify-between gap-1.5 min-[960px]:gap-2.5">
          {/* Left Zone: Weekly Calendar + Day Badge + Clock + Pause/Play */}
          <div className="flex items-center gap-1 min-[960px]:gap-2 shrink-0">
            <div className="flex items-center gap-1 min-[960px]:gap-1.5">
              <CalendarDays
                size={12}
                className={
                  cal.isWeekend ? 'text-amber-400 shrink-0' : 'text-sky-400 shrink-0'
                }
              />
              <span className="text-[10.5px] min-[960px]:text-xs font-extrabold text-slate-50 whitespace-nowrap">
                <span className="min-[960px]:hidden">
                  {cal.dayName.slice(0, 3)}, M{cal.weekNumber}
                </span>
                <span className="hidden min-[960px]:inline min-[1240px]:hidden">
                  {cal.dayName}, M{cal.weekNumber}
                </span>
                <span className="hidden min-[1240px]:inline">
                  {cal.calendarLabel}
                </span>
              </span>
              <span
                className={`hidden min-[960px]:inline-flex px-1.5 py-0.5 rounded text-[10px] font-extrabold tracking-wide border whitespace-nowrap ${
                  cal.isWeekend
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                    : 'bg-teal-500/20 border-teal-400/50 text-teal-300'
                }`}
              >
                {cal.dayTypeLabel}
              </span>
            </div>

            <div className="h-3.5 w-px bg-slate-800 shrink-0" />

            <div className="flex items-center gap-1 min-[960px]:gap-1.5">
              {isOvertime || isWeekendOvertime ? (
                <Moon size={11} className="text-indigo-400 shrink-0" />
              ) : (
                <Clock size={11} className="text-sky-400 shrink-0" />
              )}
              <span className="text-[10.5px] min-[960px]:text-xs min-[1240px]:text-sm font-bold font-mono-tabular text-slate-50 whitespace-nowrap">
                {formatGameClock(minutesFromMidnight)}
              </span>
              <span className="hidden min-[1340px]:inline text-[11px] text-slate-400 font-mono-tabular whitespace-nowrap">
                {activeScene === 'HOME'
                  ? minutesFromMidnight >= 17 * 60
                    ? '· Malam'
                    : '· Rumah'
                  : activeScene === 'NEIGHBORHOOD'
                    ? '· Lingkungan'
                    : activeScene === 'PUBLIC_SPACE'
                      ? '· Taman'
                      : `/ ${isOvertime ? '21:00 Lembur' : isWeekendOvertime ? '17:00 Akhir Pekan' : '17:00'}`}
              </span>
              <button
                type="button"
                onClick={onToggleClockPause}
                title={isClockPaused ? 'Lanjutkan Jam' : 'Jeda Jam'}
                aria-label={isClockPaused ? 'Lanjutkan Jam' : 'Jeda Jam'}
                className={`min-h-[24px] min-w-[24px] min-[960px]:min-h-[28px] px-1 min-[1280px]:px-2 py-0.5 rounded-md min-[960px]:rounded-lg text-[10.5px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  isClockPaused
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {isClockPaused ? (
                  <Play size={10} fill="currentColor" />
                ) : (
                  <Pause size={10} />
                )}
                <span className="hidden min-[1280px]:inline">
                  {isClockPaused ? 'Lanjut' : 'Jeda'}
                </span>
              </button>
            </div>
          </div>

          {/* Center Zone: Dual Wallets (Kas Kantor & Dompet Pribadi) */}
          <div className="flex items-center gap-1.5 min-[960px]:gap-2.5 bg-slate-900/75 border border-slate-800/90 rounded-lg px-1.5 py-0.5 min-[960px]:px-2.5 min-[960px]:py-1 shrink-0">
            <div
              title={`Kas Kantor: ${formatRupiah(officeBalance)} (100% hasil proyek untuk ekspansi kantor, rekrutmen & upgrade meja)`}
              className="flex items-center gap-1"
            >
              <Building2 size={11} className="text-emerald-400 shrink-0" />
              <span className="min-[1240px]:hidden text-[10px] min-[960px]:text-[11px] text-slate-400 whitespace-nowrap">
                Kas:
              </span>
              <span className="hidden min-[1240px]:inline text-[11px] text-slate-400 whitespace-nowrap">
                Kas Kantor:
              </span>
              <span className="text-[10.5px] min-[960px]:text-xs font-extrabold font-mono-tabular whitespace-nowrap text-emerald-300">
                <span className="min-[1120px]:hidden">
                  {formatCompactRupiah(officeBalance)}
                </span>
                <span className="hidden min-[1120px]:inline">
                  {formatRupiah(officeBalance)}
                </span>
              </span>
            </div>

            <div className="h-3 w-px bg-slate-700 shrink-0" />

            <div
              title={`Dompet Pribadi: ${formatRupiah(personalWallet)} (Penghasilan murni dari tugas PM + Bonus Kecepatan)`}
              className="flex items-center gap-1"
            >
              <Wallet size={11} className="text-amber-400 shrink-0" />
              <span className="text-[10px] min-[960px]:text-[11px] text-slate-400 whitespace-nowrap">
                Dompet:
              </span>
              <span className="text-[10.5px] min-[960px]:text-xs font-extrabold font-mono-tabular text-amber-300 whitespace-nowrap">
                <span className="min-[1120px]:hidden">
                  {formatCompactRupiah(personalWallet)}
                </span>
                <span className="hidden min-[1120px]:inline">
                  {formatRupiah(personalWallet)}
                </span>
              </span>
            </div>
          </div>

          {/* Right Zone: Scene Actions + Panduan + Mute, Camera Reset & Debug */}
          <div className="relative flex items-center gap-1 min-[960px]:gap-1.5 shrink-0">
            {activeScene === 'HOME' ? (
              <>
                <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-md min-[960px]:rounded-lg bg-slate-900/90 border border-slate-800 text-[10px] min-[960px]:text-[11px] font-bold text-slate-200 whitespace-nowrap">
                  <Home size={11} className="hidden min-[960px]:inline text-violet-400 shrink-0" />
                  <span className="hidden min-[1280px]:inline truncate max-w-[150px]">{homeDef.name}</span>
                  <span className="text-sky-300 font-mono-tabular">
                    {groceryStock} porsi
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenHomeUpgradeShop}
                  title="Upgrade Hunian via Dompet Pribadi"
                  className="min-h-[24px] min-[960px]:min-h-[30px] px-1.5 min-[960px]:px-2.5 py-0.5 rounded-md min-[960px]:rounded-lg bg-violet-500 hover:bg-violet-400 text-slate-950 text-[10px] min-[960px]:text-xs font-extrabold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Home size={11} />
                  <span className="min-[1120px]:hidden">Hunian</span>
                  <span className="hidden min-[1120px]:inline">Upgrade Hunian</span>
                </button>
              </>
            ) : activeScene === 'NEIGHBORHOOD' ? (
              <div className="hidden min-[600px]:flex items-center gap-1 px-1.5 py-0.5 rounded-md min-[960px]:rounded-lg bg-slate-900/90 border border-slate-800 text-[10px] min-[960px]:text-[11px] font-bold text-slate-200 whitespace-nowrap">
                <MapPin size={11} className="text-emerald-400 shrink-0" />
                <span className="hidden min-[1240px]:inline">Lingkungan Rumah</span>
                <span className="text-sky-300 font-mono-tabular">
                  {groceryStock} porsi
                </span>
              </div>
            ) : activeScene === 'PUBLIC_SPACE' ? (
              <div className="hidden min-[600px]:flex items-center gap-1 px-1.5 py-0.5 rounded-md min-[960px]:rounded-lg bg-slate-900/90 border border-slate-800 text-[10px] min-[960px]:text-[11px] font-bold text-slate-200 whitespace-nowrap">
                <Trees size={11} className="text-emerald-400 shrink-0" />
                <span className="hidden min-[1240px]:inline">Ruang Publik &amp; Taman</span>
                <span className="min-[1240px]:hidden">Taman</span>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!canBuyCoffee}
                  onClick={onBuyCoffee}
                  title={
                    hasFreeCoffeeToday
                      ? 'Nikmati kopi gratis (+30% Energi)'
                      : 'Beli Kopi Rp 25.000 via Dompet Pribadi (+30% Energi)'
                  }
                  className={`min-h-[24px] min-[960px]:min-h-[30px] px-1.5 min-[960px]:px-2 py-0.5 rounded-md min-[960px]:rounded-lg text-[10px] min-[960px]:text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap ${
                    canBuyCoffee
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                      : 'bg-slate-800/90 text-slate-500 border border-slate-700/60 cursor-not-allowed'
                  }`}
                >
                  <Coffee size={11} />
                  <span className="min-[1280px]:hidden">Kopi</span>
                  <span className="hidden min-[1280px]:inline">
                    {hasFreeCoffeeToday ? 'Kopi (Gratis)' : 'Kopi (Rp 25rb)'}
                  </span>
                </button>

                {!activeProject && (
                  <button
                    type="button"
                    onClick={onOpenProjectSelect}
                    title="Ambil Kontrak Proyek Baru"
                    className="min-h-[24px] min-[960px]:min-h-[30px] px-1.5 min-[960px]:px-2 py-0.5 rounded-md min-[960px]:rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] min-[960px]:text-xs font-extrabold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FolderPlus size={11} />
                    <span className="min-[1280px]:hidden">Proyek</span>
                    <span className="hidden min-[1280px]:inline">Proyek Baru</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenShop}
                  title="Toko Upgrade Kantor, Hunian & Rekrutmen"
                  className="min-h-[24px] min-[960px]:min-h-[30px] px-1.5 min-[960px]:px-2 py-0.5 rounded-md min-[960px]:rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[10px] min-[960px]:text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Store size={11} />
                  <span className="min-[1280px]:hidden">Upgrade</span>
                  <span className="hidden min-[1280px]:inline">Upgrade &amp; Staf</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onOpenPanduan}
              title="Panduan"
              aria-label="Panduan"
              className="min-h-[24px] min-w-[24px] min-[960px]:min-h-[30px] px-1 min-[960px]:px-2 py-0.5 rounded-md min-[960px]:rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-sky-300 text-[10.5px] min-[960px]:text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap touch-manipulation-strict"
            >
              <HelpCircle size={13} />
              <span className="hidden min-[960px]:inline">Panduan</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={isMuted ? 'Nyalakan Suara (M)' : 'Matikan Suara (M)'}
              aria-label={isMuted ? 'Nyalakan Suara' : 'Matikan Suara'}
              className="min-h-[24px] min-w-[24px] min-[960px]:min-h-[30px] min-[960px]:min-w-[30px] flex items-center justify-center rounded-md min-[960px]:rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              title="Reset Kamera"
              aria-label="Reset Kamera"
              className="min-h-[24px] min-w-[24px] min-[960px]:min-h-[30px] min-[960px]:min-w-[30px] flex items-center justify-center rounded-md min-[960px]:rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw size={14} />
            </button>
            {isDebugUnlocked && (
              <button
                type="button"
                onClick={() => setIsDebugOpen((prev) => !prev)}
                title="Panel Debug Pengujian (F9 / 5× Ketuk v1.0)"
                aria-label="Panel Debug"
                className={`min-h-[24px] min-w-[24px] min-[960px]:min-h-[30px] px-1 min-[960px]:px-2 py-0.5 rounded-md min-[960px]:rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 border transition-colors cursor-pointer shrink-0 ${
                  isDebugOpen
                    ? 'bg-fuchsia-500 text-slate-950 border-fuchsia-400'
                    : 'bg-slate-900/90 text-fuchsia-300 border-slate-700 hover:bg-slate-800'
                }`}
              >
                <Bug size={12} />
                <span className="hidden min-[1280px]:inline">Debug</span>
              </button>
            )}
          </div>
          </div>

          {isDebugUnlocked && isDebugOpen && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className="absolute right-0 top-[calc(100%+6px)] z-50 w-72 max-h-[75dvh] overflow-y-auto rounded-xl bg-slate-950/96 border border-fuchsia-500/45 shadow-2xl p-3 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                  <span className="font-extrabold text-fuchsia-300 flex items-center gap-1.5">
                    <Bug size={13} />
                    <span>Debug Saldo &amp; Status</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsDebugOpen(false)}
                    className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Kas Kantor ({formatRupiah(officeBalance)})
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDebugAddOfficeBalance(1_000_000)}
                      className="px-2 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-bold text-[11px] cursor-pointer"
                    >
                      +1 Jt
                    </button>
                    <button
                      type="button"
                      onClick={() => onDebugAddOfficeBalance(10_000_000)}
                      className="px-2 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-bold text-[11px] cursor-pointer"
                    >
                      +10 Jt
                    </button>
                    <button
                      type="button"
                      onClick={onDebugResetOfficeBalance}
                      className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/25 border border-slate-700 text-slate-300 font-bold text-[11px] cursor-pointer"
                    >
                      Reset 0
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Dompet Pribadi ({formatRupiah(personalWallet)})
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDebugAddPersonalWallet(1_000_000)}
                      className="px-2 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-bold text-[11px] cursor-pointer"
                    >
                      +1 Jt
                    </button>
                    <button
                      type="button"
                      onClick={() => onDebugAddPersonalWallet(5_000_000)}
                      className="px-2 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-bold text-[11px] cursor-pointer"
                    >
                      +5 Jt
                    </button>
                    <button
                      type="button"
                      onClick={onDebugResetPersonalWallet}
                      className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/25 border border-slate-700 text-slate-300 font-bold text-[11px] cursor-pointer"
                    >
                      Reset 0
                    </button>
                  </div>
                </div>

                <div className="space-y-1 pt-1 border-t border-slate-800">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                    Pemulihan Cepat
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={onDebugResetStress}
                      className="px-2 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 font-bold text-[11px] cursor-pointer"
                    >
                      Stress 0%
                    </button>
                    <button
                      type="button"
                      onClick={onDebugFullEnergy}
                      className="px-2 py-1.5 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 border border-teal-500/40 text-teal-200 font-bold text-[11px] cursor-pointer"
                    >
                      Energi 100%
                    </button>
                  </div>
                </div>

                <div className="space-y-1 pt-1 border-t border-slate-800">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-violet-400">
                    Waktu &amp; Hari Uji
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={onDebugSkipToEvening}
                      className="px-2 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-indigo-200 font-bold text-[11px] cursor-pointer"
                    >
                      Malam 19:00
                    </button>
                    <button
                      type="button"
                      onClick={onDebugAdvanceToWeekend}
                      className="px-2 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-200 font-bold text-[11px] cursor-pointer"
                    >
                      Ke Akhir Pekan
                    </button>
                  </div>
                  {activeScene === 'OFFICE' && onDebugSummonClient && (
                    <button
                      type="button"
                      onClick={() => {
                        onDebugSummonClient();
                        setIsDebugOpen(false);
                      }}
                      className="w-full mt-1.5 px-2 py-1.5 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-500/40 text-fuchsia-200 font-bold text-[11px] cursor-pointer"
                    >
                      Panggil Tamu Client + PMO
                    </button>
                  )}
                </div>
              </div>
            )}
        </div>

        {/* ROW 2: Top-Left Character Needs Card (2x2 Grid + Buffs) | Open Center | Top-Right Active Project Tracker */}
        <div className="flex flex-row items-start justify-between gap-2 w-full pointer-events-none">
          {/* Row 2 Left: Compact Character Needs Card */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="hud-needs-card pointer-events-auto bg-slate-950/88 backdrop-blur-md border border-slate-800/95 rounded-xl p-1.5 min-[960px]:p-3 shadow-xl w-[184px] min-[960px]:w-[272px] shrink-0"
          >
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 min-[960px]:gap-x-3 min-[960px]:gap-y-2">
              {/* Energi */}
              <div title="Energi PM: Dipakai untuk menyelesaikan tugas & menyemangati tim.">
                <div className="flex items-center justify-between text-[10px] min-[960px]:text-[11px] leading-none mb-0.5 min-[960px]:mb-1">
                  <span className="flex items-center gap-1 text-slate-300 font-semibold">
                    <BatteryCharging size={11} className="text-amber-400 shrink-0" />
                    <span>Energi</span>
                  </span>
                  <span className="font-mono-tabular font-bold text-slate-100">
                    {energy}%
                  </span>
                </div>
                <div className="w-full h-1 min-[960px]:h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${energyBarColor} transition-all duration-200`}
                    style={{ width: `${energy}%` }}
                  />
                </div>
              </div>

              {/* Kenyang */}
              <div
                title={
                  hunger < LOW_HUNGER_THRESHOLD
                    ? 'Lapar (<25%)! Energi PM terkuras 1,5× lebih cepat. Masak & makan di Kos!'
                    : `Kenyang: ${hunger}% (Masak di Dapur Kos atau makan di Warteg)`
                }
              >
                <div className="flex items-center justify-between text-[10px] min-[960px]:text-[11px] leading-none mb-0.5 min-[960px]:mb-1">
                  <span className="flex items-center gap-1 text-slate-300 font-semibold">
                    <Utensils
                      size={11}
                      className={
                        hunger < LOW_HUNGER_THRESHOLD
                          ? 'text-rose-400 shrink-0'
                          : 'text-orange-400 shrink-0'
                      }
                    />
                    <span>Kenyang</span>
                  </span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      hunger < LOW_HUNGER_THRESHOLD
                        ? 'text-rose-300'
                        : 'text-slate-100'
                    }`}
                  >
                    {hunger}%
                  </span>
                </div>
                <div className="w-full h-1 min-[960px]:h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${hungerBarColor} transition-all duration-200`}
                    style={{ width: `${hunger}%` }}
                  />
                </div>
              </div>

              {/* Segar */}
              <div
                title={
                  hasFreshBuff
                    ? 'Segar & Rapi Aktif (+15% Efisiensi Energi di Kantor)'
                    : `Segar: ${hygiene}% (Mandi di Kamar Mandi Kos untuk +15% Efisiensi Energi)`
                }
              >
                <div className="flex items-center justify-between text-[10px] min-[960px]:text-[11px] leading-none mb-0.5 min-[960px]:mb-1">
                  <span className="flex items-center gap-1 text-slate-300 font-semibold">
                    <Droplets size={11} className="text-sky-400 shrink-0" />
                    <span>Segar</span>
                  </span>
                  <span className="font-mono-tabular font-bold text-slate-100">
                    {hygiene}%
                  </span>
                </div>
                <div className="w-full h-1 min-[960px]:h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${hygieneBarColor} transition-all duration-200`}
                    style={{ width: `${hygiene}%` }}
                  />
                </div>
              </div>

              {/* Stress */}
              <div
                title={
                  stress > HIGH_STRESS_THRESHOLD
                    ? 'Stress Tinggi (>75%)! Biaya Energi kerja meningkat 1,4×. Santai di Taman Kota atau tidur!'
                    : `Stress: ${stress}% (Turunkan di Bangku Taman, Jogging, atau mengobrol dengan warga)`
                }
              >
                <div className="flex items-center justify-between text-[10px] min-[960px]:text-[11px] leading-none mb-0.5 min-[960px]:mb-1">
                  <span className="flex items-center gap-1 text-slate-300 font-semibold">
                    <Brain
                      size={11}
                      className={
                        stress > HIGH_STRESS_THRESHOLD
                          ? 'text-rose-400 shrink-0'
                          : stress >= 45
                            ? 'text-amber-400 shrink-0'
                            : 'text-teal-400 shrink-0'
                      }
                    />
                    <span>Stress</span>
                  </span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      stress > HIGH_STRESS_THRESHOLD
                        ? 'text-rose-300'
                        : 'text-slate-100'
                    }`}
                  >
                    {stress}%
                  </span>
                </div>
                <div className="w-full h-1 min-[960px]:h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${stressBarColor} transition-all duration-200`}
                    style={{ width: `${stress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Active Buffs & Office Status Footer */}
            {(hasFreshBuff ||
              sportBuffPct > 0 ||
              hasTeamBriefingBuff ||
              hunger < LOW_HUNGER_THRESHOLD ||
              stress > HIGH_STRESS_THRESHOLD ||
              activeScene === 'OFFICE') && (
              <div className="mt-1 pt-1 min-[960px]:mt-2 min-[960px]:pt-1.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-1">
                <div className="flex flex-wrap items-center gap-1">
                  {hasFreshBuff && (
                    <span
                      title="Buff Segar & Rapi: Biaya Energi aktivitas kantor berkurang 15%"
                      className="inline-flex items-center gap-0.5 px-1 py-0 min-[960px]:px-1.5 min-[960px]:py-0.5 rounded bg-sky-500/18 border border-sky-400/45 text-sky-300 text-[9px] min-[960px]:text-[10px] font-bold whitespace-nowrap leading-tight"
                    >
                      <Sparkles size={9} />
                      <span>Segar +15%</span>
                    </span>
                  )}
                  {sportBuffPct > 0 && (
                    <span
                      title={`Buff Bugar: Biaya Energi aktivitas kerja berkurang ${sportBuffPct}% setelah olahraga`}
                      className="inline-flex items-center gap-0.5 px-1 py-0 min-[960px]:px-1.5 min-[960px]:py-0.5 rounded bg-emerald-500/18 border border-emerald-400/45 text-emerald-300 text-[9px] min-[960px]:text-[10px] font-bold whitespace-nowrap leading-tight"
                    >
                      <Sparkles size={9} />
                      <span>Bugar +{sportBuffPct}%</span>
                    </span>
                  )}
                  {hasTeamBriefingBuff && (
                    <span
                      title="Buff Briefing Tim: Kecepatan kerja seluruh tim kantor meningkat +10% hari ini"
                      className="inline-flex items-center gap-0.5 px-1 py-0 min-[960px]:px-1.5 min-[960px]:py-0.5 rounded bg-indigo-500/20 border border-indigo-400/50 text-indigo-300 text-[9px] min-[960px]:text-[10px] font-bold whitespace-nowrap leading-tight"
                    >
                      <Users size={9} />
                      <span>Briefing +10%</span>
                    </span>
                  )}
                  {hunger < LOW_HUNGER_THRESHOLD && (
                    <span
                      title="Perut Kosong: Konsumsi Energi 1,5× lebih boros!"
                      className="inline-flex items-center px-1 py-0 min-[960px]:px-1.5 min-[960px]:py-0.5 rounded bg-rose-500/20 border border-rose-500/50 text-rose-300 text-[9px] min-[960px]:text-[10px] font-bold whitespace-nowrap leading-tight"
                    >
                      Lapar 1.5×
                    </span>
                  )}
                  {stress > HIGH_STRESS_THRESHOLD && (
                    <span
                      title="Stress Tinggi (>75%): Konsumsi Energi kerja meningkat 1,4×!"
                      className="inline-flex items-center px-1 py-0 min-[960px]:px-1.5 min-[960px]:py-0.5 rounded bg-rose-500/20 border border-rose-500/50 text-rose-300 text-[9px] min-[960px]:text-[10px] font-bold whitespace-nowrap leading-tight"
                    >
                      Stress 1.4×
                    </span>
                  )}
                </div>

                {activeScene === 'OFFICE' && (
                  <div className="flex items-center gap-1 text-[9px] min-[960px]:text-[10px] text-slate-400 font-medium ml-auto whitespace-nowrap">
                    <Users size={10} className="text-emerald-400 shrink-0" />
                    <span className="hidden min-[960px]:inline">{tierDef.name}</span>
                    <span className="font-mono-tabular font-bold text-emerald-300">
                      ({totalStaffCount}/{tierDef.maxStaff})
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Open Center Spacer (Unobstructed Center Viewport) */}
          <div className="hidden min-[960px]:flex flex-1 min-w-0" />

          {/* Row 2 Right: Active Project Tracker Card (Collapsible 1-line mini-pill on <960px, expanded on >=960px) */}
          {showWorkUi && activeProject ? (
            (() => {
              const compactBadge = getCompactStageBadge(activeProject.stage);
              return (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  className="pointer-events-auto shrink-0 flex flex-col items-end"
                >
                  {/* Mobile (<960px) Compact 1-Line Mini-Pill Mode (Default) */}
                  {!isProjectExpandedMobile && (
                    <button
                      type="button"
                      onClick={() => setIsProjectExpandedMobile(true)}
                      title="Ketuk untuk melihat detail progres proyek"
                      aria-label="Buka detail progres proyek"
                      className="min-[960px]:hidden max-w-[220px] w-fit bg-slate-950/90 backdrop-blur-md border border-slate-800 hover:border-sky-500/60 rounded-xl px-2 py-1.5 shadow-xl flex flex-col gap-1 cursor-pointer touch-manipulation-strict text-left transition-colors"
                    >
                      <div className="flex items-center gap-1.5 w-full min-w-0">
                        <span className="text-[10px] font-bold text-slate-100 truncate min-w-0 flex-1">
                          {activeProject.title}
                        </span>
                        <span
                          className={`px-1 py-0.5 rounded border text-[9px] font-extrabold leading-none shrink-0 ${compactBadge.badgeClass}`}
                        >
                          {compactBadge.label}
                        </span>
                        <span className="text-[10px] font-extrabold font-mono-tabular text-sky-300 shrink-0">
                          {overallPercent}%
                        </span>
                        <ChevronDown size={12} className="text-slate-400 shrink-0" />
                      </div>
                      <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${compactBadge.barClass} transition-all duration-300`}
                          style={{ width: `${Math.max(4, overallPercent)}%` }}
                        />
                      </div>
                    </button>
                  )}

                  {/* Full Expanded Card: Always shown on >=960px, or when toggled open on <960px */}
                  <div
                    className={`${
                      isProjectExpandedMobile ? 'block' : 'hidden min-[960px]:block'
                    } hud-project-card w-[248px] min-[960px]:w-[360px] bg-slate-950/92 backdrop-blur-md border border-slate-800 rounded-xl p-1.5 min-[960px]:px-3 min-[960px]:py-2.5 shadow-xl`}
                  >
                    {/* Header: Difficulty Tier + Title + Overall % + Mobile Collapse Toggle */}
                    <div
                      onClick={() => {
                        if (isProjectExpandedMobile) setIsProjectExpandedMobile(false);
                      }}
                      className={`flex items-start justify-between gap-1.5 mb-1 min-[960px]:mb-2 ${
                        isProjectExpandedMobile ? 'cursor-pointer' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-[9.5px] min-[960px]:text-[10px] font-bold text-amber-300 truncate">
                          <span>
                            {getProjectDifficultyLabel(activeProject.scale)} •{' '}
                            {activeProject.workloadPerStage.toLocaleString('id-ID')} Poin
                          </span>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono-tabular text-emerald-400">
                            {formatRupiah(activeProject.payout)}
                          </span>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono-tabular text-sky-300">
                            Kualitas {activeProject.qualityScore ?? 80}%
                          </span>
                        </div>
                        <div className="text-[11px] min-[960px]:text-sm font-bold text-slate-50 truncate mt-0.5">
                          {activeProject.title}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-xs min-[960px]:text-sm font-extrabold font-mono-tabular text-sky-300">
                          {overallPercent}%
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsProjectExpandedMobile(false);
                          }}
                          title="Ringkas Tracker Proyek"
                          aria-label="Ringkas Tracker Proyek"
                          className="min-[960px]:hidden p-0.5 rounded bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer"
                        >
                          <ChevronUp size={12} />
                        </button>
                      </div>
                    </div>

                    {/* 4-Stage Pipeline Chain: PM -> UI/UX -> Dev -> QA */}
                    <div className="grid grid-cols-4 gap-1 mb-1 min-[960px]:mb-2">
                      {(
                        [
                          {
                            idx: 0 as const,
                            label: 'PM',
                            sub:
                              activeProject.stage === 'PM_MID_SPRINT'
                                ? `Cek ${completedCount}/${tasks.length}`
                                : `${completedCount}/${tasks.length}`,
                          },
                          {
                            idx: 1 as const,
                            label: 'UI/UX',
                            sub:
                              activeProject.stage === 'DESIGNER_WORK'
                                ? `${Math.round(activeProject.stageProgress)}%`
                                : getStageStepState(activeProject.stage, 1) === 'done'
                                  ? '100%'
                                  : `${uiuxIds.length}×`,
                          },
                          {
                            idx: 2 as const,
                            label: 'Dev',
                            sub:
                              activeProject.stage === 'DEV_WORK'
                                ? `${Math.round(activeProject.stageProgress)}%`
                                : getStageStepState(activeProject.stage, 2) === 'done'
                                  ? '100%'
                                  : `${devIds.length}×`,
                          },
                          {
                            idx: 3 as const,
                            label: 'QA',
                            sub:
                              activeProject.stage === 'QA_WORK'
                                ? `${Math.round(activeProject.stageProgress)}%`
                                : getStageStepState(activeProject.stage, 3) === 'done'
                                  ? '100%'
                                  : `${qaIds.length}×`,
                          },
                        ]
                      ).map((step) => {
                        const st = getStageStepState(activeProject.stage, step.idx);
                        return (
                          <div
                            key={step.idx}
                            className={`px-1 py-0.5 min-[960px]:px-1.5 min-[960px]:py-1 rounded-md min-[960px]:rounded-lg border text-[9px] min-[960px]:text-[10px] flex items-center justify-between gap-0.5 ${
                              st === 'done'
                                ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300'
                                : st === 'active'
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                                  : 'bg-slate-900/80 border-slate-800 text-slate-500'
                            }`}
                          >
                            <span className="truncate">{step.label}</span>
                            <span className="font-mono-tabular shrink-0">{step.sub}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Stage Progress Bar */}
                    {(() => {
                      const activeStagePct =
                        activeProject.stage === 'PM_TASKS' ||
                        activeProject.stage === 'PM_MID_SPRINT'
                          ? tasks.length > 0
                            ? (completedCount / tasks.length) * 100
                            : 0
                          : activeProject.stage === 'DESIGNER_WORK' ||
                              activeProject.stage === 'DEV_WORK' ||
                              activeProject.stage === 'QA_WORK'
                            ? activeProject.stageProgress
                            : 100;
                      const barFillClass =
                        activeProject.stage === 'DESIGNER_WORK'
                          ? 'bg-pink-400'
                          : activeProject.stage === 'DEV_WORK'
                            ? 'bg-sky-400'
                            : activeProject.stage === 'QA_WORK'
                              ? 'bg-emerald-400'
                              : 'bg-amber-400';

                      return (
                        <div className="w-full h-1 min-[960px]:h-1.5 rounded-full bg-slate-800 overflow-hidden mb-1 min-[960px]:mb-1.5">
                          <div
                            className={`h-full ${barFillClass} transition-all duration-300`}
                            style={{
                              width: `${Math.max(4, Math.min(100, activeStagePct))}%`,
                            }}
                          />
                        </div>
                      );
                    })()}

                    {/* Stage Status & Motivate NPC Hint */}
                    {(() => {
                      const isTeamStage =
                        activeProject.stage === 'DESIGNER_WORK' ||
                        activeProject.stage === 'DEV_WORK' ||
                        activeProject.stage === 'QA_WORK';
                      const isWeekendNow = cal.isWeekend || isWeekendOvertime;
                      const isOfficeWeekendPicActive =
                        activeScene === 'OFFICE' && isWeekendNow && isTeamStage;
                      const isOfficeWeekendDaytime =
                        minutesFromMidnight >= 540 && minutesFromMidnight < 1020;
                      const picStageName =
                        activeProject.stage === 'DESIGNER_WORK'
                          ? 'UI/UX'
                          : activeProject.stage === 'DEV_WORK'
                            ? 'Dev'
                            : 'QA';

                      const highlightAmber =
                        (canRemoteWorkAtHome &&
                          (isWeekendNow || !isHomeDaytime) &&
                          isTeamStage) ||
                        (activeScene === 'OFFICE' &&
                          isWeekendNow &&
                          activeProject.stage !== 'PM_TASKS' &&
                          activeProject.stage !== 'PM_MID_SPRINT' &&
                          activeProject.stage !== 'COMPLETED');

                      const statusText =
                        canRemoteWorkAtHome && isTeamStage
                          ? isWeekendNow
                            ? 'Akhir Pekan: Tim NPC Libur (Lanjut Senin 09:00)'
                            : isHomeDaytime
                              ? `Remote Home Office (${Math.round(activeProject.stageProgress)}%) · Progres Tim Siang (09:00–17:00)`
                              : 'Malam Hari: Progres Tim Dijeda (Lanjut 09:00)'
                          : isOfficeWeekendPicActive
                            ? `Lembur Akhir Pekan: PIC ${picStageName} Hadir${
                                isOfficeWeekendDaytime
                                  ? ` · ${Math.round(activeProject.stageWorkloadDone).toLocaleString('id-ID')}/${activeProject.workloadPerStage.toLocaleString('id-ID')} Poin`
                                  : ' (Mulai 09:00)'
                              }`
                            : activeScene === 'OFFICE' &&
                                isWeekendNow &&
                                activeProject.stage !== 'PM_TASKS' &&
                                activeProject.stage !== 'PM_MID_SPRINT' &&
                                activeProject.stage !== 'COMPLETED'
                              ? 'Tim NPC Libur Akhir Pekan (Lanjut Senin 09:00)'
                              : activeProject.stage === 'DESIGNER_WORK'
                                ? `UI/UX (${uiuxIds.length} Aktif • ${calcStageSpeedMult(uiuxIds).toFixed(1)}x) · ${Math.round(activeProject.stageWorkloadDone).toLocaleString('id-ID')}/${activeProject.workloadPerStage.toLocaleString('id-ID')} Poin`
                                : activeProject.stage === 'DEV_WORK'
                                  ? `Dev (${devIds.length} Aktif • ${calcStageSpeedMult(devIds).toFixed(1)}x) · ${Math.round(activeProject.stageWorkloadDone).toLocaleString('id-ID')}/${activeProject.workloadPerStage.toLocaleString('id-ID')} Poin`
                                  : activeProject.stage === 'QA_WORK'
                                    ? `QA (${qaIds.length} Aktif • ${calcStageSpeedMult(qaIds).toFixed(1)}x) · ${Math.round(activeProject.stageWorkloadDone).toLocaleString('id-ID')}/${activeProject.workloadPerStage.toLocaleString('id-ID')} Poin`
                                    : getPipelineStageLabel(activeProject.stage);

                      const canMotivateHere =
                        activeScene === 'OFFICE' &&
                        isTeamStage &&
                        (!isWeekendNow || isOfficeWeekendDaytime);

                      return (
                        <div className="space-y-0.5 text-[9.5px] min-[960px]:text-[11px]">
                          <div
                            className={`truncate font-medium ${
                              highlightAmber
                                ? 'text-amber-300 font-semibold'
                                : 'text-slate-300'
                            }`}
                          >
                            {statusText}
                          </div>

                          {canMotivateHere && (
                            <div className="text-amber-300 font-semibold truncate">
                              Klik NPC: Beri Semangat (+{NPC_MOTIVATE_PROGRESS_POINTS} Poin, -{NPC_MOTIVATE_ENERGY_COST}% Energi · jeda {NPC_MOTIVATE_COOLDOWN_SEC} dtk)
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="hidden min-[960px]:block min-[960px]:w-[360px] shrink-0" />
          )}
        </div>
      </div>

      {/* Unified Top-Center Floating Toasts & Status Banner (Just below Top Bar, never blocks character or clips) */}
      {(rewardToasts.length > 0 || statusBanner) && (
        <div className="fixed top-[46px] min-[960px]:top-[60px] left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center gap-1.5 w-[min(460px,90vw)] max-w-[90vw] px-1 overflow-visible">
          {rewardToasts.map((toast) => (
            <div
              key={toast.id}
              className={`animate-float-reward w-fit max-w-full px-3.5 py-2 rounded-xl shadow-2xl text-center border overflow-visible whitespace-normal break-words ${
                toast.variant === 'coffee'
                  ? 'bg-amber-950/95 border-amber-500/80 text-amber-50'
                  : toast.variant === 'warning'
                    ? 'bg-rose-950/95 border-rose-500/80 text-rose-50'
                    : 'bg-emerald-950/95 border-emerald-500/80 text-emerald-50'
              }`}
            >
              <div className="text-xs sm:text-sm font-extrabold font-mono-tabular leading-snug">
                {toast.title}
              </div>
              <div className="text-[11px] opacity-95 mt-0.5 leading-snug">
                {toast.subtitle}
              </div>
            </div>
          ))}
          {statusBanner && (
            <div className="w-fit max-w-full bg-slate-950/92 border border-slate-700 text-slate-100 text-[11px] sm:text-xs font-medium px-3.5 py-1.5 rounded-lg shadow-lg text-center overflow-visible whitespace-normal break-words leading-snug">
              {statusBanner}
            </div>
          )}
        </div>
      )}

      {/* Bottom Area: Desktop Bottom-Left Icons + Drawer / Touch & Mobile Landscape Thumbstick + Action Button */}
      <div className="flex flex-col md:flex-row items-stretch md:items-end justify-between gap-2 md:gap-3">
        {/* Desktop Bottom-Left Cluster (non-touch & roomy viewport): Expandable Task Card + Icon Triggers */}
        {!isTouchOrCompact && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="flex flex-col items-start gap-2"
          >
            {showWorkUi && isTasksOpen && (
              <div className="pointer-events-auto w-80 bg-slate-950/92 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <ListTodo size={15} className="text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <h2 className="text-xs font-bold text-slate-100 truncate">
                        {activeProject
                          ? `Daftar Tugas PM · ${activeProject.title}`
                          : 'Daftar Tugas PM'}
                      </h2>
                      <div className="text-[10px] text-slate-400 font-mono-tabular">
                        {activeProject
                          ? (() => {
                              const cfg = getPuzzleTierConfig(activeProject.scale);
                              const mult =
                                isOvertime || isWeekendOvertime
                                  ? ` · ${OVERTIME_PAY_MULTIPLIER}× Lembur`
                                  : '';
                              return `-${taskEnergyCost}% Energi · Fee ${formatRupiah(cfg.baseFeeRp)} (+${formatRupiah(cfg.speedBonusRp)} <${cfg.speedLimitSec}dtk)${mult}`;
                            })()
                          : 'Ambil proyek baru untuk membuka tugas'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetTasksOpen(false)}
                    title="Tutup Daftar Tugas"
                    aria-label="Tutup Daftar Tugas"
                    className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
                  >
                    <ChevronDown size={15} />
                  </button>
                </div>
                {renderTaskListContent()}
              </div>
            )}

            {/* Bottom-Left Icon Dock: Daftar Tugas (Office / Home Office) + Detail Reputasi */}
            <div className="pointer-events-auto flex items-center gap-2">
              {showWorkUi && (
                <button
                  type="button"
                  onClick={() => onSetTasksOpen(!isTasksOpen)}
                  title="Tampilkan Daftar Tugas PM"
                  aria-label="Tampilkan Daftar Tugas PM"
                  className={`min-h-[44px] px-3 py-2 rounded-xl border shadow-xl flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer ${
                    isTasksOpen
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-slate-950/92 border-slate-800 hover:border-amber-500/70 text-slate-100'
                  }`}
                >
                  <ListTodo
                    size={17}
                    className={
                      isTasksOpen ? 'text-slate-950' : 'text-amber-400'
                    }
                  />
                  <span>Tugas</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono-tabular ${
                      isTasksOpen
                        ? 'bg-slate-950/15 text-slate-950'
                        : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {completedCount}/{tasks.length}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenReputationDetail}
                title="Lihat Perhitungan Detail Reputasi"
                aria-label="Lihat Perhitungan Detail Reputasi"
                className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-950/92 border border-slate-800 hover:border-sky-500/70 text-slate-100 text-xs font-bold shadow-xl flex items-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck size={17} className="text-sky-400" />
                <span>Reputasi</span>
                <span className="px-1.5 py-0.5 rounded-md bg-slate-800 text-sky-300 text-[11px] font-mono-tabular">
                  {reputation}%
                </span>
              </button>

              {onSecretVersionTap && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={onSecretVersionTap}
                  title="Versi Aplikasi v1.0"
                  aria-label="Versi v1.0"
                  className={`min-h-[28px] px-2 py-1 rounded-lg bg-slate-950/75 hover:bg-slate-900/90 border text-[10px] font-mono-tabular font-semibold transition-colors cursor-pointer touch-manipulation-strict shrink-0 ${
                    isDebugUnlocked
                      ? 'border-fuchsia-500/60 text-fuchsia-300'
                      : 'border-slate-800/80 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  v1.0
                </button>
              )}

              {onOpenCareer && (
                <button
                  type="button"
                  onClick={onOpenCareer}
                  title={`${careerRankTitle}${prestigeCount > 0 ? ` · Prestige Lv.${prestigeCount}` : ''} · Toko Skill & 12 Pencapaian`}
                  aria-label="Buka Karier, Skill Points, dan Pencapaian"
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-950/92 border border-slate-800 hover:border-violet-500/70 text-slate-100 text-xs font-bold shadow-xl flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Trophy size={16} className="text-violet-400" />
                  <span>{careerRankTitle}</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-slate-800 text-amber-300 text-[11px] font-mono-tabular">
                    {skillPoints} SP
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Touch & Mobile Landscape Bottom Controls (also active on wide touch phones!) */}
        {isTouchOrCompact && (
          <div className="flex flex-col gap-2 w-full">
            {showWorkUi && isTasksOpen && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-md bg-slate-950/94 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
              >
                <div className="px-3.5 py-2 border-b border-slate-800 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-xs font-bold text-slate-100 truncate">
                      {activeProject
                        ? `Daftar Tugas PM · ${activeProject.title}`
                        : 'Daftar Tugas PM'}
                    </h2>
                    <div className="text-[10px] text-slate-400 font-mono-tabular truncate">
                      {activeProject
                        ? (() => {
                            const cfg = getPuzzleTierConfig(activeProject.scale);
                            return `-${taskEnergyCost}% Energi · Fee ${formatRupiah(cfg.baseFeeRp)} (+${formatRupiah(cfg.speedBonusRp)} <${cfg.speedLimitSec}dtk)`;
                          })()
                        : 'Ambil proyek baru terlebih dahulu'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetTasksOpen(false)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>Tutup</span>
                    <ChevronDown size={14} />
                  </button>
                </div>
                {renderTaskListContent()}
              </div>
            )}

            <div className="flex items-end justify-between gap-2">
              {/* Bottom-Left Cluster: Thumbstick + Compact Icon Buttons side-by-side */}
              <div className="flex flex-row items-end gap-2 shrink-0">
                {!isTasksOpen && (
                  <div className="hud-joystick-compact">
                    <TouchJoystick onMove={onJoystickMove} />
                  </div>
                )}
                <div className="pointer-events-auto flex items-center gap-1.5">
                  {showWorkUi && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onClick={() => onSetTasksOpen(!isTasksOpen)}
                      title="Daftar Tugas PM"
                      aria-label="Daftar Tugas PM"
                      className={`min-h-[38px] px-2.5 py-1 rounded-xl border text-xs font-bold shadow-xl flex items-center gap-1.5 cursor-pointer touch-manipulation-strict ${
                        isTasksOpen
                          ? 'bg-amber-500 border-amber-400 text-slate-950'
                          : 'bg-slate-950/92 border-slate-700 text-slate-100'
                      }`}
                    >
                      <ListTodo
                        size={15}
                        className={
                          isTasksOpen ? 'text-slate-950' : 'text-amber-400'
                        }
                      />
                      <span className="font-mono-tabular">
                        {completedCount}/{tasks.length}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    onClick={onOpenReputationDetail}
                    title="Detail Reputasi"
                    aria-label="Detail Reputasi"
                    className="min-h-[38px] px-2.5 py-1 rounded-xl bg-slate-950/92 border border-slate-700 text-slate-100 text-xs font-bold shadow-xl flex items-center gap-1.5 cursor-pointer touch-manipulation-strict"
                  >
                    <ShieldCheck size={15} className="text-sky-400" />
                    <span className="font-mono-tabular">{reputation}%</span>
                  </button>

                  {onSecretVersionTap && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onClick={onSecretVersionTap}
                      title="Versi Aplikasi v1.0"
                      aria-label="Versi v1.0"
                      className={`min-h-[28px] px-1.5 py-0.5 rounded-lg bg-slate-950/75 hover:bg-slate-900/90 border text-[10px] font-mono-tabular font-semibold transition-colors cursor-pointer touch-manipulation-strict shrink-0 ${
                        isDebugUnlocked
                          ? 'border-fuchsia-500/60 text-fuchsia-300'
                          : 'border-slate-800/80 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      v1.0
                    </button>
                  )}

                  {onOpenCareer && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onClick={onOpenCareer}
                      title="Karier, Skill & Pencapaian"
                      aria-label="Karier, Skill & Pencapaian"
                      className="min-h-[38px] px-2.5 py-1 rounded-xl bg-slate-950/92 border border-slate-700 text-slate-100 text-xs font-bold shadow-xl flex items-center gap-1.5 cursor-pointer touch-manipulation-strict"
                    >
                      <Trophy size={15} className="text-violet-400" />
                      <span className="font-mono-tabular text-amber-300">
                        {skillPoints} SP
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Action Cluster: Prominent High-Contrast Touch Interact Button */}
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                {nearestTarget && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                    }}
                    onTouchStart={(e) => e.stopPropagation()}
                    onClick={onTriggerInteract}
                    className="pointer-events-auto min-h-[40px] max-[900px]:px-3 max-[900px]:py-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.97] border-2 border-amber-300/80 text-slate-950 text-[11px] min-[900px]:text-xs font-extrabold shadow-2xl cursor-pointer touch-manipulation-strict max-w-[235px] min-[900px]:max-w-[280px] text-right leading-snug"
                  >
                    {nearestTarget.type === 'coworker' &&
                    (npcBoostCooldowns[nearestTarget.id] ?? 0) > 0
                      ? `Jeda Semangat (${Math.ceil(npcBoostCooldowns[nearestTarget.id])} dtk)`
                      : nearestTarget.actionHint}{' '}
                    · {nearestTarget.label}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Desktop Bottom-Right Context Prompt & Controls Hint */}
        {!isTouchOrCompact && (
          <div className="flex flex-col items-end gap-2 self-end">
            {nearestTarget && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onTriggerInteract}
                className="pointer-events-auto px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-xl cursor-pointer"
              >
                [E]{' '}
                {nearestTarget.type === 'coworker' &&
                (npcBoostCooldowns[nearestTarget.id] ?? 0) > 0
                  ? `Jeda Semangat (${Math.ceil(npcBoostCooldowns[nearestTarget.id])} dtk)`
                  : nearestTarget.actionHint}{' '}
                ({nearestTarget.label})
              </button>
            )}
            <div className="bg-slate-950/88 border border-slate-800 rounded-lg px-3 py-1.5 text-[11px] text-slate-400 whitespace-nowrap">
              {activeScene === 'HOME'
                ? homeTier >= 3
                  ? 'Meja Kerja Studio · Ruang Keluarga · Plunge Pool · Master Bedroom (Mezzanine) · Pintu Keluar'
                  : homeTier === 2
                    ? 'Meja Kerja Home Office · Ruang TV & Santai · Kamar Mandi · Dapur · Kasur · Pintu Keluar'
                    : 'Klik Kamar Mandi (Mandi) · Dapur/Kulkas (Masak) · Kasur (Tidur) · Pintu (Keluar Teras)'
                : activeScene === 'NEIGHBORHOOD'
                  ? 'Klik Pintu Rumah (Masuk) · Warung (Belanja) · Halte (Ke Kantor) · Gerbang (Ruang Publik)'
                  : activeScene === 'PUBLIC_SPACE'
                    ? 'Klik Alat Olahraga / Bangku (Relaksasi) · Warga (Ngobrol) · Warteg & Swalayan · Gerbang (Pulang)'
                    : 'Klik Meja PM · Klik Papan Tulis (Proyek) · Klik Pintu Keluar · Seret Kamera'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
