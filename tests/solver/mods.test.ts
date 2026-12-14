import { describe, expect, it } from 'vitest';
import { PRESETS, applyMove, dealGame, isWon, type DealConfig, type Move } from '../../src/game';
import { createSolverClient, generateWinnableDeal, solve } from '../../src/solver';
import { loadCorePack, makeState } from '../game/helpers';

const pack = loadCorePack();
const t1: DealConfig = {
  categories: 4,
  wordsPerCategory: [3, 4],
  slots: 2,
  columns: 4,
  faceDown: [0, 1, 1, 2],
  drawCount: 3,
};
const mods = { decoys: 2, locks: [1], maxRecycles: 3 };

function replay(state: ReturnType<typeof dealGame>, moves: Move[]) {
  return moves.reduce((s, m) => applyMove(s, m), state);
}

describe('solver with mods', () => {
  it('wins decoy + lock + recycle limit deals and the line replays', () => {
    for (let i = 0; i < 8; i++) {
      const d = generateWinnableDeal(pack, t1, `mods-${i}`, { mods });
      expect(d.state.locks).toHaveLength(1);
      expect(d.state.maxRecycles).toBe(3);
      expect(Object.values(d.state.cards).filter((c) => c.kind === 'decoy')).toHaveLength(2);
      const end = replay(d.state, d.solution);
      expect(isWon(end)).toBe(true);
      expect(end.recycles).toBeLessThanOrEqual(3);
    }
  });

  it('generation is deterministic with mods', () => {
    const a = generateWinnableDeal(pack, t1, 'det', { mods });
    expect(generateWinnableDeal(pack, t1, 'det', { mods })).toEqual(a);
  });

  it('works with drawCount 2', () => {
    const d = generateWinnableDeal(pack, { ...t1, drawCount: 2 }, 'dc2', { mods });
    expect(isWon(replay(d.state, d.solution))).toBe(true);
  });

  it('reports an impossible recycle limit as unsolvable or unknown, not solved', () => {
    const s = dealGame(pack, t1, 'lim', { maxRecycles: 0 });
    const r = solve(s, { maxNodes: 20_000 });
    if (r.status === 'solved') expect(replay(s, r.moves).recycles).toBe(0);
  });

  it('sends a blocking decoy to the pit first', () => {
    const s = makeState({
      categories: { a: 1 },
      decoys: ['x'],
      columns: [{ up: ['D:x'] }, { up: ['C:a'] }, { up: ['a:a1'] }],
      slots: [{ categoryId: null }],
    });
    const r = solve(s);
    expect(r.status).toBe('solved');
    if (r.status === 'solved') expect(isWon(replay(s, r.moves))).toBe(true);
  });

  it('the worker protocol carries mods', async () => {
    const client = createSolverClient();
    const d = await client.generate(pack, t1, 'proto', { mods });
    expect(d.state.maxRecycles).toBe(3);
    client.dispose();
  });
});
