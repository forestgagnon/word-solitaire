/**
 * Tiny WebAudio synth. No audio files: every sound is a few oscillators and a noise burst.
 * The AudioContext is created (and resumed) only after the first user gesture, and nothing
 * plays while the sound setting is off.
 */

export type SfxName =
  | 'gem'
  | 'coin'
  | 'rune'
  | 'category'
  | 'levelUp'
  | 'reelTick'
  | 'chestLand'
  | 'heart'
  | 'tick'
  | 'floorWon'
  | 'floorLost'
  | 'comboBreak'
  | 'fuse';

export interface AudioParamLike {
  value: number;
  setValueAtTime(v: number, t: number): unknown;
  linearRampToValueAtTime(v: number, t: number): unknown;
  exponentialRampToValueAtTime(v: number, t: number): unknown;
}
export interface AudioNodeLike {
  connect(to: unknown): unknown;
}
export interface OscLike extends AudioNodeLike {
  type: string;
  frequency: AudioParamLike;
  detune: AudioParamLike;
  start(t: number): void;
  stop(t: number): void;
}
export interface GainLike extends AudioNodeLike {
  gain: AudioParamLike;
}
export interface FilterLike extends AudioNodeLike {
  type: string;
  frequency: AudioParamLike;
}
export interface BufferLike {
  getChannelData(c: number): Float32Array;
}
export interface SourceLike extends AudioNodeLike {
  buffer: unknown;
  start(t: number): void;
  stop(t: number): void;
}
export interface AudioCtxLike {
  currentTime: number;
  sampleRate: number;
  state: string;
  destination: unknown;
  resume(): Promise<void> | void;
  createOscillator(): OscLike;
  createGain(): GainLike;
  createBiquadFilter(): FilterLike;
  createBuffer(ch: number, len: number, rate: number): BufferLike;
  createBufferSource(): SourceLike;
}

export const MASTER_GAIN = 0.32;
const SEMITONES = [0, 2, 4, 7, 9]; // major pentatonic

/** Frequency for a combo step: climbs a pentatonic scale for up to three octaves. */
export function stepFreq(step: number, base = 330): number {
  const s = Math.max(0, Math.floor(step));
  const idx = s % SEMITONES.length;
  const oct = Math.min(2, Math.floor(s / SEMITONES.length));
  return base * Math.pow(2, (SEMITONES[idx]! + 12 * oct) / 12);
}

/** The gate: nothing plays unless the setting is on and the context exists after a gesture. */
export function canPlay(enabled: boolean, ctx: { state: string } | null): boolean {
  return enabled && ctx !== null && ctx.state !== 'closed';
}

export class Synth {
  private ctx: AudioCtxLike | null = null;
  private master: GainLike | null = null;
  private noise: BufferLike | null = null;
  private enabled = true;
  private last = new Map<SfxName, number>();

  constructor(private factory: () => AudioCtxLike | null = defaultFactory) {}

  setEnabled(on: boolean): void {
    this.enabled = on;
  }
  get isEnabled(): boolean {
    return this.enabled;
  }
  get started(): boolean {
    return this.ctx !== null;
  }

