import type { Difficulty, HighScoreEntry, StageConfig, WeaponId } from './types';

export const PLAYFIELD_WIDTH = 480;
export const PLAYFIELD_HEIGHT = 640;

export const PLAYER_CORE_HITBOX_RADIUS = 3.5; // Forgiving ~7px core hitbox inside 32px sprite

export const STAGES: StageConfig[] = [
  {
    stageNumber: 1,
    name: 'Emerald Jungle',
    subtitle: 'Canopy Rivers & Ancient Ruins',
    biome: 'jungle',
    bossId: 'bastion',
    bossName: 'IRONCLAD BASTION',
    bossTitle: 'Hovering Siege Dreadnought',
    wavesCount: 3,
    accentColor: '#34D399',
    bgTint: '#0C2D22',
  },
  {
    stageNumber: 2,
    name: 'Azure Archipelago',
    subtitle: 'Islands, Naval Fleet & Water-City',
    biome: 'sea',
    bossId: 'twins',
    bossName: 'CASTOR & POLLUX',
    bossTitle: 'Twin Sea-Skimming Interceptors',
    wavesCount: 3,
    accentColor: '#38BDF8',
    bgTint: '#0A2558',
  },
  {
    stageNumber: 3,
    name: 'Orbital Asteroid Belt',
    subtitle: 'Drift Rocks & Mining Frontier',
    biome: 'asteroid',
    bossId: 'driller',
    bossName: 'CORE-DRILLER',
    bossTitle: 'Armored Space Leviathan',
    wavesCount: 3,
    accentColor: '#FB923C',
    bgTint: '#161329',
  },
  {
    stageNumber: 4,
    name: 'Prism Nebula',
    subtitle: 'Deep Space Crystal Corridor',
    biome: 'nebula',
    bossId: 'aegis9',
    bossName: 'AEGIS-9',
    bossTitle: 'The Prism Fortress',
    wavesCount: 3,
    accentColor: '#E879F9',
    bgTint: '#0B0C24',
  },
  {
    stageNumber: 5,
    name: 'Armada Heart',
    subtitle: 'Deep Space Invasion Core',
    biome: 'armada',
    bossId: 'vespera',
    bossName: 'VESPERA HIVE',
    bossTitle: 'Bio-Mechanical Dread-Queen',
    wavesCount: 3,
    accentColor: '#F43F5E',
    bgTint: '#120821',
  },
];

export interface WeaponMeta {
  id: WeaponId;
  keyNum: string;
  name: string;
  shortName: string;
  role: string;
  color: string;
  unlockCost: number;
  upgradeCosts: [number, number, number]; // Lv1->2, Lv2->3, Lv3->4
}

export const WEAPON_LIST: WeaponMeta[] = [
  {
    id: 'vulcan',
    keyNum: '1',
    name: 'Spread Vulcan',
    shortName: 'VULCAN',
    role: 'Wide Golden Fan · Crowd Control',
    color: '#FACC15',
    unlockCost: 0,
    upgradeCosts: [280, 760, 1380],
  },
  {
    id: 'plasma',
    keyNum: '2',
    name: 'Plasma Lance',
    shortName: 'PLASMA',
    role: 'Piercing Cyan Beams · Boss Melter',
    color: '#38BDF8',
    unlockCost: 340,
    upgradeCosts: [340, 840, 1520],
  },
  {
    id: 'wave',
    keyNum: '3',
    name: 'Wave Helix',
    shortName: 'WAVE',
    role: 'Wide Magenta Arcs · Lane Sweeper',
    color: '#E879F9',
    unlockCost: 380,
    upgradeCosts: [360, 880, 1560],
  },
  {
    id: 'missiles',
    keyNum: '4',
    name: 'Homing Missiles',
    shortName: 'MISSILES',
    role: 'Auto-Lock Salvos · Dodge Focus',
    color: '#84CC16',
    unlockCost: 420,
    upgradeCosts: [380, 920, 1620],
  },
];

export const WEAPON_MAP: Record<WeaponId, WeaponMeta> = {
  vulcan: WEAPON_LIST[0],
  plasma: WEAPON_LIST[1],
  wave: WEAPON_LIST[2],
  missiles: WEAPON_LIST[3],
};

export const SUPPORT_COSTS = {
  wingmen: [460, 880] as const, // 0->1, 1->2
  shield: [360, 680, 1020] as const, // Tier 1->2, 2->3, 3->4
  magnet: [220, 460] as const, // Tier 1->2, 2->3
  empRefill: 150,
  hullPatch: 180,
};

export const MAGNET_RADII: Record<number, number> = {
  1: 72,
  2: 128,
  3: 196,
};

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  summary: string;
  bulletSpeedMult: number;
  enemyHpMult: number;
  spawnRateMult: number;
  scrapMult: number;
  scoreMult: number;
  startingHull: number;
  startingShield: number;
  startingBombs: number;
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  cadet: {
    id: 'cadet',
    label: 'Cadet',
    summary: 'Extra shield & slower orbs',
    bulletSpeedMult: 0.8,
    enemyHpMult: 0.85,
    spawnRateMult: 0.88,
    scrapMult: 1.15,
    scoreMult: 0.85,
    startingHull: 5,
    startingShield: 2,
    startingBombs: 4,
  },
  arcade: {
    id: 'arcade',
    label: 'Arcade',
    summary: 'Classic balanced challenge',
    bulletSpeedMult: 1.0,
    enemyHpMult: 1.0,
    spawnRateMult: 1.0,
    scrapMult: 1.0,
    scoreMult: 1.0,
    startingHull: 4,
    startingShield: 1,
    startingBombs: 3,
  },
  ace: {
    id: 'ace',
    label: 'Ace',
    summary: 'Faster patterns · +50% Scrap & Score',
    bulletSpeedMult: 1.2,
    enemyHpMult: 1.2,
    spawnRateMult: 1.15,
    scrapMult: 1.5,
    scoreMult: 1.5,
    startingHull: 4,
    startingShield: 1,
    startingBombs: 3,
  },
};

export const HIGH_SCORE_STORAGE_KEY = 'starx7_arcade_highscores_v1';

export const SEED_HIGH_SCORES: HighScoreEntry[] = [
  {
    id: 'seed-1',
    initials: 'ACE',
    score: 248500,
    stageReached: 5,
    loop: 2,
    weapon: 'plasma',
    difficulty: 'ace',
    date: '2026-12-01',
  },
  {
    id: 'seed-2',
    initials: 'RAY',
    score: 164200,
    stageReached: 5,
    loop: 1,
    weapon: 'vulcan',
    difficulty: 'arcade',
    date: '2026-12-05',
  },
  {
    id: 'seed-3',
    initials: 'NOVA',
    score: 112800,
    stageReached: 4,
    loop: 1,
    weapon: 'wave',
    difficulty: 'arcade',
    date: '2026-12-10',
  },
  {
    id: 'seed-4',
    initials: 'SKY',
    score: 76400,
    stageReached: 3,
    loop: 1,
    weapon: 'missiles',
    difficulty: 'arcade',
    date: '2026-12-12',
  },
  {
    id: 'seed-5',
    initials: 'JET',
    score: 42900,
    stageReached: 2,
    loop: 1,
    weapon: 'vulcan',
    difficulty: 'cadet',
    date: '2026-12-15',
  },
];
