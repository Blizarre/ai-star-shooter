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

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// Crisp 2x2 pixel block helper for authentic 16-bit architecture
function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x) * 2, Math.floor(y) * 2, Math.floor(w) * 2, Math.floor(h) * 2);
}

// Rasterizes a crisp 2x2-pixel octagon (zero anti-aliased blur, zero square corners!)
function pxOctagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  chamfer: number,
  color: string
): void {
  ctx.fillStyle = color;
  for (let dy = -ry; dy <= ry; dy++) {
    const absY = Math.abs(dy);
    const shrink = Math.max(0, absY - (ry - chamfer));
    const halfW = rx - shrink;
    if (halfW <= 0) continue;
    ctx.fillRect((cx - halfW) * 2, (cy + dy) * 2, (halfW * 2 + 1) * 2, 2);
  }
}

// Rasterizes a crisp 2x2-pixel circle/ring
function pxCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  innerR = 0
): void {
  ctx.fillStyle = color;
  const r2 = r * r;
  const ir2 = innerR * innerR;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= r2 && d2 >= ir2) {
        ctx.fillRect((cx + dx) * 2, (cy + dy) * 2, 2, 2);
      }
    }
  }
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

interface BiomePropsCache {
  // Stage 1: Emerald Jungle (All 4 GDD Landmarks!)
  jungleCanopyTile: HTMLCanvasElement;
  trees: HTMLCanvasElement[];
  jungleZiggurat: HTMLCanvasElement;
  jungleAqueduct: HTMLCanvasElement;
  jungleObservatory: HTMLCanvasElement;
  jungleOutpost: HTMLCanvasElement;
  riverIslet: HTMLCanvasElement;
  // Stage 2: Azure Archipelago & Floating Water-City
  oceanTile: HTMLCanvasElement;
  islandAtollA: HTMLCanvasElement;
  islandAtollB: HTMLCanvasElement;
  waterCityGate: HTMLCanvasElement;
  waterCityHarbor: HTMLCanvasElement;
  // Stage 3: Orbital Asteroid Belt
  bgAsteroids: HTMLCanvasElement[];
  miningStation: HTMLCanvasElement;
  // Stage 4: Prism Nebula
  crystalClusters: HTMLCanvasElement[];
  warpGate: HTMLCanvasElement;
  nebulaCloudPink: HTMLCanvasElement;
  nebulaCloudCyan: HTMLCanvasElement;
  // Stage 5: Armada Heart
  armadaLeft: HTMLCanvasElement;
  armadaRight: HTMLCanvasElement;
}

let propsCache: BiomePropsCache | null = null;

function makeGridSprite(
  grid: string[],
  palette: Record<string, string>,
  scale: number
): HTMLCanvasElement {
  const h = grid.length;
  const w = grid[0].length;
  const [c, ctx] = createCanvas(w * scale, h * scale);
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c;
}

const CANOPY_CLUSTER_GRID = [
  '.....DDDDDD.....',
  '...DDMMHHMMDD...',
  '..DMHHHHHHMMMD..',
  '.DMHHLLLLHHMMMD.',
  '.DMHLLHHLLHHMMD.',
  'DMHHLLHHLLHHMMMD',
  'DMHHHMMMMHHHHMMD',
  'DMMHMMMMMMHHMMMD',
  'DMMMMMMMMMMMMMDD',
  'DDMMMMMMMMMMMDDD',
  '.DDMMDDDDMMMMDD.',
  '.DDDMMDDDDMMDDD.',
  '..DDDDDDDDDDDD..',
  '....DDDDDDDD....',
];

const PALM_STAR_GRID = [
  '......HH..HH......',
  '...HHLLH..HLLHH...',
  '..HLLMMHHHHMMLLH..',
  '.HMMMMLHHLLMMMMH..',
  'HLLMMHHLLLLHHMMLLH',
  '.DDMMHHLDDLHHMMDD.',
  '..DHHMMDDDDMMHHD..',
  '.HLLMMHHLLHHMMLLH.',
  '.HMMMDHHMMHHDMMMH.',
  '..DD.HLLMMLLH.DD..',
  '.....HMD..DMH.....',
  '......D....D......',
];

// =========================================================================
// STAGE 1: EMERALD JUNGLE — Dense Canopy + All 4 GDD Architectural Landmarks
// =========================================================================
function buildJungleCanopyTile(trees: HTMLCanvasElement[]): HTMLCanvasElement {
  const tileW = PLAYFIELD_WIDTH;
  const tileH = 320;
  const [c, ctx] = createCanvas(tileW, tileH);

  ctx.fillStyle = '#072215';
  ctx.fillRect(0, 0, tileW, tileH);

  for (let y = 0; y < tileH; y += 8) {
    for (let x = 0; x < tileW; x += 8) {
      const r = hash(x * 13 + y * 37);
      if (r > 0.52) {
        ctx.fillStyle = r > 0.8 ? '#0E4226' : '#0B331E';
        ctx.fillRect(x, y, 8, 8);
      }
      if (r > 0.85) {
        ctx.fillStyle = '#156335';
        ctx.fillRect(x + 2, y + 2, 4, 4);
      }
    }
  }

  for (let i = 0; i < 155; i++) {
    const spr = trees[i % trees.length];
    const x = Math.floor(hash(i * 19 + 7) * (tileW + 40) - 20);
    const y = Math.floor(hash(i * 31 + 13) * tileH);
    const drawY = y - Math.floor(spr.height / 2);
    const drawX = x - Math.floor(spr.width / 2);
    ctx.drawImage(spr, drawX, drawY);
    if (drawY < 0) ctx.drawImage(spr, drawX, drawY + tileH);
    if (drawY + spr.height > tileH) ctx.drawImage(spr, drawX, drawY - tileH);
  }

  return c;
}

// LANDMARK 1: Overgrown Stepped Ziggurat (Asymmetric, eroded, gnarled roots & twin stairs!)
function buildJungleZiggurat(tree: HTMLCanvasElement, palm: HTMLCanvasElement): HTMLCanvasElement {
  // Logical 76x72 -> 152x144 px
  const [c, ctx] = createCanvas(152, 144);
  const cx = 37;
  const cy = 34;

  // Organic forest clearing & scattered mossy rubble base
  pxCircle(ctx, cx + 2, cy + 4, 30, 'rgba(3, 14, 9, 0.52)');
  pxCircle(ctx, cx, cy + 2, 26, '#0F3D24');

  // Scattered fallen limestone boulders blending into the jungle floor
  const rubble = [
    [9, 44, 5, 4],
    [15, 55, 6, 4],
    [24, 61, 5, 3],
    [54, 56, 6, 4],
    [60, 46, 5, 4],
    [11, 22, 4, 4],
    [58, 18, 5, 3],
  ];
  for (const [rx, ry, rw, rh] of rubble) {
    px(ctx, rx, ry, rw, rh, '#1D2921');
    px(ctx, rx + 1, ry + 1, rw - 2, rh - 2, '#7B8F7C');
    px(ctx, rx + 1, ry + 1, rw - 2, 1, '#AEBFB0');
  }

  // Tier 1: Eroded Octagonal Ziggurat Foundation (chamfered corners, zero box edges!)
  pxOctagon(ctx, cx, cy, 24, 21, 7, '#1B261E');
  pxOctagon(ctx, cx, cy, 23, 20, 7, '#4A5C4E');
  pxOctagon(ctx, cx, cy - 1, 22, 18, 7, '#677B69');
  // Crumbled stone notch eaten away on SW and NE edges
  px(ctx, cx - 22, cy + 12, 8, 8, '#0D3620');
  px(ctx, cx + 16, cy - 19, 7, 7, '#0D3620');

  // Masonry brick grid lines across Tier 1
  for (let y = cy - 16; y <= cy + 16; y += 4) {
    px(ctx, cx - 18, y, 36, 1, 'rgba(20, 31, 24, 0.45)');
  }

  // Tier 2: Middle Stepped Pyramid
  pxOctagon(ctx, cx, cy - 1, 17, 15, 5, '#1B261E');
  pxOctagon(ctx, cx, cy - 1, 16, 14, 5, '#5E7260');
  pxOctagon(ctx, cx, cy - 2, 15, 12, 5, '#869A86');

  // Tier 3: Upper Sanctuary Platform
  pxOctagon(ctx, cx, cy - 2, 11, 10, 3, '#1B261E');
  pxOctagon(ctx, cx, cy - 2, 10, 9, 3, '#7C907C');
  pxOctagon(ctx, cx, cy - 3, 9, 7, 3, '#A9BCA7');

  // Crown Temple Shrine Roof & Dark Carved Portal
  px(ctx, cx - 6, cy - 9, 12, 10, '#243127');
  px(ctx, cx - 5, cy - 8, 10, 8, '#95AA94');
  px(ctx, cx - 4, cy - 7, 8, 3, '#C2D4BE');
  px(ctx, cx - 3, cy - 2, 6, 5, '#09110C');
  px(ctx, cx - 2, cy - 1, 4, 4, '#132219');

  // Grand South Staircase with twin carved serpent-head statues at the base!
  px(ctx, cx - 6, cy + 3, 12, 20, '#223026');
  px(ctx, cx - 5, cy + 3, 10, 19, '#8A9E8A');
  for (let sy = cy + 4; sy <= cy + 21; sy += 2) {
    px(ctx, cx - 4, sy, 8, 1, '#BACCB7');
    px(ctx, cx - 4, sy + 1, 8, 1, '#445547');
  }
  // Left & Right carved stone serpent heads flanking the stair base
  for (const sx of [cx - 8, cx + 5]) {
    px(ctx, sx, cy + 18, 4, 6, '#27352B');
    px(ctx, sx + 1, cy + 19, 2, 4, '#A9BCA7');
    px(ctx, sx + 1, cy + 22, 2, 1, '#D7E6D3');
  }

  // Secondary East Staircase descending down the right flank
  px(ctx, cx + 10, cy - 5, 13, 10, '#223026');
  for (let sx = cx + 11; sx <= cx + 21; sx += 2) {
    px(ctx, sx, cy - 4, 1, 8, '#A9BCA7');
    px(ctx, sx + 1, cy - 4, 1, 8, '#465749');
  }

  // Thick gnarled brown tree roots splitting across the weathered terraces!
  const rootPaths: Array<[number, number, number, number]> = [
    [cx - 12, cy - 12, 3, 14],
    [cx - 15, cy - 2, 5, 3],
    [cx - 18, cy + 1, 3, 11],
    [cx + 6, cy - 10, 3, 12],
    [cx + 8, cy + 2, 4, 14],
    [cx + 11, cy + 12, 6, 3],
    [cx + 5, cy + 10, 3, 9],
  ];
  for (const [rx, ry, rw, rh] of rootPaths) {
    px(ctx, rx, ry, rw, rh, '#3E1F0D');
    px(ctx, rx + 1, ry, Math.max(1, rw - 1), Math.max(1, rh - 1), '#7C431C');
    px(ctx, rx + 1, ry, 1, Math.max(1, rh - 2), '#A1622E');
  }

  // Draping bright emerald vines & moss cascades
  const vines: Array<[number, number, number, number]> = [
    [cx - 5, cy - 8, 4, 7],
    [cx + 3, cy - 7, 3, 9],
    [cx - 14, cy + 6, 6, 5],
    [cx + 10, cy - 12, 7, 5],
    [cx + 12, cy + 8, 6, 6],
  ];
  for (const [vx, vy, vw, vh] of vines) {
    px(ctx, vx, vy, vw, vh, '#14532D');
    px(ctx, vx + 1, vy + 1, Math.max(1, vw - 2), Math.max(1, vh - 2), '#22C55E');
    px(ctx, vx + 1, vy + 1, 2, 2, '#86EFAC');
  }

  // Living jungle tree sprouting right out of the NW terrace + encroaching palms!
  ctx.drawImage(tree, 18, 12, 46, 40);
  ctx.drawImage(palm, 96, 86, 36, 30);
  ctx.drawImage(palm, 8, 84, 34, 28);

  return c;
}

