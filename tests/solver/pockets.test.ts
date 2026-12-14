import { describe, expect, it } from 'vitest';
import {
  PRESETS,
  addEmptyColumn,
  addPockets,
  addSlot,
  applyMove,
  isWon,
  setDrawCount,
  setPocketRun,
  type DealConfig,
  type GameState,
  type Move,
} from '../../src/game';
import { generateToughDeal, generateWinnableDeal, solve } from '../../src/solver';
import { loadCorePack } from '../game/helpers';

const pack = loadCorePack();
const t1: DealConfig = {
  categories: 5,
  wordsPerCategory: [3, 4],
  slots: 3,
  columns: 5,
  faceDown: [0, 1, 1, 2, 2],
  drawCount: 3,
};
const replay = (s: GameState, moves: Move[]) => moves.reduce((x, m) => applyMove(x, m), s);

describe('solver with pockets', () => {
  it('wins deals with 1 and 2 pockets and the line replays', () => {
    for (let i = 0; i < 6; i++) {
      const d = generateWinnableDeal(pack, t1, `pk-${i}`, { maxNodes: 5000 });
      for (const n of [1, 2]) {
        const s = addPockets(d.state, n);
        const r = solve(s, { maxNodes: 50_000 });
        expect(r.status).toBe('solved');
        if (r.status === 'solved') expect(isWon(replay(s, r.moves))).toBe(true);
      }
    }
  });

  it('wins with Deep Pockets runs', () => {
    const d = generateWinnableDeal(pack, t1, 'pk-run', { maxNodes: 5000 });
    const s = setPocketRun(addPockets(d.state, 2), 3);
    const r = solve(s, { maxNodes: 50_000 });
    expect(r.status).toBe('solved');
    if (r.status === 'solved') expect(isWon(replay(s, r.moves))).toBe(true);
  });
});

describe('transforms keep winnable deals winnable', () => {
  it('addSlot, addEmptyColumn, setDrawCount and all together', () => {
    for (let i = 0; i < 5; i++) {
      const d = generateWinnableDeal(pack, t1, `tr-${i}`, { maxNodes: 5000 });
      const variants = [
        addSlot(d.state),
        addEmptyColumn(d.state),
        setDrawCount(d.state, 2),
        setDrawCount(addPockets(addEmptyColumn(addSlot(d.state)), 1), 2),
      ];
      for (const v of variants) {
        const r = solve(v, { maxNodes: 50_000 });
        expect(r.status).toBe('solved');
        if (r.status === 'solved') expect(isWon(replay(v, r.moves))).toBe(true);
      }
    }
  });
});

describe('generateToughDeal', () => {
  it('is deterministic and never below the first candidate', () => {
    for (const seed of ['t1', 't2', 't3']) {
      const opts = { candidates: 3, maxNodes: 5000 };
      const a = generateToughDeal(pack, t1, seed, opts);
      expect(generateToughDeal(pack, t1, seed, opts)).toEqual(a);
      const first = generateWinnableDeal(pack, t1, seed, { maxNodes: 5000 });
      expect(a.par).toBeGreaterThanOrEqual(first.par);
      expect(isWon(replay(a.state, a.solution))).toBe(true);
    }
  });

  it('never picks a par above 1.5x the lowest candidate par', () => {
    for (const seed of ['s1', 's2', 's3', 's4']) {
      const opts = { candidates: 4, maxNodes: 5000, shorten: { maxNodes: 50 } };
      const pars = [0, 1, 2, 3].map(
        (i) => generateWinnableDeal(pack, t1, i === 0 ? seed : `${seed}/${i}`, { maxNodes: 5000, shorten: { maxNodes: 50 } }).par,
      );
      const got = generateToughDeal(pack, t1, seed, opts);
      expect(got.par).toBeLessThanOrEqual(Math.min(...pars) * 1.5);
      expect(pars).toContain(got.par);
    }
  });

  it('with one candidate equals generateWinnableDeal, and honours mods', () => {
    const one = generateToughDeal(pack, PRESETS.medium, 'one', { candidates: 1 });
    expect(one).toEqual(generateWinnableDeal(pack, PRESETS.medium, 'one'));
    const m = generateToughDeal(pack, t1, 'mods', { candidates: 2, mods: { decoys: 2, locks: [1] }, maxNodes: 5000 });
    expect(m.state.locks).toHaveLength(1);
    expect(Object.values(m.state.cards).filter((c) => c.kind === 'decoy')).toHaveLength(2);
  });
});
