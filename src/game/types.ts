export type CategoryId = string;
export type CardId = string;

export interface Card {
  id: CardId; // unique within a deal, e.g. "c:birds" or "w:birds:heron"
  kind: 'category' | 'word' | 'decoy';
  categoryId: CategoryId;
  text: string; // category name for category cards, the word for word and decoy cards
}

export interface CategoryInDeal {
  id: CategoryId;
  name: string;
  wordCount: number; // number of word cards of this category in this deal
}

export interface Column {
  down: CardId[]; // face-down, index 0 = bottom
  up: CardId[]; // face-up, index 0 = lowest face-up card, last = top
}

export interface Slot {
  categoryId: CategoryId | null; // null = empty slot
  words: CardId[]; // word cards placed, in order
}

export interface DealConfig {
  categories: number;
  wordsPerCategory: [min: number, max: number]; // inclusive
  slots: number; // 1 <= slots <= categories
  columns: number;
  faceDown: number[]; // face-down cards per column; length === columns
  drawCount: 1 | 2 | 3;
}

export interface GameState {
  seed: string;
  config: DealConfig;
  categories: Record<CategoryId, CategoryInDeal>;
  categoryOrder: CategoryId[];
  cards: Record<CardId, Card>;
  stock: CardId[]; // last element = top (next to draw)
  waste: CardId[]; // last element = top (playable)
  columns: Column[];
  slots: Slot[];
  completed: CategoryId[]; // in completion order
  moves: number; // applied moves (draws and recycles included)
  pit: CardId[]; // decoys sent to the pit
  recycles: number; // recycles applied so far
  maxRecycles: number | null; // null = unlimited
  /** A lock is active while fewer than `until` categories are completed. */
  locks: { column: number; until: number }[];
  /**
   * Pocket cells added by upgrades. Each cell is a list of cards (a run, base first);
   * an empty list is an empty cell. Without upgrades there are none.
   */
  pockets: CardId[][];
  /** Longest run an empty pocket accepts (1, or 3 with Deep Pockets). */
  pocketRun: number;
}

export type PileRef =
  | { pile: 'waste' }
  | { pile: 'column'; index: number }
  | { pile: 'slot'; index: number }
  | { pile: 'pit' } // destination only
  | { pile: 'pocket'; index: number }; // source, and destination when empty

export type Move =
  | { type: 'draw' }
  | { type: 'recycle' }
  | { type: 'move'; from: PileRef; to: PileRef; count: number };
