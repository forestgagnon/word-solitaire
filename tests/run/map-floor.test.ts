import { describe, expect, it } from 'vitest';
import { applyUpgrades, floorGrant, floorSpec, STEPS, makeDoors, newRun, TIERS } from '../../src/run';
import { dealGame } from '../../src/game';
import { loadCorePack } from '../game/helpers';
import type { RunState } from '../../src/run';

describe('map', () => {
  it('step 0 is one battle, step 6 one boss with 2 traits', () => {
    const first = makeDoors('s', 0);
    expect(first).toEqual([{ kind: 'battle', traits: [] }]);
    const boss = makeDoors('s', 6);
    expect(boss).toHaveLength(1);
    expect(boss[0]?.kind).toBe('boss');
    expect(new Set(boss[0]?.traits).size).toBe(2);
  });

  it('keeps the guarantees over many seeds', () => {
    for (let n = 0; n < 300; n++) {
      for (let step = 1; step <= 5; step++) {
        const doors = makeDoors(`seed${n}`, step);
        const kinds = doors.map((d) => d.kind);
        expect(doors).toHaveLength(3);
        expect(kinds).toContain('battle');
        if (step === 3 || step === 5) expect(kinds).toContain('shop');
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
  it('has a 7 step path', () => {
    expect(STEPS).toBe(7);
  });

  it('matches the tier table', () => {
    const t1 = floorSpec(base(), 0, 'battle');
    expect(t1.tier).toBe('T1');
    expect(t1.config).toMatchObject({ categories: 6, wordsPerCategory: [4, 5], slots: 3, columns: 5, faceDown: [0, 1, 2, 2, 3], drawCount: 3 });
    expect(t1.grantMult).toBe(1.3);
    expect(t1.candidates).toBe(2);
    expect(floorSpec(base(), 1, 'battle').tier).toBe('T1');
    const t2 = floorSpec(base(), 2, 'battle');
    expect(t2.tier).toBe('T2');
    expect(t2.config).toMatchObject({ categories: 7, wordsPerCategory: [4, 6], slots: 3, columns: 6, faceDown: [1, 1, 2, 2, 3, 3] });
    expect([t2.grantMult, t2.candidates]).toEqual([1.25, 3]);
    expect(floorSpec(base(), 3, 'elite').tier).toBe('T2');
    const t3 = floorSpec(base(), 4, 'battle');
    expect(t3.tier).toBe('T3');
    expect(t3.config).toMatchObject({ categories: 8, wordsPerCategory: [5, 6], slots: 4, columns: 6, faceDown: [1, 2, 2, 3, 3, 4] });
    expect([t3.grantMult, t3.candidates]).toEqual([1.2, 4]);
    expect(floorSpec(base(), 5, 'battle').tier).toBe('T3');
    const boss = floorSpec(base(), 6, 'boss');
    expect(boss.config).toMatchObject({ categories: 8, wordsPerCategory: [5, 7], slots: 3, columns: 7, faceDown: [1, 2, 2, 3, 3, 4, 4] });
    expect([boss.grantMult, boss.candidates]).toEqual([1.15, 5]);
    expect(t1.mods).toEqual({});
  });

  it('upgrades never reshape the deal; they transform the dealt state', () => {
    const run = base({ upgrades: { extraSlot: 1, spareColumn: 1, lightTouch: 2, pocket: 2 } });
    expect(floorSpec(run, 3, 'battle').config).toEqual(floorSpec(base(), 3, 'battle').config);
    const state = dealGame(loadCorePack(), floorSpec(base(), 0, 'battle').config, 'x');
    const t = applyUpgrades(state, { upgrades: run.upgrades, evolutions: [] });
    expect(t.slots).toHaveLength(state.slots.length + 1);
    expect(t.columns).toHaveLength(state.columns.length + 1);
    expect(t.pockets).toHaveLength(2);
    expect(t.config.drawCount).toBe(1);
    expect(t.cards).toBe(state.cards);
    expect(t.stock).toBe(state.stock);
  });

  it('hoarder takes a slot, crowded adds a category', () => {
    expect(floorSpec(base(), 0, 'elite', ['hoarder']).config.slots).toBe(2);
    expect(floorSpec(base({ curses: ['crowded'] }), 0, 'battle').config.categories).toBe(7);
  });

  it('adds curse and trait modifiers', () => {
    const cursed = floorSpec(base({ curses: ['crowded', 'decoys', 'chains', 'stingy', 'fog'] }), 0, 'battle');
    expect(cursed.config.categories).toBe(7);
    expect(cursed.mods).toEqual({ decoys: 2, locks: [1], maxRecycles: 2 });
    const elite = floorSpec(base(), 2, 'elite', ['warden', 'hoarder']);
    expect(elite.mods).toEqual({ decoys: 3, locks: [1, 2] });
    expect(elite.traits).toEqual(['warden', 'hoarder']);
    const both = floorSpec(base({ curses: ['decoys'] }), 2, 'elite', ['hoarder']);
    expect(both.mods.decoys).toBe(5);
  });

  it('computes the grant from par', () => {
    expect(floorGrant(40, TIERS.T1.mult, base())).toBe(52);
    expect(floorGrant(40, 1.25, base({ upgrades: { reserve: 2 } }))).toBe(50 + 6);
    expect(floorGrant(40, 1.3, base({ curses: ['shortFuse'] }))).toBe(Math.ceil(52 * 0.85));
    expect(floorGrant(500, 1.3, base(), 100)).toBe(130);
  });
});
