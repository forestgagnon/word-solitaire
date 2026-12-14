import { describe, expect, it } from 'vitest';
import { PRESETS, canUndo, createHistory, dealGame, listLegalMoves, play, undo } from '../../src/game';
import { deepFreeze, loadCorePack } from './helpers';

const start = deepFreeze(dealGame(loadCorePack(), PRESETS.medium, 'hist'));

describe('history', () => {
  it('play then undo restores the original state', () => {
    const h0 = createHistory(start);
    const h1 = play(h0, { type: 'draw' });
    expect(h1.present.moves).toBe(1);
    expect(canUndo(h1)).toBe(true);
    expect(undo(h1).present).toEqual(start);
    expect(undo(h1).present.moves).toBe(0);
  });

  it('undo on a fresh history is a no-op', () => {
    const h0 = createHistory(start);
    expect(canUndo(h0)).toBe(false);
    expect(undo(h0)).toEqual(h0);
  });

  it('undoes several moves in order', () => {
    let h = createHistory(start);
    const states = [h.present];
    for (let i = 0; i < 5; i++) {
      h = play(h, listLegalMoves(h.present)[0]!);
      states.push(h.present);
    }
    for (let i = 4; i >= 0; i--) {
      h = undo(h);
      expect(h.present).toEqual(states[i]);
    }
  });

  it('throws on an illegal move', () => {
    const h = createHistory(start);
    expect(() => play(h, { type: 'recycle' })).toThrow();
  });
});
