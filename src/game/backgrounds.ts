import { PLAYFIELD_HEIGHT, PLAYFIELD_WIDTH } from './constants';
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

// Crisp 2x2 pixel block helper for authentic 16-bit structures
function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x * 2, y * 2, w * 2, h * 2);
}

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  color: string;
  phase: number;
}

const STARS: Star[] = Array.from({ length: 92 }, (_, i) => {
  const layer = i % 3;
  const colors = ['#E2E8F0', '#93C5FD', '#FDE68A', '#F0ABFC', '#67E8F9'];
  return {
    x: Math.floor(hash(i + 1) * PLAYFIELD_WIDTH),
    y: Math.floor(hash(i + 101) * PLAYFIELD_HEIGHT),
    speed: layer === 0 ? 22 : layer === 1 ? 52 : 98,
    size: layer === 2 ? 2 : 1,
    color: colors[i % colors.length],
    phase: hash(i + 201) * Math.PI * 2,
  };
});

interface BiomePropsCache {
  // Stage 1: Emerald Jungle
  jungleCanopyTile: HTMLCanvasElement;
  trees: HTMLCanvasElement[];
  templeMain: HTMLCanvasElement;
  templeCourtyard: HTMLCanvasElement;
  riverIslet: HTMLCanvasElement;
  // Stage 2: Azure Archipelago & Floating Water-City
  oceanTile: HTMLCanvasElement;
  islandLarge: HTMLCanvasElement;
  islandSmall: HTMLCanvasElement;
  waterCity: HTMLCanvasElement;
  // Stage 3: Orbital Asteroid Belt
  bgAsteroids: HTMLCanvasElement[];
  miningRig: HTMLCanvasElement;
  // Stage 4: Prism Nebula
  crystalSpires: HTMLCanvasElement[];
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
// STAGE 1: EMERALD JUNGLE — Dense Canopy Tile, Mayan Temples & Courtyard
// =========================================================================
function buildJungleCanopyTile(trees: HTMLCanvasElement[]): HTMLCanvasElement {
  const tileW = PLAYFIELD_WIDTH;
  const tileH = 320;
  const [c, ctx] = createCanvas(tileW, tileH);

  // Rich forest floor base with pixel undergrowth texture
  ctx.fillStyle = '#072215';
  ctx.fillRect(0, 0, tileW, tileH);

  // Seamless dark-leaf under-canopy dither
  for (let y = 0; y < tileH; y += 8) {
    for (let x = 0; x < tileW; x += 8) {
      const r = hash(x * 13 + y * 37);
      if (r > 0.55) {
        ctx.fillStyle = r > 0.8 ? '#0E4226' : '#0B331E';
        ctx.fillRect(x, y, 8, 8);
      }
      if (r > 0.86) {
        ctx.fillStyle = '#156335';
        ctx.fillRect(x + 2, y + 2, 4, 4);
      }
    }
  }

  // Dense seamless layered tree canopy (wrapped vertically so tile repeats cleanly!)
  for (let i = 0; i < 150; i++) {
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

function buildMayanTempleMain(): HTMLCanvasElement {
  // Logical 54x48 -> 108x96 stepped Mayan pyramid with carved masonry, stairs & moss
  const [c, ctx] = createCanvas(108, 96);

  // Deep jungle cast shadow
  px(ctx, 4, 5, 48, 42, 'rgba(3, 14, 9, 0.72)');

  // Tier 1 (Base Platform)
  px(ctx, 2, 2, 46, 42, '#1E2922');
  px(ctx, 3, 3, 44, 40, '#47574B');
  px(ctx, 3, 3, 44, 3, '#6F8373'); // top sunlit stone bevel
  px(ctx, 3, 40, 44, 3, '#2F3D33'); // south cliff face shadow

  // Individual stone masonry seams on Tier 1
  for (let bx = 5; bx < 45; bx += 5) {
    px(ctx, bx, 3, 1, 40, '#2B382F');
  }
  for (let by = 7; by < 41; by += 4) {
    px(ctx, 3, by, 44, 1, '#2B382F');
  }

  // Tier 2 (Middle Stepped Pyramid)
  px(ctx, 8, 8, 34, 30, '#1E2922');
  px(ctx, 9, 9, 32, 28, '#5D7061');
  px(ctx, 9, 9, 32, 3, '#899E8D');
  px(ctx, 9, 34, 32, 3, '#3A4A3E');
  for (let bx = 11; bx < 40; bx += 5) {
    px(ctx, bx, 9, 1, 28, '#36453A');
  }
  for (let by = 13; by < 36; by += 4) {
    px(ctx, 9, by, 32, 1, '#36453A');
  }

  // Tier 3 (Upper Sanctuary)
  px(ctx, 14, 14, 22, 18, '#1C261F');
  px(ctx, 15, 15, 20, 16, '#748978');
  px(ctx, 15, 15, 20, 3, '#A6BAA8');
  px(ctx, 15, 28, 20, 3, '#455749');
  // Carved golden-moss roof crest
  px(ctx, 18, 17, 14, 7, '#8DA390');
  px(ctx, 20, 18, 10, 4, '#B9CCB9');
  // Dark carved temple entrance portal
  px(ctx, 21, 23, 8, 8, '#0D1711');
  px(ctx, 22, 24, 6, 7, '#18291F');
  px(ctx, 23, 25, 4, 4, '#070E0A');

  // Grand Central Stepped Stone Staircase descending southward
  px(ctx, 19, 31, 12, 13, '#253129');
  px(ctx, 20, 31, 10, 12, '#829785');
  for (let sy = 32; sy <= 42; sy += 2) {
    px(ctx, 20, sy, 10, 1, '#A9BDA9');
    px(ctx, 20, sy + 1, 10, 1, '#445548');
  }
  // Balustrade rails flanking stairs
  px(ctx, 18, 31, 2, 13, '#9EB3A0');
  px(ctx, 30, 31, 2, 13, '#9EB3A0');

  // Creeping jungle moss patches, vines & sunlit fern clusters draped over masonry
  const mossSpots = [
    [3, 4, 8, 5],
    [37, 5, 9, 6],
    [9, 25, 7, 6],
    [34, 27, 8, 7],
    [15, 14, 6, 4],
    [4, 34, 9, 6],
  ];
  for (const [mx, my, mw, mh] of mossSpots) {
    px(ctx, mx, my, mw, mh, '#14532D');
    px(ctx, mx + 1, my + 1, mw - 2, mh - 2, '#22C55E');
    px(ctx, mx + 2, my + 1, Math.max(2, mw - 5), 2, '#86EFAC');
  }

  return c;
}

function buildMayanCourtyard(): HTMLCanvasElement {
  // Logical 52x44 -> 104x88 ruined temple courtyard with broken pillars & altar
  const [c, ctx] = createCanvas(104, 88);

  px(ctx, 4, 4, 46, 38, 'rgba(3, 14, 9, 0.65)');
  // Flagstone plaza floor
  px(ctx, 2, 2, 44, 36, '#27352C');
  px(ctx, 3, 3, 42, 34, '#4B5D50');
  for (let y = 5; y < 35; y += 5) {
    px(ctx, 3, y, 42, 1, '#314036');
  }
  for (let x = 7; x < 43; x += 6) {
    px(ctx, x, 3, 1, 34, '#314036');
  }

  // Raised ruined perimeter stone walls with crumbled gaps
  px(ctx, 2, 2, 18, 5, '#7A8E7D');
  px(ctx, 2, 2, 18, 2, '#A3B8A5');
  px(ctx, 28, 2, 18, 5, '#7A8E7D');
  px(ctx, 28, 2, 18, 2, '#A3B8A5');
  px(ctx, 2, 2, 5, 22, '#697D6C');
  px(ctx, 41, 14, 5, 24, '#697D6C');
  px(ctx, 10, 33, 28, 5, '#697D6C');

  // Central carved sun altar
  px(ctx, 18, 13, 14, 14, '#243129');
  px(ctx, 19, 14, 12, 12, '#7D9280');
  px(ctx, 20, 15, 10, 10, '#A2B7A4');
  px(ctx, 22, 17, 6, 6, '#3B4D40');
  px(ctx, 23, 18, 4, 4, '#CA8A04'); // ancient gold inlay medallion!
  px(ctx, 24, 19, 2, 2, '#FEF08A');

  // Moss & fallen rubble blocks
  px(ctx, 32, 8, 5, 4, '#8A9F8D');
  px(ctx, 8, 26, 4, 4, '#8A9F8D');
  px(ctx, 4, 7, 8, 5, '#15803D');
  px(ctx, 5, 8, 5, 3, '#4ADE80');
  px(ctx, 35, 26, 9, 6, '#15803D');
  px(ctx, 37, 27, 5, 3, '#4ADE80');

  return c;
}

function buildRiverIslet(palm: HTMLCanvasElement): HTMLCanvasElement {
  const [c, ctx] = createCanvas(44, 52);
  px(ctx, 5, 5, 12, 16, '#0E7490');
  px(ctx, 6, 7, 10, 13, '#3F5243');
  px(ctx, 7, 8, 8, 11, '#166534');
  ctx.drawImage(palm, 6, 6, 32, 26);
  return c;
}

// =========================================================================
// STAGE 2: AZURE ARCHIPELAGO — Pixel-Wave Ocean, Islands & Water-City
// =========================================================================
function buildOceanTile(): HTMLCanvasElement {
  const tileW = PLAYFIELD_WIDTH;
  const tileH = 160;
  const [c, ctx] = createCanvas(tileW, tileH);

  ctx.fillStyle = '#08266B';
  ctx.fillRect(0, 0, tileW, tileH);

  // Horizontal undulating 16-bit water bands
  for (let y = 0; y < tileH; y += 4) {
    const shade = Math.sin((y / tileH) * Math.PI * 6);
    ctx.fillStyle = shade > 0.3 ? '#0B328A' : shade < -0.3 ? '#07215E' : '#092B78';
    ctx.fillRect(0, y, tileW, 4);
  }

  // Pixel-art sparkling sea ripples & foam flecks
  for (let i = 0; i < 180; i++) {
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

function buildTropicalIsland(large: boolean, tree: HTMLCanvasElement, palm: HTMLCanvasElement): HTMLCanvasElement {
  const lw = large ? 86 : 48;
  const lh = large ? 58 : 40;
  const [c, ctx] = createCanvas(lw * 2, lh * 2);

  // Outer turquoise shallow lagoon shelf
  px(ctx, 6, 8, lw - 12, lh - 16, '#0284C7');
  px(ctx, 12, 3, lw - 24, lh - 6, '#0284C7');
  // Mid bright cyan reef
  px(ctx, 9, 10, lw - 18, lh - 20, '#38BDF8');
  px(ctx, 15, 6, lw - 30, lh - 12, '#38BDF8');
  // White pixel foaming surf ring
  px(ctx, 12, 12, lw - 24, lh - 24, '#E0F2FE');
  px(ctx, 17, 9, lw - 34, lh - 18, '#E0F2FE');
  // Wet golden sand edge
  px(ctx, 14, 14, lw - 28, lh - 28, '#D97706');
  px(ctx, 19, 11, lw - 38, lh - 22, '#D97706');
  // Bright sunlit sand beach
  px(ctx, 16, 15, lw - 32, lh - 30, '#FACC15');
  px(ctx, 20, 13, lw - 40, lh - 26, '#FDE047');

  // Interior rocky highland & lush emerald forest hill
  px(ctx, 20, 17, lw - 40, lh - 34, '#14532D');
  px(ctx, 22, 18, lw - 44, lh - 36, '#16A34A');
  if (large) {
    // Craggy coastal cliff peak inside the large island
    px(ctx, 32, 18, 22, 14, '#475569');
    px(ctx, 34, 19, 16, 9, '#94A3B8');
    px(ctx, 36, 19, 8, 5, '#CBD5E1');
    // Dense palm & jungle canopy over the island
    ctx.drawImage(tree, 36, 26, 40, 34);
    ctx.drawImage(tree, 94, 30, 38, 32);
    ctx.drawImage(palm, 54, 48, 38, 30);
    ctx.drawImage(palm, 96, 18, 34, 28);
    ctx.drawImage(palm, 28, 44, 32, 26);
  } else {
    ctx.drawImage(tree, 28, 20, 34, 28);
    ctx.drawImage(palm, 40, 26, 32, 24);
  }

  return c;
}

function buildWaterCityHub(): HTMLCanvasElement {
  // Full-width architectural 16-bit Floating Water-City matching sector2_ocean_city concept!
  // Logical 240x82 -> 480x164 px
  const [c, ctx] = createCanvas(PLAYFIELD_WIDTH, 164);

  // Dark deep-water shadows under floating platforms & bridge
  px(ctx, 0, 16, 78, 62, 'rgba(3, 14, 46, 0.72)');
  px(ctx, 162, 16, 78, 62, 'rgba(3, 14, 46, 0.72)');
  px(ctx, 94, 22, 52, 48, 'rgba(3, 14, 46, 0.72)');
  px(ctx, 74, 42, 92, 14, 'rgba(3, 14, 46, 0.65)');

  // Helper to draw a futuristic glass tower with pixel window grid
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

  // Helper to draw a red/orange-roofed coastal town house (directly from the GDD!)
  const drawCottage = (x: number, y: number, roofColor: string) => {
    px(ctx, x, y, 10, 9, '#0F172A');
    px(ctx, x + 1, y + 1, 8, 4, roofColor);
    px(ctx, x + 2, y + 1, 6, 2, '#FDBA74');
    px(ctx, x + 1, y + 5, 8, 3, '#FEF3C7');
    px(ctx, x + 3, y + 6, 2, 2, '#0EA5E9');
    px(ctx, x + 6, y + 6, 2, 2, '#334155');
  };

  // Helper to draw a tall steel lattice radar/comms spire
  const drawRadarTower = (x: number, y: number) => {
    px(ctx, x, y + 10, 10, 10, '#1E293B');
    px(ctx, x + 1, y + 11, 8, 8, '#64748B');
    px(ctx, x + 2, y + 5, 6, 12, '#334155');
    px(ctx, x + 3, y + 5, 4, 12, '#94A3B8');
    px(ctx, x + 4, y, 2, 6, '#CBD5E1');
    px(ctx, x + 4, y - 1, 2, 2, '#22D3EE'); // cyan beacon tip
    px(ctx, x + 2, y + 13, 6, 2, '#38BDF8');
  };

  // Helper to draw a wooden harbor pier & moored patrol boat
  const drawPierAndBoat = (x: number, y: number, boatRight: boolean) => {
    px(ctx, x, y, 14, 4, '#78350F');
    px(ctx, x, y + 1, 14, 2, '#B45309');
    for (let pxX = x + 1; pxX < x + 14; pxX += 3) {
      px(ctx, pxX, y, 1, 4, '#451A03');
    }
    // Tiny moored white/blue harbor launch
    const bx = boatRight ? x + 4 : x + 2;
    const by = y - 5;
    px(ctx, bx, by, 10, 4, '#0F172A');
    px(ctx, bx + 1, by + 1, 8, 2, '#F8FAFC');
    px(ctx, bx + 3, by + 1, 3, 2, '#38BDF8');
  };

  // =============================================
  // LEFT WATER-CITY DISTRICT (Skyscrapers + Dome + Harbor)
  // =============================================
  px(ctx, 0, 10, 74, 62, '#1E293B'); // Outer seawall foundation
  px(ctx, 0, 12, 72, 58, '#475569'); // Concrete deck
  px(ctx, 0, 14, 70, 54, '#334155'); // Inner plaza deck
  // Glowing neon-cyan waterfront promenade ring
  px(ctx, 2, 14, 66, 2, '#22D3EE');
  px(ctx, 2, 66, 66, 2, '#22D3EE');
  px(ctx, 66, 14, 2, 54, '#22D3EE');
  // Green waterfront park strips
  px(ctx, 6, 28, 56, 14, '#15803D');
  px(ctx, 8, 30, 10, 8, '#22C55E');
  px(ctx, 48, 30, 12, 10, '#22C55E');
  // Left district structures
  drawRadarTower(14, 6);
  // Glowing cyan digital billboard screen on pier!
  px(ctx, 32, 12, 16, 12, '#064E3B');
  px(ctx, 33, 13, 14, 10, '#10B981');
  px(ctx, 35, 15, 10, 6, '#6EE7B7');
  // Cylindrical Energy Dome
  px(ctx, 20, 26, 14, 12, '#0F172A');
  px(ctx, 21, 27, 12, 10, '#0284C7');
  px(ctx, 23, 28, 8, 6, '#38BDF8');
  px(ctx, 25, 29, 4, 3, '#E0F2FE');
  // Skyscraper & coastal houses
  drawTower(4, 22, 13, 24, '#94A3B8');
  drawTower(16, 46, 18, 18, '#CBD5E1');
  drawCottage(38, 46, '#DC2626');
  drawCottage(51, 46, '#EA580C');
  drawCottage(38, 56, '#0284C7');
  // Wooden piers jutting out into the channel
  drawPierAndBoat(66, 22, true);
  drawPierAndBoat(62, 58, false);

  // =============================================
  // RIGHT WATER-CITY DISTRICT (Comms Spire + Red-Roof Coastal Town)
  // =============================================
  const rx = 166;
  px(ctx, rx, 10, 74, 62, '#1E293B');
  px(ctx, rx + 2, 12, 72, 58, '#475569');
  px(ctx, rx + 4, 14, 70, 54, '#334155');
  // Neon-cyan canal promenade
  px(ctx, rx + 6, 14, 66, 2, '#22D3EE');
  px(ctx, rx + 6, 66, 66, 2, '#22D3EE');
  px(ctx, rx + 6, 14, 2, 54, '#22D3EE');
  // Park greenery
  px(ctx, rx + 12, 24, 58, 36, '#15803D');
  px(ctx, rx + 14, 26, 54, 32, '#166534');
  // Right district structures
  drawRadarTower(rx + 28, 4);
  drawTower(rx + 46, 12, 22, 14, '#94A3B8');
  drawTower(rx + 12, 12, 14, 14, '#CBD5E1');
  // Cozy red/orange-roofed village blocks
  drawCottage(rx + 16, 28, '#EA580C');
  drawCottage(rx + 30, 28, '#DC2626');
  drawCottage(rx + 44, 28, '#0284C7');
  drawCottage(rx + 18, 42, '#DC2626');
  drawCottage(rx + 32, 42, '#EA580C');
  drawCottage(rx + 46, 42, '#DC2626');
  drawCottage(rx + 24, 54, '#0284C7');
  drawCottage(rx + 40, 54, '#EA580C');
  // Harbor piers
  drawPierAndBoat(rx - 8, 20, false);
  drawPierAndBoat(rx - 6, 56, false);

  // =============================================
  // MULTI-LANE CYAN SKY-BRIDGE & CENTRAL FORTRESS SEA-GATE
  // =============================================
  // Suspension bridge girders & deck spanning the ocean channel
  px(ctx, 68, 36, 104, 12, '#0F172A');
  px(ctx, 68, 37, 104, 10, '#475569');
  px(ctx, 68, 39, 104, 6, '#94A3B8');
  px(ctx, 68, 41, 104, 2, '#22D3EE'); // glowing center transit rail
  // Bridge support pillars descending into sea
  for (const pxCol of [78, 90, 148, 160]) {
    px(ctx, pxCol, 48, 4, 8, '#1E293B');
    px(ctx, pxCol + 1, 48, 2, 7, '#64748B');
    px(ctx, pxCol - 1, 55, 6, 1, '#BAE6FD'); // water foam around pillar base
  }

  // Central Octagonal Fortress Sea-Gate Island
  px(ctx, 96, 18, 48, 48, '#0F172A');
  px(ctx, 98, 20, 44, 44, '#334155');
  px(ctx, 100, 22, 40, 40, '#64748B');
  // Cyan perimeter energy trim
  px(ctx, 100, 22, 40, 2, '#22D3EE');
  px(ctx, 100, 60, 40, 2, '#22D3EE');
  // Armored twin fortress bastions flanking central launch runway
  px(ctx, 102, 26, 11, 24, '#1E293B');
  px(ctx, 103, 27, 9, 20, '#94A3B8');
  px(ctx, 105, 29, 5, 5, '#38BDF8');
  px(ctx, 127, 26, 11, 24, '#1E293B');
  px(ctx, 128, 27, 9, 20, '#94A3B8');
  px(ctx, 130, 29, 5, 5, '#38BDF8');
  // Central jet runway & orange beacon core
  px(ctx, 115, 24, 10, 34, '#0F172A');
  px(ctx, 117, 26, 6, 30, '#334155');
  px(ctx, 119, 28, 2, 26, '#38BDF8');
  px(ctx, 117, 44, 6, 6, '#EA580C');
  px(ctx, 118, 45, 4, 4, '#FDE047');

  return c;
}

// =========================================================================
// STAGE 3: ORBITAL ASTEROID BELT — Cratered Ore Asteroids & Mining Rig
// =========================================================================
function buildBgAsteroid(size: number, seed: number): HTMLCanvasElement {
  const [c, ctx] = createCanvas(size * 2, size * 2);
  const mid = Math.floor(size / 2);
  const r = Math.floor(size * 0.42);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - mid;
      const dy = y - mid;
      const ang = Math.atan2(dy, dx);
      const bump = Math.sin(ang * 3 + seed) * 1.8 + Math.cos(ang * 5 - seed * 2) * 1.1;
      const dist = Math.hypot(dx, dy);
      if (dist > r + bump) continue;
      let col = '#271E30';
      if (dist > r + bump - 1.3) {
        col = '#140E1C';
      } else if (dx + dy < -r * 0.25) {
        col = '#4C3D59';
      } else if (dx + dy < r * 0.3) {
        col = '#372B42';
      }
      px(ctx, x, y, 1, 1, col);
    }
  }

  // Deep craters & glowing molten amber ore veins
  const craters = [
    [mid - 3, mid - 2, 3],
    [mid + 2, mid + 2, 2],
    [mid + 3, mid - 3, 2],
  ];
  for (const [cx, cy, cr] of craters) {
    px(ctx, cx, cy, cr, cr, '#1A1324');
    px(ctx, cx, cy + cr - 1, cr, 1, '#584766');
  }
  // Glowing gold/amber ore crystal vein
  px(ctx, mid - 2, mid, 3, 2, '#B45309');
  px(ctx, mid - 1, mid, 2, 1, '#FBBF24');

  return c;
}

function buildMiningRig(): HTMLCanvasElement {
  // Logical 48x42 -> 96x84 orbital asteroid mining platform
  const [c, ctx] = createCanvas(96, 84);
  // Steel lattice girder arms
  px(ctx, 4, 18, 40, 6, '#1E293B');
  px(ctx, 5, 19, 38, 4, '#475569');
  px(ctx, 21, 4, 6, 34, '#1E293B');
  px(ctx, 22, 5, 4, 32, '#475569');

  // Dual blue photovoltaic solar wings
  for (const sx of [2, 34]) {
    px(ctx, sx, 10, 12, 22, '#0F172A');
    px(ctx, sx + 1, 11, 10, 20, '#1D4ED8');
    for (let sy = 13; sy < 30; sy += 4) {
      px(ctx, sx + 1, sy, 10, 1, '#60A5FA');
    }
    px(ctx, sx + 5, 11, 1, 20, '#93C5FD');
  }

  // Central armored refinery hub & molten ore vat
  px(ctx, 16, 12, 16, 18, '#0F172A');
  px(ctx, 17, 13, 14, 16, '#334155');
  px(ctx, 18, 14, 12, 6, '#64748B');
  px(ctx, 20, 16, 8, 8, '#92400E');
  px(ctx, 21, 17, 6, 6, '#F59E0B');
  px(ctx, 23, 19, 2, 2, '#FEF08A');

  // Top & bottom amber warning beacons
  px(ctx, 23, 4, 2, 2, '#F43F5E');
  px(ctx, 23, 36, 2, 2, '#38BDF8');

  return c;
}

// =========================================================================
// STAGE 4: PRISM NEBULA — Floating Crystal Monolith Spires & Nebula Clouds
// =========================================================================
function buildCrystalSpire(variant: 'cyan' | 'magenta'): HTMLCanvasElement {
  const [c, ctx] = createCanvas(72, 112);
  const dark = variant === 'cyan' ? '#0E4E64' : '#5B1169';
  const mid = variant === 'cyan' ? '#0891B2' : '#A21CAF';
  const hi = variant === 'cyan' ? '#22D3EE' : '#E879F9';
  const core = variant === 'cyan' ? '#CFFAFE' : '#FAE8FF';

  // Main beveled crystal monolith
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(36, 6);
  ctx.lineTo(58, 42);
  ctx.lineTo(48, 104);
  ctx.lineTo(24, 104);
  ctx.lineTo(14, 42);
  ctx.closePath();
  ctx.fill();

  // Left lit facet
  ctx.fillStyle = mid;
  ctx.beginPath();
  ctx.moveTo(36, 6);
  ctx.lineTo(36, 104);
  ctx.lineTo(24, 104);
  ctx.lineTo(14, 42);
  ctx.closePath();
  ctx.fill();

  // Specular ridge
  ctx.fillStyle = hi;
  ctx.beginPath();
  ctx.moveTo(36, 6);
  ctx.lineTo(44, 42);
  ctx.lineTo(36, 92);
  ctx.lineTo(26, 42);
  ctx.closePath();
  ctx.fill();

  // Luminous core vein
  ctx.fillStyle = core;
  ctx.fillRect(34, 26, 4, 44);

  // Floating side shard
  ctx.fillStyle = hi;
  ctx.beginPath();
  ctx.moveTo(62, 64);
  ctx.lineTo(68, 76);
  ctx.lineTo(62, 90);
  ctx.lineTo(56, 76);
  ctx.closePath();
  ctx.fill();

  return c;
}

function buildNebulaCloud(colorA: string, colorB: string): HTMLCanvasElement {
  const w = 220;
  const h = 120;
  const [c, ctx] = createCanvas(w, h);
  const cx = w / 2;
  const cy = h / 2;

  // Organic 16-bit Bayer-dithered pixel nebula cloud (zero boxy edges!)
  for (let y = 0; y < h; y += 4) {
    for (let x = 0; x < w; x += 4) {
      const nx = (x - cx) / (w * 0.44);
      const ny = (y - cy) / (h * 0.42);
      const swirl = Math.sin(nx * 2.6 + ny * 1.4) * 0.18;
      const dist = Math.hypot(nx, ny) + swirl;
      if (dist > 1.0) continue;
      const dither = ((x / 4 + y / 4) % 2 === 0 ? 0.12 : -0.08);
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
// STAGE 5: ARMADA HEART — Colossal Alien Mothership Trench Superstructure
// =========================================================================
function buildArmadaSuperstructure(flipX: boolean): HTMLCanvasElement {
  // Logical 74x110 -> 148x220 detailed riveted alien dreadnought trench flank
  const [c, ctx] = createCanvas(148, 220);

  // Main stepped dark-violet armored bulkhead
  px(ctx, 0, 0, 68, 110, '#120924');
  px(ctx, 0, 4, 62, 102, '#1E1138');
  px(ctx, 4, 8, 54, 94, '#2E1B52');
  px(ctx, 4, 8, 54, 3, '#4C2D82'); // top beveled rim

  // Recessed armored deck plates & panel lines
  px(ctx, 0, 36, 62, 2, '#0D061A');
  px(ctx, 0, 74, 62, 2, '#0D061A');
  px(ctx, 32, 8, 2, 94, '#0D061A');

  // Glowing crimson reactor cooling vents
  for (const vy of [16, 48, 82]) {
    px(ctx, 10, vy, 18, 12, '#090414');
    for (let gy = vy + 2; gy < vy + 11; gy += 3) {
      px(ctx, 12, gy, 14, 2, '#E11D48');
      px(ctx, 14, gy, 8, 1, '#FDA4AF');
    }
  }

  // Illuminated violet hangar bay & deck energy conduits
  px(ctx, 38, 16, 16, 16, '#0D061A');
  px(ctx, 40, 18, 12, 12, '#4C1D95');
  px(ctx, 42, 20, 8, 8, '#A855F7');
  px(ctx, 44, 22, 4, 4, '#F5D0FE');

  // Armored pipe conduits & rivets along trench edge
  px(ctx, 56, 6, 6, 98, '#334155');
  px(ctx, 58, 6, 2, 98, '#64748B');
  for (let ry = 10; ry < 104; ry += 12) {
    px(ctx, 54, ry, 10, 3, '#1E293B');
    px(ctx, 57, ry + 1, 4, 1, '#F43F5E');
  }

  // Secondary battery turret deck
  px(ctx, 38, 52, 14, 16, '#1E293B');
  px(ctx, 40, 54, 10, 12, '#475569');
  px(ctx, 42, 56, 6, 8, '#9333EA');
  px(ctx, 44, 58, 2, 4, '#E879F9');

  if (!flipX) return c;
  const [flipped, fctx] = createCanvas(148, 220);
  fctx.translate(148, 0);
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

  propsCache = {
    jungleCanopyTile: buildJungleCanopyTile(trees),
    trees,
    templeMain: buildMayanTempleMain(),
    templeCourtyard: buildMayanCourtyard(),
    riverIslet: buildRiverIslet(palmA),
    oceanTile: buildOceanTile(),
    islandLarge: buildTropicalIsland(true, tree0, palmA),
    islandSmall: buildTropicalIsland(false, tree1, palmB),
    waterCity: buildWaterCityHub(),
    bgAsteroids: [buildBgAsteroid(26, 1.2), buildBgAsteroid(34, 2.7), buildBgAsteroid(20, 4.1)],
    miningRig: buildMiningRig(),
    crystalSpires: [buildCrystalSpire('cyan'), buildCrystalSpire('magenta')],
    nebulaCloudPink: buildNebulaCloud('rgba(192, 38, 211, 0.12)', 'rgba(232, 121, 249, 0.08)'),
    nebulaCloudCyan: buildNebulaCloud('rgba(6, 182, 212, 0.12)', 'rgba(56, 189, 248, 0.08)'),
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

function drawJungleBiome(ctx: CanvasRenderingContext2D, scrollDist: number, time: number): void {
  const props = getBiomeProps();

  // 1. Dense seamless rainforest canopy carpet (zero flat dark gaps!)
  const tileH = props.jungleCanopyTile.height;
  const offset = wrapIdx(Math.floor(scrollDist), tileH);
  for (let y = offset - tileH; y < PLAYFIELD_HEIGHT; y += tileH) {
    ctx.drawImage(props.jungleCanopyTile, 0, y);
  }

  // 2. Winding emerald-teal river with rocky cliff overhangs & cascading waterfalls
  const step = 16;
  const startRow = Math.floor(scrollDist / step) - 2;
  const numRows = Math.ceil(PLAYFIELD_HEIGHT / step) + 5;

  for (let i = 0; i < numRows; i++) {
    const worldRow = startRow + i;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (worldRow * step - scrollDist));
    const riverCenter =
      PLAYFIELD_WIDTH * 0.5 +
      Math.sin(worldRow * 0.085) * 72 +
      Math.cos(worldRow * 0.042) * 26;
    const riverHalfW = 54 + Math.sin(worldRow * 0.14) * 11;

    // Rocky mossy river cliffs & drop shadow
    ctx.fillStyle = '#051A10';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW - 14), screenY, Math.floor((riverHalfW + 14) * 2), step + 2);
    ctx.fillStyle = '#364A3B';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW - 9), screenY, Math.floor((riverHalfW + 9) * 2), step + 2);
    ctx.fillStyle = '#526B56';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW - 6), screenY, 5, step + 2);
    ctx.fillRect(Math.floor(riverCenter + riverHalfW + 1), screenY, 5, step + 2);

    // Layered deep-to-bright teal river water
    ctx.fillStyle = '#0A4B63';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW), screenY, Math.floor(riverHalfW * 2), step + 2);
    ctx.fillStyle = '#11708C';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW * 0.72), screenY, Math.floor(riverHalfW * 1.44), step + 2);
    ctx.fillStyle = '#1893AB';
    ctx.fillRect(Math.floor(riverCenter - riverHalfW * 0.36), screenY, Math.floor(riverHalfW * 0.72), step + 2);

    // Cascading stepped waterfall with animated white foam & mist pool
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

  // 3. Detailed Carved Mayan Stone Temples & Ruined Courtyards along the jungle flanks!
  const ruinSpacing = 220;
  const firstRuin = Math.floor(scrollDist / ruinSpacing) - 1;
  for (let idx = firstRuin; idx <= firstRuin + 4; idx++) {
    const worldY = idx * ruinSpacing + 100;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (worldY - scrollDist));
    if (screenY < -115 || screenY > PLAYFIELD_HEIGHT + 115) continue;

    const onLeft = wrapIdx(idx, 2) === 0;
    const spr = wrapIdx(idx, 3) === 0 ? props.templeCourtyard : props.templeMain;
    const rx = onLeft
      ? 14 + Math.floor(hash(idx * 7) * 26)
      : PLAYFIELD_WIDTH - spr.width - 14 - Math.floor(hash(idx * 7) * 22);
    ctx.drawImage(spr, rx, screenY);

    // Occasional tiny mossy islet inside the river
    if (wrapIdx(idx, 2) === 1) {
      const riverRow = worldY / step;
      const riverCenter =
        PLAYFIELD_WIDTH * 0.5 +
        Math.sin(riverRow * 0.085) * 72 +
        Math.cos(riverRow * 0.042) * 26;
      ctx.drawImage(props.riverIslet, Math.floor(riverCenter - 22), screenY + 40);
    }
  }

  // 4. Foreground overhanging palm fronds along the riverbank for lush depth
  const palmStep = 72;
  const firstPalm = Math.floor(scrollDist / palmStep) - 1;
  const palmRows = Math.ceil(PLAYFIELD_HEIGHT / palmStep) + 4;
  for (let i = 0; i < palmRows; i++) {
    const row = firstPalm + i;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (row * palmStep - scrollDist));
    const riverRow = (row * palmStep) / step;
    const riverCenter =
      PLAYFIELD_WIDTH * 0.5 +
      Math.sin(riverRow * 0.085) * 72 +
      Math.cos(riverRow * 0.042) * 26;
    const riverHalfW = 54 + Math.sin(riverRow * 0.14) * 11;

    const pLeft = props.trees[2 + wrapIdx(row, 2)];
    const pRight = props.trees[2 + wrapIdx(row + 1, 2)];
    ctx.drawImage(pLeft, Math.floor(riverCenter - riverHalfW - pLeft.width + 6), screenY);
    ctx.drawImage(pRight, Math.floor(riverCenter + riverHalfW - 6), screenY + 14);
  }
}

