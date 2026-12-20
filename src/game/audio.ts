// Cinematic Hybrid Synth-Orchestral Soundtrack & Arcade SFX Engine
// Powers 8 full 256-step (16-bar, 4-section) arrangements with unison leads, counter-melodies,
// dual-layer sub+mid bass, wide stereo string/brass pads, concert-hall convolution reverb,
// stereo ping-pong delay, hybrid orchestral+rock PCM drums, and layered arcade SFX.
import type { BiomeId, WeaponId } from './types';
import {
  TRACKS,
  TRACK_STEPS,
  type ArpTimbre,
  type CounterTimbre,
  type DrumStyle,
  type LeadTimbre,
  type MusicTrack,
  type TrackArrangement,
} from './soundtrack';

export { TRACKS, TRACK_STEPS, type MusicTrack, type TrackArrangement };

const H = -1;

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
  taiko: AudioBuffer;
  snare: AudioBuffer;
  hiHatClosed: AudioBuffer;
  hiHatOpen: AudioBuffer;
  ride: AudioBuffer;
  crash: AudioBuffer;
  tomHigh: AudioBuffer;
  tomMid: AudioBuffer;
  tomLow: AudioBuffer;
}

interface WaveBank {
  lead: Record<LeadTimbre, PeriodicWave>;
  arp: Record<ArpTimbre, PeriodicWave>;
  bass: PeriodicWave;
  bassSlap: PeriodicWave;
  bassReese: PeriodicWave;
  padString: PeriodicWave;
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
      heroicBrass: makeHarmonicWave(ctx, [1.0, 0.82, 0.68, 0.52, 0.36, 0.24, 0.16, 0.1, 0.06]),
      shredGuitar: makeHarmonicWave(ctx, [1.0, 0.7, 0.86, 0.48, 0.64, 0.34, 0.44, 0.24, 0.18, 0.12]),
      orchestralStrings: makeHarmonicWave(ctx, [1.0, 0.68, 0.5, 0.38, 0.3, 0.24, 0.18, 0.14, 0.09, 0.06]),
      crystalSynth: makeHarmonicWave(ctx, [1.0, 0.42, 0.62, 0.22, 0.42, 0.18, 0.28, 0.12, 0.15]),
      warHorn: makeHarmonicWave(ctx, [1.0, 0.92, 0.78, 0.64, 0.5, 0.38, 0.28, 0.18, 0.12, 0.08]),
      velvetKeys: makeHarmonicWave(ctx, [1.0, 0.46, 0.2, 0.08, 0.18, 0.07, 0.04]),
    },
    arp: {
      marimba: makeHarmonicWave(ctx, [1.0, 0.14, 0.08, 0.38, 0.05]),
      bell: makeHarmonicWave(ctx, [1.0, 0.36, 0.48, 0.18, 0.32, 0.12]),
      pluck: makeHarmonicWave(ctx, [1.0, 0.72, 0.52, 0.38, 0.24, 0.15]),
      chime: makeHarmonicWave(ctx, [1.0, 0.2, 0.52, 0.12, 0.36, 0.2, 0.14]),
    },
    bass: makeHarmonicWave(ctx, [1.0, 0.82, 0.5, 0.3, 0.18, 0.1]),
    bassSlap: makeHarmonicWave(ctx, [1.0, 0.9, 0.7, 0.48, 0.32, 0.2, 0.12]),
    bassReese: makeHarmonicWave(ctx, [1.0, 0.85, 0.68, 0.52, 0.38, 0.28, 0.2, 0.14]),
    padString: makeHarmonicWave(ctx, [1.0, 0.62, 0.46, 0.34, 0.24, 0.17, 0.12, 0.08]),
  };
}

// Pre-render a smooth soft-clip waveshaper curve for electric guitar & dark brass grit
function makeSoftDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

// Pre-render a lush stereo concert-hall impulse response buffer once at startup
function buildHallReverbImpulse(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const duration = 1.65;
  const len = Math.floor(sr * duration);
  const impulse = ctx.createBuffer(2, len, sr);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    // Slight stereo decorrelation + warm progressive high-frequency damping
    const damp = ch === 0 ? 0.22 : 0.2;
    const preDelaySamples = Math.floor(sr * (ch === 0 ? 0.014 : 0.019));
    for (let i = 0; i < len; i++) {
      if (i < preDelaySamples) {
        data[i] = 0;
        continue;
      }
      const t = (i - preDelaySamples) / (len - preDelaySamples);
      const white = Math.random() * 2 - 1;
      lp += damp * (white - lp);
      // Smooth early-reflection bloom + long natural concert hall decay
      const env = Math.pow(1 - t, 2.8) * (1 - Math.exp(-(i - preDelaySamples) / (sr * 0.025)));
      data[i] = lp * env * 0.9;
    }
  }
  return impulse;
}

