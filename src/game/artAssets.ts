// High-detail 16-bit pixel-art asset preloader & offscreen processor.
// Preloads all 29 biome tiles, hero starfighter loadouts, enemy ships, and boss sprites
// up front behind the Loading Screen using a parallel Web Worker pool for chroma-key
// extraction, then terminates the workers once all textures are baked into offscreen canvases.
import { PLAYFIELD_HEIGHT, PLAYFIELD_WIDTH } from './constants';
import type { WeaponId } from './types';

export interface PlayerShipFrames {
  center: HTMLCanvasElement;
  left: HTMLCanvasElement;
  right: HTMLCanvasElement;
}

export interface FeatheredTile {
  feather: HTMLCanvasElement;
  body: HTMLCanvasElement;
  featherFlipped: HTMLCanvasElement;
  bodyFlipped: HTMLCanvasElement;
  width: number;
  height: number;
  featherHeight: number;
}

export interface BastionArtSet {
  hull: HTMLCanvasElement;
  hullHitFlash: HTMLCanvasElement;
  leftWing: HTMLCanvasElement;
  leftWingHitFlash: HTMLCanvasElement;
  leftWingRuined: HTMLCanvasElement;
  rightWing: HTMLCanvasElement;
  rightWingHitFlash: HTMLCanvasElement;
  rightWingRuined: HTMLCanvasElement;
  width: number;
  height: number;
}

export interface TwinArtSet {
  castor: HTMLCanvasElement | null;
  castorHitFlash: HTMLCanvasElement | null;
  pollux: HTMLCanvasElement | null;
  polluxHitFlash: HTMLCanvasElement | null;
}

export interface DrillerArtSet {
  head: HTMLCanvasElement | null;
  headHitFlash: HTMLCanvasElement | null;
  segment: HTMLCanvasElement | null;
  segmentHitFlash: HTMLCanvasElement | null;
}

export interface Aegis9ArtSet {
  core: HTMLCanvasElement | null;
  coreHitFlash: HTMLCanvasElement | null;
  prism: HTMLCanvasElement | null;
  prismHitFlash: HTMLCanvasElement | null;
}

export interface VesperaArtSet {
  queen: HTMLCanvasElement | null;
  queenHitFlash: HTMLCanvasElement | null;
}

export type EnemyArtKey =
  | 'scout'
  | 'viper'
  | 'gunship'
  | 'escort'
  | 'freighter'
  | 'navalShip';

export interface EnemyArtEntry {
  sprite: HTMLCanvasElement | null;
  hitFlash: HTMLCanvasElement | null;
}

export interface LoadedArtAssets {
  jungleTiles: Array<FeatheredTile | null>;
  jungleFiller: FeatheredTile | null;
  seaTiles: Array<FeatheredTile | null>;
  seaFiller: FeatheredTile | null;
  asteroidTile: FeatheredTile | null;
  asteroidFiller: FeatheredTile | null;
  nebulaTile: FeatheredTile | null;
  nebulaFiller: FeatheredTile | null;
  armadaTile: FeatheredTile | null;
  armadaFiller: FeatheredTile | null;
  heroByWeapon: Record<WeaponId, PlayerShipFrames> | null;
  enemies: Record<EnemyArtKey, EnemyArtEntry>;
  bastionBoss: BastionArtSet | null;
  twinsBoss: TwinArtSet;
  drillerBoss: DrillerArtSet;
  aegis9Boss: Aegis9ArtSet;
  vesperaBoss: VesperaArtSet;
  loadedCount: number;
  totalCount: number;
}

export interface ArtLoadProgress {
  loaded: number;
  total: number;
  percent: number;
  label: string;
  failed: number;
  done: boolean;
}

export const TILE_FEATHER_PX = 84;
export const JUNGLE_TILE_HEIGHT = 480;
export const BIOME_TILE_HEIGHT = PLAYFIELD_HEIGHT; // 640

const ASSET_URLS = {
  jungle: [
    '/src/assets/images/jungle_ziggurat_concept_1797592962918.jpg',
    '/src/assets/images/jungle_aqueduct_concept_1797592962811.jpg',
    '/src/assets/images/jungle_observatory_concept_1797592963811.jpg',
    '/src/assets/images/jungle_outpost_concept_1797592964302.jpg',
  ],
  jungleFiller: '/src/assets/images/stage1_jungle_filler_1797594694887.jpg',
  sea: [
    '/src/assets/images/stage2_sea_city_tile_1797594290445.jpg',
    '/src/assets/images/stage2_archipelago_tile_1797594291771.jpg',
  ],
  seaFiller: '/src/assets/images/stage2_sea_filler_1797594695207.jpg',
  asteroid: '/src/assets/images/stage3_asteroid_tile_1797594292443.jpg',
  asteroidFiller: '/src/assets/images/stage3_asteroid_filler_1797594695421.jpg',
  nebula: '/src/assets/images/stage4_nebula_tile_1797594294245.jpg',
  nebulaFiller: '/src/assets/images/stage4_nebula_filler_1797594698261.jpg',
  armada: '/src/assets/images/stage5_armada_tile_1797594296266.jpg',
  armadaFiller: '/src/assets/images/stage5_armada_filler_1797594698815.jpg',
  heroShip: '/src/assets/images/starx7_ship_sprite_1797594296656.jpg',
  bastionBoss: '/src/assets/images/boss1_ironclad_bastion_1797610557151.jpg',
  castorBoss: '/src/assets/images/boss2_castor_interceptor_1797610563561.jpg',
  polluxBoss: '/src/assets/images/boss2_pollux_interceptor_1797610563953.jpg',
  drillerHead: '/src/assets/images/boss3_driller_head_1797680599517.jpg',
  drillerSegment: '/src/assets/images/boss3_driller_segment_1797680601381.jpg',
  aegisCore: '/src/assets/images/boss4_aegis9_core_1797680602597.jpg',
  aegisPrism: '/src/assets/images/boss4_aegis9_prism_1797680604408.jpg',
  vesperaQueen: '/src/assets/images/boss5_vespera_queen_1797680608610.jpg',
  enemyScout: '/src/assets/images/enemy_scout_fighter_1797695566313.jpg',
  enemyViper: '/src/assets/images/enemy_viper_interceptor_1797695568662.jpg',
  enemyGunship: '/src/assets/images/enemy_heavy_gunship_1797695569934.jpg',
  enemyEscort: '/src/assets/images/enemy_escort_cruiser_1797695570012.jpg',
  enemyFreighter: '/src/assets/images/enemy_scrap_freighter_1797695571396.jpg',
  enemyNaval: '/src/assets/images/enemy_naval_destroyer_1797695572604.jpg',
} as const;

