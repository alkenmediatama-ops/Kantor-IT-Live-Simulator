import {
  AmbientNpcProfile,
  CareerRankDefinition,
  CoworkerId,
  CoworkerProfile,
  DailyTask,
  HiredStaffMember,
  HomeTier,
  HomeTierDefinition,
  MilestoneDefinition,
  OfficeTier,
  OfficeTierDefinition,
  OutdoorShopItem,
  ParkCitizenProfile,
  PipelineStage,
  PmDecisionEvent,
  PmDecisionEventId,
  ProfessionDefinition,
  ProjectContract,
  ProjectScale,
  PuzzleTheme,
  SkillDefinition,
  StaffCandidate,
  UpgradeDefinition,
  WorkstationSlotConfig,
} from '../types/game';
import { NavBounds } from '../three/navmesh';
import spatialMap from './spatialMap.json';

export const SPATIAL_MAP = spatialMap;
export const BASE_ROSTER_COUNT = 11;

export const INITIAL_OFFICE_BALANCE_RP = 2000000;
export const INITIAL_PERSONAL_WALLET_RP = 150000;
export const OVERTIME_PAY_MULTIPLIER = 1.5;
export const OFFICE_PAYOUT_SHARE = 1.0;
export const PRESTIGE_INCOME_BONUS_PER_LEVEL = 0.15;

export interface PuzzleTierEconomyConfig {
  gridSize: 3 | 4 | 5;
  scaleLabel: 'Ringan' | 'Sedang' | 'Berat';
  baseFeeRp: number;
  speedBonusRp: number;
  speedLimitSec: number;
}

export function getPuzzleTierConfig(
  scale: ProjectScale = 'Kecil'
): PuzzleTierEconomyConfig {
  switch (scale) {
    case 'Kecil':
      return {
        gridSize: 3,
        scaleLabel: 'Ringan',
        baseFeeRp: 40000,
        speedBonusRp: 15000,
        speedLimitSec: 15,
      };
    case 'Menengah':
      return {
        gridSize: 4,
        scaleLabel: 'Sedang',
        baseFeeRp: 65000,
        speedBonusRp: 25000,
        speedLimitSec: 35,
      };
    case 'Besar':
      return {
        gridSize: 5,
        scaleLabel: 'Berat',
        baseFeeRp: 100000,
        speedBonusRp: 40000,
        speedLimitSec: 60,
      };
  }
}

export interface TaskPayoutOptions {
  feeBonusRatio?: number;
  speedLimitMultiplier?: number;
}

export interface TaskPayoutBreakdown {
  baseFeeRp: number;
  speedBonusRp: number;
  earnedSpeedBonus: boolean;
  effectiveSpeedLimitSec: number;
  multiplier: number;
  totalRp: number;
  config: PuzzleTierEconomyConfig;
}

export function calculateTaskPayout(
  scale: ProjectScale,
  elapsedSeconds: number,
  isOvertimeShift: boolean,
  options: TaskPayoutOptions = {}
): TaskPayoutBreakdown {
  const config = getPuzzleTierConfig(scale);
  const speedLimitMultiplier = options.speedLimitMultiplier ?? 1;
  const effectiveSpeedLimitSec = Math.round(
    config.speedLimitSec * speedLimitMultiplier
  );
  const earnedSpeedBonus = elapsedSeconds < effectiveSpeedLimitSec;
  const speedBonusRp = earnedSpeedBonus ? config.speedBonusRp : 0;
  const overtimeMult = isOvertimeShift ? OVERTIME_PAY_MULTIPLIER : 1;
  const feeBonusMult = 1 + Math.max(0, options.feeBonusRatio ?? 0);
  const multiplier = overtimeMult * feeBonusMult;
  const totalRp = Math.round((config.baseFeeRp + speedBonusRp) * multiplier);
  return {
    baseFeeRp: config.baseFeeRp,
    speedBonusRp,
    earnedSpeedBonus,
    effectiveSpeedLimitSec,
    multiplier,
    totalRp,
    config,
  };
}

export const NPC_BASE_WORKLOAD_PER_SEC = 10;
export const NPC_MOTIVATE_PROGRESS_POINTS = 15;
export const NPC_MOTIVATE_ENERGY_COST = 6;
export const NPC_MOTIVATE_COOLDOWN_SEC = 8;

export const TASK_REWARD_RP = 150000;
export const ON_TIME_BONUS_RP = 100000;
export const DECOR_REWARD_BONUS_RP = 50000;
export const COFFEE_PRICE_RP = 25000;
export const COFFEE_ENERGY_RESTORE = 30;

export const HOME_WAKE_MINUTES = 6 * 60 + 30; // 06:30
export const HOME_EVENING_REGULAR_MINUTES = 18 * 60; // 18:00
export const HOME_EVENING_OVERTIME_MINUTES = 21 * 60 + 30; // 21:30
export const HOME_BEDTIME_MIN_MINUTES = 16 * 60; // 16:00
export const SHOWER_DURATION_MIN = 15;
export const COOK_DURATION_MIN = 20;
export const INITIAL_GROCERY_STOCK = 5;
export const GROCERY_PACK_PRICE_RP = 30000;
export const GROCERY_PACK_PORTIONS = 3;
export const HUNGER_COOK_RESTORE = 45;
export const COOK_ENERGY_RESTORE = 15;
export const LOW_HUNGER_THRESHOLD = 25;
export const OFFICE_START_MINUTES = 9 * 60; // 09:00
export const ANGKOT_FARE_RP = 10000;
export const ANGKOT_COMMUTE_MIN = 40;
export const ANGKOT_COMMUTE_DELAY_MIN = 60;
export const ANGKOT_DELAY_CHANCE = 0.3;
export const ANGKOT_LATE_REP_PENALTY = 2;
export const OJEK_FARE_RP = 25000;
export const OJEK_COMMUTE_MIN = 20;
export const WALK_COMMUTE_MIN = 60;
export const WALK_LATE_REP_PENALTY = 2;
export const LATE_ARRIVAL_REP_PENALTY = 2;
export const MISSED_DEADLINE_REP_PENALTY = 8;
export const LOW_QUALITY_REP_PENALTY = 5;
export const WEEKEND_PIC_ALLOWANCE_RP = 50000;

export const RETURN_ANGKOT_FARE_RP = 10000;
export const RETURN_ANGKOT_MIN = 50; // 17:50 from 17:00
export const RETURN_ANGKOT_TRAFFIC_MIN = 65; // 18:05 from 17:00 if traffic
export const RETURN_ANGKOT_TRAFFIC_CHANCE = 0.3;
export const RETURN_ANGKOT_ENERGY_COST = 5;
export const RETURN_OJEK_FARE_RP = 25000;
export const RETURN_OJEK_MIN = 20; // 17:20 from 17:00
export const RETURN_WALK_MIN = 75;
export const RETURN_WALK_ENERGY_COST = 12;

export const INITIAL_STRESS = 10;
export const HIGH_STRESS_THRESHOLD = 75;
export const HIGH_STRESS_ENERGY_MULT = 1.4;
export const TASK_STRESS_GAIN = 5;
export const OVERTIME_TASK_STRESS_GAIN = 10;
export const OVERTIME_START_STRESS_GAIN = 12;
export const SLEEP_STRESS_RELIEF = 35;

export const JOGGING_DURATION_MIN = 30;
export const JOGGING_STRESS_RELIEF = 25;
export const JOGGING_PERFECT_STRESS_RELIEF = 40;
export const JOGGING_GOOD_STRESS_RELIEF = 25;
export const JOGGING_BASE_STRESS_RELIEF = 15;
export const JOGGING_PERFECT_BUFF_PCT = 15;
export const JOGGING_GOOD_BUFF_PCT = 10;
export const JOGGING_HUNGER_COST = 10;
export const JOGGING_MINIGAME_SECONDS = 12;
export const JOGGING_MAX_BREATHS = 5;
export const BENCH_RELAX_DURATION_MIN = 20;
export const BENCH_STRESS_RELIEF = 20;
export const CITIZEN_STRESS_RELIEF = 10;
export const TV_RELAX_DURATION_MIN = 15;
export const TV_STRESS_RELIEF = 25;
export const POOL_DURATION_MIN = 20;
export const POOL_STRESS_RELIEF = 50;
export const POOL_SPORT_BUFF_PCT = 20;

export function calculateEffectiveEnergyCost(
  baseCost: number,
  hunger: number,
  hasFreshBuff: boolean,
  stress = 0,
  sportBuff: boolean | number = false
): number {
  const hungerMult = hunger < LOW_HUNGER_THRESHOLD ? 1.5 : 1.0;
  const stressMult = stress > HIGH_STRESS_THRESHOLD ? HIGH_STRESS_ENERGY_MULT : 1.0;
  const freshMult = hasFreshBuff ? 0.85 : 1.0;
  const sportPct =
    typeof sportBuff === 'number'
      ? Math.max(0, sportBuff)
      : sportBuff
        ? 10
        : 0;
  const sportMult = Math.max(0.5, 1 - sportPct / 100);
  return Math.max(
    1,
    Math.round(baseCost * hungerMult * stressMult * freshMult * sportMult)
  );
}

