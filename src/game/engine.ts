import { getArtAssets, preloadBiomeAssets } from './artAssets';
import { ChiptuneAudio } from './audio';
import { renderBiomeBackground } from './backgrounds';
import {
  DIFFICULTY_CONFIGS,
  MAGNET_RADII,
  PLAYER_CORE_HITBOX_RADIUS,
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
} from './constants';
import {
  applyShopPurchase,
  circleHit,
  computeKillScore,
  computeStageClearBonus,
  createInitialUpgrades,
  cycleWeapon,
  ENEMY_VULNERABLE_TOP_Y,
  getComboMultiplier,
  getNextStageInfo,
  getStageBossBaseHp,
  getStageConfig,
  getStageEnemyHpScale,
  getWeaponTuning,
  isEnemyOnScreenTargetable,
  loadHighScores,
  MISSILE_LOCK_TOP_Y,
  pointToSegmentDistSq,
} from './rules';
import { getBossSprites, type BossSpriteSet } from './bossSprites';
import { getSpriteAtlas, type SpriteAtlas } from './sprites';
import type {
  BossId,
  Difficulty,
  GamePhase,
  HudSnapshot,
  RunSummary,
  ShopItemId,
  StageClearBonus,
  UpgradeState,
  WeaponId,
} from './types';

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  weapon: WeaponId;
  pierce: number;
  life: number;
  age: number;
  phase: number;
  hitIds: Set<number> | null;
  targetId: number | null;
}

interface EnemyBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  bouncesLeft: number;
  age: number;
}

type EnemyKind =
  | 'scout'
  | 'viper'
  | 'jungleTurret'
  | 'navalShip'
  | 'waterPylon'
  | 'asteroidLarge'
  | 'asteroidSmall'
  | 'gunship'
  | 'escort'
  | 'mineLayer'
  | 'freighter'
  | 'hiveSwarm';

interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  points: number;
  scrap: number;
  age: number;
  fireCd: number;
  hitFlash: number;
  phase: number;
  ground: boolean;
  turretAngle: number;
  dyingTimer: number;
  frontShield: boolean;
}

type PickupKind = 'scrapSmall' | 'scrapLarge' | 'power' | 'shield' | 'magnet';

interface Pickup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: PickupKind;
  value: number;
  age: number;
}

interface BossPart {
  id: number;
  label: string;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  alive: boolean;
  hitFlash: number;
  fireCd: number;
  angle: number;
}

interface Boss {
  id: BossId;
  name: string;
  title: string;
  x: number;
  y: number;
  targetY: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  phase: number;
  age: number;
  stateTimer: number;
  fireCd: number;
  hitFlash: number;
  telegraphTimer: number;
  beamActiveTimer: number;
  beamXOffsets: number[];
  chargeState: 'idle' | 'warn' | 'charge' | 'return';
  chargeLaneX: number;
  tetherActive: boolean;
  tetherWarn: number;
  parts: BossPart[];
  trail: Array<{ x: number; y: number }>;
  defeatedTimer: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface EmpWave {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunEnd: (summary: RunSummary) => void;
}

const PARTICLE_POOL_SIZE = 280;
const FLOAT_TEXT_POOL_SIZE = 32;
const PARTICLE_ALPHA_BANDS = [1.0, 0.72, 0.45, 0.22] as const;
const VULCAN_ANGLES_L2 = [-0.14, 0, 0.14] as const;
const VULCAN_ANGLES_L3 = [-0.24, -0.11, 0, 0.11, 0.24] as const;
const VULCAN_ANGLES_L4 = [-0.32, -0.2, -0.09, 0, 0.09, 0.2, 0.32] as const;

function swapRemove<T>(arr: T[], idx: number): void {
  const last = arr.length - 1;
  if (idx !== last) {
    arr[idx] = arr[last];
  }
  arr.pop();
}

export class StarXEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private atlas: SpriteAtlas;
  private bossSprites: BossSpriteSet;
  private audio: ChiptuneAudio;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;

  private phase: GamePhase = 'title';
  private difficulty: Difficulty = 'arcade';
  private loop = 1;
  private stageNumber = 1;
  private waveNumber = 1;
  private waveTimer = 0;
  private waveSpawnedCount = 0;
  private stageBannerTimer = 0;
  private bossWarningTimer = 0;

  private time = 0;
  private runTime = 0;
  private scrollDist = 0;
  private hitstop = 0;
  private trauma = 0;
  private defeatBeatTimer = 0;

  private score = 0;
  private highScore = 0;
  private scrap = 0;
  private stageScrapEarned = 0;
  private totalScrapEarned = 0;
  private enemiesDestroyed = 0;
  private bossesDefeated = 0;
  private stagePartsDestroyed = 0;
  private stageTookHullDamage = false;
  private combo = 0;
  private comboTimer = 0;
  private overdrive = 0;
  private overdriveTimer = 0;
  private powerSurgeTimer = 0;
  private magnetSurgeTimer = 0;
  private weaponUsage: Record<WeaponId, number> = { vulcan: 1, plasma: 0, wave: 0, missiles: 0 };
  private lastClearBonus: StageClearBonus | null = null;

  private upgrades: UpgradeState = createInitialUpgrades('arcade');
  private playerX = PLAYFIELD_WIDTH / 2;
  private playerY = PLAYFIELD_HEIGHT - 92;
  private playerBank = 0; // -1..1
  private playerInvuln = 0;
  private fireCooldown = 0;
  private wingmanCooldowns = [0, 0];
  private wingmanAngles = [0, Math.PI];
  private wingmanPosX = [0, 0];
  private wingmanPosY = [0, 0];

  private autoFire = true;
  private keys = new Set<string>();
  private pointerActive = false;
  private pointerX = PLAYFIELD_WIDTH / 2;
  private pointerY = PLAYFIELD_HEIGHT - 92;

  private nextEntityId = 1;
  private playerBullets: Bullet[] = [];
  private playerBulletPool: Bullet[] = [];
  private enemyBullets: EnemyBullet[] = [];
  private enemyBulletPool: EnemyBullet[] = [];
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private boss: Boss | null = null;
  private empWave: EmpWave = { active: false, x: 0, y: 0, radius: 0, maxRadius: 560 };

