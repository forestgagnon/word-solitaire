import { describe, expect, it } from 'vitest';
import { PRESETS, applyMove, dealGame, isWon, type GameState, type Move } from '../../src/game';
import { solve } from '../../src/solver';
import { loadCorePack, makeState } from '../game/helpers';
import { buried } from './fixtures';

function replay(state: GameState, moves: Move[]): GameState {
  return moves.reduce((s, m) => applyMove(s, m), state);
}

describe('solve', () => {
  it('solves a tiny state and the line replays to a win', () => {
    const s = makeState({
      categories: { a: 2 },
      columns: [{ up: ['C:a'] }, { up: ['a:a1'] }],
      waste: ['a:a2'],
      slots: [{ categoryId: null }],
    });
    const r = solve(s);
    expect(r.status).toBe('solved');
    if (r.status === 'solved') {
      expect(isWon(replay(s, r.moves))).toBe(true);
      expect(r.moves.length).toBe(3);
    }
  });

  it('solves using the stock', () => {
    const s = makeState({
      categories: { a: 1, b: 1 },
      stock: ['b:b1', 'C:b', 'a:a1', 'C:a'],
      columns: [{}],
      slots: [{ categoryId: null }],
    });
    // Stock holds every card; the solver must draw and play.
    const r = solve(s);
    expect(r.status).toBe('solved');
    if (r.status === 'solved') expect(isWon(replay(s, r.moves))).toBe(true);
  });

  it('proves a state with unreachable cards unsolvable', () => {
    const r = solve(buried());
    expect(r.status).toBe('unsolvable');
  });

  it('returns unknown when the budget is hit', () => {
    const s = dealGame(loadCorePack(), PRESETS.hard, 'budget');
    expect(solve(s, { maxNodes: 1 }).status).toBe('unknown');
  });

  it('does not mutate its input', () => {
    const s = dealGame(loadCorePack(), PRESETS.easy, 'pure');
    const before = JSON.stringify(s);
    solve(s);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('solves most preset deals and every returned line replays to a win', () => {
    const pack = loadCorePack();
    for (const name of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
      let solved = 0;
      for (let i = 0; i < 8; i++) {
        const s = dealGame(pack, PRESETS[name], `solver-${i}`);
        const r = solve(s);
        if (r.status === 'solved') {
          solved++;
          expect(isWon(replay(s, r.moves))).toBe(true);
        }
      }
      expect(solved).toBeGreaterThan(4);
    }
  });
});