export const WARUNG_CATALOG: OutdoorShopItem[] = [
  {
    id: 'warung_groceries',
    venue: 'WARUNG',
    name: 'Stok Bahan Masak',
    description: 'Beli bahan dapur segar untuk dimasak di rumah (+3 Porsi).',
    price: 25000,
    groceryPortions: 3,
    badgeText: '+3 Porsi Stok',
  },
  {
    id: 'warung_energy_drink',
    venue: 'WARUNG',
    name: 'Minuman Energi',
    description: 'Minuman dingin penyegar badan instan sebelum berangkat kerja.',
    price: 15000,
    energyDelta: 30,
    badgeText: '+30% Energi',
  },
  {
    id: 'warung_gorengan_kopi',
    venue: 'WARUNG',
    name: 'Gorengan & Kopi Sachet',
    description: 'Camilan hangat teras warung yang mengenyangkan dan menenangkan pikiran.',
    price: 10000,
    hungerDelta: 20,
    stressDelta: -10,
    badgeText: '+20% Kenyang · -10% Stress',
  },
];

export const WARTEG_CATALOG: OutdoorShopItem[] = [
  {
    id: 'warteg_nasi_rames',
    venue: 'WARTEG',
    name: 'Nasi Rames Komplit',
    description: 'Seporsi nasi hangat dengan rendang/ayam, orek tempe, sayur & sambal (+20 Menit).',
    price: 18000,
    durationMinutes: 20,
    hungerDelta: 60,
    energyDelta: 15,
    badgeText: '+60% Kenyang · +15% Energi',
  },
  {
    id: 'warteg_soto_teh',
    venue: 'WARTEG',
    name: 'Soto Ayam & Es Teh Manis',
    description: 'Kuah soto hangat menyegarkan plus es teh manis untuk melepas penat (+15 Menit).',
    price: 16000,
    durationMinutes: 15,
    hungerDelta: 45,
    energyDelta: 10,
    stressDelta: -8,
    badgeText: '+45% Kenyang · +10% Energi · -8% Stress',
  },
];

export const SWALAYAN_CATALOG: OutdoorShopItem[] = [
  {
    id: 'swalayan_groceries',
    venue: 'SWALAYAN',
    name: 'Paket Bahan Masak Kulkas',
    description: 'Belanja sayur, telur & lauk siap masak untuk stok dapur di Kos (+3 Porsi).',
    price: 24000,
    groceryPortions: 3,
    badgeText: '+3 Porsi Stok',
  },
  {
    id: 'swalayan_isotonic',
    venue: 'SWALAYAN',
    name: 'Minuman Isotonik Dingin',
    description: 'Mengembalikan stamina tubuh dengan cepat setelah beraktivitas.',
    price: 16000,
    energyDelta: 35,
    stressDelta: -5,
    badgeText: '+35% Energi · -5% Stress',
  },
  {
    id: 'swalayan_roti_susu',
    venue: 'SWALAYAN',
    name: 'Roti Gandum & Susu UHT',
    description: 'Sarapan praktis bergizi untuk mengganjal perut kapan saja.',
    price: 14000,
    hungerDelta: 35,
    stressDelta: -5,
    badgeText: '+35% Kenyang · -5% Stress',
  },
  {
    id: 'swalayan_matcha_relax',
    venue: 'SWALAYAN',
    name: 'Teh Matcha & Camilan Santai',
    description: 'Camilan cepat saji & teh hijau dingin untuk melepas penat kerja.',
    price: 18000,
    energyDelta: 15,
    hungerDelta: 15,
    stressDelta: -12,
    badgeText: '+15% Energi · +15% Kenyang · -12% Stress',
  },
  {
    id: 'swalayan_vitamin_relax',
    venue: 'SWALAYAN',
    name: 'Vitamin & Suplemen Anti-Stress',
    description: 'Vitamin B-Complex & herbal penenang pikiran agar fokus tetap terjaga.',
    price: 22000,
    energyDelta: 10,
    stressDelta: -25,
    badgeText: '-25% Stress · +10% Energi',
  },
];

export const PARK_CITIZENS: ParkCitizenProfile[] = [
  {
    id: 'warga_pak_rt',
    name: 'Pak Hendro',
    role: 'Ketua RT & Pegiat Jogging',
    spawnPosition: [-3.4, 0, -2.1],
    interactionPosition: [-2.2, 0, -1.7],
    facingYaw: 0.75,
    posture: 'strolling',
    strollWaypoints: [
      [-3.4, -2.1],
      [2.6, -2.1],
      [2.6, 2.3],
      [-3.4, 2.3],
    ],
    hairStyle: 'short_quiff',
    shirtColor: 0x0ea5e9,
    pantsColor: 0x334155,
    clothingStyle: 'shirt',
    accentColor: 0x38bdf8,
    hairColor: 0x475569,
    skinColor: 0xe2a885,
    hasRoundGlasses: true,
    greetings: [
      'Pagi atau sore, Kevin! Jangan lupa gerak badan di jalur jogging biar pikiran tetap jernih menghadapi deadline kantor.',
      'Wah, rajin juga mampir ke Taman Kota! Suasana hijau begini ampuh menurunkan penat kerja, lho.',
    ],
    localTip: 'Tips Lingkungan: Jogging di Taman mengurangi 30% Stress dan memberi bonus efisiensi energi!',
  },
  {
    id: 'warga_mbak_rina',
    name: 'Rina Oktaviani',
    role: 'Desainer Lepas & Tetangga Kos',
    spawnPosition: [-3.8, 0, 1.35],
    interactionPosition: [-2.6, 0, 1.35],
    facingYaw: 1.4,
    posture: 'seated',
    hairStyle: 'parted_soft',
    shirtColor: 0xf43f5e,
    pantsColor: 0x475569,
    clothingStyle: 'hoodie',
    accentColor: 0xfb7185,
    hairColor: 0x3b2820,
    skinColor: 0xe8b496,
    leftHandProp: 'tablet',
    greetings: [
      'Hai Kevin! Aku sering cari inspirasi desain di bangku taman ini sambil dengar angin sore.',
      'Kalau proyek lagi berat dan Stress di atas 75%, istirahat sebentar di taman sebelum kerja lagi ya!',
    ],
    localTip: 'Tips Lingkungan: Duduk santai di Bangku Taman menurunkan 20% Stress secara gratis!',
  },
  {
    id: 'warga_mas_eko',
    name: 'Mas Eko',
    role: 'Pengusaha Kuliner Tetangga',
    spawnPosition: [2.2, 0, 3.6],
    interactionPosition: [1.3, 0, 3.3],
    facingYaw: -0.9,
    posture: 'standing',
    hairStyle: 'short_quiff',
    shirtColor: 0x10b981,
    pantsColor: 0x1e293b,
    clothingStyle: 'vest',
    accentColor: 0x34d399,
    hairColor: 0x22252a,
    skinColor: 0xdfb18e,
    leftHandProp: 'coffee_cup',
    greetings: [
      'Halo Mas Kevin! Kalau lapar sepulang lembur, mampir saja ke Warteg sebelah, lauknya masih hangat dan harganya bersahabat!',
      'Di Warteg Nasi Rames cuma Rp 18.000 tapi langsung bikin kenyang 60% dan energi nambah!',
    ],
    localTip: 'Tips Kuliner: Warteg buka pagi hingga malam untuk mengisi ulang Kenyang & Energi!',
  },
  {
    id: 'warga_bu_dewi',
    name: 'Ibu Dewi',
    role: 'Warga Kompleks & Pencinta Tanaman',
    spawnPosition: [-0.8, 0, -4.1],
    interactionPosition: [-0.4, 0, -3.1],
    facingYaw: 0.25,
    posture: 'strolling',
    strollWaypoints: [
      [-1.4, -4.1],
      [1.2, -4.1],
      [1.2, -2.9],
      [-1.4, -2.9],
    ],
    hairStyle: 'bun_bangs',
    shirtColor: 0xa855f7,
    pantsColor: 0xd6bfa6,
    clothingStyle: 'shirt',
    accentColor: 0xc084fc,
    hairColor: 0x462d1f,
    skinColor: 0xe6b494,
    hasRoundGlasses: true,
    greetings: [
      'Halo Nak Kevin! Jangan lupa stok bahan masak di kulkas Kos ya. Bisa beli di Warung Bu Sari atau di Swalayan sini.',
      'Menyapa tetangga setiap hari bikin suasana hati lebih tenang dan ringan!',
    ],
    localTip: 'Tips Belanja: Warung & Swalayan menjual Stok Bahan Masak (+3 Porsi) lebih hemat!',
  },
  {
    id: 'warga_dik_bintang',
    name: 'Bintang Pratama',
    role: 'Mahasiswa & Atlet Kalistenik',
    spawnPosition: [-1.4, 0, 3.6],
    interactionPosition: [-0.6, 0, 2.8],
    facingYaw: -2.4,
    posture: 'standing',
    hairStyle: 'short_quiff',
    shirtColor: 0xf59e0b,
    pantsColor: 0x334155,
    clothingStyle: 'hoodie',
    accentColor: 0xfbbf24,
    hairColor: 0x1e2024,
    skinColor: 0xe5b290,
    greetings: [
      'Yo Bang Kevin! Alat pull-up dan lintasan jogging di tengah taman lagi sepi tuh, ayo olahraga bareng!',
      'Habis olahraga 30 menit, badan berasa bugar banget buat menghadapi proyek berat di kantor!',
    ],
    localTip: 'Tips Kebugaran: Buff Bugar dari olahraga memangkas boros energi kerja sebesar 10%!',
  },
];

export function getProjectWorkloadByScale(scale: ProjectScale): number {
  switch (scale) {
    case 'Kecil':
      return 400;
    case 'Menengah':
      return 1000;
    case 'Besar':
      return 2000;
  }
}

