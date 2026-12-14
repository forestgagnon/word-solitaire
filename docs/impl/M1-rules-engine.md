# Milestone 1: Project scaffold and rules engine

Goal: a tested, UI-free TypeScript rules engine that can deal a seeded game, list and apply legal moves, undo, and detect a win. Plus the project scaffold that later milestones build on. No visual UI in this milestone beyond a placeholder page.

Read `PLAN.md` first for the game rules. This document is the source of truth where the two differ.

## 0. Ground rules

- The repo will be public. No secrets, tokens, personal names, emails, or private notes in code, comments, commits, or fixtures.
- Node 22, npm. Use current major versions: vite 8, vitest 4, typescript 5.x (whatever `npm i -D typescript` installs as latest 5.x or newer stable), preact 10, tsx 4.
- `"type": "module"` everywhere. Strict TypeScript.
- Game logic in `src/game/` must not import Preact, DOM types, or anything browser-only. It must run in Node (for tests, scripts and a future Web Worker).
- State is immutable: functions return new objects; never mutate an input. Tests should verify this (deep-freeze the input in a few tests).
- No new runtime dependencies beyond `preact`. Dev dependencies limited to: `vite`, `@preact/preset-vite`, `typescript`, `vitest`, `tsx`, `@types/node`.

## 1. Scaffold

Files:

```
package.json
tsconfig.json
vite.config.ts
index.html
src/main.tsx             # renders <h1>Word Solitaire</h1> and "coming soon"; nothing else
src/game/...             # see below
content/packs/core.json  # starter pack, see section 6
scripts/print-deal.ts
tests/game/*.test.ts
.gitignore               # node_modules, dist, coverage, .DS_Store, *.log
.github/workflows/ci.yml
```

`package.json` scripts:

| script | command |
| --- | --- |
| `dev` | `vite` |
| `build` | `tsc --noEmit && vite build` |
| `preview` | `vite preview` |
| `typecheck` | `tsc --noEmit` |
| `test` | `vitest run` |
| `test:watch` | `vitest` |
| `deal` | `tsx scripts/print-deal.ts` |

`vite.config.ts`: `@preact/preset-vite` plugin; `base: './'` so the build works under a GitHub Pages sub-path. Vitest config can live in the same file (`test: { include: ['tests/**/*.test.ts'] }`).

`tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes: false`, `module: ESNext`, `moduleResolution: Bundler`, `target: ES2022`, `jsx: react-jsx`, `jsxImportSource: preact`, `resolveJsonModule`, `isolatedModules`, `noEmit`, `lib: ["ES2022", "DOM"]`, include `src`, `tests`, `scripts`, `vite.config.ts`.

CI (`.github/workflows/ci.yml`): on push and pull_request; ubuntu-latest; `actions/checkout@v4`, `actions/setup-node@v4` with node 22 and npm cache; `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.

## 2. Module layout (`src/game/`)

```
types.ts      # all types below
rng.ts        # seeded PRNG + shuffle
content.ts    # pack types + validatePack
deal.ts       # dealGame
rules.ts      # canMove, applyMove, listLegalMoves, isWon
history.ts    # undo stack helpers
format.ts     # formatState: ASCII board for debugging
index.ts      # re-exports the public API
```

## 3. Types (`types.ts`)

```ts
export type CategoryId = string;
export type CardId = string;

export interface Card {
  id: CardId;                 // unique within a deal, e.g. "c:birds" or "w:birds:heron"
  kind: 'category' | 'word';
  categoryId: CategoryId;
  text: string;               // category name for category cards, the word for word cards
}

export interface CategoryInDeal {
  id: CategoryId;
  name: string;
  wordCount: number;          // number of word cards of this category in this deal
}

export interface Column {
  down: CardId[];             // face-down, index 0 = bottom
  up: CardId[];               // face-up, index 0 = lowest face-up card, last = top
}

export interface Slot {
  categoryId: CategoryId | null;  // null = empty slot
  words: CardId[];                // word cards placed, in order
}

export interface DealConfig {
  categories: number;         // categories in the deal, e.g. 6
  wordsPerCategory: [min: number, max: number]; // inclusive, e.g. [4, 6]
  slots: number;              // 1 <= slots <= categories (Easy uses slots === categories)
  columns: number;            // e.g. 5
  faceDown: number[];         // face-down cards per column; length === columns, e.g. [0,1,2,3,4]
  drawCount: 1 | 3;           // cards turned per draw (player setting, default 1)
}

export interface GameState {
  seed: string;
  config: DealConfig;
  categories: Record<CategoryId, CategoryInDeal>;
  categoryOrder: CategoryId[];          // stable order for display
  cards: Record<CardId, Card>;
  stock: CardId[];                      // last element = top (next to draw)
  waste: CardId[];                      // last element = top (playable)
  columns: Column[];
  slots: Slot[];
  completed: CategoryId[];              // in completion order
  moves: number;                        // count of applied moves (draws and recycles included)
}

