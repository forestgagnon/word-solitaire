import { normalizeWord, type Pack, type PackCategory } from './content';
import { createRng, pickN, randInt, shuffle } from './rng';
import type {
  Card,
  CardId,
  CategoryId,
  CategoryInDeal,
  Column,
  DealConfig,
  GameState,
  Slot,
} from './types';

/** Optional deal modifiers. All choices come from a second rng, so the base deal is unchanged. */
export interface DealMods {
  /** Number of decoy cards shuffled into the deck. */
  decoys?: number;
  /** One lock per entry (the `until` value), each on a distinct column. At least one column stays unlocked. */
  locks?: number[];
  /** Recycle limit; null or missing = unlimited. */
  maxRecycles?: number | null;
}

export const PRESETS = {
  easy: { categories: 4, wordsPerCategory: [4, 5], slots: 4, columns: 4, faceDown: [0, 1, 1, 2], drawCount: 1 },
  medium: { categories: 6, wordsPerCategory: [4, 6], slots: 4, columns: 5, faceDown: [0, 1, 2, 2, 3], drawCount: 1 },
  hard: { categories: 8, wordsPerCategory: [5, 7], slots: 4, columns: 6, faceDown: [1, 2, 2, 3, 3, 4], drawCount: 1 },
} satisfies Record<string, DealConfig>;

/** The one mode: hard layout, turning three cards at a time. */
export const GAME_CONFIG: DealConfig = {
  ...PRESETS.hard,
  wordsPerCategory: [...PRESETS.hard.wordsPerCategory] as [number, number],
  faceDown: [...PRESETS.hard.faceDown],
  drawCount: 3,
};

export type PresetName = keyof typeof PRESETS;

/** Returns a list of problems; empty if the config is valid. */
export function validateConfig(config: DealConfig): string[] {
  const problems: string[] = [];
  if (config.drawCount !== 1 && config.drawCount !== 2 && config.drawCount !== 3) {
    problems.push('drawCount must be 1, 2 or 3');
  }
  if (!Number.isInteger(config.categories) || config.categories < 2) {
    problems.push('categories must be at least 2');
  }
  if (!Number.isInteger(config.slots) || config.slots < 1 || config.slots > config.categories) {
    problems.push('slots must be between 1 and categories');
  }
  if (!Number.isInteger(config.columns) || config.columns < 1) {
    problems.push('columns must be at least 1');
  }
  if (config.faceDown.length !== config.columns) {
    problems.push('faceDown length must equal columns');
  }
  if (config.faceDown.some((n) => !Number.isInteger(n) || n < 0)) {
    problems.push('faceDown entries must be non-negative integers');
  }
  const [min, max] = config.wordsPerCategory;
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || min > max) {
    problems.push('wordsPerCategory must satisfy 1 <= min <= max');
  }
  return problems;
}

function chooseCategories(pack: Pack, config: DealConfig, rng: () => number): PackCategory[] {
  const chosen: PackCategory[] = [];
  const usedWords = new Set<string>();
  for (const cat of shuffle(rng, pack.categories)) {
    if (chosen.length >= config.categories) break;
    const clashes = chosen.some(
      (other) =>
        (other.excludeWith ?? []).includes(cat.id) || (cat.excludeWith ?? []).includes(other.id),
    );
    if (clashes) continue;
    const words = cat.words.map(normalizeWord);
    if (words.some((w) => usedWords.has(w))) continue;
    chosen.push(cat);
    for (const w of words) usedWords.add(w);
  }
  if (chosen.length < config.categories) {
    throw new Error(
      `Pack "${pack.id}" cannot supply ${config.categories} compatible categories (found ${chosen.length})`,
    );
  }
  return chosen;
}

