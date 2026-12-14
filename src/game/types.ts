export type CategoryId = string;
export type CardId = string;

export interface Card {
  id: CardId; // unique within a deal, e.g. "c:birds" or "w:birds:heron"
  kind: 'category' | 'word';
  categoryId: CategoryId;
  text: string; // category name for category cards, the word for word cards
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
  drawCount: 1 | 3;
  maxRecycles?: number; // times the waste may be turned back into the stock; undefined = unlimited
  columnRuns?: boolean; // false = only one card at a time moves onto a non-empty column
  rejectObvious?: boolean; // generator skips deals that playing the obvious move always wins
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
  recycles?: number; // times the waste has been turned over
  stockTurns?: number; // draws and recycles; these do not count toward the score
}

export type PileRef =
  | { pile: 'waste' }
  | { pile: 'column'; index: number }
  | { pile: 'slot'; index: number };

export type Move =
  | { type: 'draw' }
  | { type: 'recycle' }
  | { type: 'move'; from: PileRef; to: PileRef; count: number };
