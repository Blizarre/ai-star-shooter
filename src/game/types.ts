export type GamePhase = 'title' | 'playing' | 'paused' | 'shop' | 'continue' | 'gameover' | 'victory';

export type Difficulty = 'cadet' | 'arcade' | 'ace';

export type WeaponId = 'vulcan' | 'plasma' | 'wave' | 'missiles';

export type BiomeId = 'jungle' | 'sea' | 'asteroid' | 'nebula' | 'armada';

export type BossId = 'bastion' | 'twins' | 'driller' | 'aegis9' | 'vespera';

export type GamepadUiCommand =
  | 'navUp'
  | 'navDown'
  | 'navLeft'
  | 'navRight'
  | 'confirm'
  | 'cancel'
  | 'start'
  | 'highScores';

export type ShopItemId =
  | 'vulcan'
  | 'plasma'
  | 'wave'
  | 'missiles'
  | 'wingmen'
  | 'shield'
  | 'magnet'
  | 'empRefill'
  | 'hullPatch';

export interface UpgradeState {
  weapons: Record<WeaponId, number>; // 0 = locked, 1..4 = level
  activeWeapon: WeaponId;
  wingmen: number; // 0..2
  shieldTier: number; // 1..4 (max shield bars)
  magnetTier: number; // 1..3
  maxHull: number; // 4..6
  hull: number;
  shield: number;
  empBombs: number; // 0..5
  maxEmpBombs: number;
}

export interface StageConfig {
  stageNumber: number; // 1..5
  name: string;
  subtitle: string;
  biome: BiomeId;
  bossId: BossId;
  bossName: string;
  bossTitle: string;
  wavesCount: number;
  accentColor: string;
  bgTint: string;
}

export interface StageClearBonus {
  stageNumber: number;
  stageName: string;
  scrapBonus: number;
  untouchedBonus: number;
  demolitionBonus: number;
  totalBonus: number;
  tookHullDamage: boolean;
  partsDestroyed: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  difficulty: Difficulty;
  loop: number;
  stageNumber: number;
  stageName: string;
  biome: BiomeId;
  waveNumber: number;
  totalWaves: number;
  score: number;
  highScore: number;
  scrap: number;
  combo: number;
  multiplier: number;
  overdrive: number; // 0..100
  overdriveActive: boolean;
  hull: number;
  maxHull: number;
  shield: number;
  maxShield: number;
  lives: number;
  maxLives: number;
  coinsUsed: number;
  continueCountdown: number;
  empBombs: number;
  maxEmpBombs: number;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, number>;
  wingmen: number;
  shieldTier: number;
  magnetTier: number;
  autoFire: boolean;
  muted: boolean;
  musicMuted: boolean;
  gamepadConnected: boolean;
  bossWarning: boolean;
  bossWarningText: string;
  bossActive: boolean;
  bossName: string;
  bossTitle: string;
  bossHpRatio: number; // 0..1
  bossPhase: number;
  stageBanner: string;
  powerSurgeTimer: number;
  lastClearBonus: StageClearBonus | null;
}

export interface RunSummary {
  outcome: 'victory' | 'defeat';
  score: number;
  bestScore: number;
  stageReached: number;
  stageName: string;
  loop: number;
  scrapEarned: number;
  enemiesDestroyed: number;
  bossesDefeated: number;
  favoriteWeapon: WeaponId;
  difficulty: Difficulty;
  clearTimeSeconds: number;
  bossHpRemainingPct: number | null;
  coinsUsed: number;
}

export interface HighScoreEntry {
  id: string;
  initials: string;
  score: number;
  stageReached: number;
  loop: number;
  weapon: WeaponId;
  difficulty: Difficulty;
  date: string;
}
