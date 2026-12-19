// High-detail 16-bit pixel-art boss sprite generator matching the Game Design Document concept art.

export interface BossSpriteSet {
  bastionHull: HTMLCanvasElement;
  bastionHullCoreOpen: HTMLCanvasElement;
  bastionWingLeft: HTMLCanvasElement;
  bastionWingRight: HTMLCanvasElement;
  bastionWingRuinedLeft: HTMLCanvasElement;
  bastionWingRuinedRight: HTMLCanvasElement;
  twinCyan: HTMLCanvasElement;
  twinRed: HTMLCanvasElement;
  drillerHead: HTMLCanvasElement;
  drillerHeadRoar: HTMLCanvasElement;
  drillerSeg: HTMLCanvasElement;
  aegisCore: HTMLCanvasElement;
  aegisPrism: HTMLCanvasElement;
  vesperaQueen: HTMLCanvasElement;
  vesperaQueenPhase3: HTMLCanvasElement;
  vesperaDrone: HTMLCanvasElement;
  vesperaDroneHitFlash: HTMLCanvasElement;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// Crisp pixel-block helper (draws in 2x2 authentic 16-bit pixels)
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

function mirrorHorizontal(src: HTMLCanvasElement): HTMLCanvasElement {
  const [c, ctx] = createCanvas(src.width, src.height);
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

// =========================================================================
// STAGE 1 BOSS: IRONCLAD BASTION (Modular Armored Dreadnought Battleship)
// =========================================================================
function buildBastionHull(coreOpen: boolean): HTMLCanvasElement {
  // Logical 100x60 pixel grid -> 200x120 crisp 16-bit sprite
  const [c, ctx] = createCanvas(200, 120);

  // Dark silhouette outline
  px(ctx, 20, 4, 60, 44, '#060A17');
  px(ctx, 12, 12, 76, 32, '#060A17');
  px(ctx, 26, 46, 16, 12, '#060A17'); // left forward mandible
  px(ctx, 58, 46, 16, 12, '#060A17'); // right forward mandible
  px(ctx, 26, 1, 14, 6, '#060A17'); // rear thrusters
  px(ctx, 60, 1, 14, 6, '#060A17');

  // Rear quad ion thruster nacelles
  for (const tx of [28, 62]) {
    px(ctx, tx, 2, 10, 6, '#334155');
    px(ctx, tx + 2, 2, 6, 3, '#64748B');
    px(ctx, tx + 2, 1, 6, 2, '#38BDF8');
    px(ctx, tx + 3, 1, 4, 1, '#E0F2FE');
  }

  // Main beveled slate-blue armor deck
  px(ctx, 14, 14, 72, 28, '#293852');
  px(ctx, 22, 6, 56, 40, '#3B5175');
  px(ctx, 24, 8, 52, 34, '#4F6B96');

  // Specular metallic highlight strips & armored spine plates
  px(ctx, 26, 8, 48, 3, '#7E9CC9');
  px(ctx, 26, 11, 12, 26, '#6483B3');
  px(ctx, 62, 11, 12, 26, '#6483B3');
  px(ctx, 28, 12, 8, 22, '#94B2DC');
  px(ctx, 64, 12, 8, 22, '#94B2DC');

  // Recessed panel seams & steel rivets
  px(ctx, 22, 20, 56, 1, '#1A2538');
  px(ctx, 22, 34, 56, 1, '#1A2538');
  px(ctx, 38, 8, 1, 36, '#1A2538');
  px(ctx, 61, 8, 1, 36, '#1A2538');
  for (let rx = 24; rx <= 74; rx += 6) {
    px(ctx, rx, 10, 1, 1, '#CBD5E1');
    px(ctx, rx, 36, 1, 1, '#1E293B');
  }

  // Twin armored forward mandibles framing the Twin Laser emitter channel
  for (const mx of [28, 60]) {
    px(ctx, mx, 42, 12, 14, '#3B5175');
    px(ctx, mx + 2, 43, 8, 11, '#6483B3');
    px(ctx, mx + 3, 44, 4, 9, '#94B2DC');
    px(ctx, mx + 1, 54, 10, 2, '#1E293B');
    // Recessed missile bay racks on outer cheeks
    px(ctx, mx === 28 ? 16 : 74, 24, 10, 12, '#151E30');
    for (let my = 26; my <= 33; my += 3) {
      px(ctx, mx === 28 ? 17 : 75, my, 8, 2, '#94A3B8');
      px(ctx, mx === 28 ? 18 : 80, my, 2, 2, '#EF4444');
    }
  }

  // Forward twin laser emitter trench
  px(ctx, 41, 38, 18, 14, '#111827');
  px(ctx, 43, 40, 4, 10, coreOpen ? '#22D3EE' : '#334155');
  px(ctx, 53, 40, 4, 10, coreOpen ? '#22D3EE' : '#334155');
  if (coreOpen) {
    px(ctx, 44, 41, 2, 8, '#E0F2FE');
    px(ctx, 54, 41, 2, 8, '#E0F2FE');
  }

  // Central Golden-Ringed Reactor Core Assembly
  px(ctx, 39, 13, 22, 22, '#0A0F1D');
  px(ctx, 40, 14, 20, 20, '#B45309'); // bronze shadow
  px(ctx, 41, 15, 18, 18, '#F59E0B'); // gold ring
  px(ctx, 43, 15, 14, 3, '#FEF08A'); // top gold specular
  // Reactor clamps at 4 cardinal points
  px(ctx, 48, 12, 4, 4, '#CBD5E1');
  px(ctx, 48, 32, 4, 4, '#CBD5E1');
  px(ctx, 38, 22, 4, 4, '#CBD5E1');
  px(ctx, 58, 22, 4, 4, '#CBD5E1');

  // Inner reactor housing
  px(ctx, 43, 17, 14, 14, '#082F49');
  if (coreOpen) {
    px(ctx, 44, 18, 12, 12, '#06B6D4');
    px(ctx, 46, 20, 8, 8, '#67E8F9');
    px(ctx, 48, 22, 4, 4, '#FFFFFF');
    // Radiant energy spokes
    px(ctx, 49, 18, 2, 12, '#E0F2FE');
    px(ctx, 44, 23, 12, 2, '#E0F2FE');
  } else {
    // Armored iris shutter partially closed
    px(ctx, 44, 18, 12, 12, '#334155');
    px(ctx, 45, 19, 10, 10, '#475569');
    px(ctx, 47, 21, 6, 6, '#0EA5E9');
    px(ctx, 49, 23, 2, 2, '#E0F2FE');
  }

  return c;
}

function buildBastionWingLeft(ruined: boolean): HTMLCanvasElement {
  // Logical 36x42 -> 72x84 sprite
  const [c, ctx] = createCanvas(72, 84);
  if (ruined) {
    px(ctx, 18, 8, 16, 22, '#090D1A');
    px(ctx, 20, 10, 12, 18, '#1E293B');
    px(ctx, 22, 12, 8, 12, '#334155');
    px(ctx, 20, 18, 5, 5, '#0F172A');
    px(ctx, 24, 14, 3, 3, '#EA580C');
    px(ctx, 25, 15, 1, 1, '#FDE047');
    return c;
  }

  // Swept heavy armor wing silhouette
  px(ctx, 6, 4, 28, 28, '#060A17');
  px(ctx, 2, 10, 32, 18, '#060A17');
  px(ctx, 8, 6, 26, 24, '#3B5175');
  px(ctx, 4, 12, 28, 14, '#4F6B96');
  px(ctx, 6, 12, 24, 4, '#7E9CC9');
  // Recessed vents & rivets
  px(ctx, 12, 18, 16, 2, '#1A2538');
  px(ctx, 16, 8, 12, 3, '#293852');
  px(ctx, 8, 14, 2, 2, '#CBD5E1');
  px(ctx, 26, 14, 2, 2, '#CBD5E1');

  // Glowing crimson power battery pod
  px(ctx, 12, 20, 14, 10, '#0A0814');
  px(ctx, 13, 21, 12, 8, '#991B1B');
  px(ctx, 14, 22, 10, 5, '#EF4444');
  px(ctx, 16, 23, 6, 2, '#FCA5A5');

  // Triple forward plasma cannons
  for (const cx of [10, 17, 24]) {
    px(ctx, cx, 29, 4, 11, '#090D1C');
    px(ctx, cx + 1, 29, 2, 10, '#94A3B8');
    px(ctx, cx + 1, 37, 2, 3, '#F43F5E');
    px(ctx, cx + 1, 39, 2, 1, '#FEF08A');
  }

  return c;
}

// =========================================================================
// STAGE 2 BOSS: CASTOR & POLLUX (Detailed Twin Sea-Skimming Interceptors)
// =========================================================================
function buildTwinInterceptor(variant: 'cyan' | 'red'): HTMLCanvasElement {
  // Logical 30x26 -> 60x52 sprite
  const [c, ctx] = createCanvas(60, 52);
  const dark = variant === 'cyan' ? '#0C4A6E' : '#7F1D1D';
  const mid = variant === 'cyan' ? '#0284C7' : '#DC2626';
  const hi = variant === 'cyan' ? '#38BDF8' : '#F87171';
  const trim = variant === 'cyan' ? '#E0F2FE' : '#FECACA';
  const accent = variant === 'cyan' ? '#FBBF24' : '#38BDF8';

  // Dark outline
  px(ctx, 12, 2, 6, 22, '#070A16');
  px(ctx, 2, 8, 26, 10, '#070A16');
  px(ctx, 6, 6, 18, 14, '#070A16');

  // Swept forward wings
  px(ctx, 3, 9, 24, 8, dark);
  px(ctx, 4, 10, 22, 5, mid);
  px(ctx, 5, 10, 20, 2, hi);
  // Wingtip plasma tether nodes
  px(ctx, 2, 10, 3, 6, '#1E293B');
  px(ctx, 25, 10, 3, 6, '#1E293B');
  px(ctx, 2, 12, 2, 3, accent);
  px(ctx, 26, 12, 2, 3, accent);

  // Armored fuselage spine
  px(ctx, 11, 3, 8, 20, '#334155');
  px(ctx, 12, 4, 6, 18, '#94A3B8');
  px(ctx, 13, 4, 4, 17, trim);

  // Glowing cockpit canopy (pointing downward toward player)
  px(ctx, 13, 13, 4, 7, '#0F172A');
  px(ctx, 14, 14, 2, 5, accent);
  px(ctx, 14, 15, 1, 2, '#FFFFFF');

  // Rear twin engine thrusters
  px(ctx, 10, 2, 3, 3, '#F97316');
  px(ctx, 17, 2, 3, 3, '#F97316');
  px(ctx, 11, 1, 1, 2, '#FEF08A');
  px(ctx, 18, 1, 1, 2, '#FEF08A');

  return c;
}

// =========================================================================
// STAGE 3 BOSS: CORE-DRILLER (Riveted Mechanical Space Leviathan)
// =========================================================================
function buildDrillerHead(roaring: boolean): HTMLCanvasElement {
  // Logical 38x34 -> 76x68 sprite
  const [c, ctx] = createCanvas(76, 68);

  // Heavy silhouette
  px(ctx, 8, 3, 22, 24, '#0D0609');
  px(ctx, 4, 8, 30, 16, '#0D0609');
  px(ctx, 11, 25, 16, 7, '#0D0609');

  // Swept dorsal steel horns
  px(ctx, 5, 5, 5, 8, '#475569');
  px(ctx, 6, 6, 3, 5, '#CBD5E1');
  px(ctx, 28, 5, 5, 8, '#475569');
  px(ctx, 29, 6, 3, 5, '#CBD5E1');

  // Crimson-and-gunmetal riveted cranium
  px(ctx, 6, 9, 26, 14, '#7F1D1D');
  px(ctx, 9, 5, 20, 20, '#B91C1C');
  px(ctx, 11, 7, 16, 14, '#DC2626');
  px(ctx, 13, 7, 12, 4, '#F87171');

  // Steel armored snout bridge & rivets
  px(ctx, 15, 6, 8, 16, '#475569');
  px(ctx, 16, 7, 6, 14, '#94A3B8');
  px(ctx, 17, 8, 4, 10, '#CBD5E1');
  for (let ry = 8; ry <= 18; ry += 4) {
    px(ctx, 11, ry, 1, 1, '#FCA5A5');
    px(ctx, 26, ry, 1, 1, '#FCA5A5');
  }

  // Fierce glowing furnace eyes
  px(ctx, 10, 14, 5, 4, '#180608');
  px(ctx, 23, 14, 5, 4, '#180608');
  px(ctx, 11, 15, 3, 2, '#F97316');
  px(ctx, 24, 15, 3, 2, '#F97316');
  px(ctx, 12, 15, 2, 1, '#FEF08A');
  px(ctx, 25, 15, 2, 1, '#FEF08A');

  // Mechanical jaw & blazing furnace maw
  px(ctx, 12, 22, 14, 8, '#334155');
  px(ctx, 14, 24, 10, 6, roaring ? '#EA580C' : '#7C2D12');
  px(ctx, 15, 25, 8, 4, roaring ? '#FACC15' : '#F97316');
  if (roaring) {
    px(ctx, 17, 26, 4, 3, '#FFFFFF');
  }
  // Steel mechanical fangs
  for (const fx of [13, 16, 20, 23]) {
    px(ctx, fx, 23, 2, 3, '#E2E8F0');
    px(ctx, fx, 29, 2, 2, '#CBD5E1');
  }

  return c;
}

function buildDrillerSegment(): HTMLCanvasElement {
  // Logical 30x24 -> 60x48 sprite
  const [c, ctx] = createCanvas(60, 48);

  px(ctx, 4, 3, 22, 18, '#0D0609');
  px(ctx, 2, 6, 26, 12, '#0D0609');

  // Crimson armored hull ribs
  px(ctx, 5, 4, 20, 16, '#7F1D1D');
  px(ctx, 7, 5, 16, 14, '#B91C1C');
  px(ctx, 9, 6, 12, 5, '#EF4444');

  // Central gunmetal spine coupler & rivets
  px(ctx, 11, 4, 8, 16, '#334155');
  px(ctx, 12, 5, 6, 14, '#64748B');
  px(ctx, 13, 6, 4, 10, '#94A3B8');
  px(ctx, 14, 8, 2, 2, '#E2E8F0');
  px(ctx, 14, 14, 2, 2, '#E2E8F0');

  // Fiery orange side thruster vents
  px(ctx, 2, 8, 3, 8, '#475569');
  px(ctx, 25, 8, 3, 8, '#475569');
  px(ctx, 1, 10, 2, 4, '#F97316');
  px(ctx, 27, 10, 2, 4, '#F97316');
  px(ctx, 1, 11, 1, 2, '#FEF08A');
  px(ctx, 28, 11, 1, 2, '#FEF08A');

  return c;
}

// =========================================================================
// STAGE 4 BOSS: AEGIS-9 (Crystalline Neon-Magenta & Turquoise Prism Fortress)
// =========================================================================
function buildAegisCore(): HTMLCanvasElement {
  // 96x96 crisp pixelated crystalline icosahedron star
  const [c, ctx] = createCanvas(96, 96);
  const cx = 48;
  const cy = 48;

  // Outer 8 turquoise beveled crystal spikes
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const tipX = cx + Math.cos(ang) * 44;
    const tipY = cy + Math.sin(ang) * 44;
    const leftX = cx + Math.cos(ang - 0.32) * 22;
    const leftY = cy + Math.sin(ang - 0.32) * 22;
    const rightX = cx + Math.cos(ang + 0.32) * 22;
    const rightY = cy + Math.sin(ang + 0.32) * 22;

    // Dark facet half
    ctx.fillStyle = i % 2 === 0 ? '#0E7490' : '#86198F';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.fill();

    // Bright lit facet half
    ctx.fillStyle = i % 2 === 0 ? '#22D3EE' : '#E879F9';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(leftX, leftY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#09091C';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Inner faceted magenta-cyan icosahedron shell
  ctx.fillStyle = '#A21CAF';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * 24;
    const y = cy + Math.sin(a) * 24;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#67E8F9';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Geometric inner facets
  ctx.strokeStyle = '#F0ABFC';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
    ctx.stroke();
  }

  // Radiant star core
  ctx.fillStyle = '#22D3EE';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function buildAegisPrism(): HTMLCanvasElement {
  const [c, ctx] = createCanvas(36, 36);
  // Left lit facet
  ctx.fillStyle = '#22D3EE';
  ctx.beginPath();
  ctx.moveTo(18, 2);
  ctx.lineTo(4, 18);
  ctx.lineTo(18, 34);
  ctx.closePath();
  ctx.fill();
  // Right shaded facet
  ctx.fillStyle = '#0E7490';
  ctx.beginPath();
  ctx.moveTo(18, 2);
  ctx.lineTo(32, 18);
  ctx.lineTo(18, 34);
  ctx.closePath();
  ctx.fill();
  // Magenta neon core crystal
  ctx.fillStyle = '#E879F9';
  ctx.beginPath();
  ctx.moveTo(18, 9);
  ctx.lineTo(25, 18);
  ctx.lineTo(18, 27);
  ctx.lineTo(11, 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(16, 16, 4, 4);
  ctx.strokeStyle = '#09091C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 2);
  ctx.lineTo(32, 18);
  ctx.lineTo(18, 34);
  ctx.lineTo(4, 18);
  ctx.closePath();
  ctx.stroke();
  return c;
}

// =========================================================================
// STAGE 5 FINAL BOSS: VESPERA HIVE (Iridescent Purple & Gold Queen Carrier)
// =========================================================================
function buildVesperaQueen(phase3: boolean): HTMLCanvasElement {
  // Logical 58x48 -> 116x96 sprite
  const [c, ctx] = createCanvas(116, 96);

  // Dark royal silhouette
  px(ctx, 10, 6, 38, 30, '#0D0518');
  px(ctx, 4, 14, 50, 20, '#0D0518');
  px(ctx, 14, 34, 12, 12, '#0D0518'); // left mandible
  px(ctx, 32, 34, 12, 12, '#0D0518'); // right mandible

  // Side armored wing pods & biomechanical cannons
  for (const sx of [5, 45]) {
    px(ctx, sx, 16, 8, 16, '#4C1D95');
    px(ctx, sx + 1, 17, 6, 12, '#7E22CE');
    px(ctx, sx + 2, 18, 4, 4, '#C084FC');
    px(ctx, sx + 2, 30, 4, 7, '#334155');
    px(ctx, sx + 3, 35, 2, 3, '#E879F9');
  }

  // Iridescent layered violet queen carapace
  px(ctx, 12, 8, 34, 26, '#581C87');
  px(ctx, 14, 10, 30, 22, '#7E22CE');
  px(ctx, 17, 11, 24, 16, '#9333EA');
  px(ctx, 20, 12, 18, 6, '#C084FC');

  // Biomechanical steel ribs & dark vents
  px(ctx, 15, 24, 28, 6, '#1E293B');
  for (let rx = 17; rx <= 39; rx += 4) {
    px(ctx, rx, 25, 2, 4, '#64748B');
  }

  // Ornate Golden Royal Crown & Crest Plates
  px(ctx, 21, 5, 16, 6, '#B45309');
  px(ctx, 22, 6, 14, 4, '#F59E0B');
  px(ctx, 24, 6, 10, 2, '#FEF08A');
  // Golden shoulder plates
  px(ctx, 11, 12, 8, 8, '#D97706');
  px(ctx, 12, 13, 6, 5, '#FBBF24');
  px(ctx, 39, 12, 8, 8, '#D97706');
  px(ctx, 40, 13, 6, 5, '#FBBF24');

  // Forward armored golden pincer mandibles
  for (const mx of [15, 33]) {
    px(ctx, mx, 32, 10, 12, '#B45309');
    px(ctx, mx + 1, 33, 8, 9, '#F59E0B');
    px(ctx, mx + 2, 34, 5, 5, '#FEF08A');
    px(ctx, mx + 3, 41, 4, 3, '#CBD5E1');
  }

  // 5 Luminous Cyan Compound Sensory Eyes (glowing crimson-gold in Phase 3!)
  const eyeOuter = phase3 ? '#F43F5E' : '#06B6D4';
  const eyeCore = phase3 ? '#FEF08A' : '#E0F2FE';
  // Center crown eye
  px(ctx, 27, 13, 4, 5, '#090414');
  px(ctx, 28, 14, 2, 3, eyeOuter);
  px(ctx, 28, 14, 1, 1, eyeCore);
  // Four side eyes
  for (const [ex, ey] of [
    [20, 18],
    [34, 18],
    [23, 21],
    [31, 21],
  ]) {
    px(ctx, ex, ey, 4, 3, '#090414');
    px(ctx, ex + 1, ey + 1, 2, 1, eyeOuter);
    px(ctx, ex + 1, ey, 1, 1, eyeCore);
  }

  // Exposed pulsing central bio-core between mandibles
  px(ctx, 25, 30, 8, 8, '#090414');
  px(ctx, 26, 31, 6, 6, phase3 ? '#F43F5E' : '#E879F9');
  px(ctx, 27, 32, 4, 4, phase3 ? '#FDE047' : '#FFFFFF');

  return c;
}

function buildVesperaDrone(): HTMLCanvasElement {
  // Logical 19x17 -> 38x34 high-detail 16-bit biomechanical wasp shield drone
  const [c, ctx] = createCanvas(38, 34);

  // Dark crisp silhouette outline
  px(ctx, 1, 2, 6, 5, '#070E07');
  px(ctx, 12, 2, 6, 5, '#070E07');
  px(ctx, 2, 9, 5, 5, '#070E07');
  px(ctx, 12, 9, 5, 5, '#070E07');
  px(ctx, 6, 2, 7, 13, '#090414');
  px(ctx, 4, 5, 11, 7, '#090414');
  px(ctx, 7, 14, 2, 3, '#090414');
  px(ctx, 10, 14, 2, 3, '#090414');

  // Four swept iridescent neon-lime insectoid wings with vein ribs
  // Upper pair
  px(ctx, 2, 3, 5, 3, '#4D7C0F');
  px(ctx, 12, 3, 5, 3, '#4D7C0F');
  px(ctx, 2, 3, 4, 2, '#84CC16');
  px(ctx, 13, 3, 4, 2, '#84CC16');
  px(ctx, 2, 3, 2, 1, '#D9F99D');
  px(ctx, 15, 3, 2, 1, '#D9F99D');
  // Lower pair
  px(ctx, 3, 10, 4, 3, '#3F6212');
  px(ctx, 12, 10, 4, 3, '#3F6212');
  px(ctx, 3, 10, 3, 2, '#65A30D');
  px(ctx, 13, 10, 3, 2, '#65A30D');
  px(ctx, 3, 10, 2, 1, '#BEF264');
  px(ctx, 14, 10, 2, 1, '#BEF264');

  // Armored metallic-violet biomechanical thorax + gold shoulder plates
  px(ctx, 7, 3, 5, 11, '#334155');
  px(ctx, 6, 5, 7, 7, '#581C87');
  px(ctx, 7, 4, 5, 8, '#7E22CE');
  px(ctx, 5, 6, 2, 4, '#D97706');
  px(ctx, 12, 6, 2, 4, '#D97706');
  px(ctx, 5, 6, 1, 2, '#FDE047');
  px(ctx, 13, 6, 1, 2, '#FDE047');

  // Twin forward stinger barrels
  px(ctx, 7, 13, 2, 3, '#94A3B8');
  px(ctx, 10, 13, 2, 3, '#94A3B8');
  px(ctx, 7, 15, 1, 1, '#BEF264');
  px(ctx, 11, 15, 1, 1, '#BEF264');

  // Luminous golden-cyan central hive sensor eye
  px(ctx, 8, 6, 3, 4, '#090414');
  px(ctx, 8, 6, 3, 3, '#22D3EE');
  px(ctx, 9, 7, 1, 2, '#FFFFFF');
  px(ctx, 9, 4, 1, 1, '#FDE047');

  return c;
}

function buildSilhouetteFlash(src: HTMLCanvasElement): HTMLCanvasElement {
  const [c, ctx] = createCanvas(src.width, src.height);
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, src.width, src.height);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

let cachedBossSprites: BossSpriteSet | null = null;

export function getBossSprites(): BossSpriteSet {
  if (cachedBossSprites) return cachedBossSprites;
  const wingLeft = buildBastionWingLeft(false);
  const wingRuinedLeft = buildBastionWingLeft(true);
  const vesperaDrone = buildVesperaDrone();
  cachedBossSprites = {
    bastionHull: buildBastionHull(false),
    bastionHullCoreOpen: buildBastionHull(true),
    bastionWingLeft: wingLeft,
    bastionWingRight: mirrorHorizontal(wingLeft),
    bastionWingRuinedLeft: wingRuinedLeft,
    bastionWingRuinedRight: mirrorHorizontal(wingRuinedLeft),
    twinCyan: buildTwinInterceptor('cyan'),
    twinRed: buildTwinInterceptor('red'),
    drillerHead: buildDrillerHead(false),
    drillerHeadRoar: buildDrillerHead(true),
    drillerSeg: buildDrillerSegment(),
    aegisCore: buildAegisCore(),
    aegisPrism: buildAegisPrism(),
    vesperaQueen: buildVesperaQueen(false),
    vesperaQueenPhase3: buildVesperaQueen(true),
    vesperaDrone,
    vesperaDroneHitFlash: buildSilhouetteFlash(vesperaDrone),
  };
  return cachedBossSprites;
}