export function getProjectDifficultyLabel(scale: ProjectScale): string {
  switch (scale) {
    case 'Kecil':
      return 'Ringan';
    case 'Menengah':
      return 'Sedang';
    case 'Besar':
      return 'Berat';
  }
}

export const DAY_NAMES_ID = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
] as const;

export interface CalendarInfo {
  dayNumber: number;
  dayOfWeekIndex: number; // 0 = Senin ... 6 = Minggu
  dayName: (typeof DAY_NAMES_ID)[number];
  weekNumber: number;
  isWeekend: boolean;
  isFriday: boolean;
  dayTypeLabel: 'HARI KERJA' | 'AKHIR PEKAN';
  calendarLabel: string;
}

export function getCalendarInfo(dayNumber: number): CalendarInfo {
  const safeIdx = Math.max(0, Math.floor(dayNumber) - 1);
  const dayOfWeekIndex = safeIdx % 7;
  const dayName = DAY_NAMES_ID[dayOfWeekIndex];
  const weekNumber = Math.floor(safeIdx / 7) + 1;
  const isWeekend = dayOfWeekIndex >= 5;
  const isFriday = dayOfWeekIndex === 4;
  return {
    dayNumber: safeIdx + 1,
    dayOfWeekIndex,
    dayName,
    weekNumber,
    isWeekend,
    isFriday,
    dayTypeLabel: isWeekend ? 'AKHIR PEKAN' : 'HARI KERJA',
    calendarLabel: `${dayName}, Minggu ke-${weekNumber}`,
  };
}

export const PROFESSIONS: ProfessionDefinition[] = [
  {
    id: 'pm',
    title: 'Project Manager (PM)',
    shortLabel: 'PM',
    summary:
      'Menyusun Product Roadmap, memprioritaskan backlog sprint, mereview wireframe UI, dan mengirim hasil ke tim QA & Developer.',
    available: true,
    accentHex: '#F59E0B',
    statusText: 'Aktif · Siap Bekerja',
  },
  {
    id: 'uiux',
    title: 'UI/UX Designer',
    shortLabel: 'UI/UX',
    summary:
      'Merancang sistem desain, alur layar, dan prototipe antarmuka pengguna.',
    available: false,
    accentHex: '#EC4899',
    statusText: 'Segera Hadir / Terkunci',
  },
  {
    id: 'programmer',
    title: 'Programmer',
    shortLabel: 'Programmer',
    summary:
      'Mengembangkan layanan backend API, komponen frontend, serta pengujian sistem.',
    available: false,
    accentHex: '#38BDF8',
    statusText: 'Segera Hadir / Terkunci',
  },
];

export const UPGRADE_CATALOG: UpgradeDefinition[] = [
  {
    id: 'ultrawide_monitor',
    name: 'Monitor Ultrawide',
    price: 300000,
    buffText:
      'Membuka tombol "Petunjuk (Hint)" di puzzle 3×3 untuk menyorot keping yang tepat.',
    visualText:
      'Menambahkan setup monitor ganda ultrawide 3D di stasiun PM Zone B.',
    accentHex: '#38BDF8',
  },
  {
    id: 'ergonomic_chair',
    name: 'Kursi Ergonomis',
    price: 450000,
    buffText:
      'Mengurangi konsumsi Energi per tugas normal dari 15% menjadi 10%.',
    visualText:
      'Mengganti kursi kuning PM di Zone B dengan kursi ergonomis sandaran tinggi.',
    accentHex: '#A78BFA',
  },
  {
    id: 'personal_espresso',
    name: 'Mesin Espresso Kantor',
    price: 600000,
    buffText: 'Tombol "Beli Kopi" menjadi gratis (Rp 0) sebanyak 1× setiap hari.',
    visualText:
      'Menempatkan mesin kopi mini & cangkir di meja kolaborasi PM Zone B.',
    accentHex: '#F59E0B',
  },
  {
    id: 'desk_decor',
    name: 'Tanaman Hias & Action Figure',
    price: 250000,
    buffText:
      'Menambah bonus kualitas rilis proyek untuk Kas Kantor sebesar +Rp 50.000.',
    visualText:
      'Menambahkan pot tanaman sukulen dan figur mini di meja kerja PM Zone B.',
    accentHex: '#10B981',
  },
];

// PM (Kevin Wijaya) spawns at the 3D office entrance/exit door at arrival and sits at Zone B top-corner chair
export const OFFICE_DOOR_INTERACT_POS: [number, number, number] = [-7.75, 0, 6.48];
export const ENTRANCE_POSITION: [number, number, number] = [-7.75, 0, 6.48];
export const WHITEBOARD_INTERACT_POS: [number, number, number] = [-7.95, 0, -4.5];
export const PM_DESK_POSITION: [number, number, number] = [-3.5, 0, -4.7];
export const PM_SEAT_POSITION: [number, number, number] = [-4.52, 0, -5.72];
export const PM_SEAT_YAW = Math.PI * 0.25;
export const PM_INTERACT_POS: [number, number, number] = [-5.55, 0, -5.95];

// Coffee break bound directly to Zone E Lounge Coffee Table (Tier 1) and Left-Wall Pantry / Breakout Lounge (Tier 2+)
export const COFFEE_BAR_POSITION: [number, number, number] = [0.1, 0, 5.2];
export const COFFEE_INTERACT_POS: [number, number, number] = [0.1, 0, 4.15];
export const PANTRY_INTERACT_POS: [number, number, number] = [-7.3, 0, 9.7];
export const LOUNGE_T2_COFFEE_INTERACT_POS: [number, number, number] = [4.4, 0, 10.0];
export const MEETING_ROOM_TABLE_POS: [number, number, number] = [-3.1, 0, 10.15];
export const MEETING_ROOM_INTERACT_POS: [number, number, number] = [-4.95, 0, 8.2];
export const SERVER_ROOM_T3_INTERACT_POS: [number, number, number] = [13.6, 0, -3.1];
export const EXEC_PM_DESK_POS: [number, number, number] = [15.85, 0, 9.8];
export const EXEC_PM_SEAT_POS: [number, number, number] = [16.85, 0, 9.8];
export const EXEC_PM_SEAT_YAW = -Math.PI / 2;
export const EXEC_PM_INTERACT_POS: [number, number, number] = [14.2, 0, 9.8];

export const TEAM_BRIEFING_SPEED_BONUS = 0.1;
export const TEAM_BRIEFING_ENERGY_COST = 10;

// 4 Primary Coworkers (Stage 1 UI/UX: Alya, Stage 2 Programmer: Arga, Stage 3 QA: Bimo, plus Naya)
export const COWORKERS: Record<CoworkerId, CoworkerProfile> = {
  bimo: {
    id: 'bimo',
    name: 'Bimo Santoso',
    role: 'QA / Tester (Zone A - Wall)',
    trait: {
      name: 'Ambisius',
      effectLabel: '+25% Efek Semangat',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    },
    zoneId: 'Zone_A_QA',
    deskAssetId: 'qa_desk_wall_1',
    deskPosition: [-7.95, 0, 3.15],
    interactionPosition: [-6.35, 0, 3.15],
    shirtColor: 0x4a77b5,
    pantsColor: 0xd6bfa6,
    clothingStyle: 'shirt',
    accentColor: 0x60a5fa,
    hairColor: 0x6b442a,
    skinColor: 0xe8b496,
    hairStyle: 'short_quiff',
    hasRoundGlasses: true,
    leftHandProp: 'laptop',
    greetingLine: 'Lingkungan QA & kontroler uji siap memverifikasi build proyek bersama Naya!',
    receivedLine: 'Build diterima! Saya dan Naya langsung jalankan QA testing paralel.',
  },
  naya: {
    id: 'naya',
    name: 'Naya Putri',
    role: 'QA Tester (Zone A - Wall)',
    trait: {
      name: 'Teliti',
      effectLabel: '+20% Kualitas QA',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    },
    zoneId: 'Zone_A_QA',
    deskAssetId: 'qa_desk_wall_2',
    deskPosition: [-7.95, 0, 0.65],
    interactionPosition: [-6.35, 0, 0.65],
    shirtColor: 0x3d6347,
    pantsColor: 0xd6bfa6,
    clothingStyle: 'shirt',
    accentColor: 0x60a5fa,
    hairColor: 0x6b442a,
    skinColor: 0xe6b494,
    hairStyle: 'bun_bangs',
    hasRoundGlasses: true,
    leftHandProp: 'clipboard',
    greetingLine: 'Checklist regresi & skenario QA otomatis siap dijalankan.',
    receivedLine: 'Sip! Hasil sprint langsung masuk pipeline uji regresi QA.',
  },
  arga: {
    id: 'arga',
    name: 'Arga Pratama',
    role: 'Programmer (Zone A - Island)',
    trait: {
      name: 'Cepat',
      effectLabel: '+20% Kecepatan Dev · -10% Kualitas',
      badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    },
    zoneId: 'Zone_A_Dev',
    deskAssetId: 'dev_desk_island_ne',
    deskPosition: [-3.0, 0, 0.7],
    interactionPosition: [-1.35, 0, 0.7],
    shirtColor: 0x2d3139,
    pantsColor: 0x3f434a,
    clothingStyle: 'hoodie',
    accentColor: 0x38bdf8,
    hairColor: 0x22252a,
    skinColor: 0xe2a885,
    hairStyle: 'short_quiff',
    headsetPlacement: 'neck',
    headsetColor: 0x334155,
    leftHandProp: 'laptop',
    greetingLine: 'Repositori kode siap membangun fitur setelah desain UI rampung!',
    receivedLine: 'Desain UI diterima! Lanjut menulis kode fitur inti proyek.',
  },
  alya: {
    id: 'alya',
    name: 'Alya Maharani',
    role: 'UI/UX Designer (Zone A - Island)',
    trait: {
      name: 'Kreatif',
      effectLabel: '+15% Kecepatan UI/UX',
      badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-500/40',
    },
    zoneId: 'Zone_A_Dev',
    deskAssetId: 'dev_desk_island_se',
    deskPosition: [-3.0, 0, 3.1],
    interactionPosition: [-1.35, 0, 3.1],
    shirtColor: 0x7c4dff,
    pantsColor: 0x474b54,
    clothingStyle: 'hoodie',
    accentColor: 0xf472b6,
    hairColor: 0x3b2f2f,
    skinColor: 0xe8b496,
    hairStyle: 'bun_bangs',
    headsetPlacement: 'neck',
    headsetColor: 0xf472b6,
    leftHandProp: 'laptop',
    greetingLine: 'Meja desain UI/UX siap merancang antarmuka begitu spesifikasi PM turun.',
    receivedLine: 'Dokumen PM diterima! Saya langsung merancang antarmuka UI/UX.',
  },
};

