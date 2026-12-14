import type { Difficulty } from './settings';
import type { StorageLike } from './storage';

export interface DifficultyStats {
  played: number;
  won: number;
  bestMoves: number | null;
}

export interface Stats {
  byDifficulty: Record<Difficulty, DifficultyStats>;
  dailyResults: Record<string, number>;
  hintsUsed: number;
}

export const STATS_KEY = 'ws:v1:stats';
const LEVELS: Difficulty[] = ['easy', 'medium', 'hard'];

export function emptyStats(): Stats {
  return {
    byDifficulty: {
      easy: { played: 0, won: 0, bestMoves: null },
      medium: { played: 0, won: 0, bestMoves: null },
      hard: { played: 0, won: 0, bestMoves: null },
    },
    dailyResults: {},
    hintsUsed: 0,
  };
}

function level(s: Stats, d: Difficulty, f: (x: DifficultyStats) => DifficultyStats): Stats {
  return { ...s, byDifficulty: { ...s.byDifficulty, [d]: f(s.byDifficulty[d]) } };
}

export function recordPlayed(s: Stats, d: Difficulty): Stats {
  return level(s, d, (x) => ({ ...x, played: x.played + 1 }));
}

export function recordWon(s: Stats, d: Difficulty, moves: number): Stats {
  return level(s, d, (x) => ({
    ...x,
    won: x.won + 1,
    bestMoves: x.bestMoves === null ? moves : Math.min(x.bestMoves, moves),
  }));
}

export function recordDaily(s: Stats, key: string, moves: number): Stats {
  const prev = s.dailyResults[key];
  if (prev !== undefined && prev <= moves) return s;
  return { ...s, dailyResults: { ...s.dailyResults, [key]: moves } };
}

export function addHints(s: Stats, n: number): Stats {
  return n <= 0 ? s : { ...s, hintsUsed: s.hintsUsed + n };
}

export function winPercent(x: DifficultyStats): number {
  return x.played === 0 ? 0 : Math.round((100 * x.won) / x.played);
}

export function dailySolvedCount(s: Stats): number {
  return Object.keys(s.dailyResults).length;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);

export function loadStats(storage: StorageLike): Stats {
  const out = emptyStats();
  try {
    const raw = storage.getItem(STATS_KEY);
    if (!raw) return out;
    const v = JSON.parse(raw) as Record<string, any> | null;
    if (v === null || typeof v !== 'object') return out;
    for (const d of LEVELS) {
      const x = v.byDifficulty?.[d];
      if (x && typeof x === 'object') {
        out.byDifficulty[d] = { played: num(x.played) ?? 0, won: num(x.won) ?? 0, bestMoves: num(x.bestMoves) };
      }
    }
    if (v.dailyResults && typeof v.dailyResults === 'object') {
      for (const [k, m] of Object.entries(v.dailyResults)) {
        const n = num(m);
        if (n !== null) out.dailyResults[k] = n;
      }
    }
    out.hintsUsed = num(v.hintsUsed) ?? 0;
  } catch {
    // defaults
  }
  return out;
}

export function saveStats(storage: StorageLike, stats: Stats): void {
  try {
    storage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}
