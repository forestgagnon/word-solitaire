import { describe, expect, it, vi } from 'vitest';
import { coinCount, effectsFor, gemCount, type EffectContext } from '../../src/fx/effects';
import { MAX_PARTICLES, ParticleSystem } from '../../src/fx/particles';
import { canPlay, stepFreq, Synth, type AudioCtxLike } from '../../src/fx/sound';

const ctx: EffectContext = {
  reduced: false,
  wordOf: (id) => (id === 'c1' ? 'APPLE' : undefined),
  categoryName: () => 'Fruit',
};

describe('particle pool', () => {
  it('never exceeds its capacity and recycles', () => {
    const s = new ParticleSystem(MAX_PARTICLES, () => 0.5);
    for (let i = 0; i < 20; i++) s.burst({ x: 10, y: 10 }, 60, 'gold');
    expect(s.count).toBeLessThanOrEqual(MAX_PARTICLES);
    expect(s.count).toBe(MAX_PARTICLES);
    s.update(5);
    expect(s.count).toBe(0);
    s.burst({ x: 1, y: 1 }, 10);
    expect(s.count).toBe(10);
  });

  it('respects a lowered limit and calls arrival callbacks', () => {
    const s = new ParticleSystem(MAX_PARTICLES, () => 0.5);
    s.setLimit(12);
    s.burst({ x: 0, y: 0 }, 100);
    expect(s.count).toBeLessThanOrEqual(12);
    s.clear();
    const hit = vi.fn();
    s.gemTo({ x: 0, y: 0 }, { x: 100, y: 100 }, hit);
    for (let i = 0; i < 80; i++) s.update(0.05);
    expect(hit).toHaveBeenCalledTimes(1);
  });
});

describe('event to effect mapping', () => {
  it('maps xp to gems, a float and a pitched blip', () => {
    const fx = effectsFor([{ type: 'xp', amount: 4, cardId: 'c1' }, { type: 'combo', n: 3 }], ctx);
    expect(fx.filter((e) => e.kind === 'gem')).toHaveLength(1);
    expect(fx.some((e) => e.kind === 'float' || e.kind === 'letters')).toBe(false);
    expect(fx.find((e) => e.kind === 'sfx')).toMatchObject({ name: 'gem', arg: 2 });
  });

  it('a category is a small beat: a ring, a few coins and a chime, no burst or confetti', () => {
    const fx = effectsFor([{ type: 'category', categoryId: 'k', slot: 1 }], ctx);
    const kinds = fx.map((e) => e.kind);
    expect(kinds).toEqual(expect.arrayContaining(['ring', 'coins', 'sfx']));
    expect(kinds).not.toContain('burst');
    expect(kinds).not.toContain('letters');
    for (const e of fx) if (e.kind === 'coins') expect(e.count).toBeLessThanOrEqual(3);
  });

  it('a floor win outshines a category, and the boss win outshines both', () => {
    const size = (fx: ReturnType<typeof effectsFor>) =>
      fx.reduce((n, e) => n + (e.kind === 'burst' ? e.n : e.kind === 'rain' ? e.n : e.kind === 'coins' ? e.count : 0), 0);
    const cat = size(effectsFor([{ type: 'category', categoryId: 'k', slot: 0 }], ctx));
    const floor = size(effectsFor([{ type: 'floorWon' }], ctx));
    const boss = size(effectsFor([{ type: 'floorWon' }], { ...ctx, boss: true }));
    expect(floor).toBeGreaterThan(cat * 5);
    expect(boss).toBeGreaterThan(floor * 2);
  });

  it('reduced motion keeps few particles and no letter confetti', () => {
    const fx = effectsFor(
      [{ type: 'category', categoryId: 'k', slot: 0 }, { type: 'floorWon' }, { type: 'heartLost', amount: 1 }],
      { ...ctx, reduced: true },
    );
    expect(fx.some((e) => e.kind === 'letters' || e.kind === 'rain' || e.kind === 'ring')).toBe(false);
    for (const e of fx) if (e.kind === 'burst') expect(e.n).toBeLessThanOrEqual(8);
  });

  it('rune bursts use the word letters and heart loss makes shards', () => {
    const fx = effectsFor([{ type: 'rune', id: 'x' as never, label: 'ECHO', cardId: 'c1' }, { type: 'heartLost', amount: 1 }], ctx);
    expect(fx.find((e) => e.kind === 'letters')).toMatchObject({ word: 'APPLE' });
    expect(fx.some((e) => e.kind === 'shards')).toBe(true);
  });

  it('scales gems and coins with the amount but caps them', () => {
    expect(gemCount(1)).toBe(1);
    expect(gemCount(100)).toBe(5);
    expect(coinCount(100)).toBe(10);
  });
});

