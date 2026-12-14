import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flipDelta } from '../../src/ui/flip';
import { PRESETS } from '../../src/game';
import {
  catNameFontSize,
  columnSpan,
  columnSteps,
  computeLayout,
  growFor,
  longestToken,
  textEm,
  wordFontSize,
  CAT_MIN_FONT,
} from '../../src/ui/layout';

describe('computeLayout', () => {
  it('portrait: width limits the card on a narrow phone', () => {
    const l = computeLayout({ width: 304, height: 560, cols: 5, slots: 3, landscape: false });
    expect(l.cardW).toBeCloseTo((304 - 4 * 6) / 5, 1);
    // 4 slots plus stock and waste need six card widths
    const wide = computeLayout({ width: 304, height: 560, cols: 5, slots: 4, landscape: false });
    expect(wide.cardW).toBeCloseTo((304 - 5 * 6) / 6, 1);
  });

  it('landscape: height limits the card so the left rail fits without scrolling', () => {
    const l = computeLayout({ width: 740, height: 300, cols: 5, slots: 4, landscape: true });
    const railRows = 3; // two rows of slots plus the stock row
    expect(l.cardH * railRows + 2 * 6).toBeLessThanOrEqual(300 + 0.5);
    expect(l.cardW).toBeGreaterThan(24);
  });
});

describe('top row', () => {
  for (const [name, p] of Object.entries(PRESETS)) {
    for (const w of [320, 360, 390]) {
      it(`${name} at ${w}px: stock, waste and every slot fit in one row`, () => {
        const width = w - 16;
        const l = computeLayout({ width, height: 640, cols: p.columns, slots: p.slots, landscape: false });
        const topRow = (p.slots + 2) * l.cardW + (p.slots + 1) * 6;
        const tableau = p.columns * l.cardW + (p.columns - 1) * 6;
        expect(topRow).toBeLessThanOrEqual(width + 0.5);
        expect(tableau).toBeLessThanOrEqual(width + 0.5);
      });
    }
  }
});

describe('top row with the pit', () => {
  it('slots, stock, waste and pit fit on a phone at the boss tier and with Extra Slot', () => {
    for (const [cols, slots] of [[6, 3], [7, 4], [5, 3]] as const) {
      const width = 390 - 16;
      const l = computeLayout({ width, height: 700, cols, slots, landscape: false, pit: true });
      const topRow = (slots + 3) * l.cardW + (slots + 2) * 6;
      const tableau = cols * l.cardW + (cols - 1) * 6;
      expect(topRow).toBeLessThanOrEqual(width + 0.5);
      expect(tableau).toBeLessThanOrEqual(width + 0.5);
    }
  });

  it('is never wider than the layout without a pit', () => {
    const a = computeLayout({ width: 374, height: 700, cols: 5, slots: 3, landscape: false });
    const b = computeLayout({ width: 374, height: 700, cols: 5, slots: 3, landscape: false, pit: true });
    expect(b.cardW).toBeLessThanOrEqual(a.cardW);
  });
});

describe('column growth', () => {
  it('stays at 1 when the tallest column fills the room', () => {
    expect(growFor(columnSpan(4, 6), 3)).toBe(1);
  });
  it('stretches up to a cap when there is room to spare', () => {
    expect(growFor(columnSpan(1, 1), 50)).toBe(2);
    const g = growFor(columnSpan(2, 3), 5);
    expect(g).toBeGreaterThan(1);
    expect(columnSpan(2, 3) * g + 1).toBeLessThanOrEqual(5 + 1e-9);
  });
  it('columnSteps applies the stretch and still compresses on overflow', () => {
    expect(columnSteps(0, 3, 20, 2).upStep).toBeCloseTo(0.56);
    expect(columnSteps(5, 8, 3, 1).total).toBeCloseTo(3, 5);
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
    for (const w of words) if (textEm(w) > textEm(longest)) longest = w;
    expect(longestToken(longest)).toBeLessThanOrEqual(12);
    const font = wordFontSize(cardW, textEm(longest));
    // the widest piece must fit inside the card
    expect(textEm(longest) * font).toBeLessThanOrEqual(cardW - 8 + 0.01);
    expect(font).toBeGreaterThanOrEqual(6);
  });

  it('every category name fits at 320px, wrapping only at spaces', () => {
    const cardW = (320 - 16 - 4 * 6) / 5;
    const names: string[] = [];
    for (const f of readdirSync(dir)) {
      const pack = JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as { categories: { name: string }[] };
      for (const c of pack.categories) names.push(c.name);
    }
    for (const name of names) {
      const em = textEm(name);
      const font = catNameFontSize(cardW, em);
      expect(font).toBeGreaterThanOrEqual(CAT_MIN_FONT);
      expect(em * 1.08 * font, name).toBeLessThanOrEqual(cardW - 9 + 0.01);
    }
  });

  it('splits two-word entries for wrapping', () => {
    expect(longestToken('Sargasso Sea')).toBe(8);
  });
});

describe('tall viewports', () => {
  it('cards grow taller but not wider, and the tableau keeps its room', () => {
    const short = computeLayout({ width: 374, height: 460, cols: 5, slots: 4, landscape: false });
    const tall = computeLayout({ width: 374, height: 700, cols: 5, slots: 4, landscape: false });
    expect(tall.cardW).toBe(short.cardW);
    expect(tall.cardH).toBeGreaterThan(short.cardH);
    expect(tall.cardH / tall.cardW).toBeLessThanOrEqual(1.8 + 1e-9);
    expect(tall.tableauH / tall.cardH).toBeGreaterThan(3.5);
  });
});

describe('pockets', () => {
  it('Boss tier (7 columns, 3 slots, stock, waste, pit) plus Spare Column plus 2 pockets fits 390x844', () => {
    const width = 390 - 16;
    const height = 844 - 330; // HUD and action bar
    const l = computeLayout({ width, height, cols: 8, slots: 3, landscape: false, pit: true, pockets: 2 });
    const tableau = 8 * l.cardW + 7 * 6;
    const pocketRow = 2 * l.cardW + 6;
    expect(tableau).toBeLessThanOrEqual(width + 0.5);
    expect(pocketRow).toBeLessThanOrEqual(width + 0.5);
    // top row, pocket row and tableau share the height
    const used = l.cardH + 0.62 * l.cardH + l.tableauH + 3 * 6;
    expect(used).toBeLessThanOrEqual(height + 0.5);
    expect(l.tableauH).toBeGreaterThan(l.cardH * 3.5 - 1);
  });

  it('pockets take height from the tableau and never widen the card', () => {
    const a = computeLayout({ width: 374, height: 520, cols: 7, slots: 3, landscape: false, pit: true });
    const b = computeLayout({ width: 374, height: 520, cols: 7, slots: 3, landscape: false, pit: true, pockets: 2 });
    expect(b.cardW).toBeLessThanOrEqual(a.cardW);
    expect(b.tableauH).toBeLessThan(a.tableauH);
  });

  it('landscape rail reserves the pocket row', () => {
    const l = computeLayout({ width: 740, height: 300, cols: 7, slots: 4, landscape: true, pockets: 2 });
    expect(l.cardH * (3 + 0.62) + 3 * 6).toBeLessThanOrEqual(300 + 0.5);
  });
});