export const COWORKER_LIST: CoworkerProfile[] = Object.values(COWORKERS);

// Remaining 6 Roster Characters (completing the 11-character chibi lineup)
export const AMBIENT_ROSTER: AmbientNpcProfile[] = [
  {
    id: 'clara_ba',
    name: 'Clara Wijaya',
    role: 'PMO · Project Management Officer (Zone B)',
    zoneId: 'Zone_B_PM_BA',
    spawnPosition: [-5.8, 0, -2.9],
    interactionPosition: [-5.8, 0, -3.7],
    facingYaw: 0.35,
    posture: 'standing',
    hairStyle: 'parted_soft',
    shirtColor: 0xf8fafc,
    pantsColor: 0xd6bfa6,
    clothingStyle: 'shirt',
    accentColor: 0x60a5fa,
    hairColor: 0x6b442a,
    skinColor: 0xe6b494,
    hasCrossbodyBag: true,
    greetingLine:
      'Sebagai PMO, saya menjadwalkan briefing client di Meja Rapat dan memastikan alur kontrak proyek lancar.',
  },
  {
    id: 'dimas_it',
    name: 'Dimas Saputra',
    role: 'IT Support (Zone C)',
    zoneId: 'Zone_C_IT_Support',
    spawnPosition: [5.55, 0, 1.54],
    interactionPosition: [5.55, 0, 0.55],
    facingYaw: 0,
    posture: 'seated',
    hairStyle: 'short_quiff',
    headsetPlacement: 'head',
    headsetColor: 0x1e293b,
    shirtColor: 0x2c3e66,
    pantsColor: 0x474b54,
    clothingStyle: 'shirt',
    accentColor: 0x60a5fa,
    hairColor: 0x523624,
    skinColor: 0xdfb18e,
    hasCrossbodyBag: true,
    greetingLine:
      'Helpdesk Zone C siap menangani tiket perangkat dan akses tim!',
  },
  {
    id: 'clara_it',
    name: 'Clara Wijaya',
    role: 'IT Support (Zone C)',
    zoneId: 'Zone_C_IT_Support',
    spawnPosition: [6.85, 0, 1.45],
    interactionPosition: [6.2, 0, 0.55],
    facingYaw: -0.35,
    posture: 'standing',
    hairStyle: 'parted_soft',
    shirtColor: 0x93c5fd,
    pantsColor: 0xd6bfa6,
    clothingStyle: 'shirt',
    accentColor: 0x60a5fa,
    hairColor: 0x6b442a,
    skinColor: 0xe6b494,
    hasCrossbodyBag: true,
    leftHandProp: 'tablet',
    greetingLine:
      'Laporan tiket IT Support dan akun akses perangkat sedang dipantau rapi!',
  },
  {
    id: 'sinta_it',
    name: 'Sinta Maharani',
    role: 'IT Support (Zone C)',
    zoneId: 'Zone_C_IT_Support',
    spawnPosition: [4.35, 0, 1.48],
    interactionPosition: [4.35, 0, 0.55],
    facingYaw: 0,
    posture: 'standing',
    hairStyle: 'parted_soft',
    headsetPlacement: 'head',
    headsetColor: 0xe2e8f0,
    shirtColor: 0xfaf5ef,
    pantsColor: 0x574c45,
    clothingStyle: 'shirt',
    accentColor: 0x60a5fa,
    hairColor: 0x523624,
    skinColor: 0xe8b496,
    hasCrossbodyBag: true,
    leftHandProp: 'coffee_cup',
    greetingLine:
      'Multimeter dan cable tester sudah dikalibrasi untuk pengecekan.',
  },
  {
    id: 'dika_net',
    name: 'Dika Ramadhan',
    role: 'Network Engineer (Zone D)',
    zoneId: 'Zone_D_Network',
    spawnPosition: [4.25, 0, -4.3],
    interactionPosition: [4.25, 0, -3.4],
    facingYaw: Math.PI * 0.85,
    posture: 'standing',
    hairStyle: 'short_quiff',
    hasBlueCableCoil: true,
    shirtColor: 0x5c4738,
    vestColor: 0xc29b6e,
    pantsColor: 0x8c7355,
    clothingStyle: 'vest',
    accentColor: 0x3b82f6,
    hairColor: 0x3d2b1f,
    skinColor: 0xdfb18e,
    greetingLine:
      'Rak server 1 dan gulungan kabel LAN Ethernet utama berjalan stabil 100%.',
  },
  {
    id: 'rani_net',
    name: 'Rani Kusuma',
    role: 'Network Engineer (Zone D)',
    zoneId: 'Zone_D_Network',
    spawnPosition: [7.1, 0, -4.35],
    interactionPosition: [6.8, 0, -3.5],
    facingYaw: Math.PI,
    posture: 'standing',
    hairStyle: 'bob_ponytail',
    hasRoundGlasses: true,
    hasBlueCableCoil: true,
    leftHandProp: 'tablet',
    shirtColor: 0x5a725c,
    vestColor: 0xc29b6e,
    pantsColor: 0x737d63,
    clothingStyle: 'vest',
    accentColor: 0x3b82f6,
    hairColor: 0x523624,
    skinColor: 0xe6b494,
    greetingLine:
      'Router Wi-Fi dan latensi antar-rack di Ruang Server terpantau aman.',
  },
];

interface TaskBlueprint {
  title: string;
  description: string;
  targetCoworkerId: CoworkerId;
  puzzleTheme: PuzzleTheme;
}

const DAY_TASK_POOLS: TaskBlueprint[][] = [
  [
    {
      title: 'Susun Product Roadmap',
      description:
        'Rangkai urutan milestone produk dan teruskan ke Arga (Developer).',
      targetCoworkerId: 'arga',
      puzzleTheme: 'sprint_roadmap',
    },
    {
      title: 'Prioritaskan Backlog Sprint',
      description:
        'Urutkan kebutuhan fitur inti untuk diuji Naya (QA Tester).',
      targetCoworkerId: 'naya',
      puzzleTheme: 'api_architecture',
    },
    {
      title: 'Review Wireframe & QA',
      description:
        'Cocokkan struktur antarmuka layar dan kirim ke Bimo (QA Tester).',
      targetCoworkerId: 'bimo',
      puzzleTheme: 'ui_wireframe',
    },
    {
      title: 'Finalisasi Dokumen PRD',
      description:
        'Lengkapi spesifikasi fitur utama untuk diserahkan ke Alya (Developer).',
      targetCoworkerId: 'alya',
      puzzleTheme: 'prd_blueprint',
    },
  ],
  [
    {
      title: 'Sinkronisasi Peta Jalan Q2',
      description:
        'Susun jadwal rilis kuartal dan koordinasikan ke Bimo (QA Tester).',
      targetCoworkerId: 'bimo',
      puzzleTheme: 'sprint_roadmap',
    },
    {
      title: 'Rancang Alur Pipeline Data',
      description:
        'Susun blok aliran event real-time untuk Arga (Developer).',
      targetCoworkerId: 'arga',
      puzzleTheme: 'data_pipeline',
    },
    {
      title: 'Evaluasi Skenario Regresi',
      description:
        'Finalisasi daftar uji otomatis untuk dijalankan Naya (QA Tester).',
      targetCoworkerId: 'naya',
      puzzleTheme: 'qa_checklist',
    },
    {
      title: 'Audit Gerbang Rilis Aplikasi',
      description:
        'Selesaikan urutan verifikasi rilis untuk dijalankan Alya (Developer).',
      targetCoworkerId: 'alya',
      puzzleTheme: 'ui_wireframe',
    },
  ],
];

export const PIPELINE_RELAY_NPCS = {
  designer: 'alya' as CoworkerId,
  dev: 'arga' as CoworkerId,
  qa: 'bimo' as CoworkerId,
};

export const PIPELINE_STAGE_NPCS: Record<
  'DESIGNER_WORK' | 'DEV_WORK' | 'QA_WORK',
  CoworkerId[]
> = {
  DESIGNER_WORK: ['alya'],
  DEV_WORK: ['arga'],
  QA_WORK: ['bimo', 'naya'],
};