// LANDMARK 2: Broken Stone Aqueduct & River Gatehouse (Spans across the winding river!)
function buildJungleAqueduct(palm: HTMLCanvasElement): HTMLCanvasElement {
  // Logical 124x62 -> 248x124 px spanning riverbanks + water channel
  const [c, ctx] = createCanvas(248, 124);

  // Drop shadow over water
  px(ctx, 8, 22, 108, 24, 'rgba(3, 18, 28, 0.45)');

  // --- Broken Left & Right Aqueduct Water Channels pouring foaming waterfalls into river! ---
  // Left aqueduct channel
  px(ctx, 0, 12, 34, 14, '#243128');
  px(ctx, 0, 13, 33, 12, '#6E8270');
  px(ctx, 0, 15, 31, 7, '#0E7490');
  px(ctx, 0, 16, 30, 5, '#38BDF8');
  px(ctx, 2, 17, 26, 2, '#BAE6FD');
  // Cracked broken channel end + cascading white waterfall pouring south into river!
  px(ctx, 28, 15, 7, 26, '#38BDF8');
  px(ctx, 29, 16, 5, 24, '#BAE6FD');
  px(ctx, 30, 18, 3, 21, '#FFFFFF');
  pxCircle(ctx, 31, 41, 6, '#38BDF8');
  pxCircle(ctx, 31, 41, 4, '#E0F2FE');

  // Right aqueduct channel
  px(ctx, 90, 12, 34, 14, '#243128');
  px(ctx, 91, 13, 33, 12, '#6E8270');
  px(ctx, 93, 15, 31, 7, '#0E7490');
  px(ctx, 94, 16, 30, 5, '#38BDF8');
  px(ctx, 96, 17, 26, 2, '#BAE6FD');
  // Waterfall pouring from cracked right aqueduct!
  px(ctx, 89, 15, 7, 26, '#38BDF8');
  px(ctx, 90, 16, 5, 24, '#BAE6FD');
  px(ctx, 91, 18, 3, 21, '#FFFFFF');
  pxCircle(ctx, 92, 41, 6, '#38BDF8');
  pxCircle(ctx, 92, 41, 4, '#E0F2FE');

  // --- Central Arched Stone Bridge Span ---
  px(ctx, 14, 24, 96, 18, '#1E2921');
  px(ctx, 16, 25, 92, 14, '#6F8271');
  px(ctx, 16, 25, 92, 2, '#A7BAA6'); // north parapet highlight
  px(ctx, 16, 37, 92, 2, '#3C4C3F'); // south wall shadow
  // Bridge stone arches & dark shadowed water cutouts underneath
  for (const ax of [24, 56, 86]) {
    px(ctx, ax, 39, 14, 8, '#083242');
    px(ctx, ax - 3, 39, 4, 10, '#46584A');
    px(ctx, ax + 13, 39, 4, 10, '#46584A');
    px(ctx, ax - 4, 48, 6, 2, '#BAE6FD'); // white water surf around bridge piers
    px(ctx, ax + 12, 48, 6, 2, '#BAE6FD');
  }
  // Individual bridge paving flagstones & cracks
  for (let bx = 20; bx < 104; bx += 7) {
    px(ctx, bx, 27, 1, 10, '#3D4D40');
  }
  px(ctx, 52, 29, 8, 2, '#1A241D'); // battle-worn crack across bridge center

  // --- Twin Octagonal Watchtower Gatehouses flanking the bridge center ---
  for (const tx of [46, 78]) {
    // Mossy stone island base around tower feet
    pxCircle(ctx, tx, 38, 12, '#0D442B');
    pxCircle(ctx, tx, 36, 10, '#166534');
    // Octagonal stone tower body
    pxOctagon(ctx, tx, 26, 10, 12, 3, '#1B261E');
    pxOctagon(ctx, tx, 25, 9, 11, 3, '#697D6B');
    pxOctagon(ctx, tx, 23, 8, 9, 3, '#8FA490');
    // Crenellated rooftop battlements (4 corner merlons)
    px(ctx, tx - 7, 14, 4, 3, '#B7C9B5');
    px(ctx, tx + 3, 14, 4, 3, '#B7C9B5');
    px(ctx, tx - 7, 22, 4, 3, '#B7C9B5');
    px(ctx, tx + 3, 22, 4, 3, '#B7C9B5');
    // Recessed tower rooftop & dark arrow-slit windows
    px(ctx, tx - 5, 16, 10, 6, '#3F5043');
    px(ctx, tx - 3, 17, 6, 4, '#596C5B');
    px(ctx, tx - 2, 28, 4, 4, '#0D1711');
    // Hanging emerald vines cascading down tower masonry
    px(ctx, tx - 5, 24, 3, 9, '#15803D');
    px(ctx, tx - 4, 24, 2, 7, '#4ADE80');
    px(ctx, tx + 4, 17, 3, 7, '#15803D');
    px(ctx, tx + 4, 18, 2, 5, '#4ADE80');
  }

  // Archway lintel linking the twin gatehouse towers
  px(ctx, 54, 19, 16, 6, '#586B5A');
  px(ctx, 54, 19, 16, 2, '#9BB09B');
  px(ctx, 58, 22, 8, 6, '#15803D');
  px(ctx, 59, 23, 6, 4, '#4ADE80');

  // Encroaching riverbank palms on both ends
  ctx.drawImage(palm, 2, 62, 34, 28);
  ctx.drawImage(palm, 206, 66, 36, 30);

  return c;
}

