import { describe, expect, it } from 'vitest';
import { GAME_CONFIG, PRESETS, applyMove, dealGame, isWon, type GameState, type Move } from '../../src/game';
import { generateWinnableDeal, removeLoops, shortestLine, solve } from '../../src/solver';
import { loadCorePack, makeState } from '../game/helpers';

const replay = (s: GameState, moves: Move[]) => moves.reduce((x, m) => applyMove(x, m), s);
const NODES = { maxNodes: 1500, timeBudgetMs: 600_000 };

describe('shortestLine', () => {
  const pack = loadCorePack();
  it('replays to a win and is never longer than the DFS line', () => {
    for (const seed of ['s1', 's2', 's3', 's4']) {
      const state = dealGame(pack, GAME_CONFIG, seed);
      const r = solve(state);
      if (r.status !== 'solved') continue;
      const line = shortestLine(state, r.moves, NODES);
      expect(line.length).toBeLessThanOrEqual(r.moves.length);
      expect(isWon(replay(state, line))).toBe(true);
    }
  });

  it('is deterministic with a node budget', () => {
    const state = dealGame(pack, GAME_CONFIG, 'det');
    const r = solve(state);
    if (r.status !== 'solved') throw new Error('unsolved');
    expect(shortestLine(state, r.moves, NODES)).toEqual(shortestLine(state, r.moves, NODES));
  });

  it('does not mutate its input', () => {
    const state = dealGame(pack, PRESETS.easy, 'pure');
    const r = solve(state);
    if (r.status !== 'solved') throw new Error('unsolved');
    const before = JSON.stringify(state);
    shortestLine(state, r.moves, NODES);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('removeLoops', () => {
  it('cuts a full draw cycle that changes nothing', () => {
    const s = makeState({
      categories: { a: 1 },
      stock: ['a:a1', 'C:a'],
      columns: [{}],
      slots: [{ categoryId: null }],
    });
    // Draw both cards, recycle, then play normally: draw, draw, recycle returns to the start.
    const draw: Move = { type: 'draw' };
    const recycle: Move = { type: 'recycle' };
    const real = solve(s);
    if (real.status !== 'solved') throw new Error('unsolved');
    const padded = [draw, draw, recycle, ...real.moves];
    expect(isWon(replay(s, padded))).toBe(true);
    const cut = removeLoops(s, padded);
    expect(cut.length).toBe(real.moves.length);
    expect(isWon(replay(s, cut))).toBe(true);
  });
});

describe('generateWinnableDeal par', () => {
  it('is deterministic and not longer than the DFS line', () => {
    const pack = loadCorePack();
    const opts = { shorten: NODES };
    const a = generateWinnableDeal(pack, GAME_CONFIG, 'par1', opts);
    const b = generateWinnableDeal(pack, GAME_CONFIG, 'par1', opts);
    expect(b).toEqual(a);
    const dfs = solve(a.state);
    if (dfs.status === 'solved') expect(a.par).toBeLessThanOrEqual(dfs.moves.length);
    expect(isWon(replay(a.state, a.solution))).toBe(true);
  });
});
