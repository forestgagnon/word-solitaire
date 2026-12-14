import { describe, expect, it } from 'vitest';
import { applyMove, canMove, isWon, type Move, type PileRef } from '../../src/game';
import { cardId, deepFreeze, makeState } from './helpers';

const col = (index: number): PileRef => ({ pile: 'column', index });
const slot = (index: number): PileRef => ({ pile: 'slot', index });
const waste: PileRef = { pile: 'waste' };
const mv = (from: PileRef, to: PileRef, count = 1): Move => ({ type: 'move', from, to, count });
const ids = (...specs: string[]) => specs.map(cardId);

describe('draw', () => {
  it('moves one card with drawCount 1', () => {
    const s = makeState({ stock: ['a:a1', 'a:a2'] });
    const n = applyMove(s, { type: 'draw' });
    expect(n.stock).toEqual(ids('a:a1'));
    expect(n.waste).toEqual(ids('a:a2'));
  });

  it('moves three cards one at a time with drawCount 3 (last moved is on top)', () => {
    const s = makeState({ drawCount: 3, stock: ['a:a1', 'a:a2', 'a:a3', 'b:b1'] });
    const n = applyMove(s, { type: 'draw' });
    expect(n.stock).toEqual(ids('a:a1'));
    expect(n.waste).toEqual(ids('b:b1', 'a:a3', 'a:a2'));
    expect(n.moves).toBe(1);
  });

  it('draws fewer than three when fewer remain', () => {
    const s = makeState({ drawCount: 3, stock: ['a:a1', 'a:a2'] });
    const n = applyMove(s, { type: 'draw' });
    expect(n.stock).toEqual([]);
    expect(n.waste).toEqual(ids('a:a2', 'a:a1'));
  });

  it('is illegal with an empty stock', () => {
    expect(canMove(makeState(), { type: 'draw' })).toBe(false);
  });
});

describe('recycle', () => {
  it('is legal only with empty stock and non-empty waste', () => {
    expect(canMove(makeState({ waste: ['a:a1'] }), { type: 'recycle' })).toBe(true);
    expect(canMove(makeState({ stock: ['a:a1'], waste: ['a:a2'] }), { type: 'recycle' })).toBe(false);
    expect(canMove(makeState(), { type: 'recycle' })).toBe(false);
  });

  it('reverses the waste so the first drawn card is drawn first again', () => {
    let s = makeState({ stock: ['a:a3', 'a:a2', 'a:a1'] });
    s = applyMove(s, { type: 'draw' });
    s = applyMove(s, { type: 'draw' });
    s = applyMove(s, { type: 'draw' });
    expect(s.waste).toEqual(ids('a:a1', 'a:a2', 'a:a3'));
    s = applyMove(s, { type: 'recycle' });
    expect(s.waste).toEqual([]);
    expect(s.stock).toEqual(ids('a:a3', 'a:a2', 'a:a1'));
    s = applyMove(s, { type: 'draw' });
    expect(s.waste).toEqual(ids('a:a1'));
  });

  it('works with drawCount 3', () => {
    let s = makeState({ drawCount: 3, stock: ['a:a1', 'a:a2', 'a:a3', 'b:b1'] });
    s = applyMove(s, { type: 'draw' });
    s = applyMove(s, { type: 'draw' });
    expect(s.stock).toEqual([]);
    s = applyMove(s, { type: 'recycle' });
    expect(s.stock).toHaveLength(4);
    expect(s.waste).toEqual([]);
    expect(s.moves).toBe(3);
  });
});

