import {
  BIOME_TILE_HEIGHT,
  getArtAssets,
  JUNGLE_TILE_HEIGHT,
  TILE_FEATHER_PX,
  type FeatheredTile,
} from './artAssets';
import { PLAYFIELD_HEIGHT, PLAYFIELD_WIDTH } from './constants';
import { resolveBiomeTileSlot } from './rules';
import type { BiomeId } from './types';

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function wrapIdx(n: number, len: number): number {
  return ((n % len) + len) % len;
}

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  color: string;
  phase: number;
  sparkle: boolean;
}

const STARS: Star[] = Array.from({ length: 104 }, (_, i) => {
  const layer = i % 3;
  const colors = ['#E2E8F0', '#93C5FD', '#FDE68A', '#F0ABFC', '#67E8F9'];
  return {
    x: Math.floor(hash(i + 1) * PLAYFIELD_WIDTH),
    y: Math.floor(hash(i + 101) * PLAYFIELD_HEIGHT),
    speed: layer === 0 ? 22 : layer === 1 ? 52 : 98,
    size: layer === 2 ? 2 : 1,
    color: colors[i % colors.length],
    phase: hash(i + 201) * Math.PI * 2,
    sparkle: i % 13 === 0,
  };
}).sort((a, b) => (a.color < b.color ? -1 : a.color > b.color ? 1 : 0));

const JUNGLE_MOTES = Array.from({ length: 14 }, (_, i) => ({
  baseX: hash(i * 23 + 7) * PLAYFIELD_WIDTH,
  baseY: hash(i * 41 + 13) * PLAYFIELD_HEIGHT,
  phase: i * 1.7,
  color: i % 3 === 0 ? 'rgba(134, 239, 172, 0.55)' : 'rgba(254, 240, 138, 0.45)',
}));

const SEA_GLINTS = Array.from({ length: 18 }, (_, i) => ({
  baseX: hash(i * 19 + 5) * PLAYFIELD_WIDTH,
  baseY: hash(i * 37 + 9) * PLAYFIELD_HEIGHT,
  phase: i,
}));

const BIOME_BASE_FILL: Record<BiomeId, string> = {
  jungle: '#061B12',
  sea: '#061B3A',
  asteroid: '#0D091D',
  nebula: '#07081C',
  armada: '#0D061A',
};

const readyTilesScratch: FeatheredTile[] = [];

function collectReadyTiles(source: Array<FeatheredTile | null>): FeatheredTile[] {
  readyTilesScratch.length = 0;
  for (let i = 0; i < source.length; i++) {
    const t = source[i];
    if (t !== null) readyTilesScratch.push(t);
  }
  return readyTilesScratch;
}

function drawClippedBand(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  dstY: number
): void {
  const imgH = img.height;
  const top = dstY < 0 ? 0 : dstY;
  const bottom = dstY + imgH > PLAYFIELD_HEIGHT ? PLAYFIELD_HEIGHT : dstY + imgH;
  const sliceH = bottom - top;
  if (sliceH <= 0) return;
  const srcY = top - dstY;
  ctx.drawImage(img, 0, srcY, img.width, sliceH, 0, top, img.width, sliceH);
}

/**
 * Draws a vertically scrolling sequence of top-feathered GDD pixel-art tiles
 * interleaved with ambient filler tiles at 20% landmark / 80% filler pacing.
 * Tiles are painted strictly top-to-bottom (decreasing worldIdx) so each tile's
 * smoothstep-feathered top band composites over the previous tile's 100%-opaque
 * lower body — mathematically guaranteeing 1.0 opacity with zero seam bands.
 */
function drawPacedBiomeStrip(
  ctx: CanvasRenderingContext2D,
  landmarks: FeatheredTile[],
  filler: FeatheredTile | null,
  tileH: number,
  scrollDist: number
): void {
  if (!filler && landmarks.length === 0) return;

  const stride = tileH - TILE_FEATHER_PX;
  const maxWorldIdx = Math.ceil((scrollDist + TILE_FEATHER_PX) / stride);
  const minWorldIdx = Math.floor((scrollDist - PLAYFIELD_HEIGHT) / stride);

  for (let worldIdx = maxWorldIdx; worldIdx >= minWorldIdx; worldIdx--) {
    const screenY = Math.floor(scrollDist - worldIdx * stride);
    if (screenY >= PLAYFIELD_HEIGHT || screenY + tileH <= 0) continue;

    let tile: FeatheredTile;
    let flip = false;

    if (filler && landmarks.length > 0) {
      const slot = resolveBiomeTileSlot(worldIdx, landmarks.length);
      tile = slot.isLandmark ? landmarks[slot.landmarkIndex] : filler;
      flip = slot.flipX;
    } else if (filler) {
      tile = filler;
      flip = wrapIdx(worldIdx, 2) === 1;
    } else {
      tile = landmarks[wrapIdx(worldIdx, landmarks.length)];
      flip = landmarks.length === 1 && wrapIdx(worldIdx, 2) === 1;
    }

    drawClippedBand(ctx, flip ? tile.featherFlipped : tile.feather, screenY);
    drawClippedBand(ctx, flip ? tile.bodyFlipped : tile.body, screenY + tile.featherHeight);
  }
}