export const PROJECT_CONTRACTS: ProjectContract[] = [
  {
    id: 'contract-web-profil',
    title: 'Website Profil Perusahaan',
    clientName: 'PT Sinar Mandiri',
    scale: 'Kecil',
    description:
      'Situs company profile responsif dengan halaman layanan, portofolio, dan formulir kontak.',
    payout: 1000000,
    deadlineDays: 2,
    workloadPerStage: 400,
    pmTasks: [
      {
        title: 'Susun Struktur Halaman & PRD',
        description:
          'Rangkai peta navigasi website profil dan target konten utama klien.',
        puzzleTheme: 'prd_blueprint',
      },
      {
        title: 'Review Wireframe Landing Page',
        description:
          'Cocokkan tata letak hero, profil tim, dan kontak sebelum masuk desain UI.',
        puzzleTheme: 'ui_wireframe',
      },
    ],
  },
  {
    id: 'contract-kasir-umkm',
    title: 'Aplikasi Kasir UMKM',
    clientName: 'Kopi & Toko Nusantara',
    scale: 'Menengah',
    description:
      'Aplikasi POS kasir harian dengan manajemen stok barang, cetak struk, dan laporan omzet.',
    payout: 1500000,
    deadlineDays: 3,
    workloadPerStage: 1000,
    pmTasks: [
      {
        title: 'Susun Product Roadmap Kasir',
        description:
          'Tentukan prioritas fitur transaksi cepat, diskon, dan tutup kasir harian.',
        puzzleTheme: 'sprint_roadmap',
      },
      {
        title: 'Rancang Alur Data Stok & Struk',
        description:
          'Sinkronkan alur pencatatan stok keluar dengan modul backend kasir.',
        puzzleTheme: 'data_pipeline',
      },
      {
        title: 'Validasi Wireframe Layar POS',
        description:
          'Finalisasi kerangka tombol keranjang dan pembayaran untuk desainer UI/UX.',
        puzzleTheme: 'ui_wireframe',
      },
    ],
  },
  {
    id: 'contract-booking-klinik',
    title: 'Aplikasi Booking Klinik',
    clientName: 'Klinik Sehat Sentosa',
    scale: 'Besar',
    description:
      'Sistem reservasi jadwal dokter, antrean pasien real-time, dan notifikasi pengingat kunjungan.',
    payout: 2500000,
    deadlineDays: 4,
    workloadPerStage: 2000,
    pmTasks: [
      {
        title: 'Susun Roadmap Antrean Pasien',
        description:
          'Petakan alur pendaftaran poli, jadwal dokter, dan estimasi waktu tunggu.',
        puzzleTheme: 'sprint_roadmap',
      },
      {
        title: 'Arsitektur API Jadwal Klinik',
        description:
          'Rangkai konektivitas jadwal praktik dokter dengan sistem booking pasien.',
        puzzleTheme: 'api_architecture',
      },
      {
        title: 'Finalisasi PRD & Gerbang QA Klinik',
        description:
          'Kunci spesifikasi keamanan data pasien dan standar uji kualitas rilis.',
        puzzleTheme: 'qa_checklist',
      },
    ],
  },
  {
    id: 'contract-erp-enterprise',
    title: 'Platform ERP Enterprise',
    clientName: 'PT Nusantara Logistik Tbk',
    scale: 'Besar',
    minReputation: 80,
    isEnterprise: true,
    description:
      'Integrasi modul inventaris gudang nasional, pelacakan armada real-time, dan pelaporan keuangan otomatis.',
    payout: 5500000,
    deadlineDays: 5,
    workloadPerStage: 2400,
    pmTasks: [
      {
        title: 'Blueprint Arsitektur ERP Gudang',
        description:
          'Susun dokumen kebutuhan sistem inventaris dan integrasi multi-cabang.',
        puzzleTheme: 'prd_blueprint',
      },
      {
        title: 'Alur Pipeline Data Armada',
        description:
          'Sinkronkan telemetri pengiriman armada dengan dasbor manajemen pusat.',
        puzzleTheme: 'data_pipeline',
      },
      {
        title: 'Audit API & Kesiapan Rilis ERP',
        description:
          'Validasi integrasi lintas departemen sebelum masuk desain antarmuka.',
        puzzleTheme: 'api_architecture',
      },
    ],
  },
  {
    id: 'contract-fintech-bank',
    title: 'Sistem Digital Perbankan',
    clientName: 'Bank Mega Sentosa',
    scale: 'Besar',
    minReputation: 80,
    isEnterprise: true,
    description:
      'Platform layanan nasabah prioritas, otorisasi transaksi berlapis, serta audit keamanan standar perbankan.',
    payout: 8000000,
    deadlineDays: 6,
    workloadPerStage: 2800,
    pmTasks: [
      {
        title: 'Roadmap Layanan Nasabah Digital',
        description:
          'Petakan alur verifikasi nasabah dan layanan transaksi prioritas.',
        puzzleTheme: 'sprint_roadmap',
      },
      {
        title: 'Arsitektur Keamanan API Bank',
        description:
          'Rangkai gerbang autentikasi berlapis dan sinkronisasi mutasi real-time.',
        puzzleTheme: 'api_architecture',
      },
      {
        title: 'Gerbang Kepatuhan & QA Perbankan',
        description:
          'Finalisasi skenario uji keamanan kritis sebelum serah terima tim.',
        puzzleTheme: 'qa_checklist',
      },
    ],
  },
];

export function generateProjectPmTasks(contract: ProjectContract): DailyTask[] {
  return contract.pmTasks.map((tpl, idx) => ({
    id: `${contract.id}-pm-${idx + 1}-${Date.now()}`,
    title: tpl.title,
    description: tpl.description,
    targetCoworkerId: PIPELINE_RELAY_NPCS.designer,
    baseReward: 0,
    puzzleTheme: tpl.puzzleTheme,
    status: 'pending',
  }));
}

export function generateMidSprintPmTasks(contractId: string): DailyTask[] {
  const stamp = Date.now();
  return [
    {
      id: `${contractId}-midsprint-1-${stamp}`,
      title: 'Review Progres & Revisi Klien',
      description:
        'Evaluasi hasil desain UI/UX 50%, sesuaikan masukan klien, dan siapkan persetujuan lanjut ke Sprint 2.',
      targetCoworkerId: PIPELINE_RELAY_NPCS.dev,
      baseReward: 0,
      puzzleTheme: 'ui_wireframe',
      status: 'pending',
    },
    {
      id: `${contractId}-midsprint-2-${stamp}`,
      title: 'Finalisasi Scope Sprint 2',
      description:
        'Kunci ruang lingkup fitur teknis agar Arga (Programmer) dapat langsung mengeksekusi implementasi kode.',
      targetCoworkerId: PIPELINE_RELAY_NPCS.dev,
      baseReward: 0,
      puzzleTheme: 'sprint_roadmap',
      status: 'pending',
    },
  ];
}

export function getPipelineStageLabel(stage: PipelineStage): string {
  switch (stage) {
    case 'PM_TASKS':
      return 'Tahap PM · Menyusun Spesifikasi';
    case 'PM_TO_DESIGNER':
      return 'PM mengantar berkas ke UI/UX Designer';
    case 'DESIGNER_WORK':
      return 'Alya (UI/UX) sedang mendesain antarmuka';
    case 'DESIGNER_TO_PM':
      return 'Alya mengantar hasil desain 50% untuk Check-In PM';
    case 'PM_MID_SPRINT':
      return 'Check-In Sprint 50% · Review & Revisi PM';
    case 'PM_TO_DEV':
      return 'PM mengantar persetujuan Sprint 2 ke Programmer';
    case 'DESIGNER_TO_DEV':
      return 'Alya menyerahkan desain ke Programmer';
    case 'DEV_WORK':
      return 'Arga (Programmer) sedang membangun kode';
    case 'DEV_TO_QA':
      return 'Arga mengirim build ke Tim QA (Bimo & Naya)';
    case 'QA_WORK':
      return 'Bimo & Naya (Tim QA) sedang menguji build secara paralel';
    case 'QA_TO_PM':
      return 'Bimo (Lead QA) mengantar hasil final ke Meja PM';
    case 'COMPLETED':
      return 'Proyek Selesai & Siap Rilis';
  }
}

export function generateDailyTasks(dayNumber: number): DailyTask[] {
  const poolIndex = (dayNumber - 1) % DAY_TASK_POOLS.length;
  const pool = DAY_TASK_POOLS[poolIndex];

  return pool.map((tpl, idx) => ({
    id: `day${dayNumber}-task${idx + 1}`,
    title: tpl.title,
    description: tpl.description,
    targetCoworkerId: tpl.targetCoworkerId,
    baseReward: TASK_REWARD_RP,
    puzzleTheme: tpl.puzzleTheme,
    status: 'pending',
  }));
}

export const OFFICE_TIER_BOUNDS: Record<OfficeTier, NavBounds> = {
  1: { minX: -9.3, maxX: 8.7, minZ: -7.8, maxZ: 7.4 },
  2: { minX: -9.3, maxX: 12.8, minZ: -7.8, maxZ: 12.6 },
  3: { minX: -9.3, maxX: 18.2, minZ: -7.8, maxZ: 12.6 },
};

