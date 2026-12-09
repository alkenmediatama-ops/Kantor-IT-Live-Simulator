export type ProfessionId = 'pm' | 'uiux' | 'programmer';

export interface ProfessionDefinition {
  id: ProfessionId;
  title: string;
  shortLabel: string;
  summary: string;
  available: boolean;
  accentHex: string;
  statusText: string;
}

export type CoworkerId = 'bimo' | 'naya' | 'arga' | 'alya';

export type ChibiHairStyle =
  | 'short_quiff'
  | 'parted_soft'
  | 'bob_ponytail'
  | 'bun_bangs';

export type CharacterHandProp =
  | 'tablet'
  | 'laptop'
  | 'clipboard'
  | 'coffee_cup';

export type CharacterClothingStyle = 'blazer' | 'shirt' | 'hoodie' | 'vest';

export interface StaffTrait {
  name: string;
  effectLabel: string;
  badgeClass: string;
  speedBonusRatio?: number;
  qualityBonusPoints?: number;
  fatigueReductionPct?: number;
  tierLabel?: 'Entry' | 'Menengah' | 'Senior';
}

export interface CoworkerProfile {
  id: CoworkerId;
  name: string;
  role: string;
  trait: StaffTrait;
  zoneId: string;
  deskAssetId: string;
  deskPosition: [number, number, number];
  interactionPosition: [number, number, number];
  shirtColor: number;
  pantsColor?: number;
  vestColor?: number;
  clothingStyle?: CharacterClothingStyle;
  accentColor: number;
  hairColor: number;
  skinColor: number;
  hairStyle: ChibiHairStyle;
  hasRoundGlasses?: boolean;
  headsetPlacement?: 'head' | 'neck';
  headsetColor?: number;
  hasBlueCableCoil?: boolean;
  hasCrossbodyBag?: boolean;
  leftHandProp?: CharacterHandProp;
  greetingLine: string;
  receivedLine: string;
}

export interface AmbientNpcProfile {
  id: string;
  name: string;
  role: string;
  zoneId: string;
  spawnPosition: [number, number, number];
  interactionPosition: [number, number, number];
  facingYaw: number;
  posture: 'seated' | 'standing';
  hairStyle: ChibiHairStyle;
  headsetPlacement?: 'head' | 'neck';
  headsetColor?: number;
  hasRoundGlasses?: boolean;
  hasBlueCableCoil?: boolean;
  hasCrossbodyBag?: boolean;
  leftHandProp?: CharacterHandProp;
  shirtColor: number;
  pantsColor?: number;
  vestColor?: number;
  clothingStyle?: CharacterClothingStyle;
  accentColor: number;
  hairColor: number;
  skinColor: number;
  greetingLine: string;
}

export type PuzzleTheme =
  | 'prd_blueprint'
  | 'api_architecture'
  | 'ui_wireframe'
  | 'qa_checklist'
  | 'sprint_roadmap'
  | 'data_pipeline';

export type TaskStatus = 'pending' | 'completed';

export interface DailyTask {
  id: string;
  title: string;
  description: string;
  targetCoworkerId: CoworkerId;
  baseReward: number;
  puzzleTheme: PuzzleTheme;
  status: TaskStatus;
  completedInOvertime?: boolean;
  earnedAmount?: number;
  speedBonusAmount?: number;
  durationSeconds?: number;
  movesUsed?: number;
}

export type UpgradeId =
  | 'ultrawide_monitor'
  | 'ergonomic_chair'
  | 'personal_espresso'
  | 'desk_decor';

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  price: number;
  buffText: string;
  visualText: string;
  accentHex: string;
}

export type ActiveScene = 'HOME' | 'NEIGHBORHOOD' | 'PUBLIC_SPACE' | 'OFFICE';

export type CommuteOptionId = 'angkot' | 'ojek' | 'walk';

export type GameScreen =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'WEEKEND_DECISION'
  | 'COMMUTE_SELECT'
  | 'COMMUTE_HOME'
  | 'KITCHEN_MENU'
  | 'WARUNG_MENU'
  | 'WARTEG_MENU'
  | 'SWALAYAN_MENU'
  | 'CITIZEN_DIALOG'
  | 'JOGGING_MINIGAME'
  | 'PROJECT_SELECT'
  | 'PUZZLE'
  | 'PROJECT_COMPLETE'
  | 'SHOP'
  | 'OVERTIME_DECISION'
  | 'DAY_SUMMARY';