  private particles: Particle[] = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 2,
    color: '#fff',
    life: 0,
    maxLife: 1,
  }));
  private activeParticleCount = 0;
  private particleCursor = 0;
  private particleBuckets: number[][] = [[], [], [], []];

  private floatTexts: FloatingText[] = Array.from({ length: FLOAT_TEXT_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    text: '',
    color: '#FBBF24',
    life: 0,
    maxLife: 1,
  }));
  private activeFloatTextCount = 0;
  private floatTextCursor = 0;

  private missileTargetCache: Array<{ id: number; x: number; y: number }> = [];
  private missileTargetCacheValid = false;
  private tetherPtsX = new Float32Array(10);
  private tetherPtsY = new Float32Array(10);
  private enemySpriteByKind: Record<EnemyKind, HTMLCanvasElement>;

  private upgradesVersion = 0;
  private lastHudPushTime = -1;
  private hudDirty = true;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.atlas = getSpriteAtlas();
    this.bossSprites = getBossSprites();
    this.enemySpriteByKind = {
      scout: this.atlas.scout,
      viper: this.atlas.viper,
      jungleTurret: this.atlas.jungleTurretBase,
      navalShip: this.atlas.navalShip,
      waterPylon: this.atlas.waterPylon,
      gunship: this.atlas.gunship,
      escort: this.atlas.escort,
      mineLayer: this.atlas.mineLayer,
      freighter: this.atlas.freighter,
      asteroidLarge: this.atlas.asteroidLarge,
      asteroidSmall: this.atlas.asteroidSmall,
      hiveSwarm: this.atlas.hiveDrone,
    };
    getArtAssets(); // Prioritize Hero Starfighter + Stage 1 Jungle art immediately
    this.audio = new ChiptuneAudio();
    this.callbacks = callbacks;

    const scores = loadHighScores();
    this.highScore = scores.length > 0 ? scores[0].score : 0;
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.pushHud(true);
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      if (this.phase !== 'paused') {
        const dt = Math.min(Math.max(rawDt, 0), 0.05);
        this.update(dt);
        this.render();
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.audio.stopMusic();
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    this.hudDirty = true;
    this.pushHud(true);
  }

  public startNewRun(difficulty?: Difficulty, startStage = 1): void {
    if (difficulty) this.difficulty = difficulty;
    this.audio.unlock();
    this.keys.clear();
    this.pointerActive = false;

    this.loop = 1;
    this.stageNumber = Math.max(1, Math.min(5, startStage));
    this.score = 0;
    this.scrap = 0;
    this.totalScrapEarned = 0;
    this.enemiesDestroyed = 0;
    this.bossesDefeated = 0;
    this.runTime = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.overdrive = 0;
    this.overdriveTimer = 0;
    this.powerSurgeTimer = 0;
    this.magnetSurgeTimer = 0;
    this.weaponUsage = { vulcan: 1, plasma: 0, wave: 0, missiles: 0 };
    this.lastClearBonus = null;
    this.upgrades = createInitialUpgrades(this.difficulty);
    this.upgradesVersion++;

    const scores = loadHighScores();
    this.highScore = scores.length > 0 ? scores[0].score : 0;

    this.beginStage(this.stageNumber);
  }

  private beginStage(stageNum: number): void {
    const stageCfg = getStageConfig(stageNum);
    this.stageNumber = stageCfg.stageNumber;
    this.phase = 'playing';
    this.waveNumber = 1;
    this.waveTimer = 0;
    this.waveSpawnedCount = 0;
    this.stageBannerTimer = 2.6;
    this.bossWarningTimer = 0;
    this.stageScrapEarned = 0;
    this.stagePartsDestroyed = 0;
    this.stageTookHullDamage = false;
    this.scrollDist = 0;
    this.defeatBeatTimer = 0;
    this.hitstop = 0;
    this.trauma = 0;

    // Restore Aegis Shield between stages
    this.upgrades.shield = this.upgrades.shieldTier;
    this.upgradesVersion++;
    this.playerX = PLAYFIELD_WIDTH / 2;
    this.playerY = PLAYFIELD_HEIGHT - 88;
    this.playerBank = 0;
    this.playerInvuln = 1.6;
    this.clearPlayerBullets();
    this.clearEnemyBullets();
    this.enemies = [];
    this.pickups = [];
    this.boss = null;
    this.empWave.active = false;
    this.activeParticleCount = 0;
    this.activeFloatTextCount = 0;
    this.keys.clear();

    preloadBiomeAssets(stageCfg.biome);
    this.audio.setPaused(false);
    this.audio.setOverdrive(false);
    this.audio.playBiomeTrack(stageCfg.biome);
    this.syncBodyState();
    this.pushHud(true);
  }

  public launchNextStage(): void {
    if (this.phase !== 'shop' && this.phase !== 'victory') return;
    this.audio.unlock();
    const { nextStage, nextLoop } = getNextStageInfo(this.stageNumber, this.loop);
    this.loop = nextLoop;
    this.beginStage(nextStage);
  }

  public openShopForStage(clearedStage = 1, bonusScrap = 680): void {
    this.stageNumber = Math.max(1, Math.min(4, clearedStage));
    this.scrap = bonusScrap;
    this.score = 18450;
    this.lastClearBonus = computeStageClearBonus(this.stageNumber, 280, false, 2);
    this.phase = 'shop';
    this.keys.clear();
    this.pointerActive = false;
    this.syncBodyState();
    this.pushHud(true);
  }

  public spawnStageBossNow(): void {
    if (this.phase !== 'playing') return;
    const stageCfg = getStageConfig(this.stageNumber);
    this.enemies = [];
    this.enemyBullets = [];
    this.stageBannerTimer = 0;
    this.bossWarningTimer = 0;
    this.spawnBoss(stageCfg.bossId);
    if (this.boss) {
      this.boss.y = this.boss.targetY - 8;
      this.syncBossParts(this.boss, 0.016);
      this.pushHud(true);
    }
  }

  public buyShopItem(item: ShopItemId): boolean {
    if (this.phase !== 'shop') return false;
    this.audio.unlock();
    const res = applyShopPurchase(item, this.upgrades, this.scrap);
    if (!res.purchased) return false;
    this.upgrades = res.nextState;
    this.upgradesVersion++;
    this.scrap = res.nextScrap;
    this.audio.sfxShopBuy();
    this.pushHud(true);
    return true;
  }

  public selectWeapon(weapon: WeaponId): void {
    if (this.upgrades.weapons[weapon] <= 0) return;
    this.upgrades.activeWeapon = weapon;
    this.upgradesVersion++;
    this.hudDirty = true;
    this.pushHud(true);
  }

  public cycleActiveWeapon(dir: 1 | -1): void {
    const next = cycleWeapon(this.upgrades.weapons, this.upgrades.activeWeapon, dir);
    if (next !== this.upgrades.activeWeapon) {
      this.upgrades.activeWeapon = next;
      this.upgradesVersion++;
      this.hudDirty = true;
      this.pushHud(true);
    }
  }

  public triggerEmp(): void {
    if (this.phase !== 'playing' || this.defeatBeatTimer > 0) return;
    if (this.upgrades.empBombs <= 0 || this.empWave.active) return;
    this.audio.unlock();
    this.upgrades.empBombs--;
    this.upgradesVersion++;
    this.empWave = {
      active: true,
      x: this.playerX,
      y: this.playerY,
      radius: 16,
      maxRadius: 620,
    };
    this.playerInvuln = Math.max(this.playerInvuln, 1.4);
    this.trauma = Math.min(1, this.trauma + 0.65);
    this.hitstop = 0.04;
    this.audio.sfxEmpBomb();

    // Erase all enemy bullets into score & small scrap!
    const erasedCount = this.enemyBullets.length;
    for (let i = 0; i < erasedCount; i++) {
      const b = this.enemyBullets[i];
      this.spawnParticles(b.x, b.y, '#38BDF8', 4, 80);
      this.addScore(25);
      if (i % 3 === 0) {
        this.spawnPickup(b.x, b.y, 'scrapSmall', 5);
      }
    }
    this.enemyBullets = [];

    // Heavy burst damage to all enemies & boss
    for (const enemy of this.enemies) {
      if (enemy.dyingTimer > 0) continue;
      this.damageEnemy(enemy, 70);
    }
    if (this.boss && this.boss.defeatedTimer <= 0) {
      this.damageBossCore(this.boss, 95);
    }

    this.spawnFloatingText(this.playerX, this.playerY - 28, 'EMP NOVA!', '#38BDF8');
    this.pushHud(true);
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keys.clear();
    this.pointerActive = false;
    this.audio.setPaused(true);
    this.syncBodyState();
    this.pushHud(true);
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.keys.clear();
    this.audio.setPaused(false);
    this.syncBodyState();
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') this.pause();
    else if (this.phase === 'paused') this.resume();
  }

  public goToTitle(): void {
    this.phase = 'title';
    this.keys.clear();
    this.pointerActive = false;
    this.enemies = [];
    this.clearEnemyBullets();
    this.clearPlayerBullets();
    this.pickups = [];
    this.boss = null;
    this.stageNumber = 1;
    this.audio.setPaused(false);
    this.audio.playTrack('title');
    this.syncBodyState();
    this.pushHud(true);
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.pushHud(true);
    return muted;
  }

  public toggleMusicMute(): boolean {
    this.audio.unlock();
    const musicMuted = this.audio.toggleMusicMute();
    this.pushHud(true);
    return musicMuted;
  }

  public toggleAutoFire(): boolean {
    this.autoFire = !this.autoFire;
    this.pushHud(true);
    return this.autoFire;
  }

  public handleKeyDown(code: string): void {
    this.audio.unlock();
    this.keys.add(code);

    if (this.phase === 'playing') {
      if (code === 'Digit1') this.selectWeapon('vulcan');
      else if (code === 'Digit2') this.selectWeapon('plasma');
      else if (code === 'Digit3') this.selectWeapon('wave');
      else if (code === 'Digit4') this.selectWeapon('missiles');
      else if (code === 'KeyQ') this.cycleActiveWeapon(-1);
      else if (code === 'KeyE') this.cycleActiveWeapon(1);
      else if (code === 'KeyX' || code === 'KeyB') this.triggerEmp();
      else if (code === 'KeyP' || code === 'Escape') this.pause();
      else if (code === 'KeyM') this.toggleMute();
      else if (code === 'KeyR') this.startNewRun(this.difficulty);
    } else if (this.phase === 'paused') {
      if (code === 'KeyP' || code === 'Escape') this.resume();
      else if (code === 'KeyM') this.toggleMute();
    } else if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startNewRun(this.difficulty);
      } else if (code === 'KeyM') {
        this.toggleMute();
      }
    }
  }

  public handleKeyUp(code: string): void {
    this.keys.delete(code);
  }

  public clearInputs(): void {
    this.keys.clear();
    this.pointerActive = false;
  }

  public setPointerPosition(clientX: number, clientY: number, active: boolean): void {
    if (this.phase !== 'playing') {
      this.pointerActive = false;
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((clientX - rect.left) / rect.width) * PLAYFIELD_WIDTH;
    const ny = ((clientY - rect.top) / rect.height) * PLAYFIELD_HEIGHT;
    this.pointerX = Math.max(20, Math.min(PLAYFIELD_WIDTH - 20, nx));
    this.pointerY = Math.max(48, Math.min(PLAYFIELD_HEIGHT - 36, ny));
    this.pointerActive = active;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public getUpgrades(): UpgradeState {
    return this.upgrades;
  }

  public getUpgradesVersion(): number {
    return this.upgradesVersion;
  }

  private syncBodyState(): void {
    if (typeof document === 'undefined') return;
    const mapped =
      this.phase === 'victory'
        ? 'gameover'
        : this.phase === 'shop'
          ? 'shop'
          : this.phase;
    document.body.dataset.state = mapped;
    document.body.dataset.stage = String(this.stageNumber);
    document.body.dataset.biome = getStageConfig(this.stageNumber).biome;
  }

  private update(dt: number): void {
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);

    if (this.phase === 'title') {
      // Live Emerald Jungle parallax flyover attract mode!
      this.scrollDist += 68 * dt;
      this.playerX = PLAYFIELD_WIDTH * 0.5 + Math.sin(this.time * 0.85) * 90;
      this.playerY = PLAYFIELD_HEIGHT * 0.72 + Math.cos(this.time * 1.3) * 26;
      this.playerBank = Math.cos(this.time * 0.85) * 0.7;
      this.updateParticles(dt);
      if (Math.random() < dt * 28) {
        this.spawnParticles(this.playerX - 6, this.playerY + 18, '#38BDF8', 1, 35);
        this.spawnParticles(this.playerX + 6, this.playerY + 18, '#38BDF8', 1, 35);
      }
      return;
    }

    if (this.phase !== 'playing') {
      this.updateParticles(dt);
      return;
    }

    // Visual effects tick in real dt even during hitstop
    this.updateParticles(dt);
    this.updateFloatTexts(dt);

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      return;
    }

    // Brief dramatic beat on player defeat before showing Game Over modal
    if (this.defeatBeatTimer > 0) {
      this.defeatBeatTimer -= dt;
      this.scrollDist += 25 * dt;
      if (this.defeatBeatTimer <= 0) {
        this.finalizeRun('defeat');
      }
      return;
    }

    this.runTime += dt;
    this.scrollDist += (this.stageNumber <= 2 ? 78 : 104) * dt;
    if (this.stageBannerTimer > 0) this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
    if (this.playerInvuln > 0) this.playerInvuln = Math.max(0, this.playerInvuln - dt);
    if (this.powerSurgeTimer > 0) this.powerSurgeTimer = Math.max(0, this.powerSurgeTimer - dt);
    if (this.magnetSurgeTimer > 0) this.magnetSurgeTimer = Math.max(0, this.magnetSurgeTimer - dt);

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.hudDirty = true;
      }
    }

    if (this.overdriveTimer > 0) {
      this.overdriveTimer -= dt;
      this.overdrive = Math.max(0, (this.overdriveTimer / 8) * 100);
      if (this.overdriveTimer <= 0) {
        this.overdrive = 0;
        this.audio.setOverdrive(false);
        this.hudDirty = true;
      }
    }

    if (this.empWave.active) {
      this.empWave.radius += 980 * dt;
      if (this.empWave.radius >= this.empWave.maxRadius) {
        this.empWave.active = false;
      }
    }

    this.updatePlayer(dt);
    this.updateStageWaves(dt);
    this.updatePlayerBullets(dt);
    this.updateEnemies(dt);
    if (this.boss) {
      this.updateBoss(this.boss, dt);
    }
    this.updateEnemyBullets(dt);
    this.updatePickups(dt);

    // Strictly throttle routine HUD updates to <= 10Hz so React never re-renders at 60Hz during heavy combat
    const hudElapsed = this.time - this.lastHudPushTime;
    if (hudElapsed >= 0.1 && (this.hudDirty || hudElapsed >= 0.2)) {
      this.pushHud(false);
    }
  }

  private updatePlayer(dt: number): void {
    const focusHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const baseSpeed = focusHeld ? 158 : 292;
    let dx = 0;
    let dy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) dx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) dy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      this.playerX += (dx / len) * baseSpeed * dt;
      this.playerY += (dy / len) * baseSpeed * dt;
      this.playerBank += (dx - this.playerBank) * Math.min(1, dt * 14);
      this.pointerActive = false;
    } else if (this.pointerActive) {
      const diffX = this.pointerX - this.playerX;
      const diffY = this.pointerY - this.playerY;
      this.playerX += diffX * Math.min(1, dt * 15);
      this.playerY += diffY * Math.min(1, dt * 15);
      this.playerBank += (Math.max(-1, Math.min(1, diffX / 24)) - this.playerBank) * Math.min(1, dt * 14);
    } else {
      this.playerBank *= Math.max(0, 1 - dt * 12);
    }

    this.playerX = Math.max(20, Math.min(PLAYFIELD_WIDTH - 20, this.playerX));
    this.playerY = Math.max(54, Math.min(PLAYFIELD_HEIGHT - 30, this.playerY));

    // Thruster flame particles
    if (Math.random() < dt * 32) {
      const color = this.overdriveTimer > 0 ? '#FDE047' : '#38BDF8';
      this.spawnParticles(this.playerX - 5, this.playerY + 25, color, 1, 28);
      this.spawnParticles(this.playerX + 5, this.playerY + 25, color, 1, 28);
    }

    // Wingman shield reboot cooldowns & cached frame positions (zero per-bullet allocation!)
    const t5 = this.time * 5;
    for (let i = 0; i < 2; i++) {
      if (this.wingmanCooldowns[i] > 0) {
        this.wingmanCooldowns[i] = Math.max(0, this.wingmanCooldowns[i] - dt);
      }
      this.wingmanAngles[i] += dt * 3.2;
      const side = i === 0 ? -1 : 1;
      this.wingmanPosX[i] = this.playerX + side * 38;
      this.wingmanPosY[i] = this.playerY + 8 + Math.sin(t5 + i * Math.PI) * 3;
    }

    // Shooting
    this.fireCooldown -= dt;
    const wantFire =
      this.autoFire || this.keys.has('Space') || this.keys.has('KeyZ') || this.pointerActive;
    if (wantFire && this.fireCooldown <= 0) {
      this.firePlayerWeapons();
    }
  }

  private firePlayerWeapons(): void {
    const weapon = this.upgrades.activeWeapon;
    const baseLv = Math.max(1, this.upgrades.weapons[weapon]);
    const lv = Math.min(4, baseLv + (this.powerSurgeTimer > 0 ? 1 : 0));
    const odSpeed = this.overdriveTimer > 0 ? 0.78 : 1.0;
    const tuning = getWeaponTuning(weapon, lv);

    this.weaponUsage[weapon] = (this.weaponUsage[weapon] || 0) + 1;
    this.audio.sfxShoot(weapon);
    this.fireCooldown = tuning.cooldown * odSpeed;

    if (weapon === 'vulcan') {
      const speed = tuning.speed;
      const dmg = tuning.damage;
      if (lv === 1) {
        this.addPlayerBullet(this.playerX - 7, this.playerY - 14, 0, -speed, dmg, tuning.radius, 'vulcan', 0);
        this.addPlayerBullet(this.playerX + 7, this.playerY - 14, 0, -speed, dmg, tuning.radius, 'vulcan', 0);
      } else {
        const angles = lv === 2 ? VULCAN_ANGLES_L2 : lv === 3 ? VULCAN_ANGLES_L3 : VULCAN_ANGLES_L4;
        for (let i = 0; i < angles.length; i++) {
          const ang = angles[i];
          this.addPlayerBullet(
            this.playerX,
            this.playerY - 16,
            Math.sin(ang) * speed,
            -Math.cos(ang) * speed,
            dmg,
            tuning.radius,
            'vulcan',
            0
          );
        }
      }
    } else if (weapon === 'plasma') {
      // Narrow, focused piercing rail-lance lane
      const speed = tuning.speed;
      const dmg = tuning.damage;
      const pierce = tuning.pierce;
      if (lv === 1) {
        this.addPlayerBullet(this.playerX, this.playerY - 18, 0, -speed, dmg, tuning.radius, 'plasma', pierce);
      } else if (lv === 2) {
        this.addPlayerBullet(this.playerX - 7, this.playerY - 16, 0, -speed, dmg, tuning.radius, 'plasma', pierce);
        this.addPlayerBullet(this.playerX + 7, this.playerY - 16, 0, -speed, dmg, tuning.radius, 'plasma', pierce);
      } else if (lv === 3) {
        this.addPlayerBullet(this.playerX - 8, this.playerY - 14, 0, -speed, dmg, tuning.radius, 'plasma', pierce);
        this.addPlayerBullet(this.playerX + 8, this.playerY - 14, 0, -speed, dmg, tuning.radius, 'plasma', pierce);
      } else {
        this.addPlayerBullet(this.playerX - 10, this.playerY - 12, 0, -speed, dmg, tuning.radius, 'plasma', pierce);
        this.addPlayerBullet(this.playerX, this.playerY - 20, 0, -speed, dmg, tuning.radius, 'plasma', pierce);
        this.addPlayerBullet(this.playerX + 10, this.playerY - 12, 0, -speed, dmg, tuning.radius, 'plasma', pierce);
      }
    } else if (weapon === 'wave') {
      const speed = tuning.speed;
      const dmg = tuning.damage;
      const sideDmg = tuning.sideDamage;
      const radius = tuning.radius;
      const pierce = tuning.pierce;
      this.addPlayerBullet(this.playerX, this.playerY - 16, 0, -speed, dmg, radius, 'wave', pierce);
      if (lv >= 2) {
        this.addPlayerBullet(this.playerX - 14, this.playerY - 10, -48, -speed * 0.94, sideDmg, radius * 0.72, 'wave', pierce);
        this.addPlayerBullet(this.playerX + 14, this.playerY - 10, 48, -speed * 0.94, sideDmg, radius * 0.72, 'wave', pierce);
      }
    } else {
      // Homing Missiles: distribute salvo across distinct on-screen targets instead of dogpiling one
      const count = tuning.projectiles;
      const dmg = tuning.damage;
      const candidates = this.getOnScreenMissileTargets();
      for (let i = 0; i < count; i++) {
        const spread = ((i / Math.max(1, count - 1)) - 0.5) * 1.4;
        const assignedTargetId = candidates.length > 0 ? candidates[i % candidates.length].id : null;
        this.addPlayerBullet(
          this.playerX + Math.sin(spread) * 16,
          this.playerY - 10,
          Math.sin(spread) * 175,
          -235,
          dmg,
          tuning.radius,
          'missiles',
          0,
          assignedTargetId
        );
      }
    }

    // Wingman drone mirroring shots with balanced supplementary firepower
    for (let w = 0; w < this.upgrades.wingmen; w++) {
      if (this.wingmanCooldowns[w] > 0) continue;
      this.addPlayerBullet(
        this.wingmanPosX[w],
        this.wingmanPosY[w] - 10,
        0,
        -560,
        6 + lv * 1.0,
        3.5,
        weapon === 'missiles' ? 'vulcan' : weapon,
        weapon === 'plasma' ? 1 : 0
      );
    }
  }

  private releasePlayerBulletAt(idx: number): void {
    const b = this.playerBullets[idx];
    swapRemove(this.playerBullets, idx);
    if (b.hitIds !== null) b.hitIds.clear();
    if (this.playerBulletPool.length < 180) {
      this.playerBulletPool.push(b);
    }
  }

  private clearPlayerBullets(): void {
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      this.releasePlayerBulletAt(i);
    }
  }

  private releaseEnemyBulletAt(idx: number): void {
    const b = this.enemyBullets[idx];
    swapRemove(this.enemyBullets, idx);
    if (this.enemyBulletPool.length < 220) {
      this.enemyBulletPool.push(b);
    }
  }

  private clearEnemyBullets(): void {
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      this.releaseEnemyBulletAt(i);
    }
  }

  private addPlayerBullet(
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    radius: number,
    weapon: WeaponId,
    pierce: number,
    targetId: number | null = null
  ): void {
    const pooled = this.playerBulletPool.pop();
    if (pooled) {
      pooled.x = x;
      pooled.y = y;
      pooled.vx = vx;
      pooled.vy = vy;
      pooled.damage = damage;
      pooled.radius = radius;
      pooled.weapon = weapon;
      pooled.pierce = pierce;
      pooled.life = 2.2;
      pooled.age = 0;
      pooled.phase = Math.random() * Math.PI * 2;
      if (pierce > 0) {
        if (pooled.hitIds === null) pooled.hitIds = new Set<number>();
        else pooled.hitIds.clear();
      } else if (pooled.hitIds !== null) {
        pooled.hitIds.clear();
      }
      pooled.targetId = targetId;
      this.playerBullets.push(pooled);
      return;
    }

    this.playerBullets.push({
      x,
      y,
      vx,
      vy,
      damage,
      radius,
      weapon,
      pierce,
      life: 2.2,
      age: 0,
      phase: Math.random() * Math.PI * 2,
      hitIds: pierce > 0 ? new Set<number>() : null,
      targetId,
    });
  }

  private updateStageWaves(dt: number): void {
    const stageCfg = getStageConfig(this.stageNumber);
    const diff = DIFFICULTY_CONFIGS[this.difficulty];

    if (this.boss) return;

    // Boss warning countdown
    if (this.bossWarningTimer > 0) {
      this.bossWarningTimer -= dt;
      if (this.bossWarningTimer <= 0) {
        this.spawnBoss(stageCfg.bossId);
      }
      return;
    }

    this.waveTimer += dt;
    // Give player ~1.1s of clear sky on wave 1 so game survives opening without input
    const startDelay = this.waveNumber === 1 ? 1.1 : 0.6;
    if (this.waveTimer < startDelay) return;

    const stageExtraSpawns = this.stageNumber >= 3 ? 1 : 0;
    const spawnsPerWave = Math.round((5 + this.waveNumber * 2 + stageExtraSpawns) * diff.spawnRateMult);
    const spawnInterval = Math.max(0.8, (1.9 - this.stageNumber * 0.09 - this.waveNumber * 0.12) / diff.spawnRateMult);

    const expectedSpawns = Math.floor((this.waveTimer - startDelay) / spawnInterval) + 1;
    if (this.waveSpawnedCount < spawnsPerWave && this.waveSpawnedCount < expectedSpawns) {
      this.spawnWaveFormation(stageCfg.biome, this.waveNumber, this.waveSpawnedCount);
      this.waveSpawnedCount++;
    }

    // Advance wave once all wave spawns are out and enemies mostly cleared (zero-allocation count)
    if (this.waveSpawnedCount >= spawnsPerWave) {
      let activeAlive = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        if (this.enemies[i].dyingTimer <= 0) activeAlive++;
      }
      if (activeAlive === 0 || this.waveTimer > startDelay + spawnsPerWave * spawnInterval + 4.5) {
        if (this.waveNumber < stageCfg.wavesCount) {
          this.waveNumber++;
          this.waveTimer = 0;
          this.waveSpawnedCount = 0;
          this.hudDirty = true;
        } else {
          // Trigger Boss Warning!
          this.bossWarningTimer = 2.6;
          this.audio.sfxBossWarning();
          this.audio.playTrack('boss');
          this.hudDirty = true;
          this.pushHud(true);
        }
      }
    }
  }

  private spawnWaveFormation(biome: string, wave: number, idx: number): void {
    const hpScale = getStageEnemyHpScale(this.stageNumber, this.difficulty, this.loop);

    // Rare Golden Scrap Freighter once per stage on wave 2!
    if (wave === 2 && idx === 3) {
      const fromLeft = Math.random() < 0.5;
      this.enemies.push({
        id: this.nextEntityId++,
        kind: 'freighter',
        x: fromLeft ? -24 : PLAYFIELD_WIDTH + 24,
        y: 110 + Math.random() * 80,
        vx: fromLeft ? 74 : -74,
        vy: 14,
        hp: 75 * hpScale,
        maxHp: 75 * hpScale,
        radius: 18,
        points: 1200,
        scrap: 140,
        age: 0,
        fireCd: 99,
        hitFlash: 0,
        phase: 0,
        ground: false,
        turretAngle: 0,
        dyingTimer: 0,
        frontShield: false,
      });
      return;
    }

    // Biome-specific signature enemies!
    if (biome === 'jungle' && idx % 3 === 1) {
      // Jungle AA Bunker nestled on riverbanks
      const onLeft = idx % 2 === 0;
      const bx = onLeft ? 64 + Math.random() * 68 : PLAYFIELD_WIDTH - 64 - Math.random() * 68;
      this.enemies.push({
        id: this.nextEntityId++,
        kind: 'jungleTurret',
        x: bx,
        y: -24,
        vx: 0,
        vy: 78,
        hp: 46 * hpScale,
        maxHp: 46 * hpScale,
        radius: 14,
        points: 300,
        scrap: 30,
        age: 0,
        fireCd: 1.0,
        hitFlash: 0,
        phase: 0,
        ground: true,
        turretAngle: Math.PI / 2,
        dyingTimer: 0,
        frontShield: false,
      });
    } else if (biome === 'sea' && idx % 3 === 1) {
      // Armored Naval Destroyer cruising with foam wakes!
      const sx = 90 + Math.random() * (PLAYFIELD_WIDTH - 180);
      this.enemies.push({
        id: this.nextEntityId++,
        kind: 'navalShip',
        x: sx,
        y: -36,
        vx: (Math.random() - 0.5) * 18,
        vy: 54,
        hp: 105 * hpScale,
        maxHp: 105 * hpScale,
        radius: 24,
        points: 650,
        scrap: 75,
        age: 0,
        fireCd: 1.1,
        hitFlash: 0,
        phase: 0,
        ground: true,
        turretAngle: Math.PI / 2,
        dyingTimer: 0,
        frontShield: false,
      });
    } else if (biome === 'sea' && idx % 4 === 2) {
      // Floating Water-City Defense Pylon
      const px = idx % 2 === 0 ? 78 : PLAYFIELD_WIDTH - 78;
      this.enemies.push({
        id: this.nextEntityId++,
        kind: 'waterPylon',
        x: px,
        y: -22,
        vx: 0,
        vy: 78,
        hp: 58 * hpScale,
        maxHp: 58 * hpScale,
        radius: 14,
        points: 380,
        scrap: 40,
        age: 0,
        fireCd: 1.2,
        hitFlash: 0,
        phase: 0,
        ground: true,
        turretAngle: 0,
        dyingTimer: 0,
        frontShield: false,
      });
    } else if (biome === 'asteroid' && idx % 2 === 0) {
      // Destructible drifting ore asteroids
      const count = 2 + (wave >= 2 ? 1 : 0);
      for (let a = 0; a < count; a++) {
        this.enemies.push({
          id: this.nextEntityId++,
          kind: 'asteroidLarge',
          x: 54 + Math.random() * (PLAYFIELD_WIDTH - 108),
          y: -30 - a * 34,
          vx: (Math.random() - 0.5) * 44,
          vy: 72 + Math.random() * 34,
          hp: 64 * hpScale,
          maxHp: 64 * hpScale,
          radius: 20,
          points: 250,
          scrap: 35,
          age: 0,
          fireCd: 99,
          hitFlash: 0,
          phase: Math.random() * Math.PI * 2,
          ground: false,
          turretAngle: 0,
          dyingTimer: 0,
          frontShield: false,
        });
      }
      return;
    }

    // Air formations
    const roll = (idx + wave) % 4;
    if (roll === 0) {
      // Sine-wave ribbon of Scout Darts
      const baseX = 96 + Math.random() * (PLAYFIELD_WIDTH - 192);
      const count = 4 + (wave >= 3 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        this.enemies.push({
          id: this.nextEntityId++,
          kind: 'scout',
          x: baseX,
          y: -24 - i * 34,
          vx: 0,
          vy: 112 + this.stageNumber * 6,
          hp: 20 * hpScale,
          maxHp: 20 * hpScale,
          radius: 13,
          points: 120,
          scrap: 12,
          age: i * 0.22,
          fireCd: 0.95 + i * 0.3,
          hitFlash: 0,
          phase: baseX > PLAYFIELD_WIDTH * 0.5 ? Math.PI : 0,
          ground: false,
          turretAngle: 0,
          dyingTimer: 0,
          frontShield: false,
        });
      }
    } else if (roll === 1) {
      // Pair of Viper Interceptors (swoop & 3-way spread)
      for (const side of [-1, 1]) {
        this.enemies.push({
          id: this.nextEntityId++,
          kind: 'viper',
          x: PLAYFIELD_WIDTH * 0.5 + side * (110 + Math.random() * 55),
          y: -26,
          vx: -side * 34,
          vy: 125,
          hp: 36 * hpScale,
          maxHp: 36 * hpScale,
          radius: 15,
          points: 220,
          scrap: 20,
          age: 0,
          fireCd: 0.85,
          hitFlash: 0,
          phase: side,
          ground: false,
          turretAngle: 0,
          dyingTimer: 0,
          frontShield: false,
        });
      }
    } else if (roll === 2 && (wave >= 2 || this.stageNumber >= 2)) {
      // Bastion Gunship or Shielded Aegis Escort
      const isEscort = this.stageNumber >= 3 && idx % 2 === 0;
      const gx = 90 + Math.random() * (PLAYFIELD_WIDTH - 180);
      this.enemies.push({
        id: this.nextEntityId++,
        kind: isEscort ? 'escort' : 'gunship',
        x: gx,
        y: -30,
        vx: (Math.random() - 0.5) * 32,
        vy: 74,
        hp: (isEscort ? 86 : 96) * hpScale,
        maxHp: (isEscort ? 86 : 96) * hpScale,
        radius: 19,
        points: 460,
        scrap: 52,
        age: 0,
        fireCd: 1.0,
        hitFlash: 0,
        phase: 0,
        ground: false,
        turretAngle: 0,
        dyingTimer: 0,
        frontShield: isEscort,
      });
    } else {
      // Mine-Layer Drone or Extra Viper Trio
      const count = 2;
      for (let i = 0; i < count; i++) {
        this.enemies.push({
          id: this.nextEntityId++,
          kind: this.stageNumber >= 2 ? 'mineLayer' : 'scout',
          x: 110 + i * 260,
          y: -24 - i * 20,
          vx: i === 0 ? 46 : -46,
          vy: 86,
          hp: 32 * hpScale,
          maxHp: 32 * hpScale,
          radius: 14,
          points: 200,
          scrap: 22,
          age: 0,
          fireCd: 1.15,
          hitFlash: 0,
          phase: i,
          ground: false,
          turretAngle: 0,
          dyingTimer: 0,
          frontShield: false,
        });
      }
    }
  }

  private spawnBoss(bossId: BossId): void {
    const stageCfg = getStageConfig(this.stageNumber);
    const baseHp = getStageBossBaseHp(this.stageNumber, this.difficulty, this.loop);

    const parts: BossPart[] = [];
    if (bossId === 'bastion') {
      // Stage 1: Left & Right destructible Wing Cannons!
      parts.push(
        {
          id: this.nextEntityId++,
          label: 'LEFT WING CANNON',
          offsetX: -96,
          offsetY: 14,
          x: PLAYFIELD_WIDTH / 2 - 96,
          y: -90,
          hp: baseHp * 0.34,
          maxHp: baseHp * 0.34,
          radius: 24,
          alive: true,
          hitFlash: 0,
          fireCd: 1.1,
          angle: 0,
        },
        {
          id: this.nextEntityId++,
          label: 'RIGHT WING CANNON',
          offsetX: 96,
          offsetY: 14,
          x: PLAYFIELD_WIDTH / 2 + 96,
          y: -90,
          hp: baseHp * 0.34,
          maxHp: baseHp * 0.34,
          radius: 24,
          alive: true,
          hitFlash: 0,
          fireCd: 1.4,
          angle: 0,
        }
      );
    } else if (bossId === 'twins') {
      // Stage 2: Castor & Pollux — two twin fighters with separate HP bars!
      parts.push(
        {
          id: this.nextEntityId++,
          label: 'CASTOR',
          offsetX: -92,
          offsetY: 0,
          x: PLAYFIELD_WIDTH / 2 - 92,
          y: -60,
          hp: baseHp * 0.55,
          maxHp: baseHp * 0.55,
          radius: 22,
          alive: true,
          hitFlash: 0,
          fireCd: 1.0,
          angle: 0,
        },
        {
          id: this.nextEntityId++,
          label: 'POLLUX',
          offsetX: 92,
          offsetY: 0,
          x: PLAYFIELD_WIDTH / 2 + 92,
          y: -60,
          hp: baseHp * 0.55,
          maxHp: baseHp * 0.55,
          radius: 22,
          alive: true,
          hitFlash: 0,
          fireCd: 1.2,
          angle: Math.PI,
        }
      );
    } else if (bossId === 'driller') {
      // Stage 3: 6 destructible armored serpent body segments!
      for (let i = 0; i < 6; i++) {
        parts.push({
          id: this.nextEntityId++,
          label: `SEGMENT ${i + 1}`,
          offsetX: 0,
          offsetY: -28 * (i + 1),
          x: PLAYFIELD_WIDTH / 2,
          y: -80 - i * 28,
          hp: baseHp * 0.16,
          maxHp: baseHp * 0.16,
          radius: 17,
          alive: true,
          hitFlash: 0,
          fireCd: 1.4 + i * 0.25,
          angle: 0,
        });
      }
    } else if (bossId === 'aegis9') {
      // Stage 4: 4 orbiting crystalline prism shields
      for (let i = 0; i < 4; i++) {
        parts.push({
          id: this.nextEntityId++,
          label: `PRISM ${i + 1}`,
          offsetX: 0,
          offsetY: 0,
          x: PLAYFIELD_WIDTH / 2,
          y: -80,
          hp: baseHp * 0.2,
          maxHp: baseHp * 0.2,
          radius: 15,
          alive: true,
          hitFlash: 0,
          fireCd: 1.5,
          angle: (i * Math.PI) / 2,
        });
      }
    } else if (bossId === 'vespera') {
      // Stage 5: 10 orbiting neon-lime shield drones protecting the Queen!
      for (let i = 0; i < 10; i++) {
        parts.push({
          id: this.nextEntityId++,
          label: `HIVE DRONE ${i + 1}`,
          offsetX: 0,
          offsetY: 0,
          x: PLAYFIELD_WIDTH / 2,
          y: -90,
          hp: baseHp * 0.08,
          maxHp: baseHp * 0.08,
          radius: 12,
          alive: true,
          hitFlash: 0,
          fireCd: 1.6 + (i % 3) * 0.4,
          angle: (i / 10) * Math.PI * 2,
        });
      }
    }

    this.boss = {
      id: bossId,
      name: stageCfg.bossName,
      title: stageCfg.bossTitle,
      x: PLAYFIELD_WIDTH / 2,
      y: -96,
      targetY: bossId === 'bastion' ? 112 : 124,
      vx: 68,
      vy: 0,
      hp: baseHp,
      maxHp: baseHp,
      radius: bossId === 'bastion' ? 38 : bossId === 'twins' ? 0 : 34,
      phase: 1,
      age: 0,
      stateTimer: 0,
      fireCd: 1.2,
      hitFlash: 0,
      telegraphTimer: 0,
      beamActiveTimer: 0,
      beamXOffsets: [-22, 22],
      chargeState: 'idle',
      chargeLaneX: PLAYFIELD_WIDTH / 2,
      tetherActive: false,
      tetherWarn: 0,
      parts,
      trail: Array.from({ length: 75 }, () => ({ x: PLAYFIELD_WIDTH / 2, y: -96 })),
      defeatedTimer: 0,
    };

    this.hudDirty = true;
    this.pushHud(true);
  }

  private updateBoss(b: Boss, dt: number): void {
    b.age += dt;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
    for (const p of b.parts) {
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    }

    if (b.defeatedTimer > 0) {
      b.defeatedTimer -= dt;
      if (Math.random() < dt * 26) {
        const ex = b.x + (Math.random() - 0.5) * 120;
        const ey = b.y + (Math.random() - 0.5) * 70;
        this.spawnParticles(ex, ey, Math.random() < 0.5 ? '#FACC15' : '#F43F5E', 10, 170);
        this.audio.sfxExplosion(false);
      }
      if (b.defeatedTimer <= 0) {
        this.completeStageAfterBoss(b);
      }
      return;
    }

    // Smooth entry descent
    if (b.y < b.targetY && b.chargeState === 'idle') {
      b.y = Math.min(b.targetY, b.y + 92 * dt);
      this.syncBossParts(b, dt);
      return;
    }

    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    const bSpeed = 165 * diff.bulletSpeedMult;

    if (b.id === 'bastion') {
      // Stage 1: Ironclad Bastion (Hovering Dreadnought)
      b.x = PLAYFIELD_WIDTH * 0.5 + Math.sin(b.age * 0.85) * 98;
      const aliveWings = b.parts.filter((p) => p.alive);
      if (aliveWings.length === 0 || b.hp <= b.maxHp * 0.55) {
        b.phase = 2;
      }
      this.syncBossParts(b, dt);

      // Wing cannons fire staggered bursts
      for (const wing of aliveWings) {
        wing.fireCd -= dt;
        if (wing.fireCd <= 0) {
          wing.fireCd = 1.35;
          for (const spread of [-0.24, 0, 0.24]) {
            this.spawnEnemyBullet(wing.x, wing.y + 14, Math.sin(spread) * bSpeed, Math.cos(spread) * bSpeed, 6);
          }
        }
      }

      // Phase 2: Telegraphed Twin Core Lasers!
      b.fireCd -= dt;
      if (b.phase === 2) {
        if (b.telegraphTimer > 0) {
          b.telegraphTimer -= dt;
          if (b.telegraphTimer <= 0) {
            b.beamActiveTimer = 1.45;
            this.audio.sfxExplosion(false);
          }
        } else if (b.beamActiveTimer > 0) {
          b.beamActiveTimer -= dt;
          // Check twin laser collision against player core!
          for (const ox of b.beamXOffsets) {
            const lx = b.x + ox;
            if (Math.abs(this.playerX - lx) < 11 + PLAYER_CORE_HITBOX_RADIUS && this.playerY > b.y) {
              this.hitPlayer();
            }
          }
        } else if (b.fireCd <= 0) {
          b.fireCd = 2.9;
          b.telegraphTimer = 0.72;
          // Also fire side spread orbs
          for (let a = -2; a <= 2; a++) {
            const ang = Math.PI / 2 + a * 0.26;
            this.spawnEnemyBullet(b.x, b.y + 24, Math.cos(ang) * bSpeed * 0.9, Math.sin(ang) * bSpeed * 0.9, 6);
          }
        }
      } else if (b.fireCd <= 0) {
        b.fireCd = 1.65;
        this.spawnAimedBullet(b.x, b.y + 22, bSpeed * 1.05, 6);
      }
    } else if (b.id === 'twins') {
      // Stage 2: Castor & Pollux (Twin Sea-Skimming Interceptors)
      const aliveTwins = b.parts.filter((p) => p.alive);
      if (aliveTwins.length === 0) {
        this.triggerBossDefeat(b);
        return;
      }
      b.phase = aliveTwins.length === 1 ? 2 : 1;
      const speedMult = b.phase === 2 ? 1.55 : 1.0;

      b.parts.forEach((twin, idx) => {
        if (!twin.alive) return;
        const phaseOff = idx === 0 ? 0 : Math.PI;
        twin.x = PLAYFIELD_WIDTH * 0.5 + Math.sin(b.age * 1.15 * speedMult + phaseOff) * 146;
        twin.y = 128 + Math.sin(b.age * 2.3 * speedMult + phaseOff) * 44;
        twin.fireCd -= dt;
        if (twin.fireCd <= 0) {
          twin.fireCd = b.phase === 2 ? 0.92 : 1.35;
          const fanCount = b.phase === 2 ? 5 : 3;
          const aim = Math.atan2(this.playerY - twin.y, this.playerX - twin.x);
          for (let k = 0; k < fanCount; k++) {
            const off = (k - (fanCount - 1) / 2) * 0.21;
            this.spawnEnemyBullet(
              twin.x,
              twin.y + 12,
              Math.cos(aim + off) * bSpeed,
              Math.sin(aim + off) * bSpeed,
              6
            );
          }
        }
      });

      // Phase 1: Crackling Electric Plasma Tether between Castor & Pollux
      if (aliveTwins.length === 2) {
        b.stateTimer += dt;
        const cycle = b.stateTimer % 4.6;
        b.tetherWarn = cycle > 2.2 && cycle <= 3.0 ? (cycle - 2.2) / 0.8 : 0;
        b.tetherActive = cycle > 3.0 && cycle <= 4.3;
        if (b.tetherActive) {
          const [t1, t2] = aliveTwins;
          const distSq = pointToSegmentDistSq(this.playerX, this.playerY, t1.x, t1.y, t2.x, t2.y);
          if (distSq < (8 + PLAYER_CORE_HITBOX_RADIUS) ** 2) {
            this.hitPlayer();
          }
        }
      } else {
        b.tetherActive = false;
        b.tetherWarn = 0;
      }

      // Sync overall HP bar from the twins
      b.hp = b.parts.reduce((sum, p) => sum + (p.alive ? p.hp : 0), 0);
      b.maxHp = b.parts.reduce((sum, p) => sum + p.maxHp, 0);
      b.x = aliveTwins[0].x;
      b.y = aliveTwins[0].y;
    } else if (b.id === 'driller') {
      // Stage 3: Core-Driller (Armored Space Leviathan)
      b.phase = b.hp <= b.maxHp * 0.48 ? 2 : 1;
      if (b.chargeState === 'idle') {
        b.x = PLAYFIELD_WIDTH * 0.5 + Math.sin(b.age * 1.4) * 158;
        b.y = 132 + Math.cos(b.age * 2.1) * 46;
        b.stateTimer += dt;
        if (b.phase === 2 && b.stateTimer > 3.8) {
          b.chargeState = 'warn';
          b.stateTimer = 0;
          b.chargeLaneX = Math.max(54, Math.min(PLAYFIELD_WIDTH - 54, this.playerX));
          this.audio.sfxBossWarning();
        }
      } else if (b.chargeState === 'warn') {
        b.x += (b.chargeLaneX - b.x) * Math.min(1, dt * 7);
        b.y += (82 - b.y) * Math.min(1, dt * 7);
        b.stateTimer += dt;
        if (b.stateTimer >= 0.85) {
          b.chargeState = 'charge';
          b.stateTimer = 0;
        }
      } else if (b.chargeState === 'charge') {
        b.y += 420 * dt;
        if (Math.random() < dt * 12) {
          this.spawnEnemyBullet(b.x - 16, b.y, -95, 50, 6);
          this.spawnEnemyBullet(b.x + 16, b.y, 95, 50, 6);
        }
        if (b.y > PLAYFIELD_HEIGHT + 40) {
          b.y = -60;
          b.chargeState = 'return';
        }
      } else if (b.chargeState === 'return') {
        b.y = Math.min(132, b.y + 180 * dt);
        if (b.y >= 130) {
          b.chargeState = 'idle';
          b.stateTimer = 0;
        }
      }

      // Update serpentine body trail
      b.trail.unshift({ x: b.x, y: b.y });
      if (b.trail.length > 80) b.trail.pop();
      b.parts.forEach((seg, idx) => {
        if (!seg.alive) return;
        const tIdx = Math.min(b.trail.length - 1, (idx + 1) * 9);
        seg.x = b.trail[tIdx].x;
        seg.y = b.trail[tIdx].y;
        seg.fireCd -= dt;
        if (seg.fireCd <= 0 && b.chargeState === 'idle') {
          seg.fireCd = 2.4;
          this.spawnAimedBullet(seg.x, seg.y, bSpeed * 0.85, 5.5);
        }
      });

      b.fireCd -= dt;
      if (b.fireCd <= 0 && b.chargeState === 'idle') {
        b.fireCd = 1.25;
        for (let k = -2; k <= 2; k++) {
          const ang = Math.PI / 2 + k * 0.24;
          this.spawnEnemyBullet(b.x, b.y + 20, Math.cos(ang) * bSpeed, Math.sin(ang) * bSpeed, 6);
        }
      }
    } else if (b.id === 'aegis9') {
      // Stage 4: Aegis-9 (The Prism Fortress with ricochet orbs!)
      b.x = PLAYFIELD_WIDTH * 0.5 + Math.sin(b.age * 0.7) * 86;
      b.y = 128 + Math.sin(b.age * 1.4) * 20;
      const alivePrisms = b.parts.filter((p) => p.alive);
      b.phase = alivePrisms.length === 0 || b.hp <= b.maxHp * 0.55 ? 2 : 1;

      b.parts.forEach((prism, idx) => {
        if (!prism.alive) return;
        prism.angle = b.age * 1.4 + (idx * Math.PI) / 2;
        prism.x = b.x + Math.cos(prism.angle) * 62;
        prism.y = b.y + Math.sin(prism.angle) * 62;
      });

      b.fireCd -= dt;
      if (b.fireCd <= 0) {
        if (b.phase === 1) {
          b.fireCd = 0.65;
          const arms = 6;
          for (let i = 0; i < arms; i++) {
            const ang = b.age * 1.8 + (i / arms) * Math.PI * 2;
            this.spawnEnemyBullet(b.x, b.y, Math.cos(ang) * bSpeed * 0.85, Math.sin(ang) * bSpeed * 0.85, 6);
          }
        } else {
          // Phase 2: Ricochet Matrix (orbs bounce once off left/right screen walls!)
          b.fireCd = 1.15;
          for (const ang of [Math.PI * 0.25, Math.PI * 0.4, Math.PI * 0.6, Math.PI * 0.75]) {
            this.enemyBullets.push({
              x: b.x,
              y: b.y + 18,
              vx: Math.cos(ang) * bSpeed * 0.92,
              vy: Math.sin(ang) * bSpeed * 0.92,
              radius: 6.5,
              color: '#38BDF8',
              bouncesLeft: 1,
              age: 0,
            });
          }
        }
      }
    } else if (b.id === 'vespera') {
      // Stage 5 Final Boss: Vespera Hive (Bio-Mechanical Dread-Queen)
      b.x = PLAYFIELD_WIDTH * 0.5 + Math.sin(b.age * 0.9) * 96;
      b.y = 122 + Math.cos(b.age * 1.2) * 18;
      if (b.hp <= b.maxHp * 0.3) b.phase = 3;
      else if (b.hp <= b.maxHp * 0.65) b.phase = 2;
      else b.phase = 1;

      // Orbiting neon-lime shield drones
      const aliveDrones = b.parts.filter((p) => p.alive);
      b.parts.forEach((drone, idx) => {
        if (!drone.alive) return;
        const ang = b.age * (b.phase === 3 ? 1.9 : 1.1) + (idx / b.parts.length) * Math.PI * 2;
        drone.x = b.x + Math.cos(ang) * 76;
        drone.y = b.y + Math.sin(ang) * 56;
      });

      b.fireCd -= dt;
      if (b.fireCd <= 0) {
        if (b.phase === 1) {
          b.fireCd = 1.15;
          const petals = 10;
          for (let i = 0; i < petals; i++) {
            const ang = b.age + (i / petals) * Math.PI * 2;
            this.spawnEnemyBullet(b.x, b.y, Math.cos(ang) * bSpeed * 0.8, Math.sin(ang) * bSpeed * 0.8, 6);
          }
        } else if (b.phase === 2) {
          b.fireCd = 1.05;
          // Crossfire spreads + periodic dive drone
          for (let k = -3; k <= 3; k++) {
            const ang = Math.PI / 2 + k * 0.2;
            this.spawnEnemyBullet(b.x, b.y + 22, Math.cos(ang) * bSpeed * 0.92, Math.sin(ang) * bSpeed * 0.92, 6);
          }
          if (this.enemies.length < 4 && Math.random() < 0.45) {
            this.enemies.push({
              id: this.nextEntityId++,
              kind: 'hiveSwarm',
              x: b.x + (Math.random() - 0.5) * 90,
              y: b.y + 24,
              vx: 0,
              vy: 145,
              hp: 26,
              maxHp: 26,
              radius: 12,
              points: 180,
              scrap: 20,
              age: 0,
              fireCd: 1.2,
              hitFlash: 0,
              phase: 0,
              ground: false,
              turretAngle: 0,
              dyingTimer: 0,
              frontShield: false,
            });
          }
        } else {
          // Phase 3 Royal Overdrive: Wide-lane radial blooms!
          b.fireCd = 0.85;
          const ringCount = 12;
          const gapOffset = Math.sin(b.age * 2) * 0.6;
          for (let i = 0; i < ringCount; i++) {
            const ang = gapOffset + (i / ringCount) * Math.PI * 2;
            this.spawnEnemyBullet(b.x, b.y, Math.cos(ang) * bSpeed * 0.88, Math.sin(ang) * bSpeed * 0.88, 6);
          }
          if (aliveDrones.length === 0) {
            this.spawnAimedBullet(b.x - 24, b.y + 20, bSpeed * 1.05, 6);
            this.spawnAimedBullet(b.x + 24, b.y + 20, bSpeed * 1.05, 6);
          }
        }
      }
    }

    // Direct boss body collision with player
    if (b.radius > 0 && circleHit(this.playerX, this.playerY, PLAYER_CORE_HITBOX_RADIUS, b.x, b.y, b.radius * 0.8)) {
      this.hitPlayer();
    }
    for (const p of b.parts) {
      if (p.alive && circleHit(this.playerX, this.playerY, PLAYER_CORE_HITBOX_RADIUS, p.x, p.y, p.radius * 0.85)) {
        this.hitPlayer();
      }
    }
  }

  private syncBossParts(b: Boss, _dt: number): void {
    if (b.id === 'bastion') {
      for (const p of b.parts) {
        p.x = b.x + p.offsetX;
        p.y = b.y + p.offsetY;
      }
    }
  }

  private updatePlayerBullets(dt: number): void {
    this.missileTargetCacheValid = false;

    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const b = this.playerBullets[i];
      b.age += dt;
      b.life -= dt;

      if (b.weapon === 'missiles') {
        // Track assigned on-screen target first; re-acquire nearest on-screen target if destroyed
        const target = this.resolveMissileTarget(b.x, b.y, b.targetId);
        if (target) {
          b.targetId = target.id;
          const desiredAngle = Math.atan2(target.y - b.y, target.x - b.x);
          const speed = Math.min(430, Math.hypot(b.vx, b.vy) + 390 * dt);
          const curAngle = Math.atan2(b.vy, b.vx);
          let diff = desiredAngle - curAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAngle = curAngle + Math.max(-5.8 * dt, Math.min(5.8 * dt, diff));
          b.vx = Math.cos(nextAngle) * speed;
          b.vy = Math.sin(nextAngle) * speed;
        } else {
          b.targetId = null;
          b.vy = Math.max(-430, b.vy - 340 * dt);
        }
        if (this.activeParticleCount < 160 && Math.random() < dt * 20) {
          this.spawnParticles(b.x, b.y + 4, '#84CC16', 1, 22);
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Expire shots right at the top border so they cannot spawn-camp off-screen waves
      if (b.life <= 0 || b.y < 4 || b.y > PLAYFIELD_HEIGHT + 24 || b.x < -24 || b.x > PLAYFIELD_WIDTH + 24) {
        this.releasePlayerBulletAt(i);
        continue;
      }

      let consumed = false;

      // Hit on-screen enemies (brief entry protection until clearly inside the top border)
      for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
        const e = this.enemies[eIdx];
        if (e.dyingTimer > 0 || (b.hitIds !== null && b.hitIds.has(e.id))) continue;
        if (!isEnemyOnScreenTargetable(e.x, e.y, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT, ENEMY_VULNERABLE_TOP_Y)) {
          continue;
        }
        if (circleHit(b.x, b.y, b.radius, e.x, e.y, e.radius)) {
          if (b.hitIds !== null) b.hitIds.add(e.id);
          // Escort directional front barrier reduces frontal vulcan damage
          const dmg = e.frontShield && b.weapon === 'vulcan' && b.y > e.y ? b.damage * 0.45 : b.damage;
          this.damageEnemy(e, dmg);
          this.spawnParticles(b.x, b.y, b.weapon === 'plasma' ? '#38BDF8' : '#FACC15', 2, 75);
          if (b.pierce > 0) {
            b.pierce--;
          } else {
            consumed = true;
            break;
          }
        }
      }

      if (consumed) {
        this.releasePlayerBulletAt(i);
        continue;
      }

      // Hit Boss parts & core once boss has visibly entered the playfield
      if (this.boss && this.boss.defeatedTimer <= 0 && this.boss.y >= ENEMY_VULNERABLE_TOP_Y) {
        const boss = this.boss;
        for (let pIdx = 0; pIdx < boss.parts.length; pIdx++) {
          const part = boss.parts[pIdx];
          if (!part.alive || (b.hitIds !== null && b.hitIds.has(part.id))) continue;
          if (circleHit(b.x, b.y, b.radius, part.x, part.y, part.radius)) {
            if (b.hitIds !== null) b.hitIds.add(part.id);
            part.hp -= b.damage;
            part.hitFlash = 0.06;
            this.audio.sfxHit();
            this.spawnParticles(b.x, b.y, '#FDE047', 2, 85);
            if (part.hp <= 0) {
              part.alive = false;
              this.stagePartsDestroyed++;
              this.hitstop = 0.045;
              this.trauma = Math.min(1, this.trauma + 0.45);
              this.audio.sfxExplosion(true);
              this.spawnParticles(part.x, part.y, '#FB923C', 18, 175);
              this.addScore(1500);
              this.spawnScrapShower(part.x, part.y, 110);
              this.spawnFloatingText(part.x, part.y, 'PART BROKEN!', '#FACC15');
            }
            if (b.pierce > 0) {
              b.pierce--;
            } else {
              consumed = true;
              break;
            }
          }
        }

        if (!consumed && boss.radius > 0 && (b.hitIds === null || !b.hitIds.has(-999))) {
          if (circleHit(b.x, b.y, b.radius, boss.x, boss.y, boss.radius)) {
            if (b.hitIds !== null) b.hitIds.add(-999);
            this.damageBossCore(boss, b.damage);
            this.spawnParticles(b.x, b.y, '#38BDF8', 2, 85);
            if (b.pierce > 0) {
              b.pierce--;
            } else {
              consumed = true;
            }
          }
        }

        if (consumed) {
          this.releasePlayerBulletAt(i);
        }
      }
    }
  }

  private damageBossCore(boss: Boss, amount: number): void {
    boss.hp = Math.max(0, boss.hp - amount);
    boss.hitFlash = 0.05;
    this.audio.sfxHit();
    this.hudDirty = true;
    if (boss.hp <= 0 && boss.defeatedTimer <= 0) {
      this.triggerBossDefeat(boss);
    }
  }

  private triggerBossDefeat(boss: Boss): void {
    boss.defeatedTimer = 1.65;
    this.clearEnemyBullets();
    this.hitstop = 0.07;
    this.trauma = 0.9;
    this.audio.sfxExplosion(true);
    this.spawnFloatingText(boss.x, boss.y, 'TARGET DESTROYED!', '#FDE047');
    this.hudDirty = true;
  }

  private completeStageAfterBoss(boss: Boss): void {
    this.bossesDefeated++;
    this.addScore(5000 * this.stageNumber);
    this.spawnScrapShower(boss.x, boss.y, 180 + this.stageNumber * 40);
    // Auto-collect remaining scrap & pickups on boss defeat!
    for (const p of this.pickups) {
      if (p.kind === 'scrapSmall' || p.kind === 'scrapLarge') {
        this.collectScrapValue(p.value);
      }
    }
    this.pickups = [];
    this.boss = null;

    const bonus = computeStageClearBonus(
      this.stageNumber,
      this.stageScrapEarned,
      this.stageTookHullDamage,
      this.stagePartsDestroyed
    );
    this.lastClearBonus = bonus;
    this.addScore(bonus.totalBonus);
    // Award a small bonus scrap stipend for stage completion
    this.collectScrapValue(120 + this.stageNumber * 45);

    const { nextStage, completedCampaign } = getNextStageInfo(this.stageNumber, this.loop);
    if (completedCampaign) {
      this.finalizeRun('victory');
    } else {
      // Preload next stage's biome art cleanly while player shops in the Scrap Hangar!
      preloadBiomeAssets(getStageConfig(nextStage).biome);
      this.phase = 'shop';
      this.keys.clear();
      this.pointerActive = false;
      this.audio.setOverdrive(false);
      this.audio.sfxVictory();
      this.audio.playTrack('shop');
      this.syncBodyState();
      this.pushHud(true);
    }
  }

  private updateEnemies(dt: number): void {
    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    const bSpeed = 152 * diff.bulletSpeedMult;
    // Attack token pool: keep simultaneous enemy shooters readable!
    let attackTokens = 3 + Math.min(2, Math.floor(this.stageNumber / 2));

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (e.dyingTimer > 0) {
        e.dyingTimer -= dt;
        e.y += 28 * dt;
        if (e.dyingTimer <= 0) {
          swapRemove(this.enemies, i);
        }
        continue;
      }

      e.age += dt;
      e.fireCd -= dt;

      // Distinct movement policies per enemy archetype
      if (e.kind === 'scout') {
        e.x += Math.sin(e.age * 3.6 + e.phase) * 96 * dt;
        e.y += e.vy * dt;
      } else if (e.kind === 'viper') {
        if (e.y < 165) {
          e.y += e.vy * dt;
          e.x += e.vx * dt;
        } else {
          e.x += Math.sin(e.age * 2.5) * 85 * dt;
          e.y += 52 * dt;
        }
      } else if (e.kind === 'gunship' || e.kind === 'escort') {
        if (e.y < 140) e.y += e.vy * dt;
        else e.y += 24 * dt;
        e.x += Math.sin(e.age * 1.4) * 58 * dt;
      } else if (e.kind === 'hiveSwarm') {
        const ang = Math.atan2(this.playerY - e.y, this.playerX - e.x);
        e.x += Math.cos(ang) * 115 * dt;
        e.y += Math.sin(ang) * 115 * dt;
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }

      if (e.kind === 'jungleTurret') {
        e.turretAngle = Math.atan2(this.playerY - e.y, this.playerX - e.x);
      }

      // Enemy firing gated by token pool & safe viewport bounds
      if (e.fireCd <= 0 && e.y > 26 && e.y < PLAYFIELD_HEIGHT - 120 && attackTokens > 0) {
        if (e.kind === 'scout' || e.kind === 'jungleTurret') {
          e.fireCd = 1.85;
          attackTokens--;
          this.spawnAimedBullet(e.x, e.y + 8, bSpeed, 5.5);
        } else if (e.kind === 'viper') {
          e.fireCd = 1.6;
          attackTokens--;
          const aim = Math.atan2(this.playerY - e.y, this.playerX - e.x);
          for (const off of [-0.22, 0, 0.22]) {
            this.spawnEnemyBullet(e.x, e.y + 10, Math.cos(aim + off) * bSpeed, Math.sin(aim + off) * bSpeed, 5.5);
          }
        } else if (e.kind === 'navalShip') {
          e.fireCd = 1.5;
          attackTokens--;
          const aim = Math.atan2(this.playerY - e.y, this.playerX - e.x);
          this.spawnEnemyBullet(e.x, e.y - 12, Math.cos(aim) * bSpeed, Math.sin(aim) * bSpeed, 6);
          this.spawnEnemyBullet(e.x, e.y + 12, Math.cos(aim + 0.18) * bSpeed, Math.sin(aim + 0.18) * bSpeed, 6);
        } else if (e.kind === 'waterPylon') {
          e.fireCd = 1.65;
          attackTokens--;
          for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) / 2 + Math.PI / 4;
            this.spawnEnemyBullet(e.x, e.y, Math.cos(ang) * bSpeed * 0.85, Math.sin(ang) * bSpeed * 0.85, 5.5);
          }
        } else if (e.kind === 'gunship' || e.kind === 'escort') {
          e.fireCd = 1.75;
          attackTokens--;
          const count = 6;
          for (let k = 0; k < count; k++) {
            const ang = e.age + (k / count) * Math.PI * 2;
            this.spawnEnemyBullet(e.x, e.y + 8, Math.cos(ang) * bSpeed * 0.8, Math.sin(ang) * bSpeed * 0.8, 6);
          }
        } else if (e.kind === 'mineLayer') {
          e.fireCd = 1.9;
          attackTokens--;
          for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) / 2;
            this.spawnEnemyBullet(e.x, e.y, Math.cos(ang) * bSpeed * 0.78, Math.sin(ang) * bSpeed * 0.78, 5.5);
          }
        }
      }

      // Collision with player core (ground targets don't crash into high-altitude plane)
      if (!e.ground && circleHit(this.playerX, this.playerY, PLAYER_CORE_HITBOX_RADIUS, e.x, e.y, e.radius * 0.82)) {
        this.hitPlayer();
        this.damageEnemy(e, 40);
      }

      if (e.y > PLAYFIELD_HEIGHT + 64 || e.x < -70 || e.x > PLAYFIELD_WIDTH + 70) {
        swapRemove(this.enemies, i);
      }
    }
  }

  private damageEnemy(e: Enemy, dmg: number): void {
    e.hp -= dmg;
    e.hitFlash = 0.055;
    this.audio.sfxHit();
    if (e.hp <= 0 && e.dyingTimer <= 0) {
      e.dyingTimer = 0.22;
      this.enemiesDestroyed++;
      this.combo++;
      this.comboTimer = 3.2;

      if (this.overdriveTimer <= 0) {
        this.overdrive = Math.min(100, this.overdrive + 4.5);
        if (this.overdrive >= 100) {
          this.overdriveTimer = 8.0;
          this.audio.setOverdrive(true);
          this.audio.sfxPowerup();
          this.spawnFloatingText(this.playerX, this.playerY - 26, 'OVERDRIVE 2X!', '#FDE047');
        }
      }

      const gained = computeKillScore(
        e.points,
        this.combo,
        this.overdriveTimer > 0,
        this.difficulty,
        this.loop
      );
      this.addScore(gained);

      const isBig = e.kind === 'navalShip' || e.kind === 'gunship' || e.kind === 'freighter' || e.kind === 'asteroidLarge';
      this.audio.sfxExplosion(isBig);
      if (isBig) {
        this.hitstop = 0.025;
        this.trauma = Math.min(1, this.trauma + 0.25);
        this.stagePartsDestroyed++;
      }

      const particleColor = e.kind === 'navalShip' ? '#BAE6FD' : e.kind === 'jungleTurret' ? '#4ADE80' : '#FB923C';
      this.spawnParticles(e.x, e.y, particleColor, isBig ? 18 : 10, isBig ? 145 : 105);
      this.spawnParticles(e.x, e.y, '#FDE047', isBig ? 10 : 5, 110);

      // Asteroid splitting into two small rocks!
      if (e.kind === 'asteroidLarge') {
        for (const side of [-1, 1]) {
          this.enemies.push({
            id: this.nextEntityId++,
            kind: 'asteroidSmall',
            x: e.x + side * 12,
            y: e.y,
            vx: side * 52,
            vy: 96,
            hp: 20,
            maxHp: 20,
            radius: 11,
            points: 100,
            scrap: 16,
            age: 0,
            fireCd: 99,
            hitFlash: 0,
            phase: 0,
            ground: false,
            turretAngle: 0,
            dyingTimer: 0,
            frontShield: false,
          });
        }
      }

      // Drop Scrap Gears
      const diffScrap = DIFFICULTY_CONFIGS[this.difficulty].scrapMult;
      const scrapVal = Math.round(e.scrap * diffScrap);
      if (scrapVal >= 50) {
        this.spawnScrapShower(e.x, e.y, scrapVal);
      } else {
        this.spawnPickup(e.x, e.y, scrapVal >= 24 ? 'scrapLarge' : 'scrapSmall', scrapVal);
      }

      // Bonus rare powerup tokens
      if (e.kind === 'freighter') {
        this.spawnPickup(e.x, e.y, 'power', 0);
        this.spawnFloatingText(e.x, e.y - 16, 'JACKPOT!', '#FDE047');
      } else if (Math.random() < 0.075) {
        const roll = Math.random();
        const pk: PickupKind = roll < 0.45 ? 'power' : roll < 0.78 ? 'shield' : 'magnet';
        this.spawnPickup(e.x, e.y, pk, 0);
      }

      this.hudDirty = true;
    }
  }

  private updateEnemyBullets(dt: number): void {
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Ricochet off left/right screen walls for Aegis-9 prism orbs!
      if (b.bouncesLeft > 0) {
        if (b.x < 10 && b.vx < 0) {
          b.x = 10;
          b.vx = -b.vx;
          b.bouncesLeft--;
          this.spawnParticles(b.x, b.y, '#38BDF8', 4, 60);
        } else if (b.x > PLAYFIELD_WIDTH - 10 && b.vx > 0) {
          b.x = PLAYFIELD_WIDTH - 10;
          b.vx = -b.vx;
          b.bouncesLeft--;
          this.spawnParticles(b.x, b.y, '#38BDF8', 4, 60);
        }
      }

      if (b.y < -30 || b.y > PLAYFIELD_HEIGHT + 30 || b.x < -30 || b.x > PLAYFIELD_WIDTH + 30) {
        this.releaseEnemyBulletAt(i);
        continue;
      }

      // Wingman pods can block 1 stray bullet (using cached frame coords, zero allocations!)
      let blocked = false;
      for (let w = 0; w < this.upgrades.wingmen; w++) {
        if (this.wingmanCooldowns[w] > 0) continue;
        const wx = this.wingmanPosX[w];
        const wy = this.wingmanPosY[w];
        if (circleHit(wx, wy, 10, b.x, b.y, b.radius)) {
          this.wingmanCooldowns[w] = 4.5;
          this.spawnParticles(wx, wy, '#22D3EE', 10, 95);
          this.audio.sfxPlayerHurt(true);
          blocked = true;
          break;
        }
      }
      if (blocked) {
        this.releaseEnemyBulletAt(i);
        continue;
      }

      // Player core hitbox collision
      if (circleHit(this.playerX, this.playerY, PLAYER_CORE_HITBOX_RADIUS, b.x, b.y, b.radius * 0.72)) {
        this.releaseEnemyBulletAt(i);
        this.hitPlayer();
      }
    }
  }

  private hitPlayer(): void {
    if (this.playerInvuln > 0 || this.defeatBeatTimer > 0) return;

    this.combo = 0;
    this.comboTimer = 0;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.hitstop = 0.05;

    if (this.upgrades.shield > 0) {
      this.upgrades.shield--;
      this.upgradesVersion++;
      this.playerInvuln = 1.35;
      this.audio.sfxPlayerHurt(true);
      this.spawnParticles(this.playerX, this.playerY, '#38BDF8', 18, 150);
      this.spawnFloatingText(this.playerX, this.playerY - 22, 'SHIELD HIT!', '#38BDF8');
    } else {
      this.upgrades.hull = Math.max(0, this.upgrades.hull - 1);
      this.upgradesVersion++;
      this.stageTookHullDamage = true;
      this.playerInvuln = 1.8;
      this.audio.sfxPlayerHurt(false);
      this.spawnParticles(this.playerX, this.playerY, '#F43F5E', 24, 175);
      this.spawnFloatingText(this.playerX, this.playerY - 22, 'HULL DAMAGED', '#F43F5E');

      if (this.upgrades.hull <= 0) {
        this.defeatBeatTimer = 0.65;
        this.audio.sfxExplosion(true);
        this.spawnParticles(this.playerX, this.playerY, '#FACC15', 36, 220);
      }
    }
    this.pushHud(true);
  }

  private finalizeRun(outcome: 'victory' | 'defeat'): void {
    this.phase = outcome === 'victory' ? 'victory' : 'gameover';
    this.keys.clear();
    this.pointerActive = false;
    this.audio.setOverdrive(false);
    this.audio.stopMusic();
    if (outcome === 'victory') {
      this.audio.sfxVictory();
    } else {
      this.audio.sfxGameOver();
    }

    const favoriteWeapon = (Object.keys(this.weaponUsage) as WeaponId[]).reduce((best, cur) =>
      this.weaponUsage[cur] > this.weaponUsage[best] ? cur : best
    );

    const bossHpRemainingPct =
      outcome === 'defeat' && this.boss && this.boss.maxHp > 0
        ? Math.max(1, Math.round((this.boss.hp / this.boss.maxHp) * 100))
        : null;

    const bestScore = Math.max(this.highScore, this.score);
    this.highScore = bestScore;

    const summary: RunSummary = {
      outcome,
      score: Math.round(this.score),
      bestScore: Math.round(bestScore),
      stageReached: this.stageNumber,
      stageName: getStageConfig(this.stageNumber).name,
      loop: this.loop,
      scrapEarned: this.totalScrapEarned,
      enemiesDestroyed: this.enemiesDestroyed,
      bossesDefeated: this.bossesDefeated,
      favoriteWeapon,
      difficulty: this.difficulty,
      clearTimeSeconds: Math.round(this.runTime),
      bossHpRemainingPct,
    };

    this.syncBodyState();
    this.pushHud(true);
    this.callbacks.onRunEnd(summary);
  }

  private updatePickups(dt: number): void {
    const magnetRadius =
      (MAGNET_RADII[this.upgrades.magnetTier] || 72) * (this.magnetSurgeTimer > 0 ? 2.6 : 1);
    const magnetRadiusSq = magnetRadius * magnetRadius;
    const pickupDrag = Math.max(0, 1 - dt * 2.5);

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      p.vy = Math.min(110, p.vy + 130 * dt);

      const dx = this.playerX - p.x;
      const dy = this.playerY - p.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < magnetRadiusSq && distSq > 1) {
        const dist = Math.sqrt(distSq);
        const pull = 360 * (1 - dist / (magnetRadius * 1.25));
        p.vx += (dx / dist) * pull * dt * 6;
        p.vy += (dy / dist) * pull * dt * 6;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= pickupDrag;

      if (distSq < 484) {
        if (p.kind === 'scrapSmall' || p.kind === 'scrapLarge') {
          this.collectScrapValue(p.value);
          this.audio.sfxScrap();
          this.spawnParticles(p.x, p.y, '#FBBF24', 3, 60);
        } else if (p.kind === 'power') {
          this.powerSurgeTimer = 9.0;
          this.audio.sfxPowerup();
          this.spawnFloatingText(p.x, p.y, 'POWER SURGE!', '#FACC15');
        } else if (p.kind === 'shield') {
          this.upgrades.shield = Math.min(this.upgrades.shieldTier, this.upgrades.shield + 1);
          this.upgradesVersion++;
          this.audio.sfxPowerup();
          this.spawnFloatingText(p.x, p.y, '+1 SHIELD', '#38BDF8');
        } else if (p.kind === 'magnet') {
          this.magnetSurgeTimer = 10.0;
          this.audio.sfxPowerup();
          this.spawnFloatingText(p.x, p.y, 'MEGA MAGNET!', '#E879F9');
        }
        swapRemove(this.pickups, i);
        this.hudDirty = true;
        continue;
      }

      if (p.y > PLAYFIELD_HEIGHT + 30) {
        swapRemove(this.pickups, i);
      }
    }
  }

  private collectScrapValue(amount: number): void {
    this.scrap += amount;
    this.stageScrapEarned += amount;
    this.totalScrapEarned += amount;
    this.addScore(amount * 5);
  }

  private addScore(points: number): void {
    this.score += Math.round(points);
    if (this.score > this.highScore) {
      this.highScore = this.score;
    }
  }

  private spawnEnemyBullet(x: number, y: number, vx: number, vy: number, radius: number): void {
    const pooled = this.enemyBulletPool.pop();
    if (pooled) {
      pooled.x = x;
      pooled.y = y;
      pooled.vx = vx;
      pooled.vy = vy;
      pooled.radius = radius;
      pooled.color = '#E879F9';
      pooled.bouncesLeft = 0;
      pooled.age = 0;
      this.enemyBullets.push(pooled);
      return;
    }
    this.enemyBullets.push({
      x,
      y,
      vx,
      vy,
      radius,
      color: '#E879F9',
      bouncesLeft: 0,
      age: 0,
    });
  }

  private spawnAimedBullet(x: number, y: number, speed: number, radius: number): void {
    const ang = Math.atan2(this.playerY - y, this.playerX - x);
    this.spawnEnemyBullet(x, y, Math.cos(ang) * speed, Math.sin(ang) * speed, radius);
  }

  private spawnScrapShower(x: number, y: number, totalValue: number): void {
    const pieces = Math.min(8, Math.max(3, Math.floor(totalValue / 24)));
    const each = Math.max(10, Math.round(totalValue / pieces));
    for (let i = 0; i < pieces; i++) {
      this.spawnPickup(
        x + (Math.random() - 0.5) * 28,
        y + (Math.random() - 0.5) * 24,
        each >= 25 ? 'scrapLarge' : 'scrapSmall',
        each
      );
    }
  }

  private spawnPickup(x: number, y: number, kind: PickupKind, value: number): void {
    this.pickups.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 62,
      vy: -55 - Math.random() * 45,
      kind,
      value,
      age: 0,
    });
  }

  private populateMissileTargetCache(): Array<{ id: number; x: number; y: number }> {
    const targets = this.missileTargetCache;
    targets.length = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dyingTimer > 0) continue;
      if (!isEnemyOnScreenTargetable(e.x, e.y, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT, MISSILE_LOCK_TOP_Y)) {
        continue;
      }
      targets.push({ id: e.id, x: e.x, y: e.y });
    }
    if (this.boss && this.boss.defeatedTimer <= 0 && this.boss.y >= MISSILE_LOCK_TOP_Y) {
      for (let i = 0; i < this.boss.parts.length; i++) {
        const p = this.boss.parts[i];
        if (!p.alive || p.y < MISSILE_LOCK_TOP_Y) continue;
        targets.push({ id: p.id, x: p.x, y: p.y });
      }
      if (this.boss.radius > 0) {
        targets.push({ id: -999, x: this.boss.x, y: this.boss.y });
      }
    }
    this.missileTargetCacheValid = true;
    return targets;
  }

  private getOnScreenMissileTargets(): Array<{ id: number; x: number; y: number }> {
    const targets = this.populateMissileTargetCache();
    // Sort closest-to-player-first once per salvo so round-robin starts with immediate threats
    targets.sort(
      (a, b) =>
        (a.x - this.playerX) ** 2 +
        (a.y - this.playerY) ** 2 -
        ((b.x - this.playerX) ** 2 + (b.y - this.playerY) ** 2)
    );
    return targets;
  }

  private resolveMissileTarget(
    x: number,
    y: number,
    preferredId: number | null
  ): { id: number; x: number; y: number } | null {
    const candidates = this.missileTargetCacheValid
      ? this.missileTargetCache
      : this.populateMissileTargetCache();
    const len = candidates.length;
    if (len === 0) return null;

    if (preferredId !== null) {
      for (let i = 0; i < len; i++) {
        if (candidates[i].id === preferredId) return candidates[i];
      }
    }

    let best = candidates[0];
    let bestDist = (best.x - x) ** 2 + (best.y - y) ** 2;
    for (let i = 1; i < len; i++) {
      const c = candidates[i];
      const d = (c.x - x) ** 2 + (c.y - y) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed: number): void {
    // Gracefully scale down minor dust/sparks under intense load while keeping big explosions punchy
    let spawnCount = count;
    if (this.activeParticleCount > 210) {
      if (count <= 3) return;
      spawnCount = Math.max(4, count >> 1);
    } else if (this.activeParticleCount > 140 && count > 4) {
      spawnCount = Math.ceil(count * 0.7);
    }

    for (let i = 0; i < spawnCount; i++) {
      let p: Particle;
      if (this.activeParticleCount < PARTICLE_POOL_SIZE) {
        p = this.particles[this.activeParticleCount++];
      } else {
        p = this.particles[this.particleCursor];
        this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      }
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.size = 2 + ((Math.random() * 4) | 0);
      p.color = color;
      p.maxLife = 0.22 + Math.random() * 0.34;
      p.life = p.maxLife;
    }
  }

  private updateParticles(dt: number): void {
    let i = 0;
    while (i < this.activeParticleCount) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        const lastIdx = --this.activeParticleCount;
        if (i !== lastIdx) {
          this.particles[i] = this.particles[lastIdx];
          this.particles[lastIdx] = p;
        }
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      i++;
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    let f: FloatingText;
    if (this.activeFloatTextCount < FLOAT_TEXT_POOL_SIZE) {
      f = this.floatTexts[this.activeFloatTextCount++];
    } else {
      f = this.floatTexts[this.floatTextCursor];
      this.floatTextCursor = (this.floatTextCursor + 1) % FLOAT_TEXT_POOL_SIZE;
    }
    f.active = true;
    f.x = x;
    f.y = y;
    f.text = text;
    f.color = color;
    f.maxLife = 0.95;
    f.life = f.maxLife;
  }

  private updateFloatTexts(dt: number): void {
    let i = 0;
    while (i < this.activeFloatTextCount) {
      const f = this.floatTexts[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) {
        f.active = false;
        const lastIdx = --this.activeFloatTextCount;
        if (i !== lastIdx) {
          this.floatTexts[i] = this.floatTexts[lastIdx];
          this.floatTexts[lastIdx] = f;
        }
        continue;
      }
      i++;
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    const hasShake = this.trauma > 0;
    if (hasShake) {
      // Clear behind screen-shake edge offset so shifted borders never smear
      ctx.fillStyle = '#050814';
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
      ctx.save();
      const shake = this.trauma * this.trauma * 9;
      ctx.translate(((Math.random() - 0.5) * shake * 2) | 0, ((Math.random() - 0.5) * shake * 2) | 0);
    }

    const stageCfg = getStageConfig(this.phase === 'title' ? 1 : this.stageNumber);
    renderBiomeBackground(ctx, stageCfg.biome, this.scrollDist, this.time);

    // 1. Ground/Sea targets (Jungle AA Bunkers, Armored Naval Destroyers, Water-City Pylons)
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.ground) this.drawEnemy(ctx, e);
    }

    // 2. Pickups (Pre-rotated Golden Scrap Gears & Powerup Tokens)
    for (let i = 0; i < this.pickups.length; i++) {
      this.drawPickup(ctx, this.pickups[i]);
    }

    // 3. Airborne enemies with altitude drop-shadows on Jungle & Sea stages
    const drawShadow = stageCfg.biome === 'jungle' || stageCfg.biome === 'sea';
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.ground) this.drawEnemy(ctx, e, drawShadow);
    }

    // 4. Boss
    if (this.boss) {
      this.drawBoss(ctx, this.boss);
    }

    // 5. Player bullets (pre-baked sprites)
    this.drawPlayerBullets(ctx);

    // 6. Hero Starfighter & Wingman Pods
    if (this.defeatBeatTimer <= 0) {
      this.drawPlayer(ctx, drawShadow);
    }

    // 7. Enemy projectiles (pre-baked high-contrast Neon Magenta/Cyan orbs)
    this.drawEnemyBullets(ctx);

    // 8. EMP Nova Shockwave ring
    if (this.empWave.active) {
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(this.empWave.x, this.empWave.y, this.empWave.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.empWave.x, this.empWave.y, Math.max(0, this.empWave.radius - 8), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Batched Particles (grouped into 4 alpha bands -> max 4 globalAlpha state switches/frame!)
    if (this.activeParticleCount > 0) {
      const buckets = this.particleBuckets;
      buckets[0].length = 0;
      buckets[1].length = 0;
      buckets[2].length = 0;
      buckets[3].length = 0;

      for (let i = 0; i < this.activeParticleCount; i++) {
        const p = this.particles[i];
        const ratio = p.life / p.maxLife;
        const band = ratio > 0.72 ? 0 : ratio > 0.45 ? 1 : ratio > 0.22 ? 2 : 3;
        buckets[band].push(i);
      }

      for (let band = 0; band < 4; band++) {
        const list = buckets[band];
        if (list.length === 0) continue;
        ctx.globalAlpha = PARTICLE_ALPHA_BANDS[band];
        let lastColor = '';
        for (let k = 0; k < list.length; k++) {
          const p = this.particles[list[k]];
          if (p.color !== lastColor) {
            ctx.fillStyle = p.color;
            lastColor = p.color;
          }
          const half = p.size >> 1;
          ctx.fillRect((p.x - half) | 0, (p.y - half) | 0, p.size, p.size);
        }
      }
      ctx.globalAlpha = 1;
    }

    // 10. Floating Arcade Popups (skip font lookup completely when idle)
    if (this.activeFloatTextCount > 0) {
      ctx.font = 'bold 10px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < this.activeFloatTextCount; i++) {
        const f = this.floatTexts[i];
        ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
        const fx = f.x | 0;
        const fy = f.y | 0;
        ctx.fillStyle = '#060917';
        ctx.fillText(f.text, fx + 1, fy + 1);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, fx, fy);
      }
      ctx.globalAlpha = 1;
    }

    if (hasShake) {
      ctx.restore();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, drawShadow: boolean): void {
    // Invulnerability blink
    if (this.playerInvuln > 0 && Math.floor(this.time * 18) % 2 === 0 && this.phase === 'playing') {
      return;
    }

    const artHero = getArtAssets().heroByWeapon;
    const frames = artHero
      ? artHero[this.upgrades.activeWeapon]
      : this.atlas.playerByWeapon[this.upgrades.activeWeapon];
    const sprite =
      this.playerBank < -0.35
        ? frames.left
        : this.playerBank > 0.35
          ? frames.right
          : frames.center;

    if (drawShadow) {
      ctx.drawImage(this.atlas.shadowOval, (this.playerX - 10) | 0, (this.playerY) | 0);
    }

    // Overdrive golden aura
    if (this.overdriveTimer > 0) {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, 34 + Math.sin(this.time * 24) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Animated twin plasma afterburner flare beneath rear nozzles
    const flameLen = 6 + (Math.floor(this.time * 30) % 2) * 5;
    const flameY = artHero ? Math.floor(this.playerY + 24) : Math.floor(this.playerY + 23);
    ctx.fillStyle = this.overdriveTimer > 0 ? '#FACC15' : '#0EA5E9';
    ctx.fillRect(Math.floor(this.playerX - 7), flameY, 4, flameLen);
    ctx.fillRect(Math.floor(this.playerX + 3), flameY, 4, flameLen);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(Math.floor(this.playerX - 6), flameY, 2, Math.max(3, flameLen - 3));
    ctx.fillRect(Math.floor(this.playerX + 4), flameY, 2, Math.max(3, flameLen - 3));

    ctx.drawImage(
      sprite,
      (this.playerX - (sprite.width >> 1)) | 0,
      (this.playerY - (sprite.height >> 1)) | 0
    );

    // Pre-baked glowing Aegis Energy Shield Sphere (1 blit instead of 3 vector arcs!)
    if (this.upgrades.shield > 0 && this.phase === 'playing') {
      const sh = this.atlas.playerShield;
      ctx.drawImage(sh, (this.playerX - (sh.width >> 1)) | 0, (this.playerY - (sh.height >> 1)) | 0);
    }

    // Wingman drones (using cached frame coords)
    const wm = this.atlas.wingman;
    const wmHalfW = wm.width >> 1;
    const wmHalfH = wm.height >> 1;
    for (let w = 0; w < this.upgrades.wingmen; w++) {
      const dimmed = this.wingmanCooldowns[w] > 0;
      if (dimmed) ctx.globalAlpha = 0.3;
      ctx.drawImage(wm, (this.wingmanPosX[w] - wmHalfW) | 0, (this.wingmanPosY[w] - wmHalfH) | 0);
      if (dimmed) ctx.globalAlpha = 1;
    }

    // Focus mode reveals exact 6x6 forgiving core hitbox!
    const focusHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    if (focusHeld && this.phase === 'playing') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, PLAYER_CORE_HITBOX_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, drawShadow = false): void {
    const dying = e.dyingTimer > 0;
    if (dying) {
      ctx.globalAlpha = Math.max(0, e.dyingTimer / 0.22);
    }

    if (drawShadow && !dying) {
      const sw = (e.radius * 1.7) | 0;
      const sh = (e.radius * 1.3) | 0;
      ctx.drawImage(
        this.atlas.shadowOval,
        (e.x + 10 - (sw >> 1)) | 0,
        (e.y + 12 - (sh >> 1)) | 0,
        sw,
        sh
      );
    }

    // Naval ship white pixel foam wake behind destroyer
    if (e.kind === 'navalShip') {
      const ex = e.x | 0;
      const ey = e.y | 0;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.fillRect(ex - 10, ey - 36, 4, 18);
      ctx.fillRect(ex + 6, ey - 36, 4, 18);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.fillRect(ex - 16, ey - 52, 32, 16);
    }

    const sprite = this.enemySpriteByKind[e.kind];

    if (e.kind === 'asteroidLarge' || e.kind === 'asteroidSmall') {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.age * (e.kind === 'asteroidLarge' ? 0.8 : 1.7) + e.phase);
      ctx.drawImage(sprite, -(sprite.width >> 1), -(sprite.height >> 1));
      ctx.restore();
    } else {
      ctx.drawImage(sprite, (e.x - (sprite.width >> 1)) | 0, (e.y - (sprite.height >> 1)) | 0);
      if (e.kind === 'jungleTurret') {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.turretAngle - Math.PI / 2);
        const head = this.atlas.jungleTurretHead;
        ctx.drawImage(head, -(head.width >> 1), -(head.height >> 1) + 2);
        ctx.restore();
      }
    }

    // 1-frame white emissive hit flash (pre-baked sprite blit!)
    if (e.hitFlash > 0) {
      const fd = (e.radius * 1.8) | 0;
      ctx.drawImage(
        this.atlas.hitFlashCircle,
        (e.x - (fd >> 1)) | 0,
        (e.y - (fd >> 1)) | 0,
        fd,
        fd
      );
    }

    // Mini HP bar for armored mid-tier enemies
    if (e.maxHp >= 45 && e.hp < e.maxHp && !dying) {
      const bw = 28;
      const bx = (e.x - 14) | 0;
      const by = (e.y - e.radius - 8) | 0;
      ctx.fillStyle = '#090D1C';
      ctx.fillRect(bx, by, bw, 4);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(bx + 1, by + 1, (((bw - 2) * e.hp) / e.maxHp) | 0, 2);
    }

    if (dying) {
      ctx.globalAlpha = 1;
    }
  }

  private drawBoss(ctx: CanvasRenderingContext2D, b: Boss): void {
    ctx.save();

    if (b.id === 'bastion') {
      // Stage 1 Boss: Ironclad Bastion (Detailed Armored Hovering Dreadnought)
      // Altitude shadow over the Emerald Jungle
      ctx.fillStyle = 'rgba(4, 14, 12, 0.36)';
      ctx.beginPath();
      ctx.ellipse(b.x + 14, b.y + 24, 108, 42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Warning dotted lines for Twin Core Lasers
      if (b.telegraphTimer > 0) {
        ctx.strokeStyle = Math.floor(this.time * 24) % 2 === 0 ? '#38BDF8' : '#FDE047';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        for (const ox of b.beamXOffsets) {
          ctx.beginPath();
          ctx.moveTo(b.x + ox, b.y + 34);
          ctx.lineTo(b.x + ox, PLAYFIELD_HEIGHT);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // Active Twin Core Lasers!
      if (b.beamActiveTimer > 0) {
        for (const ox of b.beamXOffsets) {
          ctx.fillStyle = 'rgba(14, 165, 233, 0.42)';
          ctx.fillRect(Math.floor(b.x + ox - 13), Math.floor(b.y + 30), 26, PLAYFIELD_HEIGHT);
          ctx.fillStyle = '#22D3EE';
          ctx.fillRect(Math.floor(b.x + ox - 7), Math.floor(b.y + 30), 14, PLAYFIELD_HEIGHT);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(Math.floor(b.x + ox - 3), Math.floor(b.y + 30), 6, PLAYFIELD_HEIGHT);
        }
      }

      // Destructible Swept Wing Cannon Arrays (drawn slightly behind hull edge so they weld seamlessly)
      b.parts.forEach((wing, idx) => {
        const isLeft = idx === 0;
        const spr = wing.alive
          ? isLeft
            ? this.bossSprites.bastionWingLeft
            : this.bossSprites.bastionWingRight
          : isLeft
            ? this.bossSprites.bastionWingRuinedLeft
            : this.bossSprites.bastionWingRuinedRight;
        const wx = Math.floor(b.x + (isLeft ? -140 : 68));
        const wy = Math.floor(b.y - 34);
        ctx.drawImage(spr, wx, wy);

        if (wing.alive && wing.hitFlash > 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
          ctx.fillRect(wx + 8, wy + 12, spr.width - 16, spr.height - 20);
        }
      });

      // Main Riveted Dreadnought Hull (Core opens wide in Phase 2!)
      const hullSpr =
        b.phase === 2 ? this.bossSprites.bastionHullCoreOpen : this.bossSprites.bastionHull;
      ctx.drawImage(
        hullSpr,
        Math.floor(b.x - hullSpr.width / 2),
        Math.floor(b.y - hullSpr.height / 2)
      );

      // Animated Reactor Core Energy Pulse
      const coreY = b.y - 12;
      const pulse = Math.sin(this.time * 10) * 2.5;
      ctx.fillStyle = b.phase === 2 ? 'rgba(34, 211, 238, 0.42)' : 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.arc(b.x, coreY, (b.phase === 2 ? 15 : 9) + pulse, 0, Math.PI * 2);
      ctx.fill();
      if (b.phase === 2) {
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.arc(b.x, coreY, 6 + pulse * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.id === 'twins') {
      // Stage 2 Boss: Castor & Pollux + Crackling Electric Plasma Tether (zero allocations!)
      const p0 = b.parts[0];
      const p1 = b.parts[1];
      if (p0 && p1 && p0.alive && p1.alive && (b.tetherWarn > 0 || b.tetherActive)) {
        const tx = this.tetherPtsX;
        const ty = this.tetherPtsY;
        ctx.strokeStyle = b.tetherActive ? 'rgba(34, 211, 238, 0.45)' : 'rgba(56, 189, 248, 0.38)';
        ctx.lineWidth = b.tetherActive ? 10 : 3;
        ctx.beginPath();
        tx[0] = p0.x;
        ty[0] = p0.y;
        ctx.moveTo(p0.x, p0.y);
        for (let s = 1; s < 9; s++) {
          const frac = s / 9;
          const j = b.tetherActive ? (Math.random() - 0.5) * 16 : 0;
          const pxPt = p0.x + (p1.x - p0.x) * frac;
          const pyPt = p0.y + (p1.y - p0.y) * frac + j;
          tx[s] = pxPt;
          ty[s] = pyPt;
          ctx.lineTo(pxPt, pyPt);
        }
        tx[9] = p1.x;
        ty[9] = p1.y;
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        if (b.tetherActive) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(tx[0], ty[0]);
          for (let s = 1; s < 10; s++) {
            ctx.lineTo(tx[s], ty[s]);
          }
          ctx.stroke();
        }
      }

      for (let idx = 0; idx < b.parts.length; idx++) {
        const twin = b.parts[idx];
        if (!twin.alive) continue;
        ctx.drawImage(this.atlas.shadowOval, (twin.x - 14) | 0, (twin.y) | 0);
        const spr = idx === 0 ? this.bossSprites.twinCyan : this.bossSprites.twinRed;
        ctx.drawImage(spr, (twin.x - (spr.width >> 1)) | 0, (twin.y - (spr.height >> 1)) | 0);
        if (twin.hitFlash > 0) {
          ctx.drawImage(this.atlas.hitFlashCircle, (twin.x - 20) | 0, (twin.y - 20) | 0, 40, 40);
        }
      }
    } else if (b.id === 'driller') {
      // Stage 3 Boss: Core-Driller Space Leviathan
      if (b.chargeState === 'warn') {
        ctx.fillStyle =
          Math.floor(this.time * 18) % 2 === 0
            ? 'rgba(249, 115, 22, 0.25)'
            : 'rgba(250, 204, 21, 0.14)';
        ctx.fillRect(Math.floor(b.chargeLaneX - 32), 0, 64, PLAYFIELD_HEIGHT);
      }

      // Draw armored serpent segments back-to-front
      const segSpr = this.bossSprites.drillerSeg;
      for (let i = b.parts.length - 1; i >= 0; i--) {
        const seg = b.parts[i];
        if (!seg.alive) continue;
        const targetPt = i === 0 ? { x: b.x, y: b.y } : b.parts[i - 1];
        const ang = Math.atan2(targetPt.y - seg.y, targetPt.x - seg.x) - Math.PI / 2;
        ctx.save();
        ctx.translate(seg.x, seg.y);
        ctx.rotate(ang);
        ctx.drawImage(segSpr, -segSpr.width / 2, -segSpr.height / 2);
        if (seg.hitFlash > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const headSpr =
        b.chargeState === 'warn' || b.chargeState === 'charge'
          ? this.bossSprites.drillerHeadRoar
          : this.bossSprites.drillerHead;
      ctx.drawImage(
        headSpr,
        Math.floor(b.x - headSpr.width / 2),
        Math.floor(b.y - headSpr.height / 2)
      );
    } else if (b.id === 'aegis9') {
      // Stage 4 Boss: Aegis-9 Crystalline Prism Fortress
      ctx.save();
      ctx.translate(b.x, b.y);
      // Outer rotating resonance ring
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 56 + Math.sin(this.time * 5) * 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(b.age * 0.55);
      const coreSpr = this.bossSprites.aegisCore;
      ctx.drawImage(coreSpr, -coreSpr.width / 2, -coreSpr.height / 2);
      ctx.restore();

      const prismSpr = this.bossSprites.aegisPrism;
      for (const prism of b.parts) {
        if (!prism.alive) continue;
        ctx.save();
        ctx.translate(prism.x, prism.y);
        ctx.rotate(b.age * 1.6 + prism.angle);
        ctx.drawImage(prismSpr, -prismSpr.width / 2, -prismSpr.height / 2);
        if (prism.hitFlash > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (b.id === 'vespera') {
      // Stage 5 Final Boss: Vespera Hive Bio-Mechanical Dread-Queen
      // Protective hive energy ring
      ctx.strokeStyle = b.phase === 3 ? 'rgba(244, 63, 94, 0.45)' : 'rgba(232, 121, 249, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, 82, 60, 0, 0, Math.PI * 2);
      ctx.stroke();

      const queenSpr =
        b.phase === 3 ? this.bossSprites.vesperaQueenPhase3 : this.bossSprites.vesperaQueen;
      ctx.drawImage(
        queenSpr,
        Math.floor(b.x - queenSpr.width / 2),
        Math.floor(b.y - queenSpr.height / 2)
      );

      // Orbiting neon-lime shield drones
      const droneSpr = this.bossSprites.vesperaDrone;
      const droneHalfW = droneSpr.width >> 1;
      const droneHalfH = droneSpr.height >> 1;
      for (let i = 0; i < b.parts.length; i++) {
        const drone = b.parts[i];
        if (!drone.alive) continue;
        ctx.drawImage(droneSpr, (drone.x - droneHalfW) | 0, (drone.y - droneHalfH) | 0);
        if (drone.hitFlash > 0) {
          ctx.drawImage(this.atlas.hitFlashCircle, (drone.x - 10) | 0, (drone.y - 10) | 0, 20, 20);
        }
      }
    }

    if (b.hitFlash > 0 && b.radius > 0) {
      const fd = (b.radius * 1.8) | 0;
      ctx.drawImage(this.atlas.hitFlashCircle, (b.x - (fd >> 1)) | 0, (b.y - (fd >> 1)) | 0, fd, fd);
    }

    ctx.restore();
  }

  private drawPlayerBullets(ctx: CanvasRenderingContext2D): void {
    const vulcanSpr = this.atlas.bulletVulcan;
    const plasmaSpr = this.atlas.bulletPlasma;
    const missileSpr = this.atlas.bulletMissile;
    const waveSpr = this.atlas.bulletWave;

    for (let i = 0; i < this.playerBullets.length; i++) {
      const b = this.playerBullets[i];
      if (b.weapon === 'vulcan') {
        ctx.drawImage(vulcanSpr, (b.x - 4) | 0, (b.y - 10) | 0);
      } else if (b.weapon === 'plasma') {
        ctx.drawImage(plasmaSpr, (b.x - 6) | 0, (b.y - 20) | 0);
      } else if (b.weapon === 'wave') {
        const scale = b.radius / 18;
        const w = (waveSpr.width * scale) | 0;
        const h = (waveSpr.height * scale) | 0;
        ctx.drawImage(waveSpr, (b.x - (w >> 1)) | 0, (b.y + 6 - h + (4 * scale)) | 0, w, h);
      } else {
        ctx.drawImage(missileSpr, (b.x - 4) | 0, (b.y - 8) | 0);
      }
    }
  }

  private drawEnemyBullets(ctx: CanvasRenderingContext2D): void {
    const magSpr = this.atlas.enemyBulletMagenta;
    const cyanSpr = this.atlas.enemyBulletCyan;
    for (let i = 0; i < this.enemyBullets.length; i++) {
      const b = this.enemyBullets[i];
      const spr = b.color === '#38BDF8' ? cyanSpr : magSpr;
      if (b.radius === 6) {
        ctx.drawImage(spr, (b.x - 10) | 0, (b.y - 10) | 0);
      } else {
        const size = ((b.radius / 6) * 20) | 0;
        ctx.drawImage(spr, (b.x - (size >> 1)) | 0, (b.y - (size >> 1)) | 0, size, size);
      }
    }
  }

  private drawPickup(ctx: CanvasRenderingContext2D, p: Pickup): void {
    if (p.kind === 'scrapSmall' || p.kind === 'scrapLarge') {
      const frames =
        p.kind === 'scrapLarge' ? this.atlas.scrapLargeFrames : this.atlas.scrapSmallFrames;
      const frameIdx = ((p.age * 11) | 0) & 7;
      const spr = frames[frameIdx];
      ctx.drawImage(spr, (p.x - (spr.width >> 1)) | 0, (p.y - (spr.height >> 1)) | 0);
    } else {
      const spr =
        p.kind === 'power'
          ? this.atlas.pickupPower
          : p.kind === 'shield'
            ? this.atlas.pickupShield
            : this.atlas.pickupMagnet;
      ctx.drawImage(spr, (p.x - (spr.width >> 1)) | 0, (p.y - (spr.height >> 1)) | 0);
    }
  }

  private pushHud(force: boolean): void {
    if (!force && this.time - this.lastHudPushTime < 0.1) return;
    this.hudDirty = false;
    this.lastHudPushTime = this.time;

    const stageCfg = getStageConfig(this.stageNumber);
    const snapshot: HudSnapshot = {
      phase: this.phase,
      difficulty: this.difficulty,
      loop: this.loop,
      stageNumber: this.stageNumber,
      stageName: stageCfg.name,
      biome: stageCfg.biome,
      waveNumber: this.waveNumber,
      totalWaves: stageCfg.wavesCount,
      score: Math.round(this.score),
      highScore: Math.round(this.highScore),
      scrap: Math.round(this.scrap),
      combo: this.combo,
      multiplier: getComboMultiplier(this.combo),
      overdrive: Math.round(this.overdrive),
      overdriveActive: this.overdriveTimer > 0,
      hull: this.upgrades.hull,
      maxHull: this.upgrades.maxHull,
      shield: this.upgrades.shield,
      maxShield: this.upgrades.shieldTier,
      empBombs: this.upgrades.empBombs,
      maxEmpBombs: this.upgrades.maxEmpBombs,
      activeWeapon: this.upgrades.activeWeapon,
      weapons: { ...this.upgrades.weapons },
      wingmen: this.upgrades.wingmen,
      shieldTier: this.upgrades.shieldTier,
      magnetTier: this.upgrades.magnetTier,
      autoFire: this.autoFire,
      muted: this.audio.isMuted(),
      musicMuted: this.audio.isMusicMuted(),
      bossWarning: this.bossWarningTimer > 0,
      bossWarningText: `${stageCfg.bossName} · ${stageCfg.bossTitle}`,
      bossActive: Boolean(this.boss && this.boss.defeatedTimer <= 0),
      bossName: this.boss ? this.boss.name : stageCfg.bossName,
      bossTitle: this.boss ? this.boss.title : stageCfg.bossTitle,
      bossHpRatio: this.boss && this.boss.maxHp > 0 ? Math.max(0, this.boss.hp / this.boss.maxHp) : 0,
      bossPhase: this.boss ? this.boss.phase : 1,
      stageBanner: this.stageBannerTimer > 0 ? `STAGE ${this.stageNumber} · ${stageCfg.name.toUpperCase()}` : '',
      powerSurgeTimer: Math.max(0, Number(this.powerSurgeTimer.toFixed(1))),
      lastClearBonus: this.lastClearBonus,
    };

    this.callbacks.onHudUpdate(snapshot);
  }
}
