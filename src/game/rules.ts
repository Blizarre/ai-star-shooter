import {
  DIFFICULTY_CONFIGS,
  HIGH_SCORE_STORAGE_KEY,
  SEED_HIGH_SCORES,
  STAGES,
  SUPPORT_COSTS,
  WEAPON_MAP,
} from './constants';
import type {
  BossId,
  Difficulty,
  HighScoreEntry,
  HudSnapshot,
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

export const ENEMY_VULNERABLE_TOP_Y = 24;
export const MISSILE_LOCK_TOP_Y = 28;

export interface WeaponTuning {
  cooldown: number;
  damage: number;
  sideDamage: number;
  projectiles: number;
  pierce: number;
  speed: number;
  radius: number;
}

/**
 * Pure weapon balance table preserving Stage 1 Lv. 1 Vulcan exactly while keeping
 * Lv. 2-4 upgrades in a fair ~1.8x-2.4x band with distinct weapon roles:
 * - Vulcan: wide fan crowd control
 * - Plasma: narrow focused piercing beam
 * - Wave: wide multi-lane sweeper
 * - Missiles: lowest concentrated DPS in exchange for multi-target auto-homing safety
 */
export function getWeaponTuning(weapon: WeaponId, rawLevel: number): WeaponTuning {
  const lv = Math.max(1, Math.min(4, Math.floor(rawLevel)));
  if (weapon === 'vulcan') {
    const table: Record<number, WeaponTuning> = {
      1: { cooldown: 0.13, damage: 13.5, sideDamage: 13.5, projectiles: 2, pierce: 0, speed: 590, radius: 4 },
      2: { cooldown: 0.13, damage: 11.5, sideDamage: 11.5, projectiles: 3, pierce: 0, speed: 590, radius: 4 },
      3: { cooldown: 0.125, damage: 9.5, sideDamage: 9.5, projectiles: 5, pierce: 0, speed: 600, radius: 4.5 },
      4: { cooldown: 0.12, damage: 8.5, sideDamage: 8.5, projectiles: 7, pierce: 0, speed: 610, radius: 4.5 },
    };
    return table[lv];
  }
  if (weapon === 'plasma') {
    const table: Record<number, WeaponTuning> = {
      1: { cooldown: 0.18, damage: 28, sideDamage: 28, projectiles: 1, pierce: 1, speed: 740, radius: 5 },
      2: { cooldown: 0.18, damage: 19.5, sideDamage: 19.5, projectiles: 2, pierce: 1, speed: 740, radius: 5 },
      3: { cooldown: 0.175, damage: 25, sideDamage: 25, projectiles: 2, pierce: 2, speed: 750, radius: 5.5 },
      4: { cooldown: 0.175, damage: 22, sideDamage: 22, projectiles: 3, pierce: 3, speed: 760, radius: 6 },
    };
    return table[lv];
  }
  if (weapon === 'wave') {
    const table: Record<number, WeaponTuning> = {
      1: { cooldown: 0.21, damage: 24, sideDamage: 0, projectiles: 1, pierce: 1, speed: 460, radius: 15 },
      2: { cooldown: 0.21, damage: 24, sideDamage: 14, projectiles: 3, pierce: 1, speed: 465, radius: 17 },
      3: { cooldown: 0.205, damage: 29, sideDamage: 18, projectiles: 3, pierce: 2, speed: 470, radius: 20 },
      4: { cooldown: 0.2, damage: 35, sideDamage: 22, projectiles: 3, pierce: 2, speed: 475, radius: 23 },
    };
    return table[lv];
  }
  // Homing Missiles — steady multi-target auto-lock damage traded for dodge focus
  const table: Record<number, WeaponTuning> = {
    1: { cooldown: 0.28, damage: 15, sideDamage: 15, projectiles: 2, pierce: 0, speed: 430, radius: 5 },
    2: { cooldown: 0.28, damage: 15.5, sideDamage: 15.5, projectiles: 3, pierce: 0, speed: 430, radius: 5 },
    3: { cooldown: 0.28, damage: 16.5, sideDamage: 16.5, projectiles: 4, pierce: 0, speed: 435, radius: 5 },
    4: { cooldown: 0.28, damage: 15.5, sideDamage: 15.5, projectiles: 6, pierce: 0, speed: 440, radius: 5 },
  };
  return table[lv];
}

export function computeWeaponMaxDps(weapon: WeaponId, level: number): number {
  const t = getWeaponTuning(weapon, level);
  const perVolley =
    weapon === 'wave' && t.projectiles > 1
      ? t.damage + t.sideDamage * (t.projectiles - 1)
      : t.damage * t.projectiles;
  return perVolley / t.cooldown;
}

const STAGE_ENEMY_HP_CURVE = [1.0, 1.38, 1.85, 2.4, 3.05] as const;
const STAGE_BOSS_BASE_HP = [520, 820, 1180, 1620, 2150] as const;

/**
 * Keeps Stage 1 enemy HP at exact 1.0x baseline while scaling Stages 2-5
 * to keep pace with Lv. 2-4 weapon upgrades and Wingmen.
 */
export function getStageEnemyHpScale(
  stageNumber: number,
  difficulty: Difficulty,
  loop: number
): number {
  const idx = Math.max(0, Math.min(STAGE_ENEMY_HP_CURVE.length - 1, stageNumber - 1));
  const diffMult = DIFFICULTY_CONFIGS[difficulty].enemyHpMult;
  const loopScale = 1 + Math.max(0, loop - 1) * 0.35;
  return STAGE_ENEMY_HP_CURVE[idx] * diffMult * loopScale;
}

export function getStageBossBaseHp(
  stageNumber: number,
  difficulty: Difficulty,
  loop: number
): number {
  const idx = Math.max(0, Math.min(STAGE_BOSS_BASE_HP.length - 1, stageNumber - 1));
  const diffMult = DIFFICULTY_CONFIGS[difficulty].enemyHpMult;
  const loopScale = 1 + Math.max(0, loop - 1) * 0.48;
  return STAGE_BOSS_BASE_HP[idx] * diffMult * loopScale;
}

/**
 * Prevents top-border spawn camping: enemies cannot be damaged or locked onto
 * until they have visibly entered the playfield.
 */
export function isEnemyOnScreenTargetable(
  x: number,
  y: number,
  playfieldWidth: number,
  playfieldHeight: number,
  minTopY = ENEMY_VULNERABLE_TOP_Y
): boolean {
  return y >= minTopY && y <= playfieldHeight - 8 && x >= 10 && x <= playfieldWidth - 10;
}

export const MAX_ARCADE_LIVES = 9;
export const CONTINUE_COUNTDOWN_SECONDS = 9;

/**
 * Inserts one arcade coin to grant +1 life up to the cabinet cap (9).
 */
export function addArcadeCoin(
  currentLives: number,
  maxLives = MAX_ARCADE_LIVES
): { nextLives: number; added: boolean } {
  const clamped = Math.max(0, Math.floor(currentLives));
  if (clamped >= maxLives) {
    return { nextLives: maxLives, added: false };
  }
  return { nextLives: clamped + 1, added: true };
}

/**
 * Determines whether losing the active ship deploys a reserve life
 * or enters the classic 9-second arcade CONTINUE? countdown.
 */
export function resolveShipDestruction(
  currentLives: number
): { nextLives: number; action: 'respawn' | 'continue' } {
  const remaining = Math.max(0, Math.floor(currentLives) - 1);
  if (remaining > 0) {
    return { nextLives: remaining, action: 'respawn' };
  }
  return { nextLives: 0, action: 'continue' };
}

export function isOneCoinClear(outcome: 'victory' | 'defeat', coinsUsed: number): boolean {
  return outcome === 'victory' && coinsUsed <= 1;
}

/**
 * Multi-part bosses keep their central core invincible behind armored shielding
 * until all of their destructible parts are destroyed (except Castor & Pollux,
 * which have no separate core and fight as twin interceptors).
 */
export function isBossCoreInvincible(
  bossId: BossId,
  parts: ReadonlyArray<{ alive: boolean }>
): boolean {
  if (bossId === 'twins') return false;
  return parts.some((part) => part.alive);
}

export function getBossShieldHintText(bossId: BossId): string {
  if (bossId === 'bastion') return 'ARMORED! BREAK GUNS';
  if (bossId === 'driller') return 'ARMORED! BREAK SEGMENTS';
  if (bossId === 'aegis9') return 'SHIELDED! BREAK PRISMS';
  if (bossId === 'vespera') return 'SHIELDED! BREAK DRONES';
  return 'SHIELDED! BREAK PARTS';
}

export const PLAYER_SHIP_LENGTH = 60;
/**
 * Lifts the starfighter one ship length (+ small breathing gap) above the touch
 * contact point on phones/tablets so the player's fingertip never obscures the ship.
 */
export const TOUCH_POINTER_Y_OFFSET = 64;

export function mapPointerToPlayfieldTarget(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  playfieldWidth: number,
  playfieldHeight: number,
  pointerType: string
): { x: number; y: number } | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const nx = ((clientX - rect.left) / rect.width) * playfieldWidth;
  const rawNy = ((clientY - rect.top) / rect.height) * playfieldHeight;
  const ny = pointerType === 'touch' ? rawNy - TOUCH_POINTER_Y_OFFSET : rawNy;
  return {
    x: Math.max(20, Math.min(playfieldWidth - 20, nx)),
    y: Math.max(54, Math.min(playfieldHeight - 30, ny)),
  };
}

