import { dealGame, type DealConfig, type DealMods, type GameState, type Move, type Pack } from '../game';
import { solve } from './solver';
import { shortestLine, type ShortenOptions } from './shorten';

export interface WinnableDeal {
  state: GameState;
  seed: string;
  solution: Move[];
  par: number;
  attempts: number;
}

export interface GenerateOptions {
  maxAttempts?: number;
  maxNodes?: number;
  /** Deal modifiers (decoys, locks, recycle limit), passed to dealGame. */
  mods?: DealMods;
  /** Options for the par search (node budget is primary; time is a safety cap). */
  shorten?: ShortenOptions;
}

/** Tries baseSeed, baseSeed-1, baseSeed-2, ... and returns the first deal the solver wins. */
export function generateWinnableDeal(
  pack: Pack,
  config: DealConfig,
  baseSeed: string,
  opts: GenerateOptions = {},
): WinnableDeal {
  const maxAttempts = opts.maxAttempts ?? 50;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const seed = attempt === 0 ? baseSeed : `${baseSeed}-${attempt}`;
    const state = dealGame(pack, config, seed, opts.mods);
    const result = solve(state, opts.maxNodes === undefined ? {} : { maxNodes: opts.maxNodes });
    if (result.status === 'solved') {
      const solution = shortestLine(state, result.moves, opts.shorten);
      return { state, seed, solution, par: solution.length, attempts: attempt + 1 };
    }
  }
  throw new Error(`No winnable deal found for "${baseSeed}" in ${maxAttempts} attempts`);
}

export interface ToughOptions {
  /** Number of candidate deals to compare (at least 1). */
  candidates: number;
  mods?: DealMods;
  maxNodes?: number;
  maxAttempts?: number;
  shorten?: ShortenOptions;
}

/** Candidates with a par above this multiple of the lowest candidate par are dropped. */
export const TOUGH_PAR_SPREAD = 1.5;

/**
 * Generates `candidates` winnable deals from seeds `seed`, `seed/1`, `seed/2`, ...
 * and returns the one with the highest par (the first of equals) among those whose par is
 * at most 1.5x the lowest candidate par. Deterministic.
 */
export function generateToughDeal(
  pack: Pack,
  config: DealConfig,
  seed: string,
  opts: ToughOptions,
): WinnableDeal {
  const n = Math.max(1, Math.floor(opts.candidates));
  const gen: GenerateOptions = {};
  if (opts.mods !== undefined) gen.mods = opts.mods;
  if (opts.maxNodes !== undefined) gen.maxNodes = opts.maxNodes;
  if (opts.maxAttempts !== undefined) gen.maxAttempts = opts.maxAttempts;
  if (opts.shorten !== undefined) gen.shorten = opts.shorten;
  const deals: WinnableDeal[] = [];
  for (let i = 0; i < n; i++) {
    deals.push(generateWinnableDeal(pack, config, i === 0 ? seed : `${seed}/${i}`, gen));
  }
  // A par far above the others means the par search gave up and left a raw solver line.
  const lowest = Math.min(...deals.map((d) => d.par));
  const sane = deals.filter((d) => d.par <= lowest * TOUGH_PAR_SPREAD);
  let best = sane[0] as WinnableDeal;
  for (const d of sane) if (d.par > best.par) best = d;
  return best;
}