// LANDMARK 3: Circular Sun-Dial Observatory (Pure radial/circular ruin — ZERO square corners!)
function buildJungleObservatory(palm: HTMLCanvasElement): HTMLCanvasElement {
  // Logical 76x76 -> 152x152 px
  const [c, ctx] = createCanvas(152, 152);
  const cx = 38;
  const cy = 38;

  // Soft forest clearing shadow
  pxCircle(ctx, cx + 2, cy + 3, 33, 'rgba(3, 14, 9, 0.52)');

  // Four radiating broken flagstone causeways (N, S, E, W)
  px(ctx, cx - 5, 2, 10, 72, '#243127');
  px(ctx, cx - 4, 3, 8, 70, '#788C79');
  px(ctx, 2, cy - 5, 72, 10, '#243127');
  px(ctx, 3, cy - 4, 70, 8, '#788C79');
  // Flagstone joints across causeways
  for (let s = 4; s < 72; s += 5) {
    px(ctx, cx - 4, s, 8, 1, '#415244');
    px(ctx, s, cy - 4, 1, 8, '#415244');
  }

  // Flanking crescent turquoise reflection pools on southern side!
  pxCircle(ctx, cx - 16, cy + 20, 8, '#1A2A24');
  pxCircle(ctx, cx - 16, cy + 20, 7, '#0E7490');
  pxCircle(ctx, cx - 16, cy + 19, 5, '#38BDF8');
  pxCircle(ctx, cx + 16, cy + 20, 8, '#1A2A24');
  pxCircle(ctx, cx + 16, cy + 20, 7, '#0E7490');
  pxCircle(ctx, cx + 16, cy + 19, 5, '#38BDF8');

  // Concentric Carved Circular Stone Rings (outer -> middle -> inner sunken plaza)
  pxCircle(ctx, cx, cy, 28, '#1D2921');
  pxCircle(ctx, cx, cy, 27, '#586B5A');
  pxCircle(ctx, cx, cy, 26, '#879B88', 21);
  pxCircle(ctx, cx, cy, 21, '#3D4D40', 19);
  pxCircle(ctx, cx, cy, 19, '#768B77', 14);
  pxCircle(ctx, cx, cy, 14, '#2F3E33', 12);
  pxCircle(ctx, cx, cy, 12, '#5F7361', 9);

  // Radial stone seam ticks around the observatory rings
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x1 = Math.round(cx + Math.cos(a) * 14);
    const y1 = Math.round(cy + Math.sin(a) * 14);
    const x2 = Math.round(cx + Math.cos(a) * 26);
    const y2 = Math.round(cy + Math.sin(a) * 26);
    px(ctx, Math.min(x1, x2), Math.min(y1, y2), Math.max(1, Math.abs(x2 - x1)), Math.max(1, Math.abs(y2 - y1)), 'rgba(26, 38, 30, 0.38)');
  }

  // Gleaming Sunken Golden-Bronze Sun-Crest Mosaic in the center!
  pxCircle(ctx, cx, cy, 10, '#2C1B06');
  pxCircle(ctx, cx, cy, 9, '#92400E');
  pxCircle(ctx, cx, cy, 8, '#D97706');
  pxCircle(ctx, cx, cy, 5, '#FACC15');
  pxCircle(ctx, cx, cy, 3, '#FEF08A');
  // 8 Sunburst golden spikes
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = Math.round(cx + Math.cos(a) * 7);
    const ry = Math.round(cy + Math.sin(a) * 7);
    px(ctx, rx - 1, ry - 1, 2, 2, '#FDE047');
  }

  // 8 Standing & Crumbled Round Colonnade Pillars around the circular rim
  for (let i = 0; i < 8; i++) {
    if (i === 2) continue; // crumbled gap for organic ruin asymmetry!
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const pxX = Math.round(cx + Math.cos(a) * 24);
    const pxY = Math.round(cy + Math.sin(a) * 24);
    pxCircle(ctx, pxX + 1, pxY + 2, 3, 'rgba(6, 18, 12, 0.65)');
    pxCircle(ctx, pxX, pxY, 3, '#253228');
    pxCircle(ctx, pxX, pxY, 2, '#A5B8A4');
    px(ctx, pxX - 1, pxY - 1, 2, 1, '#D5E5D2');
  }

  // Creeping emerald moss & overhanging jungle palms breaking up the perimeter
  pxCircle(ctx, cx - 18, cy - 10, 5, '#15803D');
  pxCircle(ctx, cx - 18, cy - 10, 3, '#4ADE80');
  pxCircle(ctx, cx + 17, cy + 6, 5, '#15803D');
  pxCircle(ctx, cx + 17, cy + 6, 3, '#4ADE80');
  ctx.drawImage(palm, 6, 6, 36, 30);
  ctx.drawImage(palm, 108, 12, 36, 30);
  ctx.drawImage(palm, 102, 106, 38, 32);

  return c;
}

// LANDMARK 4: Camouflaged Jungle Bunker Complex (Octagonal steel bunkers + camo netting + cyan conduits!)
function buildJungleOutpost(palm: HTMLCanvasElement): HTMLCanvasElement {
  // Logical 80x70 -> 160x140 px
  const [c, ctx] = createCanvas(160, 140);

  // Irregular terraced mossy limestone hillside foundation
  pxOctagon(ctx, 40, 34, 34, 24, 9, 'rgba(3, 14, 9, 0.62)');
  pxOctagon(ctx, 38, 32, 33, 23, 9, '#2A392E');
  pxOctagon(ctx, 38, 31, 31, 21, 8, '#556857');
  pxOctagon(ctx, 38, 30, 29, 19, 8, '#748875');

  // Earthen approach road leading south-west flanked by glowing amber torch/beacon lights!
  px(ctx, 10, 48, 18, 20, '#3F3426');
  px(ctx, 12, 49, 14, 19, '#5C4B37');
  for (const [bx, by] of [
    [10, 52],
    [27, 52],
    [10, 60],
    [27, 60],
    [10, 67],
    [27, 67],
  ]) {
    px(ctx, bx, by, 3, 3, '#78350F');
    px(ctx, bx + 1, by + 1, 2, 2, '#F59E0B');
    px(ctx, bx + 1, by + 1, 1, 1, '#FEF08A');
  }
  // Recessed blast-door hangar entrance on terrace wall
  px(ctx, 14, 42, 12, 8, '#0F172A');
  px(ctx, 16, 44, 8, 6, '#334155');
  px(ctx, 14, 43, 1, 6, '#F59E0B');
  px(ctx, 25, 43, 1, 6, '#F59E0B');

  // Primary Upper Octagonal Riveted Steel Blast Bunker (NE)
  pxOctagon(ctx, 54, 20, 14, 12, 5, '#090E1A');
  pxOctagon(ctx, 54, 20, 13, 11, 5, '#334155');
  pxOctagon(ctx, 54, 19, 11, 9, 4, '#64748B');
  pxOctagon(ctx, 54, 18, 9, 7, 3, '#94A3B8');
  // Diagonal armored hatch seam & steel rivets
  px(ctx, 48, 15, 12, 1, '#1E293B');
  px(ctx, 47, 19, 1, 1, '#E2E8F0');
  px(ctx, 61, 19, 1, 1, '#E2E8F0');
  px(ctx, 54, 13, 1, 1, '#E2E8F0');

  // Secondary Lower Octagonal Steel Bunker (SE)
  pxOctagon(ctx, 56, 48, 12, 10, 4, '#090E1A');
  pxOctagon(ctx, 56, 48, 11, 9, 4, '#334155');
  pxOctagon(ctx, 56, 47, 9, 7, 3, '#64748B');
  pxOctagon(ctx, 56, 46, 7, 5, 2, '#94A3B8');

  // Glowing Electric-Cyan Energy Conduits snaking across the ruined deck!
  px(ctx, 26, 26, 18, 4, '#083344');
  px(ctx, 26, 27, 17, 2, '#06B6D4');
  px(ctx, 27, 27, 15, 1, '#A5F3FC');
  px(ctx, 36, 27, 4, 16, '#083344');
  px(ctx, 37, 28, 2, 14, '#22D3EE');
  px(ctx, 38, 39, 14, 4, '#083344');
  px(ctx, 38, 40, 13, 2, '#22D3EE');
  px(ctx, 39, 40, 11, 1, '#E0F2FE');

  // Camouflaged Military Radar Dish Array on NW terrace
  pxCircle(ctx, 24, 24, 8, '#172318');
  pxCircle(ctx, 24, 24, 7, '#3F6212');
  pxCircle(ctx, 24, 23, 6, '#65A30D');
  px(ctx, 20, 21, 4, 3, '#1E293B'); // camo blotches
  px(ctx, 25, 24, 4, 3, '#365314');
  px(ctx, 23, 22, 2, 2, '#E2E8F0'); // dish receiver horn
  px(ctx, 24, 21, 1, 1, '#22D3EE');

  // Jagged Olive Camouflage Foliage Netting draped organically over both steel bunkers!
  const drawCamoNet = (nx: number, ny: number, nw: number, nh: number) => {
    for (let y = 0; y < nh; y++) {
      for (let x = 0; x < nw; x++) {
        if ((x + y) % 2 === 0 && hash(x * 11 + y * 23 + nx) > 0.22) {
          px(ctx, nx + x, ny + y, 1, 1, (x + y) % 4 === 0 ? '#14532D' : '#4D7C0F');
        }
      }
    }
  };
  drawCamoNet(36, 12, 16, 12);
  drawCamoNet(56, 20, 14, 11);
  drawCamoNet(44, 42, 14, 12);

  // Encroaching jungle palms softening the edges
  ctx.drawImage(palm, 2, 14, 34, 28);
  ctx.drawImage(palm, 116, 62, 36, 30);

  return c;
}

function buildRiverIslet(palm: HTMLCanvasElement): HTMLCanvasElement {
  const [c, ctx] = createCanvas(44, 52);
  pxCircle(ctx, 11, 13, 8, '#0E7490');
  pxCircle(ctx, 11, 13, 6, '#3F5243');
  pxCircle(ctx, 11, 13, 5, '#166534');
  ctx.drawImage(palm, 6, 8, 32, 26);
  return c;
}

