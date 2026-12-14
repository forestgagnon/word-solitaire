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
