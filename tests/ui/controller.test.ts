import { describe, expect, it } from 'vitest';
import { handleTap, IDLE, powerTap, type UiState } from '../../src/ui/controller';
import { makeState } from '../game/helpers';

const col = (index: number, cardIndex: number | null) => ({ on: 'column' as const, index, cardIndex });

describe('handleTap', () => {
  it('stock tap draws, then recycles when empty, else nothing', () => {
    expect(handleTap(makeState({ stock: ['a:a1'] }), IDLE, { on: 'stock' }).move).toEqual({ type: 'draw' });
    expect(handleTap(makeState({ waste: ['a:a1'] }), IDLE, { on: 'stock' }).move).toEqual({ type: 'recycle' });
    expect(handleTap(makeState(), IDLE, { on: 'stock' }).move).toBeNull();
  });

  it('stock tap clears the selection', () => {
    const ui: UiState = { selection: { from: { pile: 'waste' }, count: 1 }, shake: null, hint: null };
    const r = handleTap(makeState({ stock: ['a:a1'] }), ui, { on: 'stock' });
    expect(r.ui).toEqual(IDLE);
  });

  const sel = (index: number, count = 1): UiState => ({
    ...IDLE,
    selection: { from: { pile: 'column', index }, count },
  });

  it('a fresh tap selects and never moves, even when exactly one slot is open', () => {
    const s = makeState({
      waste: ['a:a1'],
      columns: [{ up: ['a:a2'] }, {}],
      slots: [{ categoryId: 'a', words: [] }, { categoryId: null }],
    });
    expect(handleTap(s, IDLE, { on: 'waste' })).toEqual({
      ui: { ...IDLE, selection: { from: { pile: 'waste' }, count: 1 } },
      move: null,
    });
    const r = handleTap(s, IDLE, col(0, 0));
    expect(r.move).toBeNull();
    expect(r.ui).toEqual(sel(0));
    expect(Object.keys(r.ui)).not.toContain('highlights');
  });

  it('a category card is selected, not sent to a slot', () => {
    const s = makeState({ columns: [{ up: ['C:a'] }, { up: ['b:b1'] }], slots: [{ categoryId: null }] });
    const r = handleTap(s, IDLE, col(0, 0));
    expect(r).toEqual({ ui: sel(0), move: null });
  });

  it('a legal second tap on a slot plays the move and clears the selection', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }, {}], slots: [{ categoryId: 'a', words: [] }] });
    const r = handleTap(s, sel(0), { on: 'slot', index: 0 });
    expect(r.move).toEqual({ type: 'move', from: { pile: 'column', index: 0 }, to: { pile: 'slot', index: 0 }, count: 1 });
    expect(r.ui).toEqual(IDLE);
  });

  it('a legal second tap anywhere on a column (card or empty placeholder) moves', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }, { up: ['a:a2'] }, {}], slots: [{ categoryId: 'b', words: [] }] });
    const onCard = handleTap(s, sel(0), col(1, 0));
    expect(onCard.move).toMatchObject({ to: { pile: 'column', index: 1 }, count: 1 });
    expect(onCard.ui).toEqual(IDLE);
    const onBackground = handleTap(s, sel(0), col(1, null));
    expect(onBackground.move).toMatchObject({ to: { pile: 'column', index: 1 } });
    const onEmpty = handleTap(s, sel(0), col(2, null));
    expect(onEmpty.move).toMatchObject({ to: { pile: 'column', index: 2 } });
  });

  it('waste selection can be played onto a column', () => {
    const s = makeState({ waste: ['a:a1'], columns: [{ up: ['a:a2'] }] });
    const ui: UiState = { ...IDLE, selection: { from: { pile: 'waste' }, count: 1 } };
    expect(handleTap(s, ui, col(0, 0)).move).toMatchObject({ from: { pile: 'waste' }, to: { pile: 'column', index: 0 } });
  });

  it('tapping the selected card, or any card in the selected run, deselects', () => {
    const s = makeState({ columns: [{ up: ['a:a1', 'a:a2', 'a:a3'] }, { up: ['b:b1'] }] });
    const ui = handleTap(s, IDLE, col(0, 1)).ui;
    expect(ui).toEqual(sel(0, 2));
    expect(handleTap(s, ui, col(0, 1))).toEqual({ ui: IDLE, move: null });
    expect(handleTap(s, ui, col(0, 2))).toEqual({ ui: IDLE, move: null });
    const w = makeState({ waste: ['a:a1'] });
    const wui = handleTap(w, IDLE, { on: 'waste' }).ui;
    expect(handleTap(w, wui, { on: 'waste' })).toEqual({ ui: IDLE, move: null });
  });

  it('an illegal second tap on a slot shakes that slot and clears the selection', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }, {}], slots: [{ categoryId: 'b', words: [] }] });
    const r = handleTap(s, sel(0), { on: 'slot', index: 0 });
    expect(r.move).toBeNull();
    expect(r.ui).toEqual({ ...IDLE, shake: { pile: 'slot', index: 0 } });
  });

  it('an illegal second tap on an empty column shakes it and clears the selection', () => {
    const s = makeState({ columns: [{ up: ['a:a1', 'a:a2'] }, {}] });
    // category-less word runs may go to empty columns; use a pick that cannot (waste cannot be counted > 1 anyway)
    const r = handleTap(s, sel(0, 3), col(1, null));
    expect(r.move).toBeNull();
    expect(r.ui).toEqual({ ...IDLE, shake: { pile: 'column', index: 1 } });
  });

  it('an illegal second tap on another column card re-picks that card', () => {
    const s = makeState({
      columns: [{ up: ['a:a1'] }, { up: ['b:b1'] }, { up: ['b:b2'] }],
      slots: [{ categoryId: 'c', words: [] }],
      categories: { a: 3, b: 3, c: 1 },
    });
    const r = handleTap(s, sel(0), col(1, 0));
    expect(r).toEqual({ ui: sel(1), move: null });
  });

  it('tapping the waste top while a column run is selected re-picks the waste card', () => {
    const s = makeState({ waste: ['b:b1'], columns: [{ up: ['a:a1'] }] });
    const r = handleTap(s, sel(0), { on: 'waste' });
    expect(r).toEqual({ ui: { ...IDLE, selection: { from: { pile: 'waste' }, count: 1 } }, move: null });
  });

  it('tapping a slot with no selection does nothing', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }], slots: [{ categoryId: 'a', words: [] }] });
    expect(handleTap(s, IDLE, { on: 'slot', index: 0 })).toEqual({ ui: IDLE, move: null });
  });

  it('shakes a card whose run above it is mixed, without selecting', () => {
    const s = makeState({ columns: [{ up: ['a:a1', 'b:b1'] }, {}] });
    const r = handleTap(s, IDLE, col(0, 0));
    expect(r).toEqual({ ui: { ...IDLE, shake: { pile: 'column', index: 0 } }, move: null });
    expect(handleTap(s, IDLE, col(0, 1)).ui).toEqual(sel(0));
  });

  it('empty column, empty slot and out-of-range taps do nothing', () => {
    const s = makeState({ columns: [{}, { up: ['a:a1'] }] });
    expect(handleTap(s, IDLE, col(0, null))).toEqual({ ui: IDLE, move: null });
    expect(handleTap(s, IDLE, { on: 'slot', index: 0 })).toEqual({ ui: IDLE, move: null });
    expect(handleTap(s, IDLE, col(1, 5))).toEqual({ ui: IDLE, move: null });
    expect(handleTap(s, IDLE, { on: 'waste' })).toEqual({ ui: IDLE, move: null });
  });

  it('picks the whole run above the tapped card', () => {
    const s = makeState({ columns: [{ up: ['C:a', 'a:a1'] }, { up: ['b:b1'] }, {}], slots: [{ categoryId: 'b', words: [] }] });
    expect(handleTap(s, IDLE, col(0, 0)).ui).toEqual(sel(0, 2));
  });
});