function drawSeaWaterCityBiome(ctx: CanvasRenderingContext2D, scrollDist: number, time: number): void {
  const props = getBiomeProps();

  // 1. Seamless rippling 16-bit azure ocean carpet
  const tileH = props.oceanTile.height;
  const offset = wrapIdx(Math.floor(scrollDist), tileH);
  for (let y = offset - tileH; y < PLAYFIELD_HEIGHT; y += tileH) {
    ctx.drawImage(props.oceanTile, 0, y);
  }

  // Subtle animated sunlit sea sparkles
  for (let i = 0; i < 16; i++) {
    const sx = Math.floor((hash(i * 19 + 5) * PLAYFIELD_WIDTH + Math.sin(time * 1.6 + i) * 8 + PLAYFIELD_WIDTH) % PLAYFIELD_WIDTH);
    const sy = Math.floor((hash(i * 37 + 9) * PLAYFIELD_HEIGHT + scrollDist) % PLAYFIELD_HEIGHT);
    ctx.fillStyle = Math.floor(time * 5 + i) % 2 === 0 ? '#BAE6FD' : '#38BDF8';
    ctx.fillRect(sx, sy, 6, 2);
  }

  // 2. Architectural Floating Water-City Hubs & Sunlit Tropical Islands!
  const featureStep = 290;
  const firstFeature = Math.floor(scrollDist / featureStep) - 1;
  for (let idx = firstFeature; idx <= firstFeature + 4; idx++) {
    const worldY = idx * featureStep + 140;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (worldY - scrollDist));
    if (screenY < -180 || screenY > PLAYFIELD_HEIGHT + 180) continue;

    if (wrapIdx(idx, 2) === 0) {
      // Sprawling Floating Water-City megastructure with skyscrapers, coastal cottages, piers & sky-bridge
      ctx.drawImage(props.waterCity, 0, screenY - 82);
    } else {
      // Sunlit Tropical Archipelago pair (large island on one flank + small islet opposite)
      const leftLarge = wrapIdx(idx, 4) === 1;
      const lx = leftLarge ? 6 : PLAYFIELD_WIDTH - props.islandLarge.width - 6;
      const sx = leftLarge ? PLAYFIELD_WIDTH - props.islandSmall.width - 22 : 22;
      ctx.drawImage(props.islandLarge, lx, screenY - 58);
      ctx.drawImage(props.islandSmall, sx, screenY + 12);
    }
  }
}