// =========================================================================
// STAGE 2: AZURE ARCHIPELAGO — Organic Atolls & Dual Water-City Megastructures
// =========================================================================
function buildOceanTile(): HTMLCanvasElement {
  const tileW = PLAYFIELD_WIDTH;
  const tileH = 160;
  const [c, ctx] = createCanvas(tileW, tileH);

  ctx.fillStyle = '#08266B';
  ctx.fillRect(0, 0, tileW, tileH);

  for (let y = 0; y < tileH; y += 4) {
    const shade = Math.sin((y / tileH) * Math.PI * 6);
    ctx.fillStyle = shade > 0.3 ? '#0B328A' : shade < -0.3 ? '#07215E' : '#092B78';
    ctx.fillRect(0, y, tileW, 4);
  }

  for (let i = 0; i < 185; i++) {
    const wx = Math.floor(hash(i * 17 + 3) * (tileW - 20));
    const wy = Math.floor(hash(i * 29 + 11) * (tileH - 6));
    const len = 8 + Math.floor(hash(i * 41) * 18);
    ctx.fillStyle = i % 3 === 0 ? '#1D4ED8' : '#2563EB';
    ctx.fillRect(wx, wy, len, 2);
    if (i % 4 === 0) {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(wx + 2, wy, Math.max(4, Math.floor(len * 0.55)), 2);
    }
    if (i % 11 === 0) {
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(wx + 4, wy, 4, 2);
    }
  }

  return c;
}

// Organic Curved Tropical Atoll (ZERO square edges!)
function buildOrganicAtoll(
  variant: 'A' | 'B',
  tree: HTMLCanvasElement,
  palm: HTMLCanvasElement
): HTMLCanvasElement {
  const lw = variant === 'A' ? 92 : 66;
  const lh = variant === 'A' ? 68 : 54;
  const [c, ctx] = createCanvas(lw * 2, lh * 2);
  const cx = Math.floor(lw / 2);
  const cy = Math.floor(lh / 2);
  const seed = variant === 'A' ? 1.4 : 3.9;

  for (let y = 0; y < lh; y++) {
    for (let x = 0; x < lw; x++) {
      const dx = (x - cx) / (lw * 0.44);
      const dy = (y - cy) / (lh * 0.42);
      const ang = Math.atan2(dy, dx);
      const wave =
        Math.sin(ang * 2 + seed) * 0.14 +
        Math.cos(ang * 3 - seed * 1.5) * 0.11 +
        Math.sin(ang * 5 + seed) * 0.05;
      const dist = Math.hypot(dx, dy) + wave;

      if (dist > 1.0) continue;
      let col = '#0284C7'; // outer deep turquoise lagoon
      if (dist < 0.87) col = '#38BDF8'; // bright shallow reef
      if (dist < 0.76) col = '#E0F2FE'; // white foaming surf
      if (dist < 0.69) col = '#D97706'; // wet sand rim
      if (dist < 0.63) col = '#FACC15'; // sunlit golden beach
      if (dist < 0.48) col = '#14532D'; // dense tropical foliage base
      if (dist < 0.39) col = '#16A34A'; // lush emerald hillside
      if (variant === 'A' && dist < 0.22) col = '#475569'; // craggy volcanic peak
      if (variant === 'A' && dist < 0.13) col = '#94A3B8'; // sunlit cliff crest
      px(ctx, x, y, 1, 1, col);
    }
  }

  if (variant === 'A') {
    ctx.drawImage(tree, 46, 36, 40, 34);
    ctx.drawImage(tree, 94, 42, 38, 32);
    ctx.drawImage(palm, 64, 62, 36, 30);
    ctx.drawImage(palm, 96, 28, 32, 26);
    ctx.drawImage(palm, 38, 56, 32, 26);
  } else {
    ctx.drawImage(tree, 36, 26, 36, 30);
    ctx.drawImage(palm, 64, 38, 34, 28);
    ctx.drawImage(palm, 44, 52, 30, 24);
  }

  return c;
}

function drawCityCommonHelpers(ctx: CanvasRenderingContext2D) {
  const drawTower = (x: number, y: number, w: number, h: number, roof: string) => {
    px(ctx, x, y, w, h, '#0F172A');
    px(ctx, x + 1, y + 1, w - 2, h - 2, '#475569');
    px(ctx, x + 1, y + 1, w - 2, 3, roof);
    for (let wy = y + 5; wy < y + h - 2; wy += 3) {
      for (let wx = x + 2; wx < x + w - 2; wx += 3) {
        px(ctx, wx, wy, 2, 2, (wx + wy) % 2 === 0 ? '#38BDF8' : '#BAE6FD');
      }
    }
  };

  const drawCottage = (x: number, y: number, roofColor: string) => {
    px(ctx, x, y, 10, 9, '#0F172A');
    px(ctx, x + 1, y + 1, 8, 4, roofColor);
    px(ctx, x + 2, y + 1, 6, 2, '#FDBA74');
    px(ctx, x + 1, y + 5, 8, 3, '#FEF3C7');
    px(ctx, x + 3, y + 6, 2, 2, '#0EA5E9');
    px(ctx, x + 6, y + 6, 2, 2, '#334155');
  };

  const drawRadarTower = (x: number, y: number) => {
    px(ctx, x, y + 10, 10, 10, '#1E293B');
    px(ctx, x + 1, y + 11, 8, 8, '#64748B');
    px(ctx, x + 2, y + 5, 6, 12, '#334155');
    px(ctx, x + 3, y + 5, 4, 12, '#94A3B8');
    px(ctx, x + 4, y, 2, 6, '#CBD5E1');
    px(ctx, x + 4, y - 1, 2, 2, '#22D3EE');
    px(ctx, x + 2, y + 13, 6, 2, '#38BDF8');
  };

  const drawPierAndBoat = (x: number, y: number, boatRight: boolean) => {
    px(ctx, x, y, 14, 4, '#78350F');
    px(ctx, x, y + 1, 14, 2, '#B45309');
    for (let pxX = x + 1; pxX < x + 14; pxX += 3) {
      px(ctx, pxX, y, 1, 4, '#451A03');
    }
    const bx = boatRight ? x + 4 : x + 2;
    const by = y - 5;
    px(ctx, bx, by, 10, 4, '#0F172A');
    px(ctx, bx + 1, by + 1, 8, 2, '#F8FAFC');
    px(ctx, bx + 3, by + 1, 3, 2, '#38BDF8');
  };

  return { drawTower, drawCottage, drawRadarTower, drawPierAndBoat };
}

function buildWaterCityGate(): HTMLCanvasElement {
  // Full-width architectural Floating Water-City Hub matching sector2_ocean_city!
  const [c, ctx] = createCanvas(PLAYFIELD_WIDTH, 164);
  const { drawTower, drawCottage, drawRadarTower, drawPierAndBoat } = drawCityCommonHelpers(ctx);

  // Stepped seawall shadows
  px(ctx, 0, 16, 78, 62, 'rgba(3, 14, 46, 0.72)');
  px(ctx, 162, 16, 78, 62, 'rgba(3, 14, 46, 0.72)');
  pxOctagon(ctx, 120, 46, 26, 24, 7, 'rgba(3, 14, 46, 0.72)');
  px(ctx, 74, 42, 92, 14, 'rgba(3, 14, 46, 0.65)');

  // Left District (Angled waterfront seawall, Skyscrapers, Energy Dome, Holographic Billboard)
  px(ctx, 0, 10, 74, 62, '#1E293B');
  px(ctx, 0, 12, 72, 58, '#475569');
  px(ctx, 0, 14, 70, 54, '#334155');
  px(ctx, 2, 14, 66, 2, '#22D3EE');
  px(ctx, 2, 66, 66, 2, '#22D3EE');
  px(ctx, 66, 14, 2, 54, '#22D3EE');
  px(ctx, 6, 28, 56, 14, '#15803D');
  px(ctx, 8, 30, 10, 8, '#22C55E');
  px(ctx, 48, 30, 12, 10, '#22C55E');
  drawRadarTower(14, 6);
  // Glowing cyan digital harbor billboard
  px(ctx, 32, 12, 16, 12, '#064E3B');
  px(ctx, 33, 13, 14, 10, '#10B981');
  px(ctx, 35, 15, 10, 6, '#6EE7B7');
  // Cylindrical Energy Dome
  pxCircle(ctx, 27, 32, 7, '#0F172A');
  pxCircle(ctx, 27, 32, 6, '#0284C7');
  pxCircle(ctx, 26, 31, 4, '#38BDF8');
  pxCircle(ctx, 25, 30, 2, '#E0F2FE');
  drawTower(4, 22, 13, 24, '#94A3B8');
  drawTower(16, 46, 18, 18, '#CBD5E1');
  drawCottage(38, 46, '#DC2626');
  drawCottage(51, 46, '#EA580C');
  drawCottage(38, 56, '#0284C7');
  drawPierAndBoat(66, 22, true);
  drawPierAndBoat(62, 58, false);

  // Right District (Comms Spire + Terracotta Coastal Village)
  const rx = 166;
  px(ctx, rx, 10, 74, 62, '#1E293B');
  px(ctx, rx + 2, 12, 72, 58, '#475569');
  px(ctx, rx + 4, 14, 70, 54, '#334155');
  px(ctx, rx + 6, 14, 66, 2, '#22D3EE');
  px(ctx, rx + 6, 66, 66, 2, '#22D3EE');
  px(ctx, rx + 6, 14, 2, 54, '#22D3EE');
  px(ctx, rx + 12, 24, 58, 36, '#15803D');
  px(ctx, rx + 14, 26, 54, 32, '#166534');
  drawRadarTower(rx + 28, 4);
  drawTower(rx + 46, 12, 22, 14, '#94A3B8');
  drawTower(rx + 12, 12, 14, 14, '#CBD5E1');
  drawCottage(rx + 16, 28, '#EA580C');
  drawCottage(rx + 30, 28, '#DC2626');
  drawCottage(rx + 44, 28, '#0284C7');
  drawCottage(rx + 18, 42, '#DC2626');
  drawCottage(rx + 32, 42, '#EA580C');
  drawCottage(rx + 46, 42, '#DC2626');
  drawCottage(rx + 24, 54, '#0284C7');
  drawCottage(rx + 40, 54, '#EA580C');
  drawPierAndBoat(rx - 8, 20, false);
  drawPierAndBoat(rx - 6, 56, false);

  // Multi-Lane Cyan Suspension Sky-Bridge
  px(ctx, 68, 36, 104, 12, '#0F172A');
  px(ctx, 68, 37, 104, 10, '#475569');
  px(ctx, 68, 39, 104, 6, '#94A3B8');
  px(ctx, 68, 41, 104, 2, '#22D3EE');
  for (const pxCol of [78, 90, 148, 160]) {
    px(ctx, pxCol, 48, 4, 8, '#1E293B');
    px(ctx, pxCol + 1, 48, 2, 7, '#64748B');
    px(ctx, pxCol - 1, 55, 6, 1, '#BAE6FD');
  }

  // Central Octagonal Fortress Sea-Gate Island (chamfered octagonal hull!)
  pxOctagon(ctx, 120, 42, 24, 24, 7, '#0F172A');
  pxOctagon(ctx, 120, 42, 22, 22, 6, '#334155');
  pxOctagon(ctx, 120, 42, 20, 20, 6, '#64748B');
  px(ctx, 104, 22, 32, 2, '#22D3EE');
  px(ctx, 104, 60, 32, 2, '#22D3EE');
  px(ctx, 102, 26, 11, 24, '#1E293B');
  px(ctx, 103, 27, 9, 20, '#94A3B8');
  px(ctx, 105, 29, 5, 5, '#38BDF8');
  px(ctx, 127, 26, 11, 24, '#1E293B');
  px(ctx, 128, 27, 9, 20, '#94A3B8');
  px(ctx, 130, 29, 5, 5, '#38BDF8');
  px(ctx, 115, 24, 10, 34, '#0F172A');
  px(ctx, 117, 26, 6, 30, '#334155');
  px(ctx, 119, 28, 2, 26, '#38BDF8');
  px(ctx, 117, 44, 6, 6, '#EA580C');
  px(ctx, 118, 45, 4, 4, '#FDE047');

  return c;
}