/**
 * Smooths single-frame vsync jitter and rejects tab-switch/GC spikes (> 50ms)
 * so vertical scrolling and bullet motion stay fluid without adding input lag.
 */
export function smoothFrameDelta(rawDt: number, prevSmoothedDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt <= 0) return 0;
  const maxStep = 0.05;
  if (!Number.isFinite(prevSmoothedDt) || prevSmoothedDt <= 0) {
    return Math.min(rawDt, maxStep);
  }
  if (rawDt > maxStep) {
    return Math.min(prevSmoothedDt * 1.5, maxStep);
  }
  return rawDt * 0.65 + prevSmoothedDt * 0.35;
}

/**
 * Shallow value comparison across all rendered HUD fields so idle frames
 * (Title screen, between kills, Pause) never trigger redundant React re-renders.
 */
export function hasHudSnapshotChanged(
  prev: HudSnapshot | null,
  next: HudSnapshot
): boolean {
  if (!prev) return true;
  if (
    prev.phase !== next.phase ||
    prev.difficulty !== next.difficulty ||
    prev.loop !== next.loop ||
    prev.stageNumber !== next.stageNumber ||
    prev.waveNumber !== next.waveNumber ||
    prev.totalWaves !== next.totalWaves ||
    prev.score !== next.score ||
    prev.highScore !== next.highScore ||
    prev.scrap !== next.scrap ||
    prev.combo !== next.combo ||
    prev.multiplier !== next.multiplier ||
    prev.overdrive !== next.overdrive ||
    prev.overdriveActive !== next.overdriveActive ||
    prev.hull !== next.hull ||
    prev.maxHull !== next.maxHull ||
    prev.shield !== next.shield ||
    prev.maxShield !== next.maxShield ||
    prev.lives !== next.lives ||
    prev.coinsUsed !== next.coinsUsed ||
    prev.continueCountdown !== next.continueCountdown ||
    prev.empBombs !== next.empBombs ||
    prev.maxEmpBombs !== next.maxEmpBombs ||
    prev.activeWeapon !== next.activeWeapon ||
    prev.wingmen !== next.wingmen ||
    prev.shieldTier !== next.shieldTier ||
    prev.magnetTier !== next.magnetTier ||
    prev.autoFire !== next.autoFire ||
    prev.muted !== next.muted ||
    prev.musicMuted !== next.musicMuted ||
    prev.gamepadConnected !== next.gamepadConnected ||
    prev.bossWarning !== next.bossWarning ||
    prev.bossActive !== next.bossActive ||
    prev.bossPhase !== next.bossPhase ||
    prev.stageBanner !== next.stageBanner ||
    prev.powerSurgeTimer !== next.powerSurgeTimer ||
    prev.lastClearBonus !== next.lastClearBonus
  ) {
    return true;
  }
  if (
    prev.weapons.vulcan !== next.weapons.vulcan ||
    prev.weapons.plasma !== next.weapons.plasma ||
    prev.weapons.wave !== next.weapons.wave ||
    prev.weapons.missiles !== next.weapons.missiles
  ) {
    return true;
  }
  if (Math.abs(prev.bossHpRatio - next.bossHpRatio) >= 0.002) {
    return true;
  }
  return false;
}