export const TOTAL_ART_ASSET_COUNT =
  ASSET_URLS.jungle.length + ASSET_URLS.sea.length + 23; // 29 total assets

type ChromaKeyMode = 'hero' | 'magenta' | 'green';

interface ChromaKeyResult {
  buffer: ArrayBuffer;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

let cache: LoadedArtAssets | null = null;
let preloadPromise: Promise<LoadedArtAssets> | null = null;
let currentProgress: ArtLoadProgress = {
  loaded: 0,
  total: TOTAL_ART_ASSET_COUNT,
  percent: 0,
  label: 'INITIALIZING HANGAR',
  failed: 0,
  done: false,
};
const progressListeners = new Set<(progress: ArtLoadProgress) => void>();

function emitProgress(next: ArtLoadProgress): void {
  currentProgress = next;
  for (const listener of progressListeners) {
    try {
      listener(next);
    } catch {
      // Ignore subscriber errors
    }
  }
}

// =========================================================================
// PARALLEL WEB WORKER POOL FOR FAST CHROMA-KEY PIXEL EXTRACTION AT BOOT
// =========================================================================

const CHROMA_WORKER_SOURCE = `
self.onmessage = function(e) {
  var msg = e.data;
  var id = msg.id;
  var workSize = msg.workSize;
  var mode = msg.mode;
  var data = new Uint8ClampedArray(msg.buffer);
  var totalPixels = workSize * workSize;
  var visited = new Uint8Array(totalPixels);
  var queue = new Int32Array(totalPixels);
  var qHead = 0;
  var qTail = 0;

  function isKey(r, g, b) {
    if (mode === 'hero') {
      if (r - g > 38 && b - g > 38) return true;
      if (r > 145 && b > 145 && g < 115) return true;
      return false;
    }
    if (mode === 'green') {
      if (g - r > 42 && g - b > 42) return true;
      if (g > 155 && r < 115 && b < 115) return true;
      return false;
    }
    var rbDiff = r > b ? r - b : b - r;
    if (rbDiff > 62) return false;
    if (r - g > 42 && b - g > 42) return true;
    if (r > 165 && b > 165 && g < 110) return true;
    return false;
  }

  function tryEnqueue(x, y) {
    var idx = y * workSize + x;
    if (visited[idx]) return;
    var o = idx * 4;
    if (isKey(data[o], data[o + 1], data[o + 2])) {
      visited[idx] = 1;
      queue[qTail++] = idx;
    }
  }

  for (var x = 0; x < workSize; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, workSize - 1);
  }
  for (var y = 1; y < workSize - 1; y++) {
    tryEnqueue(0, y);
    tryEnqueue(workSize - 1, y);
  }

  while (qHead < qTail) {
    var idx = queue[qHead++];
    data[idx * 4 + 3] = 0;
    var px = idx % workSize;
    var py = (idx - px) / workSize;
    if (px > 0) tryEnqueue(px - 1, py);
    if (px < workSize - 1) tryEnqueue(px + 1, py);
    if (py > 0) tryEnqueue(px, py - 1);
    if (py < workSize - 1) tryEnqueue(px, py + 1);
  }

  for (var i = 0; i < totalPixels; i++) {
    var o = i * 4;
    if (data[o + 3] === 0) continue;
    var r = data[o];
    var g = data[o + 1];
    var b = data[o + 2];
    if (mode === 'hero') {
      if (r > 165 && b > 165 && g < 85) data[o + 3] = 0;
    } else if (mode === 'green') {
      if (g > 175 && r < 95 && b < 95 && g - r > 70 && g - b > 70) data[o + 3] = 0;
    } else {
      var rb = r > b ? r - b : b - r;
      if (rb < 52 && r > 180 && b > 180 && g < 85) data[o + 3] = 0;
    }
  }

  var toClear = new Int32Array(totalPixels);
  for (var pass = 0; pass < 2; pass++) {
    var clearCount = 0;
    for (var y2 = 1; y2 < workSize - 1; y2++) {
      var rowOff = y2 * workSize;
      for (var x2 = 1; x2 < workSize - 1; x2++) {
        var idx2 = rowOff + x2;
        var o2 = idx2 * 4;
        if (data[o2 + 3] === 0) continue;
        if (
          data[(idx2 - 1) * 4 + 3] !== 0 &&
          data[(idx2 + 1) * 4 + 3] !== 0 &&
          data[(idx2 - workSize) * 4 + 3] !== 0 &&
          data[(idx2 + workSize) * 4 + 3] !== 0
        ) continue;

        var r2 = data[o2];
        var g2 = data[o2 + 1];
        var b2 = data[o2 + 2];
        if (mode === 'hero') {
          var mEx = (r2 + b2) * 0.5 - g2;
          if (r2 - g2 > 28 && b2 - g2 > 28 && mEx > 34) {
            toClear[clearCount++] = idx2;
          } else if (r2 > g2 + 14 && b2 > g2 + 14) {
            data[o2] = r2 < g2 + 6 ? r2 : g2 + 6;
            data[o2 + 2] = b2 < g2 + 12 ? b2 : g2 + 12;
          }
        } else if (mode === 'green') {
          var gEx = g2 - (r2 + b2) * 0.5;
          if (g2 - r2 > 32 && g2 - b2 > 32 && gEx > 38) {
            toClear[clearCount++] = idx2;
          } else if (g2 > r2 + 18 && g2 > b2 + 18) {
            var maxRB = r2 > b2 ? r2 : b2;
            data[o2 + 1] = g2 < maxRB + 10 ? g2 : maxRB + 10;
          }
        } else {
          var rb2 = r2 > b2 ? r2 - b2 : b2 - r2;
          var mEx2 = (r2 + b2) * 0.5 - g2;
          if (rb2 < 58 && r2 - g2 > 30 && b2 - g2 > 30 && mEx2 > 36) {
            toClear[clearCount++] = idx2;
          } else if (rb2 < 48 && r2 > g2 + 16 && b2 > g2 + 16) {
            data[o2] = r2 < g2 + 8 ? r2 : g2 + 8;
            data[o2 + 2] = b2 < g2 + 14 ? b2 : g2 + 14;
          }
        }
      }
    }
    for (var c = 0; c < clearCount; c++) {
      data[toClear[c] * 4 + 3] = 0;
    }
  }

  var minX = workSize;
  var minY = workSize;
  var maxX = -1;
  var maxY = -1;
  for (var y3 = 0; y3 < workSize; y3++) {
    var rOff = y3 * workSize;
    for (var x3 = 0; x3 < workSize; x3++) {
      if (data[(rOff + x3) * 4 + 3] > 20) {
        if (x3 < minX) minX = x3;
        if (x3 > maxX) maxX = x3;
        if (y3 < minY) minY = y3;
        if (y3 > maxY) maxY = y3;
      }
    }
  }

  self.postMessage(
    { id: id, buffer: data.buffer, minX: minX, minY: minY, maxX: maxX, maxY: maxY },
    [data.buffer]
  );
};
`;

interface PendingWorkerJob {
  resolve: (result: ChromaKeyResult) => void;
  reject: () => void;
}

let workerPool: Worker[] = [];
let workerCursor = 0;
let workerPoolFailed = false;
let nextWorkerJobId = 1;
const pendingWorkerJobs = new Map<number, PendingWorkerJob>();

function getNextWorker(): Worker | null {
  if (workerPoolFailed) return null;
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    workerPoolFailed = true;
    return null;
  }

