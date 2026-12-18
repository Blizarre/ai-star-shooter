// High-detail 16-bit pixel-art asset loader & offscreen preprocessor
// Loads the GDD landmark & biome panels plus the STAR-X 7 hero starfighter sprite,
// applies zero-seam smoothstep vertical feathering for scrolling backgrounds,
// and performs clean chroma-key extraction + weapon-morph hardpoints for the player ship.
import { PLAYFIELD_HEIGHT, PLAYFIELD_WIDTH } from './constants';
import type { PlayerShipFrames } from './sprites';
import type { WeaponId } from './types';

export interface LoadedArtAssets {
  jungleTiles: Array<HTMLCanvasElement | null>;
  jungleFiller: HTMLCanvasElement | null;
  seaTiles: Array<HTMLCanvasElement | null>;
  seaFiller: HTMLCanvasElement | null;
  asteroidTile: HTMLCanvasElement | null;
  asteroidFiller: HTMLCanvasElement | null;
  nebulaTile: HTMLCanvasElement | null;
  nebulaFiller: HTMLCanvasElement | null;
  armadaTile: HTMLCanvasElement | null;
  armadaFiller: HTMLCanvasElement | null;
  heroByWeapon: Record<WeaponId, PlayerShipFrames> | null;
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
} as const;

let cache: LoadedArtAssets | null = null;

function createOffscreen(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

/**
 * Renders a loaded biome artwork onto a playfield-width offscreen tile, trims any
 * tiny outer JPEG/vignette edge inset, adds a subtle readability glaze so arcade
 * bullets & golden scrap pop crisply, and applies a TOP-ONLY smoothstep alpha feather.
 *
 * Why top-only feathering? When tiles are drawn top-to-bottom with stride = H - featherPx,
 * each tile's fading top band composites over the PREVIOUS tile's 100%-opaque lower body,
 * yielding an exact 1.000 opacity linear cross-fade with ZERO dark seam band!
 */
function buildFeatheredTile(
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  cropInsetFrac: number,
  featherPx: number,
  glazeRgba: string
): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreen(targetW, targetH);

  const insetX = Math.floor(img.naturalWidth * cropInsetFrac);
  const insetY = Math.floor(img.naturalHeight * cropInsetFrac);
  const srcW = Math.max(1, img.naturalWidth - insetX * 2);
  const srcH = Math.max(1, img.naturalHeight - insetY * 2);

  // Use smooth downsampling once into the 480px tile to avoid shimmering Moire aliasing
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, insetX, insetY, srcW, srcH, 0, 0, targetW, targetH);

  // Subtle dark arcade contrast glaze so bright neon bullets & golden scrap always read instantly
  if (glazeRgba) {
    ctx.fillStyle = glazeRgba;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  // Apply smoothstep alpha fade ONLY across the top `featherPx` band
  if (featherPx > 0) {
    ctx.globalCompositeOperation = 'destination-in';
    const grad = ctx.createLinearGradient(0, 0, 0, targetH);
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const smooth = t * t * (3 - 2 * t);
      const stopPos = (t * featherPx) / targetH;
      grad.addColorStop(stopPos, `rgba(255, 255, 255, ${smooth.toFixed(4)})`);
    }
    grad.addColorStop(1, 'rgba(255, 255, 255, 1)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.globalCompositeOperation = 'source-over';
  }

  return canvas;
}

