import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flipDelta } from '../../src/ui/flip';
import { columnSteps, computeLayout, longestToken, wordFontSize } from '../../src/ui/layout';

describe('computeLayout', () => {
  it('portrait: width limits the card on a narrow phone', () => {
    const l = computeLayout({ width: 304, height: 560, cols: 5, slots: 4, landscape: false });
    expect(l.cardW).toBeCloseTo((304 - 4 * 6) / 5, 1);
  });

  it('landscape: height limits the card so the left rail fits without scrolling', () => {
    const l = computeLayout({ width: 740, height: 300, cols: 5, slots: 4, landscape: true });
    const railRows = 3; // two rows of slots plus the stock row
    expect(l.cardH * railRows + 2 * 6).toBeLessThanOrEqual(300 + 0.5);
    expect(l.cardW).toBeGreaterThan(24);
  });
});

describe('columnSteps', () => {
  it('keeps normal overlap when the column fits', () => {
    const s = columnSteps(2, 3, 20);
    expect(s.upStep).toBeCloseTo(0.28);
    expect(s.total).toBeCloseTo(2 * 0.18 + 2 * 0.28 + 1);
  });

  it('compresses a long column to the available height', () => {
    const s = columnSteps(5, 8, 3);
    expect(s.total).toBeCloseTo(3, 5);
    expect(s.upStep).toBeLessThan(0.28);
  });

  it('never squeezes below a readable minimum', () => {
    const s = columnSteps(10, 15, 2);
    expect(s.upStep).toBeCloseTo(0.28 * 0.3);
  });
});

describe('flipDelta', () => {
  it('inverts the move and ignores tiny shifts', () => {
    expect(flipDelta({ x: 100, y: 50 }, { x: 10, y: 20 })).toEqual({ x: 90, y: 30 });
    expect(flipDelta({ x: 10, y: 10 }, { x: 12, y: 11 })).toBeNull();
  });
});

describe('text fitting', () => {
  const dir = new URL('../../content/packs/', import.meta.url);
  const words: string[] = [];
  for (const f of readdirSync(dir)) {
    const pack = JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as { categories: { words: string[] }[] };
    for (const c of pack.categories) words.push(...c.words);
  }

  it('word cards stay short enough to fit a 320px viewport', () => {
    const cardW = (320 - 16 - 4 * 6) / 5; // five columns
    let longest = '';
    for (const w of words) if (longestToken(w) > longestToken(longest)) longest = w;
    expect(longestToken(longest)).toBeLessThanOrEqual(12);
    const font = wordFontSize(cardW, longestToken(longest));
    // an average glyph is about 0.58em wide: the widest token must fit inside the card
    expect(longestToken(longest) * 0.58 * font).toBeLessThanOrEqual(cardW - 8 + 0.01);
    expect(font).toBeGreaterThanOrEqual(6.5);
  });

  it('splits two-word entries for wrapping', () => {
    expect(longestToken('Sargasso Sea')).toBe(8);
  });
});