  /** Call from a user gesture. Creates the context once and resumes it when suspended. */
  unlock(): void {
    if (!this.ctx) {
      try {
        this.ctx = this.factory();
      } catch {
        this.ctx = null;
      }
      if (!this.ctx) return;
      this.master = this.ctx.createGain();
      this.master.gain.value = MASTER_GAIN;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Listens for the first tap or key and unlocks audio then. Returns a cleanup function. */
  unlockOnGesture(target: Pick<Document, 'addEventListener' | 'removeEventListener'>): () => void {
    const go = () => this.unlock();
    const events = ['pointerdown', 'keydown', 'touchend'] as const;
    for (const e of events) target.addEventListener(e, go, { passive: true });
    return () => events.forEach((e) => target.removeEventListener(e, go));
  }

  play(name: SfxName, arg = 0): boolean {
    const ctx = this.ctx;
    if (!ctx || !this.master || !canPlay(this.enabled, ctx)) return false;
    const now = ctx.currentTime;
    // Same sound twice within a few ms would only stack volume.
    const prev = this.last.get(name);
    if (prev !== undefined && now - prev < 0.025) return false;
    this.last.set(name, now);
    this.voice(ctx, now, name, arg);
    return true;
  }

  /* ---- building blocks ---- */

  private tone(ctx: AudioCtxLike, t: number, freq: number, dur: number, type: string, vol: number, slideTo?: number, detune = 0): void {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    if (detune) o.detune.setValueAtTime(detune, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(ctx: AudioCtxLike, t: number, dur: number, vol: number, cutoff: number): void {
    if (!this.noise) {
      const len = Math.floor(ctx.sampleRate * 0.4);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let s = 12345;
      for (let i = 0; i < len; i++) {
        s = (s * 1664525 + 1013904223) % 4294967296;
        d[i] = s / 2147483648 - 1;
      }
      this.noise = buf;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff / 6), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master!);
    src.start(t);
    src.stop(t + Math.min(dur + 0.02, 0.39));
  }

  private voice(ctx: AudioCtxLike, t: number, name: SfxName, arg: number): void {
    switch (name) {
      case 'gem': {
        const f = stepFreq(arg);
        this.tone(ctx, t, f, 0.16, 'triangle', 0.5);
        this.tone(ctx, t, f * 2, 0.09, 'sine', 0.18);
        break;
      }
      case 'coin':
        this.tone(ctx, t, 1568, 0.08, 'sine', 0.3);
        this.tone(ctx, t + 0.06, 2093, 0.16, 'sine', 0.3);
        break;
      case 'rune':
        this.hiss(ctx, t, 0.18, 0.5, 5000);
        this.tone(ctx, t, 140, 0.28, 'sine', 0.8, 45);
        this.tone(ctx, t + 0.02, 660, 0.18, 'square', 0.12);
        break;
      case 'category':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(ctx, t + i * 0.06, f, 0.28, 'square', 0.16));
        this.tone(ctx, t, 130.8, 0.5, 'triangle', 0.35);
        break;
      case 'levelUp':
        [392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
          this.tone(ctx, t + i * 0.075, f, 0.3, 'triangle', 0.3);
          this.tone(ctx, t + i * 0.075, f * 2, 0.2, 'sine', 0.1);
        });
        this.tone(ctx, t + 0.5, 196, 0.8, 'sawtooth', 0.1);
        break;
      case 'reelTick':
        this.tone(ctx, t, 900 + (arg % 4) * 90, 0.04, 'square', 0.16);
        break;
      case 'chestLand':
        [261.63, 329.63, 392, 523.25].forEach((f) => this.tone(ctx, t, f, 0.7, 'triangle', 0.26));
        this.tone(ctx, t, 1046.5, 0.5, 'sine', 0.15);
        this.hiss(ctx, t, 0.12, 0.25, 7000);
        break;
      case 'heart':
        this.tone(ctx, t, 440, 0.55, 'sawtooth', 0.22, 110, -15);
        this.tone(ctx, t, 440, 0.55, 'sawtooth', 0.22, 104, 18);
        this.hiss(ctx, t, 0.1, 0.3, 3000);
        break;
      case 'tick':
        this.tone(ctx, t, 1200, 0.03, 'square', 0.1);
        break;
      case 'floorWon':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(ctx, t + i * 0.1, f, 0.22, 'square', 0.16));
        [523.25, 659.25, 783.99, 1046.5].forEach((f) => this.tone(ctx, t + 0.45, f, 0.8, 'triangle', 0.2));
        break;
      case 'floorLost':
        this.tone(ctx, t, 110, 1.2, 'sawtooth', 0.2, 55);
        this.tone(ctx, t, 116, 1.2, 'sawtooth', 0.14, 58);
        break;
      case 'comboBreak':
        this.tone(ctx, t, 520, 0.2, 'triangle', 0.25, 160);
        break;
      case 'fuse':
        this.tone(ctx, t, 880, 0.07, 'square', 0.14);
        this.tone(ctx, t + 0.11, 880, 0.07, 'square', 0.14);
        break;
    }
  }
}

function defaultFactory(): AudioCtxLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: new () => AudioCtxLike; webkitAudioContext?: new () => AudioCtxLike };
  const C = w.AudioContext ?? w.webkitAudioContext;
  return C ? new C() : null;
}

/** The one synth the app uses. */
export const sound = new Synth();