describe('sources', () => {
  it('waste: only the top card, count must be 1', () => {
    const s = makeState({ waste: ['a:a1', 'a:a2'], columns: [{ up: ['a:a3'] }] });
    expect(canMove(s, mv(waste, col(0)))).toBe(true);
    expect(canMove(s, mv(waste, col(0), 2))).toBe(false);
    const n = applyMove(s, mv(waste, col(0)));
    expect(n.waste).toEqual(ids('a:a1'));
    expect(n.columns[0]!.up).toEqual(ids('a:a3', 'a:a2'));
  });

  it('waste: empty waste is not a source', () => {
    expect(canMove(makeState({ columns: [{}] }), mv(waste, col(0)))).toBe(false);
  });

  it('slots are never a source', () => {
    const s = makeState({ slots: [{ categoryId: 'a', words: ['a:a1'] }, { categoryId: null }], columns: [{}] });
    expect(canMove(s, mv(slot(0), col(0)))).toBe(false);
  });

  it('column: runs must be one category and count within face-up cards', () => {
    const s = makeState({
      columns: [{ down: ['b:b1'], up: ['C:a', 'a:a1', 'a:a2'] }, {}, { up: ['b:b2', 'a:a3'] }],
    });
    expect(canMove(s, mv(col(0), col(1), 3))).toBe(true);
    expect(canMove(s, mv(col(0), col(1), 4))).toBe(false); // would take a face-down card
    expect(canMove(s, mv(col(0), col(1), 0))).toBe(false);
    expect(canMove(s, mv(col(2), col(1), 2))).toBe(false); // mixed categories
    expect(canMove(s, mv(col(2), col(1), 1))).toBe(true);
  });

  it('column: a category card may only be at the base of a run', () => {
    const s = makeState({ columns: [{ up: ['a:a1', 'C:a', 'a:a2'] }, {}] });
    expect(canMove(s, mv(col(0), col(1), 2))).toBe(true); // [C:a, a2]
    expect(canMove(s, mv(col(0), col(1), 3))).toBe(false); // category card in the middle
  });

  it('unknown pile indexes are illegal', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }] });
    expect(canMove(s, mv(col(5), col(0)))).toBe(false);
    expect(canMove(s, mv(col(0), col(5)))).toBe(false);
    expect(canMove(s, mv(col(0), slot(9)))).toBe(false);
    expect(canMove(s, mv(col(0), waste))).toBe(false);
  });
});

describe('column destinations', () => {
  it('a word may sit on its category card or on a word of the same category', () => {
    const s = makeState({ columns: [{ up: ['C:a'] }, { up: ['a:a1'] }, { up: ['a:a2'] }] });
    expect(canMove(s, mv(col(1), col(0)))).toBe(true);
    expect(canMove(s, mv(col(1), col(2)))).toBe(true);
  });

  it('a word cannot sit on a different category', () => {
    const s = makeState({ columns: [{ up: ['b:b1'] }, { up: ['a:a1'] }] });
    expect(canMove(s, mv(col(1), col(0)))).toBe(false);
  });

  it('a category card never goes onto a word, nor onto a category card', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }, { up: ['C:a'] }, { up: ['C:b'] }] });
    expect(canMove(s, mv(col(1), col(0)))).toBe(false);
    expect(canMove(s, mv(col(1), col(2)))).toBe(false);
  });

  it('an empty column accepts any valid run, including category cards', () => {
    const s = makeState({ columns: [{ up: ['C:a', 'a:a1'] }, { up: ['b:b1'] }, {}] });
    expect(canMove(s, mv(col(0), col(2), 2))).toBe(true);
    expect(canMove(s, mv(col(1), col(2)))).toBe(true);
  });

  it('cannot move onto the same column', () => {
    const s = makeState({ columns: [{ up: ['a:a1', 'a:a2'] }] });
    expect(canMove(s, mv(col(0), col(0)))).toBe(false);
  });

  it('moves a run together', () => {
    const s = makeState({ columns: [{ up: ['C:a', 'a:a1'] }, { up: ['b:b1'] }, {}] });
    const n = applyMove(s, mv(col(0), col(2), 2));
    expect(n.columns[2]!.up).toEqual(ids('C:a', 'a:a1'));
    expect(n.columns[0]!.up).toEqual([]);
  });
});

