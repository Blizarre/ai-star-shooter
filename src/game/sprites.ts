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

function buildWingmanPod(): HTMLCanvasElement {
  // Logical 12x14 -> 24x28 sleek companion fighter pod matching hero_ship_sheet
  const [c, ctx] = createCanvas(24, 28);
  px(ctx, 4, 1, 4, 10, '#070B19');
  px(ctx, 1, 4, 10, 6, '#070B19');
  // Blue-silver mini wings
  px(ctx, 2, 5, 8, 4, '#2563EB');
  px(ctx, 3, 5, 6, 2, '#60A5FA');
  px(ctx, 1, 5, 1, 4, '#CBD5E1');
  px(ctx, 10, 5, 1, 4, '#CBD5E1');
  // White fuselage & cyan dome cockpit
  px(ctx, 5, 2, 2, 8, '#F8FAFC');
  px(ctx, 5, 4, 2, 3, '#0EA5E9');
  px(ctx, 5, 4, 1, 2, '#E0F2FE');
  // Thruster glow
  px(ctx, 5, 11, 2, 2, '#22D3EE');
  px(ctx, 5, 11, 1, 1, '#FFFFFF');
  return c;
}

// =========================================================================
// UPGRADED 16-BIT ENEMY ROSTER (Matching arcade_gameplay_mockup & sector2)
// =========================================================================
const SCOUT_PALETTE: Record<string, string> = {
  K: '#120614',
  D: '#7F1D1D',
  R: '#DC2626',
  H: '#F87171',
  S: '#64748B',
  W: '#CBD5E1',
  C: '#22D3EE',
  Y: '#FDE047',
};

const SCOUT_GRID = [
  '.....KK..KK.....',
  '....KSSKKSSK....',
  '...KDDWKKWDDK...',
  '..KDRRWSSWRRDK..',
  '.KDRHHRWWSHHRDK.',
  'KDRHRRRCCRRRHDRK',
  'KDRKKRRCCRRKKRDK',
  'KDDK.KRYYRK.KDDK',
  '.KK..KDRRDK..KK.',
  '.....KDRRDK.....',
  '......KRRK......',
  '.......KK.......',
];

const VIPER_PALETTE: Record<string, string> = {
  K: '#110621',
  D: '#4C1D95',
  P: '#7E22CE',
  V: '#C026D3',
  L: '#F5D0FE',
  C: '#22D3EE',
  Y: '#FACC15',
  S: '#475569',
};

const VIPER_GRID = [
  '..KK........KK..',
  '.KDDK......KDDK.',
  'KDPPK..KK..KPPDK',
  'KPVVKKKSSKKKVVPK',
  'KPLVVPSSSSPVVLPK',
  'KPVVVVCCCCVVVVPK',
  '.KDPVVVLLVVVPDK.',
  '..KKDPVYYVPDKK..',
  '....KKVYYVKK....',
  '.....KPVVPK.....',
  '......KPPK......',
  '.......KK.......',
];

const TURRET_PALETTE: Record<string, string> = {
  K: '#0A1210',
  G: '#475569',
  L: '#94A3B8',
  W: '#CBD5E1',
  D: '#334155',
  B: '#1E293B',
  R: '#EF4444',
  Y: '#FACC15',
  M: '#15803D',
  H: '#4ADE80',
};

const JUNGLE_TURRET_BASE = [
  '..KKKKKKKKKKKK..',
  '.KMMLLLLWWWWMMK.',
  'KMHLLGGGGGGLLHMK',
  'KMLGGDDDDDDGGLMK',
  'KWLGDGBBBBGDGLWK',
  'KWLGDBGGGGDBGLWK',
  'KWLGDBGLWGDBGLWK',
  'KWLGDBGGGGDBGLWK',
  'KWLGDGBBBBGDGLWK',
  'KMLGGDDDDDDGGLMK',
  'KMLLLGGGGGGLLLMK',
  '.KMMDDDDDDDDMMK.',
  '..KKKKKKKKKKKK..',
];

const JUNGLE_TURRET_HEAD = [
  '....KKKK....',
  '...KWWWWK...',
  '..KWLGGWLK..',
  '..KGGRRGGK..',
  '..KGGYYGGK..',
  '...KDDDDK...',
  '...KDKKDK...',
  '...KLKKLK...',
  '...KWKKWK...',
  '....K..K....',
];