export const BOSS_ENTRY_SPEED = 115;
export const TWINS_ENTRY_HALF_SPAN = 144;

/**
 * Advances a boss vertically toward its entry targetY until latched as entered.
 * Once `entered` is true, vertical oscillation above `targetY` never re-triggers entry.
 */
export function stepBossEntryDescent(
  y: number,
  targetY: number,
  dt: number,
  speed = BOSS_ENTRY_SPEED
): { y: number; entered: boolean } {
  if (y >= targetY) {
    return { y: targetY, entered: true };
  }
  const nextY = Math.min(targetY, y + speed * Math.max(0, dt));
  return { y: nextY, entered: nextY >= targetY };
}

/**
 * Computes C0-continuous boss center coordinates from an integrated `motionPhase`
 * that starts at 0 the instant entry finishes, guaranteeing 0px teleportation.
 */
export function computeBossMotionPosition(
  bossId: BossId,
  motionPhase: number,
  playfieldWidth: number,
  targetY: number
): { x: number; y: number } {
  const cx = playfieldWidth * 0.5;
  if (bossId === 'bastion') {
    return {
      x: cx + Math.sin(motionPhase * 0.85) * 98,
      y: targetY,
    };
  }
  if (bossId === 'driller') {
    return {
      x: cx + Math.sin(motionPhase * 1.35) * 146,
      y: targetY + Math.sin(motionPhase * 2.05) * 44,
    };
  }
  if (bossId === 'aegis9') {
    return {
      x: cx + Math.sin(motionPhase * 0.7) * 82,
      y: targetY + Math.sin(motionPhase * 1.4) * 18,
    };
  }
  if (bossId === 'vespera') {
    return {
      x: cx + Math.sin(motionPhase * 0.85) * 82,
      y: targetY + Math.sin(motionPhase * 1.15) * 16,
    };
  }
  return { x: cx, y: targetY };
}

/**
 * Computes C0-continuous figure-8 position for Stage 2 Twin Interceptors (Castor / Pollux).
 * At `motionPhase = 0`, Castor starts at `(cx - 144, targetY)` and Pollux at `(cx + 144, targetY)`,
 * matching their straight-down entry lanes with zero horizontal or vertical jump.
 */
export function computeTwinPosition(
  index: 0 | 1,
  motionPhase: number,
  playfieldWidth: number,
  targetY: number
): { x: number; y: number } {
  const sign = index === 0 ? -1 : 1;
  return {
    x: playfieldWidth * 0.5 + sign * Math.cos(motionPhase * 1.12) * TWINS_ENTRY_HALF_SPAN,
    y: targetY - sign * Math.sin(motionPhase * 2.24) * 42,
  };
}