// Second Water-City Variant: Naval Carrier Drydock & Twin Gantry Harbor
function buildWaterCityHarbor(): HTMLCanvasElement {
  const [c, ctx] = createCanvas(PLAYFIELD_WIDTH, 148);
  const { drawTower, drawCottage, drawRadarTower } = drawCityCommonHelpers(ctx);

  // Left Armored Drydock Pier + Moored Aircraft Carrier Silhouette!
  px(ctx, 0, 14, 108, 52, 'rgba(3, 14, 46, 0.65)');
  px(ctx, 0, 10, 62, 54, '#1E293B');
  px(ctx, 0, 12, 60, 50, '#475569');
  px(ctx, 2, 12, 56, 2, '#22D3EE');
  px(ctx, 56, 12, 2, 50, '#22D3EE');
  drawTower(6, 18, 18, 20, '#CBD5E1');
  drawCottage(28, 20, '#DC2626');
  drawCottage(41, 20, '#0284C7');
  drawRadarTower(32, 34);

  // Moored Naval Carrier moored next to dock with angled flight deck & foam rim!
  px(ctx, 64, 18, 44, 24, '#061533');
  px(ctx, 66, 20, 40, 20, '#334155');
  px(ctx, 68, 22, 36, 16, '#64748B');
  px(ctx, 70, 28, 32, 2, '#F8FAFC'); // runway center line
  px(ctx, 74, 24, 12, 1, '#FACC15'); // deck markings
  px(ctx, 90, 22, 8, 6, '#CBD5E1'); // carrier island bridge
  px(ctx, 92, 24, 4, 2, '#22D3EE');
  px(ctx, 64, 42, 44, 2, '#BAE6FD'); // sea foam around hull
  // Twin industrial orange harbor cranes reaching over carrier
  px(ctx, 54, 24, 16, 3, '#EA580C');
  px(ctx, 54, 34, 16, 3, '#EA580C');

  // Right Floating Helipad & Fuel Depot Atoll
  pxOctagon(ctx, 204, 38, 32, 24, 8, 'rgba(3, 14, 46, 0.65)');
  pxOctagon(ctx, 204, 36, 30, 22, 8, '#1E293B');
  pxOctagon(ctx, 204, 36, 28, 20, 7, '#475569');
  px(ctx, 182, 18, 44, 2, '#22D3EE');
  // Circular Helipad 'H' Landing Deck
  pxCircle(ctx, 194, 36, 11, '#1E293B');
  pxCircle(ctx, 194, 36, 10, '#334155');
  pxCircle(ctx, 194, 36, 9, '#FACC15', 8);
  px(ctx, 190, 32, 2, 9, '#F8FAFC');
  px(ctx, 196, 32, 2, 9, '#F8FAFC');
  px(ctx, 192, 36, 4, 2, '#F8FAFC');
  // Cylindrical cyan energy storage tanks
  pxCircle(ctx, 218, 28, 6, '#0284C7');
  pxCircle(ctx, 217, 27, 4, '#38BDF8');
  pxCircle(ctx, 218, 44, 6, '#0284C7');
  pxCircle(ctx, 217, 43, 4, '#38BDF8');

  return c;
}

// =========================================================================
// STAGE 3: ORBITAL ASTEROID BELT — Molten-Core Asteroids & Anchored Refinery
// =========================================================================
function buildMoltenAsteroid(size: number, seed: number): HTMLCanvasElement {
  const [c, ctx] = createCanvas(size * 2, size * 2);
  const mid = Math.floor(size / 2);
  const r = Math.floor(size * 0.42);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - mid;
      const dy = y - mid;
      const ang = Math.atan2(dy, dx);
      const bump = Math.sin(ang * 3 + seed) * 2.1 + Math.cos(ang * 5 - seed * 2) * 1.2;
      const dist = Math.hypot(dx, dy);
      if (dist > r + bump) continue;
      let col = '#2B1F2E';
      if (dist > r + bump - 1.3) {
        col = '#140C18';
      } else if (dx + dy < -r * 0.25) {
        col = '#5E475B';
      } else if (dx + dy < r * 0.3) {
        col = '#3E2D42';
      }
      px(ctx, x, y, 1, 1, col);
    }
  }

  // Deep craters + fiery molten magma fissures matching boss_hive_leviathan backdrop!
  px(ctx, mid - 4, mid - 3, 4, 3, '#19101E');
  px(ctx, mid + 2, mid + 2, 3, 3, '#19101E');
  // Glowing fiery magma crack snaking across rock face
  px(ctx, mid - 3, mid - 1, 5, 2, '#9A3412');
  px(ctx, mid - 2, mid, 4, 2, '#EA580C');
  px(ctx, mid - 1, mid, 2, 1, '#FACC15');
  px(ctx, mid + 2, mid - 2, 2, 3, '#EA580C');
  px(ctx, mid + 2, mid - 1, 1, 1, '#FEF08A');

  return c;
}

function buildAnchoredMiningStation(rock: HTMLCanvasElement): HTMLCanvasElement {
  // Logical 58x48 -> 116x96 orbital mining station clamped directly onto a glowing ore asteroid!
  const [c, ctx] = createCanvas(116, 96);
  // Draw anchored ore boulder beneath upper steel clamp
  ctx.drawImage(rock, 24, 22, 68, 68);

  // Heavy riveted girder clamps wrapping the asteroid
  px(ctx, 8, 16, 42, 5, '#0F172A');
  px(ctx, 9, 17, 40, 3, '#64748B');
  px(ctx, 26, 4, 6, 36, '#0F172A');
  px(ctx, 27, 5, 4, 34, '#64748B');

  // Dual blue photovoltaic solar arrays
  for (const sx of [2, 44]) {
    px(ctx, sx, 8, 12, 22, '#0F172A');
    px(ctx, sx + 1, 9, 10, 20, '#1D4ED8');
    for (let sy = 11; sy < 28; sy += 4) {
      px(ctx, sx + 1, sy, 10, 1, '#60A5FA');
    }
    px(ctx, sx + 5, 9, 1, 20, '#93C5FD');
  }

  // Central octagonal refinery drill turret & molten plasma laser cutting into rock
  pxOctagon(ctx, 29, 18, 9, 8, 3, '#0F172A');
  pxOctagon(ctx, 29, 18, 8, 7, 3, '#475569');
  pxOctagon(ctx, 29, 18, 5, 4, 1, '#F59E0B');
  px(ctx, 28, 17, 2, 2, '#FEF08A');
  // Glowing orange laser drill beam piercing into asteroid core
  px(ctx, 28, 25, 2, 9, '#F97316');
  px(ctx, 28, 26, 1, 7, '#FEF08A');

  return c;
}

