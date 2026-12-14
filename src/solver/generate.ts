import { countScored, dealGame, type DealConfig, type GameState, type Move, type Pack } from '../game';
import { solve } from './solver';
import { obviousPlayWins } from './obvious';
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
  /** Options for the par search (node budget is primary; time is a safety cap). */
  shorten?: ShortenOptions;
}

/**
 * Tries baseSeed, baseSeed-1, baseSeed-2, ... and returns the first deal the solver wins. With
 * config.rejectObvious, deals that playing the obvious move always wins are skipped too.
 */
export function generateWinnableDeal(
  pack: Pack,
  config: DealConfig,
  baseSeed: string,
  opts: GenerateOptions = {},
): WinnableDeal {
  const maxAttempts = opts.maxAttempts ?? 100;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const seed = attempt === 0 ? baseSeed : `${baseSeed}-${attempt}`;
    const state = dealGame(pack, config, seed);
    const result = solve(state, opts.maxNodes === undefined ? {} : { maxNodes: opts.maxNodes });
    if (result.status === 'solved') {
      if (config.rejectObvious && obviousPlayWins(state)) continue;
      const solution = shortestLine(state, result.moves, { stockCost: 0.01, ...opts.shorten });
      return { state, seed, solution, par: countScored(solution), attempts: attempt + 1 };
    }
  }
  throw new Error(`No winnable deal found for "${baseSeed}" in ${maxAttempts} attempts`);
}
