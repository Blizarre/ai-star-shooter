import {
  DIFFICULTY_CONFIGS,
  HIGH_SCORE_STORAGE_KEY,
  SEED_HIGH_SCORES,
  STAGES,
  SUPPORT_COSTS,
  WEAPON_MAP,
} from './constants';
import type {
  Difficulty,
  HighScoreEntry,
  ShopItemId,
  StageClearBonus,
  StageConfig,
  UpgradeState,
  WeaponId,
} from './types';

export function createInitialUpgrades(difficulty: Difficulty): UpgradeState {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  return {
    weapons: {
      vulcan: 1,
      plasma: 0,
      wave: 0,
      missiles: 0,
    },
    activeWeapon: 'vulcan',
    wingmen: 0,
    shieldTier: cfg.startingShield,
    magnetTier: 1,
    maxHull: cfg.startingHull,
    hull: cfg.startingHull,
    shield: cfg.startingShield,
    empBombs: cfg.startingBombs,
    maxEmpBombs: 5,
  };
}

export function getStageConfig(stageNumber: number): StageConfig {
  const idx = Math.max(0, Math.min(STAGES.length - 1, stageNumber - 1));
  return STAGES[idx];
}

export function getNextStageInfo(
  currentStage: number,
  currentLoop: number
): { nextStage: number; nextLoop: number; completedCampaign: boolean } {
  if (currentStage < STAGES.length) {
    return {
      nextStage: currentStage + 1,
      nextLoop: currentLoop,
      completedCampaign: false,
    };
  }
  return {
    nextStage: 1,
    nextLoop: currentLoop + 1,
    completedCampaign: true,
  };
}

export function getShopItemCost(item: ShopItemId, state: UpgradeState): number | null {
  if (item === 'vulcan' || item === 'plasma' || item === 'wave' || item === 'missiles') {
    const level = state.weapons[item];
    const meta = WEAPON_MAP[item];
    if (level === 0) return meta.unlockCost;
    if (level >= 4) return null;
    return meta.upgradeCosts[level - 1];
  }
  if (item === 'wingmen') {
    if (state.wingmen >= 2) return null;
    return SUPPORT_COSTS.wingmen[state.wingmen];
  }
  if (item === 'shield') {
    if (state.shieldTier >= 4) return null;
    return SUPPORT_COSTS.shield[state.shieldTier - 1];
  }
  if (item === 'magnet') {
    if (state.magnetTier >= 3) return null;
    return SUPPORT_COSTS.magnet[state.magnetTier - 1];
  }
  if (item === 'empRefill') {
    if (state.empBombs >= state.maxEmpBombs) return null;
    return SUPPORT_COSTS.empRefill;
  }
  if (item === 'hullPatch') {
    if (state.hull >= state.maxHull) return null;
    return SUPPORT_COSTS.hullPatch;
  }
  return null;
}

export function canBuyShopItem(item: ShopItemId, state: UpgradeState, scrap: number): boolean {
  const cost = getShopItemCost(item, state);
  return cost !== null && scrap >= cost;
}

export function applyShopPurchase(
  item: ShopItemId,
  state: UpgradeState,
  scrap: number
): { nextState: UpgradeState; nextScrap: number; purchased: boolean; cost: number } {
  const cost = getShopItemCost(item, state);
  if (cost === null || scrap < cost) {
    return { nextState: state, nextScrap: scrap, purchased: false, cost: 0 };
  }

  const nextState: UpgradeState = {
    ...state,
    weapons: { ...state.weapons },
  };

  if (item === 'vulcan' || item === 'plasma' || item === 'wave' || item === 'missiles') {
    const prev = nextState.weapons[item];
    nextState.weapons[item] = Math.min(4, prev + 1);
    if (prev === 0) {
      nextState.activeWeapon = item;
    }
  } else if (item === 'wingmen') {
    nextState.wingmen = Math.min(2, nextState.wingmen + 1);
  } else if (item === 'shield') {
    nextState.shieldTier = Math.min(4, nextState.shieldTier + 1);
    nextState.shield = nextState.shieldTier;
  } else if (item === 'magnet') {
    nextState.magnetTier = Math.min(3, nextState.magnetTier + 1);
  } else if (item === 'empRefill') {
    nextState.empBombs = Math.min(nextState.maxEmpBombs, nextState.empBombs + 1);
  } else if (item === 'hullPatch') {
    nextState.hull = Math.min(nextState.maxHull, nextState.hull + 1);
  }

  return {
    nextState,
    nextScrap: scrap - cost,
    purchased: true,
    cost,
  };
}

export function getUnlockedWeapons(weapons: Record<WeaponId, number>): WeaponId[] {
  const order: WeaponId[] = ['vulcan', 'plasma', 'wave', 'missiles'];
  return order.filter((id) => weapons[id] > 0);
}