function isMagentaBg(r: number, g: number, b: number): boolean {
  // Generous match for JPEG-compressed #FF00FF chroma key; STAR-X 7 has zero magenta hull pixels
  if (r - g > 38 && b - g > 38) return true;
  if (r > 145 && b > 145 && g < 115) return true;
  return false;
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

/**
 * Extracts the isolated top-down 16-bit STAR-X 7 hero starfighter from its
 * flat #FF00FF chroma-key background via 4-edge BFS flood fill + 2-pass magenta
 * de-fringe, then builds all 4 weapon-hardpoint loadouts and left/right bank frames.
 */
function extractHeroShipFrames(img: HTMLImageElement): Record<WeaponId, PlayerShipFrames> | null {
  const workSize = 256;
  const [workCanvas, wctx] = createOffscreen(workSize, workSize);
  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(img, 0, 0, workSize, workSize);

  const imgData = wctx.getImageData(0, 0, workSize, workSize);
  const data = imgData.data;
  const totalPixels = workSize * workSize;
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let qHead = 0;
  let qTail = 0;

  const tryEnqueue = (x: number, y: number) => {
    const idx = y * workSize + x;
    if (visited[idx]) return;
    const o = idx * 4;
    if (isMagentaBg(data[o], data[o + 1], data[o + 2])) {
      visited[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  // Seed flood fill from all 4 outer borders
  for (let x = 0; x < workSize; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, workSize - 1);
  }
  for (let y = 1; y < workSize - 1; y++) {
    tryEnqueue(0, y);
    tryEnqueue(workSize - 1, y);
  }

  // BFS exterior magenta removal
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

  // Also clear any isolated strong interior magenta pockets (e.g., between wingtip laser needles)
  for (let idx = 0; idx < totalPixels; idx++) {
    const o = idx * 4;
    if (data[o + 3] === 0) continue;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    if (r > 165 && b > 165 && g < 85) {
      data[o + 3] = 0;
    }
  }

  // 2-pass edge de-fringe to erase any residual JPEG pink halo while preserving dark steel outline
  for (let pass = 0; pass < 2; pass++) {
    const toClear: number[] = [];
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
        const magentaExcess = (r + b) * 0.5 - g;

        if (r - g > 28 && b - g > 28 && magentaExcess > 34) {
          toClear.push(idx);
        } else if (r > g + 14 && b > g + 14) {
          // Neutralize subtle pink cast into crisp dark navy outline
          data[o] = Math.min(r, g + 6);
          data[o + 2] = Math.min(b, g + 12);
        }
      }
    }
    for (let i = 0; i < toClear.length; i++) {
      data[toClear[i] * 4 + 3] = 0;
    }
  }

  // Compute tight non-transparent bounding box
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

  if (maxX <= minX || maxY <= minY) return null;

  wctx.putImageData(imgData, 0, 0);

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;

  // Render cleanly centered onto crisp 56x60 hero sprite canvas
  const spriteW = 56;
  const spriteH = 60;
  const maxDrawW = 52;
  const maxDrawH = 56;
  const scale = Math.min(maxDrawW / cropW, maxDrawH / cropH);
  const drawW = Math.round(cropW * scale);
  const drawH = Math.round(cropH * scale);
  const drawX = Math.round((spriteW - drawW) / 2);
  const drawY = Math.round((spriteH - drawH) / 2);

  const [baseCenter, bctx] = createOffscreen(spriteW, spriteH);
  bctx.imageSmoothingEnabled = true;
  bctx.imageSmoothingQuality = 'high';
  bctx.drawImage(workCanvas, minX, minY, cropW, cropH, drawX, drawY, drawW, drawH);

  // Harden semi-transparent outer fringe alpha so the 16-bit silhouette is razor sharp
  const bData = bctx.getImageData(0, 0, spriteW, spriteH);
  for (let i = 0; i < bData.data.length; i += 4) {
    const a = bData.data[i + 3];
    if (a < 95) {
      bData.data[i + 3] = 0;
    } else if (a < 235) {
      bData.data[i + 3] = 255;
    }
  }
  bctx.putImageData(bData, 0, 0);

  const buildWeaponVariant = (weapon: WeaponId): PlayerShipFrames => {
    const [center, ctx] = createOffscreen(spriteW, spriteH);
    // Draw protruding weapon hardpoints underneath/integrated with the GDD hull
    drawWeaponHardpoints(ctx, weapon);
    ctx.drawImage(baseCenter, 0, 0);
    // Re-stamp glowing weapon tips on top for immediate weapon-switch clarity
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

function loadImageAsset(url: string, onReady: (img: HTMLImageElement) => void): void {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      onReady(img);
    }
  };
  img.onerror = () => {
    // Gracefully stay on procedural fallback if an asset fails to load
  };
  img.src = url;
}

export function getArtAssets(): LoadedArtAssets {
  if (cache) return cache;

  const totalCount =
    ASSET_URLS.jungle.length + ASSET_URLS.sea.length + 9; // 5 fillers + 3 space landmarks + heroShip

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
    loadedCount: 0,
    totalCount,
  };

  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return cache;
  }

  const state = cache;

  // Stage 1: Emerald Jungle (4 GDD landmarks + seamless canopy/river filler, 480x480)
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

  loadImageAsset(ASSET_URLS.jungleFiller, (img) => {
    state.jungleFiller = buildFeatheredTile(
      img,
      PLAYFIELD_WIDTH,
      JUNGLE_TILE_HEIGHT,
      0.015,
      TILE_FEATHER_PX,
      'rgba(4, 16, 12, 0.14)'
    );
    state.loadedCount++;
  });

  // Stage 2: Azure Archipelago & Floating Water-City (2 landmarks + open sea filler, 480x640)
  ASSET_URLS.sea.forEach((url, index) => {
    loadImageAsset(url, (img) => {
      state.seaTiles[index] = buildFeatheredTile(
        img,
        PLAYFIELD_WIDTH,
        BIOME_TILE_HEIGHT,
        0.025, // trim slight dark rounded corners at extreme edges
        TILE_FEATHER_PX,
        'rgba(4, 14, 34, 0.12)'
      );
      state.loadedCount++;
    });
  });

  loadImageAsset(ASSET_URLS.seaFiller, (img) => {
    state.seaFiller = buildFeatheredTile(
      img,
      PLAYFIELD_WIDTH,
      BIOME_TILE_HEIGHT,
      0.018,
      TILE_FEATHER_PX,
      'rgba(4, 14, 34, 0.12)'
    );
    state.loadedCount++;
  });

  // Stage 3: Orbital Asteroid Belt (landmark + quiet space filler, 480x640)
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

  loadImageAsset(ASSET_URLS.asteroidFiller, (img) => {
    state.asteroidFiller = buildFeatheredTile(
      img,
      PLAYFIELD_WIDTH,
      BIOME_TILE_HEIGHT,
      0.018,
      TILE_FEATHER_PX,
      'rgba(6, 4, 16, 0.10)'
    );
    state.loadedCount++;
  });

  // Stage 4: Prism Nebula (landmark + soft nebula mist filler, 480x640)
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

  loadImageAsset(ASSET_URLS.nebulaFiller, (img) => {
    state.nebulaFiller = buildFeatheredTile(
      img,
      PLAYFIELD_WIDTH,
      BIOME_TILE_HEIGHT,
      0.018,
      TILE_FEATHER_PX,
      'rgba(6, 6, 20, 0.12)'
    );
    state.loadedCount++;
  });

  // Stage 5: Armada Heart (colossal trench landmark + starry outer chasm filler, 480x640)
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

  loadImageAsset(ASSET_URLS.armadaFiller, (img) => {
    state.armadaFiller = buildFeatheredTile(
      img,
      PLAYFIELD_WIDTH,
      BIOME_TILE_HEIGHT,
      0.018,
      TILE_FEATHER_PX,
      'rgba(8, 4, 18, 0.10)'
    );
    state.loadedCount++;
  });

  // Hero Starfighter: STAR-X 7 (chroma-key extracted + weapon hardpoints)
  loadImageAsset(ASSET_URLS.heroShip, (img) => {
    const frames = extractHeroShipFrames(img);
    if (frames) {
      state.heroByWeapon = frames;
    }
    state.loadedCount++;
  });

  return cache;
}