function drawAsteroidBiome(ctx: CanvasRenderingContext2D, scrollDist: number, time: number): void {
  const props = getBiomeProps();

  ctx.fillStyle = '#0D0A1E';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

  const dustY = wrapIdx(Math.floor(scrollDist * 0.25), PLAYFIELD_HEIGHT);
  ctx.fillStyle = 'rgba(180, 83, 9, 0.09)';
  ctx.fillRect(0, dustY - 90, PLAYFIELD_WIDTH, 120);
  ctx.fillStyle = 'rgba(124, 58, 237, 0.09)';
  ctx.fillRect(0, ((dustY + 310) % PLAYFIELD_HEIGHT) - 70, PLAYFIELD_WIDTH, 130);

  drawStarfield(ctx, scrollDist, time, 1.0);

  // Detailed parallax cratered ore asteroids
  for (let i = 0; i < 9; i++) {
    const spr = props.bgAsteroids[wrapIdx(i, props.bgAsteroids.length)];
    const ry = ((scrollDist * 0.42 + i * 112) % (PLAYFIELD_HEIGHT + 100)) - 50;
    const rx = Math.floor(hash(i * 31 + 5) * (PLAYFIELD_WIDTH - 64) + 32);
    ctx.drawImage(spr, Math.floor(rx - spr.width / 2), Math.floor(ry - spr.height / 2));
  }

  // Orbital Mining Relay Platforms scrolling along deep space flanks
  const rigStep = 340;
  const firstRig = Math.floor((scrollDist * 0.55) / rigStep) - 1;
  for (let idx = firstRig; idx <= firstRig + 3; idx++) {
    const worldY = idx * rigStep + 140;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (worldY - scrollDist * 0.55));
    if (screenY < -100 || screenY > PLAYFIELD_HEIGHT + 100) continue;
    const onLeft = wrapIdx(idx, 2) === 0;
    const rx = onLeft ? 22 : PLAYFIELD_WIDTH - props.miningRig.width - 22;
    ctx.drawImage(props.miningRig, rx, screenY);
    // Blinking orbital beacon
    if (Math.floor(time * 4 + idx) % 2 === 0) {
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(rx + 46, screenY + 7, 4, 4);
    }
  }
}