export const OFFICE_TIERS: OfficeTierDefinition[] = [
  {
    tier: 1,
    name: 'Kantor Awal',
    price: 0,
    maxStaff: 13,
    workstationCount: 6,
    speedBonusRatio: 0,
    qualityBonusRatio: 0,
    burnoutReductionPct: 0,
    summary:
      'Studio awal yang ringkas dengan 6 meja utama, meja kolaborasi PM, lounge kopi, meja IT Support, dan ruang server dasar.',
    facilities: [
      '6 workstation utama + 1 meja kolaborasi PM',
      'Meja IT Support & ruang server dasar',
      'Kapasitas maksimal 13 staf (11 inti + 2 rekrutan)',
    ],
    accentHex: '#94A3B8',
  },
  {
    tier: 2,
    name: 'Kantor Startup',
    price: 53500000,
    maxStaff: 17,
    workstationCount: 10,
    speedBonusRatio: 0.15,
    qualityBonusRatio: 0,
    burnoutReductionPct: 0,
    summary:
      'Tata ruang startup padat tanpa area kosong: Ruang Meeting Kaca untuk PMO & Klien, Pantry menempel dinding kiri, Breakout Lounge berkarpet, serta formasi meja tim lebih rapat.',
    facilities: [
      'Ruang Meeting Kaca: Lokasi Briefing PMO-Klien & fitur Briefing Tim (+10% Kecepatan Tim, -10% Energi)',
      'Pantry & Kopi rapi menempel dinding kiri (Kulkas, Dispenser Air, Mesin Espresso)',
      'Breakout Lounge (Area Santai) berkarpet tekstur dengan 2 sofa & meja kopi',
      'Klaster 4 meja tim lebih rapat ke tengah (total 10 workstation, maks. 17 staf)',
      'Kecepatan progres tim +15% & Rak Server ke-3 di Ruang Server',
    ],
    accentHex: '#38BDF8',
  },
  {
    tier: 3,
    name: 'Tech Hub HQ',
    price: 107500000,
    maxStaff: 23,
    workstationCount: 16,
    speedBonusRatio: 0.15,
    qualityBonusRatio: 0.15,
    burnoutReductionPct: 50,
    summary:
      'Markas teknologi modern lengkap dengan Ruang Meeting Kaca, Breakout Lounge, Ruang Server Kaca ber-LED hijau (+15% Kualitas Produk), serta Meja Eksekutif PM pribadi.',
    facilities: [
      'Ruang Server Kaca di sisi kanan: 3 rak server ber-LED hijau (+15% Kualitas Produk)',
      'Meja Eksekutif PM Pribadi berkarpet dengan monitor ganda ultrawide & partisi kaca',
      '6 meja kerja tim baru rapat dan terstruktur (total 16 workstation, maks. 23 staf)',
      'Mencakup seluruh fasilitas Kantor Startup (Ruang Meeting Kaca, Pantry & Area Santai)',
      'Kendala/kelelahan kerja tim berkurang 50%',
    ],
    accentHex: '#F59E0B',
  },
];

export function getOfficeTierDef(tier: OfficeTier): OfficeTierDefinition {
  return OFFICE_TIERS.find((item) => item.tier === tier) ?? OFFICE_TIERS[0];
}

export const HOME_TIERS: HomeTierDefinition[] = [
  {
    tier: 1,
    name: 'Kos Sederhana',
    price: 0,
    summary:
      'Kamar kos praktis dengan tempat tidur, kamar mandi sudut, dan dapur mini untuk memulai karier PM.',
    facilities: [
      'Kasur tidur (Pulih 100% Energi, -35% Stress)',
      'Kamar mandi sudut (Buff Segar +15%)',
      'Dapur mini & kulkas stok bahan masak',
    ],
    accentHex: '#94A3B8',
  },
  {
    tier: 2,
    name: 'Rumah Minimalis Nyaman',
    price: 3500000,
    summary:
      'Rumah studio kayu hangat yang luas lengkap dengan Ruang TV & Santai serta Meja Kerja Home Office untuk kerja jarak jauh.',
    facilities: [
      'Meja Kerja Home Office: Kerjakan tugas PM dari rumah',
      'Progres tim kantor berjalan jarak jauh (09:00–17:00)',
      'Ruang TV & Santai: Turunkan Stress -25% gratis kapan saja',
      'Kasur double hangat, Kamar Mandi & Dapur Kulkas Pastel',
    ],
    accentHex: '#38BDF8',
  },
  {
    tier: 3,
    name: 'Executive Apartment / Villa',
    price: 8500000,
    summary:
      'Hunian mewah 2 lantai dengan mezanin Master Bedroom, Executive Studio dual-monitor, dan Plunge Pool pribadi.',
    facilities: [
      'Executive Studio (Mezanin): Buka Hint Puzzle otomatis!',
      'Master Bedroom: Tidur memulihkan 100% Energi & 100% Segar',
      'Plunge Pool pribadi: -50% Stress & Buff Bugar +20%',
      'Dapur Mewah Island Bar, Ruang Keluarga & Kerja Remote (09:00–17:00)',
    ],
    accentHex: '#F59E0B',
  },
];

export function getHomeTierDef(tier: HomeTier): HomeTierDefinition {
  return HOME_TIERS.find((item) => item.tier === tier) ?? HOME_TIERS[0];
}

// 12 workstation slots for recruited staff (2 already in Tier 1 + 4 in Tier 2 + 6 in Tier 3)
export const WORKSTATION_SLOTS: WorkstationSlotConfig[] = [
  // Tier 1 unoccupied island desks (West side of Center Island)
  {
    id: 'slot_t1_nw',
    minTier: 1,
    deskPosition: [-4.3, 0, 0.7],
    seatPosition: [-4.96, 0, 0.7],
    seatYaw: Math.PI / 2,
    interactionPosition: [-6.05, 0, 0.7],
    facingRight: true,
  },
  {
    id: 'slot_t1_sw',
    minTier: 1,
    deskPosition: [-4.3, 0, 3.1],
    seatPosition: [-4.96, 0, 3.1],
    seatYaw: Math.PI / 2,
    interactionPosition: [-6.05, 0, 3.1],
    facingRight: true,
  },
  // Tier 2 Island 2 (4 desks, clustered tightly around divider at x = 9.35)
  {
    id: 'slot_t2_nw',
    minTier: 2,
    deskPosition: [8.7, 0, 0.7],
    seatPosition: [8.04, 0, 0.7],
    seatYaw: Math.PI / 2,
    interactionPosition: [7.2, 0, 0.7],
    facingRight: true,
  },
  {
    id: 'slot_t2_sw',
    minTier: 2,
    deskPosition: [8.7, 0, 3.1],
    seatPosition: [8.04, 0, 3.1],
    seatYaw: Math.PI / 2,
    interactionPosition: [7.2, 0, 3.1],
    facingRight: true,
  },
  {
    id: 'slot_t2_ne',
    minTier: 2,
    deskPosition: [10.0, 0, 0.7],
    seatPosition: [10.66, 0, 0.7],
    seatYaw: -Math.PI / 2,
    interactionPosition: [11.7, 0, 0.7],
    facingRight: false,
  },
  {
    id: 'slot_t2_se',
    minTier: 2,
    deskPosition: [10.0, 0, 3.1],
    seatPosition: [10.66, 0, 3.1],
    seatYaw: -Math.PI / 2,
    interactionPosition: [11.7, 0, 3.1],
    facingRight: false,
  },
  // Tier 3 Island 3 (4 desks around x = 14.3) + South Cluster 4 (2 desks aligned on x = 9.35)
  {
    id: 'slot_t3_nw',
    minTier: 3,
    deskPosition: [13.65, 0, 0.7],
    seatPosition: [12.99, 0, 0.7],
    seatYaw: Math.PI / 2,
    interactionPosition: [11.85, 0, 0.7],
    facingRight: true,
  },
  {
    id: 'slot_t3_sw',
    minTier: 3,
    deskPosition: [13.65, 0, 3.1],
    seatPosition: [12.99, 0, 3.1],
    seatYaw: Math.PI / 2,
    interactionPosition: [11.85, 0, 3.1],
    facingRight: true,
  },
  {
    id: 'slot_t3_ne',
    minTier: 3,
    deskPosition: [14.95, 0, 0.7],
    seatPosition: [15.61, 0, 0.7],
    seatYaw: -Math.PI / 2,
    interactionPosition: [16.65, 0, 0.7],
    facingRight: false,
  },
  {
    id: 'slot_t3_se',
    minTier: 3,
    deskPosition: [14.95, 0, 3.1],
    seatPosition: [15.61, 0, 3.1],
    seatYaw: -Math.PI / 2,
    interactionPosition: [16.65, 0, 3.1],
    facingRight: false,
  },
  {
    id: 'slot_t3_south_w',
    minTier: 3,
    deskPosition: [8.7, 0, 6.6],
    seatPosition: [8.04, 0, 6.6],
    seatYaw: Math.PI / 2,
    interactionPosition: [7.0, 0, 6.6],
    facingRight: true,
  },
  {
    id: 'slot_t3_south_e',
    minTier: 3,
    deskPosition: [10.0, 0, 6.6],
    seatPosition: [10.66, 0, 6.6],
    seatYaw: -Math.PI / 2,
    interactionPosition: [11.75, 0, 6.6],
    facingRight: false,
  },
];