describe('random tapping', () => {
  it('never throws or produces an illegal move over many random games', async () => {
    const { applyMove, canMove, dealGame } = await import('../../src/game');
    const { PRESETS } = await import('../../src/game');
    const { loadCorePack } = await import('../game/helpers');
    const pack = loadCorePack();
    for (let g = 0; g < 20; g++) {
      let game = dealGame(pack, PRESETS.medium, `rt${g}`);
      let ui: UiState = IDLE;
      let x = g + 1;
      const rnd = (n: number) => ((x = (x * 1103515245 + 12345) % 2147483648), x % n);
      for (let i = 0; i < 300; i++) {
        const k = rnd(4);
        const tap =
          k === 0
            ? ({ on: 'stock' } as const)
            : k === 1
              ? ({ on: 'waste' } as const)
              : k === 2
                ? col(rnd(game.columns.length), rnd(4))
                : ({ on: 'slot', index: rnd(game.slots.length) } as const);
        const r = handleTap(game, ui, tap);
        if (r.move) {
          expect(canMove(game, r.move)).toBe(true);
          game = applyMove(game, r.move);
        }
        ui = r.ui;
      }
    }
  });
});

describe('pit and locks', () => {
  it('a tap on the pit with a decoy selected moves it there', () => {
    const s = makeState({ decoys: ['sofa'], waste: ['D:sofa'], slots: [{ categoryId: null }, { categoryId: null }] });
    const picked = handleTap(s, IDLE, { on: 'waste' });
    expect(picked.ui.selection).toEqual({ from: { pile: 'waste' }, count: 1 });
    const r = handleTap(s, picked.ui, { on: 'pit' });
    expect(r.move).toEqual({ type: 'move', from: { pile: 'waste' }, to: { pile: 'pit' }, count: 1 });
  });

  it('the pit refuses a normal word and shakes', () => {
    const s = makeState({ waste: ['a:a1'] });
    const picked = handleTap(s, IDLE, { on: 'waste' });
    const r = handleTap(s, picked.ui, { on: 'pit' });
    expect(r.move).toBeNull();
    expect(r.ui.shake).toEqual({ pile: 'pit' });
  });

  it('a locked column cannot be picked up and shakes when tapped', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }, {}], locks: [{ column: 0, until: 1 }] });
    const r = handleTap(s, IDLE, { on: 'column', index: 0, cardIndex: 0 });
    expect(r.move).toBeNull();
    expect(r.ui.selection).toBeNull();
    expect(r.ui.shake).toEqual({ pile: 'column', index: 0 });
  });

  it('a locked column is not a destination either', () => {
    const s = makeState({ waste: ['a:a1'], columns: [{}, {}], locks: [{ column: 1, until: 1 }] });
    const picked = handleTap(s, IDLE, { on: 'waste' });
    const r = handleTap(s, picked.ui, { on: 'column', index: 1, cardIndex: null });
    expect(r.move).toBeNull();
    expect(r.ui.shake).toEqual({ pile: 'column', index: 1 });
  });
});

