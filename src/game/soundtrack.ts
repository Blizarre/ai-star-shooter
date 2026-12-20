// Epic 16-Bar (256-Step) Multi-Section Hybrid Synth-Orchestral Soundtrack
// Each track features 4 evolving 4-bar sections:
//   Section A  (steps   0..63): Iconic main theme & driving groove
//   Section A' (steps  64..127): Escalated variation + counter-melody weave
//   Section B  (steps 128..191): Dramatic harmonic lift / emotional bridge
//   Section C  (steps 192..255): Full climax with octave sheen, ride/taiko urgency & turnaround

export type MusicTrack =
  | 'title'
  | 'jungle'
  | 'sea'
  | 'asteroid'
  | 'nebula'
  | 'armada'
  | 'boss'
  | 'shop';

export type LeadTimbre =
  | 'heroicBrass'
  | 'shredGuitar'
  | 'orchestralStrings'
  | 'crystalSynth'
  | 'warHorn'
  | 'velvetKeys';

export type CounterTimbre =
  | 'orchestralStrings'
  | 'heroicBrass'
  | 'warHorn'
  | 'crystalSynth'
  | 'velvetKeys';

export type ArpTimbre = 'marimba' | 'bell' | 'pluck' | 'chime';
export type DrumStyle = 'heroic' | 'jungle' | 'ocean' | 'rock' | 'cosmic' | 'armada' | 'boss' | 'funk';
export type BassStyle = 'driving' | 'gallop' | 'reese' | 'syncopated' | 'octave' | 'funk';

export const TRACK_STEPS = 256;
export const CHORDS_PER_TRACK = 32; // 32 half-bar chords across 16 bars (every 8 steps)

export interface TrackArrangement {
  name: string;
  bpm: number;
  swing: number; // 0..0.14 subtle 16th-note swing
  leadTimbre: LeadTimbre;
  counterTimbre: CounterTimbre;
  arpTimbre: ArpTimbre;
  bassStyle: BassStyle;
  drumStyle: DrumStyle;
  reverbMix: number; // Stereo hall reverb send level
  echoMix: number; // Stereo ping-pong delay send level
  lead: number[]; // 256 16th-note steps (0 = rest, -1 = sustain previous note)
  counter: number[]; // 256 16th-note steps (harmony / call-and-response / contrapuntal line)
  bass: number[]; // 256 16th-note steps
  arp: number[]; // 256 16th-note steps (driving ostinato / arpeggio)
  chords: number[][]; // 32 half-bar chords (each triggered every 8 steps)
  brassHits: number[]; // step indices (0..255) for orchestral/synth-brass stabs
  impactHits: number[]; // step indices (0..255) for cinematic sub-boom / taiko impacts
}

const _ = 0;
const H = -1;

// Build a 256-step rhythmic bassline from 32 half-bar root/fifth/octave patterns
// while escalating urgency in Sections B and C.
function buildBassTrack(
  roots: number[],
  style: BassStyle
): number[] {
  const out: number[] = [];
  for (let c = 0; c < CHORDS_PER_TRACK; c++) {
    const r = roots[c];
    const rHi = r + 12;
    const fifth = r + 7;
    const nextR = roots[(c + 1) % CHORDS_PER_TRACK];
    const section = c >> 3; // 0=A, 1=A', 2=B, 3=C
    const isTurnaround = (c & 7) === 7;
    const leadIn = nextR > r ? nextR - 1 : nextR + 2;

    if (style === 'driving') {
      // Relentless 16th synthwave / arcade pulse with octave lifts and climax drive
      if (section === 2 && !isTurnaround) {
        out.push(r, H, r, rHi, r, r, fifth, rHi);
      } else if (section === 3) {
        out.push(r, r, rHi, r, r, rHi, fifth, isTurnaround ? leadIn : rHi);
      } else {
        out.push(r, _, r, rHi, r, _, fifth, isTurnaround ? leadIn : r);
      }
    } else if (style === 'gallop') {
      // Aggressive metal / boss galloping 16ths (da-da-DA da-da-DA)
      if (section === 2 && !isTurnaround) {
        out.push(r, H, r, fifth, r, r, rHi, fifth);
      } else {
        out.push(r, r, rHi, r, r, fifth, rHi, isTurnaround ? leadIn : fifth);
      }
    } else if (style === 'octave') {
      // High-speed jet-fighter pumping octaves (Ace Combat / OutRun energy)
      if (section === 2 && !isTurnaround) {
        out.push(r, rHi, r, rHi, fifth, rHi, r, rHi);
      } else {
        out.push(r, rHi, r, r, rHi, r, fifth, isTurnaround ? leadIn : rHi);
      }
    } else if (style === 'reese') {
      // Deep pulsing cosmic synth bass with soaring sustain in Section B and intense 16ths in C
      if (section === 2) {
        out.push(r, H, H, H, r, H, fifth, rHi);
      } else if (section === 3) {
        out.push(r, rHi, r, rHi, r, fifth, rHi, isTurnaround ? leadIn : fifth);
      } else {
        out.push(r, _, rHi, _, r, _, rHi, isTurnaround ? leadIn : fifth);
      }
    } else if (style === 'syncopated') {
      // Driving tribal/adventure syncopation with urgent climax lift
      if (section === 3) {
        out.push(r, r, rHi, r, fifth, r, rHi, isTurnaround ? leadIn : fifth);
      } else {
        out.push(r, _, r, rHi, _, r, fifth, isTurnaround ? leadIn : rHi);
      }
    } else {
      // Smooth orbital-hangar fusion bass groove
      out.push(r, _, _, r, rHi, _, fifth, isTurnaround ? leadIn : _);
    }
  }
  return out;
}

// Build a 256-step harmonic ostinato / arpeggio from the 32 half-bar chords.
// Evolves pattern density across A, A', B, and C so it breathes and builds urgency!
function buildArpTrack(
  chords: number[][],
  mode: 'cinematic' | 'tribal' | 'cascade' | 'urgent' | 'cosmic' | 'lounge'
): number[] {
  const out: number[] = [];
  for (let c = 0; c < CHORDS_PER_TRACK; c++) {
    const ch = chords[c];
    const n0 = ch[0] + 12;
    const n1 = ch[1] + 12;
    const n2 = ch[2] + 12;
    const n3 = (ch[3] ?? ch[0] + 12) + 12;
    const hi = ch[0] + 24;
    const section = c >> 3;

    if (mode === 'cinematic') {
      if (section === 0) out.push(n0, _, n1, n2, n3, _, n2, n1);
      else if (section === 1) out.push(n0, n1, n2, n3, n2, n1, n2, n3);
      else if (section === 2) out.push(n0, n2, n3, hi, n3, n2, n1, n2);
      else out.push(n0, n1, n2, n3, hi, n3, n2, n3);
    } else if (mode === 'tribal') {
      if (section === 2) out.push(n0, _, n2, _, n3, n2, n1, _);
      else if (section === 3) out.push(n0, n1, n2, n3, n2, n3, hi, n3);
      else out.push(n0, _, n1, n2, _, n1, n2, n3);
    } else if (mode === 'cascade') {
      if (section === 3) out.push(n0, n1, n2, n3, hi, n3, n2, n1);
      else out.push(n0, n1, n2, n3, n2, n1, n0, n2);
    } else if (mode === 'urgent') {
      // Relentless 16th string-spiccato / synth ostinato
      if (section === 0) out.push(n0, n2, n0, n3, n0, n2, n1, n2);
      else if (section === 2) out.push(n0, n1, n2, hi, n2, n1, n3, n2);
      else out.push(n0, n2, n3, hi, n3, n2, n1, n3);
    } else if (mode === 'cosmic') {
      if (section === 0) out.push(n0, n1, n2, n3, hi, n3, n2, n1);
      else if (section === 2) out.push(n0, n2, hi, n3, n2, hi, n3, n1);
      else out.push(n0, n1, n3, hi, n3, n2, hi, n3);
    } else {
      // Lounge shimmer
      if (section === 2) out.push(_, n1, n2, _, n3, _, hi, n3);
      else out.push(_, _, n1, _, n2, _, n3, _);
    }
  }
  return out;
}

