import { describe, expect, it } from 'vitest';
import {
  addEmptyColumn,
  addPockets,
  addSlot,
  applyBury,
  applyDig,
  applyMove,
  canMove,
  isColumnLocked,
  listLegalMoves,
  setDrawCount,
  setPocketRun,
  type Move,
  type PileRef,
} from '../../src/game';
import { stateKey } from '../../src/solver';
import { cardId, countCards, deepFreeze, makeState } from './helpers';

const col = (index: number): PileRef => ({ pile: 'column', index });
const slot = (index: number): PileRef => ({ pile: 'slot', index });
const pocket = (index: number): PileRef => ({ pile: 'pocket', index });
const waste: PileRef = { pile: 'waste' };
const pit: PileRef = { pile: 'pit' };
const mv = (from: PileRef, to: PileRef, count = 1): Move => ({ type: 'move', from, to, count });

describe('pockets', () => {
  const base = {
    columns: [{ up: ['a:a1'] }, { up: ['b:b1'] }, {}],
    waste: ['b:b2'],
    pockets: [[], []],
  };

  it('take one card from waste, a column top or a pocket into an empty pocket', () => {
    const s = makeState(base);
    expect(canMove(s, mv(waste, pocket(0)))).toBe(true);
    expect(canMove(s, mv(col(0), pocket(1)))).toBe(true);
    const p = applyMove(s, mv(col(0), pocket(1)));
    expect(p.pockets[1]).toEqual([cardId('a:a1')]);
    expect(p.moves).toBe(1);
    expect(canMove(p, mv(pocket(1), pocket(0)))).toBe(true);
    expect(canMove(p, mv(waste, pocket(1)))).toBe(false); // occupied
  });

  it('refuses runs unless pocketRun allows them', () => {
    const s = makeState({ ...base, columns: [{ up: ['a:a1', 'a:a2'] }, {}, {}] });
    expect(canMove(s, mv(col(0), pocket(0), 2))).toBe(false);
    expect(canMove(setPocketRun(s, 3), mv(col(0), pocket(0), 2))).toBe(true);
    const r = applyMove(setPocketRun(s, 3), mv(col(0), pocket(0), 2));
    expect(r.pockets[0]).toHaveLength(2);
    expect(r.columns[0]!.up).toEqual([]);
  });

  it('a pocket card goes to a slot, a matching column, an empty column or the pit', () => {
    const s = makeState({
      decoys: ['x'],
      columns: [{ up: ['b:b1'] }, { up: ['a:a1'] }, {}],
      slots: [{ categoryId: 'a', words: [] }],
      pockets: [['a:a2'], ['D:x'], ['b:b2'], []],
    });
    expect(canMove(s, mv(pocket(0), slot(0)))).toBe(true);
    expect(canMove(s, mv(pocket(0), col(1)))).toBe(true);
    expect(canMove(s, mv(pocket(0), col(0)))).toBe(false);
    expect(canMove(s, mv(pocket(0), col(2)))).toBe(true);
    expect(canMove(s, mv(pocket(1), pit))).toBe(true);
    expect(canMove(s, mv(pocket(2), col(0)))).toBe(true);
    const n = applyMove(s, mv(pocket(1), pit));
    expect(n.pit).toEqual([cardId('D:x')]);
    expect(n.pockets[1]).toEqual([]);
    expect(countCards(n)).toBe(countCards(s));
  });

  it('a deeper pocket run leaves the rest behind when a shorter count moves', () => {
    const s = makeState({
      columns: [{ up: ['a:a1'] }, {}],
      pockets: [['a:a2', 'a:a3']],
      pocketRun: 3,
    });
    const n = applyMove(s, mv(pocket(0), col(0), 1));
    expect(n.pockets[0]).toEqual([cardId('a:a2')]);
    expect(n.columns[0]!.up).toEqual([cardId('a:a1'), cardId('a:a3')]);
  });

  it('locked columns are neither source nor destination of pocket moves', () => {
    const s = makeState({
      columns: [{ up: ['a:a1'] }, {}],
      pockets: [[], ['a:a2']],
      locks: [{ column: 0, until: 1 }],
    });
    expect(canMove(s, mv(col(0), pocket(0)))).toBe(false);
    expect(canMove(s, mv(pocket(1), col(0)))).toBe(false);
    expect(canMove(s, mv(pocket(1), col(1)))).toBe(true);
  });

  it('listLegalMoves offers one empty pocket and no pocket to pocket shuffles', () => {
    const s = makeState({ ...base, pockets: [['b:b1'], [], []] });
    const moves = listLegalMoves(s);
    const into = moves.filter((m) => m.type === 'move' && m.to.pile === 'pocket');
    expect(into.every((m) => m.type === 'move' && m.to.pile === 'pocket' && m.to.index === 1)).toBe(true);
    expect(into.length).toBe(3); // waste and the two non-empty columns
    expect(moves.some((m) => m.type === 'move' && m.from.pile === 'pocket' && m.to.pile === 'pocket')).toBe(false);
    expect(moves.some((m) => m.type === 'move' && m.from.pile === 'pocket')).toBe(true);
  });

  it('no pockets means no pocket moves', () => {
    const s = makeState(base);
    const none = { ...s, pockets: [] };
    expect(listLegalMoves(none).some((m) => m.type === 'move' && m.to.pile === 'pocket')).toBe(false);
  });

  it('stateKey ignores pocket order and tells contents apart', () => {
    const a = makeState({ pockets: [['a:a1'], ['b:b1']] });
    const b = makeState({ pockets: [['b:b1'], ['a:a1']] });
    const c = makeState({ pockets: [['a:a1'], []] });
    expect(stateKey(a)).toBe(stateKey(b));
    expect(stateKey(a)).not.toBe(stateKey(c));
  });
});