export const STAFF_CANDIDATES: StaffCandidate[] = [
  {
    id: 'cand_uiux_tari',
    name: 'Tari Anggraini',
    role: 'uiux',
    roleLabel: 'UI/UX Designer',
    hireCost: 480000,
    specialty: 'Sistem Desain & Prototipe Mobile',
    trait: {
      name: 'Kreatif',
      effectLabel: '+15% Kecepatan UI/UX',
      badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-500/40',
      speedBonusRatio: 0.15,
      tierLabel: 'Entry',
    },
    shirtColor: 0xec4899,
    pantsColor: 0x334155,
    clothingStyle: 'hoodie',
    accentColor: 0xf472b6,
    hairColor: 0x3b2820,
    skinColor: 0xe6b494,
    hairStyle: 'parted_soft',
    leftHandProp: 'tablet',
  },
  {
    id: 'cand_dev_reza',
    name: 'Reza Mahendra',
    role: 'programmer',
    roleLabel: 'Programmer',
    hireCost: 550000,
    specialty: 'Backend API & Basis Data Cepat',
    trait: {
      name: 'Cepat & Rapi',
      effectLabel: '+24% Kecepatan Dev · +10% Kualitas',
      badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
      speedBonusRatio: 0.24,
      qualityBonusPoints: 10,
      tierLabel: 'Senior',
    },
    shirtColor: 0x0284c7,
    pantsColor: 0x1e293b,
    clothingStyle: 'hoodie',
    accentColor: 0x38bdf8,
    hairColor: 0x1f242c,
    skinColor: 0xdfb18e,
    hairStyle: 'short_quiff',
    hasRoundGlasses: true,
    leftHandProp: 'laptop',
  },
  {
    id: 'cand_qa_putra',
    name: 'Putra Permana',
    role: 'qa',
    roleLabel: 'QA / Tester',
    hireCost: 450000,
    specialty: 'Otomasi Uji Regresi & Performa',
    trait: {
      name: 'Teliti',
      effectLabel: '+10% Kualitas QA',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
      qualityBonusPoints: 10,
      tierLabel: 'Entry',
    },
    shirtColor: 0x10b981,
    pantsColor: 0x475569,
    clothingStyle: 'shirt',
    accentColor: 0x34d399,
    hairColor: 0x4b3322,
    skinColor: 0xe5b290,
    hairStyle: 'short_quiff',
    leftHandProp: 'clipboard',
  },
  {
    id: 'cand_dev_bagas',
    name: 'Bagas Nugroho',
    role: 'programmer',
    roleLabel: 'Programmer',
    hireCost: 580000,
    specialty: 'Frontend Interaktif & Animasi UI',
    trait: {
      name: 'Arsitek UI',
      effectLabel: '+25% Kecepatan Dev · +14% Kualitas',
      badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
      speedBonusRatio: 0.25,
      qualityBonusPoints: 14,
      tierLabel: 'Senior',
    },
    shirtColor: 0x4f46e5,
    pantsColor: 0x334155,
    clothingStyle: 'hoodie',
    accentColor: 0x818cf8,
    hairColor: 0x26211e,
    skinColor: 0xe8b496,
    hairStyle: 'short_quiff',
    headsetPlacement: 'neck',
    headsetColor: 0x38bdf8,
    leftHandProp: 'laptop',
  },
  {
    id: 'cand_uiux_nadia',
    name: 'Nadia Larasati',
    role: 'uiux',
    roleLabel: 'UI/UX Designer',
    hireCost: 510000,
    specialty: 'Riset Pengguna & Ilustrasi Produk',
    trait: {
      name: 'Teliti',
      effectLabel: '+15% Kualitas Desain · -10% Kendala',
      badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
      qualityBonusPoints: 15,
      fatigueReductionPct: 10,
      tierLabel: 'Menengah',
    },
    shirtColor: 0x9333ea,
    pantsColor: 0xd6bfa6,
    clothingStyle: 'shirt',
    accentColor: 0xc084fc,
    hairColor: 0x523624,
    skinColor: 0xe8b496,
    hairStyle: 'bun_bangs',
    hasRoundGlasses: true,
    leftHandProp: 'tablet',
  },
  {
    id: 'cand_qa_vina',
    name: 'Vina Kartika',
    role: 'qa',
    roleLabel: 'QA / Tester',
    hireCost: 470000,
    specialty: 'Audit Keamanan & Uji Kesiapan Rilis',
    trait: {
      name: 'Sigap',
      effectLabel: '+12% Kecepatan QA',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
      speedBonusRatio: 0.12,
      tierLabel: 'Entry',
    },
    shirtColor: 0x0d9488,
    pantsColor: 0x334155,
    clothingStyle: 'shirt',
    accentColor: 0x2dd4bf,
    hairColor: 0x38251a,
    skinColor: 0xe2a885,
    hairStyle: 'bob_ponytail',
    leftHandProp: 'clipboard',
  },
  {
    id: 'cand_dev_fajar',
    name: 'Fajar Hidayat',
    role: 'programmer',
    roleLabel: 'Programmer',
    hireCost: 620000,
    specialty: 'Arsitektur Cloud & Optimasi Server',
    trait: {
      name: 'Solid Cloud',
      effectLabel: '+28% Kecepatan Dev · +15% Kualitas · -15% Kendala',
      badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
      speedBonusRatio: 0.28,
      qualityBonusPoints: 15,
      fatigueReductionPct: 15,
      tierLabel: 'Senior',
    },
    shirtColor: 0x1d4ed8,
    pantsColor: 0x3f434a,
    clothingStyle: 'shirt',
    accentColor: 0x60a5fa,
    hairColor: 0x1e2024,
    skinColor: 0xdfb18e,
    hairStyle: 'short_quiff',
    leftHandProp: 'laptop',
  },
  {
    id: 'cand_uiux_kevin_d',
    name: 'Damar Pradipta',
    role: 'uiux',
    roleLabel: 'UI/UX Designer',
    hireCost: 540000,
    specialty: 'Mikro-Interaksi & Tata Letak Web',
    trait: {
      name: 'Gesit',
      effectLabel: '+22% Kecepatan UI/UX · -10% Kendala',
      badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-500/40',
      speedBonusRatio: 0.22,
      fatigueReductionPct: 10,
      tierLabel: 'Menengah',
    },
    shirtColor: 0xf43f5e,
    pantsColor: 0x475569,
    clothingStyle: 'hoodie',
    accentColor: 0xfb7185,
    hairColor: 0x462d1f,
    skinColor: 0xe6b494,
    hairStyle: 'short_quiff',
    headsetPlacement: 'neck',
    headsetColor: 0xf472b6,
    leftHandProp: 'tablet',
  },
  {
    id: 'cand_qa_hendra',
    name: 'Hendra Wijaya',
    role: 'qa',
    roleLabel: 'QA / Tester',
    hireCost: 500000,
    specialty: 'Pengujian Beban & Stabilitas Sistem',
    trait: {
      name: 'Tangguh',
      effectLabel: '+15% Kecepatan QA · -12% Kendala',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
      speedBonusRatio: 0.15,
      fatigueReductionPct: 12,
      tierLabel: 'Menengah',
    },
    shirtColor: 0x059669,
    pantsColor: 0xd6bfa6,
    clothingStyle: 'shirt',
    accentColor: 0x34d399,
    hairColor: 0x2f231d,
    skinColor: 0xe2a885,
    hairStyle: 'short_quiff',
    hasRoundGlasses: true,
    leftHandProp: 'clipboard',
  },
  {
    id: 'cand_dev_ilham',
    name: 'Ilham Kurniawan',
    role: 'programmer',
    roleLabel: 'Programmer',
    hireCost: 650000,
    specialty: 'Integrasi Pembayaran & Real-Time Sync',
    trait: {
      name: 'Principal',
      effectLabel: '+32% Kecepatan Dev · +16% Kualitas · -20% Kendala',
      badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
      speedBonusRatio: 0.32,
      qualityBonusPoints: 16,
      fatigueReductionPct: 20,
      tierLabel: 'Senior',
    },
    shirtColor: 0x0f766e,
    pantsColor: 0x1e293b,
    clothingStyle: 'hoodie',
    accentColor: 0x2dd4bf,
    hairColor: 0x231d19,
    skinColor: 0xdfb18e,
    hairStyle: 'short_quiff',
    leftHandProp: 'laptop',
  },
  {
    id: 'cand_uiux_citra',
    name: 'Citra Lestari',
    role: 'uiux',
    roleLabel: 'UI/UX Designer',
    hireCost: 560000,
    specialty: 'Aksesibilitas & Pengalaman Pelanggan',
    trait: {
      name: 'Maestro UI',
      effectLabel: '+25% Kecepatan UI/UX · +12% Kualitas',
      badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/40',
      speedBonusRatio: 0.25,
      qualityBonusPoints: 12,
      tierLabel: 'Senior',
    },
    shirtColor: 0xd946ef,
    pantsColor: 0x334155,
    clothingStyle: 'shirt',
    accentColor: 0xe879f9,
    hairColor: 0x3b2a22,
    skinColor: 0xe8b496,
    hairStyle: 'parted_soft',
    leftHandProp: 'tablet',
  },
  {
    id: 'cand_qa_maya',
    name: 'Maya Kusuma',
    role: 'qa',
    roleLabel: 'QA / Tester',
    hireCost: 520000,
    specialty: 'Validasi Lintas Perangkat & Bug Hunt',
    trait: {
      name: 'Cermat',
      effectLabel: '+15% Kualitas QA · +10% Kecepatan',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
      speedBonusRatio: 0.1,
      qualityBonusPoints: 15,
      tierLabel: 'Menengah',
    },
    shirtColor: 0x65a30d,
    pantsColor: 0x475569,
    clothingStyle: 'shirt',
    accentColor: 0xa3e635,
    hairColor: 0x4e3222,
    skinColor: 0xe6b494,
    hairStyle: 'bun_bangs',
    leftHandProp: 'clipboard',
  },
];

