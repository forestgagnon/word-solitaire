import { describe, expect, it } from 'vitest';
import { PRESETS, applyMove, isWon } from '../../src/game';
import { createSolverClient, generateWinnableDeal, hint } from '../../src/solver';
import { loadCorePack } from '../game/helpers';
import { buried } from './fixtures';

describe('generateWinnableDeal', () => {
  const pack = loadCorePack();
  for (const name of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
    it(`is deterministic and replays to a win (${name})`, () => {
      for (const base of ['g1', 'g2', 'g3']) {
        const a = generateWinnableDeal(pack, PRESETS[name], base);
        const b = generateWinnableDeal(pack, PRESETS[name], base);
        expect(b).toEqual(a);
        expect(a.par).toBe(a.solution.length);
        expect(a.seed.startsWith(base)).toBe(true);
        expect(isWon(a.solution.reduce((s, m) => applyMove(s, m), a.state))).toBe(true);
      }
    });
  }

  it('throws when no attempt succeeds', () => {
    expect(() => generateWinnableDeal(pack, PRESETS.hard, 'x', { maxAttempts: 2, maxNodes: 1 })).toThrow();
  });
});

describe('hint', () => {
  it('returns a legal, sure move on a winnable deal', () => {
    const d = generateWinnableDeal(loadCorePack(), PRESETS.medium, 'h1');
    const h = hint(d.state);
    expect(h.kind).toBe('move');
    if (h.kind === 'move') {
      expect(h.sure).toBe(true);
      expect(() => applyMove(d.state, h.move)).not.toThrow();
    }
  });

  it('says stuck on an unsolvable state', () => {
    expect(hint(buried()).kind).toBe('stuck');
  });

  it('falls back to a legal move when the budget runs out', () => {
    const d = generateWinnableDeal(loadCorePack(), PRESETS.hard, 'h2');
    const h = hint(d.state, { maxNodes: 1 });
    expect(h.kind).toBe('move');
    if (h.kind === 'move') {
      expect(h.sure).toBe(false);
      expect(() => applyMove(d.state, h.move)).not.toThrow();
    }
  });
});

describe('solver client (direct mode)', () => {
  it('resolves solve, hint and generate', async () => {
    const client = createSolverClient();
    const pack = loadCorePack();
    const d = await client.generate(pack, PRESETS.easy, 'c1');
    expect(d.par).toBeGreaterThan(0);
    const r = await client.solve(d.state);
    expect(r.status).toBe('solved');
    const h = await client.hint(d.state);
    expect(h.kind).toBe('move');
    client.dispose();
  });

  it('resolves tough requests', async () => {
    const client = createSolverClient();
    const d = await client.tough(loadCorePack(), PRESETS.easy, 'c2', { candidates: 2 });
    expect(d.par).toBeGreaterThan(0);
    client.dispose();
  });

  it('rejects on errors', async () => {
    const client = createSolverClient();
    await expect(client.generate(loadCorePack(), PRESETS.hard, 'x', { maxAttempts: 1, maxNodes: 1 })).rejects.toThrow();
  });
});
