import { readFileSync } from 'node:fs';
import type { Card, CardId, Column, GameState, Pack, Slot } from '../../src/game';

export function loadCorePack(): Pack {
  const url = new URL('../../content/packs/core.json', import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as Pack;
}

export function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value as object)) deepFreeze(v);
  }
  return value;
}

/** Card spec: "A" = category card of category a (lowercase id), "a:x" = word x of category a. */
export function cardId(spec: string): CardId {
  return spec.startsWith('C:') ? `c:${spec.slice(2)}` : `w:${spec}`;
}

export interface MakeStateInput {
  categories?: Record<string, number>; // id -> wordCount (also defines cards for all of them)
  words?: Record<string, string[]>; // optional explicit word lists
  stock?: string[];
  waste?: string[];
  columns?: { down?: string[]; up?: string[] }[];
  slots?: { categoryId: string | null; words?: string[] }[];
  completed?: string[];
  drawCount?: 1 | 3;
}

/**
 * Builds a small hand-made state. Card specs: "C:birds" is the category card,
 * "birds:heron" is a word card. Every spec used must belong to a declared category.
 */
export function makeState(input: MakeStateInput = {}): GameState {
  const catCounts = input.categories ?? { a: 3, b: 3 };
  const cards: Record<CardId, Card> = {};
  const categories: GameState['categories'] = {};
  for (const [id, wordCount] of Object.entries(catCounts)) {
    categories[id] = { id, name: id.toUpperCase(), wordCount };
    cards[`c:${id}`] = { id: `c:${id}`, kind: 'category', categoryId: id, text: id.toUpperCase() };
    const words = input.words?.[id] ?? Array.from({ length: wordCount }, (_, i) => `${id}${i + 1}`);
    for (const w of words) {
      cards[`w:${id}:${w}`] = { id: `w:${id}:${w}`, kind: 'word', categoryId: id, text: w };
    }
  }
  const ids = (specs: string[] = []) => specs.map(cardId);
  const columns: Column[] = (input.columns ?? [{}, {}, {}]).map((c) => ({
    down: ids(c.down),
    up: ids(c.up),
  }));
  const slots: Slot[] = (input.slots ?? [{ categoryId: null }, { categoryId: null }]).map((s) => ({
    categoryId: s.categoryId,
    words: ids(s.words),
  }));
  return {
    seed: 'test',
    config: {
      categories: Object.keys(catCounts).length,
      wordsPerCategory: [1, 9],
      slots: slots.length,
      columns: columns.length,
      faceDown: columns.map((c) => c.down.length),
      drawCount: input.drawCount ?? 1,
    },
    categories,
    categoryOrder: Object.keys(catCounts),
    cards,
    stock: ids(input.stock),
    waste: ids(input.waste),
    columns,
    slots,
    completed: input.completed ?? [],
    moves: 0,
  };
}

/** Total cards: stock + waste + columns + slot words + one per open slot + completed categories. */
export function countCards(state: GameState): number {
  let n = state.stock.length + state.waste.length;
  for (const c of state.columns) n += c.down.length + c.up.length;
  for (const s of state.slots) n += s.words.length + (s.categoryId === null ? 0 : 1);
  for (const id of state.completed) n += 1 + state.categories[id]!.wordCount;
  return n;
}