/** Words from categories outside the deal that clash with nothing dealt. */
function chooseDecoys(
  pack: Pack,
  chosen: readonly PackCategory[],
  dealtWords: ReadonlySet<string>,
  count: number,
  rng: () => number,
): Card[] {
  const inDeal = new Set(chosen.map((c) => c.id));
  const pool: string[] = [];
  const seen = new Set<string>(dealtWords);
  for (const cat of pack.categories) {
    if (inDeal.has(cat.id)) continue;
    const clashes = chosen.some(
      (other) =>
        (other.excludeWith ?? []).includes(cat.id) || (cat.excludeWith ?? []).includes(other.id),
    );
    if (clashes) continue;
    for (const raw of cat.words) {
      const w = raw.trim();
      const norm = normalizeWord(w);
      if (seen.has(norm)) continue;
      seen.add(norm);
      pool.push(w);
    }
  }
  return pickN(rng, pool, count).map((text, n) => ({
    id: `d:${n}:${normalizeWord(text)}`,
    kind: 'decoy' as const,
    categoryId: `decoy:${n}`,
    text,
  }));
}

export function dealGame(pack: Pack, config: DealConfig, seed: string, mods: DealMods = {}): GameState {
  const problems = validateConfig(config);
  if (problems.length > 0) throw new Error(`Invalid deal config: ${problems.join('; ')}`);

  const rng = createRng(seed);
  const chosen = chooseCategories(pack, config, rng);

  const cards: Record<CardId, Card> = {};
  const categories: Record<CategoryId, CategoryInDeal> = {};
  const categoryOrder: CategoryId[] = [];
  const deck: CardId[] = [];

  for (const cat of chosen) {
    const [min, max] = config.wordsPerCategory;
    const n = Math.min(randInt(rng, min, max), cat.words.length);
    const words = pickN(rng, cat.words.map((w) => w.trim()), n);
    categories[cat.id] = { id: cat.id, name: cat.name, wordCount: words.length };
    categoryOrder.push(cat.id);
    const catId = `c:${cat.id}`;
    cards[catId] = { id: catId, kind: 'category', categoryId: cat.id, text: cat.name };
    deck.push(catId);
    for (const word of words) {
      const id = `w:${cat.id}:${normalizeWord(word)}`;
      cards[id] = { id, kind: 'word', categoryId: cat.id, text: word };
      deck.push(id);
    }
  }

  const dealtWords = new Set<string>();
  for (const c of Object.values(cards)) if (c.kind === 'word') dealtWords.add(normalizeWord(c.text));

  const modsRng = createRng(`${seed}:mods`);
  const shuffled = shuffle(rng, deck);
  const decoyCount = Math.max(0, Math.floor(mods.decoys ?? 0));
  if (decoyCount > 0) {
    for (const decoy of chooseDecoys(pack, chosen, dealtWords, decoyCount, modsRng)) {
      cards[decoy.id] = decoy;
      shuffled.splice(randInt(modsRng, 0, shuffled.length), 0, decoy.id);
    }
  }
  let next = 0;
  const take = (): CardId => {
    const id = shuffled[next++];
    if (id === undefined) throw new Error('Not enough cards to deal the tableau');
    return id;
  };

  const columns: Column[] = config.faceDown.map((downCount) => {
    const down: CardId[] = [];
    for (let k = 0; k < downCount; k++) down.push(take());
    return { down, up: [take()] };
  });

  // Locks: distinct columns, never all of them (every column starts with a card).
  const lockUntils = (mods.locks ?? []).slice(0, Math.max(0, config.columns - 1));
  const lockColumns = pickN(
    modsRng,
    columns.map((_, i) => i),
    lockUntils.length,
  );
  const locks = lockUntils.map((until, i) => ({ column: lockColumns[i] as number, until }));

  const slots: Slot[] = Array.from({ length: config.slots }, () => ({
    categoryId: null,
    words: [],
  }));

  return {
    seed,
    config: { ...config, wordsPerCategory: [...config.wordsPerCategory], faceDown: [...config.faceDown] },
    categories,
    categoryOrder,
    cards,
    stock: shuffled.slice(next),
    waste: [],
    columns,
    slots,
    completed: [],
    moves: 0,
    pit: [],
    recycles: 0,
    maxRecycles: mods.maxRecycles ?? null,
    locks,
    pockets: [],
    pocketRun: 1,
  };
}
