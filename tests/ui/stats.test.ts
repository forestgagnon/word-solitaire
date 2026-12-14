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
  it('counts played and won', () => {
    let s = emptyStats();
    s = recordPlayed(s);
    s = recordPlayed(s);
    s = recordWon(s, 70);
    expect(s).toMatchObject({ played: 2, won: 1, bestMoves: 70 });
    expect(winPercent(s)).toBe(50);
    expect(winPercent(emptyStats())).toBe(0);
  });

  it('keeps the minimum best moves and the best daily result', () => {
    let s = recordWon(recordWon(emptyStats(), 40), 55);
    expect(s.bestMoves).toBe(40);
    s = recordWon(s, 33);
    expect(s.bestMoves).toBe(33);
    s = recordDaily(s, '2026-12-14', 80);
    s = recordDaily(s, '2026-12-14', 90);
    expect(s.dailyResults['2026-12-14']).toBe(80);
    s = recordDaily(s, '2026-12-14', 70);
    expect(s.dailyResults['2026-12-14']).toBe(70);
  });

  it('migrates per-difficulty stats by summing and taking the lowest best', () => {
    const st = fake();
    st.setItem(
      'wsh:v1:stats',
      JSON.stringify({
        byDifficulty: {
          easy: { played: 5, won: 4, bestMoves: 40 },
          medium: { played: 3, won: 1, bestMoves: 33 },
          hard: { played: 2, won: 0, bestMoves: null },
        },
        dailyResults: { '2026-12-01': 60 },
        hintsUsed: 7,
      }),
    );
    expect(loadStats(st)).toEqual({
      played: 10,
      won: 5,
      bestMoves: 33,
      dailyResults: { '2026-12-01': 60 },
      hintsUsed: 7,
      parOrBetter: 0,
      bestVsPar: null,
    });
  });

  it('round-trips, tolerates corrupt data, and resets', () => {
    const st = fake();
    const s = addHints(recordPlayed(emptyStats()), 3);
    saveStats(st, s);
    expect(loadStats(st)).toEqual(s);
    st.setItem('wsh:v1:stats', '{oops');
    expect(loadStats(st)).toEqual(emptyStats());
    expect(emptyStats().hintsUsed).toBe(0);
  });

  it('tracks wins against par', () => {
    let s = recordWon(emptyStats(), 50, 48);
    expect(s.parOrBetter).toBe(0);
    expect(s.bestVsPar).toBe(2);
    s = recordWon(s, 45, 48);
    expect(s.parOrBetter).toBe(1);
    expect(s.bestVsPar).toBe(-3);
    s = recordWon(s, 40, null);
    expect(s.parOrBetter).toBe(1);
    expect(s.bestVsPar).toBe(-3);
  });
});
