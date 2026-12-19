// High-detail 16-bit arcade pixel-art sprite cache matching the Game Design Document.
import type { WeaponId } from './types';

export interface PlayerShipFrames {
  center: HTMLCanvasElement;
  left: HTMLCanvasElement;
  right: HTMLCanvasElement;
}

export interface SpriteAtlas {
  playerCenter: HTMLCanvasElement;
  playerLeft: HTMLCanvasElement;
  playerRight: HTMLCanvasElement;
  playerByWeapon: Record<WeaponId, PlayerShipFrames>;
  wingman: HTMLCanvasElement;
  scout: HTMLCanvasElement;
  viper: HTMLCanvasElement;
  jungleTurretBase: HTMLCanvasElement;
  jungleTurretHead: HTMLCanvasElement;
  navalShip: HTMLCanvasElement;
  waterPylon: HTMLCanvasElement;
  gunship: HTMLCanvasElement;
  escort: HTMLCanvasElement;
  mineLayer: HTMLCanvasElement;
  freighter: HTMLCanvasElement;
  asteroidLarge: HTMLCanvasElement;
  asteroidSmall: HTMLCanvasElement;
  scrapSmall: HTMLCanvasElement;
  scrapLarge: HTMLCanvasElement;
  scrapSmallFrames: HTMLCanvasElement[];
  scrapLargeFrames: HTMLCanvasElement[];
  pickupPower: HTMLCanvasElement;
  pickupShield: HTMLCanvasElement;
  pickupMagnet: HTMLCanvasElement;
  bulletVulcan: HTMLCanvasElement;
  bulletPlasma: HTMLCanvasElement;
  bulletMissile: HTMLCanvasElement;
  bulletWave: HTMLCanvasElement;
  enemyBulletMagenta: HTMLCanvasElement;
  enemyBulletCyan: HTMLCanvasElement;
  shadowOval: HTMLCanvasElement;
  hitFlashCircle: HTMLCanvasElement;
  playerShield: HTMLCanvasElement;
  hiveDrone: HTMLCanvasElement;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// Draws crisp 2x2 authentic 16-bit pixel clusters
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

function makePixelCanvas(
  grid: string[],
  palette: Record<string, string>,
  scale = 2
): HTMLCanvasElement {
  const h = grid.length;
  const w = grid[0].length;
  const [canvas, ctx] = createCanvas(w * scale, h * scale);
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return canvas;
}

function mirrorHorizontal(src: HTMLCanvasElement): HTMLCanvasElement {
  const [c, ctx] = createCanvas(src.width, src.height);
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

// =========================================================================
// HERO STARFIGHTER (STAR-X 7) — Matches hero_ship_sheet_1797588642779.jpg
// Logical 26x28 -> 52x56 crisp 16-bit sprite with weapon-morphing hardpoints!
// =========================================================================
function buildHeroShip(weapon: WeaponId, bank: 'center' | 'left'): HTMLCanvasElement {
  const [c, ctx] = createCanvas(52, 56);
  const shiftL = bank === 'left' ? -1 : 0;
  const wingShrinkL = bank === 'left' ? 1 : 0;

  // --- Weapon-specific mounted hardpoints (drawn beneath/alongside wings) ---
  if (weapon === 'plasma') {
    // Heavy Twin Plasma Rail-Lance barrels protruding forward from inner wings!
    for (const lx of [7 + shiftL, 17 + shiftL]) {
      px(ctx, lx, 3, 2, 12, '#070B19');
      px(ctx, lx, 4, 2, 10, '#64748B');
      px(ctx, lx, 4, 1, 9, '#E2E8F0');
      px(ctx, lx, 2, 2, 3, '#22D3EE');
      px(ctx, lx, 2, 1, 2, '#FFFFFF');
    }
  } else if (weapon === 'wave') {
    // Neon-Magenta Sonic Helix Emitter Prongs framing the nosecone
    px(ctx, 8 + shiftL, 6, 2, 7, '#090717');
    px(ctx, 16 + shiftL, 6, 2, 7, '#090717');
    px(ctx, 8 + shiftL, 7, 2, 5, '#C026D3');
    px(ctx, 16 + shiftL, 7, 2, 5, '#C026D3');
    px(ctx, 9 + shiftL, 6, 1, 3, '#F5D0FE');
    px(ctx, 16 + shiftL, 6, 1, 3, '#F5D0FE');
  } else if (weapon === 'missiles') {
    // Twin Lime-Green Micro-Missile Launcher Pods on mid-wing pylons
    for (const mx of [5 + wingShrinkL, 18 + shiftL]) {
      px(ctx, mx, 13, 3, 7, '#0A160B');
      px(ctx, mx + 1, 14, 1, 5, '#475569');
      px(ctx, mx, 14, 2, 2, '#84CC16');
      px(ctx, mx, 13, 1, 1, '#ECFCCB');
    }
  } else {
    // Spread Vulcan — Twin golden rotary cannon tips on nose shoulders
    px(ctx, 9 + shiftL, 7, 2, 5, '#090D1C');
    px(ctx, 15 + shiftL, 7, 2, 5, '#090D1C');
    px(ctx, 9 + shiftL, 8, 2, 4, '#D97706');
    px(ctx, 15 + shiftL, 8, 2, 4, '#D97706');
    px(ctx, 10 + shiftL, 7, 1, 2, '#FEF08A');
    px(ctx, 15 + shiftL, 7, 1, 2, '#FEF08A');
  }

  // --- Dark crisp silhouette outline ---
  px(ctx, 11 + shiftL, 2, 4, 22, '#070B19'); // central fuselage
  px(ctx, 10 + shiftL, 5, 6, 18, '#070B19');
  px(ctx, 6 + wingShrinkL, 13, 14 - wingShrinkL, 10, '#070B19'); // inner wings
  px(ctx, 2 + wingShrinkL, 17, 22 - wingShrinkL * 2, 7, '#070B19'); // outer delta wings
  // Twin vertical wingtip stabilizer needles
  px(ctx, 1 + wingShrinkL, 12, 2, 12, '#070B19');
  px(ctx, 23 - wingShrinkL, 12, 2, 12, '#070B19');
  // Twin rear tail fins
  px(ctx, 8 + shiftL, 21, 3, 5, '#070B19');
  px(ctx, 15 + shiftL, 21, 3, 5, '#070B19');

  // --- Outer swept delta wings (Cobalt Blue + Silver Specular + Red Insignia) ---
  const lwX = 3 + wingShrinkL;
  const lwW = 7 - wingShrinkL;
  const rwX = 16;
  const rwW = 7 - wingShrinkL;

  // Left Wing
  px(ctx, lwX, 18, lwW, 4, '#1E3A8A');
  px(ctx, lwX + 1, 17, Math.max(2, lwW - 1), 4, '#2563EB');
  px(ctx, lwX + 2, 16, Math.max(2, lwW - 2), 3, '#60A5FA');
  px(ctx, lwX + 1, 20, Math.max(2, lwW - 2), 1, '#93C5FD');
  // Red wingtip stripe & intake accent
  px(ctx, lwX + 2, 19, 2, 2, '#EF4444');
  px(ctx, 8 + shiftL, 14, 2, 4, '#DC2626');
  px(ctx, 9 + shiftL, 14, 1, 2, '#FCA5A5');

  // Right Wing
  px(ctx, rwX, 18, rwW, 4, '#1E3A8A');
  px(ctx, rwX, 17, Math.max(2, rwW - 1), 4, '#2563EB');
  px(ctx, rwX, 16, Math.max(2, rwW - 2), 3, '#60A5FA');
  px(ctx, rwX + 1, 20, Math.max(2, rwW - 2), 1, '#93C5FD');
  px(ctx, rwX + 2, 19, 2, 2, '#EF4444');
  px(ctx, 16 + shiftL, 14, 2, 4, '#DC2626');
  px(ctx, 16 + shiftL, 14, 1, 2, '#FCA5A5');

  // --- Elongated Wingtip Laser Needles ---
  px(ctx, 1 + wingShrinkL, 14, 2, 9, '#64748B');
  px(ctx, 1 + wingShrinkL, 13, 1, 7, '#F1F5F9');
  px(ctx, 1 + wingShrinkL, 22, 2, 1, '#EF4444');

  px(ctx, 23 - wingShrinkL, 14, 2, 9, '#64748B');
  px(ctx, 24 - wingShrinkL, 13, 1, 7, '#F1F5F9');
  px(ctx, 23 - wingShrinkL, 22, 2, 1, '#EF4444');

  // --- Sleek Metallic Silver-White & Blue Central Fuselage ---
  px(ctx, 11 + shiftL, 3, 4, 20, '#94A3B8');
  px(ctx, 10 + shiftL, 11, 6, 11, '#CBD5E1');
  px(ctx, 12 + shiftL, 3, 2, 19, '#F8FAFC'); // crisp center spine highlight
  px(ctx, 11 + shiftL, 5, 4, 5, '#3B82F6'); // sleek cobalt nose cowling
  px(ctx, 12 + shiftL, 4, 2, 5, '#93C5FD');

  // --- Glowing Electric-Cyan Cockpit Canopy ---
  px(ctx, 11 + shiftL, 10, 4, 6, '#082F49');
  px(ctx, 12 + shiftL, 10, 2, 5, '#0EA5E9');
  px(ctx, 12 + shiftL, 11, 2, 3, '#38BDF8');
  px(ctx, 12 + shiftL, 11, 1, 2, '#E0F2FE'); // bright glass glint

  // --- Rear Twin Stabilizer Fins & Engine Thruster Nozzles ---
  px(ctx, 9 + shiftL, 18, 2, 7, '#64748B');
  px(ctx, 9 + shiftL, 18, 1, 6, '#E2E8F0');
  px(ctx, 15 + shiftL, 18, 2, 7, '#64748B');
  px(ctx, 16 + shiftL, 18, 1, 6, '#E2E8F0');

  // Twin glowing cyan plasma exhaust flames
  px(ctx, 10 + shiftL, 24, 2, 2, '#0EA5E9');
  px(ctx, 14 + shiftL, 24, 2, 2, '#0EA5E9');
  px(ctx, 11 + shiftL, 24, 1, 3, '#67E8F9');
  px(ctx, 14 + shiftL, 24, 1, 3, '#67E8F9');
  px(ctx, 11 + shiftL, 24, 1, 1, '#FFFFFF');
  px(ctx, 14 + shiftL, 24, 1, 1, '#FFFFFF');

  return c;
}

// Crisp 1px alpha-hardening pass so high-detail canvas shapes have razor-sharp
// 16-bit pixel-art silhouettes without soft blurry halos or chunky 2x2 blocks.
function hardenSpriteEdges(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, cutoff = 112): HTMLCanvasElement {
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < cutoff) {
      d[i + 3] = 0;
    } else if (a < 255) {
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

function createSculptCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const [c, ctx] = createCanvas(w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return [c, ctx];
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  fill?: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1.6
): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function buildWingmanPod(): HTMLCanvasElement {
  // Sleek 26x30 1px-detailed miniature STAR-X 7 escort drone
  const [c, ctx] = createSculptCanvas(26, 30);
  const cx = 13;

  // Swept delta wings
  const wingGrad = ctx.createLinearGradient(0, 10, 26, 22);
  wingGrad.addColorStop(0, '#1D4ED8');
  wingGrad.addColorStop(0.5, '#3B82F6');
  wingGrad.addColorStop(1, '#1E3A8A');
  drawPolygon(
    ctx,
    [
      [cx, 6],
      [23, 18],
      [22, 23],
      [16, 20],
      [10, 20],
      [4, 23],
      [3, 18],
    ],
    wingGrad,
    '#070B19',
    1.8
  );

  // Wingtip cannon needles
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(3, 11, 2, 11);
  ctx.fillRect(21, 11, 2, 11);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(3, 10, 1, 7);
  ctx.fillRect(22, 10, 1, 7);

  // Metallic fuselage spear
  const bodyGrad = ctx.createLinearGradient(cx - 4, 2, cx + 4, 24);
  bodyGrad.addColorStop(0, '#F8FAFC');
  bodyGrad.addColorStop(0.55, '#CBD5E1');
  bodyGrad.addColorStop(1, '#64748B');
  drawPolygon(
    ctx,
    [
      [cx, 2],
      [cx + 4, 11],
      [cx + 3, 23],
      [cx - 3, 23],
      [cx - 4, 11],
    ],
    bodyGrad,
    '#070B19',
    1.6
  );

  // Cyan dome canopy
  ctx.fillStyle = '#0284C7';
  ctx.beginPath();
  ctx.ellipse(cx, 12, 2.4, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7DD3FC';
  ctx.beginPath();
  ctx.ellipse(cx - 0.6, 11, 1.1, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear thruster flare
  drawPolygon(
    ctx,
    [
      [cx - 2.5, 23],
      [cx + 2.5, 23],
      [cx, 29],
    ],
    '#22D3EE'
  );
  drawPolygon(
    ctx,
    [
      [cx - 1.2, 23],
      [cx + 1.2, 23],
      [cx, 26.5],
    ],
    '#FFFFFF'
  );

  return hardenSpriteEdges(c, ctx);
}

// =========================================================================
// SCULPTED 1PX-DETAIL 16-BIT ENEMY ROSTER (ZERO BLOCKY 2x2/3x3 GRIDS!)
// =========================================================================

function buildScoutFallback(): HTMLCanvasElement {
  // Sleek crimson & silver needle-wing dart fighter pointing DOWNWARD (42x38)
  const [c, ctx] = createSculptCanvas(42, 38);
  const cx = 21;

  // Swept crimson dart wings
  const wingGrad = ctx.createLinearGradient(4, 4, 38, 28);
  wingGrad.addColorStop(0, '#F87171');
  wingGrad.addColorStop(0.45, '#DC2626');
  wingGrad.addColorStop(1, '#7F1D1D');
  drawPolygon(
    ctx,
    [
      [cx, 35],
      [27, 22],
      [39, 17],
      [36, 9],
      [25, 11],
      [24, 4],
      [18, 4],
      [17, 11],
      [6, 9],
      [3, 17],
      [15, 22],
    ],
    wingGrad,
    '#140614',
    2
  );

  // Silver steel wing leading bevels & twin wingtip blasters
  drawPolygon(ctx, [[8, 12], [17, 13], [16, 19], [6, 16]], '#CBD5E1', '#334155', 1);
  drawPolygon(ctx, [[34, 12], [25, 13], [26, 19], [36, 16]], '#94A3B8', '#334155', 1);

  // Center armored fuselage spine
  const spineGrad = ctx.createLinearGradient(cx - 5, 5, cx + 5, 34);
  spineGrad.addColorStop(0, '#E2E8F0');
  spineGrad.addColorStop(0.5, '#94A3B8');
  spineGrad.addColorStop(1, '#475569');
  drawPolygon(
    ctx,
    [
      [cx, 34],
      [cx + 5, 21],
      [cx + 4, 7],
      [cx - 4, 7],
      [cx - 5, 21],
    ],
    spineGrad,
    '#140614',
    1.4
  );

  // Glowing electric-cyan cockpit canopy
  ctx.fillStyle = '#0891B2';
  ctx.beginPath();
  ctx.ellipse(cx, 20, 3.2, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#67E8F9';
  ctx.beginPath();
  ctx.ellipse(cx - 0.8, 19, 1.4, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear thruster glow ports
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(17, 4, 3, 3);
  ctx.fillRect(22, 4, 3, 3);

  return hardenSpriteEdges(c, ctx);
}

function buildViperFallback(): HTMLCanvasElement {
  // Dark violet/magenta curved twin-fang scissor interceptor pointing DOWNWARD (44x40)
  const [c, ctx] = createSculptCanvas(44, 40);
  const cx = 22;

  const hullGrad = ctx.createLinearGradient(4, 4, 40, 34);
  hullGrad.addColorStop(0, '#E879F9');
  hullGrad.addColorStop(0.45, '#9333EA');
  hullGrad.addColorStop(1, '#3B0764');

  // Curved twin-fang crescent wings
  drawPolygon(
    ctx,
    [
      [cx, 33],
      [27, 23],
      [35, 36],
      [41, 22],
      [37, 8],
      [27, 13],
      [25, 5],
      [19, 5],
      [17, 13],
      [7, 8],
      [3, 22],
      [9, 36],
      [17, 23],
    ],
    hullGrad,
    '#11051F',
    2
  );

  // Specular magenta armor ribs on fangs
  drawPolygon(ctx, [[7, 12], [14, 16], [10, 29], [6, 21]], '#D946EF', '#4C1D95', 1);
  drawPolygon(ctx, [[37, 12], [30, 16], [34, 29], [38, 21]], '#A21CAF', '#4C1D95', 1);

  // Armored dark-steel central chassis
  drawPolygon(
    ctx,
    [
      [cx, 32],
      [27, 19],
      [25, 9],
      [19, 9],
      [17, 19],
    ],
    '#475569',
    '#11051F',
    1.4
  );

  // Glowing golden-cyan sensor core
  ctx.fillStyle = '#06B6D4';
  ctx.beginPath();
  ctx.ellipse(cx, 19, 4.2, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.ellipse(cx, 19.5, 2.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  return hardenSpriteEdges(c, ctx);
}

function buildHeavyGunshipFallback(): HTMLCanvasElement {
  // Broad charcoal & hazard-orange twin-fuselage heavy gunship pointing DOWNWARD (56x52)
  const [c, ctx] = createSculptCanvas(56, 52);
  const cx = 28;

  const wingGrad = ctx.createLinearGradient(4, 10, 52, 36);
  wingGrad.addColorStop(0, '#64748B');
  wingGrad.addColorStop(0.5, '#334155');
  wingGrad.addColorStop(1, '#1E293B');

  // Heavy swept gunship wings
  drawPolygon(
    ctx,
    [
      [6, 14],
      [50, 14],
      [53, 27],
      [44, 34],
      [12, 34],
      [3, 27],
    ],
    wingGrad,
    '#090A16',
    2
  );

  // Hazard-orange armored trim bands
  drawPolygon(ctx, [[6, 20], [50, 20], [49, 26], [7, 26]], '#EA580C', '#7C2D12', 1);
  ctx.fillStyle = '#FDBA74';
  ctx.fillRect(10, 21, 36, 2);

  // Twin outboard rotary cannon pods
  for (const pxPos of [8, 42]) {
    drawPolygon(
      ctx,
      [
        [pxPos, 11],
        [pxPos + 6, 11],
        [pxPos + 6, 39],
        [pxPos, 39],
      ],
      '#94A3B8',
      '#090A16',
      1.6
    );
    ctx.fillStyle = '#F97316';
    ctx.fillRect(pxPos + 1, 37, 4, 4);
  }

  // Central twin-boom armored fuselage
  const hullGrad = ctx.createLinearGradient(18, 6, 38, 46);
  hullGrad.addColorStop(0, '#CBD5E1');
  hullGrad.addColorStop(0.5, '#64748B');
  hullGrad.addColorStop(1, '#334155');
  drawPolygon(
    ctx,
    [
      [20, 6],
      [36, 6],
      [39, 34],
      [cx, 48],
      [17, 34],
    ],
    hullGrad,
    '#090A16',
    2
  );

  // Glowing crimson-amber cockpit visor
  drawPolygon(
    ctx,
    [
      [22, 27],
      [34, 27],
      [32, 38],
      [cx, 42],
      [24, 38],
    ],
    '#F43F5E',
    '#450A0A',
    1.5
  );
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(25, 30, 6, 4);

  return hardenSpriteEdges(c, ctx);
}

function buildEscortFallback(): HTMLCanvasElement {
  // Heavy vanguard shield cruiser pointing DOWNWARD with curved electric-cyan energy bumper (48x56)
  const [c, ctx] = createSculptCanvas(48, 56);
  const cx = 24;

  // Armored cruiser chassis
  const hullGrad = ctx.createLinearGradient(8, 6, 40, 44);
  hullGrad.addColorStop(0, '#CBD5E1');
  hullGrad.addColorStop(0.5, '#64748B');
  hullGrad.addColorStop(1, '#1E293B');
  drawPolygon(
    ctx,
    [
      [16, 5],
      [32, 5],
      [42, 22],
      [43, 40],
      [34, 47],
      [14, 47],
      [5, 40],
      [6, 22],
    ],
    hullGrad,
    '#090D1C',
    2
  );

  // Armored side sponsons & rivets
  drawPolygon(ctx, [[9, 20], [16, 17], [16, 38], [9, 36]], '#94A3B8', '#1E293B', 1.2);
  drawPolygon(ctx, [[39, 20], [32, 17], [32, 38], [39, 36]], '#475569', '#1E293B', 1.2);

  // Central crimson reactor core
  ctx.fillStyle = '#BE123C';
  ctx.beginPath();
  ctx.arc(cx, 27, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(cx, 27, 3, 0, Math.PI * 2);
  ctx.fill();

  // Glowing electric-cyan curved front energy shield bumper (leading bottom edge)
  ctx.strokeStyle = '#0284C7';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, 32, 19, Math.PI * 0.16, Math.PI * 0.84);
  ctx.stroke();

  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, 32, 19, Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();

  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, 32, 19, Math.PI * 0.24, Math.PI * 0.76);
  ctx.stroke();

  return hardenSpriteEdges(c, ctx);
}

function buildFreighterFallback(): HTMLCanvasElement {
  // Armored golden-brass & steel scrap cargo freighter pointing DOWNWARD (48x60)
  const [c, ctx] = createSculptCanvas(48, 60);
  const cx = 24;

  // Heavy industrial gold-brass outer hull
  const goldGrad = ctx.createLinearGradient(6, 6, 42, 54);
  goldGrad.addColorStop(0, '#FEF08A');
  goldGrad.addColorStop(0.45, '#F59E0B');
  goldGrad.addColorStop(1, '#92400E');
  drawPolygon(
    ctx,
    [
      [12, 7],
      [36, 7],
      [43, 18],
      [43, 45],
      [35, 55],
      [13, 55],
      [5, 45],
      [5, 18],
    ],
    goldGrad,
    '#1C1004',
    2
  );

  // Dark steel central cargo bay
  drawPolygon(
    ctx,
    [
      [11, 16],
      [37, 16],
      [37, 46],
      [11, 46],
    ],
    '#334155',
    '#1C1004',
    1.6
  );

  // Twin glowing cyan containment canisters
  for (const bx of [14, 26]) {
    const canGrad = ctx.createLinearGradient(bx, 19, bx + 8, 43);
    canGrad.addColorStop(0, '#E0F2FE');
    canGrad.addColorStop(0.45, '#38BDF8');
    canGrad.addColorStop(1, '#0369A1');
    ctx.fillStyle = canGrad;
    ctx.fillRect(bx, 19, 8, 24);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx, 19, 8, 24);
    // Steel containment ribs
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(bx, 25, 8, 2);
    ctx.fillRect(bx, 35, 8, 2);
  }

  // Forward armored cockpit bridge
  drawPolygon(
    ctx,
    [
      [16, 47],
      [32, 47],
      [29, 53],
      [19, 53],
    ],
    '#64748B',
    '#1C1004',
    1.4
  );
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(cx - 5, 49, 10, 2);

  // 4 rear thruster nozzles
  ctx.fillStyle = '#475569';
  for (const tx of [12, 18, 26, 32]) {
    ctx.fillRect(tx, 3, 4, 5);
  }

  return hardenSpriteEdges(c, ctx);
}

function buildNavalDestroyerFallback(): HTMLCanvasElement {
  // Sharp armored steel naval destroyer warship pointing DOWNWARD (52x76)
  const [c, ctx] = createSculptCanvas(52, 76);
  const cx = 26;

  // Tapered warship hull pointing downward (prow at bottom, stern at top)
  const hullGrad = ctx.createLinearGradient(10, 8, 42, 70);
  hullGrad.addColorStop(0, '#CBD5E1');
  hullGrad.addColorStop(0.5, '#64748B');
  hullGrad.addColorStop(1, '#334155');
  drawPolygon(
    ctx,
    [
      [17, 4],
      [35, 4],
      [41, 20],
      [41, 52],
      [34, 66],
      [cx, 74],
      [18, 66],
      [11, 52],
      [11, 20],
    ],
    hullGrad,
    '#061022',
    2
  );

  // Armored steel deck & centerline walkway
  drawPolygon(
    ctx,
    [
      [19, 8],
      [33, 8],
      [37, 22],
      [37, 50],
      [cx, 69],
      [15, 50],
      [15, 22],
    ],
    '#475569',
    '#1E293B',
    1.2
  );
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(cx - 1.5, 10, 3, 54);

  // Aft orange missile battery (top stern)
  drawPolygon(ctx, [[19, 11], [33, 11], [33, 21], [19, 21]], '#334155', '#0F172A', 1.4);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(21, 13, 4, 6);
  ctx.fillRect(27, 13, 4, 6);

  // Terraced central bridge superstructure with glowing cyan windows
  drawPolygon(ctx, [[17, 26], [35, 26], [35, 44], [17, 44]], '#CBD5E1', '#0F172A', 1.6);
  drawPolygon(ctx, [[20, 29], [32, 29], [32, 41], [20, 41]], '#94A3B8', '#1E293B', 1.2);
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(21, 38, 10, 3);
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(cx, 33, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Forward twin naval gun turret (near lower prow)
  drawPolygon(ctx, [[20, 49], [32, 49], [31, 58], [21, 58]], '#E2E8F0', '#0F172A', 1.5);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(22, 58, 2.5, 10);
  ctx.fillRect(27.5, 58, 2.5, 10);

  return hardenSpriteEdges(c, ctx);
}

function buildJungleTurretBase(): HTMLCanvasElement {
  // 42x42 sculpted octagonal mossy jungle bunker platform (1px detail, zero blocky tiles!)
  const [c, ctx] = createSculptCanvas(42, 42);
  const cx = 21;
  const cy = 21;

  // Outer octagonal beveled concrete/steel bunker rim
  const oct = (r: number): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  };

  const baseGrad = ctx.createLinearGradient(3, 3, 39, 39);
  baseGrad.addColorStop(0, '#CBD5E1');
  baseGrad.addColorStop(0.45, '#64748B');
  baseGrad.addColorStop(1, '#1E293B');
  drawPolygon(ctx, oct(19), baseGrad, '#09120E', 2);

  // Inner recessed armor plate
  const innerGrad = ctx.createLinearGradient(7, 7, 35, 35);
  innerGrad.addColorStop(0, '#475569');
  innerGrad.addColorStop(1, '#1E293B');
  drawPolygon(ctx, oct(14.5), innerGrad, '#0F172A', 1.2);

  // Diagonal armor seam lines
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
    ctx.lineTo(cx + Math.cos(a) * 17.5, cy + Math.sin(a) * 17.5);
    ctx.stroke();
  }

  // Sunken circular turret raceway & metallic gear ring
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(cx, cy, 10.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 8.8, 0, Math.PI * 2);
  ctx.stroke();

  // 8 corner steel anchor bolts
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const bx = cx + Math.cos(a) * 15.8;
    const by = cy + Math.sin(a) * 15.8;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(bx - 0.4, by - 0.4, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Overgrown emerald jungle moss & vine tufts hugging two flanks
  const mossClusters: Array<[number, number, number, string]> = [
    [7, 10, 4.2, '#15803D'],
    [10, 6, 3.2, '#22C55E'],
    [6, 13, 2.4, '#4ADE80'],
    [34, 31, 4.4, '#15803D'],
    [31, 35, 3.2, '#16A34A'],
    [36, 28, 2.5, '#4ADE80'],
    [8, 33, 3.0, '#166534'],
    [34, 8, 2.8, '#15803D'],
  ];
  for (const [mx, my, mr, col] of mossClusters) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  return hardenSpriteEdges(c, ctx);
}

function buildJungleTurretHead(): HTMLCanvasElement {
  // 30x34 sculpted armored twin-cannon turret dome pointing DOWNWARD
  const [c, ctx] = createSculptCanvas(30, 34);
  const cx = 15;

  // Twin machined gunmetal cannon barrels with muzzle brakes
  for (const bx of [cx - 5.5, cx + 2.5]) {
    ctx.fillStyle = '#090F0D';
    ctx.fillRect(bx - 0.8, 17, 4.6, 15);
    const barGrad = ctx.createLinearGradient(bx, 18, bx + 3, 18);
    barGrad.addColorStop(0, '#E2E8F0');
    barGrad.addColorStop(0.55, '#64748B');
    barGrad.addColorStop(1, '#334155');
    ctx.fillStyle = barGrad;
    ctx.fillRect(bx, 18, 3, 13);
    // Muzzle tip & recoil ring
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(bx - 0.5, 29, 4, 2.5);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(bx, 22, 3, 1.5);
  }

  // Sculpted armored turret housing
  const domeGrad = ctx.createLinearGradient(6, 4, 24, 22);
  domeGrad.addColorStop(0, '#F1F5F9');
  domeGrad.addColorStop(0.45, '#94A3B8');
  domeGrad.addColorStop(1, '#334155');
  drawPolygon(
    ctx,
    [
      [10, 4],
      [20, 4],
      [24, 10],
      [23, 19],
      [19, 22],
      [11, 22],
      [7, 19],
      [6, 10],
    ],
    domeGrad,
    '#090F0D',
    1.8
  );

  // Top armor ridge plate
  drawPolygon(ctx, [[11, 6], [19, 6], [21, 13], [9, 13]], '#CBD5E1', '#475569', 1);

  // Glowing crimson-gold targeting optic lens
  ctx.fillStyle = '#7F1D1D';
  ctx.beginPath();
  ctx.arc(cx, 15.5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(cx, 15.5, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(cx - 0.8, 14.8, 1.2, 0, Math.PI * 2);
  ctx.fill();

  return hardenSpriteEdges(c, ctx);
}

function buildWaterPylon(): HTMLCanvasElement {
  // 40x40 sleek octagonal hydro-fortress energy spire with steel fins & plasma rings
  const [c, ctx] = createSculptCanvas(40, 40);
  const cx = 20;
  const cy = 20;

  // 4 diagonal brushed-steel hydro-stabilizer fins
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    const finGrad = ctx.createLinearGradient(-4, -18, 4, -8);
    finGrad.addColorStop(0, '#F1F5F9');
    finGrad.addColorStop(0.5, '#94A3B8');
    finGrad.addColorStop(1, '#334155');
    drawPolygon(
      ctx,
      [
        [-3.5, -18],
        [3.5, -18],
        [5.5, -9],
        [-5.5, -9],
      ],
      finGrad,
      '#061124',
      1.6
    );
    // Cyan fin energy tip
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(-2, -16, 4, 2.5);
    ctx.restore();
  }

  // Outer armored circular containment hull
  const ringGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 15);
  ringGrad.addColorStop(0, '#E2E8F0');
  ringGrad.addColorStop(0.55, '#64748B');
  ringGrad.addColorStop(1, '#1E293B');
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 14.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#061124';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Glowing electric-cyan plasma coil ring
  ctx.strokeStyle = '#06B6D4';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 10.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#CFFAFE';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 10.2, Math.PI * 1.0, Math.PI * 1.75);
  ctx.stroke();

  // Recessed dark core chamber
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(cx, cy, 7.6, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing faceted ruby-gold capacitor core
  const coreGrad = ctx.createRadialGradient(cx - 1.5, cy - 1.5, 0.5, cx, cy, 6.2);
  coreGrad.addColorStop(0, '#FEF08A');
  coreGrad.addColorStop(0.45, '#EF4444');
  coreGrad.addColorStop(1, '#7F1D1D');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fill();

  return hardenSpriteEdges(c, ctx);
}

function buildMineLayer(): HTMLCanvasElement {
  // 40x40 armored hexagonal orbital mine-carrier drone with 6 beveled clamp arms
  const [c, ctx] = createSculptCanvas(40, 40);
  const cx = 20;
  const cy = 20;

  // 6 radial armored mine-clamp arms with amber hazard tips
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i * Math.PI) / 3);
    drawPolygon(
      ctx,
      [
        [-3.2, -18],
        [3.2, -18],
        [4.5, -10],
        [-4.5, -10],
      ],
      '#64748B',
      '#0B0A18',
      1.6
    );
    // Hazard orange clamp band
    ctx.fillStyle = '#F97316';
    ctx.fillRect(-2.4, -16.2, 4.8, 3);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-1.5, -15.6, 3, 1.2);
    ctx.restore();
  }

  // Hexagonal beveled gunmetal shell
  const hex: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    hex.push([cx + Math.cos(a) * 13.5, cy + Math.sin(a) * 13.5]);
  }
  const hexGrad = ctx.createLinearGradient(8, 8, 32, 32);
  hexGrad.addColorStop(0, '#CBD5E1');
  hexGrad.addColorStop(0.5, '#475569');
  hexGrad.addColorStop(1, '#1E293B');
  drawPolygon(ctx, hex, hexGrad, '#0B0A18', 2);

  // Inner dark deployment aperture & glowing core
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(cx, cy, 8.2, 0, Math.PI * 2);
  ctx.fill();

  const coreGrad = ctx.createRadialGradient(cx - 1.5, cy - 1.5, 0.5, cx, cy, 6.5);
  coreGrad.addColorStop(0, '#FFFFFF');
  coreGrad.addColorStop(0.35, '#FDE047');
  coreGrad.addColorStop(0.75, '#F43F5E');
  coreGrad.addColorStop(1, '#881337');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 6.2, 0, Math.PI * 2);
  ctx.fill();

  return hardenSpriteEdges(c, ctx);
}

function buildAsteroid(size: number, variant: 'large' | 'small'): HTMLCanvasElement {
  // Sculpted jagged volcanic basalt asteroid with layered cliff facets, varied craters & off-center fissures
  const [c, ctx] = createSculptCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.45;

  const radii =
    variant === 'large'
      ? [1.0, 0.88, 0.96, 0.78, 0.93, 1.04, 0.85, 0.97, 0.81, 0.91, 1.02, 0.86, 0.95, 0.82]
      : [0.98, 0.8, 0.96, 0.86, 1.02, 0.82, 0.93, 0.79, 0.94, 0.87];

  const pts: Array<[number, number]> = radii.map((rf, i) => {
    const a = (i / radii.length) * Math.PI * 2 - 0.28;
    return [cx + Math.cos(a) * r * rf, cy + Math.sin(a) * r * rf];
  });

  // Directional sunlit ochre-basalt gradient
  const rockGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rockGrad.addColorStop(0, '#CFA384');
  rockGrad.addColorStop(0.35, '#8F644C');
  rockGrad.addColorStop(0.7, '#54382A');
  rockGrad.addColorStop(1, '#281813');
  drawPolygon(ctx, pts, rockGrad, '#140B09', variant === 'large' ? 2.2 : 1.8);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.clip();

  // Sharp faceted geological planes (sunlit upper ridge + dark lower cliff)
  drawPolygon(
    ctx,
    [
      [cx - r, cy - r * 0.15],
      [cx - r * 0.35, cy - r],
      [cx + r * 0.42, cy - r * 0.62],
      [cx + r * 0.08, cy - r * 0.18],
      [cx - r * 0.52, cy + r * 0.08],
    ],
    'rgba(235, 198, 168, 0.32)'
  );
  drawPolygon(
    ctx,
    [
      [cx - r * 0.12, cy - r * 0.18],
      [cx + r * 0.55, cy - r * 0.55],
      [cx + r, cy + r * 0.15],
      [cx + r * 0.18, cy + r * 0.32],
    ],
    'rgba(104, 68, 52, 0.36)'
  );
  drawPolygon(
    ctx,
    [
      [cx + r * 0.12, cy + r * 0.18],
      [cx + r, cy - r * 0.08],
      [cx + r, cy + r],
      [cx - r * 0.48, cy + r],
    ],
    'rgba(20, 10, 8, 0.46)'
  );

  // Subtle rocky surface strata creases
  ctx.strokeStyle = 'rgba(26, 14, 11, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.65, cy - r * 0.05);
  ctx.lineTo(cx - r * 0.15, cy - r * 0.24);
  ctx.lineTo(cx + r * 0.34, cy - r * 0.14);
  ctx.stroke();

  // Off-center jagged molten ore fissure running along the shadowed edge (non-symmetric)
  ctx.strokeStyle = '#C2410C';
  ctx.lineWidth = variant === 'large' ? 2.4 : 1.8;
  ctx.beginPath();
  if (variant === 'large') {
    ctx.moveTo(cx + r * 0.08, cy + r * 0.72);
    ctx.lineTo(cx + r * 0.26, cy + r * 0.34);
    ctx.lineTo(cx + r * 0.14, cy + r * 0.05);
    ctx.lineTo(cx + r * 0.46, cy - r * 0.18);
    ctx.lineTo(cx + r * 0.72, cy - r * 0.06);
  } else {
    ctx.moveTo(cx - r * 0.06, cy + r * 0.62);
    ctx.lineTo(cx + r * 0.22, cy + r * 0.22);
    ctx.lineTo(cx + r * 0.54, cy + r * 0.04);
  }
  ctx.stroke();

  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = variant === 'large' ? 1.0 : 0.8;
  ctx.stroke();

  // Asymmetric weathered impact craters of varied sizes
  const craters =
    variant === 'large'
      ? [
          { x: cx - r * 0.34, y: cy - r * 0.24, rx: 6.8, ry: 5.0, rot: -0.35 },
          { x: cx - r * 0.24, y: cy + r * 0.38, rx: 4.2, ry: 3.1, rot: 0.4 },
          { x: cx - r * 0.56, y: cy + r * 0.16, rx: 2.6, ry: 2.2, rot: -0.15 },
          { x: cx + r * 0.22, y: cy - r * 0.48, rx: 3.1, ry: 2.4, rot: 0.25 },
          { x: cx - r * 0.02, y: cy + r * 0.08, rx: 2.2, ry: 1.9, rot: 0.1 },
        ]
      : [
          { x: cx - r * 0.28, y: cy - r * 0.2, rx: 3.8, ry: 2.9, rot: -0.3 },
          { x: cx - r * 0.18, y: cy + r * 0.34, rx: 2.1, ry: 1.7, rot: 0.35 },
        ];

  for (const cr of craters) {
    ctx.save();
    ctx.translate(cr.x, cr.y);
    ctx.rotate(cr.rot);
    ctx.fillStyle = '#331E17';
    ctx.beginPath();
    ctx.ellipse(0, 0, cr.rx, cr.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4C2E24';
    ctx.beginPath();
    ctx.ellipse(0.6, 0.6, cr.rx * 0.68, cr.ry * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C49576';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(0.4, 0.4, cr.rx - 0.3, cr.ry - 0.3, 0, 0.15, Math.PI * 0.9);
    ctx.stroke();
    ctx.restore();
  }

  // Tiny sunlit mineral specks
  ctx.fillStyle = '#E6C2A5';
  ctx.fillRect((cx - r * 0.52) | 0, (cy - r * 0.48) | 0, 2, 1);
  ctx.fillRect((cx - r * 0.1) | 0, (cy - r * 0.56) | 0, 2, 1);
  ctx.fillRect((cx - r * 0.62) | 0, (cy - r * 0.06) | 0, 1, 2);

  ctx.restore();
  return hardenSpriteEdges(c, ctx);
}

function buildHiveDrone(): HTMLCanvasElement {
  // 36x34 sculpted bio-mechanical Vespera wasp interceptor pointing DOWNWARD
  const [c, ctx] = createSculptCanvas(36, 34);
  const cx = 18;

  // Swept translucent-emerald veined razor wings
  const wingGrad = ctx.createLinearGradient(2, 6, 34, 24);
  wingGrad.addColorStop(0, '#D9F99D');
  wingGrad.addColorStop(0.5, '#84CC16');
  wingGrad.addColorStop(1, '#365314');
  drawPolygon(
    ctx,
    [
      [cx, 12],
      [34, 6],
      [32, 18],
      [23, 21],
      [13, 21],
      [4, 18],
      [2, 6],
    ],
    wingGrad,
    '#0A1A0C',
    1.8
  );

  // Wing chitin veins
  ctx.strokeStyle = '#ECFCCB';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(15, 14);
  ctx.lineTo(5, 9);
  ctx.moveTo(14, 17);
  ctx.lineTo(6, 16);
  ctx.moveTo(21, 14);
  ctx.lineTo(31, 9);
  ctx.moveTo(22, 17);
  ctx.lineTo(30, 16);
  ctx.stroke();

  // Segmented emerald-chitin abdomen & thorax pointing down
  const bodyGrad = ctx.createLinearGradient(cx - 5, 4, cx + 5, 32);
  bodyGrad.addColorStop(0, '#BEF264');
  bodyGrad.addColorStop(0.5, '#4D7C0F');
  bodyGrad.addColorStop(1, '#1A2E05');
  drawPolygon(
    ctx,
    [
      [cx, 3],
      [23, 9],
      [24, 20],
      [21, 29],
      [cx, 32],
      [15, 29],
      [12, 20],
      [13, 9],
    ],
    bodyGrad,
    '#0A1A0C',
    1.8
  );

  // Sharp forward bio-mandibles
  drawPolygon(ctx, [[14, 27], [11, 32], [16, 30]], '#BEF264', '#0A1A0C', 1.2);
  drawPolygon(ctx, [[22, 27], [25, 32], [20, 30]], '#BEF264', '#0A1A0C', 1.2);

  // Pulsing neon-magenta bio-core & compound eyes
  ctx.fillStyle = '#D946EF';
  ctx.beginPath();
  ctx.ellipse(cx, 15, 3.6, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FAE8FF';
  ctx.beginPath();
  ctx.ellipse(cx - 0.6, 14, 1.5, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Twin glowing magenta eyes on lower head
  ctx.fillStyle = '#F0ABFC';
  ctx.beginPath();
  ctx.arc(cx - 2.6, 24.5, 1.6, 0, Math.PI * 2);
  ctx.arc(cx + 2.6, 24.5, 1.6, 0, Math.PI * 2);
  ctx.fill();

  return hardenSpriteEdges(c, ctx);
}

const SCRAP_PALETTE: Record<string, string> = {
  K: '#241400',
  G: '#FBBF24',
  Y: '#FEF08A',
  O: '#D97706',
};

const SCRAP_SMALL = [
  '..KK..',
  'KKYYKK',
  'KYKKGK',
  'KGKKOK',
  'KKOOKK',
  '..KK..',
];

const SCRAP_LARGE = [
  '...KK...',
  '.KKYYKK.',
  'KYYGGYYK',
  'KYGKKGYK',
  'KOGKKGOK',
  'KOOGGOOK',
  '.KKOOKK.',
  '...KK...',
];

function buildRotatedFrames(src: HTMLCanvasElement, count = 8): HTMLCanvasElement[] {
  const pad = Math.ceil(Math.hypot(src.width, src.height)) + 2;
  const frames: HTMLCanvasElement[] = [];
  for (let i = 0; i < count; i++) {
    const [c, ctx] = createCanvas(pad, pad);
    ctx.save();
    ctx.translate(pad / 2, pad / 2);
    ctx.rotate((i / count) * Math.PI * 2);
    ctx.drawImage(src, -src.width / 2, -src.height / 2);
    ctx.restore();
    frames.push(c);
  }
  return frames;
}

function buildPickupToken(color: string, letter: string): HTMLCanvasElement {
  const [c, ctx] = createCanvas(30, 30);
  const cx = 15;
  const cy = 15;
  ctx.fillStyle = '#090D1C';
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.font = 'bold 10px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(letter, cx + 0.5, cy + 1);
  return c;
}

function buildBulletVulcan(): HTMLCanvasElement {
  const [c, ctx] = createCanvas(8, 18);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.5)';
  ctx.fillRect(0, 0, 8, 18);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(1, 1, 6, 16);
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(2, 2, 4, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(3, 3, 2, 7);
  return c;
}

function buildBulletPlasma(): HTMLCanvasElement {
  const [c, ctx] = createCanvas(12, 38);
  ctx.fillStyle = 'rgba(6, 182, 212, 0.42)';
  ctx.fillRect(0, 0, 12, 38);
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(3, 2, 6, 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(4, 4, 4, 28);
  return c;
}

function buildBulletMissile(): HTMLCanvasElement {
  const [c, ctx] = createCanvas(8, 24);
  ctx.fillStyle = 'rgba(132, 204, 22, 0.45)';
  ctx.fillRect(2, 14, 4, 10);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(1, 4, 6, 10);
  ctx.fillStyle = '#84CC16';
  ctx.fillRect(2, 0, 4, 6);
  ctx.fillStyle = '#ECFCCB';
  ctx.fillRect(3, 1, 2, 4);
  return c;
}

function buildBulletWave(): HTMLCanvasElement {
  // Normalized crescent sprite scaled smoothly by bullet radius at draw time
  const size = 48;
  const [c, ctx] = createCanvas(size, 28);
  const cx = size / 2;
  const cy = 24;
  const r = 18;
  ctx.strokeStyle = 'rgba(217, 70, 239, 0.45)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 1.14, Math.PI * 1.86);
  ctx.stroke();
  ctx.strokeStyle = '#E879F9';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  return c;
}

function buildEnemyBulletOrb(color: string): HTMLCanvasElement {
  const size = 20;
  const [c, ctx] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const r = 6;
  ctx.fillStyle = '#1E0628';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function buildShadowOval(): HTMLCanvasElement {
  const [c, ctx] = createCanvas(48, 36);
  ctx.fillStyle = 'rgba(4, 10, 20, 0.36)';
  ctx.beginPath();
  ctx.ellipse(24, 18, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function buildHitFlashCircle(): HTMLCanvasElement {
  const [c, ctx] = createCanvas(40, 40);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(20, 20, 18, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function buildPlayerShield(): HTMLCanvasElement {
  const size = 70;
  const cx = 35;
  const cy = 35;
  const [c, ctx] = createCanvas(size, size);
  ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
  ctx.beginPath();
  ctx.arc(cx, cy, 32, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 32, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 28, Math.PI * 1.05, Math.PI * 1.48);
  ctx.stroke();
  return c;
}

let cachedAtlas: SpriteAtlas | null = null;

export function getSpriteAtlas(): SpriteAtlas {
  if (cachedAtlas) return cachedAtlas;

  const makeWeaponFrames = (weapon: WeaponId): PlayerShipFrames => {
    const left = buildHeroShip(weapon, 'left');
    return {
      center: buildHeroShip(weapon, 'center'),
      left,
      right: mirrorHorizontal(left),
    };
  };

  const playerByWeapon: Record<WeaponId, PlayerShipFrames> = {
    vulcan: makeWeaponFrames('vulcan'),
    plasma: makeWeaponFrames('plasma'),
    wave: makeWeaponFrames('wave'),
    missiles: makeWeaponFrames('missiles'),
  };

  const scrapSmall = makePixelCanvas(SCRAP_SMALL, SCRAP_PALETTE, 2);
  const scrapLarge = makePixelCanvas(SCRAP_LARGE, SCRAP_PALETTE, 2);

  cachedAtlas = {
    playerCenter: playerByWeapon.vulcan.center,
    playerLeft: playerByWeapon.vulcan.left,
    playerRight: playerByWeapon.vulcan.right,
    playerByWeapon,
    wingman: buildWingmanPod(),
    scout: buildScoutFallback(),
    viper: buildViperFallback(),
    jungleTurretBase: buildJungleTurretBase(),
    jungleTurretHead: buildJungleTurretHead(),
    navalShip: buildNavalDestroyerFallback(),
    waterPylon: buildWaterPylon(),
    gunship: buildHeavyGunshipFallback(),
    escort: buildEscortFallback(),
    mineLayer: buildMineLayer(),
    freighter: buildFreighterFallback(),
    asteroidLarge: buildAsteroid(56, 'large'),
    asteroidSmall: buildAsteroid(32, 'small'),
    scrapSmall,
    scrapLarge,
    scrapSmallFrames: buildRotatedFrames(scrapSmall, 8),
    scrapLargeFrames: buildRotatedFrames(scrapLarge, 8),
    pickupPower: buildPickupToken('#FACC15', 'P'),
    pickupShield: buildPickupToken('#38BDF8', 'S'),
    pickupMagnet: buildPickupToken('#E879F9', 'M'),
    bulletVulcan: buildBulletVulcan(),
    bulletPlasma: buildBulletPlasma(),
    bulletMissile: buildBulletMissile(),
    bulletWave: buildBulletWave(),
    enemyBulletMagenta: buildEnemyBulletOrb('#E879F9'),
    enemyBulletCyan: buildEnemyBulletOrb('#38BDF8'),
    shadowOval: buildShadowOval(),
    hitFlashCircle: buildHitFlashCircle(),
    playerShield: buildPlayerShield(),
    hiveDrone: buildHiveDrone(),
  };
  return cachedAtlas;
}
