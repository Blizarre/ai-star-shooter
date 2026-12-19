// High-detail 16-bit pixel-art asset loader & offscreen preprocessor
// Loads the GDD landmark & biome panels plus the STAR-X 7 hero starfighter sprite,
// applies zero-seam smoothstep vertical feathering for scrolling backgrounds,
// and offloads heavy chroma-key flood-fill / de-fringe pixel processing to a
// transferable-buffer Web Worker + frame-budgeted staggered queue so stage loads
// never hitch or drop frames on desktop or mobile.
import { PLAYFIELD_HEIGHT, PLAYFIELD_WIDTH } from './constants';
import type { PlayerShipFrames } from './sprites';
import type { BiomeId, WeaponId } from './types';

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

type ChromaKeyMode = 'hero' | 'magenta' | 'green';

interface ChromaKeyResult {
  buffer: ArrayBuffer;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

let cache: LoadedArtAssets | null = null;
const startedBiomes = new Set<BiomeId>();

// =========================================================================
// FRAME-BUDGETED PREPROCESSING QUEUE (AT MOST 1 JOB PER ANIMATION FRAME)
// =========================================================================

const highPriorityQueue: Array<() => void> = [];
const normalPriorityQueue: Array<() => void> = [];
let queueScheduled = false;

function scheduleQueueDrain(): void {
  if (queueScheduled) return;
  queueScheduled = true;

  const runNext = () => {
    queueScheduled = false;
    const job = highPriorityQueue.shift() ?? normalPriorityQueue.shift();
    if (job) {
      try {
        job();
      } catch {
        // Ignore individual preprocessing error and keep draining queue
      }
    }
    if (highPriorityQueue.length > 0 || normalPriorityQueue.length > 0) {
      scheduleQueueDrain();
    }
  };

  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    if (typeof document !== 'undefined' && document.hidden) {
      window.setTimeout(runNext, 16);
    } else {
      window.requestAnimationFrame(runNext);
    }
  } else {
    setTimeout(runNext, 0);
  }
}

function enqueuePreprocess(task: () => void, priority: 'high' | 'normal' = 'normal'): void {
  if (priority === 'high') {
    highPriorityQueue.push(task);
  } else {
    normalPriorityQueue.push(task);
  }
  scheduleQueueDrain();
}

// =========================================================================
// INLINE BLOB WEB WORKER FOR ZERO-STUTTER CHROMA-KEY PIXEL EXTRACTION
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

let chromaWorker: Worker | null = null;
let chromaWorkerFailed = false;
let nextWorkerJobId = 1;
const pendingWorkerJobs = new Map<number, (result: ChromaKeyResult) => void>();

