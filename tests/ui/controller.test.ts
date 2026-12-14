import { describe, expect, it } from 'vitest';
import { handleTap, IDLE, type UiState } from '../../src/ui/controller';
import { makeState } from '../game/helpers';

const col = (index: number, cardIndex: number | null) => ({ on: 'column' as const, index, cardIndex });

describe('handleTap', () => {
  it('stock tap draws, then recycles when empty, else nothing', () => {
    expect(handleTap(makeState({ stock: ['a:a1'] }), IDLE, { on: 'stock' }).move).toEqual({ type: 'draw' });
    expect(handleTap(makeState({ waste: ['a:a1'] }), IDLE, { on: 'stock' }).move).toEqual({ type: 'recycle' });
    expect(handleTap(makeState(), IDLE, { on: 'stock' }).move).toBeNull();
  });

  it('stock tap clears the selection', () => {
    const ui: UiState = { selection: { from: { pile: 'waste' }, count: 1 }, highlights: [], shake: null, hint: null };
    const r = handleTap(makeState({ stock: ['a:a1'] }), ui, { on: 'stock' });
    expect(r.ui).toEqual(IDLE);
  });

  it('waste word goes to its open slot', () => {
    const s = makeState({
      waste: ['a:a1'],
      columns: [{ up: ['a:a2'] }, {}],
      slots: [{ categoryId: 'a', words: [] }, { categoryId: null }],
    });
    expect(handleTap(s, IDLE, { on: 'waste' }).move).toEqual({
      type: 'move',
      from: { pile: 'waste' },
      to: { pile: 'slot', index: 0 },
      count: 1,
    });
  });

  it('category card goes to the first empty slot', () => {
    const s = makeState({ columns: [{ up: ['C:a'] }, { up: ['b:b1'] }], slots: [{ categoryId: null }, { categoryId: null }] });
    const r = handleTap(s, IDLE, col(0, 0));
    expect(r.move).toMatchObject({ to: { pile: 'slot', index: 0 }, count: 1 });
  });

  it('single destination moves immediately', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }, { up: ['a:a2'] }, { up: ['b:b1'] }], slots: [{ categoryId: 'b', words: [] }] });
    const r = handleTap(s, IDLE, col(0, 0));
    expect(r.move).toMatchObject({ from: { pile: 'column', index: 0 }, to: { pile: 'column', index: 1 } });
  });

  it('multiple destinations select and highlight; tapping a highlight moves', () => {
    const s = makeState({
      columns: [{ up: ['a:a1'] }, { up: ['a:a2'] }, { up: ['a:a3'] }],
      slots: [{ categoryId: 'b', words: [] }],
    });
    const r = handleTap(s, IDLE, col(0, 0));
    expect(r.move).toBeNull();
    expect(r.ui.selection).toEqual({ from: { pile: 'column', index: 0 }, count: 1 });
    expect(r.ui.highlights).toEqual([
      { pile: 'column', index: 1 },
      { pile: 'column', index: 2 },
    ]);
    const r2 = handleTap(s, r.ui, col(2, 0));
    expect(r2.move).toEqual({
      type: 'move',
      from: { pile: 'column', index: 0 },
      to: { pile: 'column', index: 2 },
      count: 1,
    });
    expect(r2.ui).toEqual(IDLE);
  });

  const multi = makeState({
    columns: [{ up: ['a:a1'] }, { up: ['a:a2'] }, { up: ['a:a3'] }, { up: ['b:b1'] }],
    slots: [{ categoryId: 'b', words: [] }],
  });

  it('tapping elsewhere clears the selection', () => {
    const sel = handleTap(multi, IDLE, col(0, 0)).ui;
    const r = handleTap(multi, sel, { on: 'slot', index: 0 });
    expect(r).toEqual({ ui: IDLE, move: null });
  });

  it('tapping the selected card again clears the selection', () => {
    const sel = handleTap(multi, IDLE, col(0, 0)).ui;
    expect(handleTap(multi, sel, col(0, 0))).toEqual({ ui: IDLE, move: null });
  });

  it('tapping another card while selected re-picks', () => {
    const s = makeState({
      columns: [{ up: ['a:a1'] }, { up: ['a:a2'] }, { up: ['a:a3'] }, { up: ['b:b1'] }, { up: ['b:b2'] }],
      slots: [{ categoryId: 'c', words: [] }],
      categories: { a: 3, b: 3, c: 1 },
    });
    const sel = handleTap(s, IDLE, col(0, 0)).ui;
    const r = handleTap(s, sel, col(3, 0));
    expect(r.move).toMatchObject({ from: { pile: 'column', index: 3 }, to: { pile: 'column', index: 4 } });
  });

  it('shakes when there is no legal move', () => {
    const s = makeState({ columns: [{ up: ['a:a1'] }, { up: ['b:b1'] }], slots: [{ categoryId: null }] });
    const r = handleTap(s, IDLE, col(0, 0));
    expect(r.move).toBeNull();
    expect(r.ui.shake).toEqual({ pile: 'column', index: 0 });
  });

  it('shakes on an invalid run', () => {
    const s = makeState({ columns: [{ up: ['a:a1', 'b:b1'] }, {}] });
    const r = handleTap(s, IDLE, col(0, 0));
    expect(r.ui.shake).toEqual({ pile: 'column', index: 0 });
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
    const r = handleTap(s, IDLE, col(0, 0));
    expect(r.move).toEqual({ type: 'move', from: { pile: 'column', index: 0 }, to: { pile: 'column', index: 2 }, count: 2 });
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