  if (workerPool.length === 0) {
    try {
      const poolSize = Math.min(4, Math.max(2, (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : 2) || 2));
      const blob = new Blob([CHROMA_WORKER_SOURCE], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      try {
        for (let i = 0; i < poolSize; i++) {
          const worker = new Worker(url);
          worker.onmessage = (ev: MessageEvent<{ id: number } & ChromaKeyResult>) => {
            const { id, buffer, minX, minY, maxX, maxY } = ev.data;
            const job = pendingWorkerJobs.get(id);
            if (job) {
              pendingWorkerJobs.delete(id);
              job.resolve({ buffer, minX, minY, maxX, maxY });
            }
          };
          worker.onerror = () => {
            workerPoolFailed = true;
            terminateWorkerPool();
            for (const [, job] of pendingWorkerJobs) {
              job.reject();
            }
            pendingWorkerJobs.clear();
          };
          workerPool.push(worker);
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      workerPoolFailed = true;
      terminateWorkerPool();
      return null;
    }
  }

  if (workerPool.length === 0) return null;
  const worker = workerPool[workerCursor % workerPool.length];
  workerCursor++;
  return worker;
}

function terminateWorkerPool(): void {
  for (const w of workerPool) {
    try {
      w.terminate();
    } catch {
      // Ignore termination errors
    }
  }
  workerPool = [];
  workerCursor = 0;
}

function processChromaKeySync(
  buffer: ArrayBuffer,
  workSize: number,
  mode: ChromaKeyMode
): ChromaKeyResult {
  const data = new Uint8ClampedArray(buffer);
  const totalPixels = workSize * workSize;
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let qHead = 0;
  let qTail = 0;

  const isKeyPixel = (r: number, g: number, b: number): boolean => {
    if (mode === 'hero') {
      if (r - g > 38 && b - g > 38) return true;
      if (r > 145 && b > 145 && g < 115) return true;
      return false;
    }
    if (mode === 'green') {
      if (g - r > 42 && g - b > 42) return true;
      if (g > 155 && r < 115 && b < 115) return true;
      return false;
    }
    if (Math.abs(r - b) > 62) return false;
    if (r - g > 42 && b - g > 42) return true;
    if (r > 165 && b > 165 && g < 110) return true;
    return false;
  };

  const tryEnqueue = (x: number, y: number) => {
    const idx = y * workSize + x;
    if (visited[idx]) return;
    const o = idx * 4;
    if (isKeyPixel(data[o], data[o + 1], data[o + 2])) {
      visited[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < workSize; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, workSize - 1);
  }
  for (let y = 1; y < workSize - 1; y++) {
    tryEnqueue(0, y);
    tryEnqueue(workSize - 1, y);
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    data[idx * 4 + 3] = 0;
    const x = idx % workSize;
    const y = (idx - x) / workSize;
    if (x > 0) tryEnqueue(x - 1, y);
    if (x < workSize - 1) tryEnqueue(x + 1, y);
    if (y > 0) tryEnqueue(x, y - 1);
    if (y < workSize - 1) tryEnqueue(x, y + 1);
  }

  for (let idx = 0; idx < totalPixels; idx++) {
    const o = idx * 4;
    if (data[o + 3] === 0) continue;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    if (mode === 'hero') {
      if (r > 165 && b > 165 && g < 85) data[o + 3] = 0;
    } else if (mode === 'green') {
      if (g > 175 && r < 95 && b < 95 && g - r > 70 && g - b > 70) data[o + 3] = 0;
    } else if (Math.abs(r - b) < 52 && r > 180 && b > 180 && g < 85) {
      data[o + 3] = 0;
    }
  }

  const toClear = new Int32Array(totalPixels);
  for (let pass = 0; pass < 2; pass++) {
    let clearCount = 0;
    for (let y = 1; y < workSize - 1; y++) {
      for (let x = 1; x < workSize - 1; x++) {
        const idx = y * workSize + x;
        const o = idx * 4;
        if (data[o + 3] === 0) continue;
        const touchesTransparent =
          data[(idx - 1) * 4 + 3] === 0 ||
          data[(idx + 1) * 4 + 3] === 0 ||
          data[(idx - workSize) * 4 + 3] === 0 ||
          data[(idx + workSize) * 4 + 3] === 0;
        if (!touchesTransparent) continue;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        if (mode === 'hero') {
          const magentaExcess = (r + b) * 0.5 - g;
          if (r - g > 28 && b - g > 28 && magentaExcess > 34) {
            toClear[clearCount++] = idx;
          } else if (r > g + 14 && b > g + 14) {
            data[o] = Math.min(r, g + 6);
            data[o + 2] = Math.min(b, g + 12);
          }
        } else if (mode === 'green') {
          const greenExcess = g - (r + b) * 0.5;
          if (g - r > 32 && g - b > 32 && greenExcess > 38) {
            toClear[clearCount++] = idx;
          } else if (g > r + 18 && g > b + 18) {
            data[o + 1] = Math.min(g, Math.max(r, b) + 10);
          }
        } else {
          const rbDiff = Math.abs(r - b);
          const magentaExcess = (r + b) * 0.5 - g;
          if (rbDiff < 58 && r - g > 30 && b - g > 30 && magentaExcess > 36) {
            toClear[clearCount++] = idx;
          } else if (rbDiff < 48 && r > g + 16 && b > g + 16) {
            data[o] = Math.min(r, g + 8);
            data[o + 2] = Math.min(b, g + 14);
          }
        }
      }
    }
    for (let i = 0; i < clearCount; i++) {
      data[toClear[i] * 4 + 3] = 0;
    }
  }

  let minX = workSize;
  let minY = workSize;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < workSize; y++) {
    for (let x = 0; x < workSize; x++) {
      if (data[(y * workSize + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  return { buffer: data.buffer, minX, minY, maxX, maxY };
}

function yieldTick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function runChromaKey(
  img: HTMLImageElement,
  workSize: number,
  mode: ChromaKeyMode
): Promise<{
  workCanvas: HTMLCanvasElement;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
} | null> {
  const [workCanvas, wctx] = createOffscreen(workSize, workSize);
  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(img, 0, 0, workSize, workSize);

  const imgData = wctx.getImageData(0, 0, workSize, workSize);
  const worker = getNextWorker();

  let res: ChromaKeyResult | null = null;
  if (worker) {
    try {
      res = await new Promise<ChromaKeyResult>((resolve, reject) => {
        const id = nextWorkerJobId++;
        pendingWorkerJobs.set(id, { resolve, reject });
        try {
          worker.postMessage({ id, buffer: imgData.data.buffer, workSize, mode }, [imgData.data.buffer]);
        } catch {
          pendingWorkerJobs.delete(id);
          workerPoolFailed = true;
          reject();
        }
      });
    } catch {
      // Fall back to synchronous processing on a fresh buffer copy
      const fallbackData = wctx.getImageData(0, 0, workSize, workSize);
      res = processChromaKeySync(fallbackData.data.buffer, workSize, mode);
    }
  } else {
    res = processChromaKeySync(imgData.data.buffer, workSize, mode);
  }

  if (!res || res.maxX <= res.minX || res.maxY <= res.minY) return null;
  const outData = new ImageData(new Uint8ClampedArray(res.buffer), workSize, workSize);
  wctx.putImageData(outData, 0, 0);
  return {
    workCanvas,
    bounds: {
      minX: res.minX,
      minY: res.minY,
      maxX: res.maxX,
      maxY: res.maxY,
    },
  };
}

function createOffscreen(
  w: number,
  h: number,
  opaque = false
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = (opaque ? c.getContext('2d', { alpha: false }) : c.getContext('2d')) ?? c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function flipCanvasHoriz(src: HTMLCanvasElement, opaque: boolean): HTMLCanvasElement {
  const [c, ctx] = createOffscreen(src.width, src.height, opaque);
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

/**
 * Renders a loaded biome artwork into a split fast-compositing tile:
 * - `feather` (480 x 84, alpha): smoothstep vertical fade band composited over prior tile
 * - `body` (480 x (H - 84), opaque `{ alpha: false }`): zero-alpha-blend raw blit for 85%+ of screen
 * Pre-computes horizontal flipped copies at load time so scrolling never hitches mid-stage.
 */
function buildFeatheredTile(
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  cropInsetFrac: number,
  featherPx: number,
  glazeRgba: string
): FeatheredTile {
  const [fullCanvas, fullCtx] = createOffscreen(targetW, targetH, true);

  const insetX = Math.floor(img.naturalWidth * cropInsetFrac);
  const insetY = Math.floor(img.naturalHeight * cropInsetFrac);
  const srcW = Math.max(1, img.naturalWidth - insetX * 2);
  const srcH = Math.max(1, img.naturalHeight - insetY * 2);

  fullCtx.imageSmoothingEnabled = true;
  fullCtx.imageSmoothingQuality = 'high';
  fullCtx.drawImage(img, insetX, insetY, srcW, srcH, 0, 0, targetW, targetH);

  if (glazeRgba) {
    fullCtx.fillStyle = glazeRgba;
    fullCtx.fillRect(0, 0, targetW, targetH);
  }

  const bodyH = Math.max(1, targetH - featherPx);
  const [body, bodyCtx] = createOffscreen(targetW, bodyH, true);
  bodyCtx.drawImage(fullCanvas, 0, featherPx, targetW, bodyH, 0, 0, targetW, bodyH);

  const [feather, featherCtx] = createOffscreen(targetW, featherPx, false);
  featherCtx.drawImage(fullCanvas, 0, 0, targetW, featherPx, 0, 0, targetW, featherPx);
  if (featherPx > 0) {
    featherCtx.globalCompositeOperation = 'destination-in';
    const grad = featherCtx.createLinearGradient(0, 0, 0, featherPx);
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const smooth = t * t * (3 - 2 * t);
      grad.addColorStop(t, `rgba(255, 255, 255, ${smooth.toFixed(4)})`);
    }
    featherCtx.fillStyle = grad;
    featherCtx.fillRect(0, 0, targetW, featherPx);
    featherCtx.globalCompositeOperation = 'source-over';
  }

  return {
    feather,
    body,
    featherFlipped: flipCanvasHoriz(feather, false),
    bodyFlipped: flipCanvasHoriz(body, true),
    width: targetW,
    height: targetH,
    featherHeight: featherPx,
  };
}

function drawWeaponHardpoints(ctx: CanvasRenderingContext2D, weapon: WeaponId): void {
  const px2 = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  if (weapon === 'plasma') {
    for (const lx of [15, 37]) {
      px2(lx, 5, 4, 20, '#070B19');
      px2(lx + 1, 6, 2, 18, '#94A3B8');
      px2(lx + 1, 6, 1, 16, '#F1F5F9');
      px2(lx, 3, 4, 5, '#22D3EE');
      px2(lx + 1, 3, 2, 3, '#FFFFFF');
    }
  } else if (weapon === 'wave') {
    for (const wx of [16, 36]) {
      px2(wx, 10, 4, 12, '#090717');
      px2(wx + 1, 11, 2, 10, '#C026D3');
      px2(wx + 1, 10, 2, 4, '#F5D0FE');
    }
  } else if (weapon === 'missiles') {
    for (const mx of [10, 40]) {
      px2(mx, 25, 6, 12, '#0A160B');
      px2(mx + 1, 26, 4, 10, '#475569');
      px2(mx + 1, 26, 4, 4, '#84CC16');
      px2(mx + 2, 25, 2, 2, '#ECFCCB');
    }
  } else {
    for (const vx of [19, 34]) {
      px2(vx, 12, 3, 9, '#090D1C');
      px2(vx + 1, 13, 2, 7, '#D97706');
      px2(vx + 1, 12, 1, 3, '#FEF08A');
    }
  }
}

function makeBankedFrame(src: HTMLCanvasElement, dir: -1 | 1): HTMLCanvasElement {
  const [c, ctx] = createOffscreen(src.width, src.height);
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.translate(src.width / 2, src.height / 2);
  ctx.rotate(dir * 0.08);
  ctx.scale(0.86, 1.0);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  ctx.restore();
  return c;
}

function hardenDownsampledSprite(
  workCanvas: HTMLCanvasElement,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  spriteW: number,
  spriteH: number,
  padPx: number
): HTMLCanvasElement {
  const cropW = bounds.maxX - bounds.minX + 1;
  const cropH = bounds.maxY - bounds.minY + 1;
  const maxDrawW = Math.max(1, spriteW - padPx * 2);
  const maxDrawH = Math.max(1, spriteH - padPx * 2);
  const scale = Math.min(maxDrawW / cropW, maxDrawH / cropH);
  const drawW = Math.round(cropW * scale);
  const drawH = Math.round(cropH * scale);
  const drawX = Math.round((spriteW - drawW) / 2);
  const drawY = Math.round((spriteH - drawH) / 2);

  const [out, octx] = createOffscreen(spriteW, spriteH);
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(workCanvas, bounds.minX, bounds.minY, cropW, cropH, drawX, drawY, drawW, drawH);

  const oData = octx.getImageData(0, 0, spriteW, spriteH);
  const d = oData.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 95) {
      d[i + 3] = 0;
    } else if (a < 235) {
      d[i + 3] = 255;
    }
  }
  octx.putImageData(oData, 0, 0);
  return out;
}

function buildWhiteSilhouette(src: HTMLCanvasElement): HTMLCanvasElement {
  const [c, ctx] = createOffscreen(src.width, src.height);
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, src.width, src.height);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

async function extractHeroShipFrames(
  img: HTMLImageElement
): Promise<Record<WeaponId, PlayerShipFrames> | null> {
  const extracted = await runChromaKey(img, 256, 'hero');
  if (!extracted) return null;

  const spriteW = 56;
  const spriteH = 60;
  const baseCenter = hardenDownsampledSprite(
    extracted.workCanvas,
    extracted.bounds,
    spriteW,
    spriteH,
    2
  );

  const buildWeaponVariant = (weapon: WeaponId): PlayerShipFrames => {
    const [center, ctx] = createOffscreen(spriteW, spriteH);
    drawWeaponHardpoints(ctx, weapon);
    ctx.drawImage(baseCenter, 0, 0);
    if (weapon === 'plasma') {
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(15, 3, 4, 5);
      ctx.fillRect(37, 3, 4, 5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(16, 3, 2, 3);
      ctx.fillRect(38, 3, 2, 3);
    } else if (weapon === 'wave') {
      ctx.fillStyle = '#E879F9';
      ctx.fillRect(16, 10, 4, 4);
      ctx.fillRect(36, 10, 4, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(17, 10, 2, 2);
      ctx.fillRect(37, 10, 2, 2);
    } else if (weapon === 'missiles') {
      ctx.fillStyle = '#84CC16';
      ctx.fillRect(11, 26, 4, 4);
      ctx.fillRect(41, 26, 4, 4);
      ctx.fillStyle = '#ECFCCB';
      ctx.fillRect(12, 26, 2, 2);
      ctx.fillRect(42, 26, 2, 2);
    }
    return {
      center,
      left: makeBankedFrame(center, -1),
      right: makeBankedFrame(center, 1),
    };
  };

  return {
    vulcan: buildWeaponVariant('vulcan'),
    plasma: buildWeaponVariant('plasma'),
    wave: buildWeaponVariant('wave'),
    missiles: buildWeaponVariant('missiles'),
  };
}

async function extractChromaKeySprite(
  img: HTMLImageElement,
  workSize: number,
  spriteW: number,
  spriteH: number,
  padPx: number,
  keyMode: 'magenta' | 'green'
): Promise<HTMLCanvasElement | null> {
  const extracted = await runChromaKey(img, workSize, keyMode);
  if (!extracted) return null;
  return hardenDownsampledSprite(extracted.workCanvas, extracted.bounds, spriteW, spriteH, padPx);
}

async function extractBastionBossArt(img: HTMLImageElement): Promise<BastionArtSet | null> {
  const width = 244;
  const height = 214;
  const full = await extractChromaKeySprite(img, 512, width, height, 3, 'magenta');
  if (!full) return null;

  const leftCutX = Math.round(width * 0.305);
  const rightCutX = Math.round(width * 0.695);
  const wingCutY = Math.round(height * 0.565);

  const [hull, hctx] = createOffscreen(width, height);
  const [leftWing, lctx] = createOffscreen(width, height);
  const [rightWing, rctx] = createOffscreen(width, height);

  hctx.drawImage(full, 0, 0);
  hctx.clearRect(0, 0, leftCutX, wingCutY);
  hctx.clearRect(rightCutX, 0, width - rightCutX, wingCutY);

  lctx.drawImage(full, 0, 0, leftCutX, wingCutY, 0, 0, leftCutX, wingCutY);
  rctx.drawImage(
    full,
    rightCutX,
    0,
    width - rightCutX,
    wingCutY,
    rightCutX,
    0,
    width - rightCutX,
    wingCutY
  );

  const buildRuinedStub = (side: 'left' | 'right'): HTMLCanvasElement => {
    const [stub, sctx] = createOffscreen(width, height);
    const stubW = 16;
    const sx = side === 'left' ? leftCutX - stubW : rightCutX;
    sctx.drawImage(side === 'left' ? leftWing : rightWing, sx, 0, stubW, wingCutY, sx, 0, stubW, wingCutY);

    const sData = sctx.getImageData(0, 0, width, height);
    const d = sData.data;
    for (let y = 0; y < wingCutY; y++) {
      const jag = ((y * 7) % 11) + ((y * 3) % 5);
      for (let x = sx; x < sx + stubW; x++) {
        const idx = (y * width + x) * 4;
        if (d[idx + 3] === 0) continue;
        const distFromHull = side === 'left' ? leftCutX - x : x - rightCutX;
        const tearLimit = 6 + (jag % 9);
        if (distFromHull > tearLimit) {
          d[idx + 3] = 0;
        } else if (distFromHull >= tearLimit - 2) {
          d[idx] = 234;
          d[idx + 1] = 88;
          d[idx + 2] = 12;
        } else {
          d[idx] = Math.round(d[idx] * 0.38);
          d[idx + 1] = Math.round(d[idx + 1] * 0.36);
          d[idx + 2] = Math.round(d[idx + 2] * 0.42);
        }
      }
    }
    sctx.putImageData(sData, 0, 0);
    return stub;
  };

  return {
    hull,
    hullHitFlash: buildWhiteSilhouette(hull),
    leftWing,
    leftWingHitFlash: buildWhiteSilhouette(leftWing),
    leftWingRuined: buildRuinedStub('left'),
    rightWing,
    rightWingHitFlash: buildWhiteSilhouette(rightWing),
    rightWingRuined: buildRuinedStub('right'),
    width,
    height,
  };
}

function loadImageElement(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      resolve(ok && img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null);
    };
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(
          () => finish(true),
          () => finish(true)
        );
      } else {
        finish(true);
      }
    };
    img.onerror = () => finish(false);
    img.src = url;
  });
}

function createEmptyCache(): LoadedArtAssets {
  return {
    jungleTiles: ASSET_URLS.jungle.map(() => null),
    jungleFiller: null,
    seaTiles: ASSET_URLS.sea.map(() => null),
    seaFiller: null,
    asteroidTile: null,
    asteroidFiller: null,
    nebulaTile: null,
    nebulaFiller: null,
    armadaTile: null,
    armadaFiller: null,
    heroByWeapon: null,
    enemies: {
      scout: { sprite: null, hitFlash: null },
      viper: { sprite: null, hitFlash: null },
      gunship: { sprite: null, hitFlash: null },
      escort: { sprite: null, hitFlash: null },
      freighter: { sprite: null, hitFlash: null },
      navalShip: { sprite: null, hitFlash: null },
    },
    bastionBoss: null,
    twinsBoss: {
      castor: null,
      castorHitFlash: null,
      pollux: null,
      polluxHitFlash: null,
    },
    drillerBoss: {
      head: null,
      headHitFlash: null,
      segment: null,
      segmentHitFlash: null,
    },
    aegis9Boss: {
      core: null,
      coreHitFlash: null,
      prism: null,
      prismHitFlash: null,
    },
    vesperaBoss: {
      queen: null,
      queenHitFlash: null,
    },
    loadedCount: 0,
    totalCount: TOTAL_ART_ASSET_COUNT,
  };
}

export function getArtAssets(): LoadedArtAssets {
  if (!cache) {
    cache = createEmptyCache();
  }
  return cache;
}

export function isArtAssetsReady(): boolean {
  return currentProgress.done;
}

export function getArtLoadProgress(): ArtLoadProgress {
  return currentProgress;
}

export function subscribeArtLoadProgress(
  listener: (progress: ArtLoadProgress) => void
): () => void {
  progressListeners.add(listener);
  listener(currentProgress);
  return () => {
    progressListeners.delete(listener);
  };
}

/**
 * Preloads and preprocesses ALL 29 high-detail art assets (hero starfighter,
 * all 5 biome tilesets, all 6 enemy ship sprites, and all 5 bosses) in parallel
 * before the title screen or gameplay starts so zero low-res fallbacks ever appear.
 */
export function preloadAllArtAssets(
  onProgress?: (progress: ArtLoadProgress) => void
): Promise<LoadedArtAssets> {
  if (onProgress) {
    progressListeners.add(onProgress);
    onProgress(currentProgress);
  }

  if (preloadPromise) {
    return preloadPromise;
  }

  const state = getArtAssets();

  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    emitProgress({
      loaded: TOTAL_ART_ASSET_COUNT,
      total: TOTAL_ART_ASSET_COUNT,
      percent: 100,
      label: 'READY',
      failed: 0,
      done: true,
    });
    preloadPromise = Promise.resolve(state);
    return preloadPromise;
  }

  let settledCount = 0;
  let failedCount = 0;

  const markAssetDone = (label: string, ok: boolean) => {
    settledCount++;
    if (ok) {
      state.loadedCount++;
    } else {
      failedCount++;
    }
    const percent = Math.min(100, Math.round((settledCount / TOTAL_ART_ASSET_COUNT) * 100));
    emitProgress({
      loaded: settledCount,
      total: TOTAL_ART_ASSET_COUNT,
      percent,
      label,
      failed: failedCount,
      done: settledCount >= TOTAL_ART_ASSET_COUNT,
    });
  };

  const runAssetTask = async (
    url: string,
    label: string,
    process: (img: HTMLImageElement) => Promise<boolean> | boolean
  ): Promise<void> => {
    try {
      const img = await loadImageElement(url);
      if (!img) {
        markAssetDone(label, false);
        return;
      }
      const ok = await process(img);
      markAssetDone(label, ok);
    } catch {
      markAssetDone(label, false);
    }
  };

  const tasks: Array<Promise<void>> = [
    // 1. Hero Starfighter (all 4 weapon loadouts + bank frames)
    runAssetTask(ASSET_URLS.heroShip, 'STAR-X 7 FIGHTER', async (img) => {
      const frames = await extractHeroShipFrames(img);
      if (!frames) return false;
      state.heroByWeapon = frames;
      return true;
    }),

    // 2. Stage 1 — Emerald Jungle
    runAssetTask(ASSET_URLS.jungleFiller, 'EMERALD JUNGLE', async (img) => {
      await yieldTick();
      state.jungleFiller = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        JUNGLE_TILE_HEIGHT,
        0.015,
        TILE_FEATHER_PX,
        'rgba(4, 16, 12, 0.14)'
      );
      return true;
    }),
    ...ASSET_URLS.jungle.map((url, index) =>
      runAssetTask(url, 'EMERALD JUNGLE', async (img) => {
        await yieldTick();
        state.jungleTiles[index] = buildFeatheredTile(
          img,
          PLAYFIELD_WIDTH,
          JUNGLE_TILE_HEIGHT,
          0.015,
          TILE_FEATHER_PX,
          'rgba(4, 16, 12, 0.14)'
        );
        return true;
      })
    ),

    // 3. Stage 2 — Azure Archipelago
    runAssetTask(ASSET_URLS.seaFiller, 'AZURE ARCHIPELAGO', async (img) => {
      await yieldTick();
      state.seaFiller = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.018,
        TILE_FEATHER_PX,
        'rgba(4, 14, 34, 0.12)'
      );
      return true;
    }),
    ...ASSET_URLS.sea.map((url, index) =>
      runAssetTask(url, 'AZURE ARCHIPELAGO', async (img) => {
        await yieldTick();
        state.seaTiles[index] = buildFeatheredTile(
          img,
          PLAYFIELD_WIDTH,
          BIOME_TILE_HEIGHT,
          0.025,
          TILE_FEATHER_PX,
          'rgba(4, 14, 34, 0.12)'
        );
        return true;
      })
    ),

    // 4. Stage 3 — Orbital Asteroid Belt
    runAssetTask(ASSET_URLS.asteroidFiller, 'ASTEROID BELT', async (img) => {
      await yieldTick();
      state.asteroidFiller = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.018,
        TILE_FEATHER_PX,
        'rgba(6, 4, 16, 0.10)'
      );
      return true;
    }),
    runAssetTask(ASSET_URLS.asteroid, 'ASTEROID BELT', async (img) => {
      await yieldTick();
      state.asteroidTile = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.018,
        TILE_FEATHER_PX,
        'rgba(6, 4, 16, 0.10)'
      );
      return true;
    }),