describe('slots', () => {
  it('opens only with a category card', () => {
    const s = makeState({ columns: [{ up: ['C:a'] }, { up: ['a:a1'] }] });
    expect(canMove(s, mv(col(1), slot(0)))).toBe(false);
    const n = applyMove(s, mv(col(0), slot(0)));
    expect(n.slots[0]).toEqual({ categoryId: 'a', words: [] });
  });

  it('opens with a category card plus words as one run', () => {
    const s = makeState({ columns: [{ up: ['C:a', 'a:a1', 'a:a2'] }] });
    const n = applyMove(s, mv(col(0), slot(1), 3));
    expect(n.slots[1]).toEqual({ categoryId: 'a', words: ids('a:a1', 'a:a2') });
  });

  it('rejects a duplicate category in another slot', () => {
    const s = makeState({
      columns: [{ up: ['C:a'] }],
      slots: [{ categoryId: 'a', words: [] }, { categoryId: null }],
    });
    expect(canMove(s, mv(col(0), slot(1)))).toBe(false);
  });

  it('rejects a category that is already completed', () => {
    const s = makeState({ columns: [{ up: ['C:a'] }], completed: ['a'] });
    expect(canMove(s, mv(col(0), slot(0)))).toBe(false);
  });

  it('accepts matching words and rejects others', () => {
    const s = makeState({
      columns: [{ up: ['a:a1'] }, { up: ['b:b1'] }, { up: ['C:b'] }],
      slots: [{ categoryId: 'a', words: [] }, { categoryId: null }],
    });
    expect(canMove(s, mv(col(0), slot(0)))).toBe(true);
    expect(canMove(s, mv(col(1), slot(0)))).toBe(false);
    expect(canMove(s, mv(col(2), slot(0)))).toBe(false);
    expect(canMove(s, mv(col(0), slot(1)))).toBe(false); // words cannot open a slot
  });

  it('accepts a run of words from the waste or a column', () => {
    const s = makeState({
      waste: ['a:a1'],
      columns: [{ up: ['a:a2', 'a:a3'] }],
      slots: [{ categoryId: 'a', words: [] }, { categoryId: null }],
    });
    expect(canMove(s, mv(waste, slot(0)))).toBe(true);
    expect(canMove(s, mv(col(0), slot(0), 2))).toBe(true);
  });

  it('clears when it holds every word, freeing the slot', () => {
    const s = makeState({
      categories: { a: 2, b: 2 },
      columns: [{ up: ['a:a2'] }],
      slots: [{ categoryId: 'a', words: ['a:a1'] }, { categoryId: null }],
    });
    const n = applyMove(s, mv(col(0), slot(0)));
    expect(n.completed).toEqual(['a']);
    expect(n.slots[0]).toEqual({ categoryId: null, words: [] });
  });

  it('clears on opening when the category card carries all its words', () => {
    const s = makeState({
      categories: { a: 2, b: 2 },
      columns: [{ up: ['C:a', 'a:a1', 'a:a2'] }],
    });
    const n = applyMove(s, mv(col(0), slot(0), 3));
    expect(n.completed).toEqual(['a']);
    expect(n.slots[0]!.categoryId).toBeNull();
  });
});

describe('flip and bookkeeping', () => {
  it('flips the top face-down card when the face-up cards are all moved', () => {
    const s = makeState({
      columns: [{ down: ['b:b1', 'b:b2'], up: ['a:a1'] }, { up: ['a:a2'] }, {}],
    });
    const n = applyMove(s, mv(col(0), col(1)));
    expect(n.columns[0]).toEqual({ down: ids('b:b1'), up: ids('b:b2') });
  });

  it('does not flip while face-up cards remain', () => {
    const s = makeState({
      columns: [{ down: ['b:b1'], up: ['a:a1', 'a:a2'] }, { up: ['a:a3'] }, {}],
    });
    const n = applyMove(s, mv(col(0), col(1)));
    expect(n.columns[0]).toEqual({ down: ids('b:b1'), up: ids('a:a1') });
  });

  it('increments moves for every kind of move', () => {
    let s = makeState({ stock: ['a:a1'], columns: [{ up: ['C:a'] }] });
    s = applyMove(s, { type: 'draw' });
    s = applyMove(s, mv(col(0), slot(0)));
    s = applyMove(s, { type: 'recycle' });
    expect(s.moves).toBe(3);
  });

  it('detects a win once every category is completed', () => {
    const s = makeState({
      categories: { a: 1, b: 1 },
      columns: [{ up: ['a:a1'] }],
      slots: [{ categoryId: 'a', words: [] }, { categoryId: null }],
      completed: ['b'],
    });
    expect(isWon(s)).toBe(false);
    expect(isWon(applyMove(s, mv(col(0), slot(0))))).toBe(true);
  });
});

describe('purity and errors', () => {
  it('does not mutate its input', () => {
    const s = deepFreeze(
      makeState({
        categories: { a: 2, b: 2 },
        stock: ['b:b1', 'b:b2'],
        waste: ['a:a1'],
        columns: [{ down: ['b:b1'], up: ['C:a', 'a:a2'] }, { up: ['b:b2'] }, {}],
      }),
    );
    const moves: Move[] = [
      { type: 'draw' },
      mv(waste, col(2)),
      mv(col(0), slot(0), 2),
      mv(col(0), col(2), 2),
    ];
    for (const m of moves) expect(() => applyMove(s, m)).not.toThrow();
    const drained = deepFreeze(makeState({ waste: ['a:a1', 'a:a2'] }));
    expect(() => applyMove(drained, { type: 'recycle' })).not.toThrow();
  });

  it('applyMove throws on an illegal move', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }, { up: ['b:b1'] }] });
    expect(() => applyMove(s, mv(col(0), col(1)))).toThrow(/Illegal move/);
    expect(() => applyMove(s, { type: 'draw' })).toThrow();
  });
});