export function getHiredStaffBonuses(member: HiredStaffMember): {
  speedBonusRatio: number;
  qualityBonusPoints: number;
  fatigueReductionPct: number;
  tierLabel: 'Entry' | 'Menengah' | 'Senior';
} {
  const fallback = STAFF_CANDIDATES.find(
    (c) => c.id === member.candidateId || c.name === member.name
  )?.trait;
  return {
    speedBonusRatio:
      member.trait?.speedBonusRatio ?? fallback?.speedBonusRatio ?? 0,
    qualityBonusPoints:
      member.trait?.qualityBonusPoints ?? fallback?.qualityBonusPoints ?? 0,
    fatigueReductionPct:
      member.trait?.fatigueReductionPct ?? fallback?.fatigueReductionPct ?? 0,
    tierLabel: member.trait?.tierLabel ?? fallback?.tierLabel ?? 'Entry',
  };
}

export function getStageHiredQualityBonus(
  stage: 'DESIGNER_WORK' | 'DEV_WORK' | 'QA_WORK',
  hiredStaff: HiredStaffMember[]
): number {
  const role: HiredStaffMember['role'] =
    stage === 'DESIGNER_WORK'
      ? 'uiux'
      : stage === 'DEV_WORK'
        ? 'programmer'
        : 'qa';
  return hiredStaff
    .filter((m) => m.role === role)
    .reduce((sum, m) => sum + getHiredStaffBonuses(m).qualityBonusPoints, 0);
}

export function formatRupiah(amount: number): string {
  return 'Rp ' + amount.toLocaleString('id-ID');
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000)
      .toFixed(1)
      .replace(/\.0$/, '')
      .replace('.', ',');
    return `${sign}Rp ${val} M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000)
      .toFixed(1)
      .replace(/\.0$/, '')
      .replace('.', ',');
    return `${sign}Rp ${val} Jt`;
  }
  if (abs >= 10_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  }
  return sign + 'Rp ' + abs.toLocaleString('id-ID');
}

export function formatGameClock(minutesFromMidnight: number): string {
  const clamped = Math.max(
    0,
    Math.min(23 * 60 + 59, Math.floor(minutesFromMidnight))
  );
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export const PM_DECISION_EVENTS: Record<PmDecisionEventId, PmDecisionEvent> = {
  client_revisi_mendadak: {
    id: 'client_revisi_mendadak',
    title: 'Client Revisi Mendadak',
    senderLabel: 'Email Prioritas Klien · via Clara (PMO)',
    description:
      'Klien meminta penambahan modul laporan tambahan di tengah pengerjaan proyek. Bagaimana keputusan Anda sebagai PM?',
    options: [
      {
        id: 'terima_revisi',
        label: 'Terima Revisi',
        effectSummary: '+Rp 350.000 Nilai Kontrak · +300 Beban Kerja',
        payoutDelta: 350000,
        workloadDelta: 300,
        qualityDelta: 0,
      },
      {
        id: 'negosiasi_scope',
        label: 'Negosiasi Scope',
        effectSummary: 'Scope Tetap · +5% Kualitas Produk (Perlu Reputasi ≥ 75%)',
        minReputation: 75,
        payoutDelta: 0,
        workloadDelta: 0,
        qualityDelta: 5,
      },
    ],
  },
  bug_kritis_jumat: {
    id: 'bug_kritis_jumat',
    title: 'Bug Kritis Jelang Rilis',
    senderLabel: 'Laporan Darurat Tim Engineering & QA',
    description:
      'Tim menemukan bug kritis pada alur transaksi sebelum build dikirim ke rilis. Pilih tindakan penanganan:',
    options: [
      {
        id: 'perbaiki_tuntas',
        label: 'Perbaiki Tuntas',
        effectSummary: '+250 Beban Kerja Tahap Aktif · +15% Kualitas Produk',
        workloadDelta: 250,
        qualityDelta: 15,
      },
      {
        id: 'rilis_cepat',
        label: 'Rilis Cepat',
        effectSummary: 'Lanjut Tanpa Tambahan Beban · -20% Kualitas Produk',
        workloadDelta: 0,
        qualityDelta: -20,
      },
    ],
  },
};

export const CAREER_RANKS: CareerRankDefinition[] = [
  {
    id: 'junior_pm',
    title: 'Junior PM',
    minMilestones: 0,
    feeBonusRatio: 0,
    accentHex: '#94A3B8',
  },
  {
    id: 'senior_pm',
    title: 'Senior PM',
    minMilestones: 3,
    feeBonusRatio: 0.25,
    accentHex: '#38BDF8',
  },
  {
    id: 'project_lead',
    title: 'Project Lead',
    minMilestones: 6,
    feeBonusRatio: 0.5,
    accentHex: '#A78BFA',
  },
  {
    id: 'head_of_project',
    title: 'Head of Project',
    minMilestones: 9,
    feeBonusRatio: 0.75,
    accentHex: '#F59E0B',
  },
];

export function getCareerRankByMilestones(
  milestoneCount: number
): CareerRankDefinition {
  let matched = CAREER_RANKS[0];
  for (const rank of CAREER_RANKS) {
    if (milestoneCount >= rank.minMilestones) {
      matched = rank;
    }
  }
  return matched;
}

export const SKILL_CATALOG: SkillDefinition[] = [
  {
    id: 'kopi_hemat',
    name: 'Kopi Hemat',
    costSp: 5,
    effectSummary: 'Harga kopi -50% · Pemulihan +40% Energi',
    description:
      'Langganan kedai kopi studio memangkas biaya beli kopi menjadi setengah harga dengan dorongan energi ekstra.',
    accentHex: '#F59E0B',
  },
  {
    id: 'typing_cepat',
    name: 'Typing Cepat',
    costSp: 8,
    effectSummary: '+20% Batas Waktu Bonus Cepat Puzzle',
    description:
      'Mengetik spesifikasi dan dokumentasi lebih sigap sehingga target waktu Bonus Cepat puzzle lebih longgar.',
    accentHex: '#38BDF8',
  },
  {
    id: 'networking',
    name: 'Networking',
    costSp: 12,
    effectSummary: '+25% Tambahan Reputasi · +5% Nilai Kontrak',
    description:
      'Relasi klien yang luas meningkatkan perolehan Reputasi studio sekaligus menaikkan nilai kontrak proyek.',
    accentHex: '#34D399',
  },
  {
    id: 'tahan_banting',
    name: 'Tahan Banting',
    costSp: 10,
    effectSummary: '-15% Biaya Energi & Kenaikan Stress',
    description:
      'Ketahanan mental PM yang terlatih mengurangi beban Energi dan Stress saat menuntaskan tugas maupun lembur.',
    accentHex: '#A78BFA',
  },
];

export const CAREER_MILESTONES: MilestoneDefinition[] = [
  {
    id: 'first_project',
    title: 'Proyek Pertama Tuntas',
    description: 'Selesaikan dan rilis 1 kontrak proyek klien pertama kali.',
    rewardSp: 3,
    category: 'Proyek',
  },
  {
    id: 'five_projects',
    title: 'PM Berpengalaman',
    description: 'Tuntaskan total 5 proyek sepanjang perjalanan karier.',
    rewardSp: 6,
    category: 'Proyek',
  },
  {
    id: 'perfect_quality',
    title: 'Standar Rilis Sempurna',
    description: 'Rilis proyek dengan Kualitas Produk mencapai 95% atau lebih.',
    rewardSp: 5,
    category: 'Proyek',
  },
  {
    id: 'hire_first_staff',
    title: 'Rekrutmen Pertama',
    description: 'Rekrut minimal 1 staf baru (UI/UX, Programmer, atau QA).',
    rewardSp: 3,
    category: 'Tim & Kantor',
  },
  {
    id: 'hire_four_staff',
    title: 'Skuad Studio Solid',
    description: 'Miliki minimal 4 staf rekrutan aktif di tim kantor.',
    rewardSp: 6,
    category: 'Tim & Kantor',
  },
  {
    id: 'office_tier_2',
    title: 'Ekspansi Kantor Startup',
    description: 'Tingkatkan markas kerja ke Kantor Startup (Tier 2).',
    rewardSp: 4,
    category: 'Tim & Kantor',
  },
  {
    id: 'office_tier_3',
    title: 'Markas Tech Hub HQ',
    description: 'Bangun markas tertinggi Tech Hub HQ (Tier 3).',
    rewardSp: 8,
    category: 'Tim & Kantor',
  },
  {
    id: 'home_tier_2',
    title: 'Rumah Minimalis Nyaman',
    description: 'Upgrade hunian ke Level 2 dengan meja Home Office.',
    rewardSp: 4,
    category: 'Hunian & Karier',
  },
  {
    id: 'home_tier_3',
    title: 'Executive Apartment / Villa',
    description: 'Miliki hunian puncak Level 3 lengkap dengan Plunge Pool.',
    rewardSp: 8,
    category: 'Hunian & Karier',
  },
  {
    id: 'high_reputation',
    title: 'Kepercayaan Penuh',
    description: 'Capai atau pertahankan Reputasi Studio sebesar 100%.',
    rewardSp: 4,
    category: 'Hunian & Karier',
  },
  {
    id: 'personal_millionaire',
    title: 'Tabungan Pribadi Rp 5 Juta',
    description: 'Kumpulkan saldo Dompet Pribadi minimal Rp 5.000.000.',
    rewardSp: 5,
    category: 'Hunian & Karier',
  },
  {
    id: 'first_prestige',
    title: 'Karier Prestige Pertama',
    description: 'Lakukan Ganti Profesi / Prestige untuk bonus pendapatan permanen.',
    rewardSp: 10,
    category: 'Hunian & Karier',
  },
];