function getChromaWorker(): Worker | null {
  if (chromaWorker) return chromaWorker;
  if (chromaWorkerFailed) return null;
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    chromaWorkerFailed = true;
    return null;
  }
  try {
    const blob = new Blob([CHROMA_WORKER_SOURCE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = (ev: MessageEvent<{ id: number } & ChromaKeyResult>) => {
      const { id, buffer, minX, minY, maxX, maxY } = ev.data;
      const resolve = pendingWorkerJobs.get(id);
      if (resolve) {
        pendingWorkerJobs.delete(id);
        resolve({ buffer, minX, minY, maxX, maxY });
      }
    };
    worker.onerror = () => {
      chromaWorkerFailed = true;
      chromaWorker = null;
      // Do not hang any pending jobs; callers only rely on progressive art upgrade
      pendingWorkerJobs.clear();
    };
    chromaWorker = worker;
    return worker;
  } catch {
    chromaWorkerFailed = true;
    return null;
  }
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

function runChromaKeyAsync(
  img: HTMLImageElement,
  workSize: number,
  mode: ChromaKeyMode,
  priority: 'high' | 'normal',
  onDone: (workCanvas: HTMLCanvasElement, bounds: { minX: number; minY: number; maxX: number; maxY: number }) => void
): void {
  const [workCanvas, wctx] = createOffscreen(workSize, workSize);
  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(img, 0, 0, workSize, workSize);

  const imgData = wctx.getImageData(0, 0, workSize, workSize);
  const worker = getChromaWorker();

  const finish = (res: ChromaKeyResult) => {
    if (res.maxX <= res.minX || res.maxY <= res.minY) return;
    enqueuePreprocess(() => {
      const outData = new ImageData(new Uint8ClampedArray(res.buffer), workSize, workSize);
      wctx.putImageData(outData, 0, 0);
      onDone(workCanvas, {
        minX: res.minX,
        minY: res.minY,
        maxX: res.maxX,
        maxY: res.maxY,
      });
    }, priority);
  };

  if (worker) {
    const id = nextWorkerJobId++;
    pendingWorkerJobs.set(id, finish);
    try {
      worker.postMessage({ id, buffer: imgData.data.buffer, workSize, mode }, [imgData.data.buffer]);
      return;
    } catch {
      pendingWorkerJobs.delete(id);
      chromaWorkerFailed = true;
      chromaWorker = null;
    }
  }

  // Fallback when Web Worker is unavailable
  const syncRes = processChromaKeySync(imgData.data.buffer, workSize, mode);
  if (syncRes.maxX > syncRes.minX && syncRes.maxY > syncRes.minY) {
    const outData = new ImageData(new Uint8ClampedArray(syncRes.buffer), workSize, workSize);
    wctx.putImageData(outData, 0, 0);
    onDone(workCanvas, {
      minX: syncRes.minX,
      minY: syncRes.minY,
      maxX: syncRes.maxX,
      maxY: syncRes.maxY,
    });
  }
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

  // Smooth downsample once into the 480px tile to avoid shimmering Moire aliasing
  fullCtx.imageSmoothingEnabled = true;
  fullCtx.imageSmoothingQuality = 'high';
  fullCtx.drawImage(img, insetX, insetY, srcW, srcH, 0, 0, targetW, targetH);

  // Subtle dark arcade contrast glaze so bright neon bullets & golden scrap always read instantly
  if (glazeRgba) {
    fullCtx.fillStyle = glazeRgba;
    fullCtx.fillRect(0, 0, targetW, targetH);
  }

  // 1. Opaque body slice (fast opaque blit, zero alpha compositing math per frame)
  const bodyH = Math.max(1, targetH - featherPx);
  const [body, bodyCtx] = createOffscreen(targetW, bodyH, true);
  bodyCtx.drawImage(fullCanvas, 0, featherPx, targetW, bodyH, 0, 0, targetW, bodyH);

  // 2. Smoothstep-feathered top seam slice (only 84px tall!)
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
    // Heavy Twin Electric-Cyan Plasma Rail-Lance barrels flanking the nose!
    for (const lx of [15, 37]) {
      px2(lx, 5, 4, 20, '#070B19');
      px2(lx + 1, 6, 2, 18, '#94A3B8');
      px2(lx + 1, 6, 1, 16, '#F1F5F9');
      px2(lx, 3, 4, 5, '#22D3EE');
      px2(lx + 1, 3, 2, 3, '#FFFFFF');
    }
  } else if (weapon === 'wave') {
    // Neon-Magenta Sonic Helix Emitter Prongs mounted on forward wing shoulders
    for (const wx of [16, 36]) {
      px2(wx, 10, 4, 12, '#090717');
      px2(wx + 1, 11, 2, 10, '#C026D3');
      px2(wx + 1, 10, 2, 4, '#F5D0FE');
    }
  } else if (weapon === 'missiles') {
    // Twin Lime-Green Homing Micro-Missile Pods on mid-wing pylons
    for (const mx of [10, 40]) {
      px2(mx, 25, 6, 12, '#0A160B');
      px2(mx + 1, 26, 4, 10, '#475569');
      px2(mx + 1, 26, 4, 4, '#84CC16');
      px2(mx + 2, 25, 2, 2, '#ECFCCB');
    }
  } else {
    // Spread Vulcan — Twin golden rotary barrels flanking the cockpit nose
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

/**
 * Extracts the isolated top-down 16-bit STAR-X 7 hero starfighter off-thread
 * via our Web Worker, then builds all 4 weapon-hardpoint loadouts and bank frames.
 */
function extractHeroShipFramesAsync(
  img: HTMLImageElement,
  onReady: (frames: Record<WeaponId, PlayerShipFrames>) => void
): void {
  runChromaKeyAsync(img, 256, 'hero', 'high', (workCanvas, bounds) => {
    const spriteW = 56;
    const spriteH = 60;
    const baseCenter = hardenDownsampledSprite(workCanvas, bounds, spriteW, spriteH, 2);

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

    onReady({
      vulcan: buildWeaponVariant('vulcan'),
      plasma: buildWeaponVariant('plasma'),
      wave: buildWeaponVariant('wave'),
      missiles: buildWeaponVariant('missiles'),
    });
  });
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

/**
 * Extracts an isolated 16-bit boss sprite off-thread from a solid #FF00FF magenta
 * or #00FF00 green chroma-key background via Web Worker + staggered finalize.
 */
function extractChromaKeySpriteAsync(
  img: HTMLImageElement,
  workSize: number,
  spriteW: number,
  spriteH: number,
  padPx: number,
  keyMode: 'magenta' | 'green',
  onReady: (sprite: HTMLCanvasElement) => void
): void {
  runChromaKeyAsync(img, workSize, keyMode, 'normal', (workCanvas, bounds) => {
    onReady(hardenDownsampledSprite(workCanvas, bounds, spriteW, spriteH, padPx));
  });
}

/**
 * Slices the extracted Ironclad Bastion dreadnought into seamless modular pieces:
 * central battleship hull + independent destructible Left/Right swept gun-wings
 * + battle-charred broken wing-root stubs + white silhouette hit-flash layers.
 */
function extractBastionBossArtAsync(
  img: HTMLImageElement,
  onReady: (bastion: BastionArtSet) => void
): void {
  const width = 244;
  const height = 214;
  extractChromaKeySpriteAsync(img, 512, width, height, 3, 'magenta', (full) => {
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

    onReady({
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
    });
  });
}

function loadImageAsset(
  url: string,
  onReady: (img: HTMLImageElement) => void,
  priority: 'high' | 'normal' = 'normal'
): void {
  const img = new Image();
  img.decoding = 'async';
  let dispatched = false;
  const finishLoad = () => {
    if (dispatched) return;
    dispatched = true;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      enqueuePreprocess(() => onReady(img), priority);
    }
  };
  img.onload = () => {
    // Decode JPEG off the main thread before ever touching a 2D canvas
    if (typeof img.decode === 'function') {
      img.decode().then(finishLoad, finishLoad);
    } else {
      finishLoad();
    }
  };
  img.onerror = () => {
    // Gracefully stay on procedural fallback if an asset fails to load
  };
  img.src = url;
}

/**
 * Loads only the requested biome's artwork tiles once (idempotent) via off-thread decode,
 * Web Worker chroma-key extraction, and 1-job-per-frame staggering so stage loads
 * never cause noticeable stutters during gameplay.
 */
export function preloadBiomeAssets(biome: BiomeId): void {
  const state = getArtAssets();
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  if (startedBiomes.has(biome)) return;
  startedBiomes.add(biome);

  if (biome === 'jungle') {
    loadImageAsset(
      ASSET_URLS.jungleFiller,
      (img) => {
        state.jungleFiller = buildFeatheredTile(
          img,
          PLAYFIELD_WIDTH,
          JUNGLE_TILE_HEIGHT,
          0.015,
          TILE_FEATHER_PX,
          'rgba(4, 16, 12, 0.14)'
        );
        state.loadedCount++;
      },
      'high'
    );

    ASSET_URLS.jungle.forEach((url, index) => {
      loadImageAsset(url, (img) => {
        state.jungleTiles[index] = buildFeatheredTile(
          img,
          PLAYFIELD_WIDTH,
          JUNGLE_TILE_HEIGHT,
          0.015,
          TILE_FEATHER_PX,
          'rgba(4, 16, 12, 0.14)'
        );
        state.loadedCount++;
      });
    });

    loadImageAsset(ASSET_URLS.bastionBoss, (img) => {
      extractBastionBossArtAsync(img, (bastion) => {
        state.bastionBoss = bastion;
        state.loadedCount++;
      });
    });
  } else if (biome === 'sea') {
    loadImageAsset(
      ASSET_URLS.seaFiller,
      (img) => {
        state.seaFiller = buildFeatheredTile(
          img,
          PLAYFIELD_WIDTH,
          BIOME_TILE_HEIGHT,
          0.018,
          TILE_FEATHER_PX,
          'rgba(4, 14, 34, 0.12)'
        );
        state.loadedCount++;
      },
      'high'
    );

    ASSET_URLS.sea.forEach((url, index) => {
      loadImageAsset(url, (img) => {
        state.seaTiles[index] = buildFeatheredTile(
          img,
          PLAYFIELD_WIDTH,
          BIOME_TILE_HEIGHT,
          0.025,
          TILE_FEATHER_PX,
          'rgba(4, 14, 34, 0.12)'
        );
        state.loadedCount++;
      });
    });

    loadImageAsset(ASSET_URLS.castorBoss, (img) => {
      extractChromaKeySpriteAsync(img, 384, 104, 106, 2, 'magenta', (castor) => {
        state.twinsBoss.castor = castor;
        state.twinsBoss.castorHitFlash = buildWhiteSilhouette(castor);
        state.loadedCount++;
      });
    });

    loadImageAsset(ASSET_URLS.polluxBoss, (img) => {
      extractChromaKeySpriteAsync(img, 384, 104, 106, 2, 'magenta', (pollux) => {
        state.twinsBoss.pollux = pollux;
        state.twinsBoss.polluxHitFlash = buildWhiteSilhouette(pollux);
        state.loadedCount++;
      });
    });

    loadImageAsset(ASSET_URLS.enemyNaval, (img) => {
      extractChromaKeySpriteAsync(img, 320, 52, 76, 2, 'magenta', (naval) => {
        state.enemies.navalShip.sprite = naval;
        state.enemies.navalShip.hitFlash = buildWhiteSilhouette(naval);
        state.loadedCount++;
      });
    });
  } else if (biome === 'asteroid') {
    loadImageAsset(
      ASSET_URLS.asteroidFiller,
      (img) => {
        state.asteroidFiller = buildFeatheredTile(
          img,
          PLAYFIELD_WIDTH,
          BIOME_TILE_HEIGHT,
          0.018,
          TILE_FEATHER_PX,
          'rgba(6, 4, 16, 0.10)'
        );
        state.loadedCount++;
      },
      'high'
    );

    loadImageAsset(ASSET_URLS.asteroid, (img) => {
      state.asteroidTile = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.018,
        TILE_FEATHER_PX,
        'rgba(6, 4, 16, 0.10)'
      );
      state.loadedCount++;
    });

    loadImageAsset(ASSET_URLS.drillerHead, (img) => {
      extractChromaKeySpriteAsync(img, 384, 112, 112, 2, 'magenta', (head) => {
        state.drillerBoss.head = head;
        state.drillerBoss.headHitFlash = buildWhiteSilhouette(head);
        state.loadedCount++;
      });
    });

    loadImageAsset(ASSET_URLS.drillerSegment, (img) => {
      extractChromaKeySpriteAsync(img, 320, 76, 84, 2, 'magenta', (seg) => {
        state.drillerBoss.segment = seg;
        state.drillerBoss.segmentHitFlash = buildWhiteSilhouette(seg);
        state.loadedCount++;
      });
    });
  } else if (biome === 'nebula') {
    loadImageAsset(
      ASSET_URLS.nebulaFiller,
      (img) => {
        state.nebulaFiller = buildFeatheredTile(
          img,
          PLAYFIELD_WIDTH,
          BIOME_TILE_HEIGHT,
          0.018,
          TILE_FEATHER_PX,
          'rgba(6, 6, 20, 0.12)'
        );
        state.loadedCount++;
      },
      'high'
    );

    loadImageAsset(ASSET_URLS.nebula, (img) => {
      state.nebulaTile = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.018,
        TILE_FEATHER_PX,
        'rgba(6, 6, 20, 0.12)'
      );
      state.loadedCount++;
    });

    loadImageAsset(ASSET_URLS.aegisCore, (img) => {
      extractChromaKeySpriteAsync(img, 448, 156, 156, 2, 'green', (core) => {
        state.aegis9Boss.core = core;
        state.aegis9Boss.coreHitFlash = buildWhiteSilhouette(core);
        state.loadedCount++;
      });
    });

    loadImageAsset(ASSET_URLS.aegisPrism, (img) => {
      extractChromaKeySpriteAsync(img, 256, 46, 60, 2, 'green', (prism) => {
        state.aegis9Boss.prism = prism;
        state.aegis9Boss.prismHitFlash = buildWhiteSilhouette(prism);
        state.loadedCount++;
      });
    });
  } else if (biome === 'armada') {
    loadImageAsset(
      ASSET_URLS.armadaFiller,
      (img) => {
        state.armadaFiller = buildFeatheredTile(
          img,
          PLAYFIELD_WIDTH,
          BIOME_TILE_HEIGHT,
          0.018,
          TILE_FEATHER_PX,
          'rgba(8, 4, 18, 0.10)'
        );
        state.loadedCount++;
      },
      'high'
    );

    loadImageAsset(ASSET_URLS.armada, (img) => {
      state.armadaTile = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.018,
        TILE_FEATHER_PX,
        'rgba(8, 4, 18, 0.10)'
      );
      state.loadedCount++;
    });

    loadImageAsset(ASSET_URLS.vesperaQueen, (img) => {
      extractChromaKeySpriteAsync(img, 512, 184, 184, 3, 'green', (queen) => {
        state.vesperaBoss.queen = queen;
        state.vesperaBoss.queenHitFlash = buildWhiteSilhouette(queen);
        state.loadedCount++;
      });
    });
  }
}