function fakeCtx(state = 'running'): AudioCtxLike & { oscs: number } {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect() {} });
  const c = {
    oscs: 0,
    currentTime: 0,
    sampleRate: 8000,
    state,
    destination: {},
    resume() {
      c.state = 'running';
    },
    createOscillator() {
      c.oscs++;
      return { ...node(), type: '', frequency: param(), detune: param(), start() {}, stop() {} };
    },
    createGain: () => ({ ...node(), gain: param() }),
    createBiquadFilter: () => ({ ...node(), type: '', frequency: param() }),
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => ({ ...node(), buffer: null, start() {}, stop() {} }),
  };
  return c;
}

describe('sound gate', () => {
  it('canPlay needs the setting on and a live context', () => {
    expect(canPlay(true, { state: 'running' })).toBe(true);
    expect(canPlay(false, { state: 'running' })).toBe(false);
    expect(canPlay(true, null)).toBe(false);
  });

  it('creates no context before a gesture and stays silent when off', () => {
    const made = fakeCtx('suspended');
    const factory = vi.fn(() => made);
    const s = new Synth(factory);
    expect(s.play('gem')).toBe(false);
    expect(factory).not.toHaveBeenCalled();
    s.unlock();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(s.play('gem', 1)).toBe(true);
    expect(made.oscs).toBeGreaterThan(0);
    s.setEnabled(false);
    expect(s.play('coin')).toBe(false);
  });

  it('pitch climbs the scale with the combo step', () => {
    expect(stepFreq(1)).toBeGreaterThan(stepFreq(0));
    expect(stepFreq(5)).toBeCloseTo(stepFreq(0) * 2);
  });
});

describe('fuel effects', () => {
  const ctx = { reduced: false, wordOf: () => undefined, categoryName: () => undefined };
  it('a grant is a small beat: a tick and a pulse, no particles', async () => {
    const { effectsFor } = await import('../../src/fx/effects');
    const fx = effectsFor([{ type: 'fuelGrant', amount: 40 }], ctx);
    expect(fx.map((e) => e.kind).sort()).toEqual(['pulse', 'sfx']);
  });
  it('a burn is louder than a grant, and calmer when free', async () => {
    const { effectsFor } = await import('../../src/fx/effects');
    const loud = effectsFor([{ type: 'fuelBurn', amount: 20, free: false }], ctx);
    const free = effectsFor([{ type: 'fuelBurn', amount: 20, free: true }], ctx);
    expect(loud.length).toBeGreaterThan(effectsFor([{ type: 'fuelGrant', amount: 9 }], ctx).length);
    expect(loud.some((e) => e.kind === 'burst' && e.palette === 'red')).toBe(true);
    expect(free.some((e) => e.kind === 'burst' && e.palette === 'cyan')).toBe(true);
  });
  it('fuel low sparks the tank', async () => {
    const { effectsFor } = await import('../../src/fx/effects');
    const fx = effectsFor([{ type: 'fuelLow' }], ctx);
    expect(fx.some((e) => e.kind === 'sparks' && 'target' in e.at && e.at.target === 'fuel')).toBe(true);
  });
});