// =========================================================================
// STAGE 4: PRISM NEBULA — Multi-Spire Crystal Clusters & Alien Warp Gates
// =========================================================================
function buildCrystalCluster(variant: 'cyan' | 'magenta'): HTMLCanvasElement {
  const [c, ctx] = createCanvas(92, 120);
  const dark = variant === 'cyan' ? '#0E4E64' : '#5B1169';
  const mid = variant === 'cyan' ? '#0891B2' : '#A21CAF';
  const hi = variant === 'cyan' ? '#22D3EE' : '#E879F9';
  const core = variant === 'cyan' ? '#CFFAFE' : '#FAE8FF';

  const drawSpire = (cx: number, topY: number, w: number, h: number) => {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx + w, topY + h * 0.36);
    ctx.lineTo(cx + w * 0.65, topY + h);
    ctx.lineTo(cx - w * 0.65, topY + h);
    ctx.lineTo(cx - w, topY + h * 0.36);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx, topY + h);
    ctx.lineTo(cx - w * 0.65, topY + h);
    ctx.lineTo(cx - w, topY + h * 0.36);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx + w * 0.42, topY + h * 0.36);
    ctx.lineTo(cx, topY + h * 0.86);
    ctx.lineTo(cx - w * 0.42, topY + h * 0.36);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = core;
    ctx.fillRect(Math.floor(cx - 2), Math.floor(topY + h * 0.2), 4, Math.floor(h * 0.45));
  };

  // Multi-spire floating crystal island (3 asymmetric beveled spires!)
  drawSpire(24, 38, 16, 66);
  drawSpire(68, 46, 15, 58);
  drawSpire(46, 8, 22, 102);

  return c;
}

function buildAlienWarpGate(): HTMLCanvasElement {
  // Concentric circular ancient space warp gate scrolling deep below Stage 4!
  const [c, ctx] = createCanvas(124, 124);
  const cx = 31;
  const cy = 31;
  pxCircle(ctx, cx, cy, 28, '#1E1B4B', 22);
  pxCircle(ctx, cx, cy, 26, '#3B0764', 24);
  pxCircle(ctx, cx, cy, 24, '#0891B2', 22);
  pxCircle(ctx, cx, cy, 20, 'rgba(192, 38, 211, 0.22)', 8);
  pxCircle(ctx, cx, cy, 12, 'rgba(34, 211, 238, 0.26)', 4);
  // 4 cardinal glowing rune pylons around the gate ring
  for (const [gx, gy] of [
    [cx, 4],
    [cx, 58],
    [4, cy],
    [58, cy],
  ]) {
    pxOctagon(ctx, gx, gy, 4, 4, 1, '#0F172A');
    pxOctagon(ctx, gx, gy, 3, 3, 1, '#64748B');
    px(ctx, gx - 1, gy - 1, 2, 2, '#E879F9');
  }
  return c;
}

