import { describe, expect, it } from 'vitest';
import {
  altar,
  campfire,
  chooseDoor,
  closeChest,
  eligibleEvolution,
  leaveShop,
  newRun,
  openChest,
  shopBuy,
  shopCleanse,
  shopHeal,
  shopReroll,
  UPGRADES,
  POWER_UPGRADES,
  PRICE,
} from '../../src/run';
import type { RunState, UpgradeId } from '../../src/run';

const chest = (patch: Partial<RunState> = {}, seed = 'c'): RunState => ({
  ...newRun(seed),
  step: 3,
  phase: 'chest',
  chest: { source: 'elite', results: null, curse: null },
  ...patch,
});
const door = (kind: 'shop' | 'campfire' | 'altar', patch: Partial<RunState> = {}): RunState =>
  chooseDoor({ ...newRun('d'), doors: [{ kind, traits: [] }], step: 4, ...patch }, 0);

describe('chests', () => {
  it('gives an evolution when the requirements are met', () => {
    const cases: [Partial<Record<UpgradeId, number>>, string][] = [
      [{ peek: 3, oracle: 1 }, 'thirdEye'],
      [{ rewind: 3, reserve: 2 }, 'chronomancer'],
      [{ greed: 3, magnet: 1 }, 'midas'],
      [{ runeLong: 2, runeShort: 2, runeDouble: 2 }, 'polyglot'],
      [{ pocket: 2, bury: 2 }, 'deepPockets'],
    ];
    for (const [upgrades, id] of cases) {
      const run = chest({ upgrades });
      expect(eligibleEvolution(run)).toBe(id);
      const { run: after, results } = openChest(run);
      expect(results).toEqual([{ kind: 'evolution', id }]);
      expect(after.evolutions).toEqual([id]);
      expect(eligibleEvolution(after)).toBeNull();
    }
  });

  it('does not give an evolution that is owned, and rolls levels instead', () => {
    const run = chest({ upgrades: { peek: 3, oracle: 1 }, evolutions: ['thirdEye'] });
    const { results } = openChest(run);
    expect(results.every((r) => r.kind === 'upgrade')).toBe(true);
    expect([1, 3, 5]).toContain(results.length);
  });

  it('rolls 1, 3 or 5 levels, applied to the run, deterministically', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 80; i++) {
      const run = chest({}, `seed${i}`);
      const { run: after, results } = openChest(run);
      seen.add(results.length);
      const total = Object.values(after.upgrades).reduce((n, v) => n + (v ?? 0), 0);
      expect(total).toBe(results.length);
      for (const [id, lv] of Object.entries(after.upgrades)) expect(lv).toBeLessThanOrEqual(UPGRADES[id as UpgradeId].maxLevel);
      expect(openChest(chest({}, `seed${i}`)).results).toEqual(results);
    }
    expect([...seen].sort()).toEqual([1, 3, 5]);
  });

  it('opening twice is harmless, and closing moves to the next step', () => {
    const { run: opened, results } = openChest(chest());
    expect(openChest(opened).results).toEqual(results);
    expect(closeChest(chest())).toEqual(chest()); // not opened yet
    const next = closeChest(opened);
    expect(next.phase).toBe('map');
    expect(next.step).toBe(4);
    expect(next.chest).toBeNull();
  });
});

describe('shop', () => {
  it('leans toward the rule-bending powers', () => {
    for (let i = 0; i < 40; i++) {
      const run = door('shop', { seed: `lean${i}` });
      const ids = run.shop!.stock.map((s) => s.id);
      expect(ids).toHaveLength(4);
      expect(ids.filter((id) => POWER_UPGRADES.includes(id)).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('stocks 4 distinct upgrades priced by rarity', () => {
    const run = door('shop');
    expect(run.phase).toBe('shop');
    const stock = run.shop!.stock;
    expect(stock).toHaveLength(4);
    expect(new Set(stock.map((s) => s.id)).size).toBe(4);
    for (const s of stock) expect(s.price).toBe(PRICE[UPGRADES[s.id].rarity]);
  });

  it('buys an item once, needs the gold', () => {
    const poor = door('shop');
    expect(shopBuy(poor, 0)).toBe(poor);
    const rich = door('shop', { gold: 500 });
    const item = rich.shop!.stock[0]!;
    const bought = shopBuy(rich, 0);
    expect(bought.gold).toBe(500 - item.price);
    expect(bought.upgrades[item.id]).toBe(1);
    expect(shopBuy(bought, 0)).toBe(bought);
  });

  it('heals for 15 only when hurt, cleanses for 30, rerolls for 5', () => {
    const full = door('shop', { gold: 100 });
    expect(shopHeal(full)).toBe(full);
    const hurt = door('shop', { gold: 100, hearts: 1 });
    const healed = shopHeal(hurt);
    expect(healed.hearts).toBe(2);
    expect(healed.gold).toBe(85);
    const cursed = door('shop', { gold: 100, curses: ['fog', 'chains'] });
    const clean = shopCleanse(cursed, 'fog');
    expect(clean.curses).toEqual(['chains']);
    expect(clean.gold).toBe(70);
    expect(shopCleanse(clean, 'fog')).toBe(clean);
    const rolled = shopReroll(door('shop', { gold: 100 }));
    expect(rolled.gold).toBe(95);
    expect(rolled.shop!.rerolls).toBe(1);
    expect(rolled.shop!.stock.map((s) => s.id)).not.toEqual(door('shop').shop!.stock.map((s) => s.id));
    expect(shopReroll(door('shop', { gold: 4 })).gold).toBe(4);
  });

  it('leaving goes to the next step', () => {
    const next = leaveShop(door('shop'));
    expect(next.phase).toBe('map');
    expect(next.step).toBe(5);
    expect(next.shop).toBeNull();
  });
});

describe('campfire', () => {
  it('heals 1 heart up to the max', () => {
    const hurt = campfire(door('campfire', { hearts: 1 }), { kind: 'heal' });
    expect(hurt.hearts).toBe(2);
    expect(hurt.phase).toBe('map');
    expect(campfire(door('campfire'), { kind: 'heal' }).hearts).toBe(3);
  });

  it('raises an owned, non-maxed upgrade', () => {
    const run = door('campfire', { upgrades: { greed: 1, wisdom: 3 } });
    expect(campfire(run, { kind: 'upgrade', id: 'greed' }).upgrades.greed).toBe(2);
    expect(campfire(run, { kind: 'upgrade', id: 'wisdom' })).toBe(run); // maxed
    expect(campfire(run, { kind: 'upgrade', id: 'peek' })).toBe(run); // not owned
  });
});

describe('altar', () => {
  it('declining moves on', () => {
    const next = altar(door('altar'), false);
    expect(next.phase).toBe('map');
    expect(next.curses).toEqual([]);
  });

  it('accepting adds a curse not owned and a chest', () => {
    const run = door('altar', { curses: ['fog', 'chains', 'decoys', 'shortFuse', 'crowded'] });
    const a = altar(run, true);
    expect(a.curses).toContain('stingy');
    expect(a.curses).toHaveLength(6);
    expect(a.phase).toBe('chest');
    expect(a.chest).toMatchObject({ source: 'altar', curse: 'stingy' });
    const b = altar(door('altar'), true);
    expect(b.curses).toHaveLength(1);
    expect(altar(door('altar'), true)).toEqual(b);
  });
});
