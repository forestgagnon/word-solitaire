import { dealGame, type DealConfig, type GameState, type Move, type Pack } from '../game';
import { solve } from './solver';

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
    const state = dealGame(pack, config, seed);
    const result = solve(state, opts.maxNodes === undefined ? {} : { maxNodes: opts.maxNodes });
    if (result.status === 'solved') {
      return { state, seed, solution: result.moves, par: result.moves.length, attempts: attempt + 1 };
    }
  }
  throw new Error(`No winnable deal found for "${baseSeed}" in ${maxAttempts} attempts`);
}
