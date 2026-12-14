import { describe, expect, it } from 'vitest';
import { createRng, hashSeed, pickN, randInt, shuffle } from '../../src/game';

describe('rng', () => {
  it('is deterministic for a seed (snapshot)', () => {
    const rng = createRng('demo');
    const values = Array.from({ length: 5 }, () => rng());
    const again = createRng('demo');
    expect(Array.from({ length: 5 }, () => again())).toEqual(values);
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(hashSeed('')).toBe(0x811c9dc5);
    expect(hashSeed('a')).toBe(0xe40c292c);
    expect(values).toMatchInlineSnapshot(`
      [
        0.8388890530914068,
        0.13535357755608857,
        0.055482710245996714,
        0.4299785553012043,
        0.2173385713249445,
      ]
    `);
  });

  it('shuffle is a permutation and does not mutate its input', () => {
    const input = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const out = shuffle(createRng('s'), input);
    expect([...out].sort((a, b) => a - b)).toEqual([...input]);
    expect(out).not.toBe(input);
  });

  it('different seeds differ', () => {
    const a = Array.from({ length: 5 }, createRng('one'));
    const b = Array.from({ length: 5 }, createRng('two'));
    expect(a).not.toEqual(b);
  });

  it('randInt is inclusive and pickN picks n distinct items', () => {
    const rng = createRng('ints');
    const seen = new Set<number>();
    for (let i = 0; i < 200; i++) seen.add(randInt(rng, 3, 5));
    expect([...seen].sort()).toEqual([3, 4, 5]);
    const picked = pickN(rng, [1, 2, 3, 4, 5], 3);
    expect(new Set(picked).size).toBe(3);
  });
});
