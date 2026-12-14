import type { CurseId, Rarity, Tier } from './types';

/** Every number from the design docs (R0, R4), in one place. */
export const STEPS = 7;
export const BOSS_STEP = 6;
export const DOORS_PER_STEP = 3;
export const SHOP_STEPS = [3, 5];

export const DOOR_WEIGHTS = { battle: 45, elite: 20, shop: 12, campfire: 12, altar: 11 } as const;

export const START_HEARTS = 3;
export const BOSS_HEART_COST = 2;

/** Shared fuel: one move pool for the run. */
export const START_FUEL = 10;
export const BURN_FUEL = 20;
export const FUEL_LOW = 15;
export const RESERVE_NOW = 12;
export const RESERVE_PER_FLOOR = 3;
export const PERFECT_GOLD = 5;
export const UNDER_GRANT_GOLD = 2;

export interface TierConfig {
  categories: number;
  words: [number, number];
  slots: number;
  columns: number;
  faceDown: number[];
  /** Grant = ceil(par * mult). */
  mult: number;
  /** Solver-checked deals compared per floor. */
  candidates: number;
  /**
   * Largest par that counts for the grant. The shortening search sometimes gives up on a big
   * deal and returns a raw line several times longer than a real one; this keeps such a
   * deal from handing out hundreds of fuel.
   */
  parCap: number;
}

export const TIERS: Record<Tier, TierConfig> = {
  T1: { categories: 6, words: [4, 5], slots: 3, columns: 5, faceDown: [0, 1, 2, 2, 3], mult: 1.3, candidates: 2, parCap: 80 },
  T2: { categories: 7, words: [4, 6], slots: 3, columns: 6, faceDown: [1, 1, 2, 2, 3, 3], mult: 1.25, candidates: 3, parCap: 100 },
  T3: { categories: 8, words: [5, 6], slots: 4, columns: 6, faceDown: [1, 2, 2, 3, 3, 4], mult: 1.2, candidates: 4, parCap: 115 },
  boss: { categories: 8, words: [5, 7], slots: 3, columns: 7, faceDown: [1, 2, 2, 3, 3, 4, 4], mult: 1.15, candidates: 5, parCap: 125 },
};

export function tierForStep(step: number): Tier {
  if (step <= 1) return 'T1';
  if (step <= 3) return 'T2';
  if (step <= 5) return 'T3';
  return 'boss';
}

export const BASE_DRAW_COUNT = 3;
export const MIN_WORDS = 3;

export const SHORT_FUSE_MULT = 0.85;
export const STINGY_RECYCLES = 2;
export const DECOYS_CURSE = 2;
export const HOARDER_DECOYS = 3;
export const CHAINS_LOCK_UNTIL = [1];
export const WARDEN_LOCK_UNTIL = [1, 2];

export const BASE_UNDOS = 1;
export const REWIND_UNDOS = 1;
export const DEEP_POCKET_RUN = 3;
export const COMBO_STEP = 3;
export const OVERDRIVE_COMBO_STEP = 2;
export const COMBO_BONUS = 0.5;

export const XP_WORD = 1;
export const XP_CATEGORY = 4;
export const XP_WIN = { battle: 3, elite: 6, boss: 10 } as const;
export const WISDOM_BONUS = 0.2;
export function xpToNext(level: number): number {
  return 20 + 10 * level;
}

export const GOLD_CATEGORY = 3;
export const GOLD_WIN = { battle: 5, elite: 10, boss: 25 } as const;
export const GREED_BONUS = 0.25;
export const SKIP_GOLD = 5;
export const MAGNET_REFUND = 2;

export const RARITY_WEIGHT: Record<Rarity, number> = { common: 60, rare: 28, epic: 10, legendary: 2 };
export const PRICE: Record<Rarity, number> = { common: 20, rare: 32, epic: 50, legendary: 75 };
export const HEAL_PRICE = 15;
export const CLEANSE_PRICE = 30;
export const SHOP_REROLL_PRICE = 5;
export const SHOP_STOCK = 4;
/** Offers per shop drawn from the rule-bending powers when any are available. */
export const SHOP_POWER_OFFERS = 2;
export const OFFER_SIZE = 3;

export const CHEST_ROLLS: { levels: number; weight: number }[] = [
  { levels: 1, weight: 70 },
  { levels: 3, weight: 25 },
  { levels: 5, weight: 5 },
];

export const RUNE_XP = { runeLong: 2, runeEcho: 3 } as const;
export const RUNE_GOLD = { runeDouble: 1, runeSpace: 3 } as const;
export const RUNE_COMBO = 1;
export const RUNE_REFUND = 1;
export const LONG_LETTERS = 8;
export const SHORT_LETTERS = 4;
export const VOWEL_COUNT = 4;

export const SCORE = { perFloor: 100, perLevel: 20, bossBonus: 500 };

export const CURSE_ORDER: CurseId[] = ['chains', 'decoys', 'shortFuse', 'stingy', 'crowded', 'fog'];
