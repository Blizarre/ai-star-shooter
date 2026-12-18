import type { BiomeId, WeaponId } from './types';

export type MusicTrack = 'title' | 'jungle' | 'sea' | 'asteroid' | 'nebula' | 'armada' | 'boss' | 'shop';

interface TrackData {
  bpm: number;
  lead: number[]; // MIDI notes (0 = rest)
  bass: number[];
  leadWave: OscillatorType;
}

const TRACKS: Record<MusicTrack, TrackData> = {
  title: {
    bpm: 128,
    leadWave: 'square',
    lead: [64, 0, 67, 71, 76, 0, 74, 71, 72, 0, 71, 67, 64, 0, 67, 0],
    bass: [40, 40, 52, 40, 43, 43, 55, 43, 45, 45, 57, 45, 47, 47, 59, 47],
  },
  jungle: {
    bpm: 138,
    leadWave: 'square',
    lead: [62, 65, 69, 0, 72, 69, 65, 67, 69, 0, 74, 72, 69, 67, 65, 62],
    bass: [38, 38, 50, 38, 41, 41, 53, 41, 43, 43, 55, 43, 45, 45, 48, 45],
  },
  sea: {
    bpm: 144,
    leadWave: 'square',
    lead: [67, 71, 74, 79, 0, 76, 74, 71, 72, 76, 79, 83, 0, 79, 76, 74],
    bass: [43, 55, 43, 55, 45, 57, 45, 57, 48, 60, 48, 60, 50, 62, 50, 47],
  },
  asteroid: {
    bpm: 148,
    leadWave: 'sawtooth',
    lead: [60, 0, 63, 67, 70, 0, 67, 63, 65, 68, 72, 0, 70, 67, 63, 62],
    bass: [36, 36, 48, 36, 39, 39, 51, 39, 41, 41, 53, 41, 43, 43, 46, 43],
  },
  nebula: {
    bpm: 152,
    leadWave: 'square',
    lead: [69, 72, 76, 81, 79, 76, 72, 74, 76, 79, 83, 81, 79, 76, 74, 72],
    bass: [45, 45, 57, 45, 48, 48, 60, 48, 43, 43, 55, 43, 40, 40, 52, 40],
  },
  armada: {
    bpm: 160,
    leadWave: 'sawtooth',
    lead: [64, 67, 71, 76, 75, 76, 79, 76, 72, 76, 79, 83, 81, 79, 76, 75],
    bass: [40, 40, 40, 52, 43, 43, 43, 55, 45, 45, 45, 57, 47, 47, 50, 47],
  },
  boss: {
    bpm: 168,
    leadWave: 'sawtooth',
    lead: [64, 65, 64, 71, 64, 65, 64, 72, 64, 65, 64, 74, 76, 74, 72, 71],
    bass: [40, 40, 41, 40, 40, 40, 43, 40, 45, 45, 46, 45, 47, 47, 48, 47],
  },
  shop: {
    bpm: 118,
    leadWave: 'triangle',
    lead: [67, 0, 71, 74, 0, 72, 71, 67, 64, 0, 67, 71, 0, 69, 67, 0],
    bass: [48, 0, 55, 48, 45, 0, 52, 45, 41, 0, 48, 41, 43, 0, 50, 43],
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private paused = false;
  private currentTrack: MusicTrack | null = null;
  private stepIdx = 0;
  private timerId: number | null = null;
  private scrapChainCount = 0;
  private lastScrapTime = 0;
  private overdriveBoost = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.28;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.28, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.stopMusicLoop();
    } else if (this.currentTrack) {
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
    if (this.currentTrack === track && this.timerId !== null) return;
    this.currentTrack = track;
    this.stepIdx = 0;
    this.stopMusicLoop();
    if (!this.paused) {
      this.startMusicLoop();
    }
  }

  public stopMusic(): void {
    this.currentTrack = null;
    this.stopMusicLoop();
  }

  private stopMusicLoop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private startMusicLoop(): void {
    if (typeof window === 'undefined' || !this.currentTrack) return;
    const data = TRACKS[this.currentTrack];
    const stepMs = Math.round((60000 / data.bpm) / 2); // eighth-note pulse
    this.timerId = window.setInterval(() => {
      if (this.muted || this.paused || !this.ctx || !this.masterGain || this.ctx.state !== 'running') {
        return;
      }
      const track = this.currentTrack ? TRACKS[this.currentTrack] : null;
      if (!track) return;
      const now = this.ctx.currentTime;
      const i = this.stepIdx % track.lead.length;
      const pitchShift = this.overdriveBoost ? 2 : 0;

      const leadNote = track.lead[i];
      if (leadNote > 0) {
        this.playTone(midiToFreq(leadNote + pitchShift), track.leadWave, 0.11, 0.09, now);
      }
      const bassNote = track.bass[i];
      if (bassNote > 0) {
        this.playTone(midiToFreq(bassNote + pitchShift), 'triangle', 0.14, 0.14, now);
      }
      if (i % 4 === 0) {
        this.playKick(now, 0.08);
      } else if (i % 4 === 2) {
        this.playNoise(0.04, 0.04, now, 3200);
      }

      this.stepIdx++;
    }, stepMs);
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    startTime: number,
    endFreq?: number
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private playKick(now: number, volume: number): void {
    this.playTone(135, 'sine', 0.09, volume, now, 42);
  }

  private playNoise(duration: number, volume: number, startTime: number, filterFreq = 1600): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(startTime);
  }

  public sfxShoot(weapon: WeaponId): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;
    if (weapon === 'vulcan') {
      this.playTone(680 * jitter, 'square', 0.055, 0.07, now, 280);
    } else if (weapon === 'plasma') {
      this.playTone(960 * jitter, 'sawtooth', 0.08, 0.075, now, 460);
    } else if (weapon === 'wave') {
      this.playTone(520 * jitter, 'triangle', 0.1, 0.09, now, 880);
    } else {
      this.playTone(420 * jitter, 'square', 0.09, 0.07, now, 760);
    }
  }

  public sfxHit(): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playTone(260 + Math.random() * 60, 'square', 0.035, 0.055, now, 120);
  }

  public sfxExplosion(big = false): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playNoise(big ? 0.34 : 0.14, big ? 0.24 : 0.14, now, big ? 620 : 1200);
    this.playTone(big ? 140 : 190, 'sawtooth', big ? 0.28 : 0.12, big ? 0.18 : 0.1, now, 36);
  }

  public sfxScrap(): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastScrapTime < 0.45) {
      this.scrapChainCount = Math.min(10, this.scrapChainCount + 1);
    } else {
      this.scrapChainCount = 0;
    }
    this.lastScrapTime = now;
    const base = 740 + this.scrapChainCount * 55;
    this.playTone(base, 'square', 0.055, 0.08, now, base * 1.25);
  }

  public sfxPowerup(): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, idx) => {
      this.playTone(f, 'square', 0.08, 0.09, now + idx * 0.055);
    });
  }

  public sfxEmpBomb(): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playTone(620, 'sawtooth', 0.45, 0.22, now, 48);
    this.playNoise(0.35, 0.2, now, 900);
  }

  public sfxPlayerHurt(shieldAbsorbed: boolean): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (shieldAbsorbed) {
      this.playTone(880, 'triangle', 0.16, 0.16, now, 320);
      this.playNoise(0.08, 0.1, now, 2800);
    } else {
      this.playTone(240, 'sawtooth', 0.28, 0.22, now, 55);
      this.playNoise(0.24, 0.2, now, 700);
    }
  }

  public sfxBossWarning(): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      this.playTone(440, 'sawtooth', 0.22, 0.15, now + i * 0.34, 740);
    }
  }

  public sfxShopBuy(): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playTone(587, 'square', 0.06, 0.1, now);
    this.playTone(880, 'square', 0.11, 0.11, now + 0.06);
  }

  public sfxVictory(): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [523, 659, 784, 1046, 987, 1046];
    notes.forEach((f, idx) => {
      this.playTone(f, 'square', 0.14, 0.12, now + idx * 0.11);
    });
  }

  public sfxGameOver(): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [392, 349, 311, 261];
    notes.forEach((f, idx) => {
      this.playTone(f, 'sawtooth', 0.2, 0.13, now + idx * 0.18, f * 0.92);
    });
  }
}