// Pre-render punchy hybrid orchestral + modern arcade PCM drum buffers once at startup
function buildDrumBuffers(ctx: AudioContext): DrumBuffers {
  const sr = ctx.sampleRate;

  const renderKick = (): AudioBuffer => {
    const dur = 0.18;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const freq = 42 + 148 * Math.exp(-t * 36);
      phase += (Math.PI * 2 * freq) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 20);
      const click = t < 0.005 ? (1 - t / 0.005) * 0.42 : 0;
      ch[i] = Math.tanh((body + click) * 1.25) * 0.92;
    }
    return buf;
  };

  const renderTaiko = (): AudioBuffer => {
    const dur = 0.34;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let phase = 0;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const freq = 58 + 76 * Math.exp(-t * 16);
      phase += (Math.PI * 2 * freq) / sr;
      const skin = Math.sin(phase) * Math.exp(-t * 9.5) * 0.85;
      const white = Math.random() * 2 - 1;
      lp += 0.18 * (white - lp);
      const impact = lp * Math.exp(-t * 28) * 0.65;
      ch[i] = Math.tanh((skin + impact) * 1.2) * 0.92;
    }
    return buf;
  };

  const renderSnare = (): AudioBuffer => {
    const dur = 0.18;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let phase = 0;
    let lp = 0;
    let hp = 0;
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const freq = 132 + 118 * Math.exp(-t * 30);
      phase += (Math.PI * 2 * freq) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 24) * 0.68;
      const white = Math.random() * 2 - 1;
      hp = 0.74 * (hp + white - prev);
      prev = white;
      lp += 0.36 * (hp - lp);
      const crack = lp * Math.exp(-t * 18) * 1.25;
      ch[i] = Math.tanh(body + crack) * 0.95;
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

  const renderRide = (): AudioBuffer => {
    const dur = 0.28;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let hp = 0;
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const white = Math.random() * 2 - 1;
      hp = 0.84 * (hp + white - prev);
      prev = white;
      // Metallic shimmer partials + airy cymbal wash
      const ping =
        (Math.sin(2 * Math.PI * 3140 * t) * 0.22 +
          Math.sin(2 * Math.PI * 4680 * t) * 0.16) *
        Math.exp(-t * 22);
      ch[i] = (hp * Math.exp(-t * 11) * 0.65 + ping) * 0.85;
    }
    return buf;
  };

  const renderTom = (startHz: number, endHz: number): AudioBuffer => {
    const dur = 0.19;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const freq = endHz + (startHz - endHz) * Math.exp(-t * 20);
      phase += (Math.PI * 2 * freq) / sr;
      const body = Math.sin(phase) * 0.78 + ((2 / Math.PI) * Math.asin(Math.sin(phase))) * 0.26;
      ch[i] = body * Math.exp(-t * 16) * 0.9;
    }
    return buf;
  };

  return {
    kick: renderKick(),
    taiko: renderTaiko(),
    snare: renderSnare(),
    hiHatClosed: renderHat(0.045, 82, 0.86),
    hiHatOpen: renderHat(0.18, 19, 0.82),
    ride: renderRide(),
    crash: renderHat(0.68, 5.8, 0.78),
    tomHigh: renderTom(320, 178),
    tomMid: renderTom(235, 128),
    tomLow: renderTom(168, 86),
  };
}

