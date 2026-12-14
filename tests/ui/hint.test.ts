import { describe, expect, it } from 'vitest';
import { applyHint, handleTap, HINT_NONE_TOAST, HINT_STUCK_TOAST, IDLE } from '../../src/ui/controller';
import { makeState } from '../game/helpers';

describe('hints in the controller', () => {
  it('a move hint sets ui.hint without playing it, and a tap clears it', () => {
    const s = makeState({ stock: ['a:a1'] });
    const r = applyHint(IDLE, {
      kind: 'move',
      move: { type: 'move', from: { pile: 'column', index: 0 }, to: { pile: 'slot', index: 1 }, count: 2 },
      sure: true,
    });
    expect(r.toast).toBeNull();
    expect(r.ui.hint).toEqual({ from: { pile: 'column', index: 0 }, count: 2, to: { pile: 'slot', index: 1 } });
    const t = handleTap(s, r.ui, { on: 'stock' });
    expect(t.ui.hint).toBeNull();
    const t2 = handleTap(s, r.ui, { on: 'waste' });
    expect(t2.ui.hint).toBeNull();
  });

  it('draw and recycle highlight the stock', () => {
    expect(applyHint(IDLE, { kind: 'move', move: { type: 'draw' }, sure: false }).ui.hint?.from).toBe('stock');
    expect(applyHint(IDLE, { kind: 'move', move: { type: 'recycle' }, sure: false }).ui.hint).toEqual({
      from: 'stock',
      count: 1,
      to: null,
    });
  });

  it('stuck and none give toasts and no mark', () => {
    expect(applyHint(IDLE, { kind: 'stuck' })).toEqual({ ui: IDLE, toast: HINT_STUCK_TOAST });
    expect(applyHint(IDLE, { kind: 'none' })).toEqual({ ui: IDLE, toast: HINT_NONE_TOAST });
  });
});
