import { describe, expect, it } from 'vitest';
import {
  addHints,
  emptyStats,
  loadStats,
  recordDaily,
  recordPlayed,
  recordWon,
  saveStats,
  winPercent,
} from '../../src/ui/stats';

function fake() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('stats', () => {
  it('counts played and won per difficulty', () => {
    let s = emptyStats();
    s = recordPlayed(s, 'medium');
    s = recordPlayed(s, 'medium');
    s = recordWon(s, 'medium', 70);
    expect(s.byDifficulty.medium).toEqual({ played: 2, won: 1, bestMoves: 70 });
    expect(s.byDifficulty.easy.played).toBe(0);
    expect(winPercent(s.byDifficulty.medium)).toBe(50);
    expect(winPercent(s.byDifficulty.hard)).toBe(0);
  });

  it('keeps the minimum best moves and the best daily result', () => {
    let s = recordWon(recordWon(emptyStats(), 'easy', 40), 'easy', 55);
    expect(s.byDifficulty.easy.bestMoves).toBe(40);
    s = recordWon(s, 'easy', 33);
    expect(s.byDifficulty.easy.bestMoves).toBe(33);
    s = recordDaily(s, '2026-12-14', 80);
    s = recordDaily(s, '2026-12-14', 90);
    expect(s.dailyResults['2026-12-14']).toBe(80);
    s = recordDaily(s, '2026-12-14', 70);
    expect(s.dailyResults['2026-12-14']).toBe(70);
  });

  it('round-trips, tolerates corrupt data, and resets', () => {
    const st = fake();
    const s = addHints(recordPlayed(emptyStats(), 'hard'), 3);
    saveStats(st, s);
    expect(loadStats(st)).toEqual(s);
    st.setItem('ws:v1:stats', '{oops');
    expect(loadStats(st)).toEqual(emptyStats());
    expect(emptyStats().hintsUsed).toBe(0);
  });
});
