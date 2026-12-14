import type { StorageLike } from './storage';

export interface Stats {
  played: number;
  won: number;
  bestMoves: number | null;
  dailyResults: Record<string, number>;
  hintsUsed: number;
  parOrBetter: number; // wins at or under par
  bestVsPar: number | null; // lowest (moves - par) over all wins with a par
}

// The /hard experiment shares an origin with the main game, so it keeps its own keys.
export const STATS_KEY = 'wsh:v1:stats';

export function emptyStats(): Stats {
  return { played: 0, won: 0, bestMoves: null, dailyResults: {}, hintsUsed: 0, parOrBetter: 0, bestVsPar: null };
}

export function recordPlayed(s: Stats): Stats {
  return { ...s, played: s.played + 1 };
}

export function recordWon(s: Stats, moves: number, par: number | null = null): Stats {
  const vs = par === null ? null : moves - par;
  return {
    ...s,
    won: s.won + 1,
    bestMoves: s.bestMoves === null ? moves : Math.min(s.bestMoves, moves),
    parOrBetter: s.parOrBetter + (vs !== null && vs <= 0 ? 1 : 0),
    bestVsPar: vs === null ? s.bestVsPar : s.bestVsPar === null ? vs : Math.min(s.bestVsPar, vs),
  };
}

export function recordDaily(s: Stats, key: string, moves: number): Stats {
  const prev = s.dailyResults[key];
  if (prev !== undefined && prev <= moves) return s;
  return { ...s, dailyResults: { ...s.dailyResults, [key]: moves } };
}

export function addHints(s: Stats, n: number): Stats {
  return n <= 0 ? s : { ...s, hintsUsed: s.hintsUsed + n };
}

export function winPercent(x: { played: number; won: number }): number {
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
    out.played = num(v.played) ?? 0;
    out.won = num(v.won) ?? 0;
    out.bestMoves = num(v.bestMoves);
    // Older saves kept one set per difficulty: sum played/won, take the lowest best.
    if (v.byDifficulty && typeof v.byDifficulty === 'object') {
      for (const x of Object.values(v.byDifficulty as Record<string, any>)) {
        if (!x || typeof x !== 'object') continue;
        out.played += num(x.played) ?? 0;
        out.won += num(x.won) ?? 0;
        const b = num(x.bestMoves);
        if (b !== null) out.bestMoves = out.bestMoves === null ? b : Math.min(out.bestMoves, b);
      }
    }
    if (v.dailyResults && typeof v.dailyResults === 'object') {
      for (const [k, m] of Object.entries(v.dailyResults)) {
        const n = num(m);
        if (n !== null) out.dailyResults[k] = n;
      }
    }
    out.hintsUsed = num(v.hintsUsed) ?? 0;
    out.parOrBetter = num(v.parOrBetter) ?? 0;
    out.bestVsPar = typeof v.bestVsPar === 'number' && Number.isFinite(v.bestVsPar) ? v.bestVsPar : null;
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