export type PipelineStage =
  | 'PM_TASKS'
  | 'PM_TO_DESIGNER'
  | 'DESIGNER_WORK'
  | 'DESIGNER_TO_PM'
  | 'PM_MID_SPRINT'
  | 'PM_TO_DEV'
  | 'DESIGNER_TO_DEV'
  | 'DEV_WORK'
  | 'DEV_TO_QA'
  | 'QA_WORK'
  | 'QA_TO_PM'
  | 'COMPLETED';

export type ProjectScale = 'Kecil' | 'Menengah' | 'Besar';

export interface ProjectContractTaskBlueprint {
  title: string;
  description: string;
  puzzleTheme: PuzzleTheme;
}

export type PmDecisionEventId = 'client_revisi_mendadak' | 'bug_kritis_jumat';

export interface PmDecisionOption {
  id: string;
  label: string;
  effectSummary: string;
  minReputation?: number;
  payoutDelta?: number;
  workloadDelta?: number;
  qualityDelta?: number;
}

export interface PmDecisionEvent {
  id: PmDecisionEventId;
  title: string;
  senderLabel: string;
  description: string;
  options: PmDecisionOption[];
}

export type CareerRankId =
  | 'junior_pm'
  | 'senior_pm'
  | 'project_lead'
  | 'head_of_project';

export interface CareerRankDefinition {
  id: CareerRankId;
  title: string;
  minMilestones: number;
  feeBonusRatio: number;
  accentHex: string;
}

export type SkillId =
  | 'kopi_hemat'
  | 'typing_cepat'
  | 'networking'
  | 'tahan_banting';

export interface SkillDefinition {
  id: SkillId;
  name: string;
  costSp: number;
  effectSummary: string;
  description: string;
  accentHex: string;
}

export type MilestoneId =
  | 'first_project'
  | 'five_projects'
  | 'perfect_quality'
  | 'hire_first_staff'
  | 'hire_four_staff'
  | 'office_tier_2'
  | 'office_tier_3'
  | 'home_tier_2'
  | 'home_tier_3'
  | 'high_reputation'
  | 'personal_millionaire'
  | 'first_prestige';

export interface MilestoneDefinition {
  id: MilestoneId;
  title: string;
  description: string;
  rewardSp: number;
  category: 'Proyek' | 'Tim & Kantor' | 'Hunian & Karier';
}

export interface ProjectContract {
  id: string;
  title: string;
  clientName: string;
  scale: ProjectScale;
  description: string;
  payout: number;
  deadlineDays: number;
  workloadPerStage: number;
  minReputation?: number;
  isEnterprise?: boolean;
  pmTasks: ProjectContractTaskBlueprint[];
}

export interface ActiveProjectState {
  contractId: string;
  title: string;
  clientName: string;
  scale: ProjectScale;
  payout: number;
  deadlineDays: number;
  startDay: number;
  workloadPerStage: number;
  stageWorkloadDone: number;
  stage: PipelineStage;
  stageProgress: number;
  qualityScore: number; // 0-100% Kualitas Produk
  triggeredDecisions?: PmDecisionEventId[];
  pmScore: number;
  designScore: number;
  codeScore: number;
  qaScore: number;
  boostCount: number;
  midSprintCompleted?: boolean;
}

export type OfficeTier = 1 | 2 | 3;

export type HomeTier = 1 | 2 | 3;

export interface HomeTierDefinition {
  tier: HomeTier;
  name: string;
  price: number;
  summary: string;
  facilities: string[];
  accentHex: string;
}

export type HiredStaffRole = 'uiux' | 'programmer' | 'qa';

export interface StaffCandidate {
  id: string;
  name: string;
  role: HiredStaffRole;
  roleLabel: string;
  hireCost: number;
  specialty: string;
  trait: StaffTrait;
  shirtColor: number;
  pantsColor: number;
  clothingStyle: CharacterClothingStyle;
  accentColor: number;
  hairColor: number;
  skinColor: number;
  hairStyle: ChibiHairStyle;
  hasRoundGlasses?: boolean;
  headsetPlacement?: 'head' | 'neck';
  headsetColor?: number;
  leftHandProp?: CharacterHandProp;
}

export interface HiredStaffMember {
  id: string;
  candidateId: string;
  name: string;
  role: HiredStaffRole;
  roleLabel: string;
  deskId: string;
  trait?: StaffTrait;
  shirtColor: number;
  pantsColor: number;
  clothingStyle: CharacterClothingStyle;
  accentColor: number;
  hairColor: number;
  skinColor: number;
  hairStyle: ChibiHairStyle;
  hasRoundGlasses?: boolean;
  headsetPlacement?: 'head' | 'neck';
  headsetColor?: number;
  leftHandProp?: CharacterHandProp;
}

