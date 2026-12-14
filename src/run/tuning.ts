import type { CurseId, Rarity, Tier } from './types';

/** Every number from the design doc, in one place. */
export const STEPS = 9;
export const BOSS_STEP = 8;
export const DOORS_PER_STEP = 3;
export const SHOP_STEPS = [4, 7];

export const DOOR_WEIGHTS = { battle: 45, elite: 20, shop: 12, campfire: 12, altar: 11 } as const;

export const START_HEARTS = 3;
export const BOSS_HEART_COST = 2;

export interface TierConfig {
  categories: number;
  words: [number, number];
  slots: number;
  columns: number;
  faceDown: number[];
  mult: number;
}

export const TIERS: Record<Tier, TierConfig> = {
  T1: { categories: 4, words: [3, 4], slots: 2, columns: 4, faceDown: [0, 1, 1, 2], mult: 2.4 },
  T2: { categories: 5, words: [4, 5], slots: 3, columns: 5, faceDown: [0, 1, 1, 2, 2], mult: 2.1 },
  T3: { categories: 6, words: [4, 5], slots: 3, columns: 5, faceDown: [0, 1, 2, 2, 3], mult: 1.9 },
  boss: { categories: 7, words: [4, 6], slots: 3, columns: 6, faceDown: [1, 1, 2, 2, 3, 3], mult: 1.8 },
};

export function tierForStep(step: number): Tier {
  if (step <= 2) return 'T1';
  if (step <= 5) return 'T2';
  if (step <= 7) return 'T3';
  return 'boss';
}

export const BASE_DRAW_COUNT = 3;
export const MIN_WORDS = 3;

export const STAMINA_BUDGET = 6;
export const SHORT_FUSE_MULT = 0.85;
export const STINGY_RECYCLES = 2;
export const DECOYS_CURSE = 2;
export const HOARDER_DECOYS = 3;
export const CHAINS_LOCK_UNTIL = [1];
export const WARDEN_LOCK_UNTIL = [1, 2];

export const BASE_UNDOS = 3;
export const REWIND_UNDOS = 2;
export const COMBO_STEP = 3;
export const OVERDRIVE_COMBO_STEP = 2;
export const COMBO_BONUS = 0.5;

export const XP_WORD = 1;
export const XP_CATEGORY = 4;
export const XP_WIN = { battle: 3, elite: 6, boss: 10 } as const;
export const WISDOM_BONUS = 0.2;
export function xpToNext(level: number): number {
  return 4 + 3 * level;
}

export const GOLD_CATEGORY = 3;
export const GOLD_WIN = { battle: 5, elite: 10, boss: 25 } as const;
export const GOLD_LEFTOVER_DIV = 3;
export const GREED_BONUS = 0.25;
export const SKIP_GOLD = 5;
export const MAGNET_REFUND = 3;

export const RARITY_WEIGHT: Record<Rarity, number> = { common: 60, rare: 28, epic: 10, legendary: 2 };
export const PRICE: Record<Rarity, number> = { common: 15, rare: 25, epic: 40, legendary: 60 };
export const HEAL_PRICE = 12;
export const CLEANSE_PRICE = 25;
export const SHOP_REROLL_PRICE = 5;
export const SHOP_STOCK = 4;
export const OFFER_SIZE = 3;

export const CHEST_ROLLS: { levels: number; weight: number }[] = [
  { levels: 1, weight: 70 },
  { levels: 3, weight: 25 },
  { levels: 5, weight: 5 },
];

export const RUNE_XP = { runeLong: 2, runeShort: 1, runeEcho: 3 } as const;
export const RUNE_GOLD = { runeDouble: 1, runeSpace: 3 } as const;
export const RUNE_COMBO = 1;
export const RUNE_REFUND = 1;
export const LONG_LETTERS = 8;
export const SHORT_LETTERS = 4;
export const VOWEL_COUNT = 4;

export const BUDGET_LOW = 0.25;

export const SCORE = { perFloor: 100, perLevel: 20, bossBonus: 500 };

export const CURSE_ORDER: CurseId[] = ['chains', 'decoys', 'shortFuse', 'stingy', 'crowded', 'fog'];