function drawStarfield(
  ctx: CanvasRenderingContext2D,
  scrollDist: number,
  time: number,
  speedMult: number
): void {
  const t4 = time * 4;
  let lastColor = '';
  for (let i = 0; i < STARS.length; i++) {
    const s = STARS[i];
    const y = ((s.y + scrollDist * (s.speed / 60) * speedMult) % PLAYFIELD_HEIGHT) | 0;
    const twinkle = Math.sin(t4 + s.phase) > 0.72;
    const col = twinkle ? '#FFFFFF' : s.color;
    if (col !== lastColor) {
      ctx.fillStyle = col;
      lastColor = col;
    }
    ctx.fillRect(s.x, y, s.size, s.size);
    if (s.sparkle && twinkle) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillRect(s.x - 3, y, 7, 1);
      ctx.fillRect(s.x, y - 3, 1, 7);
      lastColor = 'rgba(255, 255, 255, 0.75)';
    }
  }
}

export function renderBiomeBackground(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId,
  scrollDist: number,
  time: number
): void {
  const art = getArtAssets();

  if (biome === 'jungle') {
    const readyJungle = collectReadyTiles(art.jungleTiles);
    if (art.jungleFiller || readyJungle.length > 0) {
      drawPacedBiomeStrip(ctx, readyJungle, art.jungleFiller, JUNGLE_TILE_HEIGHT, scrollDist);
    } else {
      ctx.fillStyle = BIOME_BASE_FILL.jungle;
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    }

    const scrollShift = scrollDist * 1.28;
    const t14 = time * 1.4;
    let lastMoteColor = '';
    for (let i = 0; i < JUNGLE_MOTES.length; i++) {
      const m = JUNGLE_MOTES[i];
      const mx =
        ((m.baseX + Math.sin(t14 + m.phase) * 14 + PLAYFIELD_WIDTH) % PLAYFIELD_WIDTH) | 0;
      const my = ((m.baseY + scrollShift) % PLAYFIELD_HEIGHT) | 0;
      if (m.color !== lastMoteColor) {
        ctx.fillStyle = m.color;
        lastMoteColor = m.color;
      }
      ctx.fillRect(mx, my, 2, 2);
    }
    return;
  }

  if (biome === 'sea') {
    const readySea = collectReadyTiles(art.seaTiles);
    if (art.seaFiller || readySea.length > 0) {
      drawPacedBiomeStrip(ctx, readySea, art.seaFiller, BIOME_TILE_HEIGHT, scrollDist);
    } else {
      ctx.fillStyle = BIOME_BASE_FILL.sea;
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    }

    const scrollShift = scrollDist * 1.05;
    const t16 = time * 1.6;
    const parity = ((time * 5) | 0) & 1;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    for (let i = parity; i < SEA_GLINTS.length; i += 2) {
      const g = SEA_GLINTS[i];
      const sx = ((g.baseX + Math.sin(t16 + g.phase) * 8 + PLAYFIELD_WIDTH) % PLAYFIELD_WIDTH) | 0;
      const sy = ((g.baseY + scrollShift) % PLAYFIELD_HEIGHT) | 0;
      ctx.fillRect(sx, sy, 6, 2);
    }
    ctx.fillStyle = 'rgba(56, 189, 248, 0.5)';
    for (let i = 1 - parity; i < SEA_GLINTS.length; i += 2) {
      const g = SEA_GLINTS[i];
      const sx = ((g.baseX + Math.sin(t16 + g.phase) * 8 + PLAYFIELD_WIDTH) % PLAYFIELD_WIDTH) | 0;
      const sy = ((g.baseY + scrollShift) % PLAYFIELD_HEIGHT) | 0;
      ctx.fillRect(sx, sy, 6, 2);
    }
    return;
  }

  if (biome === 'asteroid') {
    readyTilesScratch.length = 0;
    if (art.asteroidTile) readyTilesScratch.push(art.asteroidTile);
    if (art.asteroidFiller || readyTilesScratch.length > 0) {
      drawPacedBiomeStrip(
        ctx,
        readyTilesScratch,
        art.asteroidFiller,
        BIOME_TILE_HEIGHT,
        scrollDist * 0.78
      );
    } else {
      ctx.fillStyle = BIOME_BASE_FILL.asteroid;
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    }
    drawStarfield(ctx, scrollDist, time, 1.15);
    return;
  }

  if (biome === 'nebula') {
    readyTilesScratch.length = 0;
    if (art.nebulaTile) readyTilesScratch.push(art.nebulaTile);
    if (art.nebulaFiller || readyTilesScratch.length > 0) {
      drawPacedBiomeStrip(
        ctx,
        readyTilesScratch,
        art.nebulaFiller,
        BIOME_TILE_HEIGHT,
        scrollDist * 0.75
      );
    } else {
      ctx.fillStyle = BIOME_BASE_FILL.nebula;
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    }
    drawStarfield(ctx, scrollDist, time, 1.35);
    return;
  }

  readyTilesScratch.length = 0;
  if (art.armadaTile) readyTilesScratch.push(art.armadaTile);
  if (art.armadaFiller || readyTilesScratch.length > 0) {
    drawPacedBiomeStrip(
      ctx,
      readyTilesScratch,
      art.armadaFiller,
      BIOME_TILE_HEIGHT,
      scrollDist * 0.78
    );
  } else {
    ctx.fillStyle = BIOME_BASE_FILL.armada;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  }
  drawStarfield(ctx, scrollDist, time, 1.45);
}