function buildNavalDestroyer(): HTMLCanvasElement {
  // Logical 24x34 -> 48x68 detailed armored naval warship with twin gun turrets & radar bridge
  const [c, ctx] = createCanvas(48, 68);
  // Hull silhouette
  px(ctx, 8, 2, 8, 30, '#051024');
  px(ctx, 6, 6, 12, 24, '#051024');
  px(ctx, 5, 10, 14, 18, '#051024');

  // Layered armored deck & steel rim
  px(ctx, 6, 10, 12, 18, '#334155');
  px(ctx, 7, 6, 10, 24, '#64748B');
  px(ctx, 8, 4, 8, 26, '#94A3B8');
  px(ctx, 9, 3, 6, 4, '#CBD5E1'); // sharp armored prow
  // Deck flight stripes & walkways
  px(ctx, 11, 5, 2, 23, '#475569');
  px(ctx, 7, 12, 1, 14, '#CBD5E1');
  px(ctx, 16, 12, 1, 14, '#CBD5E1');

  // Forward twin naval artillery turret
  px(ctx, 9, 8, 6, 5, '#1E293B');
  px(ctx, 10, 9, 4, 3, '#E2E8F0');
  px(ctx, 10, 5, 1, 4, '#F1F5F9');
  px(ctx, 13, 5, 1, 4, '#F1F5F9');

  // Central Superstructure Bridge with glowing cyan windows & radar tower
  px(ctx, 8, 15, 8, 8, '#1E293B');
  px(ctx, 9, 16, 6, 6, '#CBD5E1');
  px(ctx, 10, 17, 4, 2, '#22D3EE');
  px(ctx, 10, 17, 2, 1, '#E0F2FE');
  px(ctx, 11, 19, 2, 2, '#EF4444'); // red beacon on mast

  // Aft AA missile battery
  px(ctx, 9, 25, 6, 4, '#1E293B');
  px(ctx, 10, 26, 4, 2, '#F59E0B');
  px(ctx, 11, 26, 2, 1, '#FEF08A');

  return c;
}

const NAVAL_PALETTE: Record<string, string> = {
  K: '#061124',
  S: '#64748B',
  L: '#CBD5E1',
  W: '#F1F5F9',
  D: '#334155',
  B: '#1E293B',
  R: '#EF4444',
  C: '#22D3EE',
  Y: '#FBBF24',
  O: '#0284C7',
};

const WATER_PYLON_GRID = [
  '....KKKKKK....',
  '..KKCCCCCCKK..',
  '.KCCWWWWWWCCK.',
  'KCWLSSSSSSWLWK',
  'KCLSCCCCCCSLCK',
  'KCSCRRRRRRCSCK',
  'KCSCRYYYYRCSCK',
  'KCSCRRRRRRCSCK',
  'KCLSCCCCCCSLCK',
  'KCDLDDDDDDLDWK',
  '.KCCDDDDDDCCK.',
  '..KKDDDDDDKK..',
  '....KKKKKK....',
];

function buildHeavyGunship(): HTMLCanvasElement {
  // Logical 22x18 -> 44x36 armored twin-engine assault gunship matching sector2_ocean_city
  const [c, ctx] = createCanvas(44, 36);
  px(ctx, 2, 4, 18, 10, '#090915');
  px(ctx, 6, 2, 10, 14, '#090915');
  // Swept charcoal wings with bright orange trim
  px(ctx, 3, 5, 16, 8, '#334155');
  px(ctx, 4, 6, 14, 5, '#475569');
  px(ctx, 3, 7, 16, 2, '#EA580C');
  px(ctx, 5, 7, 12, 1, '#FDBA74');
  // Armored fuselage & twin engine pods
  px(ctx, 7, 3, 8, 12, '#64748B');
  px(ctx, 8, 4, 6, 10, '#94A3B8');
  px(ctx, 9, 4, 4, 4, '#CBD5E1');
  // Glowing red-gold sensor canopy
  px(ctx, 9, 9, 4, 5, '#7F1D1D');
  px(ctx, 10, 10, 2, 3, '#F43F5E');
  px(ctx, 10, 11, 2, 1, '#FDE047');
  // Twin rear plasma thruster vents
  px(ctx, 7, 2, 2, 2, '#F97316');
  px(ctx, 13, 2, 2, 2, '#F97316');
  return c;
}

const GUNSHIP_PALETTE: Record<string, string> = {
  K: '#0B0A18',
  B: '#475569',
  L: '#94A3B8',
  D: '#1E293B',
  R: '#F43F5E',
  O: '#FB923C',
  Y: '#FDE047',
  C: '#38BDF8',
};