// ============================================================================
// 1. TITLE — "STAR-X 7: Starlight Overture" (E Minor -> G Major Lift -> Climax)
// ============================================================================
const TITLE_CHORDS: number[][] = [
  // A (Em - Em/D - Cmaj7 - C - G/D - D - B - B7)
  [52, 55, 59, 64], [50, 55, 59, 64], [48, 52, 55, 59], [48, 52, 55, 60],
  [50, 55, 59, 62], [50, 54, 57, 62], [47, 51, 54, 59], [47, 51, 57, 59],
  // A' (Em - G - Cmaj7 - Am7 - F#m7b5 - B7 - Em - B7)
  [52, 55, 59, 64], [43, 55, 59, 62], [48, 52, 55, 59], [45, 52, 55, 60],
  [42, 48, 52, 57], [47, 51, 57, 59], [52, 55, 59, 64], [47, 51, 54, 59],
  // B (Cmaj7 - D - Em - G - Cmaj7 - D - Bm7 - B7) — Grand Heroic Lift
  [48, 52, 55, 59], [50, 54, 57, 62], [52, 55, 59, 64], [43, 55, 59, 62],
  [48, 52, 55, 59], [50, 54, 57, 62], [47, 50, 54, 59], [47, 51, 57, 59],
  // C (Em - C - D - Bm - C - Am - Bsus4 - B7) — Full Anthem Climax
  [52, 55, 59, 64], [48, 52, 55, 60], [50, 54, 57, 62], [47, 50, 54, 59],
  [48, 52, 55, 60], [45, 52, 57, 60], [47, 52, 54, 59], [47, 51, 57, 59],
];

const TITLE_ROOTS = [
  40, 38, 36, 36, 43, 38, 35, 35,
  40, 43, 36, 33, 42, 35, 40, 35,
  36, 38, 40, 43, 36, 38, 35, 35,
  40, 36, 38, 35, 36, 33, 35, 35,
];

// ============================================================================
// 2. STAGE 1: EMERALD JUNGLE — "Emerald Canopy Assault" (D Minor / F Major Lift)
// ============================================================================
const JUNGLE_CHORDS: number[][] = [
  // A (Dm7 - Dm/C - Bbmaj7 - C - Gm7 - Dm - Asus4 - A7)
  [50, 53, 57, 60], [48, 53, 57, 62], [46, 50, 53, 57], [48, 52, 55, 60],
  [43, 50, 53, 58], [50, 53, 57, 62], [45, 50, 52, 57], [45, 49, 52, 55],
  // A' (Dm - C - Bb - Am7 - Gm7 - Bb - C - A7)
  [50, 53, 57, 62], [48, 52, 55, 60], [46, 50, 53, 58], [45, 52, 55, 60],
  [43, 50, 53, 58], [46, 50, 53, 58], [48, 52, 55, 60], [45, 49, 55, 57],
  // B (F - C - Dm - Bb - Gm7 - C - Dm - A7) — Sunlit Canopy Soar
  [41, 53, 57, 60], [48, 52, 55, 60], [50, 53, 57, 62], [46, 50, 53, 58],
  [43, 50, 53, 58], [48, 52, 55, 60], [50, 53, 57, 62], [45, 49, 52, 57],
  // C (Dm - Bb - C - Dm - Gm - Bb - Asus4 - A7) — Urgent Pursuit Climax
  [50, 53, 57, 62], [46, 50, 53, 58], [48, 52, 55, 60], [50, 53, 57, 62],
  [43, 50, 55, 58], [46, 50, 53, 58], [45, 50, 52, 57], [45, 49, 55, 57],
];

const JUNGLE_ROOTS = [
  38, 36, 34, 36, 43, 38, 33, 33,
  38, 36, 34, 33, 43, 34, 36, 33,
  41, 36, 38, 34, 43, 36, 38, 33,
  38, 34, 36, 38, 43, 34, 33, 33,
];

// ============================================================================
// 3. STAGE 2: AZURE ARCHIPELAGO — "Azure Horizon Overdrive" (G Major / E Minor)
// ============================================================================
const SEA_CHORDS: number[][] = [
  // A (Cmaj7 - D - Bm7 - Em7 - Am7 - D7 - G - D/F#)
  [48, 52, 55, 59], [50, 54, 57, 62], [47, 50, 54, 59], [52, 55, 59, 62],
  [45, 48, 52, 55], [50, 54, 57, 60], [43, 47, 50, 55], [42, 50, 54, 57],
  // A' (Em7 - D - Cmaj7 - Bm7 - Am7 - B7 - Em - D)
  [52, 55, 59, 62], [50, 54, 57, 62], [48, 52, 55, 59], [47, 50, 54, 59],
  [45, 48, 52, 55], [47, 51, 54, 57], [52, 55, 59, 64], [50, 54, 57, 62],
  // B (Cmaj7 - D - G - Em - Fmaj7 - C - Am7 - D7) — Wide Horizon Anthem
  [48, 52, 55, 59], [50, 54, 57, 62], [43, 47, 50, 55], [52, 55, 59, 64],
  [41, 48, 52, 57], [48, 52, 55, 60], [45, 52, 55, 60], [50, 54, 57, 60],
  // C (Em - C - D - Bm - C - D - G - D7) — Afterburner Finale
  [52, 55, 59, 64], [48, 52, 55, 60], [50, 54, 57, 62], [47, 50, 54, 59],
  [48, 52, 55, 60], [50, 54, 57, 62], [43, 47, 50, 59], [50, 54, 57, 60],
];

const SEA_ROOTS = [
  36, 38, 35, 40, 33, 38, 43, 42,
  40, 38, 36, 35, 33, 35, 40, 38,
  36, 38, 43, 40, 41, 36, 33, 38,
  40, 36, 38, 35, 36, 38, 43, 38,
];

// ============================================================================
// 4. STAGE 3: ORBITAL ASTEROID BELT — "Molten Core Velocity" (C Minor)
// ============================================================================
const ASTEROID_CHORDS: number[][] = [
  // A (Cm - Cm/Bb - Ab - Bb - Fm - Ab - G - G7)
  [48, 51, 55, 60], [46, 51, 55, 60], [44, 48, 51, 56], [46, 50, 53, 58],
  [41, 44, 48, 53], [44, 48, 51, 56], [43, 47, 50, 55], [43, 47, 53, 55],
  // A' (Cm - Eb - Ab - G - Fm - Cm/Eb - Ddim7 - G7)
  [48, 51, 55, 60], [51, 55, 58, 63], [44, 48, 51, 56], [43, 47, 50, 55],
  [41, 44, 48, 53], [51, 55, 60, 63], [50, 53, 56, 59], [43, 47, 53, 55],
  // B (Ab - Bb - Cm - Eb - Fm - Gm - Ab - G7) — Dark Heroic Space-Metal Bridge
  [44, 48, 51, 56], [46, 50, 53, 58], [48, 51, 55, 60], [51, 55, 58, 63],
  [41, 44, 48, 53], [43, 46, 50, 55], [44, 48, 51, 56], [43, 47, 50, 55],
  // C (Cm - Ab - Bb - Gm - Ab - Fm - Gsus4 - G7) — Shred Climax
  [48, 51, 55, 60], [44, 48, 51, 56], [46, 50, 53, 58], [43, 46, 50, 55],
  [44, 48, 51, 56], [41, 44, 48, 53], [43, 48, 50, 55], [43, 47, 53, 55],
];

