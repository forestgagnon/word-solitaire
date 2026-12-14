import { describe, expect, it } from 'vitest';
import { applyMove, canMove, countScored, GAME_CONFIG, recyclesLeft, scoredMoves } from '../../src/game';
import { makeState } from './helpers';

describe('/hard experiment rules', () => {
  it('limits turnovers of the stock', () => {
    let s = makeState({ stock: ['a:a1'] });
    s = { ...s, config: { ...s.config, maxRecycles: 1 } };
    expect(recyclesLeft(s)).toBe(1);
    s = applyMove(s, { type: 'draw' });
    s = applyMove(s, { type: 'recycle' });
    expect(recyclesLeft(s)).toBe(0);
    s = applyMove(s, { type: 'draw' });
    expect(canMove(s, { type: 'recycle' })).toBe(false);
  });

  it('leaves turnovers unlimited without maxRecycles', () => {
    const s = makeState({ waste: ['a:a1'] });
    expect(recyclesLeft(s)).toBeNull();
    expect(canMove(s, { type: 'recycle' })).toBe(true);
  });

  it('moves only one card at a time onto a non-empty column when columnRuns is false', () => {
    let s = makeState({ columns: [{ up: ['a:a1', 'a:a2'] }, { up: ['a:a3'] }, {}] });
    s = { ...s, config: { ...s.config, columnRuns: false } };
    const run = { type: 'move', from: { pile: 'column', index: 0 }, count: 2 } as const;
    expect(canMove(s, { ...run, to: { pile: 'column', index: 1 } })).toBe(false);
    expect(canMove(s, { ...run, count: 1, to: { pile: 'column', index: 1 } })).toBe(true);
    expect(canMove(s, { ...run, to: { pile: 'column', index: 2 } })).toBe(true);
  });

  it('does not count stock turns in the score', () => {
    let s = makeState({ stock: ['a:a1', 'b:b1'], columns: [{ up: ['b:b2'] }, {}, {}] });
    s = applyMove(s, { type: 'draw' });
    s = applyMove(s, { type: 'move', from: { pile: 'waste' }, to: { pile: 'column', index: 0 }, count: 1 });
    expect(s.moves).toBe(2);
    expect(scoredMoves(s)).toBe(1);
    expect(countScored([{ type: 'draw' }, { type: 'recycle' }])).toBe(0);
  });

  it('is the shipped config', () => {
    expect(GAME_CONFIG).toMatchObject({ slots: 3, columnRuns: false, maxRecycles: 2, rejectObvious: true, drawCount: 3 });
  });
});