export type PileRef =
  | { pile: 'waste' }
  | { pile: 'column'; index: number }
  | { pile: 'slot'; index: number };

export type Move =
  | { type: 'draw' }                                  // stock -> waste, drawCount cards
  | { type: 'recycle' }                               // waste -> stock when stock is empty
  | { type: 'move'; from: PileRef; to: PileRef; count: number }; // count >= 1
```

Built-in presets, exported from `deal.ts`:

```ts
export const PRESETS = {
  easy:   { categories: 4, wordsPerCategory: [4, 5], slots: 4, columns: 4, faceDown: [0, 1, 1, 2], drawCount: 1 },
  medium: { categories: 6, wordsPerCategory: [4, 6], slots: 4, columns: 5, faceDown: [0, 1, 2, 2, 3], drawCount: 1 },
  hard:   { categories: 8, wordsPerCategory: [5, 7], slots: 4, columns: 6, faceDown: [1, 2, 2, 3, 3, 4], drawCount: 1 },
} satisfies Record<string, DealConfig>;
```

(Solvability is not checked in M1; the solver arrives in milestone 4. These numbers will be tuned then.)

## 4. RNG (`rng.ts`)

- `hashSeed(seed: string): number` — 32-bit FNV-1a over UTF-16 code units, returns unsigned int.
- `createRng(seed: string): () => number` — mulberry32 seeded by `hashSeed`; returns floats in [0, 1).
- `randInt(rng, min, max)` inclusive.
- `shuffle<T>(rng, items: readonly T[]): T[]` — Fisher-Yates on a copy.
- `pickN<T>(rng, items, n)` — first n of a shuffled copy.

Same seed must give the same sequence across runs and platforms (test with a fixed snapshot of the first 5 values).

## 5. Content (`content.ts`)

```ts
export interface PackCategory {
  id: string;          // kebab-case, unique in pack
  name: string;        // shown on the category card, e.g. "Birds"
  words: string[];     // lowercase, 8-20 entries
  tags?: string[];
  excludeWith?: string[];  // category ids that must not appear in the same deal
}
export interface Pack { id: string; name: string; version: number; categories: PackCategory[] }

