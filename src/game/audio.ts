// Authentic 16-Bit Arcade Synthesizer & Soundtrack Engine (YM2612 FM + SNES SPC700 Pads/Echo)
// Powers 8 full 64-step (4-bar, 16th-note) multi-layer arrangements and layered 16-bit arcade SFX
// with zero external audio assets, zero latency, and rock-solid Web Audio lookahead scheduling.
import type { BiomeId, WeaponId } from './types';

export type MusicTrack = 'title' | 'jungle' | 'sea' | 'asteroid' | 'nebula' | 'armada' | 'boss' | 'shop';

type LeadTimbre = 'brass' | 'guitar' | 'fluteBrass' | 'crystalBell' | 'epiano' | 'synthLead';
type ArpTimbre = 'marimba' | 'bell' | 'pluck' | 'chime';
type DrumStyle = 'heroic' | 'jungle' | 'ocean' | 'rock' | 'cosmic' | 'armada' | 'boss' | 'funk';

export interface TrackArrangement {
  name: string;
  bpm: number;
  swing: number; // 0..0.16 subtle 16th-note swing
  leadTimbre: LeadTimbre;
  arpTimbre: ArpTimbre;
  drumStyle: DrumStyle;
  echoMix: number; // SNES SPC700 stereo echo send level
  lead: number[]; // 64 16th-note steps (0 = rest, -1 = sustain previous note)
  bass: number[]; // 64 16th-note steps
  arp: number[]; // 64 16th-note steps (0 = rest)
  chords: number[][]; // 8 half-bar chords (each triggered every 8 steps)
  brassHits: number[]; // step indices (0..63) for punchy 16-bit synth-brass stabs
}

// Helper to keep 64-step 16th-note compositions crisp and readable (-1 = hold/sustain, 0 = rest)
const _ = 0;
const H = -1;

