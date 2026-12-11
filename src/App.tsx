import { useCallback, useEffect, useRef, useState } from 'react';
import { CareerModal } from './components/CareerModal';
import { CitizenDialogModal } from './components/CitizenDialogModal';
import { CommuteModal } from './components/CommuteModal';
import { DaySummaryModal } from './components/DaySummaryModal';
import { JoggingMiniGameOverlay } from './components/JoggingMiniGameOverlay';
import { KitchenModal } from './components/KitchenModal';
import { LandscapePromptOverlay } from './components/LandscapePromptOverlay';
import { OfficeHUD } from './components/OfficeHUD';
import { OutdoorShopModal } from './components/OutdoorShopModal';
import { OvertimeDecisionModal } from './components/OvertimeDecisionModal';
import { PanduanModal } from './components/PanduanModal';
import { PmDecisionModal } from './components/PmDecisionModal';
import { ProjectCompleteModal } from './components/ProjectCompleteModal';
import { ProjectSelectModal } from './components/ProjectSelectModal';
import { PuzzleMiniGameModal } from './components/PuzzleMiniGameModal';
import { OfflineBanner } from './components/PWAInstallButton';
import { ReputationDetailModal } from './components/ReputationDetailModal';
import { ReturnCommuteModal } from './components/ReturnCommuteModal';
import { TitleScreen } from './components/TitleScreen';
import { ShopTab, UpgradeShopModal } from './components/UpgradeShopModal';
import { WeekendDecisionModal } from './components/WeekendDecisionModal';
import {
  AMBIENT_ROSTER,
  ANGKOT_COMMUTE_DELAY_MIN,
  ANGKOT_COMMUTE_MIN,
  ANGKOT_DELAY_CHANCE,
  ANGKOT_FARE_RP,
  BASE_ROSTER_COUNT,
  BENCH_RELAX_DURATION_MIN,
  BENCH_STRESS_RELIEF,
  calculateEffectiveEnergyCost,
  calculateTaskPayout,
  CAREER_MILESTONES,
  CITIZEN_STRESS_RELIEF,
  COFFEE_ENERGY_RESTORE,
  COFFEE_PRICE_RP,
  COOK_DURATION_MIN,
  COOK_ENERGY_RESTORE,
  COWORKERS,
  DECOR_REWARD_BONUS_RP,
  formatGameClock,
  formatRupiah,
  generateMidSprintPmTasks,
  generateProjectPmTasks,
  getCalendarInfo,
  getCareerRankByMilestones,
  getHiredStaffBonuses,
  getHomeTierDef,
  getOfficeTierDef,
  getPipelineStageLabel,
  getProjectWorkloadByScale,
  getStageHiredQualityBonus,
  GROCERY_PACK_PORTIONS,
  GROCERY_PACK_PRICE_RP,
  HOME_BEDTIME_MIN_MINUTES,
  HOME_WAKE_MINUTES,
  HUNGER_COOK_RESTORE,
  INITIAL_GROCERY_STOCK,
  INITIAL_OFFICE_BALANCE_RP,
  INITIAL_PERSONAL_WALLET_RP,
  INITIAL_STRESS,
  JOGGING_BASE_STRESS_RELIEF,
  JOGGING_DURATION_MIN,
  JOGGING_GOOD_BUFF_PCT,
  JOGGING_GOOD_STRESS_RELIEF,
  JOGGING_HUNGER_COST,
  JOGGING_PERFECT_BUFF_PCT,
  JOGGING_PERFECT_STRESS_RELIEF,
  LATE_ARRIVAL_REP_PENALTY,
  LOW_HUNGER_THRESHOLD,
  LOW_QUALITY_REP_PENALTY,
  MISSED_DEADLINE_REP_PENALTY,
  NPC_BASE_WORKLOAD_PER_SEC,
  NPC_MOTIVATE_COOLDOWN_SEC,
  NPC_MOTIVATE_ENERGY_COST,
  NPC_MOTIVATE_PROGRESS_POINTS,
  OFFICE_PAYOUT_SHARE,
  OJEK_COMMUTE_MIN,
  OJEK_FARE_RP,
  OVERTIME_START_STRESS_GAIN,
  OVERTIME_TASK_STRESS_GAIN,
  PARK_CITIZENS,
  PIPELINE_RELAY_NPCS,
  PIPELINE_STAGE_NPCS,
  PM_DECISION_EVENTS,
  POOL_DURATION_MIN,
  POOL_SPORT_BUFF_PCT,
  POOL_STRESS_RELIEF,
  PRESTIGE_INCOME_BONUS_PER_LEVEL,
  PROJECT_CONTRACTS,
  RETURN_ANGKOT_ENERGY_COST,
  RETURN_ANGKOT_FARE_RP,
  RETURN_ANGKOT_MIN,
  RETURN_ANGKOT_TRAFFIC_CHANCE,
  RETURN_ANGKOT_TRAFFIC_MIN,
  RETURN_OJEK_FARE_RP,
  RETURN_OJEK_MIN,
  RETURN_WALK_ENERGY_COST,
  RETURN_WALK_MIN,
  SHOWER_DURATION_MIN,
  SKILL_CATALOG,
  SLEEP_STRESS_RELIEF,
  SWALAYAN_CATALOG,
  TASK_STRESS_GAIN,
  TEAM_BRIEFING_ENERGY_COST,
  TEAM_BRIEFING_SPEED_BONUS,
  TV_RELAX_DURATION_MIN,
  TV_STRESS_RELIEF,
  UPGRADE_CATALOG,
  WALK_COMMUTE_MIN,
  WARTEG_CATALOG,
  WARUNG_CATALOG,
  WEEKEND_PIC_ALLOWANCE_RP,
  WORKSTATION_SLOTS,
} from './data/officeData';
import { HomeSceneManager } from './three/HomeSceneManager';
import { NeighborhoodSceneManager } from './three/NeighborhoodSceneManager';
import { OfficeSceneManager, SceneHoverInfo } from './three/OfficeSceneManager';
import { PublicSpaceSceneManager } from './three/PublicSpaceSceneManager';
import {
  ActiveProjectState,
  ActiveScene,
  CareerRankId,
  CommuteOptionId,
  CoworkerId,
  DailyTask,
  DaySummaryData,
  GameScreen,
  HiredStaffMember,
  HomeTier,
  InteractionTarget,
  MilestoneId,
  OfficeTier,
  OutdoorShopItem,
  ParkCitizenProfile,
  PipelineStage,
  PmDecisionEvent,
  PmDecisionEventId,
  PmDecisionOption,
  ProfessionId,
  ProjectCompletionData,
  ProjectContract,
  ReputationLogEntry,
  RewardToast,
  SkillId,
  StaffCandidate,
  UpgradeId,
  WeeklyRevenueItem,
  WeeklySummaryReport,
} from './types/game';
import { audioSynth } from './utils/audioSynth';

const START_MINUTES = 9 * 60; // 09:00
const END_MINUTES = 17 * 60; // 17:00
const OVERTIME_END_MINUTES = 21 * 60; // 21:00
const HOME_MAX_MINUTES = 23 * 60 + 55; // 23:55
const SAVE_STORAGE_KEY = 'kantor_agent_android_save_v1';

interface SavedCareerState {
  activeScene?: ActiveScene;
  minutesFromMidnight?: number;
  isOvertime?: boolean;
  dayNumber: number;
  officeBalance: number;
  personalWallet: number;
  balance?: number; // legacy field migration
  energy: number;
  hunger?: number;
  hygiene?: number;
  stress?: number;
  hasFreshBuff?: boolean;
  hasSportBuff?: boolean;
  sportBuffPct?: number;
  hasTeamBriefingBuff?: boolean;
  groceryStock?: number;
  reputation: number;
  reputationLogs?: ReputationLogEntry[];
  ownedUpgrades: UpgradeId[];
  officeTier?: OfficeTier;
  homeTier?: HomeTier;
  hiredStaff?: HiredStaffMember[];
  activeProject?: ActiveProjectState | null;
  tasks?: DailyTask[];
  weeklyProjectsCompleted?: number;
  weeklyOfficeEarnings?: number;
  weeklyPersonalEarnings?: number;
  weeklyRevenueItems?: WeeklyRevenueItem[];
  skillPoints?: number;
  unlockedSkills?: SkillId[];
  milestones?: MilestoneId[];
  prestigeCount?: number;
  careerRank?: CareerRankId;
  totalProjectsCompleted?: number;
  isMuted: boolean;
}

function normalizeLoadedStage(stage: PipelineStage): PipelineStage {
  switch (stage) {
    case 'PM_TO_DESIGNER':
      return 'DESIGNER_WORK';
    case 'DESIGNER_TO_PM':
      return 'PM_MID_SPRINT';
    case 'PM_TO_DEV':
      return 'DEV_WORK';
    case 'DESIGNER_TO_DEV':
      return 'DEV_WORK';
    case 'DEV_TO_QA':
      return 'QA_WORK';
    case 'QA_TO_PM':
      return 'QA_WORK';
    default:
      return stage;
  }
}

function loadSavedCareer(): SavedCareerState | null {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCareerState>;
    const rawProject = parsed.activeProject;
    const validProject: ActiveProjectState | null =
      rawProject &&
      typeof rawProject.contractId === 'string' &&
      typeof rawProject.title === 'string' &&
      rawProject.stage !== 'COMPLETED'
        ? (() => {
            const safeStage = normalizeLoadedStage(rawProject.stage);
            const safeProgress =
              rawProject.stage === 'QA_TO_PM'
                ? 92
                : Math.max(0, Math.min(99, rawProject.stageProgress ?? 0));
            const workloadPerStage =
              typeof rawProject.workloadPerStage === 'number' &&
              rawProject.workloadPerStage > 0
                ? rawProject.workloadPerStage
                : getProjectWorkloadByScale(rawProject.scale ?? 'Menengah');
            const stageWorkloadDone =
              typeof rawProject.stageWorkloadDone === 'number'
                ? Math.max(
                    0,
                    Math.min(workloadPerStage, rawProject.stageWorkloadDone)
                  )
                : (safeProgress / 100) * workloadPerStage;
            return {
              ...rawProject,
              workloadPerStage,
              stageWorkloadDone,
              stage: safeStage,
              stageProgress: safeProgress,
              qualityScore:
                typeof rawProject.qualityScore === 'number'
                  ? Math.max(0, Math.min(100, Math.round(rawProject.qualityScore)))
                  : 80,
              triggeredDecisions: Array.isArray(rawProject.triggeredDecisions)
                ? rawProject.triggeredDecisions.filter(
                    (id): id is PmDecisionEventId =>
                      id === 'client_revisi_mendadak' || id === 'bug_kritis_jumat'
                  )
                : [],
            };
          })()
        : null;

    const validTier: OfficeTier =
      parsed.officeTier === 2 || parsed.officeTier === 3 ? parsed.officeTier : 1;
    const validHomeTier: HomeTier =
      parsed.homeTier === 2 || parsed.homeTier === 3 ? parsed.homeTier : 1;

    const validHiredStaff: HiredStaffMember[] = Array.isArray(parsed.hiredStaff)
      ? parsed.hiredStaff.filter(
          (item): item is HiredStaffMember =>
            typeof item?.id === 'string' &&
            typeof item?.candidateId === 'string' &&
            typeof item?.name === 'string' &&
            typeof item?.deskId === 'string' &&
            WORKSTATION_SLOTS.some(
              (slot) => slot.id === item.deskId && slot.minTier <= validTier
            )
        )
      : [];

    const migratedOfficeBalance =
      typeof parsed.officeBalance === 'number' && parsed.officeBalance >= 0
        ? Math.floor(parsed.officeBalance)
        : typeof parsed.balance === 'number' && parsed.balance > 0
          ? Math.floor(parsed.balance)
          : INITIAL_OFFICE_BALANCE_RP;

    const migratedPersonalWallet =
      typeof parsed.personalWallet === 'number' && parsed.personalWallet >= 0
        ? Math.floor(parsed.personalWallet)
        : INITIAL_PERSONAL_WALLET_RP;

    const validScene: ActiveScene =
      parsed.activeScene === 'OFFICE' ||
      parsed.activeScene === 'NEIGHBORHOOD' ||
      parsed.activeScene === 'PUBLIC_SPACE'
        ? parsed.activeScene
        : 'HOME';

    return {
      activeScene: validScene,
      minutesFromMidnight:
        typeof parsed.minutesFromMidnight === 'number' &&
        parsed.minutesFromMidnight >= 0 &&
        parsed.minutesFromMidnight <= HOME_MAX_MINUTES
          ? Math.floor(parsed.minutesFromMidnight)
          : validScene === 'OFFICE'
            ? START_MINUTES
            : HOME_WAKE_MINUTES,
      dayNumber:
        typeof parsed.dayNumber === 'number' && parsed.dayNumber >= 1
          ? Math.floor(parsed.dayNumber)
          : 1,
      officeBalance: migratedOfficeBalance,
      personalWallet: migratedPersonalWallet,
      energy:
        typeof parsed.energy === 'number'
          ? Math.max(0, Math.min(100, Math.floor(parsed.energy)))
          : 100,
      hunger:
        typeof parsed.hunger === 'number'
          ? Math.max(0, Math.min(100, Math.floor(parsed.hunger)))
          : 80,
      hygiene:
        typeof parsed.hygiene === 'number'
          ? Math.max(0, Math.min(100, Math.floor(parsed.hygiene)))
          : 60,
      stress:
        typeof parsed.stress === 'number'
          ? Math.max(0, Math.min(100, Math.floor(parsed.stress)))
          : INITIAL_STRESS,
      hasFreshBuff: Boolean(parsed.hasFreshBuff),
      sportBuffPct:
        typeof parsed.sportBuffPct === 'number' && parsed.sportBuffPct > 0
          ? Math.min(25, Math.floor(parsed.sportBuffPct))
          : parsed.hasSportBuff
            ? JOGGING_GOOD_BUFF_PCT
            : 0,
      hasTeamBriefingBuff: Boolean(parsed.hasTeamBriefingBuff),
      groceryStock:
        typeof parsed.groceryStock === 'number' && parsed.groceryStock >= 0
          ? Math.floor(parsed.groceryStock)
          : INITIAL_GROCERY_STOCK,
      reputation:
        typeof parsed.reputation === 'number'
          ? Math.max(0, Math.min(100, Math.floor(parsed.reputation)))
          : 100,
      reputationLogs: Array.isArray(parsed.reputationLogs)
        ? parsed.reputationLogs.filter(
            (item): item is ReputationLogEntry =>
              typeof item?.dayNumber === 'number' &&
              typeof item?.delta === 'number' &&
              typeof item?.reason === 'string'
          )
        : [],
      ownedUpgrades: Array.isArray(parsed.ownedUpgrades)
        ? parsed.ownedUpgrades.filter((id): id is UpgradeId =>
            UPGRADE_CATALOG.some((item) => item.id === id)
          )
        : [],
      officeTier: validTier,
      homeTier: validHomeTier,
      hiredStaff: validHiredStaff,
      activeProject: validProject,
      tasks: (() => {
        const loadedTasks =
          validProject && Array.isArray(parsed.tasks) ? parsed.tasks : [];
        if (
          validProject?.stage === 'PM_MID_SPRINT' &&
          !loadedTasks.some((t) => t.status === 'pending')
        ) {
          return generateMidSprintPmTasks(validProject.contractId);
        }
        return loadedTasks;
      })(),
      weeklyProjectsCompleted:
        typeof parsed.weeklyProjectsCompleted === 'number' &&
        parsed.weeklyProjectsCompleted >= 0
          ? Math.floor(parsed.weeklyProjectsCompleted)
          : 0,
      weeklyOfficeEarnings:
        typeof parsed.weeklyOfficeEarnings === 'number' &&
        parsed.weeklyOfficeEarnings >= 0
          ? Math.floor(parsed.weeklyOfficeEarnings)
          : 0,
      weeklyPersonalEarnings:
        typeof parsed.weeklyPersonalEarnings === 'number' &&
        parsed.weeklyPersonalEarnings >= 0
          ? Math.floor(parsed.weeklyPersonalEarnings)
          : 0,
      weeklyRevenueItems: Array.isArray(parsed.weeklyRevenueItems)
        ? parsed.weeklyRevenueItems.filter(
            (item): item is WeeklyRevenueItem =>
              Boolean(item) &&
              typeof item.contractTitle === 'string' &&
              typeof item.totalOfficeIncome === 'number'
          )
        : [],
      isOvertime: Boolean(parsed.isOvertime),
      skillPoints:
        typeof parsed.skillPoints === 'number' && parsed.skillPoints >= 0
          ? Math.floor(parsed.skillPoints)
          : 0,
      unlockedSkills: Array.isArray(parsed.unlockedSkills)
        ? parsed.unlockedSkills.filter((id): id is SkillId =>
            SKILL_CATALOG.some((s) => s.id === id)
          )
        : [],
      milestones: Array.isArray(parsed.milestones)
        ? parsed.milestones.filter((id): id is MilestoneId =>
            CAREER_MILESTONES.some((m) => m.id === id)
          )
        : [],
      prestigeCount:
        typeof parsed.prestigeCount === 'number' && parsed.prestigeCount >= 0
          ? Math.floor(parsed.prestigeCount)
          : 0,
      careerRank:
        parsed.careerRank === 'junior_pm' ||
        parsed.careerRank === 'senior_pm' ||
        parsed.careerRank === 'project_lead' ||
        parsed.careerRank === 'head_of_project'
          ? parsed.careerRank
          : 'junior_pm',
      totalProjectsCompleted:
        typeof parsed.totalProjectsCompleted === 'number' &&
        parsed.totalProjectsCompleted >= 0
          ? Math.floor(parsed.totalProjectsCompleted)
          : 0,
      isMuted: Boolean(parsed.isMuted),
    };
  } catch {
    return null;
  }
}

function getWorkingNpcsForStage(
  stage: PipelineStage | undefined,
  hiredStaff: HiredStaffMember[]
): string[] {
  switch (stage) {
    case 'DESIGNER_WORK':
      return [
        ...PIPELINE_STAGE_NPCS.DESIGNER_WORK,
        ...hiredStaff.filter((m) => m.role === 'uiux').map((m) => m.id),
      ];
    case 'DEV_WORK':
      return [
        ...PIPELINE_STAGE_NPCS.DEV_WORK,
        ...hiredStaff.filter((m) => m.role === 'programmer').map((m) => m.id),
      ];
    case 'QA_WORK':
      return [
        ...PIPELINE_STAGE_NPCS.QA_WORK,
        ...hiredStaff.filter((m) => m.role === 'qa').map((m) => m.id),
      ];
    default:
      return [];
  }
}

function getWeekendOnCallNpcsForStage(
  stage: PipelineStage | undefined,
  hiredStaff: HiredStaffMember[]
): string[] {
  switch (stage) {
    case 'PM_TO_DESIGNER':
    case 'DESIGNER_WORK':
    case 'DESIGNER_TO_PM':
      return getWorkingNpcsForStage('DESIGNER_WORK', hiredStaff);
    case 'DESIGNER_TO_DEV':
      return [
        ...getWorkingNpcsForStage('DESIGNER_WORK', hiredStaff),
        ...getWorkingNpcsForStage('DEV_WORK', hiredStaff),
      ];
    case 'PM_TO_DEV':
    case 'DEV_WORK':
      return getWorkingNpcsForStage('DEV_WORK', hiredStaff);
    case 'DEV_TO_QA':
      return [
        ...getWorkingNpcsForStage('DEV_WORK', hiredStaff),
        ...getWorkingNpcsForStage('QA_WORK', hiredStaff),
      ];
    case 'QA_WORK':
    case 'QA_TO_PM':
      return getWorkingNpcsForStage('QA_WORK', hiredStaff);
    default:
      return [];
  }
}