export interface PackProblem { categoryId?: string; message: string }
export function validatePack(pack: Pack): PackProblem[];
```

`validatePack` reports (does not throw):
- duplicate category ids;
- id not kebab-case;
- fewer than 8 or more than 20 words;
- a word that is empty, not lowercase-trimmed, or longer than 12 characters;
- duplicate word within a category;
- the same word in two categories of the pack (allowed only if one lists the other in `excludeWith`; otherwise report it);
- `excludeWith` referencing an unknown id.

Normalise words for comparison with `trim().toLowerCase()`.

## 6. Starter pack (`content/packs/core.json`)

12 categories, 10-12 words each, family-friendly, plain everyday words, our own lists. Suggested: Birds, Fruits, Vegetables (excludeWith fruits), Colors, Weather, Tools, Sports, Instruments, Planets & Space, Jobs, Kitchen Items, Clothing. Each word at most 12 characters. Make sure `validatePack` returns no problems (a test asserts this). Use the tag `everyday` on these. Full content (about 60 everyday categories plus a `trivia` pack) comes in milestone 3.

## 7. Dealing (`deal.ts`)

```ts
export function validateConfig(config: DealConfig): string[];   // problems, empty if ok
export function dealGame(pack: Pack, config: DealConfig, seed: string): GameState;
```

`validateConfig`: drawCount is 1 or 3, categories >= 2, 1 <= slots <= categories, columns >= 1, `faceDown.length === columns`, all faceDown >= 0, 1 <= min <= max.

`dealGame` (throws `Error` with a clear message if config is invalid or the pack cannot satisfy it):

1. `rng = createRng(seed)`.
2. Choose categories: shuffle pack categories; take greedily, skipping any category that is in another chosen category's `excludeWith` (either direction) or that shares a normalised word with a chosen category. Stop at `config.categories`. Throw if not enough.
3. For each chosen category, `n = randInt(rng, min, max)` capped at its word count; pick `n` words with `pickN`.
4. Build cards. Ids: `c:<categoryId>` and `w:<categoryId>:<word>`.
5. Shuffle all card ids together.
6. Deal columns in order: for column i, take `faceDown[i]` cards into `down`, then 1 card into `up`. Throw if the deck runs out.
7. Remaining cards form the stock (order as shuffled; last = top).
8. `slots`: `config.slots` empty slots. `waste`, `completed`: empty. `moves`: 0.

Same pack + config + seed must give a deep-equal state every time.

## 8. Rules (`rules.ts`)

Helper definitions:

- **Top run of a column**: the last `count` cards of `up`.
- **Valid run** (a list of card ids, bottom to top): all cards share one category, and a category card may appear only at index 0.

```ts
export function canMove(state: GameState, move: Move): boolean;
export function applyMove(state: GameState, move: Move): GameState; // throws Error if !canMove
export function listLegalMoves(state: GameState): Move[];
export function isWon(state: GameState): boolean;
```

### draw
Legal iff `stock.length > 0`. Moves `min(drawCount, stock.length)` cards one at a time from the top of the stock to the waste (so the last one moved is the playable top). Counts as one move.

### recycle
Legal iff `stock.length === 0 && waste.length > 0`. Stock becomes waste reversed (so the first card drawn originally is drawn first again); waste empties.

### move — source rules
- `waste`: `count` must be 1; waste non-empty.
- `column`: `1 <= count <= up.length`, and the moved cards form a valid run.
- `slot`: never a legal source.

### move — destination rules
Let `run` be the moved cards and `base = run[0]`.
- `column` (not the same column as the source):
  - empty column (`down` and `up` both empty): any valid run;
  - otherwise: `base.kind === 'word'` and the top card of `up` has the same category. (A word may sit on its category card or on a word of the same category.)
- `slot`:
  - empty slot: `base.kind === 'category'`, and the rest of the run (if any) are words of that category; the category must not already be in another slot or in `completed`;
  - slot with category X: every card in `run` is a word of category X.

### After a successful `move`
1. Remove cards from source; add to destination. Moving a category card into a slot sets `slot.categoryId`; it is not stored in `slot.words`.
2. If the source column now has empty `up` and non-empty `down`, flip: pop the last of `down` and push it to `up`.
3. If a slot's `words.length === categories[id].wordCount`, clear it: push the id to `completed`, reset the slot to `{ categoryId: null, words: [] }`.
4. `moves += 1` (for draw and recycle too).

`isWon`: `completed.length === categoryOrder.length`.

`listLegalMoves`: all legal moves in a deterministic order: column/waste moves to slots first, then to non-empty columns, then to empty columns (only the largest valid run for empty column targets, and skip moving a column's entire contents to another empty column since it does nothing), then `draw`, then `recycle`. No duplicates.

## 9. History (`history.ts`)

```ts
export interface History { past: GameState[]; present: GameState }
export function createHistory(state: GameState): History;
export function play(h: History, move: Move): History;   // throws if illegal
export function undo(h: History): History;                // no-op if no past
export function canUndo(h: History): boolean;
```

Undo restores the previous state exactly, including `moves`. (Undo is free; it does not add a move.)

## 10. Debug formatter (`format.ts`) and script

`formatState(state): string` prints something like:

```
seed: abc   moves: 3
stock: 14   waste: [heron]
slots: [Birds 2/5] [—] [—] [—]
done:  Fruits
col 1: heron(Birds) violin(Instruments)
col 2: ## ## kale(Vegetables)
```

`##` = face-down card. `scripts/print-deal.ts`: args `--seed <s>` (default `"demo"`) and `--preset easy|medium|hard` (default `medium`); loads `content/packs/core.json`, deals, prints `formatState`, then the legal move list.

## 11. Tests (`tests/game/`)

- `rng.test.ts`: determinism snapshot; shuffle is a permutation; different seeds differ.
- `content.test.ts`: core pack has no problems; each problem type is detected on a small bad pack.
- `deal.test.ts`: determinism; card counts match config; each column has `faceDown[i]` down and 1 up; no word shared across chosen categories; `excludeWith` respected; invalid configs throw; all three presets deal for 50 seeds without throwing.
- `rules.test.ts`: build small hand-made states (write a `makeState` test helper) and cover each rule: draw (drawCount 1 and 3, including fewer than 3 left), recycle with drawCount 3, recycle order, waste source, column runs (valid and invalid), category card only at run base, word on its category card, empty column accepts anything, slot opens only with a category card, duplicate category slot rejected, words onto matching slot, auto-flip, slot clears at full count, win detection, `moves` increments, inputs not mutated (deep-freeze), `applyMove` throws on illegal move.
- `legal-moves.test.ts`: every move from `listLegalMoves` passes `canMove`; on random deals, a random playout of 300 steps picking from `listLegalMoves` never throws and keeps the card total constant (count all cards across piles + completed categories' cards).
- `history.test.ts`: play then undo returns a state deep-equal to the original; undo on fresh history is a no-op.

## 12. Done when

- `npm ci && npm run typecheck && npm test && npm run build` all pass locally.
- `npm run deal -- --seed demo` prints a board.
- Code is committed on a branch `m1-rules-engine` in small, sensible commits.