export const TRACKS: Record<MusicTrack, TrackArrangement> = {
  // 1. TITLE — Heroic 16-Bit Arcade Overture (E Minor, 126 BPM)
  title: {
    name: 'STAR-X 7 Overture',
    bpm: 126,
    swing: 0.0,
    leadTimbre: 'brass',
    arpTimbre: 'bell',
    drumStyle: 'heroic',
    echoMix: 0.28,
    chords: [
      [52, 55, 59, 64], // Em
      [52, 55, 59, 62], // Em7
      [48, 52, 55, 59], // Cmaj7
      [48, 52, 55, 60], // C
      [50, 55, 59, 62], // G/D
      [50, 54, 57, 62], // D
      [47, 51, 54, 59], // B
      [47, 51, 57, 59], // B7
    ],
    brassHits: [0, 16, 32, 48, 56, 60],
    lead: [
      64, H, H, 67, 71, H, 76, H, 74, H, 71, H, 67, H, 71, H,
      72, H, H, 71, 67, H, 64, H, 67, H, 71, H, 72, H, H, _,
      74, H, H, 76, 79, H, 78, H, 74, H, 71, H, 67, H, 74, H,
      75, H, 71, H, 76, H, 79, H, 78, H, 75, H, 71, H, H, _,
    ],
    bass: [
      40, _, 40, 52, 40, _, 47, 40, 40, _, 40, 52, 40, 47, 50, 47,
      36, _, 36, 48, 36, _, 43, 36, 36, _, 36, 48, 36, 43, 47, 43,
      43, _, 43, 55, 43, _, 50, 43, 38, _, 38, 50, 38, 45, 50, 45,
      35, _, 35, 47, 35, _, 42, 47, 35, _, 47, _, 42, 45, 47, _,
    ],
    arp: [
      64, 67, 71, 76, 71, 67, 64, 67, 64, 67, 71, 74, 71, 67, 64, _,
      60, 64, 67, 72, 67, 64, 60, 64, 60, 64, 67, 71, 67, 64, 60, _,
      62, 67, 71, 74, 71, 67, 62, 67, 62, 66, 69, 74, 69, 66, 62, _,
      59, 63, 66, 71, 66, 63, 59, 63, 59, 63, 66, 71, 75, 71, 66, _,
    ],
  },

  // 2. STAGE 1: EMERALD JUNGLE — Tropical Adventure Action (D Dorian, 134 BPM)
  jungle: {
    name: 'Emerald Canopy Run',
    bpm: 134,
    swing: 0.04,
    leadTimbre: 'fluteBrass',
    arpTimbre: 'marimba',
    drumStyle: 'jungle',
    echoMix: 0.24,
    chords: [
      [50, 53, 57, 60], // Dm7
      [50, 53, 57, 62], // Dm
      [48, 52, 55, 60], // C
      [55, 59, 62, 65], // G7
      [46, 50, 53, 57], // Bbmaj7
      [48, 52, 55, 60], // C
      [45, 50, 52, 57], // Asus4
      [45, 49, 52, 55], // A7
    ],
    brassHits: [0, 14, 32, 46, 56],
    lead: [
      62, H, 65, _, 69, H, 72, _, 69, H, 65, 67, 69, H, H, _,
      72, H, 74, _, 76, H, 74, 72, 69, H, 67, _, 65, H, 62, _,
      65, H, 69, _, 70, H, 74, _, 72, H, 70, 69, 67, H, 72, _,
      69, H, 67, 65, 64, H, 67, _, 69, H, 73, H, 76, H, 74, _,
    ],
    bass: [
      38, _, 38, 50, _, 38, 45, 50, 38, _, 38, 50, 45, _, 48, 50,
      36, _, 36, 48, _, 36, 43, 48, 43, _, 43, 55, 50, _, 47, 43,
      34, _, 34, 46, _, 34, 41, 46, 36, _, 36, 48, 43, _, 48, 43,
      33, _, 33, 45, 40, _, 45, 33, 33, _, 37, 40, 45, _, 43, 40,
    ],
    arp: [
      62, _, 65, 69, _, 65, 69, 72, 62, _, 65, 69, 74, _, 72, 69,
      60, _, 64, 67, _, 64, 67, 72, 67, _, 71, 74, _, 71, 67, 62,
      58, _, 62, 65, _, 62, 65, 70, 60, _, 64, 67, 72, _, 67, 64,
      57, _, 62, 64, _, 62, 64, 69, 57, _, 61, 64, 69, _, 64, 61,
    ],
  },

  // 3. STAGE 2: AZURE ARCHIPELAGO — Blue-Sky High-Speed Arcade (G Major, 140 BPM)
  sea: {
    name: 'Azure Archipelago',
    bpm: 140,
    swing: 0.0,
    leadTimbre: 'brass',
    arpTimbre: 'pluck',
    drumStyle: 'ocean',
    echoMix: 0.25,
    chords: [
      [48, 52, 55, 59], // Cmaj7
      [50, 54, 57, 62], // D
      [47, 50, 54, 59], // Bm7
      [52, 55, 59, 62], // Em7
      [45, 48, 52, 55], // Am7
      [50, 54, 57, 60], // D7
      [43, 47, 50, 55], // G
      [43, 47, 50, 57], // G6
    ],
    brassHits: [0, 8, 16, 24, 32, 48, 56, 62],
    lead: [
      71, H, 74, _, 79, H, 76, _, 74, H, 71, 74, 76, H, H, _,
      78, H, 76, 74, 71, H, 67, _, 71, H, 74, _, 76, H, 74, _,
      72, H, 76, _, 79, H, 81, _, 78, H, 76, 74, 72, H, 74, _,
      79, H, 76, 74, 71, H, 74, H, 79, H, 83, H, 81, H, 79, _,
    ],
    bass: [
      36, 48, _, 36, 48, 36, 43, 48, 38, 50, _, 38, 50, 38, 45, 50,
      35, 47, _, 35, 47, 35, 42, 47, 40, 52, _, 40, 52, 40, 47, 52,
      33, 45, _, 33, 45, 33, 40, 45, 38, 50, _, 38, 50, 38, 45, 48,
      43, 55, _, 43, 55, 43, 50, 55, 43, _, 47, 50, 55, _, 50, 47,
    ],
    arp: [
      60, 64, 67, 71, 76, 71, 67, 64, 62, 66, 69, 74, 78, 74, 69, 66,
      59, 62, 66, 71, 74, 71, 66, 62, 64, 67, 71, 74, 76, 74, 71, 67,
      57, 60, 64, 67, 72, 67, 64, 60, 62, 66, 69, 72, 74, 72, 69, 66,
      55, 59, 62, 67, 71, 67, 62, 59, 55, 59, 62, 67, 74, 71, 67, 62,
    ],
  },

  // 4. STAGE 3: ORBITAL ASTEROID BELT — Genesis FM Space-Rock (C Minor, 146 BPM)
  asteroid: {
    name: 'Molten Belt Drive',
    bpm: 146,
    swing: 0.0,
    leadTimbre: 'guitar',
    arpTimbre: 'pluck',
    drumStyle: 'rock',
    echoMix: 0.22,
    chords: [
      [48, 51, 55, 60], // Cm
      [48, 51, 55, 58], // Cm7
      [44, 48, 51, 56], // Ab
      [46, 50, 53, 58], // Bb
      [41, 44, 48, 53], // Fm
      [44, 48, 51, 56], // Ab
      [43, 47, 50, 55], // G
      [43, 47, 53, 55], // G7
    ],
    brassHits: [0, 6, 16, 22, 32, 48, 54, 60],
    lead: [
      60, _, 63, 67, 70, H, 67, _, 63, 67, 72, H, 70, _, 67, 63,
      68, H, 67, 63, 60, _, 63, 65, 67, H, 70, H, 65, H, _, _,
      65, _, 68, 72, 75, H, 72, _, 68, 72, 74, H, 72, _, 70, 68,
      67, H, 71, H, 74, H, 77, _, 75, 74, 72, 71, 74, H, H, _,
    ],
    bass: [
      36, 36, 48, 36, 36, 36, 46, 48, 36, 36, 48, 36, 39, 36, 43, 36,
      32, 32, 44, 32, 32, 32, 44, 32, 34, 34, 46, 34, 34, 41, 46, 41,
      29, 29, 41, 29, 29, 29, 41, 29, 32, 32, 44, 32, 32, 39, 44, 39,
      31, 31, 43, 31, 31, 31, 43, 31, 31, 35, 38, 43, 41, 38, 35, 31,
    ],
    arp: [
      60, _, 63, _, 67, _, 72, _, 67, _, 63, _, 60, _, 67, _,
      56, _, 60, _, 63, _, 68, _, 58, _, 62, _, 65, _, 70, _,
      53, _, 56, _, 60, _, 65, _, 56, _, 60, _, 63, _, 68, _,
      55, _, 59, _, 62, _, 67, _, 71, _, 67, _, 62, _, 59, _,
    ],
  },

  // 5. STAGE 4: PRISM NEBULA — Ethereal SNES Cosmic Synth (A Minor, 142 BPM)
  nebula: {
    name: 'Prism Horizon',
    bpm: 142,
    swing: 0.0,
    leadTimbre: 'crystalBell',
    arpTimbre: 'chime',
    drumStyle: 'cosmic',
    echoMix: 0.36,
    chords: [
      [45, 48, 52, 59], // Am9
      [45, 48, 52, 57], // Am
      [41, 45, 48, 52], // Fmaj7
      [43, 47, 50, 55], // G
      [50, 53, 57, 64], // Dm9
      [48, 52, 55, 59], // Cmaj7
      [40, 45, 47, 52], // Esus4
      [40, 44, 47, 50], // E7
    ],
    brassHits: [0, 32, 48],
    lead: [
      69, H, 72, _, 76, H, 81, H, 79, H, 76, H, 72, H, 74, _,
      76, H, 79, _, 81, H, 76, H, 74, H, 71, H, 67, H, H, _,
      74, H, 77, _, 81, H, 84, H, 83, H, 79, H, 76, H, 72, _,
      71, H, 76, H, 79, H, 76, H, 75, H, 76, H, 71, H, H, _,
    ],
    bass: [
      33, _, 45, _, 33, _, 45, 40, 33, _, 45, _, 33, 40, 45, 40,
      29, _, 41, _, 29, _, 41, 36, 31, _, 43, _, 31, 38, 43, 38,
      38, _, 50, _, 38, _, 50, 45, 36, _, 48, _, 36, 43, 48, 43,
      28, _, 40, _, 28, _, 40, 35, 28, _, 35, 40, 44, _, 40, 35,
    ],
    arp: [
      69, 72, 76, 81, 84, 81, 76, 72, 69, 72, 76, 79, 81, 79, 76, 72,
      65, 69, 72, 76, 81, 76, 72, 69, 67, 71, 74, 79, 83, 79, 74, 71,
      62, 65, 69, 74, 77, 74, 69, 65, 60, 64, 67, 72, 76, 72, 67, 64,
      64, 69, 71, 76, 81, 76, 71, 69, 64, 68, 71, 76, 80, 76, 71, 68,
    ],
  },

  // 6. STAGE 5: ARMADA HEART — Dramatic Final Assault (E Phrygian/Minor, 154 BPM)
  armada: {
    name: 'Armada Heart Assault',
    bpm: 154,
    swing: 0.0,
    leadTimbre: 'guitar',
    arpTimbre: 'bell',
    drumStyle: 'armada',
    echoMix: 0.24,
    chords: [
      [52, 55, 59, 64], // Em
      [53, 57, 60, 64], // Fmaj7 (Phrygian drama!)
      [50, 53, 57, 62], // Dm
      [47, 51, 54, 59], // B
      [48, 52, 55, 60], // C
      [50, 53, 57, 62], // Dm
      [47, 51, 54, 59], // B
      [47, 51, 57, 59], // B7
    ],
    brassHits: [0, 8, 16, 24, 32, 40, 48, 54, 58, 62],
    lead: [
      64, _, 67, 71, 76, H, 75, 76, 77, H, 76, 72, 69, H, 72, _,
      74, H, 72, 69, 65, _, 69, 74, 75, H, 71, H, 66, H, 71, _,
      72, _, 76, 79, 84, H, 83, 79, 81, H, 77, 74, 72, H, 77, _,
      75, H, 71, 75, 78, H, 75, 78, 83, H, 81, 79, 78, H, 75, _,
    ],
    bass: [
      40, 40, 52, 40, 40, 52, 40, 47, 41, 41, 53, 41, 41, 53, 41, 48,
      38, 38, 50, 38, 38, 50, 38, 45, 35, 35, 47, 35, 35, 42, 47, 42,
      36, 36, 48, 36, 36, 48, 36, 43, 38, 38, 50, 38, 38, 50, 38, 45,
      35, 35, 47, 35, 39, 39, 47, 39, 42, 42, 47, 42, 47, 45, 42, 39,
    ],
    arp: [
      64, 67, 71, 76, 71, 67, 64, 71, 65, 69, 72, 77, 72, 69, 65, 72,
      62, 65, 69, 74, 69, 65, 62, 69, 59, 63, 66, 71, 66, 63, 59, 66,
      60, 64, 67, 72, 67, 64, 60, 67, 62, 65, 69, 74, 69, 65, 62, 69,
      59, 63, 66, 71, 75, 71, 66, 63, 59, 63, 66, 71, 75, 78, 75, 71,
    ],
  },

  // 7. BOSS BATTLE — Relentless 16-Bit FM Dreadnought Theme (E Minor, 162 BPM)
  boss: {
    name: 'Dreadnought Lock-On',
    bpm: 162,
    swing: 0.0,
    leadTimbre: 'guitar',
    arpTimbre: 'pluck',
    drumStyle: 'boss',
    echoMix: 0.2,
    chords: [
      [52, 55, 59, 64], // Em
      [53, 57, 60, 64], // Fmaj7
      [52, 55, 59, 64], // Em
      [55, 58, 62, 67], // Gm (chromatic tension!)
      [48, 52, 55, 60], // C
      [49, 52, 55, 58], // C#dim7
      [47, 51, 54, 59], // B
      [47, 51, 57, 59], // B7
    ],
    brassHits: [0, 4, 8, 14, 16, 24, 32, 40, 48, 52, 56, 60],
    lead: [
      64, 65, 64, 71, 64, 65, 64, 72, 64, 65, 64, 74, 76, H, 72, 71,
      64, 65, 64, 71, 64, 65, 64, 74, 79, H, 77, 74, 76, H, 71, _,
      72, H, 76, 79, 81, H, 79, 76, 73, H, 76, 79, 82, H, 79, 76,
      75, H, 78, H, 83, H, 79, 78, 76, 75, 72, 71, 75, H, H, _,
    ],
    bass: [
      40, 40, 41, 40, 40, 40, 43, 40, 41, 41, 40, 41, 41, 45, 48, 45,
      40, 40, 41, 40, 40, 40, 43, 40, 43, 43, 46, 43, 46, 50, 46, 43,
      36, 36, 48, 36, 36, 43, 48, 43, 37, 37, 49, 37, 37, 43, 49, 43,
      35, 35, 47, 35, 35, 42, 47, 42, 35, 39, 42, 47, 45, 42, 39, 35,
    ],
    arp: [
      64, _, 71, _, 76, _, 71, _, 65, _, 72, _, 77, _, 72, _,
      64, _, 71, _, 76, _, 71, _, 67, _, 70, _, 74, _, 79, _,
      60, _, 67, _, 72, _, 76, _, 61, _, 67, _, 73, _, 76, _,
      59, _, 66, _, 71, _, 75, _, 78, _, 75, _, 71, _, 66, _,
    ],
  },

  // 8. SCRAP HANGAR SHOP — Jazzy 16-Bit Electric Piano & Slap Bass Funk (C Major, 112 BPM)
  shop: {
    name: 'Scrap Hangar Lounge',
    bpm: 112,
    swing: 0.12,
    leadTimbre: 'epiano',
    arpTimbre: 'chime',
    drumStyle: 'funk',
    echoMix: 0.3,
    chords: [
      [53, 57, 60, 64], // Fmaj7
      [53, 57, 60, 64], // Fmaj7
      [52, 55, 59, 62], // Em7
      [45, 48, 52, 55], // Am7
      [50, 53, 57, 60], // Dm7
      [55, 59, 62, 65], // G7
      [48, 52, 55, 59], // Cmaj7
      [48, 52, 57, 59], // Cmaj13
    ],
    brassHits: [0, 14, 32, 46, 56],
    lead: [
      76, H, _, 74, 72, H, 69, _, 72, H, 76, _, 74, H, _, _,
      71, H, _, 74, 76, H, 79, _, 76, H, 72, _, 69, H, _, _,
      69, H, _, 72, 74, H, 76, _, 74, H, 71, _, 67, H, 71, _,
      72, H, _, 76, 79, H, 76, _, 74, H, 72, H, 67, H, _, _,
    ],
    bass: [
      41, _, _, 41, 53, _, 48, _, 41, _, 48, _, 53, _, 48, 45,
      40, _, _, 40, 52, _, 47, _, 33, _, 45, _, 40, _, 43, 45,
      38, _, _, 38, 50, _, 45, _, 43, _, 55, _, 50, _, 47, 43,
      36, _, _, 36, 48, _, 43, _, 36, _, 43, 47, 48, _, 43, _,
    ],
    arp: [
      _, _, 69, _, 72, _, 76, _, _, _, 72, _, 76, _, 81, _,
      _, _, 67, _, 71, _, 74, _, _, _, 69, _, 72, _, 76, _,
      _, _, 65, _, 69, _, 72, _, _, _, 67, _, 71, _, 74, _,
      _, _, 64, _, 67, _, 71, _, _, _, 67, _, 72, _, 76, _,
    ],
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const MUSIC_MUTE_STORAGE_KEY = 'starx7_music_muted_v1';

function loadMusicMutedPref(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(MUSIC_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMusicMutedPref(muted: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(MUSIC_MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

interface DrumBuffers {
  kick: AudioBuffer;
  snare: AudioBuffer;
  hiHatClosed: AudioBuffer;
  hiHatOpen: AudioBuffer;
  crash: AudioBuffer;
  tomHigh: AudioBuffer;
  tomLow: AudioBuffer;
}

interface WaveBank {
  lead: Record<LeadTimbre, PeriodicWave>;
  arp: Record<ArpTimbre, PeriodicWave>;
  bass: PeriodicWave;
  bassSlap: PeriodicWave;
}

function makeHarmonicWave(ctx: AudioContext, harmonics: number[]): PeriodicWave {
  const real = new Float32Array(harmonics.length + 1);
  const imag = new Float32Array(harmonics.length + 1);
  for (let i = 0; i < harmonics.length; i++) {
    imag[i + 1] = harmonics[i];
  }
  return ctx.createPeriodicWave(real, imag);
}

function buildWaveBank(ctx: AudioContext): WaveBank {
  return {
    lead: {
      brass: makeHarmonicWave(ctx, [1.0, 0.72, 0.56, 0.42, 0.28, 0.18, 0.11, 0.06]),
      guitar: makeHarmonicWave(ctx, [1.0, 0.62, 0.78, 0.35, 0.52, 0.24, 0.32, 0.16, 0.12]),
      fluteBrass: makeHarmonicWave(ctx, [1.0, 0.44, 0.26, 0.12, 0.06, 0.03]),
      crystalBell: makeHarmonicWave(ctx, [1.0, 0.25, 0.55, 0.1, 0.36, 0.08, 0.22, 0.05, 0.12]),
      epiano: makeHarmonicWave(ctx, [1.0, 0.48, 0.22, 0.08, 0.16, 0.06]),
      synthLead: makeHarmonicWave(ctx, [1.0, 0.55, 0.45, 0.3, 0.22, 0.14, 0.09]),
    },
    arp: {
      marimba: makeHarmonicWave(ctx, [1.0, 0.12, 0.06, 0.38, 0.04]),
      bell: makeHarmonicWave(ctx, [1.0, 0.35, 0.42, 0.15, 0.28, 0.1]),
      pluck: makeHarmonicWave(ctx, [1.0, 0.65, 0.45, 0.32, 0.2, 0.12]),
      chime: makeHarmonicWave(ctx, [1.0, 0.18, 0.48, 0.1, 0.32, 0.18, 0.12]),
    },
    bass: makeHarmonicWave(ctx, [1.0, 0.78, 0.42, 0.24, 0.12, 0.06]),
    bassSlap: makeHarmonicWave(ctx, [1.0, 0.88, 0.66, 0.45, 0.3, 0.18, 0.1]),
  };
}

// Pre-render 16-bit SNES SPC700 / Genesis PCM drum buffers once at startup
// so each drum hit costs only 1 AudioBufferSourceNode + 1 GainNode (zero oscillators/filters).
function buildDrumBuffers(ctx: AudioContext): DrumBuffers {
  const sr = ctx.sampleRate;

  const renderKick = (): AudioBuffer => {
    const dur = 0.13;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const freq = 44 + 124 * Math.exp(-t * 32);
      phase += (Math.PI * 2 * freq) / sr;
      const env = Math.exp(-t * 26);
      const click = t < 0.004 ? (1 - t / 0.004) * 0.35 : 0;
      ch[i] = (Math.sin(phase) * env + click) * 0.95;
    }
    return buf;
  };

  const renderSnare = (): AudioBuffer => {
    const dur = 0.12;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let phase = 0;
    let lp = 0;
    let hp = 0;
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const freq = 115 + 100 * Math.exp(-t * 28);
      phase += (Math.PI * 2 * freq) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 30) * 0.62;
      const white = Math.random() * 2 - 1;
      // Simple bandpass approximation for crisp 16-bit gated snare snap
      hp = 0.72 * (hp + white - prev);
      prev = white;
      lp += 0.32 * (hp - lp);
      const noise = lp * Math.exp(-t * 24) * 1.15;
      ch[i] = Math.max(-1, Math.min(1, body + noise));
    }
    return buf;
  };

  const renderHat = (dur: number, decay: number, cutoff: number): AudioBuffer => {
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let hp = 0;
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const white = Math.random() * 2 - 1;
      hp = cutoff * (hp + white - prev);
      prev = white;
      ch[i] = hp * Math.exp(-t * decay) * 0.85;
    }
    return buf;
  };

  const renderTom = (startHz: number, endHz: number): AudioBuffer => {
    const dur = 0.13;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const freq = endHz + (startHz - endHz) * Math.exp(-t * 22);
      phase += (Math.PI * 2 * freq) / sr;
      const tri = (2 / Math.PI) * Math.asin(Math.sin(phase));
      ch[i] = tri * Math.exp(-t * 24) * 0.9;
    }
    return buf;
  };

  return {
    kick: renderKick(),
    snare: renderSnare(),
    hiHatClosed: renderHat(0.042, 85, 0.86),
    hiHatOpen: renderHat(0.15, 22, 0.82),
    crash: renderHat(0.42, 8.5, 0.78),
    tomHigh: renderTom(310, 185),
    tomLow: renderTom(225, 130),
  };
}

export class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private echoSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private drumBuffers: DrumBuffers | null = null;
  private waves: WaveBank | null = null;

  private muted = false;
  private musicMuted = loadMusicMutedPref();
  private paused = false;
  private currentTrack: MusicTrack | null = null;
  private stepIdx = 0;
  private nextStepTime = 0;
  private schedulerId: number | null = null;
  private scrapChainCount = 0;
  private lastScrapTime = 0;
  private lastShootSfxTime = -1;
  private lastHitSfxTime = -1;
  private lastExplodeSmallTime = -1;
  private lastExplodeBigTime = -1;
  private lastScrapSfxTime = -1;
  private overdriveBoost = false;
  private activeSfxVoices = 0;

  private static readonly MAX_NORMAL_SFX_VOICES = 10;
  private static readonly MAX_PRIORITY_SFX_VOICES = 16;

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  private iosKickPlayed = false;
  private htmlAudioKickPlayed = false;
  private ctxCreatedAt = 0;

  private isIosTouchDevice(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isAppleMobile = /iPad|iPhone|iPod/.test(ua);
    const isIpadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return isAppleMobile || isIpadOs;
  }

  private resetAudioTimers(): void {
    this.nextStepTime = 0;
    this.lastScrapTime = 0;
    this.lastShootSfxTime = -1;
    this.lastHitSfxTime = -1;
    this.lastExplodeSmallTime = -1;
    this.lastExplodeBigTime = -1;
    this.lastScrapSfxTime = -1;
    this.activeSfxVoices = 0;
  }

  private tearDownContext(): void {
    const oldCtx = this.ctx;
    this.ctx = null;
    this.masterGain = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.echoSend = null;
    this.noiseBuffer = null;
    this.drumBuffers = null;
    this.waves = null;
    this.iosKickPlayed = false;
    this.resetAudioTimers();
    if (oldCtx && oldCtx.state !== 'closed' && typeof oldCtx.close === 'function') {
      try {
        void oldCtx.close().catch(() => {});
      } catch {
        // Ignore close errors
      }
    }
  }

  public unlock(allowCreate = true): void {
    if (typeof window === 'undefined') return;
    if (!allowCreate && !this.ctx) return;

    // On iOS 16.4+ / 17+ / 26 Safari & Home Screen PWAs, switch audioSession from
    // 'ambient' (silenced by the hardware silent switch) to 'playback' like a native game.
    let audioSessionConfigured = false;
    try {
      const nav = window.navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) {
        if (nav.audioSession.type !== 'playback') {
          nav.audioSession.type = 'playback';
        }
        audioSessionConfigured = nav.audioSession.type === 'playback';
      }
    } catch {
      // Ignore if audioSession is unsupported or read-only
    }

    // Fallback strictly for iOS touch devices without navigator.audioSession:
    // playing a one-shot 1-sample silent WAV inside a trusted gesture switches AVAudioSession to playback.
    if (
      allowCreate &&
      this.isIosTouchDevice() &&
      !audioSessionConfigured &&
      !this.htmlAudioKickPlayed &&
      typeof Audio !== 'undefined'
    ) {
      try {
        const probe = new Audio(
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'
        );
        probe.setAttribute('playsinline', '');
        probe.volume = 0.01;
        const playPromise = probe.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              this.htmlAudioKickPlayed = true;
            })
            .catch(() => {});
        } else {
          this.htmlAudioKickPlayed = true;
        }
      } catch {
        // Ignore if HTMLAudio playback is blocked
      }
    }

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

    // Detect closed or frozen WebKit AudioContexts (state 'running'/'suspended' with currentTime stuck at 0)
    if (this.ctx) {
      const stalled =
        allowCreate &&
        this.ctx.currentTime === 0 &&
        this.ctxCreatedAt > 0 &&
        nowMs - this.ctxCreatedAt > 500;
      if (this.ctx.state === 'closed' || stalled) {
        this.tearDownContext();
      }
    }

    if (!this.ctx) {
      if (!allowCreate) return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.ctxCreatedAt = nowMs;
        this.setupAudioGraph(this.ctx);
      } catch {
        return;
      }
    }

    const ctx = this.ctx;
    const state = ctx.state as AudioContextState | 'interrupted';

    if (state === 'running' && ctx.currentTime > 0 && this.iosKickPlayed) {
      if (this.currentTrack && !this.paused && !this.musicMuted && this.schedulerId === null) {
        this.startMusicLoop();
      }
      return;
    }

    // Handle both 'suspended' and iOS WebKit's 'interrupted' state after app-switching/locking
    if (state !== 'running') {
      ctx
        .resume()
        .then(() => {
          this.onContextRunning();
        })
        .catch(() => {});
    }

    // Synchronous 1-sample silent buffer kick at the context's native sampleRate wakes Safari/WebKit hardware
    if (allowCreate && (!this.iosKickPlayed || state !== 'running' || ctx.currentTime === 0)) {
      try {
        const silentBuf = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
        const src = ctx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(ctx.destination);
        src.start(0);
        if (ctx.state === 'running' && ctx.currentTime > 0) {
          this.iosKickPlayed = true;
        }
      } catch {
        // Ignore if context cannot start yet
      }
    }

    if (ctx.state === 'running') {
      this.onContextRunning();
    }
  }

  private onContextRunning(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.ctx.currentTime > 0) {
      this.iosKickPlayed = true;
    }
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.34, now);
    }
    if (this.musicBus) {
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setValueAtTime(this.musicMuted ? 0 : 0.85, now);
    }
    this.syncEchoMix();
    if (this.currentTrack && !this.paused && !this.musicMuted) {
      if (this.schedulerId === null) {
        this.startMusicLoop();
      } else if (this.nextStepTime < now - 0.15) {
        this.nextStepTime = now + 0.04;
      }
    }
  }

  private setupAudioGraph(ctx: AudioContext): void {
    this.resetAudioTimers();
    // Master arcade cabinet bus: warm low-shelf + gentle dynamics compressor
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowshelf';
    warmth.frequency.value = 160;
    warmth.gain.value = 2.5;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.34;

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicMuted ? 0 : 0.85;

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.95;

    // SNES SPC700-style filtered stereo echo delay bus
    this.echoSend = ctx.createGain();
    const initialEcho = this.currentTrack ? TRACKS[this.currentTrack].echoMix : 0.25;
    this.echoSend.gain.value = initialEcho;

    const delayL = ctx.createDelay(1.0);
    delayL.delayTime.value = 0.21;
    const delayR = ctx.createDelay(1.0);
    delayR.delayTime.value = 0.31;

    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 2200;

    const echoFeedback = ctx.createGain();
    echoFeedback.gain.value = 0.28;

    const merger = ctx.createChannelMerger(2);
    const echoReturn = ctx.createGain();
    echoReturn.gain.value = 0.42;

    this.echoSend.connect(echoFilter);
    echoFilter.connect(delayL);
    echoFilter.connect(delayR);
    delayL.connect(echoFeedback);
    delayR.connect(echoFeedback);
    echoFeedback.connect(echoFilter);
    delayL.connect(merger, 0, 0);
    delayR.connect(merger, 0, 1);
    merger.connect(echoReturn);
    echoReturn.connect(warmth);

    this.musicBus.connect(warmth);
    this.sfxBus.connect(warmth);
    warmth.connect(compressor);
    compressor.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Pre-generate white noise buffer, 16-bit PeriodicWaves, and PCM drum kit once
    const bufLen = Math.floor(ctx.sampleRate * 1.2);
    this.noiseBuffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const channel = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      channel[i] = Math.random() * 2 - 1;
    }
    this.waves = buildWaveBank(ctx);
    this.drumBuffers = buildDrumBuffers(ctx);

    ctx.onstatechange = () => {
      if (this.ctx === ctx && ctx.state === 'running') {
        this.onContextRunning();
      }
    };
  }

  private syncEchoMix(): void {
    if (!this.echoSend || !this.ctx || !this.currentTrack) return;
    const track = TRACKS[this.currentTrack];
    if (!track) return;
    this.echoSend.gain.setTargetAtTime(track.echoMix, this.ctx.currentTime, 0.05);
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.34, this.ctx.currentTime, 0.025);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMusicMuted(mute: boolean): void {
    if (this.musicMuted === mute) return;
    this.musicMuted = mute;
    saveMusicMutedPref(mute);
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(mute ? 0 : 0.85, this.ctx.currentTime, 0.025);
    }
    if (mute) {
      this.stopMusicLoop();
    } else if (!this.paused && this.currentTrack) {
      this.startMusicLoop();
    }
  }

  public toggleMusicMute(): boolean {
    this.setMusicMuted(!this.musicMuted);
    return this.musicMuted;
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.stopMusicLoop();
    } else if (this.currentTrack && !this.musicMuted) {
      this.startMusicLoop();
    }
  }

  public setOverdrive(active: boolean): void {
    this.overdriveBoost = active;
  }

  public playBiomeTrack(biome: BiomeId): void {
    this.playTrack(biome);
  }

  public playTrack(track: MusicTrack): void {
    if (this.currentTrack === track && (this.schedulerId !== null || this.musicMuted || this.paused)) {
      return;
    }
    this.currentTrack = track;
    this.stepIdx = 0;
    this.syncEchoMix();
    this.stopMusicLoop();
    if (!this.paused && !this.musicMuted) {
      this.startMusicLoop();
    }
  }

  public stopMusic(): void {
    this.currentTrack = null;
    this.stopMusicLoop();
  }

  private stopMusicLoop(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private startMusicLoop(): void {
    // Always clear any existing timer first so intervals can never leak or stack
    this.stopMusicLoop();
    if (typeof window === 'undefined' || !this.currentTrack || this.paused || this.musicMuted) {
      return;
    }
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
      this.syncEchoMix();
    }

    // Tight 25ms Web Audio lookahead scheduler (eliminates setInterval jitter completely)
    this.schedulerId = window.setInterval(() => {
      if (
        this.muted ||
        this.musicMuted ||
        this.paused ||
        !this.ctx ||
        !this.musicBus ||
        this.ctx.state !== 'running' ||
        !this.currentTrack
      ) {
        return;
      }

      const track = TRACKS[this.currentTrack];
      if (!track) return;

      const now = this.ctx.currentTime;
      if (this.nextStepTime < now - 0.15) {
        this.nextStepTime = now + 0.03;
      }

      const effectiveBpm = this.overdriveBoost ? track.bpm * 1.07 : track.bpm;
      const sixteenthSec = 60 / effectiveBpm / 4;
      const lookahead = 0.11;

      while (this.nextStepTime < now + lookahead) {
        const step = this.stepIdx % 64;
        const swingOffset = step % 2 === 1 ? sixteenthSec * track.swing : 0;
        this.scheduleStep(track, step, this.nextStepTime + swingOffset, sixteenthSec);
        this.nextStepTime += sixteenthSec;
        this.stepIdx++;
      }
    }, 25);
  }

  private measureNoteSteps(arr: number[], startStep: number): number {
    let steps = 1;
    for (let k = 1; k < 8; k++) {
      const next = arr[(startStep + k) % arr.length];
      if (next === H) steps++;
      else break;
    }
    return steps;
  }

  private scheduleStep(
    track: TrackArrangement,
    step: number,
    time: number,
    stepSec: number
  ): void {
    const transpose = this.overdriveBoost ? 2 : 0;

    // 1. Warm SNES Polyphonic Chord Pad (triggered every 8 steps = half-bar)
    if (step % 8 === 0) {
      const chordIdx = (step >> 3) % track.chords.length;
      const chord = track.chords[chordIdx];
      this.playSnesPadChord(
        chord,
        transpose,
        stepSec * 7.8,
        track.leadTimbre === 'epiano' ? 0.055 : 0.048,
        time
      );
    }

    // 2. Punchy 16-Bit Arcade Synth-Brass / Orchestral Stabs on accent beats
    if (track.brassHits.includes(step)) {
      const chordIdx = (step >> 3) % track.chords.length;
      const chord = track.chords[chordIdx];
      this.playBrassStab(chord, 12 + transpose, stepSec * 1.8, 0.042, time);
    }

    // 3. Expressive 16-Bit PeriodicWave Lead Melody (respecting sustain length!)
    const leadNote = track.lead[step];
    if (leadNote > 0) {
      const heldSteps = this.measureNoteSteps(track.lead, step);
      this.playFmLead(
        midiToFreq(leadNote + transpose),
        stepSec * heldSteps * 0.94,
        0.105,
        time,
        track.leadTimbre,
        heldSteps >= 3
      );
    }

    // 4. Punchy 16-Bit YM2612 Slap / Synth Bass
    const bassNote = track.bass[step];
    if (bassNote > 0) {
      const heldSteps = this.measureNoteSteps(track.bass, step);
      this.playFmBass(
        midiToFreq(bassNote + transpose),
        Math.max(stepSec * 0.85, stepSec * heldSteps * 0.92),
        0.145,
        time,
        track.drumStyle === 'funk' || track.drumStyle === 'ocean'
      );
    }

    // 5. Shimmering 16-Bit Counter-Arpeggio / Marimba / Crystal Bell
    const arpNote = track.arp[step];
    if (arpNote > 0) {
      this.playArpVoice(
        midiToFreq(arpNote + transpose),
        stepSec * 1.15,
        0.046,
        time,
        track.arpTimbre
      );
    }

    // 6. Full 16-Bit Arcade PCM Drum Kit & Percussion Groove
    this.scheduleDrums(track.drumStyle, step, time);
  }

  // =========================================================================
  // 16-BIT SYNTHESIZER VOICES (Pre-Baked PeriodicWave Harmonics + SNES Pads)
  // =========================================================================

  private playFmLead(
    freq: number,
    duration: number,
    volume: number,
    startTime: number,
    timbre: LeadTimbre,
    addVibrato: boolean
  ): void {
    if (!this.ctx || !this.musicBus || !this.waves) return;
    const ctx = this.ctx;

    let filterStart = 4200;
    let filterEnd = 1750;
    let attack = 0.012;
    let qVal = 1.4;

    if (timbre === 'guitar') {
      filterStart = 4800;
      filterEnd = 2200;
      attack = 0.008;
      qVal = 2.4;
    } else if (timbre === 'fluteBrass') {
      filterStart = 3600;
      filterEnd = 2000;
      attack = 0.018;
    } else if (timbre === 'crystalBell') {
      filterStart = 5400;
      filterEnd = 2500;
      attack = 0.005;
    } else if (timbre === 'epiano') {
      filterStart = 3200;
      filterEnd = 1350;
      attack = 0.006;
    }

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(this.waves.lead[timbre]);
    osc.frequency.setValueAtTime(freq, startTime);

    // Expressive vibrato only on long held notes
    let vibOsc: OscillatorNode | null = null;
    let vibGain: GainNode | null = null;
    if (addVibrato && duration > 0.2) {
      vibOsc = ctx.createOscillator();
      vibGain = ctx.createGain();
      vibOsc.frequency.value = 5.8;
      vibGain.gain.setValueAtTime(0.01, startTime);
      vibGain.gain.linearRampToValueAtTime(freq * 0.0085, startTime + duration * 0.65);
      vibOsc.connect(vibGain);
      vibGain.connect(osc.frequency);
      vibOsc.start(startTime);
      vibOsc.stop(startTime + duration + 0.04);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = qVal;
    filter.frequency.setValueAtTime(filterStart, startTime);
    filter.frequency.exponentialRampToValueAtTime(filterEnd, startTime + Math.max(0.05, duration));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + attack);
    env.gain.setValueAtTime(volume * 0.78, startTime + Math.max(attack + 0.02, duration * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.04);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);
    if (this.echoSend) env.connect(this.echoSend);

    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      env.disconnect();
      if (vibOsc) vibOsc.disconnect();
      if (vibGain) vibGain.disconnect();
    };
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playFmBass(
    freq: number,
    duration: number,
    volume: number,
    startTime: number,
    slappy: boolean
  ): void {
    if (!this.ctx || !this.musicBus || !this.waves) return;
    const ctx = this.ctx;

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(slappy ? this.waves.bassSlap : this.waves.bass);
    osc.frequency.setValueAtTime(freq, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(slappy ? 2100 : 1400, startTime);
    filter.frequency.exponentialRampToValueAtTime(380, startTime + Math.max(0.05, duration));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.005);
    env.gain.exponentialRampToValueAtTime(volume * 0.55, startTime + Math.min(0.08, duration * 0.5));
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.02);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);

    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      env.disconnect();
    };
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private playSnesPadChord(
    midiNotes: number[],
    transpose: number,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx || !this.musicBus || midiNotes.length === 0) return;
    const ctx = this.ctx;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(620, startTime);
    filter.frequency.linearRampToValueAtTime(1650, startTime + Math.min(0.28, duration * 0.35));
    filter.frequency.exponentialRampToValueAtTime(840, startTime + duration);

    const env = ctx.createGain();
    const perVoiceVol = volume / Math.sqrt(midiNotes.length);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(perVoiceVol, startTime + 0.09);
    env.gain.setValueAtTime(perVoiceVol * 0.85, startTime + Math.max(0.12, duration - 0.12));
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.08);

    filter.connect(env);
    env.connect(this.musicBus);
    if (this.echoSend) env.connect(this.echoSend);

    let remaining = midiNotes.length;
    for (let i = 0; i < midiNotes.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      const freq = midiToFreq(midiNotes[i] + transpose);
      osc.frequency.setValueAtTime(freq * (i % 2 === 0 ? 1.002 : 0.998), startTime);
      osc.connect(filter);
      osc.onended = () => {
        osc.disconnect();
        remaining--;
        if (remaining <= 0) {
          filter.disconnect();
          env.disconnect();
        }
      };
      osc.start(startTime);
      osc.stop(startTime + duration + 0.1);
    }
  }

  private playBrassStab(
    midiNotes: number[],
    transpose: number,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx || !this.musicBus || midiNotes.length === 0) return;
    const ctx = this.ctx;

    const count = Math.min(3, midiNotes.length);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(3600, startTime);
    filter.frequency.exponentialRampToValueAtTime(950, startTime + duration);

    const env = ctx.createGain();
    const v = volume / Math.sqrt(count);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(v, startTime + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.03);

    filter.connect(env);
    env.connect(this.musicBus);
    if (this.echoSend) env.connect(this.echoSend);

    let remaining = count;
    for (let i = 0; i < count; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(midiNotes[i] + transpose), startTime);
      osc.connect(filter);
      osc.onended = () => {
        osc.disconnect();
        remaining--;
        if (remaining <= 0) {
          filter.disconnect();
          env.disconnect();
        }
      };
      osc.start(startTime);
      osc.stop(startTime + duration + 0.04);
    }
  }

  private playArpVoice(
    freq: number,
    duration: number,
    volume: number,
    startTime: number,
    timbre: ArpTimbre
  ): void {
    if (!this.ctx || !this.musicBus || !this.waves) return;
    const ctx = this.ctx;

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(this.waves.arp[timbre]);
    osc.frequency.setValueAtTime(freq, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(env);
    env.connect(this.musicBus);
    if (this.echoSend) env.connect(this.echoSend);

    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  // =========================================================================
  // 16-BIT ARCADE PCM DRUM KIT & BIOME PERCUSSION GROOVES
  // =========================================================================

  private playDrumSample(
    buffer: AudioBuffer,
    time: number,
    volume: number,
    sendToEcho: boolean,
    playbackRate = 1.0
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    if (playbackRate !== 1.0) {
      src.playbackRate.setValueAtTime(playbackRate, time);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);

    src.connect(gain);
    gain.connect(this.musicBus);
    if (sendToEcho && this.echoSend) gain.connect(this.echoSend);

    src.onended = () => {
      src.disconnect();
      gain.disconnect();
    };
    src.start(time);
  }

  private scheduleDrums(style: DrumStyle, step: number, time: number): void {
    const drums = this.drumBuffers;
    if (!drums) return;
    const barStep = step & 15;

    // Bar 1 crash cymbal accent
    if (step === 0 || (step === 32 && (style === 'boss' || style === 'armada' || style === 'rock'))) {
      this.playDrumSample(drums.crash, time, 0.06, true);
    }

    if (style === 'jungle') {
      // Driving adventure kick/snare + tropical 16-bit conga/tom syncopation!
      if (barStep === 0 || barStep === 6 || barStep === 10) this.playDrumSample(drums.kick, time, 0.16, false);
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.12, true);
      if ((barStep & 1) === 0) {
        const open = barStep === 14;
        this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, open ? 0.05 : 0.032, false);
      }
      if (barStep === 3 || barStep === 9 || barStep === 15) this.playDrumSample(drums.tomHigh, time, 0.07, true);
      if (barStep === 7 || barStep === 11) this.playDrumSample(drums.tomLow, time, 0.075, true);
    } else if (style === 'ocean') {
      // Bright OutRun / After Burner driving 4-on-the-floor + crisp open hats
      if ((barStep & 3) === 0) this.playDrumSample(drums.kick, time, 0.15, false);
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.115, true);
      const open = (barStep & 3) === 2;
      this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, open ? 0.048 : 0.024, false);
      if (step >= 60) {
        this.playDrumSample(drums.tomHigh, time, 0.075, true, 1.0 - (step - 60) * 0.11);
      }
    } else if (style === 'rock' || style === 'armada') {
      // Heavy Thunder Force IV / M.U.S.H.A. double-kick & gated snare
      if (barStep === 0 || barStep === 2 || barStep === 8 || barStep === 10 || (style === 'armada' && barStep === 14)) {
        this.playDrumSample(drums.kick, time, 0.17, false);
      }
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.135, true);
      if ((barStep & 1) === 0) {
        const open = barStep === 6 || barStep === 14;
        this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, 0.038, false);
      }
      if (step >= 58 && (step & 1) === 0) {
        this.playDrumSample(drums.tomHigh, time, 0.09, true, 1.0 - (step - 58) * 0.09);
      }
    } else if (style === 'boss') {
      // Relentless double-bass boss battery + snare turnaround fills
      if (barStep === 0 || barStep === 2 || barStep === 6 || barStep === 8 || barStep === 10 || barStep === 14) {
        this.playDrumSample(drums.kick, time, 0.18, false);
      }
      if (barStep === 4 || barStep === 12 || (step >= 60 && (step & 1) === 0)) {
        this.playDrumSample(drums.snare, time, 0.14, true);
      }
      const open = barStep === 14;
      this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, (barStep & 1) === 0 ? 0.036 : 0.02, false);
    } else if (style === 'cosmic') {
      // Flowing Axelay-style synth drums with airy open hats & echoing toms
      if (barStep === 0 || barStep === 7 || barStep === 10) this.playDrumSample(drums.kick, time, 0.14, false);
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.105, true);
      if ((barStep & 1) === 0) {
        const open = barStep === 6 || barStep === 14;
        this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, 0.028, false);
      }
      if (step === 30 || step === 62) this.playDrumSample(drums.tomLow, time, 0.07, true);
    } else if (style === 'funk') {
      // Laid-back 16-bit Hangar jazz-funk groove
      if (barStep === 0 || barStep === 6 || barStep === 10) this.playDrumSample(drums.kick, time, 0.13, false);
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.09, true);
      if ((barStep & 1) === 0) {
        const open = barStep === 14;
        this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, open ? 0.04 : 0.025, false);
      }
    } else {
      // Heroic Title overture percussion
      if (barStep === 0 || barStep === 8 || barStep === 10) this.playDrumSample(drums.kick, time, 0.15, false);
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.11, true);
      if ((barStep & 1) === 0) {
        const open = barStep === 14;
        this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, 0.032, false);
      }
      if (step >= 60) {
        this.playDrumSample(drums.tomHigh, time, 0.08, true, 1.0 - (step - 60) * 0.1);
      }
    }
  }

  private playFilteredNoise(
    duration: number,
    volume: number,
    startTime: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    destination: AudioNode,
    sendToEcho: boolean,
    priority = false
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const isSfx = destination === this.sfxBus;
    if (isSfx) {
      const cap = priority ? ChiptuneAudio.MAX_PRIORITY_SFX_VOICES : ChiptuneAudio.MAX_NORMAL_SFX_VOICES;
      if (this.activeSfxVoices >= cap) return;
      this.activeSfxVoices++;
    }
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    if (sendToEcho && this.echoSend) gain.connect(this.echoSend);

    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
      if (isSfx && this.activeSfxVoices > 0) {
        this.activeSfxVoices--;
      }
    };
    src.start(startTime, Math.random() * 0.4, duration + 0.02);
  }

  // =========================================================================
  // LAYERED 16-BIT ARCADE SFX (FM + Filtered Noise, routed to sfxBus)
  // =========================================================================

  private playSfxVoice(
    startFreq: number,
    endFreq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    startTime: number,
    filterFreq = 4500,
    priority = false
  ): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const cap = priority ? ChiptuneAudio.MAX_PRIORITY_SFX_VOICES : ChiptuneAudio.MAX_NORMAL_SFX_VOICES;
    if (this.activeSfxVoices >= cap) return;
    this.activeSfxVoices++;

    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, endFreq), startTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    let filter: BiquadFilterNode | null = null;
    if (filterFreq < 4500) {
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.sfxBus);

    osc.onended = () => {
      osc.disconnect();
      if (filter) filter.disconnect();
      gain.disconnect();
      if (this.activeSfxVoices > 0) {
        this.activeSfxVoices--;
      }
    };
    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
  }

  public sfxShoot(weapon: WeaponId): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastShootSfxTime < 0.038) return;
    this.lastShootSfxTime = now;
    const jitter = 0.94 + Math.random() * 0.12;
    if (weapon === 'vulcan') {
      // Crisp 16-bit autocannon punch
      this.playSfxVoice(720 * jitter, 240, 'sawtooth', 0.055, 0.065, now, 3200);
      this.playFilteredNoise(0.03, 0.03, now, 3400, 'bandpass', this.sfxBus, false);
    } else if (weapon === 'plasma') {
      // High-energy twin-harmonic cyan rail-lance beam
      this.playSfxVoice(1180 * jitter, 420, 'sawtooth', 0.09, 0.075, now, 5200);
      this.playSfxVoice(590 * jitter, 260, 'triangle', 0.09, 0.05, now, 3600);
    } else if (weapon === 'wave') {
      // Sweeping resonant sonic crescent
      this.playSfxVoice(480 * jitter, 980, 'triangle', 0.11, 0.085, now, 4200);
      this.playSfxVoice(960 * jitter, 1480, 'sine', 0.09, 0.045, now, 5200);
    } else {
      // Thruster whoosh + micro-missile lock chirp
      this.playSfxVoice(380 * jitter, 820, 'sawtooth', 0.085, 0.06, now, 2800);
      this.playFilteredNoise(0.08, 0.055, now, 1800, 'bandpass', this.sfxBus, false);
    }
  }

  public sfxHit(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastHitSfxTime < 0.048) return;
    this.lastHitSfxTime = now;
    this.playSfxVoice(320 + Math.random() * 70, 110, 'triangle', 0.04, 0.06, now, 2600);
    this.playFilteredNoise(0.025, 0.035, now, 2900, 'bandpass', this.sfxBus, false);
  }

  public sfxExplosion(big = false): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (big) {
      if (now - this.lastExplodeBigTime < 0.085) return;
      this.lastExplodeBigTime = now;
    } else {
      if (now - this.lastExplodeSmallTime < 0.055) return;
      this.lastExplodeSmallTime = now;
    }
    // Deep sub-boom + mid crunch + filtered blast noise
    this.playSfxVoice(big ? 145 : 195, 32, 'sine', big ? 0.36 : 0.16, big ? 0.24 : 0.13, now, 900, big);
    this.playSfxVoice(big ? 210 : 280, 48, 'sawtooth', big ? 0.26 : 0.12, big ? 0.14 : 0.08, now, 1400, big);
    this.playFilteredNoise(
      big ? 0.42 : 0.17,
      big ? 0.26 : 0.14,
      now,
      big ? 750 : 1400,
      'lowpass',
      this.sfxBus,
      big,
      big
    );
  }

  public sfxScrap(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastScrapSfxTime < 0.042) return;
    this.lastScrapSfxTime = now;
    if (now - this.lastScrapTime < 0.45) {
      this.scrapChainCount = Math.min(10, this.scrapChainCount + 1);
    } else {
      this.scrapChainCount = 0;
    }
    this.lastScrapTime = now;
    const base = 780 + this.scrapChainCount * 58;
    // Shimmering 16-bit metallic dual-tone coin chime
    this.playSfxVoice(base, base * 1.02, 'triangle', 0.065, 0.075, now, 5200);
    this.playSfxVoice(base * 1.5, base * 1.52, 'sine', 0.09, 0.055, now + 0.028, 6000);
  }

  public sfxPowerup(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playSfxVoice(f, f * 1.01, 'sawtooth', 0.11, 0.075, now + idx * 0.055, 4200, true);
      this.playSfxVoice(f * 2, f * 2.01, 'sine', 0.1, 0.04, now + idx * 0.055, 5800, true);
    });
  }

  public sfxEmpBomb(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playSfxVoice(740, 44, 'sawtooth', 0.52, 0.22, now, 3200, true);
    this.playSfxVoice(1480, 120, 'triangle', 0.44, 0.14, now, 4800, true);
    this.playFilteredNoise(0.45, 0.22, now, 1100, 'bandpass', this.sfxBus, true, true);
  }

  public sfxPlayerHurt(shieldAbsorbed: boolean): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (shieldAbsorbed) {
      this.playSfxVoice(1040, 310, 'triangle', 0.18, 0.16, now, 4500, true);
      this.playSfxVoice(1560, 460, 'sine', 0.16, 0.09, now, 5200, true);
      this.playFilteredNoise(0.09, 0.09, now, 3200, 'bandpass', this.sfxBus, false, true);
    } else {
      this.playSfxVoice(260, 48, 'sawtooth', 0.32, 0.22, now, 1500, true);
      this.playFilteredNoise(0.28, 0.22, now, 780, 'lowpass', this.sfxBus, true, true);
    }
  }

  public sfxBossWarning(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.34;
      this.playSfxVoice(392, 698, 'sawtooth', 0.24, 0.14, t, 2800, true);
      this.playSfxVoice(196, 349, 'sawtooth', 0.24, 0.1, t, 1400, true);
    }
  }

  public sfxShopBuy(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playSfxVoice(587.33, 587.33, 'triangle', 0.07, 0.09, now, 4000);
    this.playSfxVoice(880, 880, 'triangle', 0.13, 0.1, now + 0.06, 4800);
    this.playSfxVoice(1174.66, 1174.66, 'sine', 0.14, 0.07, now + 0.11, 5600);
  }

  public sfxVictory(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    fanfare.forEach((f, idx) => {
      const dur = idx === fanfare.length - 1 ? 0.38 : 0.13;
      this.playSfxVoice(f, f, 'sawtooth', dur, 0.1, now + idx * 0.11, 3600);
      this.playSfxVoice(f * 0.5, f * 0.5, 'triangle', dur, 0.08, now + idx * 0.11, 2000);
    });
  }

  public sfxCoinInsert(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Iconic arcade coin-slot chime: crisp B5 -> shimmering E6 harmonic ring
    this.playSfxVoice(987.77, 987.77, 'square', 0.075, 0.12, now, 5200);
    this.playSfxVoice(1975.53, 1975.53, 'sine', 0.075, 0.06, now, 6400);
    this.playSfxVoice(1318.51, 1318.51, 'square', 0.24, 0.13, now + 0.072, 5600);
    this.playSfxVoice(2637.02, 2637.02, 'triangle', 0.28, 0.08, now + 0.072, 6800);
  }

  public sfxContinueTick(secondsLeft: number): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const freq = secondsLeft <= 3 ? 659.25 : 440;
    this.playSfxVoice(freq, freq * 0.98, 'triangle', 0.09, 0.11, now, 3400);
  }

  public sfxGameOver(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      const dur = idx === notes.length - 1 ? 0.45 : 0.2;
      this.playSfxVoice(f, f * 0.94, 'sawtooth', dur, 0.11, now + idx * 0.18, 1800);
      this.playSfxVoice(f * 0.5, f * 0.48, 'triangle', dur, 0.09, now + idx * 0.18, 900);
    });
  }
}