export function getArtAssets(): LoadedArtAssets {
  if (cache) return cache;

  const totalCount =
    ASSET_URLS.jungle.length + ASSET_URLS.sea.length + 23; // 5 fillers + 3 space landmarks + heroShip + 8 boss sprites + 6 enemy ship sprites

  cache = {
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
    totalCount,
  };

  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return cache;
  }

  const state = cache;

  // Immediately prioritize Hero Starfighter + Stage 1 (Emerald Jungle);
  // Stages 2-5 preload cleanly on demand or in the Scrap Hangar between stages!
  loadImageAsset(
    ASSET_URLS.heroShip,
    (img) => {
      extractHeroShipFramesAsync(img, (frames) => {
        state.heroByWeapon = frames;
        state.loadedCount++;
      });
    },
    'high'
  );
  preloadBiomeAssets('jungle');

  // High-detail 16-bit enemy starfighters extracted asynchronously via Web Worker
  const enemyConfigs: Array<{
    key: Exclude<EnemyArtKey, 'navalShip'>;
    url: string;
    workSize: number;
    w: number;
    h: number;
    mode: 'green' | 'magenta';
  }> = [
    { key: 'scout', url: ASSET_URLS.enemyScout, workSize: 256, w: 42, h: 38, mode: 'green' },
    { key: 'viper', url: ASSET_URLS.enemyViper, workSize: 256, w: 44, h: 40, mode: 'green' },
    { key: 'gunship', url: ASSET_URLS.enemyGunship, workSize: 320, w: 56, h: 52, mode: 'green' },
    { key: 'escort', url: ASSET_URLS.enemyEscort, workSize: 320, w: 48, h: 56, mode: 'magenta' },
    { key: 'freighter', url: ASSET_URLS.enemyFreighter, workSize: 320, w: 48, h: 60, mode: 'magenta' },
  ];

  for (const cfg of enemyConfigs) {
    loadImageAsset(cfg.url, (img) => {
      extractChromaKeySpriteAsync(img, cfg.workSize, cfg.w, cfg.h, 2, cfg.mode, (sprite) => {
        state.enemies[cfg.key].sprite = sprite;
        state.enemies[cfg.key].hitFlash = buildWhiteSilhouette(sprite);
        state.loadedCount++;
      });
    });
  }

  return cache;
}