function getWeekendPicStageName(stage: PipelineStage | undefined): 'UI/UX' | 'Dev' | 'QA' | null {
  if (stage === 'DESIGNER_WORK') return 'UI/UX';
  if (stage === 'DEV_WORK') return 'Dev';
  if (stage === 'QA_WORK') return 'QA';
  return null;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneManagerRef = useRef<OfficeSceneManager | null>(null);
  const homeManagerRef = useRef<HomeSceneManager | null>(null);
  const neighborhoodManagerRef = useRef<NeighborhoodSceneManager | null>(null);
  const publicSpaceManagerRef = useRef<PublicSpaceSceneManager | null>(null);

  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [shopReturnScreen, setShopReturnScreen] = useState<
    'PLAYING' | 'DAY_SUMMARY'
  >('PLAYING');
  const [selectedProfession, setSelectedProfession] =
    useState<ProfessionId>('pm');

  const [initialSave] = useState<SavedCareerState | null>(() => loadSavedCareer());

  const [activeScene, setActiveScene] = useState<ActiveScene>(
    () => initialSave?.activeScene ?? 'HOME'
  );
  const [dayNumber, setDayNumber] = useState(() => initialSave?.dayNumber ?? 1);
  const [minutesFromMidnight, setMinutesFromMidnight] = useState(
    () => initialSave?.minutesFromMidnight ?? HOME_WAKE_MINUTES
  );
  const [isOvertime, setIsOvertime] = useState(
    () => initialSave?.isOvertime ?? false
  );
  const [isWeekendOvertime, setIsWeekendOvertime] = useState(
    () =>
      getCalendarInfo(initialSave?.dayNumber ?? 1).isWeekend &&
      (initialSave?.activeScene ?? 'HOME') === 'OFFICE'
  );
  const [isClockPaused, setIsClockPaused] = useState(false);
  const [isCommuting, setIsCommuting] = useState(false);
  const [isExitingToDoor, setIsExitingToDoor] = useState(false);
  const [isSleepingFade, setIsSleepingFade] = useState(false);
  const [returnCommuteCanCancel, setReturnCommuteCanCancel] = useState(false);
  const [hoveredWorldTarget, setHoveredWorldTarget] =
    useState<SceneHoverInfo | null>(null);

  const [officeBalance, setOfficeBalance] = useState(
    () => initialSave?.officeBalance ?? INITIAL_OFFICE_BALANCE_RP
  );
  const [personalWallet, setPersonalWallet] = useState(
    () => initialSave?.personalWallet ?? INITIAL_PERSONAL_WALLET_RP
  );
  const [energy, setEnergy] = useState(() => initialSave?.energy ?? 100);
  const [hunger, setHunger] = useState(() => initialSave?.hunger ?? 80);
  const [hygiene, setHygiene] = useState(() => initialSave?.hygiene ?? 60);
  const [stress, setStress] = useState(
    () => initialSave?.stress ?? INITIAL_STRESS
  );
  const [hasFreshBuff, setHasFreshBuff] = useState(
    () => initialSave?.hasFreshBuff ?? false
  );
  const [sportBuffPct, setSportBuffPct] = useState(
    () => initialSave?.sportBuffPct ?? 0
  );
  const [hasTeamBriefingBuff, setHasTeamBriefingBuff] = useState(
    () => initialSave?.hasTeamBriefingBuff ?? false
  );
  const [groceryStock, setGroceryStock] = useState(
    () => initialSave?.groceryStock ?? INITIAL_GROCERY_STOCK
  );
  const [activeCitizenDialog, setActiveCitizenDialog] = useState<{
    citizen: ParkCitizenProfile;
    greetingText: string;
    alreadyChattedToday: boolean;
  } | null>(null);
  const [chattedCitizenIdsToday, setChattedCitizenIdsToday] = useState<
    string[]
  >([]);
  const [reputation, setReputation] = useState(
    () => initialSave?.reputation ?? 100
  );
  const [reputationLogs, setReputationLogs] = useState<ReputationLogEntry[]>(
    () => initialSave?.reputationLogs ?? []
  );
  const [ownedUpgrades, setOwnedUpgrades] = useState<UpgradeId[]>(
    () => initialSave?.ownedUpgrades ?? []
  );
  const [officeTier, setOfficeTier] = useState<OfficeTier>(
    () => initialSave?.officeTier ?? 1
  );
  const [homeTier, setHomeTier] = useState<HomeTier>(
    () => initialSave?.homeTier ?? 1
  );
  const [shopInitialTab, setShopInitialTab] = useState<ShopTab>('desk');
  const [hiredStaff, setHiredStaff] = useState<HiredStaffMember[]>(
    () => initialSave?.hiredStaff ?? []
  );
  const [freeCoffeeUsedToday, setFreeCoffeeUsedToday] = useState(false);

  const [activeProject, setActiveProject] = useState<ActiveProjectState | null>(
    () => initialSave?.activeProject ?? null
  );
  const [tasks, setTasks] = useState<DailyTask[]>(
    () => initialSave?.tasks ?? []
  );
  const [contractsCompletedToday, setContractsCompletedToday] = useState(0);
  const [officeEarningsToday, setOfficeEarningsToday] = useState(0);
  const [personalEarningsToday, setPersonalEarningsToday] = useState(0);
  const [weeklyProjectsCompleted, setWeeklyProjectsCompleted] = useState(
    () => initialSave?.weeklyProjectsCompleted ?? 0
  );
  const [weeklyOfficeEarnings, setWeeklyOfficeEarnings] = useState(
    () => initialSave?.weeklyOfficeEarnings ?? 0
  );
  const [weeklyPersonalEarnings, setWeeklyPersonalEarnings] = useState(
    () => initialSave?.weeklyPersonalEarnings ?? 0
  );
  const [weeklyRevenueItems, setWeeklyRevenueItems] = useState<
    WeeklyRevenueItem[]
  >(() => initialSave?.weeklyRevenueItems ?? []);
  const [npcBoostCooldowns, setNpcBoostCooldowns] = useState<
    Record<string, number>
  >({});
  const [projectCompletion, setProjectCompletion] =
    useState<ProjectCompletionData | null>(null);

  const [activePuzzleTask, setActivePuzzleTask] = useState<DailyTask | null>(
    null
  );
  const [isTasksDrawerOpen, setIsTasksDrawerOpen] = useState(false);
  const [isReputationModalOpen, setIsReputationModalOpen] = useState(false);
  const [isPanduanOpen, setIsPanduanOpen] = useState(false);
  const [isCareerModalOpen, setIsCareerModalOpen] = useState(false);
  const [activeDecisionEvent, setActiveDecisionEvent] =
    useState<PmDecisionEvent | null>(null);
  const [skillPoints, setSkillPoints] = useState(
    () => initialSave?.skillPoints ?? 0
  );
  const [unlockedSkills, setUnlockedSkills] = useState<SkillId[]>(
    () => initialSave?.unlockedSkills ?? []
  );
  const [milestones, setMilestones] = useState<MilestoneId[]>(
    () => initialSave?.milestones ?? []
  );
  const [prestigeCount, setPrestigeCount] = useState(
    () => initialSave?.prestigeCount ?? 0
  );
  const [totalProjectsCompleted, setTotalProjectsCompleted] = useState(
    () => initialSave?.totalProjectsCompleted ?? 0
  );
  const [achievedPerfectQuality, setAchievedPerfectQuality] = useState(
    () => initialSave?.milestones?.includes('perfect_quality') ?? false
  );
  const [isDebugUnlocked, setIsDebugUnlocked] = useState(false);
  const [nearestTarget, setNearestTarget] =
    useState<InteractionTarget | null>(null);
  const [isMuted, setIsMuted] = useState(() => initialSave?.isMuted ?? false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [rewardToasts, setRewardToasts] = useState<RewardToast[]>([]);
  const [daySummary, setDaySummary] = useState<DaySummaryData | null>(null);

  const bannerTimerRef = useRef<number>(0);
  const secretTapTimestampsRef = useRef<number[]>([]);
  const popupTickRef = useRef(0);
  const fatigueCooldownRef = useRef(0);
  const shouldAnimateNewHireRef = useRef(false);
  const relayTransitionLockRef = useRef<string | null>(null);
  const weekendAllowancePaidKeyRef = useRef<string | null>(null);
  const npcBoostCooldownsRef = useRef<Record<string, number>>({});
  const homeSpawnPointRef = useRef<'bed' | 'door'>('bed');
  const neighborhoodSpawnPointRef = useRef<'porch' | 'bus_stop' | 'public'>('porch');
  const officeArrivalCommuteRef = useRef(false);
  const hungerDecayTickRef = useRef(0);
  const hygieneDecayAccumRef = useRef(0);
  const earlySleepConfirmUntilRef = useRef(0);
  const pmoVisitElapsedRef = useRef(0);
  const pmoVisitTargetWaitRef = useRef(7000);
  const minutesFromMidnightRef = useRef(minutesFromMidnight);
  minutesFromMidnightRef.current = minutesFromMidnight;
  const activeProjectRef = useRef(activeProject);
  activeProjectRef.current = activeProject;

  const currentCareerRank = getCareerRankByMilestones(milestones.length);

  useEffect(() => {
    audioSynth.setMuted(isMuted);
  }, [isMuted]);

  const savedPayloadRef = useRef<SavedCareerState | null>(null);
  savedPayloadRef.current = {
    activeScene,
    minutesFromMidnight: minutesFromMidnightRef.current,
    isOvertime,
    dayNumber,
    officeBalance,
    personalWallet,
    energy,
    hunger,
    hygiene,
    stress,
    hasFreshBuff,
    sportBuffPct,
    hasTeamBriefingBuff,
    groceryStock,
    reputation,
    reputationLogs,
    ownedUpgrades,
    officeTier,
    homeTier,
    hiredStaff,
    activeProject,
    tasks,
    weeklyProjectsCompleted,
    weeklyOfficeEarnings,
    weeklyPersonalEarnings,
    weeklyRevenueItems,
    skillPoints,
    unlockedSkills,
    milestones,
    prestigeCount,
    careerRank: currentCareerRank.id,
    totalProjectsCompleted,
    isMuted,
  };

  useEffect(() => {
    const persistNow = () => {
      if (!savedPayloadRef.current) return;
      try {
        window.localStorage.setItem(
          SAVE_STORAGE_KEY,
          JSON.stringify(savedPayloadRef.current)
        );
      } catch {
        // Ignore storage quota errors in restricted WebViews
      }
    };
    persistNow();
  }, [
    activeScene,
    dayNumber,
    isOvertime,
    officeBalance,
    personalWallet,
    energy,
    hunger,
    hygiene,
    stress,
    hasFreshBuff,
    sportBuffPct,
    hasTeamBriefingBuff,
    groceryStock,
    reputation,
    reputationLogs,
    ownedUpgrades,
    officeTier,
    homeTier,
    hiredStaff,
    activeProject?.contractId,
    activeProject?.stage,
    activeProject?.qualityScore,
    tasks,
    weeklyProjectsCompleted,
    weeklyOfficeEarnings,
    weeklyPersonalEarnings,
    weeklyRevenueItems,
    skillPoints,
    unlockedSkills,
    milestones,
    prestigeCount,
    currentCareerRank.id,
    totalProjectsCompleted,
    isMuted,
  ]);

  // Periodically flush clock & progress to localStorage (every 5s) and on page hide instead of every 250ms
  useEffect(() => {
    const flushSave = () => {
      if (!savedPayloadRef.current) return;
      try {
        window.localStorage.setItem(
          SAVE_STORAGE_KEY,
          JSON.stringify(savedPayloadRef.current)
        );
      } catch {
        // Ignore
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushSave();
      }
    };
    const timer = window.setInterval(flushSave, 5000);
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', flushSave);
      window.removeEventListener('beforeunload', flushSave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Derived upgrade buffs, Skills & Daily Life energy multipliers
  const hasUltrawide = ownedUpgrades.includes('ultrawide_monitor');
  const hasErgoChair = ownedUpgrades.includes('ergonomic_chair');
  const hasPersonalEspresso = ownedUpgrades.includes('personal_espresso');
  const hasDeskDecor = ownedUpgrades.includes('desk_decor');
  const hasFreeCoffeeToday = hasPersonalEspresso && !freeCoffeeUsedToday;

  const hasKopiHemat = unlockedSkills.includes('kopi_hemat');
  const hasTypingCepat = unlockedSkills.includes('typing_cepat');
  const hasNetworking = unlockedSkills.includes('networking');
  const hasTahanBanting = unlockedSkills.includes('tahan_banting');

  const prestigeIncomeBonusRatio = prestigeCount * PRESTIGE_INCOME_BONUS_PER_LEVEL;
  const totalTaskFeeBonusRatio =
    currentCareerRank.feeBonusRatio + prestigeIncomeBonusRatio;
  const contractPayoutMultiplier =
    (1 + prestigeIncomeBonusRatio) * (hasNetworking ? 1.05 : 1);
  const speedLimitMultiplier = hasTypingCepat ? 1.2 : 1;
  const effectiveCoffeePrice = hasKopiHemat
    ? Math.round(COFFEE_PRICE_RP * 0.5)
    : COFFEE_PRICE_RP;
  const effectiveCoffeeEnergyRestore = hasKopiHemat
    ? 40
    : COFFEE_ENERGY_RESTORE;
  const tahanBantingMult = hasTahanBanting ? 0.85 : 1;

  const baseTaskEnergyCost = isOvertime ? 25 : hasErgoChair ? 10 : 15;
  const taskEnergyCost = Math.max(
    1,
    Math.round(
      calculateEffectiveEnergyCost(
        baseTaskEnergyCost,
        hunger,
        hasFreshBuff,
        stress,
        sportBuffPct
      ) * tahanBantingMult
    )
  );
  const motivateEnergyCost = Math.max(
    1,
    Math.round(
      calculateEffectiveEnergyCost(
        NPC_MOTIVATE_ENERGY_COST,
        hunger,
        hasFreshBuff,
        stress,
        sportBuffPct
      ) * tahanBantingMult
    )
  );
  const isWeekendDay = getCalendarInfo(dayNumber).isWeekend;
  const isWeekendMode = isWeekendDay || isWeekendOvertime;

  const showBanner = useCallback((msg: string) => {
    window.clearTimeout(bannerTimerRef.current);
    setStatusBanner(msg);
    bannerTimerRef.current = window.setTimeout(() => {
      setStatusBanner(null);
    }, 3600);
  }, []);

  const handleSecretDebugTap = useCallback(() => {
    const now = Date.now();
    const recent = secretTapTimestampsRef.current.filter(
      (ts) => now - ts <= 3000
    );
    recent.push(now);
    secretTapTimestampsRef.current = recent;

    if (recent.length >= 5) {
      secretTapTimestampsRef.current = [];
      setIsDebugUnlocked((prev) => {
        const next = !prev;
        audioSynth.playUiSelect();
        showBanner(
          next
            ? 'Mode Debug Pengujian diaktifkan.'
            : 'Mode Debug Pengujian disembunyikan.'
        );
        return next;
      });
    }
  }, [showBanner]);

  const pushToast = useCallback(
    (
      title: string,
      subtitle: string,
      variant: 'money' | 'coffee' | 'warning'
    ) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setRewardToasts((prev) => [...prev, { id, title, subtitle, variant }]);
      window.setTimeout(() => {
        setRewardToasts((prev) => prev.filter((item) => item.id !== id));
      }, 2400);
    },
    []
  );

  // Gradual Segar (hygiene) decay: -3%/hr normal activity, -5%/hr overtime or outdoor jogging / PUBLIC_SPACE
  const applyHygieneDecay = useCallback(
    (elapsedInGameMinutes: number, isIntense: boolean) => {
      if (elapsedInGameMinutes <= 0) return;
      const ratePerMinute = isIntense ? 5 / 60 : 3 / 60;
      hygieneDecayAccumRef.current += elapsedInGameMinutes * ratePerMinute;
      const wholeLoss = Math.floor(hygieneDecayAccumRef.current);
      if (wholeLoss >= 1) {
        hygieneDecayAccumRef.current -= wholeLoss;
        setHygiene((prev) => Math.max(0, prev - wholeLoss));
      }
    },
    []
  );

  // Complete & Release Project when QA delivers final build back to PM desk (100% strictly to Kas Kantor)
  const completeAndReleaseProject = useCallback(
    (proj: ActiveProjectState) => {
      const rawQualityScore =
        proj.pmScore + proj.designScore + proj.codeScore + proj.qaScore;
      const tierDef = getOfficeTierDef(officeTier);
      const hqQualityBonusPoints =
        tierDef.qualityBonusRatio > 0
          ? Math.round(rawQualityScore * tierDef.qualityBonusRatio)
          : 0;
      const totalQualityScore = rawQualityScore + hqQualityBonusPoints;
      const qualityPct = Math.max(
        0,
        Math.min(
          100,
          Math.round((proj.qualityScore ?? 80) + tierDef.qualityBonusRatio * 100)
        )
      );

      const grade: ProjectCompletionData['grade'] =
        totalQualityScore >= 105 && qualityPct >= 85
          ? 'S'
          : totalQualityScore >= 80 && qualityPct >= 70
            ? 'A'
            : totalQualityScore >= 55
              ? 'B'
              : 'C';

      const gradeBonusRatio =
        grade === 'S' ? 0.2 : grade === 'A' ? 0.1 : grade === 'B' ? 0.05 : 0;
      const qualityPctBonusRatio =
        qualityPct >= 95 ? 0.1 : qualityPct >= 85 ? 0.05 : 0;
      const qualityBonus =
        Math.round(proj.payout * (gradeBonusRatio + qualityPctBonusRatio)) +
        (hasDeskDecor ? DECOR_REWARD_BONUS_RP : 0);
      const totalPayout = proj.payout + qualityBonus;
      const officeSharePayout = Math.round(totalPayout * OFFICE_PAYOUT_SHARE);

      const daysTaken = Math.max(1, dayNumber - proj.startDay + 1);
      const onDeadline = daysTaken <= proj.deadlineDays;
      const isLowQuality = qualityPct < 50;
      let baseRepDelta = 0;
      if (!onDeadline) {
        baseRepDelta -= MISSED_DEADLINE_REP_PENALTY;
      }
      if (isLowQuality) {
        baseRepDelta -= LOW_QUALITY_REP_PENALTY;
      }
      if (onDeadline && !isLowQuality) {
        baseRepDelta = qualityPct >= 85 ? 3 : 2;
      }
      const boostedRepDelta =
        hasNetworking && baseRepDelta > 0
          ? Math.round(baseRepDelta * 1.25)
          : baseRepDelta;
      const newReputation = Math.max(
        0,
        Math.min(100, reputation + boostedRepDelta)
      );
      const actualRepDelta = newReputation - reputation;
      const newOfficeBalance = officeBalance + officeSharePayout;

      setOfficeBalance(newOfficeBalance);
      if (actualRepDelta !== 0) {
        setReputation(newReputation);
        setReputationLogs((prev) => [
          ...prev,
          {
            dayNumber,
            tasksCompleted: tasks.filter((t) => t.status === 'completed').length,
            totalTasks: tasks.length,
            delta: actualRepDelta,
            reason: !onDeadline && isLowQuality
              ? `Proyek "${proj.title}" terlambat deadline (${daysTaken}/${proj.deadlineDays} hr) & kualitas ${qualityPct}% < 50%`
              : !onDeadline
                ? `Proyek "${proj.title}" terlambat dari deadline (${daysTaken}/${proj.deadlineDays} hr)`
                : isLowQuality
                  ? `Kualitas produk "${proj.title}" rendah (${qualityPct}% < 50%)`
                  : `Rilis tepat waktu "${proj.title}" (Kualitas ${qualityPct}%)`,
            resultingReputation: newReputation,
          },
        ]);
      }
      if (!onDeadline) {
        pushToast(
          'Proyek Terlambat dari Deadline! Reputasi -8%',
          `${proj.title} (${daysTaken}/${proj.deadlineDays} hari)${
            isLowQuality ? ' · Kualitas < 50% (-5%)' : ''
          }`,
          'warning'
        );
      } else if (isLowQuality) {
        pushToast(
          'Kualitas Produk Rendah! Reputasi -5%',
          `${proj.title} · Kualitas ${qualityPct}% (< 50%)`,
          'warning'
        );
      }
      if (qualityPct >= 95) {
        setAchievedPerfectQuality(true);
      }
      setTotalProjectsCompleted((c) => c + 1);
      setContractsCompletedToday((c) => c + 1);
      setOfficeEarningsToday((e) => e + officeSharePayout);
      setWeeklyProjectsCompleted((c) => c + 1);
      setWeeklyOfficeEarnings((e) => e + officeSharePayout);
      const releaseCal = getCalendarInfo(dayNumber);
      setWeeklyRevenueItems((prev) => [
        ...prev,
        {
          contractTitle: proj.title,
          clientName: proj.clientName,
          dayNumber,
          dayLabel: releaseCal.dayName,
          basePayout: proj.payout,
          qualityBonus,
          totalOfficeIncome: officeSharePayout,
        },
      ]);

      npcBoostCooldownsRef.current = {};
      setNpcBoostCooldowns({});

      sceneManagerRef.current?.setActiveWorkingNpcs([]);
      sceneManagerRef.current?.spawnStatPopup(
        'pm',
        `+${formatRupiah(officeSharePayout)} Kas Kantor`,
        '#34d399'
      );

      setActiveProject(null);
      setTasks([]);
      setActivePuzzleTask(null);
      setActiveDecisionEvent(null);
      setIsTasksDrawerOpen(false);
      setIsReputationModalOpen(false);
      relayTransitionLockRef.current = null;

      audioSynth.playPuzzleSolved();
      audioSynth.playMoneyEarned();

      setProjectCompletion({
        title: proj.title,
        clientName: proj.clientName,
        scale: proj.scale,
        basePayout: proj.payout,
        qualityBonus,
        totalPayout,
        officeSharePayout,
        pmScore: proj.pmScore,
        designScore: proj.designScore,
        codeScore: proj.codeScore,
        qaScore: proj.qaScore,
        hqQualityBonusPoints,
        totalQualityScore,
        qualityPct,
        grade,
        daysTaken,
        deadlineDays: proj.deadlineDays,
        onDeadline,
        reputationDelta: actualRepDelta,
        newReputation,
        newOfficeBalance,
      });
      setScreen('PROJECT_COMPLETE');
    },
    [
      dayNumber,
      hasDeskDecor,
      hasNetworking,
      officeBalance,
      officeTier,
      pushToast,
      reputation,
      tasks,
    ]
  );

  const completeAndReleaseProjectRef = useRef(completeAndReleaseProject);
  useEffect(() => {
    completeAndReleaseProjectRef.current = completeAndReleaseProject;
  }, [completeAndReleaseProject]);

  // Build End-of-Day Summary Modal data, show Weekly Summary on Friday 17:00 (no fixed salary drain)
  const finalizeDaySummary = useCallback(
    ({
      leftEarly,
      wasOvertime,
    }: {
      leftEarly: boolean;
      wasOvertime: boolean;
    }) => {
      const cal = getCalendarInfo(dayNumber);
      const completedTasks = tasks.filter((t) => t.status === 'completed');
      const completedCount = completedTasks.length;

      const reputationChange = 0;
      const newReputation = reputation;

      // Friday Weekly Summary (Jumat 17:00 - project-based earnings only, zero fixed salary deduction)
      let weeklyReport: WeeklySummaryReport | null = null;
      if (cal.isFriday) {
        weeklyReport = {
          weekNumber: cal.weekNumber,
          projectsCompletedThisWeek: weeklyProjectsCompleted,
          officeEarnedThisWeek: weeklyOfficeEarnings,
          personalEarnedThisWeek: weeklyPersonalEarnings,
          revenueItems: weeklyRevenueItems,
        };
        pushToast(
          `Ringkasan Minggu ke-${cal.weekNumber}`,
          `${weeklyProjectsCompleted} proyek tuntas · Kas +${formatRupiah(weeklyOfficeEarnings)}`,
          'money'
        );
      }

      const nextDayStartingEnergy = cal.isWeekend
        ? 85
        : wasOvertime
          ? 80
          : 100;

      setReputationLogs((prev) => [
        ...prev,
        {
          dayNumber,
          tasksCompleted: completedCount,
          totalTasks: tasks.length,
          delta: reputationChange,
          reason:
            cal.isWeekend
              ? 'Lembur akhir pekan (reputasi aman)'
              : wasOvertime
                ? 'Lembur hingga 21:00 menjaga progres proyek (reputasi aman)'
                : activeProject
                  ? `Pulang tepat waktu 17:00 · Proyek "${activeProject.title}" lanjut esok hari`
                  : `${contractsCompletedToday} proyek tuntas hari ini (reputasi terjaga)`,
          resultingReputation: newReputation,
        },
      ]);

      audioSynth.playClockOut();
      sceneManagerRef.current?.setActiveWorkingNpcs([]);
      setActivePuzzleTask(null);
      setIsTasksDrawerOpen(false);
      setIsReputationModalOpen(false);
      setDaySummary({
        dayNumber,
        calendarLabel: cal.calendarLabel,
        dayTypeLabel: cal.dayTypeLabel,
        isWeekend: cal.isWeekend,
        tasksCompleted: completedCount,
        totalTasks: tasks.length,
        contractsCompletedToday,
        officeEarningsToday,
        personalEarningsToday,
        onTimeBonus: 0,
        activeProjectTitle: activeProject?.title ?? null,
        activeProjectStageLabel: activeProject
          ? getPipelineStageLabel(activeProject.stage)
          : null,
        leftEarly,
        wasOvertime,
        reputationChange,
        newReputation,
        nextDayStartingEnergy,
        newOfficeBalance: officeBalance,
        newPersonalWallet: personalWallet,
        weeklyReport,
      });
      setScreen('DAY_SUMMARY');
    },
    [
      activeProject,
      contractsCompletedToday,
      dayNumber,
      officeBalance,
      officeEarningsToday,
      personalEarningsToday,
      personalWallet,
      pushToast,
      reputation,
      tasks,
      weeklyOfficeEarnings,
      weeklyPersonalEarnings,
      weeklyProjectsCompleted,
      weeklyRevenueItems,
    ]
  );

  // Triggered when clock reaches 17:00 (normal/weekend) or 21:00 (weekday overtime)
  const handleClockLimitReached = useCallback(() => {
    if (isWeekendMode) {
      finalizeDaySummary({ leftEarly: false, wasOvertime: true });
      return;
    }

    if (!isOvertime) {
      audioSynth.playUiSelect();
      setActivePuzzleTask(null);
      setIsTasksDrawerOpen(false);
      setIsReputationModalOpen(false);
      setScreen('OVERTIME_DECISION');
      return;
    }

    finalizeDaySummary({ leftEarly: false, wasOvertime: true });
  }, [finalizeDaySummary, isOvertime, isWeekendMode]);

  const handleClockLimitReachedRef = useRef(handleClockLimitReached);
  useEffect(() => {
    handleClockLimitReachedRef.current = handleClockLimitReached;
  }, [handleClockLimitReached]);

  // Coffee purchase (Dompet Pribadi) / Mesin Espresso Kantor free cup
  const handleBuyCoffee = useCallback(() => {
    if (energy >= 100) {
      audioSynth.playUiSelect();
      showBanner('Energi PM sudah penuh (100%).');
      return;
    }

    const cost = hasFreeCoffeeToday ? 0 : effectiveCoffeePrice;
    if (cost > personalWallet) {
      audioSynth.playUiSelect();
      pushToast(
        'Dompet Pribadi Tidak Cukup',
        `Butuh ${formatRupiah(effectiveCoffeePrice)} di Dompet Pribadi untuk membeli kopi.`,
        'warning'
      );
      showBanner(
        `Dompet Pribadi belum cukup untuk membeli kopi (${formatRupiah(effectiveCoffeePrice)}).`
      );
      return;
    }

    if (hasFreeCoffeeToday) {
      setFreeCoffeeUsedToday(true);
    } else {
      setPersonalWallet((prev) => prev - cost);
    }

    setEnergy((prev) => Math.min(100, prev + effectiveCoffeeEnergyRestore));
    audioSynth.playClockIn();
    sceneManagerRef.current?.triggerCoffeeEffect();
    pushToast(
      `+${effectiveCoffeeEnergyRestore}% Energi PM`,
      cost === 0
        ? 'Kopi gratis dari Mesin Espresso Kantor'
        : `Dibayar ${formatRupiah(cost)} dari Dompet Pribadi`,
      'coffee'
    );
    showBanner(
      cost === 0
        ? `Menikmati kopi gratis dari Mesin Espresso Kantor (+${effectiveCoffeeEnergyRestore}% Energi).`
        : `Membeli kopi ${formatRupiah(cost)} via Dompet Pribadi (+${effectiveCoffeeEnergyRestore}% Energi PM).`
    );
  }, [
    effectiveCoffeeEnergyRestore,
    effectiveCoffeePrice,
    energy,
    hasFreeCoffeeToday,
    personalWallet,
    pushToast,
    showBanner,
  ]);

  // Open puzzle modal for a given PM task
  const openTaskPuzzle = useCallback(
    (task: DailyTask) => {
      if (task.status !== 'pending') return;

      if (energy < taskEnergyCost) {
        audioSynth.playUiSelect();
        pushToast(
          'Energi Tidak Cukup!',
          `Butuh ${taskEnergyCost}% Energi. Beli kopi terlebih dahulu.`,
          'warning'
        );
        showBanner(
          `Energi PM tersisa ${energy}% (butuh ${taskEnergyCost}%). Klik Beli Kopi!`
        );
        return;
      }

      sceneManagerRef.current?.sitAtPmDesk();
      audioSynth.playUiSelect();
      setIsTasksDrawerOpen(false);
      setActivePuzzleTask(task);
      setScreen('PUZZLE');
    },
    [energy, pushToast, showBanner, taskEnergyCost]
  );

  // Shared relay handoff trigger when Designer, Dev, or QA stage reaches 100%
  const triggerStageRelayTransition = useCallback(
    (
      completedStage: 'DESIGNER_WORK' | 'DEV_WORK' | 'QA_WORK',
      qaSnapshot?: ActiveProjectState,
      midSprintContractId?: string
    ) => {
      if (completedStage === 'DESIGNER_WORK' && midSprintContractId) {
        audioSynth.playUiSelect();
        if (!sceneManagerRef.current) {
          setTasks(generateMidSprintPmTasks(midSprintContractId));
          setActiveProject((curr) =>
            curr && curr.stage === 'DESIGNER_TO_PM'
              ? {
                  ...curr,
                  stage: 'PM_MID_SPRINT',
                  stageProgress: 0,
                  stageWorkloadDone: 0,
                }
              : curr
          );
          pushToast(
            'Check-In Sprint 50%!',
            '2 tugas Review & Scope Sprint 2 siap di Meja Kerja Home Office.',
            'coffee'
          );
          showBanner(
            'Check-In Sprint 50% aktif! Selesaikan 2 tugas PM di Meja Kerja Home Office.'
          );
          return;
        }
        showBanner(
          'Progres 50%! Alya mengantar hasil desain ke Meja PM untuk Check-In Sprint.'
        );
        sceneManagerRef.current.performNpcRelayWalk(
          PIPELINE_RELAY_NPCS.designer,
          'pm_desk',
          () => {
            audioSynth.playClockIn();
            sceneManagerRef.current?.spawnStatPopup(
              'pm',
              '+Check-In 50%',
              '#f59e0b'
            );
            setTasks(generateMidSprintPmTasks(midSprintContractId));
            setActiveProject((curr) =>
              curr && curr.stage === 'DESIGNER_TO_PM'
                ? {
                    ...curr,
                    stage: 'PM_MID_SPRINT',
                    stageProgress: 0,
                    stageWorkloadDone: 0,
                  }
                : curr
            );
            pushToast(
              'Check-In Sprint 50%!',
              '2 tugas Review & Scope Sprint 2 siap di Meja PM.',
              'coffee'
            );
            showBanner(
              'Check-In Sprint 50% aktif! Selesaikan 2 tugas PM di Meja PM sebelum lanjut ke Programmer.'
            );
          }
        );
        return;
      }

      if (completedStage === 'DESIGNER_WORK') {
        audioSynth.playUiSelect();
        if (!sceneManagerRef.current) {
          audioSynth.playClockIn();
          setActiveProject((curr) =>
            curr && curr.stage === 'DESIGNER_TO_DEV'
              ? {
                  ...curr,
                  stage: 'DEV_WORK',
                  stageProgress: 0,
                  stageWorkloadDone: 0,
                }
              : curr
          );
          showBanner(
            'Desain UI/UX 100%! Tim Programmer di kantor mulai mengkodekan fitur.'
          );
          return;
        }
        showBanner(
          'Desain UI/UX 100%! Alya berjalan mengantar rancangan ke Arga (Programmer).'
        );
        sceneManagerRef.current.performNpcRelayWalk(
          PIPELINE_RELAY_NPCS.designer,
          PIPELINE_RELAY_NPCS.dev,
          () => {
            audioSynth.playClockIn();
            for (const devId of getWorkingNpcsForStage('DEV_WORK', hiredStaff)) {
              sceneManagerRef.current?.spawnStatPopup(
                devId,
                '+Kode',
                '#38bdf8'
              );
            }
            setActiveProject((curr) =>
              curr && curr.stage === 'DESIGNER_TO_DEV'
                ? {
                    ...curr,
                    stage: 'DEV_WORK',
                    stageProgress: 0,
                    stageWorkloadDone: 0,
                  }
                : curr
            );
            showBanner(
              `${COWORKERS.arga.name}: "${COWORKERS.arga.receivedLine}"`
            );
          }
        );
        return;
      }

      if (completedStage === 'DEV_WORK') {
        audioSynth.playUiSelect();
        if (!sceneManagerRef.current) {
          audioSynth.playClockIn();
          setActiveProject((curr) =>
            curr && curr.stage === 'DEV_TO_QA'
              ? {
                  ...curr,
                  stage: 'QA_WORK',
                  stageProgress: 0,
                  stageWorkloadDone: 0,
                }
              : curr
          );
          showBanner('Kode Fitur 100%! Tim QA di kantor mulai menguji build.');
          return;
        }
        showBanner(
          'Kode Fitur 100%! Arga berjalan mengirim build ke Tim QA.'
        );
        sceneManagerRef.current.performNpcRelayWalk(
          PIPELINE_RELAY_NPCS.dev,
          PIPELINE_RELAY_NPCS.qa,
          () => {
            audioSynth.playClockIn();
            sceneManagerRef.current?.triggerNpcCheer('naya');
            for (const qaId of getWorkingNpcsForStage('QA_WORK', hiredStaff)) {
              sceneManagerRef.current?.spawnStatPopup(
                qaId,
                '+Kualitas',
                '#10b981'
              );
            }
            setActiveProject((curr) =>
              curr && curr.stage === 'DEV_TO_QA'
                ? {
                    ...curr,
                    stage: 'QA_WORK',
                    stageProgress: 0,
                    stageWorkloadDone: 0,
                  }
                : curr
            );
            showBanner(
              `${COWORKERS.bimo.name}: "${COWORKERS.bimo.receivedLine}"`
            );
          }
        );
        return;
      }

      if (completedStage === 'QA_WORK' && qaSnapshot) {
        audioSynth.playUiSelect();
        if (!sceneManagerRef.current) {
          completeAndReleaseProjectRef.current(qaSnapshot);
          return;
        }
        showBanner(
          'Pengujian QA 100%! Bimo berjalan mengantar hasil final ke Meja PM.'
        );
        sceneManagerRef.current.performNpcRelayWalk(
          PIPELINE_RELAY_NPCS.qa,
          'pm_desk',
          () => {
            completeAndReleaseProjectRef.current(qaSnapshot);
          }
        );
      }
    },
    [hiredStaff, pushToast, showBanner]
  );

  // Instant +25 workload points boost strictly targeting the single clicked NPC (-5% PM Energy, 4s individual cooldown)
  const handleBoostWorkingNpc = useCallback(
    (workerId: string) => {
      if (!activeProject || activeScene !== 'OFFICE') return;
      if (
        isWeekendMode &&
        (minutesFromMidnight < 540 || minutesFromMidnight >= 1020)
      ) {
        return;
      }
      const workingIds = getWorkingNpcsForStage(activeProject.stage, hiredStaff);
      if (!workingIds.includes(workerId)) return;

      const coreCw = COWORKERS[workerId as CoworkerId];
      const hiredCw = hiredStaff.find((m) => m.id === workerId);
      const workerFirstName =
        (coreCw?.name ?? hiredCw?.name ?? 'Rekan Tim').split(' ')[0];

      const cooldownRem = npcBoostCooldownsRef.current[workerId] ?? 0;
      if (cooldownRem > 0) {
        audioSynth.playUiSelect();
        const waitSec = Math.ceil(cooldownRem);
        pushToast(
          `${workerFirstName} Sedang Bersemangat`,
          `Jeda ${waitSec} dtk lagi. Semangati anggota tim lain!`,
          'warning'
        );
        showBanner(
          `${workerFirstName} baru saja disemangati (${waitSec} dtk jeda). Gilir rekan tim lainnya!`
        );
        return;
      }

      if (energy < motivateEnergyCost) {
        audioSynth.playUiSelect();
        pushToast(
          'Energi PM Habis!',
          `Butuh ${motivateEnergyCost}% Energi untuk menyemangati rekan tim.`,
          'warning'
        );
        showBanner(
          `Energi PM kurang dari ${motivateEnergyCost}%. Minum kopi dulu di lounge!`
        );
        return;
      }

      fatigueCooldownRef.current = 0;
      setEnergy((prev) => Math.max(0, prev - motivateEnergyCost));
      audioSynth.playClockIn();

      const nextCooldowns = {
        ...npcBoostCooldownsRef.current,
        [workerId]: NPC_MOTIVATE_COOLDOWN_SEC,
      };
      npcBoostCooldownsRef.current = nextCooldowns;
      setNpcBoostCooldowns(nextCooldowns);

      const isBimoAmbisius = workerId === 'bimo';
      const boostPoints = isBimoAmbisius
        ? Math.round(NPC_MOTIVATE_PROGRESS_POINTS * 1.25)
        : NPC_MOTIVATE_PROGRESS_POINTS;

      // Trigger cheering animation & floating popup strictly on the clicked NPC id ONLY
      sceneManagerRef.current?.triggerNpcCheer(workerId);
      sceneManagerRef.current?.spawnStatPopup(
        workerId,
        isBimoAmbisius ? `+${boostPoints} Progres (Ambisius)!` : `+${boostPoints} Progres!`,
        '#fbbf24'
      );

      setActiveProject((prev) => {
        if (
          !prev ||
          (prev.stage !== 'DESIGNER_WORK' &&
            prev.stage !== 'DEV_WORK' &&
            prev.stage !== 'QA_WORK') ||
          !getWorkingNpcsForStage(prev.stage, hiredStaff).includes(workerId)
        ) {
          return prev;
        }

        const nextWorkloadDone = Math.min(
          prev.workloadPerStage,
          prev.stageWorkloadDone + boostPoints
        );
        const nextProg = Math.min(
          100,
          (nextWorkloadDone / Math.max(1, prev.workloadPerStage)) * 100
        );
        const bumpedDesign =
          prev.stage === 'DESIGNER_WORK' ? prev.designScore + 4 : prev.designScore;
        const bumpedCode =
          prev.stage === 'DEV_WORK' ? prev.codeScore + 4 : prev.codeScore;
        const bumpedQa =
          prev.stage === 'QA_WORK' ? prev.qaScore + 4 : prev.qaScore;

        if (nextProg >= 100) {
          const lockKey = `${prev.contractId}:${prev.stage}`;
          if (relayTransitionLockRef.current !== lockKey) {
            relayTransitionLockRef.current = lockKey;
            npcBoostCooldownsRef.current = {};
            window.setTimeout(() => setNpcBoostCooldowns({}), 0);

            if (prev.stage === 'DESIGNER_WORK') {
              const designQualityBonus = getStageHiredQualityBonus(
                'DESIGNER_WORK',
                hiredStaff
              );
              const designQualityAfterTrait = Math.max(
                0,
                Math.min(100, (prev.qualityScore ?? 80) + designQualityBonus)
              );
              const needsMidSprint =
                (prev.scale === 'Menengah' || prev.scale === 'Besar') &&
                !prev.midSprintCompleted;
              if (needsMidSprint) {
                window.setTimeout(
                  () =>
                    triggerStageRelayTransition(
                      'DESIGNER_WORK',
                      undefined,
                      prev.contractId
                    ),
                  0
                );
                return {
                  ...prev,
                  stage: 'DESIGNER_TO_PM',
                  stageProgress: 100,
                  stageWorkloadDone: prev.workloadPerStage,
                  qualityScore: designQualityAfterTrait,
                  boostCount: prev.boostCount + 1,
                  designScore:
                    bumpedDesign + 6 + Math.round(designQualityBonus * 0.4),
                };
              }
              window.setTimeout(
                () => triggerStageRelayTransition('DESIGNER_WORK'),
                0
              );
              return {
                ...prev,
                stage: 'DESIGNER_TO_DEV',
                stageProgress: 100,
                stageWorkloadDone: prev.workloadPerStage,
                qualityScore: designQualityAfterTrait,
                boostCount: prev.boostCount + 1,
                designScore:
                  bumpedDesign + 6 + Math.round(designQualityBonus * 0.4),
              };
            }
            if (prev.stage === 'DEV_WORK') {
              const devQualityBonus = getStageHiredQualityBonus(
                'DEV_WORK',
                hiredStaff
              );
              // Arga trait Cepat: -10% Kualitas saat tahap Dev selesai (+ bonus kualitas staf Dev)
              const devQualityAfterTrait = Math.max(
                0,
                Math.min(100, (prev.qualityScore ?? 80) - 10 + devQualityBonus)
              );
              window.setTimeout(
                () => triggerStageRelayTransition('DEV_WORK'),
                0
              );
              return {
                ...prev,
                stage: 'DEV_TO_QA',
                stageProgress: 100,
                stageWorkloadDone: prev.workloadPerStage,
                qualityScore: devQualityAfterTrait,
                boostCount: prev.boostCount + 1,
                codeScore: bumpedCode + 6 + Math.round(devQualityBonus * 0.4),
              };
            }
            if (prev.stage === 'QA_WORK') {
              const qaQualityBonus = getStageHiredQualityBonus(
                'QA_WORK',
                hiredStaff
              );
              // Naya trait Teliti: +20% Kualitas QA saat tahap QA selesai (+ bonus kualitas staf QA)
              const qaQualityAfterTrait = Math.max(
                0,
                Math.min(100, (prev.qualityScore ?? 80) + 20 + qaQualityBonus)
              );
              const snapshot: ActiveProjectState = {
                ...prev,
                stage: 'QA_TO_PM',
                stageProgress: 100,
                stageWorkloadDone: prev.workloadPerStage,
                qualityScore: qaQualityAfterTrait,
                boostCount: prev.boostCount + 1,
                qaScore: bumpedQa + 6 + Math.round(qaQualityBonus * 0.4),
              };
              window.setTimeout(
                () => triggerStageRelayTransition('QA_WORK', snapshot),
                0
              );
              return snapshot;
            }
          }
        }

        return {
          ...prev,
          stageWorkloadDone: nextWorkloadDone,
          stageProgress: nextProg,
          boostCount: prev.boostCount + 1,
          designScore: bumpedDesign,
          codeScore: bumpedCode,
          qaScore: bumpedQa,
        };
      });

      showBanner(
        `Menyemangati ${workerFirstName}! +${boostPoints} Progres proyek instan (-${motivateEnergyCost}% Energi).`
      );
    },
    [
      activeProject,
      activeScene,
      energy,
      hiredStaff,
      isWeekendMode,
      minutesFromMidnight,
      motivateEnergyCost,
      pushToast,
      showBanner,
      triggerStageRelayTransition,
    ]
  );

  // Sleep until next morning (06:30) with smooth fade transition
  const handleSleepUntilMorning = useCallback(() => {
    if (isSleepingFade) return;
    const cal = getCalendarInfo(dayNumber);
    const nowMs = Date.now();
    const isAfternoonOrLater = minutesFromMidnight >= HOME_BEDTIME_MIN_MINUTES;
    if (!cal.isWeekend && !isAfternoonOrLater) {
      if (nowMs > earlySleepConfirmUntilRef.current) {
        earlySleepConfirmUntilRef.current = nowMs + 6000;
        audioSynth.playUiSelect();
        showBanner(
          'Masih siang Hari Kerja! Tidur langsung tersedia mulai 16:00 atau saat Akhir Pekan — klik kasur sekali lagi untuk tetap tidur hingga besok.'
        );
        return;
      }
    }
    earlySleepConfirmUntilRef.current = 0;

    audioSynth.playClockOut();
    setIsSleepingFade(true);

    window.setTimeout(() => {
      const nextDay = dayNumber + 1;
      const nextCal = getCalendarInfo(nextDay);
      const isStartingNewWeek = nextDay > 1 && nextCal.dayOfWeekIndex === 0;

      if (isStartingNewWeek) {
        setWeeklyProjectsCompleted(0);
        setWeeklyOfficeEarnings(0);
        setWeeklyPersonalEarnings(0);
        setWeeklyRevenueItems([]);
      }

      setDayNumber(nextDay);
      setMinutesFromMidnight(HOME_WAKE_MINUTES);
      setEnergy(100);
      setHasFreshBuff(false);
      setSportBuffPct(0);
      setHasTeamBriefingBuff(false);
      setChattedCitizenIdsToday([]);
      setStress((prev) => Math.max(0, prev - SLEEP_STRESS_RELIEF));
      hygieneDecayAccumRef.current = 0;
      setHygiene(homeTier >= 3 ? 100 : 45);
      setHunger((prev) => Math.max(40, prev - 15));
      setIsOvertime(false);
      setIsWeekendOvertime(false);
      setFreeCoffeeUsedToday(false);
      setContractsCompletedToday(0);
      setOfficeEarningsToday(0);
      setPersonalEarningsToday(0);
      setDaySummary(null);
      homeSpawnPointRef.current = 'bed';
      homeManagerRef.current?.spawnAtBed();
      homeManagerRef.current?.resetCamera();
      homeManagerRef.current?.updateTimeOfDay(HOME_WAKE_MINUTES);

      window.setTimeout(() => {
        setIsSleepingFade(false);
        audioSynth.playClockIn();
        pushToast(
          `Selamat Pagi · ${nextCal.calendarLabel}`,
          homeTier >= 3
            ? `Master Bedroom! Energi 100%, Segar 100% & Stress -${SLEEP_STRESS_RELIEF}%.`
            : `Tidur nyenyak! Energi 100% & Stress -${SLEEP_STRESS_RELIEF}%.`,
          'coffee'
        );
        showBanner(
          `${nextCal.calendarLabel} (06:30) dimulai! Mandi & sarapan sebelum beraktivitas.`
        );
      }, 280);
    }, 450);
  }, [dayNumber, homeTier, isSleepingFade, minutesFromMidnight, pushToast, showBanner]);

  // Unified 3D interaction handler (both HOME & OFFICE)
  const handleInteract = useCallback(
    (target: InteractionTarget) => {
      if (screen !== 'PLAYING' || isSleepingFade) return;

      if (target.type === 'home_bathroom') {
        audioSynth.playClockIn();
        homeManagerRef.current?.triggerBathroomEffect();
        homeManagerRef.current?.spawnStatPopup(
          'Segar 100% · +15% Efisiensi',
          '#38bdf8'
        );
        hygieneDecayAccumRef.current = 0;
        setHygiene(100);
        setHasFreshBuff(true);
        setMinutesFromMidnight((prev) =>
          Math.min(HOME_MAX_MINUTES, prev + SHOWER_DURATION_MIN)
        );
        pushToast(
          `Segar & Rapi (+${SHOWER_DURATION_MIN} Menit)`,
          'Kebersihan 100% · Efisiensi Energi di kantor +15%',
          'coffee'
        );
        showBanner(
          'Mandi selesai (+15 Menit)! Buff "Segar & Rapi" aktif (+15% Efisiensi Energi).'
        );
        return;
      }

      if (target.type === 'home_kitchen') {
        audioSynth.playUiSelect();
        setScreen('KITCHEN_MENU');
        return;
      }

      if (target.type === 'home_bed') {
        handleSleepUntilMorning();
        return;
      }

      if (target.type === 'home_door') {
        audioSynth.playUiSelect();
        neighborhoodSpawnPointRef.current = 'porch';
        setActiveScene('NEIGHBORHOOD');
        showBanner(
          'Keluar ke Teras Rumah. Kunjungi Warung, Halte (Ke Kantor), atau Gerbang Ruang Publik!'
        );
        return;
      }

      if (target.type === 'home_desk') {
        audioSynth.playUiSelect();
        if (!activeProject) {
          setScreen('PROJECT_SELECT');
          return;
        }
        const hasPending = tasks.some((t) => t.status === 'pending');
        if (hasPending) {
          setIsTasksDrawerOpen(true);
        } else {
          showBanner(
            `Meja Kerja Home Office · ${getPipelineStageLabel(activeProject.stage)}.`
          );
        }
        return;
      }

      if (target.type === 'home_tv') {
        audioSynth.playClockIn();
        applyHygieneDecay(TV_RELAX_DURATION_MIN, false);
        setMinutesFromMidnight((prev) =>
          Math.min(HOME_MAX_MINUTES, prev + TV_RELAX_DURATION_MIN)
        );
        setStress((prev) => Math.max(0, prev - TV_STRESS_RELIEF));
        homeManagerRef.current?.triggerTvRelaxEffect();
        homeManagerRef.current?.spawnStatPopup(
          `-${TV_STRESS_RELIEF}% Stress`,
          '#60a5fa'
        );
        pushToast(
          `Santai di Ruang TV (+${TV_RELAX_DURATION_MIN} Menit)`,
          `Stress turun -${TV_STRESS_RELIEF}% secara gratis`,
          'coffee'
        );
        showBanner(
          `Menonton acara santai di Ruang TV (-${TV_STRESS_RELIEF}% Stress).`
        );
        return;
      }

      if (target.type === 'home_pool') {
        audioSynth.playClockIn();
        setMinutesFromMidnight((prev) =>
          Math.min(HOME_MAX_MINUTES, prev + POOL_DURATION_MIN)
        );
        setStress((prev) => Math.max(0, prev - POOL_STRESS_RELIEF));
        setSportBuffPct((prev) => Math.max(prev, POOL_SPORT_BUFF_PCT));
        homeManagerRef.current?.triggerPoolEffect();
        homeManagerRef.current?.spawnStatPopup(
          `-${POOL_STRESS_RELIEF}% Stress · Bugar +${POOL_SPORT_BUFF_PCT}%`,
          '#06b6d4'
        );
        pushToast(
          `Berenang di Plunge Pool (+${POOL_DURATION_MIN} Menit)`,
          `Stress -${POOL_STRESS_RELIEF}% · Buff Bugar (+${POOL_SPORT_BUFF_PCT}% Efisiensi Energi)`,
          'coffee'
        );
        showBanner(
          `Menyegarkan diri di Plunge Pool (-${POOL_STRESS_RELIEF}% Stress & Buff Bugar +${POOL_SPORT_BUFF_PCT}%).`
        );
        return;
      }

      if (target.type === 'nb_house_door') {
        audioSynth.playUiSelect();
        homeSpawnPointRef.current = 'door';
        setActiveScene('HOME');
        showBanner(`Masuk kembali ke ${getHomeTierDef(homeTier).name}.`);
        return;
      }

      if (target.type === 'nb_warung') {
        audioSynth.playUiSelect();
        setScreen('WARUNG_MENU');
        return;
      }

      if (target.type === 'nb_bus_stop') {
        audioSynth.playUiSelect();
        setScreen('COMMUTE_SELECT');
        return;
      }

      if (target.type === 'nb_public_exit') {
        audioSynth.playUiSelect();
        setActiveScene('PUBLIC_SPACE');
        showBanner(
          'Tiba di Ruang Publik & Taman Kota! Segarkan pikiran di Bangku Taman, Olahraga, Warteg, atau Swalayan.'
        );
        return;
      }

      if (target.type === 'ps_neighborhood_exit') {
        audioSynth.playUiSelect();
        neighborhoodSpawnPointRef.current = 'public';
        setActiveScene('NEIGHBORHOOD');
        showBanner('Kembali ke Lingkungan Rumah.');
        return;
      }

      if (target.type === 'ps_bench') {
        audioSynth.playClockIn();
        applyHygieneDecay(BENCH_RELAX_DURATION_MIN, true);
        setMinutesFromMidnight((prev) =>
          Math.min(HOME_MAX_MINUTES, prev + BENCH_RELAX_DURATION_MIN)
        );
        setStress((prev) => Math.max(0, prev - BENCH_STRESS_RELIEF));
        publicSpaceManagerRef.current?.triggerBenchRelaxEffect();
        publicSpaceManagerRef.current?.spawnStatPopup(
          `-${BENCH_STRESS_RELIEF}% Stress`,
          '#34d399'
        );
        pushToast(
          `Istirahat di Bangku Taman (+${BENCH_RELAX_DURATION_MIN} Menit)`,
          `Stress turun -${BENCH_STRESS_RELIEF}% secara gratis`,
          'coffee'
        );
        showBanner(
          `Duduk santai menikmati suasana Taman Kota (-${BENCH_STRESS_RELIEF}% Stress).`
        );
        return;
      }

      if (target.type === 'ps_jogging') {
        audioSynth.playUiSelect();
        setHoveredWorldTarget(null);
        publicSpaceManagerRef.current?.startJoggingAnimation();
        setScreen('JOGGING_MINIGAME');
        showBanner('Jogging mengelilingi taman! Atur napas saat jarum masuk zona hijau.');
        return;
      }

      if (target.type === 'ps_citizen') {
        const citizen = PARK_CITIZENS.find((c) => c.id === target.id);
        if (!citizen) return;
        const alreadyChattedToday = chattedCitizenIdsToday.includes(citizen.id);
        const greetingText =
          citizen.greetings[
            Math.floor(Math.random() * citizen.greetings.length)
          ];
        if (!alreadyChattedToday) {
          setChattedCitizenIdsToday((prev) => [...prev, citizen.id]);
          setStress((prev) => Math.max(0, prev - CITIZEN_STRESS_RELIEF));
          publicSpaceManagerRef.current?.spawnStatPopup(
            `-${CITIZEN_STRESS_RELIEF}% Stress`,
            '#34d399'
          );
          audioSynth.playClockIn();
        } else {
          audioSynth.playUiSelect();
        }
        setActiveCitizenDialog({
          citizen,
          greetingText,
          alreadyChattedToday,
        });
        setScreen('CITIZEN_DIALOG');
        return;
      }

      if (target.type === 'ps_warteg') {
        audioSynth.playUiSelect();
        setScreen('WARTEG_MENU');
        return;
      }

      if (target.type === 'ps_swalayan') {
        audioSynth.playUiSelect();
        setScreen('SWALAYAN_MENU');
        return;
      }

      if (target.type === 'pm_desk') {
        audioSynth.playUiSelect();
        const isExecDesk = officeTier >= 3 || target.id === 'exec_pm_desk';
        sceneManagerRef.current?.sitAtPmDesk(isExecDesk ? 'exec' : 'hub');
        if (!activeProject) {
          setScreen('PROJECT_SELECT');
          return;
        }
        setIsTasksDrawerOpen(true);
        return;
      }

      if (target.type === 'wall_whiteboard') {
        audioSynth.playUiSelect();
        if (activeProject) {
          pushToast(
            'Proyek Aktif Berjalan',
            'Selesaikan proyek aktif saat ini terlebih dahulu sebelum mengambil proyek baru!',
            'warning'
          );
          showBanner(
            'Selesaikan proyek aktif saat ini terlebih dahulu sebelum mengambil proyek baru!'
          );
          return;
        }
        setScreen('PROJECT_SELECT');
        return;
      }

      if (target.type === 'office_door') {
        if (minutesFromMidnight < END_MINUTES && !isWeekendMode) {
          audioSynth.playUiSelect();
          showBanner(
            'Pintu Keluar Kantor dibuka mulai pukul 17:00 atau saat Akhir Pekan.'
          );
          return;
        }
        audioSynth.playUiSelect();
        const limitMinutes = isOvertime ? OVERTIME_END_MINUTES : END_MINUTES;
        setIsClockPaused(true);
        setReturnCommuteCanCancel(minutesFromMidnight < limitMinutes);
        setScreen('COMMUTE_HOME');
        return;
      }

      if (target.type === 'glass_board') {
        audioSynth.playUiSelect();
        setIsReputationModalOpen(true);
        return;
      }

      if (target.type === 'coffee_bar') {
        handleBuyCoffee();
        return;
      }

      if (target.type === 'meeting_room') {
        if (hasTeamBriefingBuff) {
          audioSynth.playUiSelect();
          showBanner(
            'Briefing Tim hari ini sudah dilakukan! Bonus +10% Kecepatan Tim sedang aktif.'
          );
          return;
        }
        if (energy < TEAM_BRIEFING_ENERGY_COST) {
          audioSynth.playUiSelect();
          pushToast(
            'Energi Tidak Cukup!',
            `Butuh minimal ${TEAM_BRIEFING_ENERGY_COST}% Energi untuk Briefing Tim.`,
            'warning'
          );
          showBanner(
            `Energi kurang dari ${TEAM_BRIEFING_ENERGY_COST}%. Minum kopi di Pantry dulu sebelum Briefing Tim!`
          );
          return;
        }
        audioSynth.playClockIn();
        setEnergy((prev) => Math.max(0, prev - TEAM_BRIEFING_ENERGY_COST));
        setHasTeamBriefingBuff(true);
        sceneManagerRef.current?.spawnStatPopup(
          'pm',
          'Briefing Tim +10%',
          '#38bdf8'
        );
        pushToast(
          'Briefing Tim Ruang Kaca!',
          `Kecepatan tim +${Math.round(TEAM_BRIEFING_SPEED_BONUS * 100)}% hari ini (-${TEAM_BRIEFING_ENERGY_COST}% Energi)`,
          'coffee'
        );
        showBanner(
          `Briefing Tim selesai! Kecepatan tim +${Math.round(TEAM_BRIEFING_SPEED_BONUS * 100)}% hari ini (-${TEAM_BRIEFING_ENERGY_COST}% Energi).`
        );
        return;
      }

      if (target.type === 'server_room') {
        audioSynth.playUiSelect();
        showBanner(
          'Ruang Server Kaca Tech Hub HQ aktif: memberikan bonus otomatis +15% Kualitas Produk saat rilis proyek.'
        );
        return;
      }

      if (target.type === 'npc') {
        const npc = AMBIENT_ROSTER.find((n) => n.id === target.id);
        if (!npc) return;
        audioSynth.playUiSelect();
        showBanner(`${npc.name} (${npc.role}): "${npc.greetingLine}"`);
        return;
      }

      if (target.type === 'coworker') {
        const coreCw = COWORKERS[target.id as CoworkerId];
        const hiredCw = hiredStaff.find((m) => m.id === target.id);
        if (!coreCw && !hiredCw) return;

        const isActiveStageWorker =
          Boolean(activeProject) &&
          getWorkingNpcsForStage(activeProject?.stage, hiredStaff).includes(
            target.id
          );

        if (isWeekendMode && !isActiveStageWorker) {
          showBanner('Divisi ini sedang libur akhir pekan (Lanjut Senin 09:00).');
          return;
        }

        if (isActiveStageWorker) {
          if (
            isWeekendMode &&
            (minutesFromMidnight < 540 || minutesFromMidnight >= 1020)
          ) {
            audioSynth.playUiSelect();
            showBanner(
              'PIC Lembur Akhir Pekan standby di meja dan mulai bekerja pukul 09:00–17:00.'
            );
            return;
          }
          handleBoostWorkingNpc(target.id);
          return;
        }

        audioSynth.playUiSelect();
        if (coreCw) {
          showBanner(`${coreCw.name} (${coreCw.role}): "${coreCw.greetingLine}"`);
        } else if (hiredCw) {
          showBanner(
            `${hiredCw.name} (${hiredCw.roleLabel}): "Siap membantu mempercepat proyek tim studio!"`
          );
        }
      }
    },
    [
      activeProject,
      applyHygieneDecay,
      chattedCitizenIdsToday,
      energy,
      handleBoostWorkingNpc,
      handleBuyCoffee,
      handleSleepUntilMorning,
      hasTeamBriefingBuff,
      hiredStaff,
      homeTier,
      isOvertime,
      isSleepingFade,
      isWeekendMode,
      minutesFromMidnight,
      pushToast,
      screen,
      showBanner,
      tasks,
    ]
  );

  const handleInteractRef = useRef(handleInteract);
  useEffect(() => {
    handleInteractRef.current = handleInteract;
  }, [handleInteract]);

  const latestMountConfigRef = useRef({
    officeTier,
    homeTier,
    hiredStaff,
    ownedUpgrades,
    isWeekendOvertime,
    minutesFromMidnight,
    isOvertime,
    screen,
    activeProject,
    dayNumber,
  });
  useEffect(() => {
    latestMountConfigRef.current = {
      officeTier,
      homeTier,
      hiredStaff,
      ownedUpgrades,
      isWeekendOvertime,
      minutesFromMidnight,
      isOvertime,
      screen,
      activeProject,
      dayNumber,
    };
  }, [
    activeProject,
    dayNumber,
    hiredStaff,
    homeTier,
    isOvertime,
    isWeekendOvertime,
    minutesFromMidnight,
    officeTier,
    ownedUpgrades,
    screen,
  ]);

  // Mount ONLY the active 3D scene manager ('HOME', 'NEIGHBORHOOD', 'PUBLIC_SPACE', or 'OFFICE') for optimal FPS
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    setNearestTarget(null);
    setHoveredWorldTarget(null);
    const cfg = latestMountConfigRef.current;

    if (activeScene === 'HOME') {
      const homeMgr = new HomeSceneManager(mountEl, {
        onInteract: (target) => handleInteractRef.current(target),
        onNearestTargetChange: (target) => setNearestTarget(target),
        onHoverChange: (hover) => setHoveredWorldTarget(hover),
      });
      homeManagerRef.current = homeMgr;
      homeMgr.setHomeTier(cfg.homeTier);
      if (homeSpawnPointRef.current === 'door') {
        homeMgr.spawnAtDoor();
      } else {
        homeMgr.spawnAtBed();
      }
      homeMgr.updateTimeOfDay(cfg.minutesFromMidnight);
      homeMgr.setMode(cfg.screen === 'TITLE_MENU' ? 'title' : 'playing');
      homeMgr.setInputEnabled(cfg.screen === 'PLAYING');

      return () => {
        setHoveredWorldTarget(null);
        homeMgr.dispose();
        homeManagerRef.current = null;
      };
    }

    if (activeScene === 'NEIGHBORHOOD') {
      const nbMgr = new NeighborhoodSceneManager(mountEl, {
        onInteract: (target) => handleInteractRef.current(target),
        onNearestTargetChange: (target) => setNearestTarget(target),
        onHoverChange: (hover) => setHoveredWorldTarget(hover),
      });
      neighborhoodManagerRef.current = nbMgr;
      nbMgr.setHomeTier(cfg.homeTier);
      if (neighborhoodSpawnPointRef.current === 'bus_stop') {
        nbMgr.spawnAtBusStop();
      } else if (neighborhoodSpawnPointRef.current === 'public') {
        nbMgr.spawnAtPublicReturn();
      } else {
        nbMgr.spawnAtPorch();
      }
      nbMgr.updateTimeOfDay(cfg.minutesFromMidnight);
      nbMgr.setMode(cfg.screen === 'TITLE_MENU' ? 'title' : 'playing');
      nbMgr.setInputEnabled(cfg.screen === 'PLAYING');

      return () => {
        setHoveredWorldTarget(null);
        nbMgr.dispose();
        neighborhoodManagerRef.current = null;
      };
    }

    if (activeScene === 'PUBLIC_SPACE') {
      const psMgr = new PublicSpaceSceneManager(mountEl, {
        onInteract: (target) => handleInteractRef.current(target),
        onNearestTargetChange: (target) => setNearestTarget(target),
        onHoverChange: (hover) => setHoveredWorldTarget(hover),
      });
      publicSpaceManagerRef.current = psMgr;
      psMgr.spawnAtEntrance();
      psMgr.updateTimeOfDay(cfg.minutesFromMidnight);
      psMgr.setMode(cfg.screen === 'TITLE_MENU' ? 'title' : 'playing');
      psMgr.setInputEnabled(cfg.screen === 'PLAYING');

      return () => {
        setHoveredWorldTarget(null);
        psMgr.dispose();
        publicSpaceManagerRef.current = null;
      };
    }

    const officeMgr = new OfficeSceneManager(mountEl, {
      onInteract: (target) => handleInteractRef.current(target),
      onNearestTargetChange: (target) => setNearestTarget(target),
      onHoverChange: (hover) => setHoveredWorldTarget(hover),
    });
    sceneManagerRef.current = officeMgr;
    officeMgr.setOfficeTier(cfg.officeTier);
    officeMgr.syncHiredStaff(cfg.hiredStaff, false);
    officeMgr.setPmUpgrades(cfg.ownedUpgrades);
    officeMgr.setWeekendSoloMode(
      cfg.screen !== 'TITLE_MENU' &&
        (getCalendarInfo(cfg.dayNumber).isWeekend ||
          cfg.isWeekendOvertime ||
          cfg.screen === 'WEEKEND_DECISION'),
      getWeekendOnCallNpcsForStage(cfg.activeProject?.stage, cfg.hiredStaff)
    );
    officeMgr.updateTimeOfDay(cfg.minutesFromMidnight, cfg.isOvertime);
    officeMgr.setMode(cfg.screen === 'TITLE_MENU' ? 'title' : 'playing');
    officeMgr.setInputEnabled(cfg.screen === 'PLAYING');

    if (officeArrivalCommuteRef.current) {
      officeArrivalCommuteRef.current = false;
      setIsCommuting(true);
      officeMgr.resetCamera();
      officeMgr.startCommuteToPmDesk(
        () => {
          setIsCommuting(false);
          const latestCfg = latestMountConfigRef.current;
          const latestProj = latestCfg.activeProject;
          const arrivalIsWeekend = getCalendarInfo(latestCfg.dayNumber).isWeekend;
          const picStage = getWeekendPicStageName(latestProj?.stage);
          if (!latestProj) {
            showBanner(
              'Sudah duduk di Meja PM. Klik Meja PM atau Papan Tulis di dinding untuk mengambil proyek baru.'
            );
          } else if (arrivalIsWeekend && picStage) {
            showBanner(
              `Lembur Akhir Pekan: PIC ${picStage} Hadir untuk proyek "${latestProj.title}"!`
            );
          } else if (
            arrivalIsWeekend &&
            latestProj.stage !== 'PM_TASKS' &&
            latestProj.stage !== 'PM_MID_SPRINT' &&
            latestProj.stage !== 'COMPLETED'
          ) {
            showBanner(
              `Proyek "${latestProj.title}" · Tim NPC Libur Akhir Pekan (Lanjut Senin 09:00).`
            );
          } else {
            showBanner(
              `Melanjutkan proyek "${latestProj.title}" · ${getPipelineStageLabel(latestProj.stage)}`
            );
          }
          if (latestCfg.minutesFromMidnight >= END_MINUTES && !latestCfg.isOvertime) {
            window.setTimeout(() => {
              handleClockLimitReachedRef.current();
            }, 350);
          }
        },
        () => {
          setIsCommuting(false);
        }
      );
    }

    return () => {
      setIsCommuting(false);
      setIsExitingToDoor(false);
      setHoveredWorldTarget(null);
      officeMgr.dispose();
      sceneManagerRef.current = null;
    };
  }, [activeScene, showBanner]);

  const isOverlayBlockingWorld =
    isReputationModalOpen ||
    isCareerModalOpen ||
    isPanduanOpen ||
    activeDecisionEvent !== null;

  // Sync camera mode & strict input guard (block canvas clicks when any modal is open)
  useEffect(() => {
    if (
      screen !== 'PLAYING' ||
      isOverlayBlockingWorld ||
      isExitingToDoor
    ) {
      setHoveredWorldTarget(null);
    }

    if (activeScene === 'HOME') {
      const homeMgr = homeManagerRef.current;
      if (!homeMgr) return;
      homeMgr.setMode(screen === 'TITLE_MENU' ? 'title' : 'playing');
      homeMgr.setInputEnabled(
        screen === 'PLAYING' && !isOverlayBlockingWorld && !isSleepingFade
      );
      return;
    }

    if (activeScene === 'NEIGHBORHOOD') {
      const nbMgr = neighborhoodManagerRef.current;
      if (!nbMgr) return;
      nbMgr.setMode(screen === 'TITLE_MENU' ? 'title' : 'playing');
      nbMgr.setInputEnabled(
        screen === 'PLAYING' && !isOverlayBlockingWorld && !isSleepingFade
      );
      return;
    }

    if (activeScene === 'PUBLIC_SPACE') {
      const psMgr = publicSpaceManagerRef.current;
      if (!psMgr) return;
      psMgr.setMode(screen === 'TITLE_MENU' ? 'title' : 'playing');
      psMgr.setInputEnabled(
        screen === 'PLAYING' && !isOverlayBlockingWorld && !isSleepingFade
      );
      return;
    }

    const mgr = sceneManagerRef.current;
    if (!mgr) return;
    mgr.setMode(screen === 'TITLE_MENU' ? 'title' : 'playing');
    mgr.setInputEnabled(
      screen === 'PLAYING' &&
        !isOverlayBlockingWorld &&
        !isSleepingFade &&
        !isExitingToDoor
    );
    mgr.setWeekendSoloMode(
      screen !== 'TITLE_MENU' && (isWeekendMode || screen === 'WEEKEND_DECISION'),
      getWeekendOnCallNpcsForStage(activeProject?.stage, hiredStaff)
    );
  }, [
    activeProject?.stage,
    activeScene,
    hiredStaff,
    isExitingToDoor,
    isOverlayBlockingWorld,
    isSleepingFade,
    isWeekendMode,
    screen,
  ]);

  // Sync Home/Neighborhood/PublicSpace/Office time-of-day lighting & ambient activity
  useEffect(() => {
    if (activeScene === 'HOME') {
      homeManagerRef.current?.updateTimeOfDay(minutesFromMidnight);
      return;
    }
    if (activeScene === 'NEIGHBORHOOD') {
      neighborhoodManagerRef.current?.updateTimeOfDay(minutesFromMidnight);
      return;
    }
    if (activeScene === 'PUBLIC_SPACE') {
      publicSpaceManagerRef.current?.updateTimeOfDay(minutesFromMidnight);
      return;
    }
    const mgr = sceneManagerRef.current;
    if (!mgr) return;
    mgr.updateTimeOfDay(minutesFromMidnight, isOvertime);
    const limitMinutes = isOvertime ? OVERTIME_END_MINUTES : END_MINUTES;
    mgr.setAmbientOfficeActive(
      screen === 'PLAYING' &&
        !isClockPaused &&
        !isOverlayBlockingWorld &&
        !isWeekendMode &&
        minutesFromMidnight < limitMinutes
    );
  }, [
    activeScene,
    isClockPaused,
    isOvertime,
    isOverlayBlockingWorld,
    isWeekendMode,
    minutesFromMidnight,
    screen,
  ]);

  // Sync 3D PM desk upgrades
  useEffect(() => {
    sceneManagerRef.current?.setPmUpgrades(ownedUpgrades);
  }, [ownedUpgrades]);

  // Sync 3D Office Tier expansion & Hired Staff models
  useEffect(() => {
    const mgr = sceneManagerRef.current;
    if (!mgr) return;
    mgr.setOfficeTier(officeTier);
    mgr.syncHiredStaff(hiredStaff, shouldAnimateNewHireRef.current);
    shouldAnimateNewHireRef.current = false;
  }, [officeTier, hiredStaff]);

  // Sync 3D Home & Neighborhood exterior Tier layout
  useEffect(() => {
    if (activeScene === 'HOME') {
      homeManagerRef.current?.setHomeTier(homeTier);
    } else if (activeScene === 'NEIGHBORHOOD') {
      neighborhoodManagerRef.current?.setHomeTier(homeTier);
    }
  }, [activeScene, homeTier]);

  useEffect(() => {
    if (activeScene !== 'HOME') return;
    const homeMgr = homeManagerRef.current;
    if (!homeMgr) return;

    if (
      homeTier >= 2 &&
      activeProject &&
      (activeProject.stage === 'DESIGNER_WORK' ||
        activeProject.stage === 'DEV_WORK' ||
        activeProject.stage === 'QA_WORK')
    ) {
      const isPausedByNight =
        minutesFromMidnight < 540 || minutesFromMidnight >= 1020;
      const label =
        activeProject.stage === 'DESIGNER_WORK'
          ? 'UI/UX Remote'
          : activeProject.stage === 'DEV_WORK'
            ? 'Dev Remote'
            : 'QA Remote';
      const accentHex =
        activeProject.stage === 'DESIGNER_WORK'
          ? '#f472b6'
          : activeProject.stage === 'DEV_WORK'
            ? '#38bdf8'
            : '#10b981';
      homeMgr.setRemoteProjectStatus({
        hasProject: true,
        label,
        progress: activeProject.stageProgress,
        accentHex,
        isPausedByNight,
        isPausedByWeekend: isWeekendMode,
      });
    } else {
      homeMgr.setRemoteProjectStatus({
        hasProject: false,
        label: '',
        progress: 0,
        accentHex: '#38bdf8',
        isPausedByNight: false,
        isPausedByWeekend: false,
      });
    }
  }, [activeProject, activeScene, homeTier, isWeekendMode, minutesFromMidnight]);

  // Sync 3D desk highlight, objective beacon & 3D floating NPC progress bar
  useEffect(() => {
    const mgr = sceneManagerRef.current;
    if (!mgr || activeScene !== 'OFFICE') return;

    const isPlayingOrModal = screen !== 'TITLE_MENU';
    const hasPendingPmTasks =
      (activeProject?.stage === 'PM_TASKS' ||
        activeProject?.stage === 'PM_MID_SPRINT') &&
      tasks.some((t) => t.status === 'pending');

    mgr.setPmDeskPendingHighlight(hasPendingPmTasks && screen === 'PLAYING');

    const isWeekendDaytime =
      minutesFromMidnight >= 540 && minutesFromMidnight < 1020;
    const isWeekendTeamStage =
      activeProject?.stage === 'DESIGNER_WORK' ||
      activeProject?.stage === 'DEV_WORK' ||
      activeProject?.stage === 'QA_WORK';
    const showTeamProgress =
      isPlayingOrModal &&
      Boolean(activeProject) &&
      (!isWeekendMode || (isWeekendTeamStage && isWeekendDaytime));

    if (screen === 'PLAYING' && hasPendingPmTasks) {
      mgr.updateObjectiveBeacon('pm_desk');
    } else if (
      screen === 'PLAYING' &&
      activeProject &&
      (!isWeekendMode || (isWeekendTeamStage && isWeekendDaytime))
    ) {
      const workNpcs = getWorkingNpcsForStage(activeProject.stage, hiredStaff);
      mgr.updateObjectiveBeacon(
        workNpcs.length > 0 ? 'coworker' : 'none',
        workNpcs[0]
      );
    } else {
      mgr.updateObjectiveBeacon('none');
    }

    if (showTeamProgress && activeProject) {
      const stageNpcs = getWorkingNpcsForStage(activeProject.stage, hiredStaff);
      const tierDef = getOfficeTierDef(officeTier);
      const tierMult =
        1 +
        tierDef.speedBonusRatio +
        (hasTeamBriefingBuff ? TEAM_BRIEFING_SPEED_BONUS : 0);
      const stageSpeedMult = stageNpcs.length * tierMult;
      const picStageName = getWeekendPicStageName(activeProject.stage);

      if (activeProject.stage === 'DESIGNER_WORK') {
        mgr.setActiveWorkingNpcs(
          stageNpcs,
          isWeekendMode && picStageName
            ? `Lembur Akhir Pekan: PIC ${picStageName} Hadir`
            : `UI/UX (${stageNpcs.length} Aktif • ${stageSpeedMult.toFixed(1)}x Speed)`,
          activeProject.stageProgress,
          '#f472b6'
        );
      } else if (activeProject.stage === 'DEV_WORK') {
        mgr.setActiveWorkingNpcs(
          stageNpcs,
          isWeekendMode && picStageName
            ? `Lembur Akhir Pekan: PIC ${picStageName} Hadir`
            : `Dev (${stageNpcs.length} Aktif • ${stageSpeedMult.toFixed(1)}x Speed)`,
          activeProject.stageProgress,
          '#38bdf8'
        );
      } else if (activeProject.stage === 'QA_WORK') {
        mgr.setActiveWorkingNpcs(
          stageNpcs,
          isWeekendMode && picStageName
            ? `Lembur Akhir Pekan: PIC ${picStageName} Hadir`
            : `QA (${stageNpcs.length} Aktif • ${stageSpeedMult.toFixed(1)}x Speed)`,
          activeProject.stageProgress,
          '#10b981'
        );
      } else {
        mgr.setActiveWorkingNpcs([]);
      }
    } else {
      mgr.setActiveWorkingNpcs([]);
    }
  }, [
    activeProject,
    activeScene,
    hasTeamBriefingBuff,
    hiredStaff,
    isWeekendMode,
    minutesFromMidnight,
    officeTier,
    screen,
    tasks,
  ]);

  // Deduct Rp 50.000 weekend overtime allowance from Kas Kantor once when an active PIC division arrives at OFFICE (09:00-17:00)
  useEffect(() => {
    if (
      activeScene !== 'OFFICE' ||
      screen !== 'PLAYING' ||
      !isWeekendMode ||
      !activeProject
    ) {
      return;
    }
    const picStageName = getWeekendPicStageName(activeProject.stage);
    if (!picStageName) return;
    if (minutesFromMidnight < 540 || minutesFromMidnight >= 1020) return;

    const shiftKey = `${dayNumber}:${activeProject.contractId}:${activeProject.stage}`;
    if (weekendAllowancePaidKeyRef.current === shiftKey) return;
    weekendAllowancePaidKeyRef.current = shiftKey;

    setOfficeBalance((prev) => prev - WEEKEND_PIC_ALLOWANCE_RP);
    const picIds = getWorkingNpcsForStage(activeProject.stage, hiredStaff);
    if (picIds[0]) {
      sceneManagerRef.current?.triggerNpcCheer(picIds[0]);
      sceneManagerRef.current?.spawnStatPopup(
        picIds[0],
        'PIC Lembur Hadir!',
        '#fbbf24'
      );
    }
    pushToast(
      `Lembur Akhir Pekan: PIC ${picStageName} Hadir`,
      `Tunjangan lembur PIC -${formatRupiah(WEEKEND_PIC_ALLOWANCE_RP)} dari Kas Kantor`,
      'coffee'
    );
    showBanner(
      `Lembur Akhir Pekan: PIC ${picStageName} Hadir membantu progres proyek! (Kas Kantor -${formatRupiah(WEEKEND_PIC_ALLOWANCE_RP)})`
    );
  }, [
    activeProject,
    activeScene,
    dayNumber,
    hiredStaff,
    isWeekendMode,
    minutesFromMidnight,
    pushToast,
    screen,
    showBanner,
  ]);

  const isHomeDaytimeNow =
    activeScene === 'HOME' &&
    minutesFromMidnight >= 540 &&
    minutesFromMidnight < 1020;

  // Multi-Scene Clock & Hunger Decay Loop
  // Office OR Home daytime (09:00–17:00): equalized 2 min every 500ms
  // Home outside daytime & Outdoor: gentle 1 min every 1000ms (capped at 23:55)
  useEffect(() => {
    if (
      screen !== 'PLAYING' ||
      isClockPaused ||
      isSleepingFade ||
      isOverlayBlockingWorld
    ) {
      return;
    }

    if (
      activeScene === 'HOME' ||
      activeScene === 'NEIGHBORHOOD' ||
      activeScene === 'PUBLIC_SPACE'
    ) {
      if (isHomeDaytimeNow) {
        const interval = window.setInterval(() => {
          hungerDecayTickRef.current += 1;
          if (hungerDecayTickRef.current % 6 === 0) {
            setHunger((h) => Math.max(0, h - 1));
          }
          applyHygieneDecay(2, false);
          setMinutesFromMidnight((prev) =>
            prev >= HOME_MAX_MINUTES ? HOME_MAX_MINUTES : prev + 2
          );
        }, 500);
        return () => window.clearInterval(interval);
      }

      const interval = window.setInterval(() => {
        hungerDecayTickRef.current += 1;
        if (hungerDecayTickRef.current % 16 === 0) {
          setHunger((h) => Math.max(0, h - 1));
        }
        const isIntenseOutdoorOrNight =
          activeScene === 'PUBLIC_SPACE' ||
          minutesFromMidnightRef.current >= END_MINUTES;
        applyHygieneDecay(1, isIntenseOutdoorOrNight);
        setMinutesFromMidnight((prev) =>
          prev >= HOME_MAX_MINUTES ? HOME_MAX_MINUTES : prev + 1
        );
      }, 1000);
      return () => window.clearInterval(interval);
    }

    const limitMinutes = isOvertime ? OVERTIME_END_MINUTES : END_MINUTES;

    const interval = window.setInterval(() => {
      hungerDecayTickRef.current += 1;
      if (hungerDecayTickRef.current % 6 === 0) {
        setHunger((h) => Math.max(0, h - 1));
      }
      const isEveningOvertime =
        isOvertime || minutesFromMidnightRef.current >= END_MINUTES;
      applyHygieneDecay(2, isEveningOvertime);
      setMinutesFromMidnight((prev) => {
        if (prev >= limitMinutes) return limitMinutes;
        const next = Math.min(limitMinutes, prev + 2);
        if (next >= limitMinutes) {
          window.setTimeout(() => {
            handleClockLimitReachedRef.current();
          }, 0);
          return limitMinutes;
        }
        return next;
      });
    }, 500);

    return () => window.clearInterval(interval);
  }, [
    activeScene,
    applyHygieneDecay,
    isClockPaused,
    isHomeDaytimeNow,
    isOvertime,
    isOverlayBlockingWorld,
    isSleepingFade,
    screen,
  ]);

  const activeProjectStage = activeProject?.stage;
  const activeProjectContractId = activeProject?.contractId;

  // Automated NPC Work Progress & Relay Loop (Weekdays in OFFICE/HOME Tier 2+, plus Weekend On-Call PIC when PM is at OFFICE during 09:00–17:00)
  useEffect(() => {
    const isTeamStageNow =
      activeProjectStage === 'DESIGNER_WORK' ||
      activeProjectStage === 'DEV_WORK' ||
      activeProjectStage === 'QA_WORK';
    const isOfficeWeekdayWork = activeScene === 'OFFICE' && !isWeekendMode;
    const isOfficeWeekendPicWork =
      activeScene === 'OFFICE' && isWeekendMode && isTeamStageNow;
    const isHomeRemoteWork =
      activeScene === 'HOME' && homeTier >= 2 && !isWeekendMode;
    if (
      (!isOfficeWeekdayWork && !isOfficeWeekendPicWork && !isHomeRemoteWork) ||
      screen !== 'PLAYING' ||
      isClockPaused ||
      isOverlayBlockingWorld
    ) {
      return;
    }
    if (!isTeamStageNow) {
      return;
    }

    const limitMinutes = isOvertime ? OVERTIME_END_MINUTES : END_MINUTES;

    const tickInterval = window.setInterval(() => {
      if (isHomeRemoteWork || isOfficeWeekendPicWork) {
        if (
          minutesFromMidnightRef.current < 540 ||
          minutesFromMidnightRef.current >= 1020
        ) {
          return;
        }
      } else if (minutesFromMidnightRef.current >= limitMinutes) {
        return;
      }
      popupTickRef.current += 1;
      const shouldSpawnPopup = popupTickRef.current % 5 === 0;
      const tierDef = getOfficeTierDef(officeTier);

      // Decrement individual NPC motivate cooldowns (0.5s per tick)
      const prevCooldowns = npcBoostCooldownsRef.current;
      let cooldownsChanged = false;
      const nextCooldowns: Record<string, number> = {};
      for (const [id, rem] of Object.entries(prevCooldowns)) {
        if (rem > 0) {
          cooldownsChanged = true;
          const updated = Math.max(0, rem - 0.5);
          if (updated > 0) {
            nextCooldowns[id] = updated;
          }
        }
      }
      if (cooldownsChanged) {
        npcBoostCooldownsRef.current = nextCooldowns;
        setNpcBoostCooldowns(nextCooldowns);
      }

      if (fatigueCooldownRef.current > 0) {
        fatigueCooldownRef.current -= 1;
      } else if (popupTickRef.current % 34 === 0) {
        // Tier 3 Tech Hub HQ (-50%) + hired staff fatigue reduction traits
        const activeList = getWorkingNpcsForStage(
          activeProjectStage,
          hiredStaff
        );
        const staffFatigueReductionPct = activeList.reduce((acc, npcId) => {
          const hired = hiredStaff.find((m) => m.id === npcId);
          if (!hired) return acc;
          return acc + getHiredStaffBonuses(hired).fatigueReductionPct;
        }, 0);
        const baseKendalaChance =
          tierDef.burnoutReductionPct >= 50 ? 0.11 : 0.22;
        const kendalaChance =
          baseKendalaChance *
          Math.max(0.25, 1 - Math.min(75, staffFatigueReductionPct) / 100);
        if (Math.random() < kendalaChance) {
          fatigueCooldownRef.current = 3;
          if (activeList[0]) {
            sceneManagerRef.current?.spawnStatPopup(
              activeList[0],
              'Kendala Ringan!',
              '#f97316'
            );
          }
        }
      }

      setActiveProject((prev) => {
        if (!prev) return prev;
        if (
          prev.stage !== 'DESIGNER_WORK' &&
          prev.stage !== 'DEV_WORK' &&
          prev.stage !== 'QA_WORK'
        ) {
          return prev;
        }

        const triggered = prev.triggeredDecisions ?? [];
        if (
          (prev.stage === 'DESIGNER_WORK' && prev.stageProgress >= 45) ||
          (prev.stage === 'DEV_WORK' && prev.stageProgress >= 25)
        ) {
          if (!triggered.includes('client_revisi_mendadak')) {
            window.setTimeout(() => {
              audioSynth.playUiSelect();
              setActiveDecisionEvent(PM_DECISION_EVENTS.client_revisi_mendadak);
            }, 0);
            return {
              ...prev,
              triggeredDecisions: [...triggered, 'client_revisi_mendadak'],
            };
          }
        }
        if (
          (prev.stage === 'DEV_WORK' && prev.stageProgress >= 70) ||
          (prev.stage === 'QA_WORK' && prev.stageProgress >= 35)
        ) {
          if (!triggered.includes('bug_kritis_jumat')) {
            window.setTimeout(() => {
              audioSynth.playUiSelect();
              setActiveDecisionEvent(PM_DECISION_EVENTS.bug_kritis_jumat);
            }, 0);
            return {
              ...prev,
              triggeredDecisions: [...triggered, 'bug_kritis_jumat'],
            };
          }
        }

        const stageNpcs = getWorkingNpcsForStage(prev.stage, hiredStaff);
        const resourceCount = Math.max(1, stageNpcs.length);
        // Apply NPC Personality Trait speed bonuses (tiered by candidate price)
        const workerSpeedUnits = stageNpcs.reduce((sum, npcId) => {
          if (npcId === 'alya') return sum + 1.15; // Kreatif (+15% UI/UX)
          if (npcId === 'arga') return sum + 1.2; // Cepat (+20% Dev)
          const hired = hiredStaff.find((m) => m.id === npcId);
          if (hired) {
            return sum + 1 + getHiredStaffBonuses(hired).speedBonusRatio;
          }
          return sum + 1;
        }, 0);
        const stageFatigueReductionPct = stageNpcs.reduce((acc, npcId) => {
          const hired = hiredStaff.find((m) => m.id === npcId);
          if (!hired) return acc;
          return acc + getHiredStaffBonuses(hired).fatigueReductionPct;
        }, 0);
        const effectiveUnits = Math.max(1, workerSpeedUnits);
        const tierSpeedMult =
          1 +
          tierDef.speedBonusRatio +
          (hasTeamBriefingBuff ? TEAM_BRIEFING_SPEED_BONUS : 0);
        const fatiguePenalty =
          0.35 *
          Math.max(0.3, 1 - Math.min(70, stageFatigueReductionPct) / 100);
        const fatigueMult =
          fatigueCooldownRef.current > 0 ? 1 - fatiguePenalty : 1;

        // 10 points/sec per active worker weighted by traits
        const workloadDelta =
          NPC_BASE_WORKLOAD_PER_SEC *
          effectiveUnits *
          tierSpeedMult *
          fatigueMult *
          0.5;
        const nextWorkloadDone = Math.min(
          prev.workloadPerStage,
          prev.stageWorkloadDone + workloadDelta
        );
        const nextProg = Math.min(
          100,
          (nextWorkloadDone / Math.max(1, prev.workloadPerStage)) * 100
        );

        if (shouldSpawnPopup && nextProg < 100) {
          const popupLabel =
            prev.stage === 'DESIGNER_WORK'
              ? '+Desain'
              : prev.stage === 'DEV_WORK'
                ? '+Kode'
                : '+Kualitas';
          const popupColor =
            prev.stage === 'DESIGNER_WORK'
              ? '#f472b6'
              : prev.stage === 'DEV_WORK'
                ? '#38bdf8'
                : '#10b981';
          for (const workerId of stageNpcs) {
            sceneManagerRef.current?.spawnStatPopup(
              workerId,
              popupLabel,
              popupColor
            );
          }
        }

        const nextDesignScore =
          shouldSpawnPopup && prev.stage === 'DESIGNER_WORK'
            ? prev.designScore + 3 * resourceCount
            : prev.designScore;
        const nextCodeScore =
          shouldSpawnPopup && prev.stage === 'DEV_WORK'
            ? prev.codeScore + 3 * resourceCount
            : prev.codeScore;
        const nextQaScore =
          shouldSpawnPopup && prev.stage === 'QA_WORK'
            ? prev.qaScore + 3 * resourceCount
            : prev.qaScore;

        if (nextProg >= 100) {
          const lockKey = `${prev.contractId}:${prev.stage}`;
          if (relayTransitionLockRef.current !== lockKey) {
            relayTransitionLockRef.current = lockKey;
            fatigueCooldownRef.current = 0;
            npcBoostCooldownsRef.current = {};
            window.setTimeout(() => setNpcBoostCooldowns({}), 0);

            if (prev.stage === 'DESIGNER_WORK') {
              const designQualityBonus = getStageHiredQualityBonus(
                'DESIGNER_WORK',
                hiredStaff
              );
              const designQualityAfterTrait = Math.max(
                0,
                Math.min(100, (prev.qualityScore ?? 80) + designQualityBonus)
              );
              const needsMidSprint =
                (prev.scale === 'Menengah' || prev.scale === 'Besar') &&
                !prev.midSprintCompleted;
              if (needsMidSprint) {
                window.setTimeout(
                  () =>
                    triggerStageRelayTransition(
                      'DESIGNER_WORK',
                      undefined,
                      prev.contractId
                    ),
                  0
                );

                return {
                  ...prev,
                  stage: 'DESIGNER_TO_PM',
                  stageProgress: 100,
                  stageWorkloadDone: prev.workloadPerStage,
                  qualityScore: designQualityAfterTrait,
                  designScore:
                    nextDesignScore + 6 + Math.round(designQualityBonus * 0.4),
                };
              }

              window.setTimeout(
                () => triggerStageRelayTransition('DESIGNER_WORK'),
                0
              );

              return {
                ...prev,
                stage: 'DESIGNER_TO_DEV',
                stageProgress: 100,
                stageWorkloadDone: prev.workloadPerStage,
                qualityScore: designQualityAfterTrait,
                designScore:
                  nextDesignScore + 6 + Math.round(designQualityBonus * 0.4),
              };
            }

            if (prev.stage === 'DEV_WORK') {
              const devQualityBonus = getStageHiredQualityBonus(
                'DEV_WORK',
                hiredStaff
              );
              // Arga trait Cepat: -10% Kualitas saat tahap Dev selesai (+ bonus kualitas staf Dev)
              const devQualityAfterTrait = Math.max(
                0,
                Math.min(100, (prev.qualityScore ?? 80) - 10 + devQualityBonus)
              );
              window.setTimeout(
                () => triggerStageRelayTransition('DEV_WORK'),
                0
              );

              return {
                ...prev,
                stage: 'DEV_TO_QA',
                stageProgress: 100,
                stageWorkloadDone: prev.workloadPerStage,
                qualityScore: devQualityAfterTrait,
                codeScore: nextCodeScore + 6 + Math.round(devQualityBonus * 0.4),
              };
            }

            if (prev.stage === 'QA_WORK') {
              const qaQualityBonus = getStageHiredQualityBonus(
                'QA_WORK',
                hiredStaff
              );
              // Naya trait Teliti: +20% Kualitas QA saat tahap QA selesai (+ bonus kualitas staf QA)
              const qaQualityAfterTrait = Math.max(
                0,
                Math.min(100, (prev.qualityScore ?? 80) + 20 + qaQualityBonus)
              );
              const snapshot: ActiveProjectState = {
                ...prev,
                stage: 'QA_TO_PM',
                stageProgress: 100,
                stageWorkloadDone: prev.workloadPerStage,
                qualityScore: qaQualityAfterTrait,
                qaScore: nextQaScore + 6 + Math.round(qaQualityBonus * 0.4),
              };

              window.setTimeout(
                () => triggerStageRelayTransition('QA_WORK', snapshot),
                0
              );

              return snapshot;
            }
          }
        }

        return {
          ...prev,
          stageWorkloadDone: nextWorkloadDone,
          stageProgress: nextProg,
          designScore: nextDesignScore,
          codeScore: nextCodeScore,
          qaScore: nextQaScore,
        };
      });
    }, 500);

    return () => window.clearInterval(tickInterval);
  }, [
    activeProjectContractId,
    activeProjectStage,
    activeScene,
    hasTeamBriefingBuff,
    hiredStaff,
    homeTier,
    isClockPaused,
    isOvertime,
    isOverlayBlockingWorld,
    isWeekendMode,
    officeTier,
    screen,
    triggerStageRelayTransition,
  ]);

  // Pipeline safety watch: ensure transitional *_TO_* relays and PM_TASKS/PM_MID_SPRINT never soft-lock
  useEffect(() => {
    if (!activeProject) return;

    if (
      activeProject.stage === 'PM_TASKS' ||
      activeProject.stage === 'PM_MID_SPRINT'
    ) {
      if (tasks.length === 0) {
        if (activeProject.stage === 'PM_MID_SPRINT') {
          setTasks(generateMidSprintPmTasks(activeProject.contractId));
        } else {
          const matchedContract = PROJECT_CONTRACTS.find(
            (c) => c.id === activeProject.contractId
          );
          if (matchedContract) {
            setTasks(generateProjectPmTasks(matchedContract));
          }
        }
        return;
      }
      if (tasks.every((t) => t.status === 'completed')) {
        if (activeProject.stage === 'PM_TASKS') {
          setActiveProject((curr) =>
            curr && curr.stage === 'PM_TASKS'
              ? {
                  ...curr,
                  stage: 'DESIGNER_WORK',
                  stageProgress: 0,
                  stageWorkloadDone: 0,
                }
              : curr
          );
        } else {
          setActiveProject((curr) =>
            curr && curr.stage === 'PM_MID_SPRINT'
              ? {
                  ...curr,
                  stage: 'DEV_WORK',
                  stageProgress: 0,
                  stageWorkloadDone: 0,
                  midSprintCompleted: true,
                }
              : curr
          );
        }
      }
      return;
    }

    const isTransitionalStage =
      activeProject.stage === 'PM_TO_DESIGNER' ||
      activeProject.stage === 'DESIGNER_TO_PM' ||
      activeProject.stage === 'DESIGNER_TO_DEV' ||
      activeProject.stage === 'PM_TO_DEV' ||
      activeProject.stage === 'DEV_TO_QA' ||
      activeProject.stage === 'QA_TO_PM';

    if (!isTransitionalStage) return;

    const delayMs =
      activeScene !== 'OFFICE' || !sceneManagerRef.current ? 150 : 8500;

    const recoveryTimer = window.setTimeout(() => {
      const curr = activeProjectRef.current;
      if (!curr) return;

      if (curr.stage === 'PM_TO_DESIGNER') {
        setActiveProject((prev) =>
          prev && prev.stage === 'PM_TO_DESIGNER'
            ? {
                ...prev,
                stage: 'DESIGNER_WORK',
                stageProgress: 0,
                stageWorkloadDone: 0,
              }
            : prev
        );
      } else if (curr.stage === 'DESIGNER_TO_PM') {
        setTasks(generateMidSprintPmTasks(curr.contractId));
        setActiveProject((prev) =>
          prev && prev.stage === 'DESIGNER_TO_PM'
            ? {
                ...prev,
                stage: 'PM_MID_SPRINT',
                stageProgress: 0,
                stageWorkloadDone: 0,
              }
            : prev
        );
      } else if (
        curr.stage === 'DESIGNER_TO_DEV' ||
        curr.stage === 'PM_TO_DEV'
      ) {
        const expectedStage = curr.stage;
        setActiveProject((prev) =>
          prev && prev.stage === expectedStage
            ? {
                ...prev,
                stage: 'DEV_WORK',
                stageProgress: 0,
                stageWorkloadDone: 0,
                midSprintCompleted:
                  expectedStage === 'PM_TO_DEV'
                    ? true
                    : prev.midSprintCompleted,
              }
            : prev
        );
      } else if (curr.stage === 'DEV_TO_QA') {
        setActiveProject((prev) =>
          prev && prev.stage === 'DEV_TO_QA'
            ? {
                ...prev,
                stage: 'QA_WORK',
                stageProgress: 0,
                stageWorkloadDone: 0,
              }
            : prev
        );
      } else if (curr.stage === 'QA_TO_PM') {
        completeAndReleaseProjectRef.current(curr);
      }
    }, delayMs);

    return () => window.clearTimeout(recoveryTimer);
  }, [activeProject, activeScene, tasks]);

  // PMO & Random Client Visit Intake in OFFICE (Weekday 09:00–16:00 when no activeProject)
  const assignPmoClientProjectRef = useRef<() => void>(() => {});
  assignPmoClientProjectRef.current = () => {
    if (activeProjectRef.current) return;
    const eligibleContracts = PROJECT_CONTRACTS.filter(
      (c) => reputation >= (c.minReputation ?? 0)
    );
    const pool =
      eligibleContracts.length > 0 ? eligibleContracts : PROJECT_CONTRACTS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (!picked) return;
    const adjustedPayout = Math.round(picked.payout * contractPayoutMultiplier);
    const newTasks = generateProjectPmTasks(picked);
    const newProj: ActiveProjectState = {
      contractId: picked.id,
      title: picked.title,
      clientName: picked.clientName,
      scale: picked.scale,
      payout: adjustedPayout,
      deadlineDays: picked.deadlineDays,
      startDay: dayNumber,
      workloadPerStage: picked.workloadPerStage,
      stageWorkloadDone: 0,
      stage: 'PM_TASKS',
      stageProgress: 0,
      qualityScore: 80,
      triggeredDecisions: [],
      pmScore: 0,
      designScore: 0,
      codeScore: 0,
      qaScore: 0,
      boostCount: 0,
      midSprintCompleted: false,
    };

    relayTransitionLockRef.current = null;
    npcBoostCooldownsRef.current = {};
    setNpcBoostCooldowns({});
    setActiveProject(newProj);
    setTasks(newTasks);
    setProjectCompletion(null);

    audioSynth.playClockIn();
    pushToast(
      'Proyek Baru dari Client Diterima via PMO!',
      `${picked.title} (${picked.clientName}) · Kontrak ${formatRupiah(adjustedPayout)}`,
      'money'
    );
    showBanner(
      `Clara (PMO) menyerahkan kontrak "${picked.title}" dari ${picked.clientName}! Klik Meja PM untuk mulai.`
    );
  };

  useEffect(() => {
    if (activeScene !== 'OFFICE' || activeProject !== null) {
      pmoVisitElapsedRef.current = 0;
      return;
    }
    if (
      screen !== 'PLAYING' ||
      isWeekendMode ||
      isClockPaused ||
      isOverlayBlockingWorld
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      if (activeProjectRef.current) return;
      const mins = minutesFromMidnightRef.current;
      if (mins < 540 || mins > 960) return;
      const mgr = sceneManagerRef.current;
      if (!mgr || mgr.isPmoClientVisitActive()) return;

      pmoVisitElapsedRef.current += 2000;
      if (pmoVisitElapsedRef.current >= pmoVisitTargetWaitRef.current) {
        pmoVisitElapsedRef.current = 0;
        pmoVisitTargetWaitRef.current = 12000 + Math.random() * 6000;
        const started = mgr.startPmoClientVisit(() => {
          assignPmoClientProjectRef.current();
        });
        if (started) {
          audioSynth.playUiSelect();
          showBanner(
            officeTier >= 2
              ? 'Tamu Client datang! Clara (PMO) mengantar ke Ruang Meeting Kaca untuk briefing duduk bersama.'
              : 'Tamu Client datang! Clara (PMO) mengantar ke Meja Kolaborasi untuk briefing duduk bersama.'
          );
        }
      }
    }, 2000);

    return () => window.clearInterval(timer);
  }, [
    activeProject,
    activeScene,
    isClockPaused,
    isOverlayBlockingWorld,
    isWeekendMode,
    officeTier,
    screen,
    showBanner,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'F9') {
        e.preventDefault();
        setIsDebugUnlocked((prev) => {
          const next = !prev;
          audioSynth.playUiSelect();
          showBanner(
            next
              ? 'Mode Debug Pengujian diaktifkan (F9).'
              : 'Mode Debug Pengujian disembunyikan.'
          );
          return next;
        });
        return;
      }

      if (e.code === 'KeyM') {
        setIsMuted((prev) => {
          const next = !prev;
          audioSynth.setMuted(next);
          return next;
        });
        return;
      }

      if (isPanduanOpen && e.code === 'Escape') {
        setIsPanduanOpen(false);
        return;
      }

      if (isCareerModalOpen && e.code === 'Escape') {
        setIsCareerModalOpen(false);
        return;
      }

      if (isReputationModalOpen && e.code === 'Escape') {
        setIsReputationModalOpen(false);
        return;
      }

      if (screen === 'COMMUTE_SELECT' && e.code === 'Escape') {
        setScreen('PLAYING');
        return;
      }

      if (screen === 'COMMUTE_HOME' && returnCommuteCanCancel && e.code === 'Escape') {
        setIsClockPaused(false);
        setScreen('PLAYING');
        return;
      }

      if (
        (screen === 'KITCHEN_MENU' ||
          screen === 'WARUNG_MENU' ||
          screen === 'WARTEG_MENU' ||
          screen === 'SWALAYAN_MENU') &&
        e.code === 'Escape'
      ) {
        setScreen('PLAYING');
        return;
      }

      if (screen === 'CITIZEN_DIALOG' && e.code === 'Escape') {
        setActiveCitizenDialog(null);
        setScreen('PLAYING');
        return;
      }

      if (screen === 'PROJECT_SELECT' && e.code === 'Escape') {
        setScreen('PLAYING');
        return;
      }

      if (screen === 'PUZZLE' && e.code === 'Escape') {
        setActivePuzzleTask(null);
        setScreen('PLAYING');
        return;
      }

      if (screen === 'SHOP' && e.code === 'Escape') {
        setScreen(shopReturnScreen);
        return;
      }

      if (
        screen === 'PLAYING' &&
        !isOverlayBlockingWorld &&
        !isSleepingFade &&
        e.code === 'KeyE'
      ) {
        const nearest =
          activeScene === 'HOME'
            ? homeManagerRef.current?.getCurrentNearest()
            : activeScene === 'NEIGHBORHOOD'
              ? neighborhoodManagerRef.current?.getCurrentNearest()
              : activeScene === 'PUBLIC_SPACE'
                ? publicSpaceManagerRef.current?.getCurrentNearest()
                : sceneManagerRef.current?.getCurrentNearest();
        if (nearest) {
          handleInteractRef.current(nearest);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeScene,
    isCareerModalOpen,
    isOverlayBlockingWorld,
    isPanduanOpen,
    isReputationModalOpen,
    isSleepingFade,
    returnCommuteCanCancel,
    screen,
    shopReturnScreen,
    showBanner,
  ]);

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      audioSynth.setMuted(next);
      return next;
    });
  };

  // Start from Title Screen into active scene (New Game spawns at HOME 06:30)
  const handleStartFromTitle = () => {
    const cal = getCalendarInfo(dayNumber);
    audioSynth.playClockIn();
    setIsClockPaused(false);
    setScreen('PLAYING');

    if (activeScene === 'HOME') {
      homeManagerRef.current?.setMode('playing');
      homeManagerRef.current?.resetCamera();
      showBanner(
        `${cal.calendarLabel} (${formatGameClock(minutesFromMidnight)}) · Mandi & sarapan di Kos, lalu keluar ke Lingkungan Rumah!`
      );
      return;
    }

    if (activeScene === 'NEIGHBORHOOD') {
      neighborhoodManagerRef.current?.setMode('playing');
      neighborhoodManagerRef.current?.resetCamera();
      showBanner(
        `${cal.calendarLabel} (${formatGameClock(minutesFromMidnight)}) · Jelajahi Teras, Warung, Halte ke Kantor, atau Ruang Publik.`
      );
      return;
    }

    if (activeScene === 'PUBLIC_SPACE') {
      publicSpaceManagerRef.current?.setMode('playing');
      publicSpaceManagerRef.current?.resetCamera();
      showBanner(
        `${cal.calendarLabel} (${formatGameClock(minutesFromMidnight)}) · Nikmati Taman Kota, Olahraga, Warteg, dan Swalayan.`
      );
      return;
    }

    sceneManagerRef.current?.setMode('playing');
    sceneManagerRef.current?.resetCamera();
    showBanner(
      `${cal.calendarLabel} (${formatGameClock(minutesFromMidnight)}) · Melanjutkan kerja di kantor.`
    );
  };

  // Kitchen actions: Cook & Eat (+20 mins, -1 stock, +45% hunger, +15% energy) & Buy Groceries
  const handleCookAndEat = () => {
    if (groceryStock <= 0) {
      audioSynth.playUiSelect();
      showBanner('Stok bahan masak habis! Pesan bahan masak terlebih dahulu.');
      return;
    }

    setGroceryStock((s) => Math.max(0, s - 1));
    setHunger((h) => Math.min(100, h + HUNGER_COOK_RESTORE));
    setEnergy((e) => Math.min(100, e + COOK_ENERGY_RESTORE));
    applyHygieneDecay(COOK_DURATION_MIN, false);
    setMinutesFromMidnight((prev) =>
      Math.min(HOME_MAX_MINUTES, prev + COOK_DURATION_MIN)
    );
    setScreen('PLAYING');

    audioSynth.playClockIn();
    homeManagerRef.current?.triggerKitchenEffect();
    homeManagerRef.current?.spawnStatPopup(
      `+${HUNGER_COOK_RESTORE}% Kenyang · +${COOK_ENERGY_RESTORE}% Energi`,
      '#fbbf24'
    );
    pushToast(
      'Masak & Makan Selesai!',
      `+${HUNGER_COOK_RESTORE}% Kenyang · +${COOK_ENERGY_RESTORE}% Energi (+${COOK_DURATION_MIN} Menit)`,
      'coffee'
    );
    showBanner(
      `Menyantap masakan rumah (+${HUNGER_COOK_RESTORE}% Kenyang, +${COOK_ENERGY_RESTORE}% Energi).`
    );
  };

  const handleBuyGroceries = () => {
    if (personalWallet < GROCERY_PACK_PRICE_RP) {
      audioSynth.playUiSelect();
      pushToast(
        'Dompet Pribadi Kurang',
        `Butuh ${formatRupiah(GROCERY_PACK_PRICE_RP)} untuk memesan bahan masak.`,
        'warning'
      );
      return;
    }

    setPersonalWallet((w) => w - GROCERY_PACK_PRICE_RP);
    setGroceryStock((s) => s + GROCERY_PACK_PORTIONS);
    audioSynth.playMoneyEarned();
    pushToast(
      `+${GROCERY_PACK_PORTIONS} Porsi Bahan Masak`,
      `Dibayar ${formatRupiah(GROCERY_PACK_PRICE_RP)} dari Dompet Pribadi`,
      'money'
    );
  };

  // Outdoor shops (Warung Kelontong, Kantin/Warteg, Swalayan) purchase via Dompet Pribadi
  const handleBuyOutdoorItem = (item: OutdoorShopItem) => {
    if (personalWallet < item.price) {
      audioSynth.playUiSelect();
      pushToast(
        'Dompet Pribadi Kurang',
        `Butuh ${formatRupiah(item.price)} untuk membeli ${item.name}.`,
        'warning'
      );
      return;
    }

    setPersonalWallet((w) => Math.max(0, w - item.price));
    if (item.groceryPortions) {
      setGroceryStock((s) => s + item.groceryPortions!);
    }
    if (item.energyDelta) {
      setEnergy((e) => Math.max(0, Math.min(100, e + item.energyDelta!)));
    }
    if (item.hungerDelta) {
      setHunger((h) => Math.max(0, Math.min(100, h + item.hungerDelta!)));
    }
    if (item.stressDelta) {
      setStress((s) => Math.max(0, Math.min(100, s + item.stressDelta!)));
    }
    if (item.durationMinutes) {
      applyHygieneDecay(
        item.durationMinutes,
        activeScene === 'PUBLIC_SPACE'
      );
      setMinutesFromMidnight((prev) =>
        Math.min(HOME_MAX_MINUTES, prev + item.durationMinutes!)
      );
    }

    audioSynth.playMoneyEarned();
    const popupLabel = item.badgeText ?? item.name;
    neighborhoodManagerRef.current?.spawnStatPopup(popupLabel, '#34d399');
    publicSpaceManagerRef.current?.spawnStatPopup(popupLabel, '#34d399');
    pushToast(
      `${item.name} Dibeli!`,
      `${item.badgeText ?? ''} · Dibayar ${formatRupiah(item.price)}`.trim(),
      'money'
    );
    showBanner(`Membeli ${item.name} (${item.badgeText ?? formatRupiah(item.price)}).`);
  };

  const handleCompleteJoggingMiniGame = (hits: number) => {
    const isPerfect = hits >= 4;
    const isGood = hits >= 1 && hits < 4;
    const stressRelief = isPerfect
      ? JOGGING_PERFECT_STRESS_RELIEF
      : isGood
        ? JOGGING_GOOD_STRESS_RELIEF
        : JOGGING_BASE_STRESS_RELIEF;
    const earnedBuffPct = isPerfect
      ? JOGGING_PERFECT_BUFF_PCT
      : isGood
        ? JOGGING_GOOD_BUFF_PCT
        : 0;

    publicSpaceManagerRef.current?.stopJoggingAnimation();
    applyHygieneDecay(JOGGING_DURATION_MIN, true);
    setMinutesFromMidnight((prev) =>
      Math.min(HOME_MAX_MINUTES, prev + JOGGING_DURATION_MIN)
    );
    setStress((prev) => Math.max(0, prev - stressRelief));
    setHunger((prev) => Math.max(0, prev - JOGGING_HUNGER_COST));
    if (earnedBuffPct > 0) {
      setSportBuffPct((prev) => Math.max(prev, earnedBuffPct));
    }
    setScreen('PLAYING');

    audioSynth.playClockIn();
    const popupText =
      earnedBuffPct > 0
        ? `-${stressRelief}% Stress · Bugar +${earnedBuffPct}%`
        : `-${stressRelief}% Stress`;
    publicSpaceManagerRef.current?.spawnStatPopup(popupText, '#38bdf8');

    const titleText = isPerfect
      ? `Jogging Sempurna! (+${JOGGING_DURATION_MIN} Menit)`
      : isGood
        ? `Jogging Cukup Baik (+${JOGGING_DURATION_MIN} Menit)`
        : `Jogging Santai (+${JOGGING_DURATION_MIN} Menit)`;
    const subtitleText =
      earnedBuffPct > 0
        ? `-${stressRelief}% Stress · -${JOGGING_HUNGER_COST}% Kenyang · Buff Bugar (+${earnedBuffPct}% Efisiensi Energi)`
        : `-${stressRelief}% Stress · -${JOGGING_HUNGER_COST}% Kenyang`;

    pushToast(titleText, subtitleText, 'coffee');
    showBanner(
      earnedBuffPct > 0
        ? `Jogging selesai (${hits}/5 tepat)! Stress -${stressRelief}% dan Buff Bugar +${earnedBuffPct}% aktif.`
        : `Jogging santai selesai! Stress -${stressRelief}%.`
    );
  };

  // Depart from Neighborhood Halte -> Add travel duration continuously -> Transition to OFFICE scene
  const handleSelectCommute = (option: CommuteOptionId) => {
    const cal = getCalendarInfo(dayNumber);
    let fare = 0;
    let travelMinutes = OJEK_COMMUTE_MIN;
    let wasTraffic = false;

    if (option === 'angkot') {
      if (personalWallet < ANGKOT_FARE_RP) return;
      fare = ANGKOT_FARE_RP;
      wasTraffic = Math.random() < ANGKOT_DELAY_CHANCE;
      travelMinutes = wasTraffic ? ANGKOT_COMMUTE_DELAY_MIN : ANGKOT_COMMUTE_MIN;
    } else if (option === 'ojek') {
      if (personalWallet < OJEK_FARE_RP) return;
      fare = OJEK_FARE_RP;
      travelMinutes = OJEK_COMMUTE_MIN;
    } else {
      fare = 0;
      travelMinutes = WALK_COMMUTE_MIN;
    }

    const arrivalMinutes = Math.min(
      HOME_MAX_MINUTES,
      minutesFromMidnight + travelMinutes
    );
    const arrivalClock = formatGameClock(arrivalMinutes);
    const isLateWeekday = !cal.isWeekend && arrivalMinutes > START_MINUTES;
    const repPenalty = isLateWeekday ? LATE_ARRIVAL_REP_PENALTY : 0;

    if (fare > 0) {
      setPersonalWallet((w) => Math.max(0, w - fare));
    }

    if (repPenalty > 0) {
      const nextRep = Math.max(0, reputation - repPenalty);
      setReputation(nextRep);
      const modeLabel =
        option === 'ojek'
          ? 'Ojek Online'
          : option === 'angkot'
            ? wasTraffic
              ? 'Angkot/KRL (terjebak macet)'
              : 'Angkot/KRL'
            : 'berjalan kaki';
      setReputationLogs((prev) => [
        ...prev,
        {
          dayNumber,
          tasksCompleted: tasks.filter((t) => t.status === 'completed').length,
          totalTasks: tasks.length,
          delta: -repPenalty,
          reason: `Terlambat tiba di kantor (${arrivalClock}, melewati 09:00) naik ${modeLabel} (-${repPenalty}%)`,
          resultingReputation: nextRep,
        },
      ]);
    }

    npcBoostCooldownsRef.current = {};
    setNpcBoostCooldowns({});
    applyHygieneDecay(travelMinutes, false);
    setMinutesFromMidnight(arrivalMinutes);
    setIsOvertime(false);
    setIsWeekendOvertime(cal.isWeekend);
    setIsClockPaused(false);
    setFreeCoffeeUsedToday(false);
    setContractsCompletedToday(0);
    setOfficeEarningsToday(0);
    setPersonalEarningsToday(0);
    setDaySummary(null);
    setIsTasksDrawerOpen(false);
    setIsReputationModalOpen(false);
    officeArrivalCommuteRef.current = true;
    setActiveScene('OFFICE');
    setScreen('PLAYING');

    audioSynth.playClockIn();
    if (isLateWeekday) {
      pushToast(
        `Terlambat Masuk Kantor! (${arrivalClock})`,
        option === 'walk'
          ? `Jalan kaki (+${travelMinutes} mnt) melewati 09:00 · Reputasi -${repPenalty}%`
          : option === 'angkot' && wasTraffic
            ? `Macet naik Angkot/KRL (+${travelMinutes} mnt) · Reputasi -${repPenalty}%`
            : `Tiba melewati pukul 09:00 (+${travelMinutes} mnt) · Reputasi -${repPenalty}%`,
        'warning'
      );
    } else {
      pushToast(
        `Tiba di Kantor (${arrivalClock})`,
        option === 'ojek'
          ? `Naik Ojek Online (+${travelMinutes} mnt · ${formatRupiah(fare)}) · Tepat Waktu!`
          : option === 'angkot'
            ? `Naik Angkot/KRL (+${travelMinutes} mnt · ${formatRupiah(fare)}) · Lancar!`
            : `Jalan kaki (+${travelMinutes} mnt) · Tiba tepat waktu!`,
        'money'
      );
    }
  };

  // Trigger PM walk to 3D office exit door -> open "Pilih Transportasi Pulang" modal
  const startWalkToDoorForCommuteHome = ({
    recordEarlyLeaveReputation = false,
  }: {
    recordEarlyLeaveReputation?: boolean;
  } = {}) => {
    if (recordEarlyLeaveReputation) {
      const cal = getCalendarInfo(dayNumber);
      const completedCount = tasks.filter((t) => t.status === 'completed').length;
      const repDelta = 0;
      const nextRep = reputation;
      setReputationLogs((prev) => [
        ...prev,
        {
          dayNumber,
          tasksCompleted: completedCount,
          totalTasks: tasks.length,
          delta: repDelta,
          reason: activeProject
            ? `Pulang tepat waktu 17:00 · Proyek "${activeProject.title}" lanjut esok hari`
            : `${contractsCompletedToday} proyek tuntas hari ini (reputasi terjaga)`,
          resultingReputation: nextRep,
        },
      ]);
      if (cal.isFriday) {
        pushToast(
          `Ringkasan Minggu ke-${cal.weekNumber}`,
          `${weeklyProjectsCompleted} proyek tuntas · Kas +${formatRupiah(weeklyOfficeEarnings)}`,
          'money'
        );
      }
    }

    audioSynth.playUiSelect();
    setDaySummary(null);
    setActivePuzzleTask(null);
    setIsTasksDrawerOpen(false);
    setIsReputationModalOpen(false);
    setHoveredWorldTarget(null);
    setReturnCommuteCanCancel(false);
    setIsClockPaused(true);
    setIsCommuting(false);
    setIsExitingToDoor(true);
    setScreen('PLAYING');
    showBanner('Kevin berjalan menuju Pintu Keluar Kantor...');

    const mgr = sceneManagerRef.current;
    if (!mgr) {
      setIsExitingToDoor(false);
      setScreen('COMMUTE_HOME');
      return;
    }
    mgr.walkToOfficeExitDoor(() => {
      setIsExitingToDoor(false);
      setScreen('COMMUTE_HOME');
    });
  };

  // Complete return-home transportation -> Transition to HOME in evening/current lighting
  const handleSelectReturnCommute = (option: CommuteOptionId) => {
    let fare = 0;
    let travelMinutes = RETURN_OJEK_MIN;
    let energyDrain = 0;
    let wasTraffic = false;

    if (option === 'angkot') {
      if (personalWallet < RETURN_ANGKOT_FARE_RP) return;
      fare = RETURN_ANGKOT_FARE_RP;
      wasTraffic = Math.random() < RETURN_ANGKOT_TRAFFIC_CHANCE;
      travelMinutes = wasTraffic ? RETURN_ANGKOT_TRAFFIC_MIN : RETURN_ANGKOT_MIN;
      energyDrain = RETURN_ANGKOT_ENERGY_COST;
    } else if (option === 'ojek') {
      if (personalWallet < RETURN_OJEK_FARE_RP) return;
      fare = RETURN_OJEK_FARE_RP;
      travelMinutes = RETURN_OJEK_MIN;
      energyDrain = 0;
    } else {
      fare = 0;
      travelMinutes = RETURN_WALK_MIN;
      energyDrain = RETURN_WALK_ENERGY_COST;
    }

    const arrivalMinutes = Math.min(
      HOME_MAX_MINUTES,
      minutesFromMidnight + travelMinutes
    );

    if (fare > 0) {
      setPersonalWallet((w) => Math.max(0, w - fare));
    }
    if (energyDrain > 0) {
      setEnergy((e) => Math.max(0, e - energyDrain));
    }

    neighborhoodSpawnPointRef.current = 'bus_stop';
    setIsOvertime(false);
    setIsWeekendOvertime(false);
    setIsClockPaused(false);
    setReturnCommuteCanCancel(false);
    setDaySummary(null);
    setActivePuzzleTask(null);
    setIsTasksDrawerOpen(false);
    setIsReputationModalOpen(false);
    setHoveredWorldTarget(null);
    applyHygieneDecay(travelMinutes, false);
    setMinutesFromMidnight(arrivalMinutes);
    setActiveScene('NEIGHBORHOOD');
    setScreen('PLAYING');

    audioSynth.playClockOut();
    if (option === 'ojek') {
      pushToast(
        `Tiba di Halte Lingkungan (${formatGameClock(arrivalMinutes)})`,
        `Naik Ojek Online (${formatRupiah(fare)}) · Cepat & tanpa lelah`,
        'coffee'
      );
    } else if (option === 'angkot') {
      pushToast(
        `Tiba di Halte Lingkungan (${formatGameClock(arrivalMinutes)})`,
        wasTraffic
          ? `Naik Angkot/KRL terkena macet · -${energyDrain}% Energi`
          : `Naik Angkot/KRL (${formatRupiah(fare)}) · -${energyDrain}% Energi`,
        wasTraffic ? 'warning' : 'coffee'
      );
    } else {
      pushToast(
        `Tiba di Halte Lingkungan (${formatGameClock(arrivalMinutes)})`,
        `Jalan kaki pulang · -${energyDrain}% Energi`,
        'warning'
      );
    }
    showBanner(
      `Tiba di Halte Lingkungan Rumah (${formatGameClock(arrivalMinutes)}). Masuk ke Rumah, belanja ke Warung, atau santai di Ruang Publik!`
    );
  };

  // Legacy weekend modal fallback handlers (kept compatible)
  const startWorkdayShift = (targetDay: number, startingEnergy: number) => {
    const cal = getCalendarInfo(targetDay);
    const isStartingNewWeek = targetDay > 1 && cal.dayOfWeekIndex === 0;
    if (isStartingNewWeek) {
      setWeeklyProjectsCompleted(0);
      setWeeklyOfficeEarnings(0);
      setWeeklyPersonalEarnings(0);
      setWeeklyRevenueItems([]);
    }
    setDayNumber(targetDay);
    setMinutesFromMidnight(HOME_WAKE_MINUTES);
    setEnergy(startingEnergy);
    setIsOvertime(false);
    setIsWeekendOvertime(false);
    setDaySummary(null);
    homeSpawnPointRef.current = 'bed';
    setActiveScene('HOME');
    setScreen('PLAYING');
  };

  const handleWeekendRestAtHome = () => {
    audioSynth.playClockIn();
    const nextDay = dayNumber + 1;
    const nextCal = getCalendarInfo(nextDay);
    pushToast(
      'Istirahat Akhir Pekan',
      `Energi pulih 100%! Menuju ${nextCal.calendarLabel}`,
      'coffee'
    );
    startWorkdayShift(nextDay, 100);
  };

  const handleEnterWeekendOvertime = () => {
    setIsWeekendOvertime(true);
    setIsOvertime(false);
    setActiveScene('OFFICE');
    setScreen('PLAYING');
    officeArrivalCommuteRef.current = true;
  };

  // Accept a new project contract (strictly blocked while another project is still active)
  const handleAcceptProject = (contract: ProjectContract) => {
    if (activeProject) {
      audioSynth.playUiSelect();
      pushToast(
        'Proyek Aktif Berjalan',
        'Selesaikan proyek aktif saat ini terlebih dahulu sebelum mengambil proyek baru!',
        'warning'
      );
      showBanner(
        'Selesaikan proyek aktif saat ini terlebih dahulu sebelum mengambil proyek baru!'
      );
      setScreen('PLAYING');
      return;
    }
    if (reputation < (contract.minReputation ?? 0)) {
      showBanner(`Kontrak ini membutuhkan Reputasi Studio minimal ${contract.minReputation}%!`);
      return;
    }
    const adjustedPayout = Math.round(contract.payout * contractPayoutMultiplier);
    const newTasks = generateProjectPmTasks(contract);
    const newProj: ActiveProjectState = {
      contractId: contract.id,
      title: contract.title,
      clientName: contract.clientName,
      scale: contract.scale,
      payout: adjustedPayout,
      deadlineDays: contract.deadlineDays,
      startDay: dayNumber,
      workloadPerStage: contract.workloadPerStage,
      stageWorkloadDone: 0,
      stage: 'PM_TASKS',
      stageProgress: 0,
      qualityScore: 80,
      triggeredDecisions: [],
      pmScore: 0,
      designScore: 0,
      codeScore: 0,
      qaScore: 0,
      boostCount: 0,
      midSprintCompleted: false,
    };

    sceneManagerRef.current?.cancelPmoClientVisit();
    sceneManagerRef.current?.cancelAllRelays();
    relayTransitionLockRef.current = null;
    npcBoostCooldownsRef.current = {};
    setNpcBoostCooldowns({});
    setActiveProject(newProj);
    setTasks(newTasks);
    setProjectCompletion(null);
    setActiveDecisionEvent(null);
    setIsTasksDrawerOpen(false);
    setScreen('PLAYING');

    audioSynth.playClockIn();
    pushToast(
      'Kontrak Proyek Diterima!',
      `${contract.title} · Kontrak ${formatRupiah(adjustedPayout)}`,
      'money'
    );
    showBanner(
      `Proyek "${contract.title}" aktif! Klik Meja PM atau tombol Tugas di kiri bawah untuk memulai.`
    );
  };

  // Puzzle completion: duplicate-reward guard, consume energy, award tier-based fee + speed bonus to Dompet Pribadi
  const handlePuzzleComplete = (
    taskId: string,
    movesUsed: number,
    elapsedSeconds: number
  ) => {
    const completedTask = tasks.find((t) => t.id === taskId);
    if (!completedTask || completedTask.status === 'completed') {
      return;
    }

    const pmTaskPoints =
      Math.max(8, 22 - Math.floor(movesUsed / 4)) + (hasDeskDecor ? 3 : 0);
    const inOvertimeShift = isOvertime || isWeekendOvertime;
    const payout = calculateTaskPayout(
      activeProject?.scale ?? 'Kecil',
      elapsedSeconds,
      inOvertimeShift,
      {
        feeBonusRatio: totalTaskFeeBonusRatio,
        speedLimitMultiplier,
      }
    );
    const taskFeeRp = payout.totalRp;
    const cleanMovesThreshold = payout.config.gridSize * payout.config.gridSize * 1.5;
    const puzzleQualityGain = movesUsed <= cleanMovesThreshold ? 3 : 1;

    const updatedTasks: DailyTask[] = tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status: 'completed' as const,
            movesUsed,
            durationSeconds: elapsedSeconds,
            speedBonusAmount: payout.speedBonusRp,
            earnedAmount: taskFeeRp,
            completedInOvertime: inOvertimeShift,
          }
        : t
    );

    const rawStressGain = inOvertimeShift
      ? OVERTIME_TASK_STRESS_GAIN
      : TASK_STRESS_GAIN;
    const stressGain = Math.max(1, Math.round(rawStressGain * tahanBantingMult));
    setEnergy((prev) => Math.max(0, prev - taskEnergyCost));
    setHunger((prev) => Math.max(0, prev - 4));
    setStress((prev) => Math.min(100, prev + stressGain));
    setTasks(updatedTasks);
    setActivePuzzleTask(null);
    setScreen('PLAYING');

    setPersonalWallet((prev) => prev + taskFeeRp);
    setPersonalEarningsToday((prev) => prev + taskFeeRp);
    setWeeklyPersonalEarnings((prev) => prev + taskFeeRp);
    audioSynth.playMoneyEarned();

    const overtimeSuffix = inOvertimeShift
      ? isWeekendOvertime
        ? ' · ×1,5 Akhir Pekan'
        : ' · ×1,5 Lembur'
      : '';
    const speedSubtitle = payout.earnedSpeedBonus
      ? `Fee ${formatRupiah(payout.baseFeeRp)} + Bonus Cepat ${formatRupiah(payout.speedBonusRp)} (${elapsedSeconds} dtk)${overtimeSuffix}`
      : `Fee ${payout.config.scaleLabel} ${formatRupiah(payout.baseFeeRp)} (${elapsedSeconds} dtk)${overtimeSuffix}`;

    pushToast(`+${formatRupiah(taskFeeRp)} (Dompet Pribadi)`, speedSubtitle, 'money');
    sceneManagerRef.current?.spawnStatPopup(
      'pm',
      payout.earnedSpeedBonus
        ? `+${formatRupiah(taskFeeRp)} Cepat!`
        : `+${formatRupiah(taskFeeRp)}`,
      '#fbbf24'
    );

    const allPmTasksDone =
      updatedTasks.length > 0 &&
      updatedTasks.every((t) => t.status === 'completed');

    sceneManagerRef.current?.spawnStatPopup(
      'pm',
      `+${pmTaskPoints} Perencanaan`,
      '#f59e0b'
    );

    if (!allPmTasksDone) {
      audioSynth.playClockIn();
      const remaining = updatedTasks.filter(
        (t) => t.status === 'pending'
      ).length;
      setActiveProject((prev) =>
        prev
          ? {
              ...prev,
              pmScore: prev.pmScore + pmTaskPoints,
              qualityScore: Math.max(
                0,
                Math.min(100, (prev.qualityScore ?? 80) + puzzleQualityGain)
              ),
            }
          : prev
      );
      showBanner(
        `"${completedTask.title}" selesai (+${formatRupiah(taskFeeRp)})! Tersisa ${remaining} tugas PM lagi.`
      );
      return;
    }

    // All PM tasks completed -> either Mid-Sprint Check-In handoff to Dev or initial handoff to UI/UX Designer
    audioSynth.playMoneyEarned();
    const isMidSprintCheckIn = activeProject?.stage === 'PM_MID_SPRINT';

    if (isMidSprintCheckIn) {
      setActiveProject((prev) =>
        prev
          ? {
              ...prev,
              stage: 'PM_TO_DEV',
              stageProgress: 0,
              stageWorkloadDone: 0,
              midSprintCompleted: true,
              pmScore: prev.pmScore + pmTaskPoints,
              qualityScore: Math.max(
                0,
                Math.min(100, (prev.qualityScore ?? 80) + puzzleQualityGain)
              ),
            }
          : prev
      );

      const dev = COWORKERS[PIPELINE_RELAY_NPCS.dev];
      const isOfficeWeekendPicPresent =
        activeScene === 'OFFICE' && isWeekendMode;
      pushToast(
        'Check-In Sprint 50% Tuntas!',
        isWeekendMode
          ? isOfficeWeekendPicPresent
            ? `Mengantar Sprint 2 ke PIC Dev (${dev.name.split(' ')[0]}) · Lembur Akhir Pekan`
            : 'Persetujuan Sprint 2 diletakkan di Meja Dev · Tim NPC Libur Akhir Pekan'
          : `Mengantar persetujuan Sprint 2 ke ${dev.name.split(' ')[0]} (Programmer)`,
        'money'
      );
      showBanner(
        isWeekendMode
          ? isOfficeWeekendPicPresent
            ? `Check-In Sprint 50% selesai! Kevin mengantar Sprint 2 ke PIC Dev (${dev.name.split(' ')[0]}) yang hadir lembur.`
            : 'Check-In Sprint 50% selesai! Kevin menaruh dokumen Sprint 2 di meja Programmer.'
          : `Check-In Sprint 50% selesai! Kevin berjalan mengantar dokumen Sprint 2 ke ${dev.name.split(' ')[0]} (Programmer).`
      );

      if (!sceneManagerRef.current) {
        audioSynth.playClockIn();
        setActiveProject((curr) =>
          curr && curr.stage === 'PM_TO_DEV'
            ? {
                ...curr,
                stage: 'DEV_WORK',
                stageProgress: 0,
                stageWorkloadDone: 0,
              }
            : curr
        );
        showBanner(
          isWeekendMode
            ? 'Check-In Sprint 50% selesai! Dokumen Sprint 2 siap · Tim NPC Libur Akhir Pekan (Lanjut Senin 09:00).'
            : 'Check-In Sprint 50% selesai! Dokumen Sprint 2 dikirim ke Tim Programmer secara remote.'
        );
        return;
      }

      sceneManagerRef.current.performHandoffWalk(
        PIPELINE_RELAY_NPCS.dev,
        () => {
          audioSynth.playClockIn();
          if (!isWeekendMode || isOfficeWeekendPicPresent) {
            sceneManagerRef.current?.spawnStatPopup(
              PIPELINE_RELAY_NPCS.dev,
              '+Kode',
              '#38bdf8'
            );
          }
          setActiveProject((curr) =>
            curr && curr.stage === 'PM_TO_DEV'
              ? {
                  ...curr,
                  stage: 'DEV_WORK',
                  stageProgress: 0,
                  stageWorkloadDone: 0,
                }
              : curr
          );
          showBanner(
            isWeekendMode && !isOfficeWeekendPicPresent
              ? 'Dokumen Sprint 2 siap! Tim NPC Libur Akhir Pekan (Lanjut Senin 09:00).'
              : `${dev.name}: "${dev.receivedLine}"`
          );
        }
      );
      return;
    }

    setActiveProject((prev) =>
      prev
        ? {
            ...prev,
            stage: 'PM_TO_DESIGNER',
            stageProgress: 0,
            stageWorkloadDone: 0,
            pmScore: prev.pmScore + pmTaskPoints,
            qualityScore: Math.max(
              0,
              Math.min(100, (prev.qualityScore ?? 80) + puzzleQualityGain)
            ),
          }
        : prev
    );

    const designer = COWORKERS[PIPELINE_RELAY_NPCS.designer];
    const isOfficeWeekendPicPresent =
      activeScene === 'OFFICE' && isWeekendMode;
    pushToast(
      'Tahap PM Tuntas!',
      isWeekendMode
        ? isOfficeWeekendPicPresent
          ? `Mengantar blueprint ke PIC UI/UX (${designer.name.split(' ')[0]}) · Lembur Akhir Pekan`
          : 'Blueprint diletakkan di Meja UI/UX · Tim NPC Libur Akhir Pekan'
        : `Mengantar blueprint proyek ke ${designer.name.split(' ')[0]} (UI/UX)`,
      'money'
    );
    showBanner(
      isWeekendMode
        ? isOfficeWeekendPicPresent
          ? `Semua tugas PM selesai! Kevin mengantar blueprint ke PIC UI/UX (${designer.name.split(' ')[0]}) yang hadir lembur.`
          : 'Semua tugas PM selesai! Kevin menaruh blueprint di meja UI/UX.'
        : `Semua tugas PM selesai! Kevin berjalan mengantar blueprint ke ${designer.name.split(' ')[0]} (UI/UX).`
    );

    if (!sceneManagerRef.current) {
      audioSynth.playClockIn();
      setActiveProject((curr) =>
        curr && curr.stage === 'PM_TO_DESIGNER'
          ? {
              ...curr,
              stage: 'DESIGNER_WORK',
              stageProgress: 0,
              stageWorkloadDone: 0,
            }
          : curr
      );
      showBanner(
        isWeekendMode
          ? 'Semua tugas PM selesai secara remote! Tim NPC Libur Akhir Pekan (Lanjut Senin 09:00).'
          : 'Semua tugas PM selesai secara remote! Tim UI/UX mulai mengerjakan desain.'
      );
      return;
    }

    sceneManagerRef.current.performHandoffWalk(
      PIPELINE_RELAY_NPCS.designer,
      () => {
        audioSynth.playClockIn();
        if (!isWeekendMode || isOfficeWeekendPicPresent) {
          sceneManagerRef.current?.spawnStatPopup(
            PIPELINE_RELAY_NPCS.designer,
            '+Desain',
            '#f472b6'
          );
        }
        setActiveProject((curr) =>
          curr && curr.stage === 'PM_TO_DESIGNER'
            ? {
                ...curr,
                stage: 'DESIGNER_WORK',
                stageProgress: 0,
                stageWorkloadDone: 0,
              }
            : curr
        );
        showBanner(
          isWeekendMode && !isOfficeWeekendPicPresent
            ? 'Blueprint siap! Tim NPC Libur Akhir Pekan (Lanjut Senin 09:00).'
            : `${designer.name}: "${designer.receivedLine}"`
        );
      }
    );
  };

  // Buy & equip 3D desk upgrade (deducts from Kas Kantor)
  const handleBuyUpgrade = (upgradeId: UpgradeId) => {
    const item = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
    if (!item || ownedUpgrades.includes(upgradeId) || officeBalance < item.price) {
      return;
    }
    setOfficeBalance((prev) => prev - item.price);
    setOwnedUpgrades((prev) => [...prev, upgradeId]);
    audioSynth.playMoneyEarned();
    showBanner(`${item.name} berhasil dipasang di Meja PM (dibayar via Kas Kantor)!`);
  };

  // Upgrade 3D office tier (Tier 1 -> Tier 2 -> Tier 3, deducts from Kas Kantor)
  const handleUpgradeOfficeTier = (targetTier: OfficeTier) => {
    if (targetTier !== officeTier + 1) return;
    const tierDef = getOfficeTierDef(targetTier);
    if (officeBalance < tierDef.price) return;

    setOfficeBalance((prev) => prev - tierDef.price);
    setOfficeTier(targetTier);
    audioSynth.playPuzzleSolved();
    audioSynth.playMoneyEarned();
    pushToast(
      `Ekspansi Tier ${targetTier} Selesai!`,
      `${tierDef.name} · Kapasitas ${tierDef.maxStaff} Staf`,
      'money'
    );
    showBanner(
      `Kantor resmi diperluas menjadi ${tierDef.name}! Meja kerja dan fasilitas baru kini aktif.`
    );
  };

  // Recruit new UI/UX, Programmer, or QA staff member (deducts from Kas Kantor)
  const handleHireCandidate = (candidate: StaffCandidate) => {
    if (hiredStaff.some((m) => m.candidateId === candidate.id)) {
      return;
    }
    const occupiedIds = new Set(hiredStaff.map((m) => m.deskId));
    const freeSlot = WORKSTATION_SLOTS.find(
      (slot) => slot.minTier <= officeTier && !occupiedIds.has(slot.id)
    );
    if (!freeSlot) {
      audioSynth.playUiSelect();
      showBanner(
        'Karyawan sudah penuh — semua meja kerja di tier ini terisi. Upgrade kantor untuk menambah meja baru!'
      );
      return;
    }
    if (officeBalance < candidate.hireCost) {
      return;
    }

    const newMember: HiredStaffMember = {
      id: `hire_${candidate.id}`,
      candidateId: candidate.id,
      name: candidate.name,
      role: candidate.role,
      roleLabel: candidate.roleLabel,
      deskId: freeSlot.id,
      shirtColor: candidate.shirtColor,
      pantsColor: candidate.pantsColor,
      clothingStyle: candidate.clothingStyle,
      accentColor: candidate.accentColor,
      hairColor: candidate.hairColor,
      skinColor: candidate.skinColor,
      hairStyle: candidate.hairStyle,
      trait: candidate.trait,
      hasRoundGlasses: candidate.hasRoundGlasses,
      headsetPlacement: candidate.headsetPlacement,
      headsetColor: candidate.headsetColor,
      leftHandProp: candidate.leftHandProp,
    };

    shouldAnimateNewHireRef.current = true;
    setOfficeBalance((prev) => prev - candidate.hireCost);
    setHiredStaff((prev) => [...prev, newMember]);
    audioSynth.playMoneyEarned();
    pushToast(
      'Rekrutmen Berhasil!',
      `${candidate.name} (${candidate.roleLabel}) bergabung ke tim`,
      'money'
    );
    showBanner(
      isWeekendOvertime
        ? `${candidate.name} (${candidate.roleLabel}) direkrut dan akan mulai masuk kerja hari Senin!`
        : `${candidate.name} (${candidate.roleLabel}) masuk dari pintu utama dan berjalan ke meja barunya!`
    );
  };

  // Upgrade 3D home tier (Level 1 -> Level 2 -> Level 3, deducts strictly from Dompet Pribadi)
  const handleUpgradeHomeTier = (targetTier: HomeTier) => {
    if (targetTier !== homeTier + 1) return;
    const tierDef = getHomeTierDef(targetTier);
    if (personalWallet < tierDef.price) return;

    setPersonalWallet((prev) => prev - tierDef.price);
    setHomeTier(targetTier);
    homeSpawnPointRef.current = 'bed';
    audioSynth.playPuzzleSolved();
    audioSynth.playMoneyEarned();
    pushToast(
      `Hunian Naik ke Level ${targetTier}!`,
      `${tierDef.name} · Dibayar ${formatRupiah(tierDef.price)} via Dompet Pribadi`,
      'money'
    );
    showBanner(
      `Selamat! Hunian Anda resmi di-upgrade ke ${tierDef.name} dengan fasilitas Home Office!`
    );
  };

  // Resolve mid-project PM Decision Pop-up
  const handleResolvePmDecision = (option: PmDecisionOption) => {
    if (!activeDecisionEvent || !activeProject) return;
    if (reputation < (option.minReputation ?? 0)) return;

    const payoutDelta = option.payoutDelta ?? 0;
    const workloadDelta = option.workloadDelta ?? 0;
    const qualityDelta = option.qualityDelta ?? 0;

    setActiveProject((prev) => {
      if (!prev) return prev;
      const nextWorkload = Math.max(100, prev.workloadPerStage + workloadDelta);
      const nextProg = Math.min(
        99,
        (prev.stageWorkloadDone / nextWorkload) * 100
      );
      return {
        ...prev,
        payout: Math.max(0, prev.payout + payoutDelta),
        workloadPerStage: nextWorkload,
        stageProgress: nextProg,
        qualityScore: Math.max(
          0,
          Math.min(100, (prev.qualityScore ?? 80) + qualityDelta)
        ),
      };
    });

    audioSynth.playClockIn();
    pushToast(
      `Keputusan: ${option.label}`,
      option.effectSummary,
      qualityDelta < 0 ? 'warning' : 'money'
    );
    showBanner(`Keputusan PM diterapkan: ${option.label} (${option.effectSummary}).`);
    setActiveDecisionEvent(null);
  };

  // Reactive 12-Milestone Watcher & SP Grant
  useEffect(() => {
    const satisfied: Record<MilestoneId, boolean> = {
      first_project: totalProjectsCompleted >= 1,
      five_projects: totalProjectsCompleted >= 5,
      perfect_quality: achievedPerfectQuality,
      hire_first_staff: hiredStaff.length >= 1,
      hire_four_staff: hiredStaff.length >= 4,
      office_tier_2: officeTier >= 2,
      office_tier_3: officeTier >= 3,
      home_tier_2: homeTier >= 2,
      home_tier_3: homeTier >= 3,
      high_reputation: reputation >= 100 && totalProjectsCompleted >= 1,
      personal_millionaire: personalWallet >= 5_000_000,
      first_prestige: prestigeCount >= 1,
    };

    const newlyUnlocked = CAREER_MILESTONES.filter(
      (ms) => satisfied[ms.id] && !milestones.includes(ms.id)
    );
    if (newlyUnlocked.length === 0) return;

    const gainedSp = newlyUnlocked.reduce((sum, ms) => sum + ms.rewardSp, 0);
    setMilestones((prev) => [
      ...prev,
      ...newlyUnlocked.map((ms) => ms.id),
    ]);
    setSkillPoints((sp) => sp + gainedSp);
    audioSynth.playMoneyEarned();
    pushToast(
      `Pencapaian Terbuka (+${gainedSp} SP)!`,
      newlyUnlocked.map((m) => m.title).join(' · '),
      'money'
    );
  }, [
    achievedPerfectQuality,
    hiredStaff.length,
    homeTier,
    milestones,
    officeTier,
    personalWallet,
    prestigeCount,
    pushToast,
    reputation,
    totalProjectsCompleted,
  ]);

  const handleUnlockSkill = (skillId: SkillId) => {
    const skillDef = SKILL_CATALOG.find((s) => s.id === skillId);
    if (!skillDef || unlockedSkills.includes(skillId) || skillPoints < skillDef.costSp) {
      return;
    }
    setSkillPoints((sp) => sp - skillDef.costSp);
    setUnlockedSkills((prev) => [...prev, skillId]);
    audioSynth.playPuzzleSolved();
    pushToast(
      `Skill Terbuka: ${skillDef.name}`,
      skillDef.effectSummary,
      'money'
    );
    showBanner(`Skill permanen "${skillDef.name}" aktif (${skillDef.effectSummary})!`);
  };

  const handleTriggerPrestige = () => {
    if (reputation < 85 && officeTier < 3) return;
    const nextPrestige = prestigeCount + 1;
    const nextBonusPct = Math.round(
      nextPrestige * PRESTIGE_INCOME_BONUS_PER_LEVEL * 100
    );

    relayTransitionLockRef.current = null;
    weekendAllowancePaidKeyRef.current = null;
    fatigueCooldownRef.current = 0;
    shouldAnimateNewHireRef.current = false;
    npcBoostCooldownsRef.current = {};
    homeSpawnPointRef.current = 'bed';
    neighborhoodSpawnPointRef.current = 'porch';
    officeArrivalCommuteRef.current = false;
    setNpcBoostCooldowns({});
    setPrestigeCount(nextPrestige);
    setActiveScene('HOME');
    setScreen('PLAYING');
    setIsCareerModalOpen(false);
    setActiveDecisionEvent(null);
    setDayNumber(1);
    setMinutesFromMidnight(HOME_WAKE_MINUTES);
    setIsOvertime(false);
    setIsWeekendOvertime(false);
    setIsClockPaused(false);
    setIsCommuting(false);
    setIsExitingToDoor(false);
    setIsSleepingFade(false);
    setOfficeBalance(INITIAL_OFFICE_BALANCE_RP);
    setPersonalWallet(INITIAL_PERSONAL_WALLET_RP);
    setEnergy(100);
    setHunger(80);
    hygieneDecayAccumRef.current = 0;
    setHygiene(60);
    setStress(INITIAL_STRESS);
    setHasFreshBuff(false);
    setSportBuffPct(0);
    setGroceryStock(INITIAL_GROCERY_STOCK);
    setChattedCitizenIdsToday([]);
    setActiveCitizenDialog(null);
    setReputation(100);
    setReputationLogs([]);
    setOwnedUpgrades([]);
    setOfficeTier(1);
    setHomeTier(1);
    setHiredStaff([]);
    setFreeCoffeeUsedToday(false);
    setActiveProject(null);
    setTasks([]);
    setContractsCompletedToday(0);
    setOfficeEarningsToday(0);
    setPersonalEarningsToday(0);
    setWeeklyProjectsCompleted(0);
    setWeeklyOfficeEarnings(0);
    setWeeklyPersonalEarnings(0);
    setWeeklyRevenueItems([]);
    setProjectCompletion(null);
    setActivePuzzleTask(null);
    setIsTasksDrawerOpen(false);
    setIsReputationModalOpen(false);
    setDaySummary(null);
    homeManagerRef.current?.setHomeTier(1);
    neighborhoodManagerRef.current?.setHomeTier(1);
    homeManagerRef.current?.spawnAtBed();
    homeManagerRef.current?.resetCamera();
    homeManagerRef.current?.updateTimeOfDay(HOME_WAKE_MINUTES);

    audioSynth.playPuzzleSolved();
    pushToast(
      `Prestige Lv.${nextPrestige} Dimulai!`,
      `Bonus Pendapatan Permanen +${nextBonusPct}% aktif!`,
      'money'
    );
    showBanner(
      `Babak Prestige Lv.${nextPrestige} dimulai dari Hari 1 dengan bonus pendapatan permanen +${nextBonusPct}%!`
    );
  };

  const handleOpenShopFrom = (
    returnTo: 'PLAYING' | 'DAY_SUMMARY',
    tab: ShopTab = 'desk'
  ) => {
    audioSynth.playUiSelect();
    setShopInitialTab(tab);
    setShopReturnScreen(returnTo);
    setScreen('SHOP');
  };

  const completedTasksCount = tasks.filter(
    (t) => t.status === 'completed'
  ).length;
  const remainingTasksCount = tasks.length - completedTasksCount;

  const handleResetCareer = () => {
    try {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // Ignore
    }
    relayTransitionLockRef.current = null;
    weekendAllowancePaidKeyRef.current = null;
    fatigueCooldownRef.current = 0;
    shouldAnimateNewHireRef.current = false;
    npcBoostCooldownsRef.current = {};
    homeSpawnPointRef.current = 'bed';
    neighborhoodSpawnPointRef.current = 'porch';
    officeArrivalCommuteRef.current = false;
    setNpcBoostCooldowns({});
    setActiveScene('HOME');
    setDayNumber(1);
    setMinutesFromMidnight(HOME_WAKE_MINUTES);
    setIsOvertime(false);
    setIsWeekendOvertime(false);
    setIsClockPaused(false);
    setIsCommuting(false);
    setIsExitingToDoor(false);
    setIsSleepingFade(false);
    setOfficeBalance(INITIAL_OFFICE_BALANCE_RP);
    setPersonalWallet(INITIAL_PERSONAL_WALLET_RP);
    setEnergy(100);
    setHunger(80);
    hygieneDecayAccumRef.current = 0;
    setHygiene(60);
    setStress(INITIAL_STRESS);
    setHasFreshBuff(false);
    setSportBuffPct(0);
    setHasTeamBriefingBuff(false);
    setGroceryStock(INITIAL_GROCERY_STOCK);
    setChattedCitizenIdsToday([]);
    setActiveCitizenDialog(null);
    setReputation(100);
    setReputationLogs([]);
    setOwnedUpgrades([]);
    setOfficeTier(1);
    setHomeTier(1);
    setHiredStaff([]);
    setFreeCoffeeUsedToday(false);
    setActiveProject(null);
    setTasks([]);
    setContractsCompletedToday(0);
    setOfficeEarningsToday(0);
    setPersonalEarningsToday(0);
    setWeeklyProjectsCompleted(0);
    setWeeklyOfficeEarnings(0);
    setWeeklyPersonalEarnings(0);
    setWeeklyRevenueItems([]);
    setSkillPoints(0);
    setUnlockedSkills([]);
    setMilestones([]);
    setPrestigeCount(0);
    setTotalProjectsCompleted(0);
    setAchievedPerfectQuality(false);
    setActiveDecisionEvent(null);
    setIsCareerModalOpen(false);
    setProjectCompletion(null);
    setActivePuzzleTask(null);
    setIsTasksDrawerOpen(false);
    setIsReputationModalOpen(false);
    setDaySummary(null);
    setStatusBanner(null);
    setRewardToasts([]);
    homeManagerRef.current?.setHomeTier(1);
    neighborhoodManagerRef.current?.setHomeTier(1);
    homeManagerRef.current?.spawnAtBed();
    homeManagerRef.current?.resetCamera();
    homeManagerRef.current?.updateTimeOfDay(HOME_WAKE_MINUTES);
    sceneManagerRef.current?.setWeekendSoloMode(false);
    sceneManagerRef.current?.cancelAllRelays();
    sceneManagerRef.current?.sitAtPmDesk();
    audioSynth.playUiSelect();
  };

  const handleJoystickMove = useCallback(
    (x: number, z: number) => {
      if (activeScene === 'HOME') {
        homeManagerRef.current?.setVirtualJoystick(x, z);
      } else if (activeScene === 'NEIGHBORHOOD') {
        neighborhoodManagerRef.current?.setVirtualJoystick(x, z);
      } else if (activeScene === 'PUBLIC_SPACE') {
        publicSpaceManagerRef.current?.setVirtualJoystick(x, z);
      } else {
        sceneManagerRef.current?.setVirtualJoystick(x, z);
      }
    },
    [activeScene]
  );

  const hasSavedCareer =
    dayNumber > 1 ||
    activeScene !== 'HOME' ||
    stress !== INITIAL_STRESS ||
    sportBuffPct > 0 ||
    officeBalance !== INITIAL_OFFICE_BALANCE_RP ||
    personalWallet !== INITIAL_PERSONAL_WALLET_RP ||
    ownedUpgrades.length > 0 ||
    officeTier > 1 ||
    homeTier > 1 ||
    hiredStaff.length > 0 ||
    reputation < 100 ||
    milestones.length > 0 ||
    prestigeCount > 0 ||
    activeProject !== null;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#f4ede4] select-none">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full"
        aria-label="Kantor Agent 3D Studio"
      />

      {screen === 'TITLE_MENU' && (
        <TitleScreen
          selectedProfession={selectedProfession}
          onSelectProfession={setSelectedProfession}
          onStartGame={handleStartFromTitle}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          officeBalance={officeBalance}
          personalWallet={personalWallet}
          currentDay={dayNumber}
          hasSavedCareer={hasSavedCareer}
          activeScene={activeScene}
          onResetCareer={handleResetCareer}
          onSecretTitleTap={handleSecretDebugTap}
          isDebugUnlocked={isDebugUnlocked}
        />
      )}

      {screen === 'WEEKEND_DECISION' && (
        <WeekendDecisionModal
          dayNumber={dayNumber}
          currentEnergy={energy}
          officeBalance={officeBalance}
          personalWallet={personalWallet}
          activeProjectTitle={activeProject?.title ?? null}
          pendingTasksCount={remainingTasksCount}
          onChooseRestAtHome={handleWeekendRestAtHome}
          onChooseWeekendOvertime={handleEnterWeekendOvertime}
        />
      )}

      {/* 3D Hover Tooltip for interactive world objects */}
      {screen === 'PLAYING' &&
        !isOverlayBlockingWorld &&
        !isExitingToDoor &&
        hoveredWorldTarget && (
          <div
            className="fixed z-30 pointer-events-none px-3 py-1.5 rounded-lg bg-slate-950/94 border border-amber-400/70 text-amber-200 text-xs font-bold shadow-2xl whitespace-nowrap"
            style={{
              left: `${Math.min(
                (typeof window !== 'undefined' ? window.innerWidth : 1200) - 240,
                hoveredWorldTarget.x + 14
              )}px`,
              top: `${Math.max(12, hoveredWorldTarget.y - 36)}px`,
            }}
          >
            {hoveredWorldTarget.label}
          </div>
        )}

      {screen === 'PLAYING' && (
        <OfficeHUD
          activeScene={activeScene}
          dayNumber={dayNumber}
          minutesFromMidnight={minutesFromMidnight}
          isOvertime={isOvertime}
          isWeekendOvertime={isWeekendMode}
          isClockPaused={isClockPaused}
          isCommuting={isCommuting}
          officeBalance={officeBalance}
          personalWallet={personalWallet}
          energy={energy}
          hunger={hunger}
          hygiene={hygiene}
          stress={stress}
          hasFreshBuff={hasFreshBuff}
          sportBuffPct={sportBuffPct}
          hasTeamBriefingBuff={hasTeamBriefingBuff}
          groceryStock={groceryStock}
          reputation={reputation}
          careerRankTitle={currentCareerRank.title}
          skillPoints={skillPoints}
          prestigeCount={prestigeCount}
          hasFreeCoffeeToday={hasFreeCoffeeToday}
          taskEnergyCost={taskEnergyCost}
          officeTier={officeTier}
          homeTier={homeTier}
          hiredStaff={hiredStaff}
          npcBoostCooldowns={npcBoostCooldowns}
          activeProject={activeProject}
          tasks={tasks}
          nearestTarget={nearestTarget}
          isMuted={isMuted}
          isDebugUnlocked={isDebugUnlocked}
          onSecretVersionTap={handleSecretDebugTap}
          statusBanner={statusBanner}
          rewardToasts={rewardToasts}
          isTasksOpen={isTasksDrawerOpen}
          onSetTasksOpen={(open) => {
            setIsTasksDrawerOpen(open);
            if (open && activeScene === 'OFFICE') {
              sceneManagerRef.current?.walkToPrimaryPmDesk();
            }
          }}
          onToggleClockPause={() => setIsClockPaused((p) => !p)}
          onBuyCoffee={handleBuyCoffee}
          onOpenShop={() => handleOpenShopFrom('PLAYING', 'desk')}
          onOpenHomeUpgradeShop={() => handleOpenShopFrom('PLAYING', 'home')}
          onOpenProjectSelect={() => {
            audioSynth.playUiSelect();
            if (activeProject) {
              pushToast(
                'Proyek Aktif Berjalan',
                'Selesaikan proyek aktif saat ini terlebih dahulu sebelum mengambil proyek baru!',
                'warning'
              );
              showBanner(
                'Selesaikan proyek aktif saat ini terlebih dahulu sebelum mengambil proyek baru!'
              );
              return;
            }
            setScreen('PROJECT_SELECT');
          }}
          onOpenPanduan={() => {
            audioSynth.playUiSelect();
            setIsPanduanOpen(true);
          }}
          onOpenCareer={() => {
            audioSynth.playUiSelect();
            setIsCareerModalOpen(true);
          }}
          onFinishOvertimeEarly={() =>
            finalizeDaySummary({ leftEarly: false, wasOvertime: true })
          }
          onToggleMute={handleToggleMute}
          onResetCamera={() => {
            if (activeScene === 'HOME') {
              homeManagerRef.current?.resetCamera();
            } else if (activeScene === 'NEIGHBORHOOD') {
              neighborhoodManagerRef.current?.resetCamera();
            } else if (activeScene === 'PUBLIC_SPACE') {
              publicSpaceManagerRef.current?.resetCamera();
            } else {
              sceneManagerRef.current?.resetCamera();
            }
          }}
          onSelectTask={openTaskPuzzle}
          onOpenReputationDetail={() => {
            audioSynth.playUiSelect();
            setIsReputationModalOpen(true);
          }}
          onTriggerInteract={() => {
            const nearest =
              activeScene === 'HOME'
                ? homeManagerRef.current?.getCurrentNearest()
                : activeScene === 'NEIGHBORHOOD'
                  ? neighborhoodManagerRef.current?.getCurrentNearest()
                  : activeScene === 'PUBLIC_SPACE'
                    ? publicSpaceManagerRef.current?.getCurrentNearest()
                    : sceneManagerRef.current?.getCurrentNearest();
            if (nearest) handleInteract(nearest);
          }}
          onJoystickMove={handleJoystickMove}
          onDebugAddOfficeBalance={(amt) => setOfficeBalance((b) => b + amt)}
          onDebugResetOfficeBalance={() => setOfficeBalance(0)}
          onDebugAddPersonalWallet={(amt) => setPersonalWallet((w) => w + amt)}
          onDebugResetPersonalWallet={() => setPersonalWallet(0)}
          onDebugResetStress={() => setStress(0)}
          onDebugFullEnergy={() => setEnergy(100)}
          onDebugSkipToEvening={() => {
            setMinutesFromMidnight(19 * 60);
            homeManagerRef.current?.updateTimeOfDay(19 * 60);
            showBanner('Waktu diatur ke Malam (19:00).');
          }}
          onDebugAdvanceToWeekend={() => {
            const cal = getCalendarInfo(dayNumber);
            const daysToSat =
              cal.dayOfWeekIndex < 5
                ? 5 - cal.dayOfWeekIndex
                : cal.dayOfWeekIndex === 5
                  ? 1
                  : 6;
            const targetDay = dayNumber + daysToSat;
            const targetCal = getCalendarInfo(targetDay);
            if (targetCal.weekNumber > cal.weekNumber) {
              setWeeklyProjectsCompleted(0);
              setWeeklyOfficeEarnings(0);
              setWeeklyPersonalEarnings(0);
              setWeeklyRevenueItems([]);
            }
            setDayNumber(targetDay);
            setIsWeekendOvertime(activeScene === 'OFFICE');
            setIsOvertime(false);
            showBanner(
              `Hari diatur ke ${targetCal.calendarLabel} (${targetCal.dayTypeLabel}).`
            );
          }}
          onDebugSummonClient={() => {
            if (activeScene !== 'OFFICE') return;
            if (isWeekendMode) {
              showBanner('Kunjungan Client & PMO hanya aktif pada Hari Kerja.');
              return;
            }
            if (activeProject) {
              showBanner('Selesaikan proyek aktif terlebih dahulu sebelum menerima tamu Client baru.');
              return;
            }
            const mgr = sceneManagerRef.current;
            if (!mgr) return;
            if (mgr.isPmoClientVisitActive()) {
              showBanner('Client & Clara (PMO) sedang menuju / briefing di Meja Kolaborasi.');
              return;
            }
            const started = mgr.startPmoClientVisit(() => {
              assignPmoClientProjectRef.current();
            });
            if (started) {
              audioSynth.playUiSelect();
              showBanner(
                officeTier >= 2
                  ? 'Tamu Client datang! Clara (PMO) mengantar ke Ruang Meeting Kaca untuk briefing duduk bersama.'
                  : 'Tamu Client datang! Clara (PMO) mengantar ke Meja Kolaborasi untuk briefing duduk bersama.'
              );
            }
          }}
        />
      )}

      {screen === 'COMMUTE_SELECT' && (
        <CommuteModal
          dayNumber={dayNumber}
          minutesFromMidnight={minutesFromMidnight}
          personalWallet={personalWallet}
          hasFreshBuff={hasFreshBuff}
          hunger={hunger}
          onSelectCommute={handleSelectCommute}
          onClose={() => setScreen('PLAYING')}
        />
      )}

      {screen === 'COMMUTE_HOME' && (
        <ReturnCommuteModal
          dayNumber={dayNumber}
          minutesFromMidnight={minutesFromMidnight}
          personalWallet={personalWallet}
          energy={energy}
          canCancel={returnCommuteCanCancel}
          onSelectReturnCommute={handleSelectReturnCommute}
          onClose={() => {
            setIsClockPaused(false);
            setReturnCommuteCanCancel(false);
            setScreen('PLAYING');
          }}
        />
      )}

      {screen === 'KITCHEN_MENU' && (
        <KitchenModal
          minutesFromMidnight={minutesFromMidnight}
          hunger={hunger}
          energy={energy}
          groceryStock={groceryStock}
          personalWallet={personalWallet}
          onCookAndEat={handleCookAndEat}
          onBuyGroceries={handleBuyGroceries}
          onClose={() => setScreen('PLAYING')}
        />
      )}

      {(screen === 'WARUNG_MENU' ||
        screen === 'WARTEG_MENU' ||
        screen === 'SWALAYAN_MENU') && (
        <OutdoorShopModal
          venue={
            screen === 'WARUNG_MENU'
              ? 'WARUNG'
              : screen === 'WARTEG_MENU'
                ? 'WARTEG'
                : 'SWALAYAN'
          }
          items={
            screen === 'WARUNG_MENU'
              ? WARUNG_CATALOG
              : screen === 'WARTEG_MENU'
                ? WARTEG_CATALOG
                : SWALAYAN_CATALOG
          }
          personalWallet={personalWallet}
          groceryStock={groceryStock}
          energy={energy}
          hunger={hunger}
          stress={stress}
          minutesFromMidnight={minutesFromMidnight}
          onBuyItem={handleBuyOutdoorItem}
          onClose={() => setScreen('PLAYING')}
        />
      )}

      {screen === 'CITIZEN_DIALOG' && activeCitizenDialog && (
        <CitizenDialogModal
          citizen={activeCitizenDialog.citizen}
          greetingText={activeCitizenDialog.greetingText}
          alreadyChattedToday={activeCitizenDialog.alreadyChattedToday}
          stressReliefAmount={CITIZEN_STRESS_RELIEF}
          onClose={() => {
            setActiveCitizenDialog(null);
            setScreen('PLAYING');
          }}
        />
      )}

      {screen === 'JOGGING_MINIGAME' && (
        <JoggingMiniGameOverlay onComplete={handleCompleteJoggingMiniGame} />
      )}

      {screen === 'PROJECT_SELECT' && (
        <ProjectSelectModal
          currentDay={dayNumber}
          reputation={reputation}
          prestigeCount={prestigeCount}
          hasNetworkingSkill={hasNetworking}
          hasActiveProject={activeProject !== null}
          activeProjectTitle={activeProject?.title ?? null}
          canClose={true}
          onAcceptProject={handleAcceptProject}
          onClose={() => setScreen('PLAYING')}
        />
      )}

      {screen === 'PROJECT_COMPLETE' && projectCompletion && (
        <ProjectCompleteModal
          completion={projectCompletion}
          onTakeNewProject={() => {
            audioSynth.playUiSelect();
            setProjectCompletion(null);
            setScreen('PROJECT_SELECT');
          }}
          onContinueDay={() => {
            audioSynth.playUiSelect();
            setProjectCompletion(null);
            setScreen('PLAYING');
          }}
        />
      )}

      {screen === 'PLAYING' && isReputationModalOpen && (
        <ReputationDetailModal
          dayNumber={dayNumber}
          reputation={reputation}
          tasks={tasks}
          isOvertime={isOvertime}
          reputationLogs={reputationLogs}
          onClose={() => setIsReputationModalOpen(false)}
        />
      )}

      {screen === 'PUZZLE' && activePuzzleTask && (
        <PuzzleMiniGameModal
          task={activePuzzleTask}
          projectScale={activeProject?.scale ?? 'Kecil'}
          isOvertimeShift={isOvertime || isWeekendMode}
          feeBonusRatio={totalTaskFeeBonusRatio}
          speedLimitMultiplier={speedLimitMultiplier}
          energyCost={taskEnergyCost}
          hasUltrawideHint={hasUltrawide || homeTier >= 3}
          onComplete={handlePuzzleComplete}
          onClose={() => {
            setActivePuzzleTask(null);
            setScreen('PLAYING');
          }}
        />
      )}

      {screen === 'SHOP' && (
        <UpgradeShopModal
          officeBalance={officeBalance}
          personalWallet={personalWallet}
          ownedUpgrades={ownedUpgrades}
          officeTier={officeTier}
          homeTier={homeTier}
          hiredStaff={hiredStaff}
          initialTab={shopInitialTab}
          onBuyUpgrade={handleBuyUpgrade}
          onUpgradeOfficeTier={handleUpgradeOfficeTier}
          onUpgradeHomeTier={handleUpgradeHomeTier}
          onHireCandidate={handleHireCandidate}
          onOpenCareer={() => {
            setScreen('PLAYING');
            setIsCareerModalOpen(true);
          }}
          onClose={() => setScreen(shopReturnScreen)}
        />
      )}

      {screen === 'OVERTIME_DECISION' && (
        <OvertimeDecisionModal
          remainingTasksCount={remainingTasksCount}
          completedTasksCount={completedTasksCount}
          activeProjectTitle={activeProject?.title ?? null}
          currentEnergy={energy}
          reputation={reputation}
          onChooseGoHome={() =>
            startWalkToDoorForCommuteHome({ recordEarlyLeaveReputation: true })
          }
          onChooseOvertime={() => {
            audioSynth.playUiSelect();
            setIsOvertime(true);
            setStress((prev) =>
              Math.min(
                100,
                prev +
                  Math.max(
                    1,
                    Math.round(OVERTIME_START_STRESS_GAIN * tahanBantingMult)
                  )
              )
            );
            setScreen('PLAYING');
            showBanner(
              `Mode Lembur (17:00 – 21:00) dimulai! Lampu malam kantor menyala.`
            );
          }}
        />
      )}

      {screen === 'DAY_SUMMARY' && daySummary && (
        <DaySummaryModal
          summary={daySummary}
          onOpenShop={() => handleOpenShopFrom('DAY_SUMMARY')}
          onNextDay={() => startWalkToDoorForCommuteHome()}
          onReturnTitle={() => {
            handleResetCareer();
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {screen === 'PLAYING' && isPanduanOpen && (
        <PanduanModal
          onClose={() => setIsPanduanOpen(false)}
          onResetProgress={handleResetCareer}
          onSecretVersionTap={handleSecretDebugTap}
          onOpenCareer={() => {
            audioSynth.playUiSelect();
            setIsCareerModalOpen(true);
          }}
          isDebugUnlocked={isDebugUnlocked}
        />
      )}

      {screen === 'PLAYING' && isCareerModalOpen && (
        <CareerModal
          milestonesUnlocked={milestones}
          skillPoints={skillPoints}
          unlockedSkills={unlockedSkills}
          prestigeCount={prestigeCount}
          reputation={reputation}
          officeTier={officeTier}
          totalProjectsCompleted={totalProjectsCompleted}
          onUnlockSkill={handleUnlockSkill}
          onTriggerPrestige={handleTriggerPrestige}
          onClose={() => setIsCareerModalOpen(false)}
        />
      )}

      {screen === 'PLAYING' && activeDecisionEvent && activeProject && (
        <PmDecisionModal
          event={activeDecisionEvent}
          projectTitle={activeProject.title}
          reputation={reputation}
          qualityScore={activeProject.qualityScore ?? 80}
          onChoose={handleResolvePmDecision}
        />
      )}

      {/* Smooth Sleep Fade Overlay */}
      <div
        className={`fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center transition-opacity duration-500 pointer-events-none ${
          isSleepingFade ? 'opacity-100 pointer-events-auto' : 'opacity-0'
        }`}
        aria-hidden={!isSleepingFade}
      >
        <div className="text-amber-300 text-sm sm:text-base font-extrabold tracking-wide">
          Tidur Nyenyak... Menuju Pagi (06:30)
        </div>
      </div>

      <LandscapePromptOverlay />
      <OfflineBanner />
    </div>
  );
}
