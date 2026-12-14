import { describe, expect, it } from 'vitest';
import { floorBudget, floorSpec, makeDoors, newRun, TIERS } from '../../src/run';
import type { RunState } from '../../src/run';

describe('map', () => {
  it('step 0 is one battle, step 8 one boss with 2 traits', () => {
    const first = makeDoors('s', 0);
    expect(first).toEqual([{ kind: 'battle', traits: [] }]);
    const boss = makeDoors('s', 8);
    expect(boss).toHaveLength(1);
    expect(boss[0]?.kind).toBe('boss');
    expect(new Set(boss[0]?.traits).size).toBe(2);
  });

  it('keeps the guarantees over many seeds', () => {
    for (let n = 0; n < 300; n++) {
      for (let step = 1; step <= 7; step++) {
        const doors = makeDoors(`seed${n}`, step);
        const kinds = doors.map((d) => d.kind);
        expect(doors).toHaveLength(3);
        expect(kinds).toContain('battle');
        if (step === 4 || step === 7) expect(kinds).toContain('shop');
        const others = kinds.filter((k) => k !== 'battle');
        expect(new Set(others).size).toBe(others.length);
        for (const d of doors) expect(d.traits).toHaveLength(d.kind === 'elite' ? 1 : 0);
      }
    }
  });

  it('is deterministic and varies with the seed', () => {
    expect(makeDoors('a', 3)).toEqual(makeDoors('a', 3));
    const all = new Set(Array.from({ length: 40 }, (_, i) => makeDoors(`x${i}`, 2).map((d) => d.kind).join()));
    expect(all.size).toBeGreaterThan(3);
  });
});

const base = (patch: Partial<RunState> = {}) => ({ ...newRun('r'), ...patch });

describe('floorSpec', () => {
  it('matches the tier table', () => {
    const t1 = floorSpec(base(), 0, 'battle');
    expect(t1.tier).toBe('T1');
    expect(t1.config).toMatchObject({ categories: 4, wordsPerCategory: [3, 4], slots: 2, columns: 4, faceDown: [0, 1, 1, 2], drawCount: 3 });
    expect(t1.budgetMult).toBe(2.4);
    expect(floorSpec(base(), 3, 'battle').tier).toBe('T2');
    expect(floorSpec(base(), 5, 'elite').config.categories).toBe(5);
    expect(floorSpec(base(), 6, 'battle').tier).toBe('T3');
    const boss = floorSpec(base(), 8, 'boss');
    expect(boss.config).toMatchObject({ categories: 7, wordsPerCategory: [4, 6], slots: 3, columns: 6 });
    expect(boss.budgetMult).toBe(1.8);
    expect(t1.mods).toEqual({});
  });

  it('applies next-floor upgrades', () => {
    const run = base({ upgrades: { extraSlot: 2, spareColumn: 1, lightTouch: 2, thinDeck: 1, shallow: 1 } });
    const s = floorSpec(run, 3, 'battle');
    expect(s.config.slots).toBe(5);
    expect(s.config.columns).toBe(6);
    expect(s.config.faceDown).toEqual([0, 1, 1, 1, 1, 0]);
    expect(s.config.drawCount).toBe(1);
    expect(s.config.wordsPerCategory).toEqual([3, 4]);
  });

  it('clamps slots, words, drawCount and faceDown', () => {
    const lots = floorSpec(base({ upgrades: { extraSlot: 2 } }), 0, 'battle');
    expect(lots.config.slots).toBe(4); // T1 has 4 categories: 2 + 2
    const more = floorSpec(base({ upgrades: { extraSlot: 2 }, curses: [] }), 0, 'battle');
    expect(more.config.slots).toBeLessThanOrEqual(more.config.categories);
    const thin = floorSpec(base({ upgrades: { thinDeck: 1 } }), 0, 'battle');
    expect(thin.config.wordsPerCategory).toEqual([3, 3]);
    const hoard = floorSpec(base(), 0, 'elite', ['hoarder']);
    expect(hoard.config.slots).toBe(1);
    const light = floorSpec(base({ upgrades: { lightTouch: 2 } }), 0, 'battle');
    expect(light.config.drawCount).toBe(1);
    const spec = floorSpec(base({ upgrades: { shallow: 1 } }), 0, 'battle');
    expect(spec.config.faceDown.every((n) => n >= 0)).toBe(true);
  });

  it('adds curse and trait modifiers', () => {
    const cursed = floorSpec(base({ curses: ['crowded', 'decoys', 'chains', 'stingy', 'fog'] }), 0, 'battle');
    expect(cursed.config.categories).toBe(5);
    expect(cursed.mods).toEqual({ decoys: 2, locks: [1], maxRecycles: 2 });
    const elite = floorSpec(base(), 2, 'elite', ['warden', 'hoarder']);
    expect(elite.mods).toEqual({ decoys: 3, locks: [1, 2] });
    expect(elite.traits).toEqual(['warden', 'hoarder']);
    const both = floorSpec(base({ curses: ['decoys'] }), 2, 'elite', ['hoarder']);
    expect(both.mods.decoys).toBe(5);
  });

  it('computes the budget', () => {
    expect(floorBudget(10, TIERS.T1.mult, base())).toBe(24);
    expect(floorBudget(10, 2.1, base({ upgrades: { stamina: 2 } }))).toBe(21 + 12);
    expect(floorBudget(10, 2.4, base({ curses: ['shortFuse'] }))).toBe(Math.ceil(24 * 0.85));
  });
});