function buildNebulaCloud(colorA: string, colorB: string): HTMLCanvasElement {
  const w = 240;
  const h = 136;
  const [c, ctx] = createCanvas(w, h);
  const cx = w / 2;
  const cy = h / 2;

  // Organic 16-bit Bayer-dithered cosmic nebula wisps (zero boxy edges!)
  for (let y = 0; y < h; y += 4) {
    for (let x = 0; x < w; x += 4) {
      const nx = (x - cx) / (w * 0.44);
      const ny = (y - cy) / (h * 0.42);
      const swirl = Math.sin(nx * 2.6 + ny * 1.4) * 0.2;
      const dist = Math.hypot(nx, ny) + swirl;
      if (dist > 1.0) continue;
      const dither = (x / 4 + y / 4) % 2 === 0 ? 0.12 : -0.08;
      if (dist + dither < 0.52) {
        ctx.fillStyle = colorB;
        ctx.fillRect(x, y, 4, 4);
      } else if (dist + dither < 0.88) {
        ctx.fillStyle = colorA;
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }
  return c;
}

// =========================================================================
// STAGE 5: ARMADA HEART — Colossal Alien Bio-Mechanical Trench Superstructures
// =========================================================================
function buildArmadaSuperstructure(flipX: boolean): HTMLCanvasElement {
  // Logical 76x112 -> 152x224 detailed alien dreadnought trench flank
  const [c, ctx] = createCanvas(152, 224);

  // Stepped irregular armored trench wall silhouette
  px(ctx, 0, 0, 70, 112, '#110821');
  px(ctx, 0, 4, 64, 104, '#1F113B');
  px(ctx, 4, 8, 56, 96, '#301C57');
  px(ctx, 4, 8, 56, 3, '#583396'); // beveled ridge highlight

  // Recessed armored deck panels & diagonal alien ribbing
  px(ctx, 0, 36, 64, 2, '#0B0516');
  px(ctx, 0, 76, 64, 2, '#0B0516');
  px(ctx, 32, 8, 2, 96, '#0B0516');

  // Glowing Crimson Plasma Reactor Cooling Vents
  for (const vy of [15, 49, 84]) {
    px(ctx, 8, vy, 20, 13, '#080312');
    for (let gy = vy + 2; gy < vy + 12; gy += 3) {
      px(ctx, 10, gy, 16, 2, '#E11D48');
      px(ctx, 12, gy, 10, 1, '#FDA4AF');
    }
  }

  // Illuminated Fighter Launch Hangar Bay with amber landing guide stripes
  px(ctx, 38, 14, 18, 18, '#090414');
  px(ctx, 40, 16, 14, 14, '#4C1D95');
  px(ctx, 42, 18, 10, 10, '#A855F7');
  px(ctx, 44, 20, 6, 6, '#F5D0FE');
  px(ctx, 39, 15, 2, 16, '#F59E0B');

  // Octagonal Triple-Barrel Defense Turret Emplacement on Mid-Deck
  pxOctagon(ctx, 46, 56, 9, 9, 3, '#0D061A');
  pxOctagon(ctx, 46, 56, 8, 8, 3, '#475569');
  pxOctagon(ctx, 46, 56, 5, 5, 2, '#94A3B8');
  px(ctx, 44, 54, 4, 4, '#C026D3');
  px(ctx, 52, 53, 10, 2, '#CBD5E1');
  px(ctx, 52, 57, 10, 2, '#CBD5E1');

  // Glowing Bio-Mechanical Violet Energy Vein + Armored Conduit Spine along trench cliff!
  px(ctx, 58, 4, 6, 104, '#334155');
  px(ctx, 60, 4, 2, 104, '#64748B');
  for (let ry = 10; ry < 106; ry += 12) {
    px(ctx, 56, ry, 10, 3, '#1E293B');
    px(ctx, 59, ry + 1, 4, 1, ry % 24 === 10 ? '#F43F5E' : '#E879F9');
  }

  // Golden Royal Crest Trim Plates foreshadowing Vespera Hive!
  px(ctx, 38, 84, 16, 14, '#78350F');
  px(ctx, 40, 86, 12, 10, '#D97706');
  px(ctx, 42, 88, 8, 6, '#FACC15');
  px(ctx, 44, 90, 4, 2, '#FEF08A');

  if (!flipX) return c;
  const [flipped, fctx] = createCanvas(152, 224);
  fctx.translate(152, 0);
  fctx.scale(-1, 1);
  fctx.drawImage(c, 0, 0);
  return flipped;
}

function getBiomeProps(): BiomePropsCache {
  if (propsCache) return propsCache;

  const tree0 = makeGridSprite(
    CANOPY_CLUSTER_GRID,
    { D: '#061F13', M: '#0E4C2B', H: '#15803D', L: '#4ADE80' },
    3
  );
  const tree1 = makeGridSprite(
    CANOPY_CLUSTER_GRID,
    { D: '#07241A', M: '#0F523B', H: '#0F766E', L: '#34D399' },
    3
  );
  const palmA = makeGridSprite(
    PALM_STAR_GRID,
    { D: '#072615', M: '#156031', H: '#22C55E', L: '#86EFAC' },
    2
  );
  const palmB = makeGridSprite(
    PALM_STAR_GRID,
    { D: '#082E1C', M: '#166534', H: '#4ADE80', L: '#BBF7D0' },
    2
  );

  const trees = [tree0, tree1, palmA, palmB];
  const bgAsteroids = [
    buildMoltenAsteroid(28, 1.2),
    buildMoltenAsteroid(36, 2.7),
    buildMoltenAsteroid(22, 4.1),
  ];

  propsCache = {
    jungleCanopyTile: buildJungleCanopyTile(trees),
    trees,
    jungleZiggurat: buildJungleZiggurat(tree0, palmA),
    jungleAqueduct: buildJungleAqueduct(palmB),
    jungleObservatory: buildJungleObservatory(palmA),
    jungleOutpost: buildJungleOutpost(palmB),
    riverIslet: buildRiverIslet(palmA),
    oceanTile: buildOceanTile(),
    islandAtollA: buildOrganicAtoll('A', tree0, palmA),
    islandAtollB: buildOrganicAtoll('B', tree1, palmB),
    waterCityGate: buildWaterCityGate(),
    waterCityHarbor: buildWaterCityHarbor(),
    bgAsteroids,
    miningStation: buildAnchoredMiningStation(bgAsteroids[1]),
    crystalClusters: [buildCrystalCluster('cyan'), buildCrystalCluster('magenta')],
    warpGate: buildAlienWarpGate(),
    nebulaCloudPink: buildNebulaCloud('rgba(192, 38, 211, 0.14)', 'rgba(232, 121, 249, 0.10)'),
    nebulaCloudCyan: buildNebulaCloud('rgba(6, 182, 212, 0.14)', 'rgba(56, 189, 248, 0.10)'),
    armadaLeft: buildArmadaSuperstructure(false),
    armadaRight: buildArmadaSuperstructure(true),
  };
  return propsCache;
}

export function renderBiomeBackground(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId,
  scrollDist: number,
  time: number
): void {
  if (biome === 'jungle') {
    drawJungleBiome(ctx, scrollDist, time);
  } else if (biome === 'sea') {
    drawSeaWaterCityBiome(ctx, scrollDist, time);
  } else if (biome === 'asteroid') {
    drawAsteroidBiome(ctx, scrollDist, time);
  } else if (biome === 'nebula') {
    drawNebulaBiome(ctx, scrollDist, time);
  } else {
    drawArmadaBiome(ctx, scrollDist, time);
  }
}

function getJungleRiverCenter(worldRow: number): number {
  return (
    PLAYFIELD_WIDTH * 0.5 +
    Math.sin(worldRow * 0.085) * 68 +
    Math.cos(worldRow * 0.042) * 24
  );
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

    // Fast opaque blit for the lower body + alpha-blended 84px top seam, both viewport-clipped
    drawClippedBand(ctx, flip ? tile.featherFlipped : tile.feather, screenY);
    drawClippedBand(ctx, flip ? tile.bodyFlipped : tile.body, screenY + tile.featherHeight);
  }
}

function drawJungleBiome(ctx: CanvasRenderingContext2D, scrollDist: number, time: number): void {
  const art = getArtAssets();
  const readyJungle = collectReadyTiles(art.jungleTiles);
  if (art.jungleFiller || readyJungle.length > 0) {
    drawPacedBiomeStrip(ctx, readyJungle, art.jungleFiller, JUNGLE_TILE_HEIGHT, scrollDist);

    // Live 16-bit sunlit canopy motes & shimmering rainforest fireflies for parallax depth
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

  const props = getBiomeProps();

  // 1. Seamless dense rainforest canopy carpet
  const tileH = props.jungleCanopyTile.height;
  const offset = wrapIdx(Math.floor(scrollDist), tileH);
  for (let y = offset - tileH; y < PLAYFIELD_HEIGHT; y += tileH) {
    ctx.drawImage(props.jungleCanopyTile, 0, y);
  }

  // 2. Winding emerald-teal river with mossy stone banks & animated waterfalls
  const step = 16;
  const startRow = Math.floor(scrollDist / step) - 2;
  const numRows = Math.ceil(PLAYFIELD_HEIGHT / step) + 5;

  for (let i = 0; i < numRows; i++) {
    const worldRow = startRow + i;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (worldRow * step - scrollDist));
    const riverCenter = getJungleRiverCenter(worldRow);
    const riverHalfW = 52 + Math.sin(worldRow * 0.14) * 10;

    ctx.fillStyle = '#051A10';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW - 14), screenY, Math.floor((riverHalfW + 14) * 2), step + 2);
    ctx.fillStyle = '#364A3B';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW - 9), screenY, Math.floor((riverHalfW + 9) * 2), step + 2);
    ctx.fillStyle = '#526B56';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW - 6), screenY, 5, step + 2);
    ctx.fillRect(Math.floor(riverCenter + riverHalfW + 1), screenY, 5, step + 2);

    ctx.fillStyle = '#0A4B63';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW), screenY, Math.floor(riverHalfW * 2), step + 2);
    ctx.fillStyle = '#11708C';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW * 0.72), screenY, Math.floor(riverHalfW * 1.44), step + 2);
    ctx.fillStyle = '#1893AB';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW * 0.36), screenY, Math.floor(riverHalfW * 0.72), step + 2);

    if (wrapIdx(worldRow, 28) === 0) {
      const wfX = Math.floor(riverCenter - riverHalfW + 4);
      const wfW = Math.floor(riverHalfW * 2 - 8);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(wfX, screenY - 8, wfW, 24);
      ctx.fillStyle = '#BAE6FD';
      for (let s = 0; s < wfW - 8; s += 10) {
        const drop = (Math.floor(time * 12) + s) % 6;
        ctx.fillRect(wfX + 4 + s, screenY - 6 + drop, 6, 16);
      }
      ctx.fillStyle = Math.floor(time * 9) % 2 === 0 ? '#FFFFFF' : '#E0F2FE';
      ctx.fillRect(wfX + 6, screenY + 12, wfW - 12, 6);
      ctx.fillRect(wfX + 14, screenY + 18, wfW - 28, 3);
    } else if (wrapIdx(worldRow, 3) === 0) {
      const shimmer = Math.sin(time * 3.2 + worldRow) * 5;
      ctx.fillStyle = '#67E8F9';
      ctx.fillRect(Math.floor(riverCenter - 16 + shimmer), screenY + 5, 14, 2);
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(Math.floor(riverCenter + 10 - shimmer), screenY + 10, 8, 2);
    }
  }

  // 3. Cycle through ALL FOUR GDD Jungle Landmarks organically embedded into terrain & river!
  const landmarkSpacing = 240;
  const firstLandmark = Math.floor(scrollDist / landmarkSpacing) - 1;
  for (let idx = firstLandmark; idx <= firstLandmark + 4; idx++) {
    const worldY = idx * landmarkSpacing + 115;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (worldY - scrollDist));
    if (screenY < -170 || screenY > PLAYFIELD_HEIGHT + 170) continue;

    const kind = wrapIdx(idx, 4);
    const riverRow = worldY / step;
    const riverCenter = getJungleRiverCenter(riverRow);

    if (kind === 0) {
      // Landmark 1: Overgrown Stepped Ziggurat nestled along the wide bank
      const onLeft = riverCenter > PLAYFIELD_WIDTH * 0.48;
      const rx = onLeft ? 8 : PLAYFIELD_WIDTH - props.jungleZiggurat.width - 8;
      ctx.drawImage(props.jungleZiggurat, rx, screenY - 72);
    } else if (kind === 1) {
      // Landmark 2: Broken Stone Aqueduct & River Gatehouse spanning STRAIGHT across the river!
      const ax = Math.max(
        -12,
        Math.min(
          PLAYFIELD_WIDTH - props.jungleAqueduct.width + 12,
          Math.floor(riverCenter - props.jungleAqueduct.width / 2)
        )
      );
      ctx.drawImage(props.jungleAqueduct, ax, screenY - 62);
    } else if (kind === 2) {
      // Landmark 3: Circular Sun-Dial Observatory with golden mosaic
      const onLeft = riverCenter >= PLAYFIELD_WIDTH * 0.5;
      const rx = onLeft ? 6 : PLAYFIELD_WIDTH - props.jungleObservatory.width - 6;
      ctx.drawImage(props.jungleObservatory, rx, screenY - 74);
      ctx.drawImage(props.riverIslet, Math.floor(riverCenter - 22), screenY + 18);
    } else {
      // Landmark 4: Camouflaged Jungle Bunker Complex with cyan conduits & radar
      const onLeft = riverCenter > PLAYFIELD_WIDTH * 0.5;
      const rx = onLeft ? 6 : PLAYFIELD_WIDTH - props.jungleOutpost.width - 6;
      ctx.drawImage(props.jungleOutpost, rx, screenY - 70);
    }
  }

  // 4. Overhanging riverbank palm crowns for lush multi-layer parallax depth
  const palmStep = 76;
  const firstPalm = Math.floor(scrollDist / palmStep) - 1;
  const palmRows = Math.ceil(PLAYFIELD_HEIGHT / palmStep) + 4;
  for (let i = 0; i < palmRows; i++) {
    const row = firstPalm + i;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (row * palmStep - scrollDist));
    const riverRow = (row * palmStep) / step;
    const riverCenter = getJungleRiverCenter(riverRow);
    const riverHalfW = 52 + Math.sin(riverRow * 0.14) * 10;

    const pLeft = props.trees[2 + wrapIdx(row, 2)];
    const pRight = props.trees[2 + wrapIdx(row + 1, 2)];
    ctx.drawImage(pLeft, Math.floor(riverCenter - riverHalfW - pLeft.width + 6), screenY);
    ctx.drawImage(pRight, Math.floor(riverCenter + riverHalfW - 6), screenY + 14);
  }
}