const ESCORT_GRID = [
  '..KKKKKKKKKKKK..',
  '.KCCCCCCCCCCCCK.',
  'KCCLLLLLLLLLLCCK',
  'KCLBBBBBBBBBBCLK',
  '.KLBBDDRRDDBBLK.',
  '..KBBDRYYRDBBK..',
  '...KBBDDDDDBK...',
  '....KBBBBBBK....',
  '.....KK..KK.....',
];

const MINE_LAYER_GRID = [
  '....KKKKKK....',
  '..KKOOOOOOKK..',
  '.KOODDDDDDOOK.',
  'KODDRRYYRRDDOK',
  'KODDRYYYYRDDOK',
  'KODDRRYYRRDDOK',
  '.KOODDDDDDOOK.',
  '..KKOOOOOOKK..',
  '....KKKKKK....',
];

const FREIGHTER_PALETTE: Record<string, string> = {
  K: '#1A1104',
  G: '#FBBF24',
  Y: '#FEF08A',
  O: '#D97706',
  B: '#78350F',
  C: '#38BDF8',
};

const FREIGHTER_GRID = [
  '....KKKKKKKK....',
  '..KKGGGGGGGGKK..',
  '.KGGYYYYYYYYGGK.',
  'KGYGGOOOOOOGGYGK',
  'KGYGOCCCCCCOGYGK',
  'KGYGOCCCCCCOGYGK',
  'KGYGGOOOOOOGGYGK',
  '.KGGGBBBBBBGGGK.',
  '..KKGGBBBBGGKK..',
  '....KK....KK....',
];

const ASTEROID_PALETTE: Record<string, string> = {
  K: '#180E0C',
  M: '#785240',
  L: '#B4886C',
  D: '#422B22',
  O: '#F97316',
  Y: '#FEF08A',
};

const ASTEROID_LARGE = [
  '....KKKKKKK.....',
  '..KKLLMMMMMKK...',
  '.KLLMMLMMMMMDK..',
  'KLLMMMOYMMMMDDK.',
  'KLMMMMOOMMMMDDDK',
  'KMMDDDDMMMMMMMDK',
  'KMMDDDMMMMOOMDDK',
  'KMMMMMMMMLOYMDDK',
  '.KMMDDDDMMMMDDK.',
  '.KDDDDDDDDDDDK..',
  '..KKDDDDDDDKK...',
  '....KKKKKKK.....',
];

const ASTEROID_SMALL = [
  '..KKKKK..',
  '.KLLMMMK.',
  'KLMOYMMDK',
  'KMMOOMDDK',
  'KMDDDDDDK',
  '.KDDDDDK.',
  '..KKKKK..',
];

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

const HIVE_DRONE_PALETTE: Record<string, string> = {
  K: '#0B1B0E',
  L: '#84CC16',
  G: '#BEF264',
  D: '#3F6212',
  M: '#E879F9',
};

const HIVE_DRONE = [
  '..KK..KK..',
  '.KGGKKGGK.',
  'KGLMMMMGLK',
  '.KLMMMMDK.',
  'KGDLDDLDGK',
  '.KKDDDDKK.',
  '...KKKK...',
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
    scout: makePixelCanvas(SCOUT_GRID, SCOUT_PALETTE, 2),
    viper: makePixelCanvas(VIPER_GRID, VIPER_PALETTE, 2),
    jungleTurretBase: makePixelCanvas(JUNGLE_TURRET_BASE, TURRET_PALETTE, 2),
    jungleTurretHead: makePixelCanvas(JUNGLE_TURRET_HEAD, TURRET_PALETTE, 2),
    navalShip: buildNavalDestroyer(),
    waterPylon: makePixelCanvas(WATER_PYLON_GRID, NAVAL_PALETTE, 2),
    gunship: buildHeavyGunship(),
    escort: makePixelCanvas(ESCORT_GRID, GUNSHIP_PALETTE, 2),
    mineLayer: makePixelCanvas(MINE_LAYER_GRID, GUNSHIP_PALETTE, 2),
    freighter: makePixelCanvas(FREIGHTER_GRID, FREIGHTER_PALETTE, 2),
    asteroidLarge: makePixelCanvas(ASTEROID_LARGE, ASTEROID_PALETTE, 3),
    asteroidSmall: makePixelCanvas(ASTEROID_SMALL, ASTEROID_PALETTE, 2),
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
    hiveDrone: makePixelCanvas(HIVE_DRONE, HIVE_DRONE_PALETTE, 2),
  };
  return cachedAtlas;
}
