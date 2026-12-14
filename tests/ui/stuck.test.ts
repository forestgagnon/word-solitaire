import { describe, expect, it } from 'vitest';
import { announceMove } from '../../src/ui/announce';
import { isStockStuck } from '../../src/ui/stuck';
import { applyMove } from '../../src/game';
import { makeState } from '../game/helpers';

describe('isStockStuck', () => {
  const base = { categories: { a: 2, b: 2, c: 2 } };

  it('is true when nothing but the stock can move and no drawn card helps', () => {
    const s = makeState({
      ...base,
      stock: ['C:a'],
      columns: [{ up: ['b:b1'] }, { up: ['a:a2'] }],
      slots: [{ categoryId: 'c', words: [] }],
    });
    expect(isStockStuck(s)).toBe(true);
  });

  it('is false when a column card can already move', () => {
    const s = makeState({
      ...base,
      stock: ['C:a'],
      columns: [{ up: ['c:c1'] }, { up: ['a:a2'] }],
      slots: [{ categoryId: 'c', words: [] }],
    });
    expect(isStockStuck(s)).toBe(false);
  });

  it('is false when a card further down the stock would help', () => {
    const s = makeState({
      ...base,
      stock: ['c:c1', 'C:a'], // the last entry is drawn first
      columns: [{ up: ['b:b1'] }],
      slots: [{ categoryId: 'c', words: [] }],
    });
    expect(isStockStuck(s)).toBe(false);
  });
});

describe('announceMove', () => {
  it('reports a word reaching a slot, then completion', () => {
    const s = makeState({
      categories: { a: 2 },
      columns: [{ up: ['a:a1'] }, { up: ['a:a2'] }],
      slots: [{ categoryId: 'a', words: [] }],
    });
    const one = applyMove(s, { type: 'move', from: { pile: 'column', index: 0 }, to: { pile: 'slot', index: 0 }, count: 1 });
    expect(announceMove(s, one)).toMatch(/to A, 1 of 2$/);
    const two = applyMove(one, { type: 'move', from: { pile: 'column', index: 1 }, to: { pile: 'slot', index: 0 }, count: 1 });
    expect(announceMove(one, two)).toMatch(/A complete$/);
  });

  it('says nothing for undo or column moves', () => {
    const s = makeState({ categories: { a: 2 }, stock: ['a:a1'], slots: [{ categoryId: null }] });
    const d = applyMove(s, { type: 'draw' });
    expect(announceMove(s, d)).toBeNull();
    expect(announceMove(d, s)).toBeNull();
  });
});
