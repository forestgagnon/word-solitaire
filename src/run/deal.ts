import type { Pack } from '../game';
import { generateToughDeal, shortestLine, type WinnableDeal } from '../solver';
import { TIERS } from './tuning';
import type { PendingDeal } from './types';

export interface RepairedDeal {
  deal: WinnableDeal;
  /** The first deal's par was over the tier cap. */
  long: boolean;
  /** A longer search brought the line under the cap. */
  repaired: boolean;
  /** Extra deals dealt because the line stayed long. */
  redealt: number;
}

/**
 * A deal whose par is a real short line. The par search sometimes gives up on a big
 * deal and leaves a raw line several times longer than a good one, and picking the
 * highest par favours exactly those. The app guards the grant with `TIERS.parCap`;
 * the simulator and tests use this instead: search again with a larger budget, and
 * deal again (`seed~1`, `seed~2`, ...) if the line stays over the cap.
 */
export function dealWithRepair(
  pack: Pack,
  pending: Pick<PendingDeal, 'seed' | 'spec'>,
  opts: { maxNodes?: number; maxAttempts?: number } = {},
): RepairedDeal {
  const cap = TIERS[pending.spec.tier].parCap;
  let long = false;
  let redealt = 0;
  let deal: WinnableDeal | null = null;
  for (let tries = 0; tries < 4; tries++) {
    deal = generateToughDeal(pack, pending.spec.config, tries === 0 ? pending.seed : `${pending.seed}~${tries}`, {
      mods: pending.spec.mods,
      candidates: pending.spec.candidates,
      ...opts,
    });
    if (deal.par <= cap) return { deal, long, repaired: false, redealt };
    if (tries === 0) long = true;
    const line = shortestLine(deal.state, deal.solution, { maxNodes: 20_000, timeBudgetMs: 6_000 });
    if (line.length <= cap) return { deal: { ...deal, solution: line, par: line.length }, long, repaired: true, redealt };
    redealt++;
  }
  return { deal: deal as WinnableDeal, long, repaired: false, redealt: redealt - 1 };
}