export interface OfficeTierDefinition {
  tier: OfficeTier;
  name: string;
  price: number;
  maxStaff: number;
  workstationCount: number;
  speedBonusRatio: number;
  qualityBonusRatio: number;
  burnoutReductionPct: number;
  summary: string;
  facilities: string[];
  accentHex: string;
}

export interface WorkstationSlotConfig {
  id: string;
  minTier: OfficeTier;
  deskPosition: [number, number, number];
  seatPosition: [number, number, number];
  seatYaw: number;
  interactionPosition: [number, number, number];
  facingRight: boolean;
}

export interface ProjectCompletionData {
  title: string;
  clientName: string;
  scale: ProjectScale;
  basePayout: number;
  qualityBonus: number;
  totalPayout: number;
  officeSharePayout: number;
  pmScore: number;
  designScore: number;
  codeScore: number;
  qaScore: number;
  hqQualityBonusPoints?: number;
  totalQualityScore: number;
  qualityPct: number; // 0-100% Kualitas Produk
  grade: 'S' | 'A' | 'B' | 'C';
  daysTaken: number;
  deadlineDays: number;
  onDeadline: boolean;
  reputationDelta: number;
  newReputation: number;
  newOfficeBalance: number;
}

export interface InteractionTarget {
  type:
    | 'pm_desk'
    | 'coworker'
    | 'coffee_bar'
    | 'meeting_room'
    | 'server_room'
    | 'npc'
    | 'glass_board'
    | 'wall_whiteboard'
    | 'office_door'
    | 'home_bed'
    | 'home_bathroom'
    | 'home_kitchen'
    | 'home_door'
    | 'home_desk'
    | 'home_tv'
    | 'home_pool'
    | 'nb_house_door'
    | 'nb_warung'
    | 'nb_bus_stop'
    | 'nb_public_exit'
    | 'ps_neighborhood_exit'
    | 'ps_jogging'
    | 'ps_bench'
    | 'ps_citizen'
    | 'ps_warteg'
    | 'ps_swalayan';
  id: string;
  label: string;
  actionHint: string;
  distance: number;
}

export type OutdoorShopVenue = 'WARUNG' | 'WARTEG' | 'SWALAYAN';

export interface OutdoorShopItem {
  id: string;
  venue: OutdoorShopVenue;
  name: string;
  description: string;
  price: number;
  durationMinutes?: number;
  groceryPortions?: number;
  energyDelta?: number;
  hungerDelta?: number;
  stressDelta?: number;
  hygieneDelta?: number;
  badgeText?: string;
}

export interface ParkCitizenProfile {
  id: string;
  name: string;
  role: string;
  spawnPosition: [number, number, number];
  interactionPosition: [number, number, number];
  facingYaw: number;
  posture: 'standing' | 'seated' | 'strolling';
  strollWaypoints?: [number, number][];
  hairStyle: ChibiHairStyle;
  shirtColor: number;
  pantsColor: number;
  clothingStyle: CharacterClothingStyle;
  accentColor: number;
  hairColor: number;
  skinColor: number;
  hasRoundGlasses?: boolean;
  leftHandProp?: CharacterHandProp;
  greetings: string[];
  localTip: string;
}

export interface ReputationLogEntry {
  dayNumber: number;
  tasksCompleted: number;
  totalTasks: number;
  delta: number;
  reason: string;
  resultingReputation: number;
}

export interface RewardToast {
  id: number;
  title: string;
  subtitle: string;
  variant: 'money' | 'coffee' | 'warning';
}

export interface WeeklyRevenueItem {
  contractTitle: string;
  clientName: string;
  dayNumber: number;
  dayLabel: string;
  basePayout: number;
  qualityBonus: number;
  totalOfficeIncome: number;
}

export interface WeeklySummaryReport {
  weekNumber: number;
  projectsCompletedThisWeek: number;
  officeEarnedThisWeek: number;
  personalEarnedThisWeek: number;
  revenueItems: WeeklyRevenueItem[];
}

export interface DaySummaryData {
  dayNumber: number;
  calendarLabel: string;
  dayTypeLabel: 'HARI KERJA' | 'AKHIR PEKAN';
  isWeekend: boolean;
  tasksCompleted: number;
  totalTasks: number;
  contractsCompletedToday: number;
  officeEarningsToday: number;
  personalEarningsToday: number;
  onTimeBonus: number;
  activeProjectTitle: string | null;
  activeProjectStageLabel: string | null;
  leftEarly: boolean;
  wasOvertime: boolean;
  reputationChange: number;
  newReputation: number;
  nextDayStartingEnergy: number;
  newOfficeBalance: number;
  newPersonalWallet: number;
  weeklyReport: WeeklySummaryReport | null;
}