function drawNebulaBiome(ctx: CanvasRenderingContext2D, scrollDist: number, time: number): void {
  const props = getBiomeProps();

  ctx.fillStyle = '#07081C';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

  // Luminous layered nebula clouds
  for (let n = 0; n < 6; n++) {
    const cloud = n % 2 === 0 ? props.nebulaCloudPink : props.nebulaCloudCyan;
    const ny = ((scrollDist * 0.32 + n * 145) % (PLAYFIELD_HEIGHT + 180)) - 90;
    const nx = Math.floor(PLAYFIELD_WIDTH * 0.5 + Math.sin(n * 1.9 + time * 0.18) * 140);
    ctx.drawImage(cloud, Math.floor(nx - cloud.width / 2), Math.floor(ny - cloud.height / 2));
  }

  drawStarfield(ctx, scrollDist, time, 1.35);

  // Drifting crystalline prism monolith spires
  const spireStep = 260;
  const firstSpire = Math.floor((scrollDist * 0.5) / spireStep) - 1;
  for (let idx = firstSpire; idx <= firstSpire + 4; idx++) {
    const worldY = idx * spireStep + 110;
    const screenY = Math.floor(PLAYFIELD_HEIGHT - (worldY - scrollDist * 0.5));
    if (screenY < -130 || screenY > PLAYFIELD_HEIGHT + 130) continue;
    const spr = props.crystalSpires[wrapIdx(idx, props.crystalSpires.length)];
    const onLeft = wrapIdx(idx, 2) === 0;
    const sx = onLeft
      ? 16 + Math.floor(hash(idx * 11) * 44)
      : PLAYFIELD_WIDTH - spr.width - 16 - Math.floor(hash(idx * 11) * 44);
    ctx.drawImage(spr, sx, screenY);
  }
}

function drawArmadaBiome(ctx: CanvasRenderingContext2D, scrollDist: number, time: number): void {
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
    // Faint glowing crimson core conduits along trench floor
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
  for (let i = 0; i < STARS.length; i++) {
    const s = STARS[i];
    const y = (s.y + scrollDist * (s.speed / 60) * speedMult) % PLAYFIELD_HEIGHT;
    const twinkle = Math.sin(time * 4 + s.phase) > 0.72;
    ctx.fillStyle = twinkle ? '#FFFFFF' : s.color;
    ctx.fillRect(s.x, Math.floor(y), s.size, s.size);
  }
}