describe('pockets and power taps', () => {
  const pk = (index: number, cardIndex: number | null = null) => ({ on: 'pocket' as const, index, cardIndex });

  it('a card goes into an empty pocket by tap, then out to a legal column', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }, { up: ['C:a'] }], pockets: [[], []], slots: [{ categoryId: null }] });
    const picked = handleTap(s, IDLE, col(0, 0));
    const r = handleTap(s, picked.ui, pk(1));
    expect(r.move).toEqual({ type: 'move', from: { pile: 'column', index: 0 }, to: { pile: 'pocket', index: 1 }, count: 1 });
    const s2 = makeState({ columns: [{ up: ['C:a'] }, {}], pockets: [['a:a1'], []], slots: [{ categoryId: null }] });
    const sel = handleTap(s2, IDLE, pk(0));
    expect(sel.ui.selection).toEqual({ from: { pile: 'pocket', index: 0 }, count: 1 });
    expect(handleTap(s2, sel.ui, col(0, 0)).move).toEqual({ type: 'move', from: { pile: 'pocket', index: 0 }, to: { pile: 'column', index: 0 }, count: 1 });
    expect(handleTap(s2, sel.ui, pk(0)).ui).toEqual(IDLE); // tapping the selected card deselects
  });

  it('a full pocket is not a destination and no legal-destination highlight exists', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }], pockets: [['a:a2']], slots: [{ categoryId: null }] });
    const picked = handleTap(s, IDLE, col(0, 0));
    const r = handleTap(s, picked.ui, pk(0));
    expect(r.move).toBeNull();
    expect(Object.keys(r.ui)).toEqual(['selection', 'shake', 'hint']);
  });

  it('bury takes the waste or a column top; dig a column with face-down cards', () => {
    const s = makeState({ waste: ['a:a1'], columns: [{ down: ['a:a2'], up: ['a:a3'] }, {}] });
    expect(powerTap(s, 'bury', { on: 'waste' })).toEqual({ kind: 'bury', from: { pile: 'waste' } });
    expect(powerTap(s, 'bury', col(0, 0))).toEqual({ kind: 'bury', from: { pile: 'column', index: 0 } });
    expect(powerTap(s, 'bury', col(1, null))).toBeNull();
    expect(powerTap(s, 'bury', { on: 'stock' })).toBeNull();
    expect(powerTap(s, 'dig', col(0, null))).toEqual({ kind: 'dig', column: 0 });
    expect(powerTap(s, 'dig', col(1, null))).toBeNull();
    expect(powerTap(s, 'dig', { on: 'waste' })).toBeNull();
  });
});