const ASTEROID_ROOTS = [
  36, 34, 32, 34, 41, 32, 31, 31,
  36, 39, 32, 31, 41, 39, 38, 31,
  32, 34, 36, 39, 41, 43, 32, 31,
  36, 32, 34, 43, 32, 41, 31, 31,
];

// ============================================================================
// 5. STAGE 4: PRISM NEBULA — "Prism Singularity" (A Minor / C Major Cosmic)
// ============================================================================
const NEBULA_CHORDS: number[][] = [
  // A (Am9 - Am/G - Fmaj7 - G - Dm9 - Cmaj7 - Esus4 - E7)
  [45, 48, 52, 59], [43, 48, 52, 57], [41, 45, 48, 52], [43, 47, 50, 55],
  [50, 53, 57, 64], [48, 52, 55, 59], [40, 45, 47, 52], [40, 44, 47, 50],
  // A' (Am - Em - Fmaj7 - G - Dm - F - E - E7)
  [45, 48, 52, 57], [40, 47, 52, 55], [41, 45, 48, 52], [43, 47, 50, 55],
  [50, 53, 57, 62], [41, 45, 48, 53], [40, 44, 47, 52], [40, 44, 50, 52],
  // B (Fmaj7 - G - Cmaj7 - Am - Dm9 - Em7 - Fmaj7 - E7) — Celestial Expanse
  [41, 45, 48, 52], [43, 47, 50, 55], [48, 52, 55, 59], [45, 48, 52, 57],
  [50, 53, 57, 64], [40, 47, 50, 55], [41, 45, 48, 52], [40, 44, 47, 52],
  // C (Am - F - G - Em - F - Dm - Esus4 - E7) — Supernova Climax
  [45, 48, 52, 57], [41, 45, 48, 53], [43, 47, 50, 55], [40, 47, 52, 55],
  [41, 45, 48, 53], [50, 53, 57, 62], [40, 45, 47, 52], [40, 44, 50, 52],
];

const NEBULA_ROOTS = [
  33, 31, 41, 43, 38, 36, 40, 40,
  33, 40, 41, 43, 38, 41, 40, 40,
  41, 43, 36, 33, 38, 40, 41, 40,
  33, 41, 43, 40, 41, 38, 40, 40,
];

// ============================================================================
// 6. STAGE 5: ARMADA HEART — "Citadel Siege: Final Approach" (E Phrygian/Minor)
// ============================================================================
const ARMADA_CHORDS: number[][] = [
  // A (Em - Fmaj7 - Dm - B - C - Dm - B - B7)
  [52, 55, 59, 64], [53, 57, 60, 64], [50, 53, 57, 62], [47, 51, 54, 59],
  [48, 52, 55, 60], [50, 53, 57, 62], [47, 51, 54, 59], [47, 51, 57, 59],
  // A' (Em - F - G - F - Am - C - Bsus4 - B7)
  [52, 55, 59, 64], [53, 57, 60, 65], [43, 55, 59, 62], [53, 57, 60, 65],
  [45, 52, 57, 60], [48, 52, 55, 60], [47, 52, 54, 59], [47, 51, 57, 59],
  // B (C - D - Em - G - Am - F - B - B7) — Desperate Last-Stand Orchestra
  [48, 52, 55, 60], [50, 54, 57, 62], [52, 55, 59, 64], [43, 55, 59, 62],
  [45, 52, 57, 60], [53, 57, 60, 65], [47, 51, 54, 59], [47, 51, 57, 59],
  // C (Em - F - Dm - B - C - Am - B - B7) — All-Out Final War Climax
  [52, 55, 59, 64], [53, 57, 60, 65], [50, 53, 57, 62], [47, 51, 54, 59],
  [48, 52, 55, 60], [45, 52, 57, 60], [47, 51, 54, 59], [47, 51, 57, 59],
];

const ARMADA_ROOTS = [
  40, 41, 38, 35, 36, 38, 35, 35,
  40, 41, 43, 41, 33, 36, 35, 35,
  36, 38, 40, 43, 33, 41, 35, 35,
  40, 41, 38, 35, 36, 33, 35, 35,
];

// ============================================================================
// 7. BOSS BATTLE — "Titan Protocol: Omega" (E Minor / Chromatic Dreadnought)
// ============================================================================
const BOSS_CHORDS: number[][] = [
  // A (Em - Fmaj7 - Em - Gm - C - C#dim7 - B - B7)
  [52, 55, 59, 64], [53, 57, 60, 64], [52, 55, 59, 64], [55, 58, 62, 67],
  [48, 52, 55, 60], [49, 52, 55, 58], [47, 51, 54, 59], [47, 51, 57, 59],
  // A' (Em - F - G - Bb - Am - F - B - B7)
  [52, 55, 59, 64], [53, 57, 60, 65], [55, 59, 62, 67], [46, 50, 53, 58],
  [45, 52, 57, 60], [53, 57, 60, 65], [47, 51, 54, 59], [47, 51, 57, 59],
  // B (Am - F - C - G - F - Dm - Bsus4 - B7) — Towering Phase-Shift Confrontation
  [45, 52, 57, 60], [53, 57, 60, 65], [48, 52, 55, 60], [43, 55, 59, 62],
  [53, 57, 60, 65], [50, 53, 57, 62], [47, 52, 54, 59], [47, 51, 57, 59],
  // C (Em - C - F - B - Gm - C#dim7 - B - B7) — Desperate Final Onslaught
  [52, 55, 59, 64], [48, 52, 55, 60], [53, 57, 60, 65], [47, 51, 54, 59],
  [55, 58, 62, 67], [49, 52, 55, 58], [47, 51, 54, 59], [47, 51, 57, 59],
];

const BOSS_ROOTS = [
  40, 41, 40, 43, 36, 37, 35, 35,
  40, 41, 43, 34, 33, 41, 35, 35,
  33, 41, 36, 43, 41, 38, 35, 35,
  40, 36, 41, 35, 43, 37, 35, 35,
];

