import { describe, expect, it } from 'vitest';
import { PRESETS, dealGame, validateConfig, type DealConfig, type Pack } from '../../src/game';
import { loadCorePack } from './helpers';

const pack = loadCorePack();

describe('dealGame', () => {
  it('is deterministic', () => {
    expect(dealGame(pack, PRESETS.medium, 'abc')).toEqual(dealGame(pack, PRESETS.medium, 'abc'));
  });

  it('differs between seeds', () => {
    expect(dealGame(pack, PRESETS.medium, 'abc')).not.toEqual(dealGame(pack, PRESETS.medium, 'abd'));
  });

  it('card counts match the config', () => {
    for (const cfg of Object.values(PRESETS)) {
      const s = dealGame(pack, cfg, 'counts');
      const cats = Object.values(s.categories);
      expect(cats).toHaveLength(cfg.categories);
      const total = cats.reduce((n, c) => n + 1 + c.wordCount, 0);
      expect(Object.keys(s.cards)).toHaveLength(total);
      const tableau = s.columns.reduce((n, c) => n + c.down.length + c.up.length, 0);
      expect(s.stock.length + tableau).toBe(total);
      for (const c of cats) {
        expect(c.wordCount).toBeGreaterThanOrEqual(cfg.wordsPerCategory[0]);
        expect(c.wordCount).toBeLessThanOrEqual(cfg.wordsPerCategory[1]);
      }
      expect(s.slots).toHaveLength(cfg.slots);
      expect(s.waste).toEqual([]);
      expect(s.moves).toBe(0);
    }
  });

  it('each column has faceDown[i] down cards and one up card', () => {
    const s = dealGame(pack, PRESETS.hard, 'cols');
    s.columns.forEach((c, i) => {
      expect(c.down).toHaveLength(PRESETS.hard.faceDown[i]!);
      expect(c.up).toHaveLength(1);
    });
  });

  it('never puts one word in two categories', () => {
    for (let i = 0; i < 20; i++) {
      const s = dealGame(pack, PRESETS.hard, `words-${i}`);
      const seen = new Set<string>();
      for (const c of Object.values(s.cards)) {
        if (c.kind !== 'word') continue;
        expect(seen.has(c.text)).toBe(false);
        seen.add(c.text);
      }
    }
  });

  it('respects excludeWith', () => {
    for (let i = 0; i < 50; i++) {
      const s = dealGame(pack, PRESETS.hard, `ex-${i}`);
      expect(s.categoryOrder.includes('fruits') && s.categoryOrder.includes('vegetables')).toBe(false);
    }
  });

  it('throws when the pack cannot satisfy the config', () => {
    const tiny: Pack = { ...pack, categories: pack.categories.slice(0, 3) };
    expect(() => dealGame(tiny, PRESETS.medium, 'x')).toThrow(/cannot supply/);
  });

  it('throws on invalid configs', () => {
    const base: DealConfig = PRESETS.medium;
    const bad: DealConfig[] = [
      { ...base, drawCount: 4 as 1 },
      { ...base, categories: 1 },
      { ...base, slots: 0 },
      { ...base, slots: 7 },
      { ...base, columns: 0, faceDown: [] },
      { ...base, faceDown: [0, 1] },
      { ...base, faceDown: [0, 1, 2, 2, -1] },
      { ...base, wordsPerCategory: [0, 3] },
      { ...base, wordsPerCategory: [5, 4] },
    ];
    for (const cfg of bad) {
      expect(validateConfig(cfg).length).toBeGreaterThan(0);
      expect(() => dealGame(pack, cfg, 'x')).toThrow(/Invalid deal config/);
    }
    expect(validateConfig(base)).toEqual([]);
  });

  it('throws when the deck cannot fill the tableau', () => {
    const cfg: DealConfig = { ...PRESETS.easy, faceDown: [20, 20, 20, 20] };
    expect(() => dealGame(pack, cfg, 'x')).toThrow(/Not enough cards/);
  });

  it('deals all presets for 50 seeds', () => {
    for (const cfg of Object.values(PRESETS)) {
      for (let i = 0; i < 50; i++) {
        expect(() => dealGame(pack, cfg, `seed-${i}`)).not.toThrow();
      }
    }
  });
});

describe('word casing', () => {
  it('keeps the capitalisation from the pack on word cards', async () => {
    const { dealGame } = await import('../../src/game/deal');
    const pack = {
      id: 't', name: 't', version: 1,
      categories: [
        { id: 'gods', name: 'Gods', words: ['Zeus', 'Hera', 'Apollo', 'Athena', 'Ares', 'Hermes', 'Artemis', 'Hades'] },
        { id: 'fruit', name: 'Fruit', words: ['apple', 'pear', 'plum', 'peach', 'lime', 'lemon', 'grape', 'melon'] },
      ],
    };
    const s = dealGame(pack, { categories: 2, wordsPerCategory: [8, 8], slots: 2, columns: 2, faceDown: [0, 0], drawCount: 1 }, 'x');
    const texts = Object.values(s.cards).filter((c) => c.kind === 'word').map((c) => c.text);
    expect(texts).toContain('Zeus');
    expect(texts).toContain('apple');
    expect(Object.keys(s.cards)).toContain('w:gods:zeus');
  });
});