describe('bury', () => {
  it('sends the waste top to the bottom of the stock without a move', () => {
    const s = deepFreeze(makeState({ stock: ['a:a1', 'a:a2'], waste: ['b:b1', 'b:b2'] }));
    const n = applyBury(s, { pile: 'waste' })!;
    expect(n.waste).toEqual([cardId('b:b1')]);
    expect(n.stock).toEqual([cardId('b:b2'), cardId('a:a1'), cardId('a:a2')]);
    expect(n.moves).toBe(0);
    expect(countCards(n)).toBe(countCards(s));
  });

  it('sends a column top away and flips the next card when the column runs out', () => {
    const s = makeState({ columns: [{ down: ['b:b1'], up: ['a:a1'] }, { up: ['a:a2', 'a:a3'] }] });
    const n = applyBury(s, col(0))!;
    expect(n.columns[0]).toEqual({ down: [], up: [cardId('b:b1')] });
    expect(n.stock[0]).toEqual(cardId('a:a1'));
    const m = applyBury(s, col(1))!;
    expect(m.columns[1]!.up).toEqual([cardId('a:a2')]);
  });

  it('returns null for empty sources, locked columns and other piles', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }, {}], locks: [{ column: 0, until: 1 }], pockets: [['b:b1']] });
    expect(applyBury(s, waste)).toBeNull();
    expect(applyBury(s, col(0))).toBeNull();
    expect(applyBury(s, col(1))).toBeNull();
    expect(applyBury(s, col(9))).toBeNull();
    expect(applyBury(s, slot(0))).toBeNull();
    expect(applyBury(s, pocket(0))).toBeNull();
    expect(isColumnLocked(s, 0)).toBe(true);
  });
});

describe('dig', () => {
  it('lifts the top face-down card onto the waste and keeps the face-up cards', () => {
    const s = deepFreeze(makeState({ waste: ['a:a1'], columns: [{ down: ['b:b1', 'b:b2'], up: ['a:a2'] }, {}] }));
    const n = applyDig(s, 0)!;
    expect(n.columns[0]).toEqual({ down: [cardId('b:b1')], up: [cardId('a:a2')] });
    expect(n.waste).toEqual([cardId('a:a1'), cardId('b:b2')]);
    expect(n.moves).toBe(0);
    expect(countCards(n)).toBe(countCards(s));
  });

  it('returns null without face-down cards or on a locked column', () => {
    const s = makeState({
      columns: [{ down: ['b:b1'], up: ['a:a2'] }, { up: ['a:a1'] }],
      locks: [{ column: 0, until: 1 }],
    });
    expect(applyDig(s, 0)).toBeNull();
    expect(applyDig(s, 1)).toBeNull();
    expect(applyDig(s, 5)).toBeNull();
  });
});

describe('transforms', () => {
  const s = deepFreeze(makeState({ columns: [{ up: ['a:a1'] }, {}], drawCount: 3 }));

  it('addSlot and addEmptyColumn append and update the config', () => {
    const a = addSlot(s);
    expect(a.slots).toHaveLength(s.slots.length + 1);
    expect(a.slots[a.slots.length - 1]).toEqual({ categoryId: null, words: [] });
    expect(a.config.slots).toBe(a.slots.length);
    const c = addEmptyColumn(s);
    expect(c.columns).toHaveLength(3);
    expect(c.columns[2]).toEqual({ down: [], up: [] });
    expect(c.config.columns).toBe(3);
    expect(c.config.faceDown).toHaveLength(3);
  });

  it('addPockets adds empty cells; setDrawCount clamps', () => {
    expect(addPockets(s, 2).pockets).toEqual([[], []]);
    expect(addPockets(addPockets(s, 1), 1).pockets).toHaveLength(2);
    expect(setDrawCount(s, 0).config.drawCount).toBe(1);
    expect(setDrawCount(s, 2).config.drawCount).toBe(2);
    expect(setDrawCount(s, 9).config.drawCount).toBe(3);
  });
});