function drawSeaWaterCityBiome(ctx: CanvasRenderingContext2D, scrollDist: number, time: number): void {
  const art = getArtAssets();
  const readySea = collectReadyTiles(art.seaTiles);
  if (art.seaFiller || readySea.length > 0) {
    drawPacedBiomeStrip(ctx, readySea, art.seaFiller, BIOME_TILE_HEIGHT, scrollDist);

    // Animated sunlit sparkling ocean glints (2 fillStyle batches instead of per-glint churn)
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

  const props = getBiomeProps();

  const tileH = props.oceanTile.height;
  const offset = wrapIdx(Math.floor(scrollDist), tileH);
  for (let y = offset - tileH; y < PLAYFIELD_HEIGHT; y += tileH) {
    ctx.drawImage(props.oceanTile, 0, y);
  }

  for (let i = 0; i < 16; i++) {
    const sx = Math.floor(
      (hash(i * 19 + 5) * PLAYFIELD_WIDTH + Math.sin(time * 1.6 + i) * 8 + PLAYFIELD_WIDTH) %
        PLAYFIELD_WIDTH
    );
    const sy = Math.floor((hash(i * 37 + 9) * PLAYFIELD_HEIGHT + scrollDist) % PLAYFIELD_HEIGHT);
    ctx.fillStyle = Math.floor(time * 5 + i) % 2 === 0 ? '#BAE6FD' : '#38BDF8';
    ctx.fillRect(sx, sy, 6, 2);
  }

  // Cycle cleanly across Water-City Sea-Gate -> Organic Tropical Atolls -> Naval Carrier Harbor!
  const featureStep = 280;
  const firstFeature = Math.floor(scrollDist / featureStep) - 1;
  for (let idx = firstFeature; idx <= firstFeature + 4; idx++) {
    const worldY = idx * featureStep + 140;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (worldY - scrollDist));
    if (screenY < -180 || screenY > PLAYFIELD_HEIGHT + 180) continue;

    const kind = wrapIdx(idx, 3);
    if (kind === 0) {
      ctx.drawImage(props.waterCityGate, 0, screenY - 82);
    } else if (kind === 1) {
      const leftA = wrapIdx(idx, 2) === 0;
      const ax = leftA ? 4 : PLAYFIELD_WIDTH - props.islandAtollA.width - 4;
      const bx = leftA ? PLAYFIELD_WIDTH - props.islandAtollB.width - 10 : 10;
      ctx.drawImage(props.islandAtollA, ax, screenY - 68);
      ctx.drawImage(props.islandAtollB, bx, screenY + 12);
    } else {
      ctx.drawImage(props.waterCityHarbor, 0, screenY - 74);
    }
  }
}

function drawAsteroidBiome(ctx: CanvasRenderingContext2D, scrollDist: number, time: number): void {
  const art = getArtAssets();
  if (art.asteroidFiller || art.asteroidTile) {
    readyTilesScratch.length = 0;
    if (art.asteroidTile) readyTilesScratch.push(art.asteroidTile);
    drawPacedBiomeStrip(
      ctx,
      readyTilesScratch,
      art.asteroidFiller,
      BIOME_TILE_HEIGHT,
      scrollDist * 0.78
    );
    drawStarfield(ctx, scrollDist, time, 1.15);
    return;
  }

  const props = getBiomeProps();

  ctx.fillStyle = '#0D091D';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

  // Subtle dithered nebula glow bands in deep space
  for (let n = 0; n < 3; n++) {
    const ny = ((scrollDist * 0.24 + n * 240) % (PLAYFIELD_HEIGHT + 180)) - 90;
    const nx = Math.floor(PLAYFIELD_WIDTH * 0.5 + Math.sin(n * 2.3) * 110);
    ctx.drawImage(
      n % 2 === 0 ? props.nebulaCloudPink : props.nebulaCloudCyan,
      Math.floor(nx - 120),
      Math.floor(ny - 68)
    );
  }

  drawStarfield(ctx, scrollDist, time, 1.0);

  // Parallax Molten-Core Cratered Asteroids
  for (let i = 0; i < 9; i++) {
    const spr = props.bgAsteroids[wrapIdx(i, props.bgAsteroids.length)];
    const ry = ((scrollDist * 0.42 + i * 112) % (PLAYFIELD_HEIGHT + 100)) - 50;
    const rx = Math.floor(hash(i * 31 + 5) * (PLAYFIELD_WIDTH - 64) + 32);
    ctx.drawImage(spr, Math.floor(rx - spr.width / 2), Math.floor(ry - spr.height / 2));
  }

  // Anchored Orbital Mining Stations clamped directly onto cracked ore asteroids
  const rigStep = 330;
  const firstRig = Math.floor((scrollDist * 0.55) / rigStep) - 1;
  for (let idx = firstRig; idx <= firstRig + 3; idx++) {
    const worldY = idx * rigStep + 140;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (worldY - scrollDist * 0.55));
    if (screenY < -110 || screenY > PLAYFIELD_HEIGHT + 110) continue;
    const onLeft = wrapIdx(idx, 2) === 0;
    const rx = onLeft ? 16 : PLAYFIELD_WIDTH - props.miningStation.width - 16;
    ctx.drawImage(props.miningStation, rx, screenY);
    if (Math.floor(time * 4 + idx) % 2 === 0) {
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(rx + 56, screenY + 8, 4, 4);
    }
  }
}

function drawNebulaBiome(ctx: CanvasRenderingContext2D, scrollDist: number, time: number): void {
  const art = getArtAssets();
  if (art.nebulaFiller || art.nebulaTile) {
    readyTilesScratch.length = 0;
    if (art.nebulaTile) readyTilesScratch.push(art.nebulaTile);
    drawPacedBiomeStrip(
      ctx,
      readyTilesScratch,
      art.nebulaFiller,
      BIOME_TILE_HEIGHT,
      scrollDist * 0.75
    );
    drawStarfield(ctx, scrollDist, time, 1.35);
    return;
  }

  const props = getBiomeProps();

  ctx.fillStyle = '#07081C';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

  // Luminous Bayer-dithered nebula clouds
  for (let n = 0; n < 6; n++) {
    const cloud = n % 2 === 0 ? props.nebulaCloudPink : props.nebulaCloudCyan;
    const ny = ((scrollDist * 0.32 + n * 145) % (PLAYFIELD_HEIGHT + 180)) - 90;
    const nx = Math.floor(PLAYFIELD_WIDTH * 0.5 + Math.sin(n * 1.9 + time * 0.18) * 140);
    ctx.drawImage(cloud, Math.floor(nx - cloud.width / 2), Math.floor(ny - cloud.height / 2));
  }

  drawStarfield(ctx, scrollDist, time, 1.35);

  // Ancient Alien Warp Gate Rings & Multi-Spire Crystal Monolith Islands
  const spireStep = 260;
  const firstSpire = Math.floor((scrollDist * 0.5) / spireStep) - 1;
  for (let idx = firstSpire; idx <= firstSpire + 4; idx++) {
    const worldY = idx * spireStep + 110;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (worldY - scrollDist * 0.5));
    if (screenY < -140 || screenY > PLAYFIELD_HEIGHT + 140) continue;

    if (wrapIdx(idx, 3) === 1) {
      // Glowing Alien Warp Gate centered along the star corridor!
      ctx.drawImage(
        props.warpGate,
        Math.floor(PLAYFIELD_WIDTH / 2 - props.warpGate.width / 2),
        screenY - 20
      );
    } else {
      const spr = props.crystalClusters[wrapIdx(idx, props.crystalClusters.length)];
      const onLeft = wrapIdx(idx, 2) === 0;
      const sx = onLeft
        ? 10 + Math.floor(hash(idx * 11) * 34)
        : PLAYFIELD_WIDTH - spr.width - 10 - Math.floor(hash(idx * 11) * 34);
      ctx.drawImage(spr, sx, screenY);
    }
  }
}

function drawArmadaBiome(ctx: CanvasRenderingContext2D, scrollDist: number, time: number): void {
  const art = getArtAssets();
  if (art.armadaFiller || art.armadaTile) {
    readyTilesScratch.length = 0;
    if (art.armadaTile) readyTilesScratch.push(art.armadaTile);
    drawPacedBiomeStrip(
      ctx,
      readyTilesScratch,
      art.armadaFiller,
      BIOME_TILE_HEIGHT,
      scrollDist * 0.78
    );
    drawStarfield(ctx, scrollDist, time, 1.45);
    return;
  }

  const props = getBiomeProps();

  ctx.fillStyle = '#0D061A';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

  ctx.fillStyle = 'rgba(225, 29, 72, 0.08)';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, 180);
  ctx.fillStyle = 'rgba(147, 51, 234, 0.09)';
  ctx.fillRect(0, 220, PLAYFIELD_WIDTH, 220);

  drawStarfield(ctx, scrollDist, time, 1.5);

  // Deep lower-altitude mothership trench girders spanning the dark chasm
  const bridgeStep = 140;
  const firstBridge = Math.floor((scrollDist * 0.32) / bridgeStep) - 1;
  for (let idx = firstBridge; idx <= firstBridge + 6; idx++) {
    const by = Math.floor(PLAYFIELD_HEIGHT - (idx * bridgeStep - scrollDist * 0.32));
    if (by < -40 || by > PLAYFIELD_HEIGHT + 40) continue;
    ctx.fillStyle = '#150B29';
    ctx.fillRect(136, by, PLAYFIELD_WIDTH - 272, 22);
    ctx.fillStyle = '#231342';
    ctx.fillRect(142, by + 4, PLAYFIELD_WIDTH - 284, 14);
    ctx.fillStyle = '#3B1E6E';
    ctx.fillRect(142, by + 4, PLAYFIELD_WIDTH - 284, 2);
    ctx.fillStyle = wrapIdx(idx, 2) === 0 ? '#9F1239' : '#6B21A8';
    for (let gx = 162; gx < PLAYFIELD_WIDTH - 168; gx += 28) {
      ctx.fillRect(gx, by + 9, 14, 4);
    }
  }

  // Seamless colossal alien mothership trench superstructures flanking both sides
  const plateH = props.armadaLeft.height;
  const offset = wrapIdx(Math.floor(scrollDist * 0.55), plateH);
  for (let y = offset - plateH; y < PLAYFIELD_HEIGHT; y += plateH) {
    ctx.drawImage(props.armadaLeft, 0, y);
    ctx.drawImage(props.armadaRight, PLAYFIELD_WIDTH - props.armadaRight.width, y);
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