// ============================================================================
// 8. SCRAP HANGAR SHOP — "Orbital Hangar: Neon Pulse" (C Major / Fusion)
// ============================================================================
const SHOP_CHORDS: number[][] = [
  // A (Fmaj7 - Fmaj7 - Em7 - Am7 - Dm7 - G7 - Cmaj7 - Cmaj13)
  [53, 57, 60, 64], [53, 57, 60, 64], [52, 55, 59, 62], [45, 48, 52, 55],
  [50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [48, 52, 57, 59],
  // A' (Fmaj7 - G6 - Em7 - A7 - Dm7 - G7 - Cmaj7 - Gm7)
  [53, 57, 60, 64], [55, 59, 62, 64], [52, 55, 59, 62], [45, 49, 52, 55],
  [50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [43, 50, 53, 58],
  // B (Abmaj7 - Bb - Cmaj7 - Cmaj7 - Fm7 - Bb7 - Dm7 - G7) — Neon Lounge Modulation
  [44, 51, 55, 60], [46, 53, 58, 62], [48, 52, 55, 59], [48, 52, 57, 59],
  [41, 48, 51, 56], [46, 50, 56, 58], [50, 53, 57, 60], [55, 59, 62, 65],
  // C (Fmaj7 - Em7 - Dm7 - G7 - Em7 - Am7 - Dm7 - G7) — Warm Resolution
  [53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [55, 59, 62, 65],
  [52, 55, 59, 62], [45, 48, 52, 55], [50, 53, 57, 60], [55, 59, 62, 65],
];

const SHOP_ROOTS = [
  41, 41, 40, 33, 38, 43, 36, 36,
  41, 43, 40, 33, 38, 43, 36, 43,
  44, 46, 36, 36, 41, 34, 38, 43,
  41, 40, 38, 43, 40, 33, 38, 43,
];

export const TRACKS: Record<MusicTrack, TrackArrangement> = {
  // --------------------------------------------------------------------------
  // 1. TITLE — STAR-X 7: Starlight Overture (130 BPM, E Minor)
  // --------------------------------------------------------------------------
  title: {
    name: 'STAR-X 7: Starlight Overture',
    bpm: 130,
    swing: 0.0,
    leadTimbre: 'heroicBrass',
    counterTimbre: 'orchestralStrings',
    arpTimbre: 'bell',
    bassStyle: 'driving',
    drumStyle: 'heroic',
    reverbMix: 0.34,
    echoMix: 0.24,
    chords: TITLE_CHORDS,
    brassHits: [0, 16, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 200, 208, 224, 240, 248, 252],
    impactHits: [0, 64, 128, 192, 240],
    lead: [
      // Section A (0..63): Iconic heroic call
      64, H, H, 67, 71, H, 76, H, 74, H, 71, H, 67, H, 71, H,
      72, H, H, 71, 67, H, 64, H, 67, H, 71, H, 72, H, H, _,
      74, H, H, 76, 79, H, 78, H, 74, H, 71, H, 67, H, 74, H,
      75, H, 71, H, 76, H, 79, H, 78, H, 75, H, 71, H, H, _,
      // Section A' (64..127): Rising heroic answer
      76, H, H, 79, 83, H, 79, H, 78, H, 74, H, 71, H, 74, H,
      76, H, 74, 72, 71, H, 67, H, 69, H, 72, H, 76, H, 74, _,
      72, H, 71, 69, 66, H, 69, H, 71, H, 75, H, 78, H, 75, _,
      76, H, H, 74, 71, H, 67, H, 71, H, 75, H, 78, H, H, _,
      // Section B (128..191): Grand cinematic G/C Major lift
      79, H, H, 76, 72, H, 76, H, 78, H, H, 74, 71, H, 74, H,
      76, H, 79, H, 83, H, 79, H, 78, H, 79, H, 83, H, H, _,
      84, H, H, 83, 79, H, 76, H, 78, H, H, 76, 74, H, 71, H,
      74, H, 71, H, 69, H, 71, H, 75, H, 78, H, 83, H, H, _,
      // Section C (192..255): Full anthem climax soaring to E6
      83, H, 83, 84, 83, H, 79, H, 76, H, 79, H, 84, H, 83, H,
      81, H, 78, H, 74, H, 78, H, 79, H, 78, H, 74, H, 71, _,
      76, H, 79, H, 84, H, 83, H, 81, H, 79, H, 76, H, 72, H,
      75, H, 78, H, 83, H, 86, H, 83, H, 78, H, 75, H, H, _,
    ],
    counter: [
      // Section A: Subtle sustained orchestral low strings
      _, _, _, _, _, _, _, _, 59, H, H, H, 62, H, H, H,
      60, H, H, H, 59, H, H, H, 60, H, H, H, 64, H, H, _,
      62, H, H, H, 67, H, H, H, 66, H, H, H, 62, H, H, H,
      63, H, H, H, 66, H, H, H, 63, H, 66, H, 59, H, H, _,
      // Section A': Active sweeping string counter-melody
      64, H, 67, H, 71, H, 67, H, 62, H, 67, H, 71, H, 67, H,
      64, H, 67, H, 72, H, 67, H, 69, H, 64, H, 69, H, 72, _,
      66, H, 69, H, 72, H, 69, H, 66, H, 71, H, 75, H, 71, _,
      67, H, 71, H, 76, H, 71, H, 66, H, 71, H, 75, H, H, _,
      // Section B: Lush soaring cello/violin harmony in 3rds & 6ths
      72, H, 76, H, 79, H, 76, H, 74, H, 78, H, 81, H, 78, H,
      71, H, 74, H, 76, H, 71, H, 74, H, 76, H, 79, H, H, _,
      76, H, 79, H, 84, H, 79, H, 74, H, 78, H, 81, H, 78, H,
      71, H, 74, H, 78, H, 74, H, 71, H, 75, H, 78, H, H, _,
      // Section C: Full contrapuntal orchestral majesty
      76, H, 79, H, 76, H, 71, H, 72, H, 76, H, 79, H, 76, H,
      74, H, 78, H, 81, H, 74, H, 71, H, 74, H, 78, H, 74, _,
      72, H, 76, H, 79, H, 76, H, 72, H, 76, H, 81, H, 76, H,
      71, H, 75, H, 78, H, 75, H, 78, H, 75, H, 71, H, H, _,
    ],
    bass: buildBassTrack(TITLE_ROOTS, 'driving'),
    arp: buildArpTrack(TITLE_CHORDS, 'cinematic'),
  },

  // --------------------------------------------------------------------------
  // 2. STAGE 1: EMERALD JUNGLE — Emerald Canopy Assault (138 BPM, D Minor)
  // --------------------------------------------------------------------------
  jungle: {
    name: 'Emerald Canopy Assault',
    bpm: 138,
    swing: 0.03,
    leadTimbre: 'orchestralStrings',
    counterTimbre: 'heroicBrass',
    arpTimbre: 'marimba',
    bassStyle: 'syncopated',
    drumStyle: 'jungle',
    reverbMix: 0.3,
    echoMix: 0.22,
    chords: JUNGLE_CHORDS,
    brassHits: [0, 14, 32, 46, 56, 64, 78, 96, 112, 128, 144, 160, 176, 192, 200, 208, 224, 238, 248],
    impactHits: [0, 64, 128, 192, 240],
    lead: [
      // Section A (0..63): Urgent tropical-adventure strings theme
      62, H, 65, _, 69, H, 74, H, 72, H, 69, 67, 65, H, 69, _,
      70, H, 74, _, 72, H, 70, 69, 67, H, 72, H, 76, H, 72, _,
      70, H, 69, 67, 65, H, 69, H, 74, H, 72, 70, 69, H, 65, _,
      64, H, 67, _, 69, H, 73, H, 76, H, 74, 73, 69, H, H, _,
      // Section A' (64..127): Higher adventurous surge
      74, H, 72, 70, 69, H, 74, H, 76, H, 79, H, 76, H, 72, _,
      74, H, 70, _, 69, H, 67, 65, 67, H, 69, H, 72, H, 69, _,
      70, H, 74, _, 77, H, 74, 70, 72, H, 76, H, 79, H, 76, _,
      74, H, 73, 76, 79, H, 81, H, 79, H, 76, H, 73, H, H, _,
      // Section B (128..191): Sunlit Vista F-Major bridge
      77, H, H, 74, 72, H, 69, H, 72, H, 76, H, 79, H, 76, _,
      74, H, H, 72, 69, H, 65, H, 70, H, 74, H, 77, H, 74, _,
      79, H, H, 77, 74, H, 70, H, 72, H, 76, H, 79, H, 81, _,
      77, H, 74, H, 72, H, 69, H, 73, H, 76, H, 81, H, H, _,
      // Section C (192..255): Relentless jungle chase climax!
      81, H, 77, 79, 81, H, 74, H, 77, H, 79, H, 82, H, 79, H,
      79, H, 76, 77, 79, H, 72, H, 74, H, 77, H, 81, H, 77, _,
      79, H, 77, 74, 70, H, 74, H, 77, H, 79, H, 82, H, 77, H,
      81, H, 79, 76, 73, H, 76, H, 81, H, 85, H, 81, H, H, _,
    ],
    counter: [
      // Section A: Heroic horn punctuation
      _, _, _, _, 62, H, H, _, _, _, _, _, 65, H, H, _,
      62, H, H, _, 65, H, H, _, 67, H, H, _, 64, H, H, _,
      62, H, 65, H, 67, H, H, _, 65, H, 69, H, 62, H, H, _,
      64, H, H, _, 69, H, H, _, 64, H, 67, H, 69, H, H, _,
      // Section A': Bold brass call-and-response
      65, H, 69, H, 74, H, 69, _, 67, H, 72, H, 76, H, 72, _,
      65, H, 70, H, 69, H, 65, _, 64, H, 67, H, 69, H, 64, _,
      67, H, 70, H, 74, H, 70, _, 67, H, 72, H, 76, H, 72, _,
      69, H, 73, H, 76, H, 73, _, 69, H, 73, H, 76, H, H, _,
      // Section B: Warm sustained orchestral brass chords/counterline
      69, H, H, H, 72, H, H, H, 72, H, H, H, 76, H, H, _,
      69, H, H, H, 74, H, H, H, 70, H, H, H, 74, H, H, _,
      70, H, H, H, 74, H, H, H, 72, H, H, H, 76, H, H, _,
      69, H, H, H, 74, H, H, H, 69, H, 73, H, 76, H, H, _,
      // Section C: Full heroic brass blasts driving the finale
      74, H, 69, H, 74, H, 77, H, 70, H, 74, H, 77, H, 74, H,
      72, H, 76, H, 79, H, 76, H, 74, H, 69, H, 74, H, 77, _,
      70, H, 74, H, 79, H, 74, H, 70, H, 74, H, 77, H, 74, H,
      73, H, 76, H, 79, H, 76, H, 73, H, 76, H, 73, H, H, _,
    ],
    bass: buildBassTrack(JUNGLE_ROOTS, 'syncopated'),
    arp: buildArpTrack(JUNGLE_CHORDS, 'tribal'),
  },

  // --------------------------------------------------------------------------
  // 3. STAGE 2: AZURE ARCHIPELAGO — Azure Horizon Overdrive (144 BPM, G Major)
  // --------------------------------------------------------------------------
  sea: {
    name: 'Azure Horizon Overdrive',
    bpm: 144,
    swing: 0.0,
    leadTimbre: 'heroicBrass',
    counterTimbre: 'crystalSynth',
    arpTimbre: 'pluck',
    bassStyle: 'octave',
    drumStyle: 'ocean',
    reverbMix: 0.3,
    echoMix: 0.25,
    chords: SEA_CHORDS,
    brassHits: [0, 8, 16, 24, 32, 48, 56, 64, 72, 80, 96, 112, 128, 144, 160, 176, 192, 200, 208, 216, 224, 240, 248],
    impactHits: [0, 64, 128, 192, 240],
    lead: [
      // Section A (0..63): Exhilarating sky-fighter jet melody
      71, H, 74, _, 79, H, 76, H, 74, H, 71, 74, 78, H, H, _,
      79, H, 78, 74, 71, H, 67, _, 71, H, 74, H, 76, H, 74, _,
      72, H, 76, _, 79, H, 81, H, 78, H, 76, 74, 72, H, 74, _,
      79, H, 76, 74, 71, H, 74, H, 79, H, 83, H, 81, H, 78, _,
      // Section A' (64..127): Urgent E-minor dive & recovery
      76, H, 79, _, 83, H, 79, H, 78, H, 74, 76, 78, H, 74, _,
      72, H, 76, _, 79, H, 76, H, 74, H, 71, 74, 78, H, 71, _,
      72, H, 71, 69, 72, H, 76, H, 75, H, 78, H, 83, H, 78, _,
      79, H, 76, H, 74, H, 71, H, 74, H, 78, H, 81, H, H, _,
      // Section B (128..191): Wide breathtaking ocean-horizon anthem
      83, H, H, 79, 76, H, 79, H, 81, H, H, 78, 74, H, 78, H,
      79, H, 83, H, 86, H, 83, H, 79, H, 76, H, 79, H, H, _,
      81, H, H, 79, 77, H, 76, H, 79, H, H, 76, 72, H, 76, H,
      79, H, 76, H, 72, H, 76, H, 78, H, 81, H, 86, H, H, _,
      // Section C (192..255): Full afterburner climax!
      83, H, 83, 86, 83, H, 79, H, 84, H, 83, H, 79, H, 76, H,
      81, H, 78, 81, 86, H, 81, H, 78, H, 74, H, 78, H, 83, _,
      84, H, 83, 79, 76, H, 79, H, 81, H, 83, H, 86, H, 81, H,
      79, H, 83, H, 86, H, 88, H, 86, H, 83, H, 81, H, H, _,
    ],
    counter: [
      // Section A: Shimmering crystal accents
      _, _, _, _, 76, H, 74, _, _, _, _, _, 74, H, 78, _,
      _, _, _, _, 74, H, 71, _, _, _, _, _, 71, H, 76, _,
      _, _, _, _, 76, H, 72, _, _, _, _, _, 74, H, 78, _,
      71, H, 74, H, 79, H, 74, _, 74, H, 78, H, 81, H, 78, _,
      // Section A': Interlocking synth-crystal counter-line
      71, H, 76, H, 79, H, 76, _, 74, H, 78, H, 81, H, 78, _,
      76, H, 79, H, 84, H, 79, _, 74, H, 78, H, 83, H, 78, _,
      72, H, 76, H, 79, H, 76, _, 71, H, 75, H, 78, H, 75, _,
      76, H, 79, H, 76, H, 71, _, 74, H, 78, H, 81, H, H, _,
      // Section B: Wide crystalline sky harmonies
      76, H, 79, H, 84, H, 79, H, 78, H, 81, H, 86, H, 81, H,
      79, H, 83, H, 79, H, 74, H, 76, H, 79, H, 83, H, H, _,
      77, H, 81, H, 84, H, 81, H, 76, H, 79, H, 84, H, 79, H,
      76, H, 79, H, 84, H, 79, H, 78, H, 81, H, 86, H, H, _,
      // Section C: High soaring harmony duet
      79, H, 83, H, 79, H, 76, H, 79, H, 76, H, 72, H, 76, H,
      78, H, 81, H, 86, H, 81, H, 78, H, 74, H, 78, H, 74, _,
      76, H, 79, H, 84, H, 79, H, 78, H, 81, H, 86, H, 81, H,
      79, H, 74, H, 79, H, 83, H, 81, H, 78, H, 74, H, H, _,
    ],
    bass: buildBassTrack(SEA_ROOTS, 'octave'),
    arp: buildArpTrack(SEA_CHORDS, 'cascade'),
  },

  // --------------------------------------------------------------------------
  // 4. STAGE 3: ORBITAL ASTEROID BELT — Molten Core Velocity (150 BPM, C Minor)
  // --------------------------------------------------------------------------
  asteroid: {
    name: 'Molten Core Velocity',
    bpm: 150,
    swing: 0.0,
    leadTimbre: 'shredGuitar',
    counterTimbre: 'warHorn',
    arpTimbre: 'pluck',
    bassStyle: 'gallop',
    drumStyle: 'rock',
    reverbMix: 0.26,
    echoMix: 0.22,
    chords: ASTEROID_CHORDS,
    brassHits: [0, 6, 16, 22, 32, 48, 54, 60, 64, 70, 80, 96, 112, 128, 144, 160, 176, 192, 198, 208, 224, 240, 246, 252],
    impactHits: [0, 64, 128, 192, 224, 248],
    lead: [
      // Section A (0..63): Razor-sharp space-metal riff
      60, _, 63, 67, 70, H, 67, _, 63, 67, 72, H, 70, _, 67, 63,
      68, H, 67, 63, 60, _, 63, 65, 67, H, 70, H, 65, H, _, _,
      65, _, 68, 72, 75, H, 72, _, 68, 72, 74, H, 72, _, 70, 68,
      67, H, 71, H, 74, H, 77, _, 75, 74, 72, 71, 74, H, H, _,
      // Section A' (64..127): Escalated shred phrase
      72, _, 75, 79, 82, H, 79, _, 75, 79, 84, H, 82, _, 79, 75,
      80, H, 79, 75, 72, _, 75, 77, 79, H, 74, H, 71, H, _, _,
      72, _, 75, 77, 80, H, 77, _, 75, 72, 75, H, 79, _, 75, 72,
      74, H, 77, H, 80, H, 77, _, 79, 77, 75, 74, 79, H, H, _,
      // Section B (128..191): Dark heroic cinematic rock bridge
      75, H, H, 72, 68, H, 72, H, 74, H, H, 70, 65, H, 70, H,
      72, H, 75, H, 79, H, 75, H, 79, H, 82, H, 79, H, H, _,
      80, H, H, 77, 72, H, 77, H, 79, H, H, 77, 74, H, 70, H,
      75, H, 72, H, 68, H, 72, H, 74, H, 79, H, 83, H, H, _,
      // Section C (192..255): Blistering high-octane solo climax!
      84, H, 82, 79, 75, 79, 84, H, 80, H, 79, 75, 72, 75, 80, H,
      82, H, 79, 77, 74, 77, 82, H, 79, H, 77, 74, 70, 74, 79, _,
      80, H, 82, 84, 80, H, 75, H, 77, H, 80, H, 84, H, 80, H,
      79, H, 83, H, 86, H, 84, 83, 79, 83, 86, H, 83, H, H, _,
    ],
    counter: [
      // Section A: Heavy war-horn power fifths
      60, H, H, _, _, _, _, _, 58, H, H, _, _, _, _, _,
      56, H, H, _, _, _, _, _, 58, H, H, _, _, _, _, _,
      53, H, H, _, _, _, _, _, 56, H, H, _, _, _, _, _,
      55, H, H, _, 59, H, H, _, 62, H, H, _, 59, H, H, _,
      // Section A': Twin-horn counter-punches
      60, H, 63, H, 67, H, 63, _, 63, H, 67, H, 70, H, 67, _,
      60, H, 63, H, 68, H, 63, _, 59, H, 62, H, 67, H, 62, _,
      60, H, 65, H, 68, H, 65, _, 63, H, 67, H, 72, H, 67, _,
      62, H, 65, H, 68, H, 65, _, 62, H, 67, H, 71, H, H, _,
      // Section B: Booming Hans-Zimmer style war-horn sustains
      63, H, H, H, 68, H, H, H, 65, H, H, H, 70, H, H, H,
      67, H, H, H, 72, H, H, H, 70, H, H, H, 75, H, H, _,
      68, H, H, H, 72, H, H, H, 67, H, H, H, 70, H, H, H,
      68, H, H, H, 72, H, H, H, 67, H, 71, H, 74, H, H, _,
      // Section C: Fierce driving counter-brass under solo
      72, H, 67, H, 72, H, 75, H, 68, H, 72, H, 75, H, 72, H,
      70, H, 74, H, 77, H, 74, H, 67, H, 70, H, 74, H, 70, _,
      68, H, 72, H, 75, H, 72, H, 65, H, 68, H, 72, H, 68, H,
      67, H, 71, H, 74, H, 71, H, 74, H, 71, H, 67, H, H, _,
    ],
    bass: buildBassTrack(ASTEROID_ROOTS, 'gallop'),
    arp: buildArpTrack(ASTEROID_CHORDS, 'urgent'),
  },

  // --------------------------------------------------------------------------
  // 5. STAGE 4: PRISM NEBULA — Prism Singularity (146 BPM, A Minor)
  // --------------------------------------------------------------------------
  nebula: {
    name: 'Prism Singularity',
    bpm: 146,
    swing: 0.0,
    leadTimbre: 'crystalSynth',
    counterTimbre: 'orchestralStrings',
    arpTimbre: 'chime',
    bassStyle: 'reese',
    drumStyle: 'cosmic',
    reverbMix: 0.42,
    echoMix: 0.34,
    chords: NEBULA_CHORDS,
    brassHits: [0, 32, 48, 64, 96, 112, 128, 160, 176, 192, 208, 224, 240, 248],
    impactHits: [0, 64, 128, 192, 240],
    lead: [
      // Section A (0..63): Haunting celestial crystal theme
      69, H, 72, _, 76, H, 81, H, 79, H, 76, H, 72, H, 74, _,
      76, H, 79, _, 81, H, 76, H, 74, H, 71, H, 67, H, H, _,
      74, H, 77, _, 81, H, 84, H, 83, H, 79, H, 76, H, 72, _,
      71, H, 76, H, 79, H, 76, H, 75, H, 76, H, 71, H, H, _,
      // Section A' (64..127): Shimmering higher stellar echo
      81, H, 79, 76, 72, H, 76, H, 79, H, 83, H, 79, H, 76, _,
      77, H, 81, _, 84, H, 81, H, 79, H, 76, H, 74, H, 71, _,
      74, H, 77, H, 81, H, 77, H, 76, H, 77, H, 81, H, 77, _,
      76, H, 80, H, 83, H, 80, H, 83, H, 86, H, 83, H, H, _,
      // Section B (128..191): Interstellar expanse (Fmaj7 -> Cmaj7 transcendence)
      84, H, H, 81, 77, H, 81, H, 83, H, H, 79, 74, H, 79, H,
      84, H, H, 83, 79, H, 76, H, 81, H, H, 79, 76, H, H, _,
      86, H, H, 84, 81, H, 77, H, 83, H, H, 79, 76, H, 79, H,
      81, H, 77, H, 76, H, 72, H, 76, H, 80, H, 83, H, H, _,
      // Section C (192..255): Supernova climax!
      81, H, 84, 83, 81, H, 76, H, 81, H, 84, H, 88, H, 84, H,
      83, H, 79, 83, 86, H, 83, H, 79, H, 76, H, 79, H, 83, _,
      84, H, 81, 77, 76, H, 81, H, 86, H, 84, H, 81, H, 77, H,
      83, H, 80, H, 76, H, 80, H, 83, H, 88, H, 83, H, H, _,
    ],
    counter: [
      // Section A: Warm haunting low cello swell
      64, H, H, H, H, H, H, _, 67, H, H, H, H, H, H, _,
      65, H, H, H, 69, H, H, _, 67, H, H, H, 71, H, H, _,
      65, H, H, H, 69, H, H, _, 64, H, H, H, 67, H, H, _,
      64, H, H, H, 69, H, H, _, 64, H, 68, H, 71, H, H, _,
      // Section A': Sweeping emotional string counter-melody
      69, H, 72, H, 76, H, 72, H, 71, H, 76, H, 79, H, 76, _,
      69, H, 72, H, 77, H, 72, H, 71, H, 74, H, 79, H, 74, _,
      69, H, 74, H, 77, H, 74, H, 69, H, 72, H, 77, H, 72, _,
      71, H, 76, H, 80, H, 76, H, 76, H, 80, H, 83, H, H, _,
      // Section B: Lush cinematic strings duet
      76, H, 77, H, 81, H, 77, H, 74, H, 79, H, 83, H, 79, H,
      76, H, 79, H, 84, H, 79, H, 76, H, 79, H, 81, H, H, _,
      77, H, 81, H, 86, H, 81, H, 76, H, 79, H, 83, H, 79, H,
      72, H, 76, H, 81, H, 76, H, 71, H, 76, H, 80, H, H, _,
      // Section C: Full soaring orchestral accompaniment
      76, H, 72, H, 76, H, 81, H, 77, H, 72, H, 77, H, 81, H,
      79, H, 74, H, 79, H, 83, H, 76, H, 71, H, 76, H, 79, _,
      77, H, 81, H, 84, H, 81, H, 77, H, 81, H, 86, H, 81, H,
      76, H, 80, H, 83, H, 80, H, 76, H, 80, H, 76, H, H, _,
    ],
    bass: buildBassTrack(NEBULA_ROOTS, 'reese'),
    arp: buildArpTrack(NEBULA_CHORDS, 'cosmic'),
  },

  // --------------------------------------------------------------------------
  // 6. STAGE 5: ARMADA HEART — Citadel Siege: Final Approach (158 BPM, E Phrygian)
  // --------------------------------------------------------------------------
  armada: {
    name: 'Citadel Siege: Final Approach',
    bpm: 158,
    swing: 0.0,
    leadTimbre: 'warHorn',
    counterTimbre: 'orchestralStrings',
    arpTimbre: 'bell',
    bassStyle: 'gallop',
    drumStyle: 'armada',
    reverbMix: 0.34,
    echoMix: 0.24,
    chords: ARMADA_CHORDS,
    brassHits: [0, 8, 16, 24, 32, 40, 48, 54, 58, 62, 64, 72, 80, 96, 112, 120, 128, 144, 160, 176, 192, 200, 208, 216, 224, 232, 240, 246, 250, 254],
    impactHits: [0, 32, 64, 96, 128, 160, 192, 224, 240, 248],
    lead: [
      // Section A (0..63): Menacing Phrygian fleet-assault fanfare
      64, _, 67, 71, 76, H, 75, 76, 77, H, 76, 72, 69, H, 72, _,
      74, H, 72, 69, 65, _, 69, 74, 75, H, 71, H, 66, H, 71, _,
      72, _, 76, 79, 84, H, 83, 79, 81, H, 77, 74, 72, H, 77, _,
      75, H, 71, 75, 78, H, 75, 78, 83, H, 81, 79, 78, H, 75, _,
      // Section A' (64..127): Siege intensification
      76, H, 79, 77, 76, H, 71, H, 77, H, 81, 79, 77, H, 72, _,
      79, H, 83, 81, 79, H, 74, H, 77, H, 81, 77, 76, H, 72, _,
      81, H, 79, 76, 72, H, 76, H, 79, H, 84, H, 79, H, 76, _,
      78, H, 76, 75, 71, H, 75, H, 78, H, 83, H, 78, H, H, _,
      // Section B (128..191): Desperate heroic last-stand orchestral theme
      84, H, H, 83, 79, H, 76, H, 81, H, H, 78, 74, H, 78, H,
      83, H, H, 79, 76, H, 79, H, 86, H, H, 83, 79, H, H, _,
      81, H, H, 79, 76, H, 72, H, 77, H, H, 76, 72, H, 69, H,
      75, H, 78, H, 83, H, 78, H, 83, H, 87, H, 83, H, H, _,
      // Section C (192..255): Apocalyptic all-out fleet climax!
      83, H, 79, 83, 88, H, 83, H, 84, H, 81, 77, 81, H, 84, H,
      86, H, 81, 77, 74, H, 77, H, 83, H, 78, 75, 78, H, 83, _,
      84, H, 83, 79, 76, H, 79, H, 81, H, 84, H, 88, H, 84, H,
      83, H, 87, H, 88, H, 87, 83, 78, 83, 87, H, 83, H, H, _,
    ],
    counter: [
      // Section A: Frantic dramatic string responses
      _, _, _, _, 71, H, 67, _, _, _, _, _, 72, H, 69, _,
      _, _, _, _, 69, H, 65, _, 71, H, 66, H, 71, H, 75, _,
      67, H, 72, H, 76, H, 72, _, 69, H, 74, H, 77, H, 74, _,
      71, H, 75, H, 78, H, 75, _, 71, H, 75, H, 78, H, 75, _,
      // Section A': Driving orchestral string counter-melody
      71, H, 76, H, 79, H, 76, H, 72, H, 77, H, 81, H, 77, _,
      74, H, 79, H, 83, H, 79, H, 72, H, 77, H, 81, H, 77, _,
      72, H, 76, H, 81, H, 76, H, 72, H, 76, H, 79, H, 76, _,
      71, H, 75, H, 78, H, 75, H, 71, H, 75, H, 78, H, H, _,
      // Section B: Soaring tragic-heroic strings harmony
      76, H, 79, H, 84, H, 79, H, 74, H, 78, H, 81, H, 78, H,
      76, H, 79, H, 83, H, 79, H, 79, H, 83, H, 86, H, H, _,
      76, H, 81, H, 84, H, 81, H, 77, H, 81, H, 84, H, 81, H,
      71, H, 75, H, 78, H, 75, H, 75, H, 78, H, 83, H, H, _,
      // Section C: Relentless full-orchestra counterpoint
      76, H, 71, H, 76, H, 79, H, 77, H, 72, H, 77, H, 81, H,
      74, H, 69, H, 74, H, 77, H, 75, H, 71, H, 75, H, 78, _,
      76, H, 79, H, 84, H, 79, H, 76, H, 81, H, 84, H, 81, H,
      75, H, 78, H, 83, H, 78, H, 78, H, 75, H, 71, H, H, _,
    ],
    bass: buildBassTrack(ARMADA_ROOTS, 'gallop'),
    arp: buildArpTrack(ARMADA_CHORDS, 'urgent'),
  },

  // --------------------------------------------------------------------------
  // 7. BOSS BATTLE — Titan Protocol: Omega (166 BPM, E Minor Chromatic)
  // --------------------------------------------------------------------------
  boss: {
    name: 'Titan Protocol: Omega',
    bpm: 166,
    swing: 0.0,
    leadTimbre: 'shredGuitar',
    counterTimbre: 'warHorn',
    arpTimbre: 'pluck',
    bassStyle: 'gallop',
    drumStyle: 'boss',
    reverbMix: 0.28,
    echoMix: 0.2,
    chords: BOSS_CHORDS,
    brassHits: [0, 4, 8, 14, 16, 24, 32, 40, 48, 52, 56, 60, 64, 72, 80, 88, 96, 112, 120, 128, 144, 160, 176, 192, 196, 200, 208, 216, 224, 232, 240, 244, 248, 252],
    impactHits: [0, 32, 64, 96, 128, 160, 192, 208, 224, 240, 248],
    lead: [
      // Section A (0..63): Jagged relentless dreadnought assault
      64, 65, 64, 71, 64, 65, 64, 72, 64, 65, 64, 74, 76, H, 72, 71,
      64, 65, 64, 71, 64, 65, 64, 74, 79, H, 77, 74, 76, H, 71, _,
      72, H, 76, 79, 81, H, 79, 76, 73, H, 76, 79, 82, H, 79, 76,
      75, H, 78, H, 83, H, 79, 78, 76, 75, 72, 71, 75, H, H, _,
      // Section A' (64..127): Escalating boss pressure
      76, 77, 76, 71, 76, 77, 76, 79, 77, 81, 77, 76, 72, H, 77, _,
      79, 83, 79, 76, 79, 83, 79, 81, 82, H, 77, 74, 77, H, 82, _,
      81, H, 79, 76, 72, 76, 81, H, 77, H, 76, 72, 69, 72, 77, _,
      78, H, 75, 71, 75, 78, 83, H, 81, 79, 78, 75, 78, H, H, _,
      // Section B (128..191): Boss Phase-Shift Towering Confrontation
      81, H, H, 79, 76, H, 72, H, 77, H, H, 76, 72, H, 77, H,
      79, H, H, 76, 72, H, 76, H, 83, H, H, 79, 74, H, 79, _,
      81, H, H, 77, 72, H, 77, H, 81, H, H, 77, 74, H, 77, H,
      83, H, 81, H, 78, H, 75, H, 78, H, 83, H, 87, H, H, _,
      // Section C (192..255): Final Omega Onslaught!
      88, H, 83, 84, 83, 79, 76, 79, 84, H, 79, 83, 84, 79, 76, 79,
      81, H, 84, 81, 77, 81, 84, H, 83, H, 78, 75, 78, H, 83, _,
      82, H, 79, 82, 86, H, 82, 79, 82, H, 79, 76, 73, 76, 82, H,
      83, H, 87, H, 88, H, 87, 83, 81, 79, 78, 75, 83, H, H, _,
    ],
    counter: [
      // Section A: Menacing brass/war-horn stabs
      64, H, _, _, 64, H, _, _, 65, H, _, _, 69, H, _, _,
      64, H, _, _, 64, H, _, _, 67, H, _, _, 70, H, _, _,
      67, H, H, _, 72, H, H, _, 67, H, H, _, 73, H, H, _,
      71, H, H, _, 75, H, H, _, 78, H, 75, H, 71, H, H, _,
      // Section A': Heavy war-horn counterpoint
      71, H, 67, H, 71, H, 76, _, 72, H, 69, H, 72, H, 77, _,
      74, H, 71, H, 74, H, 79, _, 70, H, 74, H, 77, H, 74, _,
      72, H, 76, H, 81, H, 76, _, 69, H, 72, H, 77, H, 72, _,
      71, H, 75, H, 78, H, 75, _, 71, H, 75, H, 78, H, H, _,
      // Section B: Massive towering war-horn theme
      69, H, H, H, 72, H, H, H, 69, H, H, H, 77, H, H, H,
      72, H, H, H, 76, H, H, H, 74, H, H, H, 79, H, H, _,
      72, H, H, H, 77, H, H, H, 74, H, H, H, 77, H, H, H,
      75, H, H, H, 78, H, H, H, 78, H, 83, H, 78, H, H, _,
      // Section C: Ferocious relentless war-horn blasts
      76, H, 71, H, 76, H, 79, H, 76, H, 72, H, 76, H, 79, H,
      77, H, 72, H, 77, H, 81, H, 75, H, 71, H, 75, H, 78, _,
      74, H, 70, H, 74, H, 79, H, 73, H, 76, H, 79, H, 76, H,
      75, H, 78, H, 83, H, 78, H, 78, H, 75, H, 71, H, H, _,
    ],
    bass: buildBassTrack(BOSS_ROOTS, 'gallop'),
    arp: buildArpTrack(BOSS_CHORDS, 'urgent'),
  },

  // --------------------------------------------------------------------------
  // 8. SCRAP HANGAR SHOP — Orbital Hangar: Neon Pulse (118 BPM, C Major Fusion)
  // --------------------------------------------------------------------------
  shop: {
    name: 'Orbital Hangar: Neon Pulse',
    bpm: 118,
    swing: 0.11,
    leadTimbre: 'velvetKeys',
    counterTimbre: 'heroicBrass',
    arpTimbre: 'chime',
    bassStyle: 'funk',
    drumStyle: 'funk',
    reverbMix: 0.34,
    echoMix: 0.28,
    chords: SHOP_CHORDS,
    brassHits: [0, 14, 32, 46, 56, 64, 78, 96, 112, 128, 144, 160, 176, 192, 206, 224, 240, 248],
    impactHits: [0, 128],
    lead: [
      // Section A (0..63): Smooth orbital hangar Rhodes groove
      76, H, _, 74, 72, H, 69, _, 72, H, 76, _, 74, H, _, _,
      71, H, _, 74, 76, H, 79, _, 76, H, 72, _, 69, H, _, _,
      69, H, _, 72, 74, H, 76, _, 74, H, 71, _, 67, H, 71, _,
      72, H, _, 76, 79, H, 76, _, 74, H, 72, H, 67, H, _, _,
      // Section A' (64..127): Jazzy upper extension melody
      79, H, _, 76, 74, H, 72, _, 76, H, 79, _, 81, H, _, _,
      79, H, _, 76, 74, H, 71, _, 73, H, 76, _, 79, H, 76, _,
      74, H, _, 77, 76, H, 74, _, 71, H, 74, _, 77, H, 74, _,
      76, H, _, 79, 83, H, 79, _, 77, H, 74, H, 70, H, _, _,
      // Section B (128..191): Lush Abmaj7 -> Bb -> Cmaj7 neon bridge
      79, H, H, 75, 72, H, 75, _, 77, H, H, 74, 70, H, 74, _,
      76, H, H, 79, 83, H, 79, _, 81, H, 79, _, 76, H, _, _,
      75, H, H, 72, 68, H, 72, _, 74, H, H, 77, 80, H, 77, _,
      76, H, 74, _, 72, H, 69, _, 71, H, 74, H, 79, H, _, _,
      // Section C (192..255): Warm feel-good fusion resolution
      81, H, _, 79, 76, H, 72, _, 74, H, 76, _, 79, H, 76, _,
      74, H, _, 72, 69, H, 72, _, 74, H, 77, _, 79, H, 74, _,
      76, H, _, 79, 83, H, 79, _, 81, H, 76, _, 72, H, 76, _,
      74, H, _, 72, 71, H, 74, _, 76, H, 79, H, 76, H, _, _,
    ],
    counter: [
      // Section A: Subtle muted-horn swells
      _, _, _, _, 69, H, H, _, _, _, _, _, 72, H, H, _,
      _, _, _, _, 67, H, H, _, _, _, _, _, 69, H, H, _,
      _, _, _, _, 65, H, H, _, _, _, _, _, 67, H, H, _,
      _, _, _, _, 67, H, H, _, _, _, _, _, 71, H, H, _,
      // Section A': Smooth horn responses
      72, H, H, _, _, _, 69, H, 71, H, H, _, _, _, 74, H,
      71, H, H, _, _, _, 67, H, 69, H, H, _, _, _, 73, H,
      69, H, H, _, _, _, 72, H, 71, H, H, _, _, _, 74, H,
      71, H, H, _, _, _, 76, H, 70, H, H, _, _, _, 74, _,
      // Section B: Warm brass pads
      72, H, H, H, 75, H, H, _, 74, H, H, H, 77, H, H, _,
      72, H, H, H, 76, H, H, _, 74, H, H, H, 76, H, H, _,
      68, H, H, H, 72, H, H, _, 70, H, H, H, 74, H, H, _,
      69, H, H, H, 72, H, H, _, 71, H, H, H, 74, H, H, _,
      // Section C: Uplifting groove harmony
      72, H, 76, H, 72, H, 69, _, 71, H, 74, H, 71, H, 67, _,
      69, H, 72, H, 69, H, 65, _, 71, H, 74, H, 77, H, 74, _,
      71, H, 76, H, 79, H, 76, _, 72, H, 76, H, 81, H, 76, _,
      69, H, 72, H, 71, H, 74, _, 71, H, 74, H, 71, H, _, _,
    ],
    bass: buildBassTrack(SHOP_ROOTS, 'funk'),
    arp: buildArpTrack(SHOP_CHORDS, 'lounge'),
  },
};