export function cycleWeapon(
  weapons: Record<WeaponId, number>,
  current: WeaponId,
  dir: 1 | -1
): WeaponId {
  const unlocked = getUnlockedWeapons(weapons);
  if (unlocked.length <= 1) return current;
  const idx = unlocked.indexOf(current);
  const nextIdx = (idx + dir + unlocked.length) % unlocked.length;
  return unlocked[nextIdx];
}

export function getComboMultiplier(combo: number): number {
  if (combo >= 42) return 8;
  if (combo >= 30) return 6;
  if (combo >= 20) return 4;
  if (combo >= 12) return 3;
  if (combo >= 5) return 2;
  return 1;
}

export function computeKillScore(
  basePoints: number,
  combo: number,
  overdriveActive: boolean,
  difficulty: Difficulty,
  loop: number
): number {
  const mult = getComboMultiplier(combo);
  const odMult = overdriveActive ? 2 : 1;
  const diffMult = DIFFICULTY_CONFIGS[difficulty].scoreMult;
  const loopMult = 1 + (loop - 1) * 0.5;
  return Math.round(basePoints * mult * odMult * diffMult * loopMult);
}

export function computeStageClearBonus(
  stageNumber: number,
  scrapCollectedInStage: number,
  tookHullDamage: boolean,
  partsDestroyed: number
): StageClearBonus {
  const cfg = getStageConfig(stageNumber);
  const scrapBonus = Math.round(scrapCollectedInStage * 2.5);
  const untouchedBonus = tookHullDamage ? 0 : 2500 * stageNumber;
  const demolitionBonus = partsDestroyed * 800;
  return {
    stageNumber,
    stageName: cfg.name,
    scrapBonus,
    untouchedBonus,
    demolitionBonus,
    totalBonus: scrapBonus + untouchedBonus + demolitionBonus,
    tookHullDamage,
    partsDestroyed,
  };
}

export function circleHit(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const r = ar + br;
  return dx * dx + dy * dy <= r * r;
}

export function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const c1 = wx * vx + wy * vy;
  if (c1 <= 0) return wx * wx + wy * wy;
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) {
    const dx = px - x2;
    const dy = py - y2;
    return dx * dx + dy * dy;
  }
  const b = c1 / c2;
  const bx = x1 + b * vx;
  const by = y1 + b * vy;
  const dx = px - bx;
  const dy = py - by;
  return dx * dx + dy * dy;
}

export function sanitizeInitials(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  return cleaned.length > 0 ? cleaned : 'PIL';
}

export function insertHighScore(
  list: HighScoreEntry[],
  entry: Omit<HighScoreEntry, 'id' | 'initials'> & { initials: string }
): HighScoreEntry[] {
  const normalized: HighScoreEntry = {
    ...entry,
    id: `hs-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    initials: sanitizeInitials(entry.initials),
  };
  return [...list, normalized]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}

export function loadHighScores(): HighScoreEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [...SEED_HIGH_SCORES];
    }
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    if (!raw) return [...SEED_HIGH_SCORES];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [...SEED_HIGH_SCORES];
    }
    return parsed
      .filter((item) => item && typeof item.score === 'number' && typeof item.initials === 'string')
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  } catch {
    return [...SEED_HIGH_SCORES];
  }
}

export function saveHighScores(entries: HighScoreEntry[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, JSON.stringify(entries.slice(0, 10)));
    }
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export const BIOME_LANDMARK_CYCLE = 5; // 1 landmark + 4 ambient filler tiles = 20% landmark density
export const BIOME_LANDMARK_PHASE = 2; // Opens each stage with clean ambient filler before Landmark #1

export interface BiomeTileSlot {
  isLandmark: boolean;
  landmarkIndex: number;
  flipX: boolean;
}

/**
 * Deterministic 20%-landmark / 80%-filler pacing selector for scrolling stage backgrounds.
 * Ensures every 5-tile cycle places exactly 1 high-detail GDD landmark and 4 ambient filler
 * tiles (yielding 2-3 landmark appearances over a full stage) while varying filler orientation.
 */
export function resolveBiomeTileSlot(worldIdx: number, landmarkCount: number): BiomeTileSlot {
  const posInCycle = ((worldIdx % BIOME_LANDMARK_CYCLE) + BIOME_LANDMARK_CYCLE) % BIOME_LANDMARK_CYCLE;
  const isLandmark = worldIdx >= 0 && posInCycle === BIOME_LANDMARK_PHASE;
  const safeCount = Math.max(1, landmarkCount);
  const cycleNum = Math.floor(worldIdx / BIOME_LANDMARK_CYCLE);

  if (isLandmark) {
    const landmarkIndex = ((cycleNum % safeCount) + safeCount) % safeCount;
    // Mirror single-tile space landmarks on alternate repeats for extra visual variety
    const flipX = safeCount === 1 && Math.abs(cycleNum) % 2 === 1;
    return { isLandmark: true, landmarkIndex, flipX };
  }

  // Alternate horizontal mirroring across filler tiles so open terrain feels organic and varied
  const flipX = ((worldIdx % 2) + 2) % 2 === 1;
  return { isLandmark: false, landmarkIndex: 0, flipX };
}