    // 5. Stage 4 — Prism Nebula
    runAssetTask(ASSET_URLS.nebulaFiller, 'PRISM NEBULA', async (img) => {
      await yieldTick();
      state.nebulaFiller = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.018,
        TILE_FEATHER_PX,
        'rgba(6, 6, 20, 0.12)'
      );
      return true;
    }),
    runAssetTask(ASSET_URLS.nebula, 'PRISM NEBULA', async (img) => {
      await yieldTick();
      state.nebulaTile = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.018,
        TILE_FEATHER_PX,
        'rgba(6, 6, 20, 0.12)'
      );
      return true;
    }),

    // 6. Stage 5 — Armada Heart
    runAssetTask(ASSET_URLS.armadaFiller, 'ARMADA HEART', async (img) => {
      await yieldTick();
      state.armadaFiller = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.018,
        TILE_FEATHER_PX,
        'rgba(8, 4, 18, 0.10)'
      );
      return true;
    }),
    runAssetTask(ASSET_URLS.armada, 'ARMADA HEART', async (img) => {
      await yieldTick();
      state.armadaTile = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.018,
        TILE_FEATHER_PX,
        'rgba(8, 4, 18, 0.10)'
      );
      return true;
    }),

    // 7. All 6 High-Detail Enemy Ship Sprites
    runAssetTask(ASSET_URLS.enemyScout, 'ENEMY SQUADRONS', async (img) => {
      const sprite = await extractChromaKeySprite(img, 256, 42, 38, 2, 'green');
      if (!sprite) return false;
      state.enemies.scout.sprite = sprite;
      state.enemies.scout.hitFlash = buildWhiteSilhouette(sprite);
      return true;
    }),
    runAssetTask(ASSET_URLS.enemyViper, 'ENEMY SQUADRONS', async (img) => {
      const sprite = await extractChromaKeySprite(img, 256, 44, 40, 2, 'green');
      if (!sprite) return false;
      state.enemies.viper.sprite = sprite;
      state.enemies.viper.hitFlash = buildWhiteSilhouette(sprite);
      return true;
    }),
    runAssetTask(ASSET_URLS.enemyGunship, 'ENEMY SQUADRONS', async (img) => {
      const sprite = await extractChromaKeySprite(img, 320, 56, 52, 2, 'green');
      if (!sprite) return false;
      state.enemies.gunship.sprite = sprite;
      state.enemies.gunship.hitFlash = buildWhiteSilhouette(sprite);
      return true;
    }),
    runAssetTask(ASSET_URLS.enemyEscort, 'ENEMY SQUADRONS', async (img) => {
      const sprite = await extractChromaKeySprite(img, 320, 48, 56, 2, 'magenta');
      if (!sprite) return false;
      state.enemies.escort.sprite = sprite;
      state.enemies.escort.hitFlash = buildWhiteSilhouette(sprite);
      return true;
    }),
    runAssetTask(ASSET_URLS.enemyFreighter, 'ENEMY SQUADRONS', async (img) => {
      const sprite = await extractChromaKeySprite(img, 320, 48, 60, 2, 'magenta');
      if (!sprite) return false;
      state.enemies.freighter.sprite = sprite;
      state.enemies.freighter.hitFlash = buildWhiteSilhouette(sprite);
      return true;
    }),
    runAssetTask(ASSET_URLS.enemyNaval, 'ENEMY SQUADRONS', async (img) => {
      const sprite = await extractChromaKeySprite(img, 320, 52, 76, 2, 'magenta');
      if (!sprite) return false;
      state.enemies.navalShip.sprite = sprite;
      state.enemies.navalShip.hitFlash = buildWhiteSilhouette(sprite);
      return true;
    }),

    // 8. All 5 Sector Bosses (8 sprite sheets)
    runAssetTask(ASSET_URLS.bastionBoss, 'BOSS ARMADA', async (img) => {
      const bastion = await extractBastionBossArt(img);
      if (!bastion) return false;
      state.bastionBoss = bastion;
      return true;
    }),
    runAssetTask(ASSET_URLS.castorBoss, 'BOSS ARMADA', async (img) => {
      const castor = await extractChromaKeySprite(img, 384, 104, 106, 2, 'magenta');
      if (!castor) return false;
      state.twinsBoss.castor = castor;
      state.twinsBoss.castorHitFlash = buildWhiteSilhouette(castor);
      return true;
    }),
    runAssetTask(ASSET_URLS.polluxBoss, 'BOSS ARMADA', async (img) => {
      const pollux = await extractChromaKeySprite(img, 384, 104, 106, 2, 'magenta');
      if (!pollux) return false;
      state.twinsBoss.pollux = pollux;
      state.twinsBoss.polluxHitFlash = buildWhiteSilhouette(pollux);
      return true;
    }),
    runAssetTask(ASSET_URLS.drillerHead, 'BOSS ARMADA', async (img) => {
      const head = await extractChromaKeySprite(img, 384, 112, 112, 2, 'magenta');
      if (!head) return false;
      state.drillerBoss.head = head;
      state.drillerBoss.headHitFlash = buildWhiteSilhouette(head);
      return true;
    }),
    runAssetTask(ASSET_URLS.drillerSegment, 'BOSS ARMADA', async (img) => {
      const seg = await extractChromaKeySprite(img, 320, 76, 84, 2, 'magenta');
      if (!seg) return false;
      state.drillerBoss.segment = seg;
      state.drillerBoss.segmentHitFlash = buildWhiteSilhouette(seg);
      return true;
    }),
    runAssetTask(ASSET_URLS.aegisCore, 'BOSS ARMADA', async (img) => {
      const core = await extractChromaKeySprite(img, 448, 156, 156, 2, 'green');
      if (!core) return false;
      state.aegis9Boss.core = core;
      state.aegis9Boss.coreHitFlash = buildWhiteSilhouette(core);
      return true;
    }),
    runAssetTask(ASSET_URLS.aegisPrism, 'BOSS ARMADA', async (img) => {
      const prism = await extractChromaKeySprite(img, 256, 46, 60, 2, 'green');
      if (!prism) return false;
      state.aegis9Boss.prism = prism;
      state.aegis9Boss.prismHitFlash = buildWhiteSilhouette(prism);
      return true;
    }),
    runAssetTask(ASSET_URLS.vesperaQueen, 'BOSS ARMADA', async (img) => {
      const queen = await extractChromaKeySprite(img, 512, 184, 184, 3, 'green');
      if (!queen) return false;
      state.vesperaBoss.queen = queen;
      state.vesperaBoss.queenHitFlash = buildWhiteSilhouette(queen);
      return true;
    }),
  ];

  preloadPromise = Promise.all(tasks).then(() => {
    terminateWorkerPool();
    emitProgress({
      loaded: TOTAL_ART_ASSET_COUNT,
      total: TOTAL_ART_ASSET_COUNT,
      percent: 100,
      label: 'ALL SYSTEMS READY',
      failed: failedCount,
      done: true,
    });
    return state;
  });

  return preloadPromise;
}
