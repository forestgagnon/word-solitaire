import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../../src/game';
import { dailyConfig, dailyDeal, dailyKey, dailyLabel, dailyPack, dailySeed } from '../../src/ui/daily';
import { PACKS } from '../../src/content/packs';

describe('daily deal', () => {
  it('keys on the local date', () => {
    expect(dailyKey(new Date(2026, 11, 14, 23, 59))).toBe('2026-12-14');
    expect(dailyKey(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(dailySeed('2026-12-14')).toBe('daily-2026-12-14');
    expect(dailyLabel('2026-12-14')).toBe('Dec 14');
  });

  it('gives the same deal for the same key', () => {
    const a = dailyDeal('2026-12-14');
    const b = dailyDeal('2026-12-14');
    expect(a.state).toEqual(b.state);
    expect(a.par).toBe(b.par);
  });

  it('uses the everyday pack only', () => {
    const everyday = new Set(PACKS.find((p) => p.id === 'everyday')!.pack.categories.map((c) => c.id));
    expect(dailyPack().categories.every((c) => everyday.has(c.id))).toBe(true);
    const deal = dailyDeal('2026-12-15');
    expect(Object.keys(deal.state.categories).every((id) => everyday.has(id))).toBe(true);
  });

  it('uses GAME_CONFIG: hard layout, draw 3', () => {
    expect(dailyConfig()).toEqual(GAME_CONFIG);
    const deal = dailyDeal('2026-12-14');
    expect(deal.state.config).toEqual(GAME_CONFIG);
    expect(deal.state.config.drawCount).toBe(3);
    expect(deal.state.config.categories).toBe(8);
  });
});