export class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private echoSend: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private driveCurveGuitar: Float32Array<ArrayBuffer> | null = null;
  private driveCurveHorn: Float32Array<ArrayBuffer> | null = null;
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
    this.reverbSend = null;
    this.driveCurveGuitar = null;
    this.driveCurveHorn = null;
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
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.36, now);
    }
    if (this.musicBus) {
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setValueAtTime(this.musicMuted ? 0 : 0.9, now);
    }
    this.syncTrackFx();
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
    // Master cinematic arcade bus: warm low-shelf + crisp presence shelf + gentle glue compressor
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -13;
    compressor.knee.value = 18;
    compressor.ratio.value = 3.8;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.15;

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowshelf';
    warmth.frequency.value = 140;
    warmth.gain.value = 3.0;

    const presence = ctx.createBiquadFilter();
    presence.type = 'highshelf';
    presence.frequency.value = 5200;
    presence.gain.value = 1.5;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.36;

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicMuted ? 0 : 0.9;

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.95;

    // 1. Stereo Filtered Ping-Pong Delay Bus
    this.echoSend = ctx.createGain();
    const initialEcho = this.currentTrack ? TRACKS[this.currentTrack].echoMix : 0.24;
    this.echoSend.gain.value = initialEcho;

    const delayL = ctx.createDelay(1.0);
    delayL.delayTime.value = 0.22;
    const delayR = ctx.createDelay(1.0);
    delayR.delayTime.value = 0.33;

    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 2400;

    const echoFeedback = ctx.createGain();
    echoFeedback.gain.value = 0.26;

    const merger = ctx.createChannelMerger(2);
    const echoReturn = ctx.createGain();
    echoReturn.gain.value = 0.38;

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

    // 2. Lush Stereo Concert-Hall Convolution Reverb Bus (gives cinematic depth & width)
    if (typeof ctx.createConvolver === 'function') {
      try {
        this.reverbSend = ctx.createGain();
        const initialReverb = this.currentTrack ? TRACKS[this.currentTrack].reverbMix : 0.32;
        this.reverbSend.gain.value = initialReverb;

        const reverbHp = ctx.createBiquadFilter();
        reverbHp.type = 'highpass';
        reverbHp.frequency.value = 220;

        const convolver = ctx.createConvolver();
        convolver.buffer = buildHallReverbImpulse(ctx);

        const reverbReturn = ctx.createGain();
        reverbReturn.gain.value = 0.56;

        this.reverbSend.connect(reverbHp);
        reverbHp.connect(convolver);
        convolver.connect(reverbReturn);
        reverbReturn.connect(warmth);
      } catch {
        this.reverbSend = null;
      }
    }

    this.musicBus.connect(warmth);
    this.sfxBus.connect(warmth);
    warmth.connect(presence);
    presence.connect(compressor);
    compressor.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Pre-generate white noise buffer, PeriodicWaves, waveshaper curves, and hybrid PCM drum kit once
    const bufLen = Math.floor(ctx.sampleRate * 1.2);
    this.noiseBuffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const channel = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      channel[i] = Math.random() * 2 - 1;
    }
    this.waves = buildWaveBank(ctx);
    this.drumBuffers = buildDrumBuffers(ctx);
    this.driveCurveGuitar = makeSoftDriveCurve(3.4);
    this.driveCurveHorn = makeSoftDriveCurve(2.0);

    ctx.onstatechange = () => {
      if (this.ctx === ctx && ctx.state === 'running') {
        this.onContextRunning();
      }
    };
  }

  private createPanOutput(pan: number): AudioNode {
    if (!this.ctx || !this.musicBus) return this.musicBus as unknown as AudioNode;
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      panner.connect(this.musicBus);
      return panner;
    }
    return this.musicBus;
  }

  private syncTrackFx(): void {
    if (!this.ctx || !this.currentTrack) return;
    const track = TRACKS[this.currentTrack];
    if (!track) return;
    const now = this.ctx.currentTime;
    if (this.echoSend) {
      this.echoSend.gain.setTargetAtTime(track.echoMix, now, 0.05);
    }
    if (this.reverbSend) {
      this.reverbSend.gain.setTargetAtTime(track.reverbMix, now, 0.05);
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.36, this.ctx.currentTime, 0.025);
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
      this.musicBus.gain.setTargetAtTime(mute ? 0 : 0.9, this.ctx.currentTime, 0.025);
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
    this.syncTrackFx();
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
      this.syncTrackFx();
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
        const step = this.stepIdx % TRACK_STEPS;
        const swingOffset = step % 2 === 1 ? sixteenthSec * track.swing : 0;
        this.scheduleStep(track, step, this.nextStepTime + swingOffset, sixteenthSec);
        this.nextStepTime += sixteenthSec;
        this.stepIdx++;
      }
    }, 25);
  }

  private measureNoteSteps(arr: number[], startStep: number): number {
    let steps = 1;
    for (let k = 1; k < 16; k++) {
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
    const section = step >> 6; // 0=A, 1=A', 2=B (bridge), 3=C (climax)
    const isClimax = section === 3 || this.overdriveBoost;
    const chordIdx = (step >> 3) % track.chords.length;
    const chord = track.chords[chordIdx];

    // 1. Wide Stereo Orchestral Strings / Synth Ensemble Pad (every 8 steps = half-bar)
    if (step % 8 === 0) {
      const padBrightness = section === 3 ? 1.35 : section === 2 ? 1.18 : 1.0;
      const padVol = track.leadTimbre === 'velvetKeys' ? 0.058 : section === 2 ? 0.062 : 0.052;
      this.playWidePad(chord, transpose, stepSec * 7.85, padVol, time, padBrightness);
    }

    // 2. Cinematic Sub-Boom + War-Drum Impacts on Section Drops & Dramatic Accents
    if (track.impactHits.includes(step)) {
      this.playCinematicImpact(time, section === 3 ? 0.18 : 0.14);
    }

    // 3. Punchy Wide Brass / Orchestral Chord Stabs on accent beats
    if (track.brassHits.includes(step)) {
      this.playBrassStab(chord, 12 + transpose, stepSec * 2.1, section === 3 ? 0.055 : 0.045, time);
    }

    // 4. Expressive Unison Epic Lead Melody (octave-layered in Section C climax!)
    const leadNote = track.lead[step];
    if (leadNote > 0) {
      const heldSteps = this.measureNoteSteps(track.lead, step);
      this.playEpicLead(
        midiToFreq(leadNote + transpose),
        stepSec * heldSteps * 0.95,
        isClimax ? 0.108 : 0.098,
        time,
        track.leadTimbre,
        heldSteps >= 3,
        isClimax && track.leadTimbre !== 'velvetKeys'
      );
    }

    // 5. Counter-Melody / Harmony Voice (weaves contrapuntal drama & soaring harmonies)
    const counterNote = track.counter[step];
    if (counterNote > 0) {
      const heldSteps = this.measureNoteSteps(track.counter, step);
      const counterVol = section === 0 ? 0.052 : section === 2 ? 0.072 : 0.066;
      this.playCounterVoice(
        midiToFreq(counterNote + transpose),
        stepSec * heldSteps * 0.95,
        counterVol,
        time,
        track.counterTimbre,
        heldSteps >= 4
      );
    }

    // 6. Dual-Layer Sub + Punchy Analog/Reese Bass
    const bassNote = track.bass[step];
    if (bassNote > 0) {
      const heldSteps = this.measureNoteSteps(track.bass, step);
      this.playDeepBass(
        midiToFreq(bassNote + transpose),
        Math.max(stepSec * 0.85, stepSec * heldSteps * 0.93),
        section === 3 ? 0.15 : 0.138,
        time,
        track.bassStyle
      );
    }

    // 7. Urgent Stereo Ostinato / Shimmering Arpeggio (velocity-accented on beats)
    const arpNote = track.arp[step];
    if (arpNote > 0) {
      const accent = step % 4 === 0 ? 1.22 : step % 2 === 0 ? 1.0 : 0.78;
      const pan = step % 2 === 0 ? 0.28 : 0.1;
      this.playArpVoice(
        midiToFreq(arpNote + transpose),
        stepSec * 1.18,
        0.044 * accent,
        time,
        track.arpTimbre,
        pan
      );
    }

    // 8. Dynamic Hybrid Orchestral + Arcade Drum Kit with Section Fills & Climax Energy
    this.scheduleDrums(track.drumStyle, step, section, time);
  }

  // =========================================================================
  // CINEMATIC HYBRID SYNTHESIZER VOICES (Unison, Reverb, Stereo Width & Depth)
  // =========================================================================

  private playEpicLead(
    freq: number,
    duration: number,
    volume: number,
    startTime: number,
    timbre: LeadTimbre,
    addVibrato: boolean,
    addClimaxOctave: boolean
  ): void {
    if (!this.ctx || !this.musicBus || !this.waves) return;
    const ctx = this.ctx;

    let filterStart = 4200;
    let filterPeak = 4600;
    let filterEnd = 1900;
    let attack = 0.014;
    let qVal = 1.6;
    let detuneCents = 6;
    let useDrive: Float32Array<ArrayBuffer> | null = null;
    let reverbGain = 0.65;

    if (timbre === 'heroicBrass') {
      filterStart = 1100;
      filterPeak = 4900;
      filterEnd = 2200;
      attack = 0.024;
      qVal = 1.5;
      detuneCents = 7.5;
      reverbGain = 0.78;
    } else if (timbre === 'shredGuitar') {
      filterStart = 5200;
      filterPeak = 5200;
      filterEnd = 2400;
      attack = 0.006;
      qVal = 2.6;
      detuneCents = 5.5;
      useDrive = this.driveCurveGuitar;
      reverbGain = 0.52;
    } else if (timbre === 'orchestralStrings') {
      filterStart = 1800;
      filterPeak = 4200;
      filterEnd = 2300;
      attack = 0.042;
      qVal = 1.1;
      detuneCents = 9.0;
      reverbGain = 0.9;
    } else if (timbre === 'crystalSynth') {
      filterStart = 6000;
      filterPeak = 6000;
      filterEnd = 2700;
      attack = 0.008;
      qVal = 1.8;
      detuneCents = 8.5;
      reverbGain = 0.95;
    } else if (timbre === 'warHorn') {
      filterStart = 950;
      filterPeak = 4200;
      filterEnd = 1650;
      attack = 0.022;
      qVal = 2.2;
      detuneCents = 8.0;
      useDrive = this.driveCurveHorn;
      reverbGain = 0.82;
    } else if (timbre === 'velvetKeys') {
      filterStart = 3400;
      filterPeak = 3400;
      filterEnd = 1350;
      attack = 0.006;
      qVal = 1.1;
      detuneCents = 4.5;
      reverbGain = 0.6;
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = qVal;
    filter.frequency.setValueAtTime(filterStart, startTime);
    if (filterPeak > filterStart) {
      filter.frequency.linearRampToValueAtTime(
        filterPeak,
        startTime + Math.min(0.065, duration * 0.3)
      );
    }
    filter.frequency.exponentialRampToValueAtTime(filterEnd, startTime + Math.max(0.06, duration));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + attack);
    env.gain.setValueAtTime(volume * 0.82, startTime + Math.max(attack + 0.02, duration * 0.74));
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.06);

    let shaper: WaveShaperNode | null = null;
    if (useDrive && typeof ctx.createWaveShaper === 'function') {
      shaper = ctx.createWaveShaper();
      shaper.curve = useDrive;
      shaper.connect(filter);
    }

    filter.connect(env);
    env.connect(this.musicBus);
    if (this.echoSend) env.connect(this.echoSend);

    let revTap: GainNode | null = null;
    if (this.reverbSend) {
      revTap = ctx.createGain();
      revTap.gain.value = reverbGain;
      env.connect(revTap);
      revTap.connect(this.reverbSend);
    }

    // Unison pair (+detune / -detune) + optional climax harmonic octave voice
    const voiceSpecs: Array<{ mult: number; detune: number; gain: number }> = [
      { mult: 1, detune: -detuneCents, gain: 0.55 },
      { mult: 1, detune: detuneCents, gain: 0.55 },
    ];
    if (timbre === 'warHorn') {
      voiceSpecs.push({ mult: 0.5, detune: 0, gain: 0.42 });
    } else if (addClimaxOctave) {
      voiceSpecs.push({ mult: 2.0, detune: 3, gain: 0.24 });
    }

    let vibOsc: OscillatorNode | null = null;
    let vibGain: GainNode | null = null;
    if (addVibrato && duration > 0.2) {
      vibOsc = ctx.createOscillator();
      vibGain = ctx.createGain();
      vibOsc.frequency.value = timbre === 'orchestralStrings' ? 5.6 : 6.0;
      vibGain.gain.setValueAtTime(0.01, startTime);
      vibGain.gain.linearRampToValueAtTime(freq * 0.009, startTime + duration * 0.65);
      vibOsc.connect(vibGain);
      vibOsc.start(startTime);
      vibOsc.stop(startTime + duration + 0.06);
    }

    const inputNode: AudioNode = shaper ?? filter;
    let remaining = voiceSpecs.length;

    for (const spec of voiceSpecs) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(this.waves.lead[timbre]);
      osc.frequency.setValueAtTime(freq * spec.mult, startTime);
      if (osc.detune) {
        osc.detune.setValueAtTime(spec.detune, startTime);
      }
      if (vibGain && spec.mult === 1) {
        vibGain.connect(osc.frequency);
      }

      const vGain = ctx.createGain();
      vGain.gain.value = spec.gain;
      osc.connect(vGain);
      vGain.connect(inputNode);

      osc.onended = () => {
        osc.disconnect();
        vGain.disconnect();
        remaining--;
        if (remaining <= 0) {
          if (shaper) shaper.disconnect();
          filter.disconnect();
          env.disconnect();
          if (revTap) revTap.disconnect();
          if (vibOsc) vibOsc.disconnect();
          if (vibGain) vibGain.disconnect();
        }
      };
      osc.start(startTime);
      osc.stop(startTime + duration + 0.07);
    }
  }

  private playCounterVoice(
    freq: number,
    duration: number,
    volume: number,
    startTime: number,
    timbre: CounterTimbre,
    addVibrato: boolean
  ): void {
    if (!this.ctx || !this.musicBus || !this.waves) return;
    const ctx = this.ctx;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.1;
    const cutoff = timbre === 'crystalSynth' ? 4200 : timbre === 'warHorn' ? 2400 : 3000;
    filter.frequency.setValueAtTime(cutoff * 0.55, startTime);
    filter.frequency.linearRampToValueAtTime(cutoff, startTime + Math.min(0.08, duration * 0.35));
    filter.frequency.exponentialRampToValueAtTime(cutoff * 0.5, startTime + Math.max(0.08, duration));

    const env = ctx.createGain();
    const atk = timbre === 'orchestralStrings' ? 0.05 : 0.02;
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + atk);
    env.gain.setValueAtTime(volume * 0.8, startTime + Math.max(atk + 0.02, duration * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.07);

    const out = this.createPanOutput(-0.26);
    filter.connect(env);
    env.connect(out);
    if (this.reverbSend) env.connect(this.reverbSend);

    let vibOsc: OscillatorNode | null = null;
    let vibGain: GainNode | null = null;
    if (addVibrato && duration > 0.28) {
      vibOsc = ctx.createOscillator();
      vibGain = ctx.createGain();
      vibOsc.frequency.value = 5.3;
      vibGain.gain.setValueAtTime(0.01, startTime);
      vibGain.gain.linearRampToValueAtTime(freq * 0.007, startTime + duration * 0.65);
      vibOsc.connect(vibGain);
      vibOsc.start(startTime);
      vibOsc.stop(startTime + duration + 0.06);
    }

    const detunes = [-6, 6];
    let remaining = detunes.length;
    for (const d of detunes) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(this.waves.lead[timbre]);
      osc.frequency.setValueAtTime(freq, startTime);
      if (osc.detune) osc.detune.setValueAtTime(d, startTime);
      if (vibGain) vibGain.connect(osc.frequency);
      osc.connect(filter);
      osc.onended = () => {
        osc.disconnect();
        remaining--;
        if (remaining <= 0) {
          filter.disconnect();
          env.disconnect();
          if (out !== this.musicBus) out.disconnect();
          if (vibOsc) vibOsc.disconnect();
          if (vibGain) vibGain.disconnect();
        }
      };
      osc.start(startTime);
      osc.stop(startTime + duration + 0.08);
    }
  }

  private playDeepBass(
    freq: number,
    duration: number,
    volume: number,
    startTime: number,
    style: TrackArrangement['bassStyle']
  ): void {
    if (!this.ctx || !this.musicBus || !this.waves) return;
    const ctx = this.ctx;

    // Layer 1: Clean chest-punching sine sub-bass (keeps low end massive & ultra-tight)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(freq, startTime);

    const subEnv = ctx.createGain();
    subEnv.gain.setValueAtTime(0.0001, startTime);
    subEnv.gain.linearRampToValueAtTime(volume * 0.72, startTime + 0.006);
    subEnv.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.025);

    subOsc.connect(subEnv);
    subEnv.connect(this.musicBus);
    subOsc.onended = () => {
      subOsc.disconnect();
      subEnv.disconnect();
    };
    subOsc.start(startTime);
    subOsc.stop(startTime + duration + 0.035);

    // Layer 2: Punchy analog/Reese/slap mid-bass for clarity & urgency across all speakers
    const midOsc = ctx.createOscillator();
    const wave =
      style === 'funk' || style === 'octave'
        ? this.waves.bassSlap
        : style === 'reese'
          ? this.waves.bassReese
          : this.waves.bass;
    midOsc.setPeriodicWave(wave);
    midOsc.frequency.setValueAtTime(freq, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = style === 'gallop' || style === 'driving' ? 2.4 : 1.5;
    const startCut = style === 'funk' || style === 'octave' ? 2300 : style === 'reese' ? 1150 : 1850;
    filter.frequency.setValueAtTime(startCut, startTime);
    filter.frequency.exponentialRampToValueAtTime(340, startTime + Math.max(0.055, duration));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume * 0.78, startTime + 0.005);
    env.gain.exponentialRampToValueAtTime(volume * 0.44, startTime + Math.min(0.08, duration * 0.5));
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.025);

    midOsc.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);

    midOsc.onended = () => {
      midOsc.disconnect();
      filter.disconnect();
      env.disconnect();
    };
    midOsc.start(startTime);
    midOsc.stop(startTime + duration + 0.035);
  }

  private playWidePad(
    midiNotes: number[],
    transpose: number,
    duration: number,
    volume: number,
    startTime: number,
    brightness = 1.0
  ): void {
    if (!this.ctx || !this.musicBus || !this.waves || midiNotes.length === 0) return;
    const ctx = this.ctx;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.85;
    filter.frequency.setValueAtTime(640 * brightness, startTime);
    filter.frequency.linearRampToValueAtTime(
      1900 * brightness,
      startTime + Math.min(0.32, duration * 0.38)
    );
    filter.frequency.exponentialRampToValueAtTime(920 * brightness, startTime + duration);

    const env = ctx.createGain();
    const perVoiceVol = volume / Math.sqrt(midiNotes.length);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(perVoiceVol, startTime + 0.11);
    env.gain.setValueAtTime(perVoiceVol * 0.86, startTime + Math.max(0.14, duration - 0.14));
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.12);

    filter.connect(env);
    env.connect(this.musicBus);
    if (this.reverbSend) env.connect(this.reverbSend);
    if (this.echoSend) env.connect(this.echoSend);

    let remaining = midiNotes.length;
    for (let i = 0; i < midiNotes.length; i++) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(this.waves.padString);
      const freq = midiToFreq(midiNotes[i] + transpose);
      osc.frequency.setValueAtTime(freq * (i % 2 === 0 ? 1.003 : 0.997), startTime);

      const panVal = (i % 2 === 0 ? -1 : 1) * (0.28 + (i % 3) * 0.12);
      const panNode =
        typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (panNode) {
        panNode.pan.value = panVal;
        osc.connect(panNode);
        panNode.connect(filter);
      } else {
        osc.connect(filter);
      }

      osc.onended = () => {
        osc.disconnect();
        if (panNode) panNode.disconnect();
        remaining--;
        if (remaining <= 0) {
          filter.disconnect();
          env.disconnect();
        }
      };
      osc.start(startTime);
      osc.stop(startTime + duration + 0.14);
    }
  }

  private playBrassStab(
    midiNotes: number[],
    transpose: number,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx || !this.musicBus || !this.waves || midiNotes.length === 0) return;
    const ctx = this.ctx;

    const count = Math.min(4, midiNotes.length);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(1400, startTime);
    filter.frequency.linearRampToValueAtTime(4200, startTime + 0.025);
    filter.frequency.exponentialRampToValueAtTime(1050, startTime + duration);

    const env = ctx.createGain();
    const v = volume / Math.sqrt(count);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(v, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.04);

    filter.connect(env);
    env.connect(this.musicBus);
    if (this.reverbSend) env.connect(this.reverbSend);
    if (this.echoSend) env.connect(this.echoSend);

    let remaining = count;
    for (let i = 0; i < count; i++) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(this.waves.lead.heroicBrass);
      const freq = midiToFreq(midiNotes[i] + transpose);
      osc.frequency.setValueAtTime(freq * (i % 2 === 0 ? 1.0025 : 0.9975), startTime);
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
      osc.stop(startTime + duration + 0.05);
    }
  }

  private playCinematicImpact(startTime: number, volume: number): void {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;

    // Deep cinematic sub-drop boom
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, startTime);
    osc.frequency.exponentialRampToValueAtTime(34, startTime + 0.42);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.45);

    osc.connect(env);
    env.connect(this.musicBus);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
    osc.start(startTime);
    osc.stop(startTime + 0.48);

    // Layer booming orchestral taiko hit into the hall reverb
    if (this.drumBuffers) {
      this.playDrumSample(this.drumBuffers.taiko, startTime, volume * 0.9, true, 0.92, true);
    }
  }

  private playArpVoice(
    freq: number,
    duration: number,
    volume: number,
    startTime: number,
    timbre: ArpTimbre,
    pan: number
  ): void {
    if (!this.ctx || !this.musicBus || !this.waves) return;
    const ctx = this.ctx;

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(this.waves.arp[timbre]);
    osc.frequency.setValueAtTime(freq, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(timbre === 'marimba' ? 2800 : 4200, startTime);
    filter.frequency.exponentialRampToValueAtTime(1100, startTime + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    const out = this.createPanOutput(pan);
    osc.connect(filter);
    filter.connect(env);
    env.connect(out);
    if (this.echoSend) env.connect(this.echoSend);
    if (this.reverbSend) env.connect(this.reverbSend);

    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      env.disconnect();
      if (out !== this.musicBus) out.disconnect();
    };
    osc.start(startTime);
    osc.stop(startTime + duration + 0.025);
  }

  // =========================================================================
  // HYBRID ORCHESTRAL + MODERN ARCADE DRUM KIT & 16-BAR DYNAMIC GROOVES
  // =========================================================================

  private playDrumSample(
    buffer: AudioBuffer,
    time: number,
    volume: number,
    sendToEcho: boolean,
    playbackRate = 1.0,
    sendToReverb = false,
    pan = 0
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    if (playbackRate !== 1.0) {
      src.playbackRate.setValueAtTime(playbackRate, time);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);

    const out = this.createPanOutput(pan);
    src.connect(gain);
    gain.connect(out);
    if (sendToEcho && this.echoSend) gain.connect(this.echoSend);
    if (sendToReverb && this.reverbSend) gain.connect(this.reverbSend);

    src.onended = () => {
      src.disconnect();
      gain.disconnect();
      if (out !== this.musicBus) out.disconnect();
    };
    src.start(time);
  }

  private scheduleDrums(style: DrumStyle, step: number, section: number, time: number): void {
    const drums = this.drumBuffers;
    if (!drums) return;
    const barStep = step & 15;
    const secStep = step & 63;
    const isClimax = section === 3;
    const isEndOfSectionFill = secStep >= 60;
    const isPreClimaxBuild = step >= 184 && step <= 191;

    // Crash cymbal on major section drops (bars 1, 5, 9, 13) + climax midpoint
    if (secStep === 0 || (isClimax && secStep === 32 && style !== 'funk')) {
      this.playDrumSample(drums.crash, time, isClimax ? 0.085 : 0.068, false, 1.0, true, 0.25);
    }

    // Dramatic rising snare + sweeping stereo tom fill leading into Section C Climax!
    if (isPreClimaxBuild && style !== 'funk') {
      const idx = step - 184;
      const vol = 0.08 + idx * 0.012;
      this.playDrumSample(drums.snare, time, vol, false, 1.0, true, 0);
      if ((idx & 1) === 0) {
        const tom = idx < 3 ? drums.tomHigh : idx < 6 ? drums.tomMid : drums.tomLow;
        this.playDrumSample(tom, time, vol * 0.9, false, 1.0, true, -0.4 + idx * 0.12);
      }
      if (idx === 0 || idx === 4 || idx === 6) {
        this.playDrumSample(drums.taiko, time, 0.13, false, 1.0, true);
      }
      return;
    }

    // Stereo tom turnaround fills at end of bars 4, 8, and 16
    if (isEndOfSectionFill && section !== 2) {
      const f = secStep - 60;
      const tom = f === 0 ? drums.tomHigh : f === 1 ? drums.tomMid : drums.tomLow;
      if (style === 'funk') {
        if (f === 0 || f === 2) this.playDrumSample(drums.snare, time, 0.095, false, 1.0, true);
      } else {
        this.playDrumSample(tom, time, 0.095 + f * 0.01, false, 1.05 - f * 0.06, true, -0.45 + f * 0.3);
        if (f === 0 || f === 2) {
          this.playDrumSample(drums.kick, time, 0.14, false);
        }
        if (f === 3) {
          this.playDrumSample(drums.snare, time, 0.135, false, 1.0, true);
        }
      }
      return;
    }

    // Shimmering ride cymbal lifts Section C climax energy on action tracks
    if (isClimax && style !== 'funk' && (barStep & 1) === 0) {
      this.playDrumSample(drums.ride, time, barStep % 4 === 0 ? 0.048 : 0.03, false, 1.0, true, 0.32);
    }

    if (style === 'jungle') {
      // Driving cinematic adventure kick/snare + urgent tribal taiko & toms
      if (barStep === 0 || barStep === 6 || barStep === 10 || (isClimax && barStep === 14)) {
        this.playDrumSample(drums.kick, time, 0.165, false);
      }
      if (barStep === 0 || (isClimax && barStep === 8)) {
        this.playDrumSample(drums.taiko, time, 0.12, false, 1.0, true);
      }
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.125, false, 1.0, true);
      if ((barStep & 1) === 0) {
        const open = barStep === 14;
        this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, open ? 0.048 : 0.03, false, 1.0, false, -0.22);
      }
      if (barStep === 3 || barStep === 9 || barStep === 15) {
        this.playDrumSample(drums.tomHigh, time, 0.072, true, 1.0, true, -0.35);
      }
      if (barStep === 7 || barStep === 11) {
        this.playDrumSample(drums.tomLow, time, 0.08, true, 1.0, true, 0.35);
      }
    } else if (style === 'ocean') {
      // High-speed jet-fighter driving 4-on-the-floor + urgent 16th hats
      if ((barStep & 3) === 0 || (isClimax && barStep === 14)) {
        this.playDrumSample(drums.kick, time, 0.155, false);
      }
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.125, false, 1.0, true);
      const open = (barStep & 3) === 2;
      this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, open ? 0.046 : 0.024, false, 1.0, false, -0.2);
      if (section >= 1 && (barStep === 15 || (isClimax && barStep === 7))) {
        this.playDrumSample(drums.tomMid, time, 0.068, false, 1.0, true, 0.25);
      }
    } else if (style === 'rock' || style === 'armada') {
      // Relentless double-kick space-metal / war-fleet assault battery
      const kickHit =
        barStep === 0 ||
        barStep === 2 ||
        barStep === 8 ||
        barStep === 10 ||
        ((style === 'armada' || isClimax) && (barStep === 6 || barStep === 14));
      if (kickHit) this.playDrumSample(drums.kick, time, 0.175, false);
      if (style === 'armada' && (barStep === 0 || barStep === 8)) {
        this.playDrumSample(drums.taiko, time, 0.13, false, 0.95, true);
      }
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.145, false, 1.0, true);
      if ((barStep & 1) === 0) {
        const open = barStep === 6 || barStep === 14;
        this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, 0.036, false, 1.0, false, -0.22);
      }
    } else if (style === 'boss') {
      // Furious double-bass dreadnought battery + war-taiko & ghost snare hits
      if (barStep === 0 || barStep === 2 || barStep === 6 || barStep === 8 || barStep === 10 || barStep === 14) {
        this.playDrumSample(drums.kick, time, 0.18, false);
      }
      if (barStep === 0 || (isClimax && barStep === 6) || barStep === 10) {
        this.playDrumSample(drums.taiko, time, 0.115, false, 0.9, true);
      }
      if (barStep === 4 || barStep === 12 || (isClimax && barStep === 15)) {
        this.playDrumSample(drums.snare, time, barStep === 15 ? 0.08 : 0.145, false, 1.0, true);
      }
      const open = barStep === 14;
      this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, (barStep & 1) === 0 ? 0.036 : 0.02, false, 1.0, false, -0.2);
    } else if (style === 'cosmic') {
      // Sweeping Interstellar/synthwave groove with booming echoing toms
      if (barStep === 0 || barStep === 7 || barStep === 10 || (isClimax && barStep === 14)) {
        this.playDrumSample(drums.kick, time, 0.15, false);
      }
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.115, true, 1.0, true);
      if ((barStep & 1) === 0) {
        const open = barStep === 6 || barStep === 14;
        this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, 0.03, false, 1.0, false, -0.25);
      }
      if (secStep === 30 || secStep === 62) {
        this.playDrumSample(drums.tomLow, time, 0.08, true, 1.0, true, 0.35);
      }
    } else if (style === 'funk') {
      // Tight Orbital Hangar modern fusion groove
      if (barStep === 0 || barStep === 6 || barStep === 10) this.playDrumSample(drums.kick, time, 0.135, false);
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.095, false, 1.0, true);
      if ((barStep & 1) === 0) {
        const open = barStep === 14;
        this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, open ? 0.04 : 0.024, false, 1.0, false, -0.2);
      }
    } else {
      // Heroic Title overture: cinematic orchestral march + soaring taiko/snare
      if (barStep === 0 || barStep === 8 || barStep === 10 || (isClimax && barStep === 6)) {
        this.playDrumSample(drums.kick, time, 0.16, false);
      }
      if (barStep === 0 || (section >= 1 && barStep === 10)) {
        this.playDrumSample(drums.taiko, time, 0.115, false, 0.96, true);
      }
      if (barStep === 4 || barStep === 12) this.playDrumSample(drums.snare, time, 0.125, false, 1.0, true);
      if ((barStep & 1) === 0) {
        const open = barStep === 14;
        this.playDrumSample(open ? drums.hiHatOpen : drums.hiHatClosed, time, 0.032, false, 1.0, false, -0.22);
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
      this.playSfxVoice(720 * jitter, 240, 'sawtooth', 0.055, 0.065, now, 3200);
      this.playFilteredNoise(0.03, 0.03, now, 3400, 'bandpass', this.sfxBus, false);
    } else if (weapon === 'plasma') {
      this.playSfxVoice(1180 * jitter, 420, 'sawtooth', 0.09, 0.075, now, 5200);
      this.playSfxVoice(590 * jitter, 260, 'triangle', 0.09, 0.05, now, 3600);
    } else if (weapon === 'wave') {
      this.playSfxVoice(480 * jitter, 980, 'triangle', 0.11, 0.085, now, 4200);
      this.playSfxVoice(960 * jitter, 1480, 'sine', 0.09, 0.045, now, 5200);
    } else {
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
