# Milestone 2: Playable prototype (mobile web UI)

Goal: a playable, mobile-first game in the browser on top of the M1 rules engine (`src/game/`). Tap-to-move, stock and waste, slots that clear, undo, new game, settings, win screen, and saved progress. Drag, polish animations, PWA and the solver come in later milestones; do not build them here.

Read `PLAN.md` (sections 1, 4, 8) and skim `src/game/` before starting. Do not change the rules engine's behaviour; if you find a bug in it, fix it with a test and mention it in your report.

## 0. Ground rules

- Public repo later: no secrets, personal data, or private notes.
- Runtime deps: `preact` only. Allowed new dev deps: `happy-dom`, `@testing-library/preact`. Nothing else.
- Plain CSS with custom properties, one file per component is fine or a single `src/styles/app.css`. No CSS frameworks.
- UI logic that is not rendering goes in plain TS modules under `src/ui/` so it can be unit-tested in Node.
- Avoid the words "load-bearing", "genuinely", "structural" in comments and docs.

## 1. Files

```
src/main.tsx                  # mounts <App/>
src/app/App.tsx               # top-level: game screen + sheets/dialogs
src/app/useGame.ts            # hook wrapping History + controller + persistence
src/components/Board.tsx      # whole board layout
src/components/CardView.tsx   # one card (face up / face down / placeholder)
src/components/ColumnView.tsx
src/components/SlotView.tsx
src/components/StockWaste.tsx
src/components/Toolbar.tsx    # bottom bar: New, Undo, Settings, (move count when enabled)
src/components/SettingsSheet.tsx
src/components/WinDialog.tsx
src/ui/controller.ts          # tap/selection state machine (pure)
src/ui/destinations.ts        # legal destinations for a picked-up run, collapsed (pure)
src/ui/storage.ts             # load/save settings and game (pure functions + a Storage param)
src/ui/settings.ts            # Settings type + defaults
src/ui/seed.ts                # random seed for new games
src/content/packs.ts          # exports `activePack(): Pack` (for now: core.json)
src/styles/app.css
tests/ui/*.test.ts            # controller, destinations, storage
tests/ui/render.test.tsx      # one smoke render test with happy-dom
```

Update `vite.config.ts` test include to `['tests/**/*.test.ts', 'tests/**/*.test.tsx']`, and set `environment: 'node'` by default; the render test opts in with a `// @vitest-environment happy-dom` comment at the top.

## 2. Settings (`src/ui/settings.ts`)

```ts
export type Difficulty = 'easy' | 'medium' | 'hard';
export type Theme = 'system' | 'light' | 'dark';
export interface Settings {
  difficulty: Difficulty;   // default 'medium'
  drawCount: 1 | 3;         // default 1
  showMoves: boolean;       // "Counted mode", default false
  theme: Theme;             // default 'system'
}
export const DEFAULT_SETTINGS: Settings;
export function configFor(s: Settings): DealConfig;  // PRESETS[difficulty] with drawCount overridden
```

Changing difficulty or draw count applies to the next new game (say so in the sheet: "Applies to your next game"). Theme and showMoves apply immediately.

## 3. Destinations (`src/ui/destinations.ts`)

```ts
export interface Pick { from: PileRef; count: number }
export function destinationsFor(state: GameState, pick: Pick): PileRef[];
```

Return every `PileRef` `to` where `canMove(state, {type:'move', from, to, count})`, then collapse equivalent targets: keep only the first empty slot and only the first empty column. Order: slots first, then non-empty columns (left to right), then the empty column.

`bestDestination(state, pick): PileRef | null` — the first entry of `destinationsFor`, or null.

## 4. Controller (`src/ui/controller.ts`)

Pure state machine. The UI calls these and renders `selection` and `highlights`.

```ts
export interface UiState {
  selection: Pick | null;       // a picked-up run waiting for a destination
  highlights: PileRef[];        // valid destinations for the selection
  shake: PileRef | null;        // pile to shake briefly (no legal move); cleared by UI after animation
}
export type Tap =
  | { on: 'stock' }
  | { on: 'waste' }
  | { on: 'column'; index: number; cardIndex: number | null } // cardIndex into `up`; null = tapped the empty area / base
  | { on: 'slot'; index: number };

export interface TapResult { ui: UiState; move: Move | null }
export function handleTap(game: GameState, ui: UiState, tap: Tap): TapResult;
export const IDLE: UiState;
```

Rules:
1. **Stock tap**: clear selection; move = `draw` if legal, else `recycle` if legal, else null.
2. **With a selection**, tapping a highlighted pile (column or slot) produces that move and clears the selection. Tapping the selected run again, or anything not highlighted, clears the selection; if that tap is itself a pickable card, treat it as a fresh tap (rule 3) instead.
3. **Fresh tap on a card** (waste top, or a face-up column card): the pick is the card plus everything above it in that column (`count = up.length - cardIndex`); for waste, count 1. If the pick is not a valid run (`canMove` would fail for every destination and `destinationsFor` is empty), set `shake` to that pile. Otherwise, with the destinations list:
   - If there is a slot destination, move there immediately (a word can only go to its own slot; a category card goes to the first empty slot).
   - Else if exactly one destination, move there.
   - Else if more than one, set `selection` and `highlights`.
   - Else shake.
4. Tapping a face-down card, an empty slot, or an empty column with no selection does nothing.

## 5. Game hook (`src/app/useGame.ts`)

Holds `History` (from `src/game/history.ts`), `UiState` and `Settings`. Exposes `tap(t: Tap)`, `undo()`, `newGame()`, `setSettings(partial)`, plus the current `GameState`, `ui`, `settings`, `won: boolean`.

- `newGame()`: seed from `src/ui/seed.ts` (`crypto.getRandomValues`, 8 chars base36), `dealGame(activePack(), configFor(settings), seed)`.
- After each change, save via `storage.ts`.
- On load: restore settings and the saved game if valid (version check; if parsing fails or shape is wrong, start a new game, never crash).

## 6. Storage (`src/ui/storage.ts`)

Keys: `ws:v1:settings`, `ws:v1:game`. Functions take a `Storage`-like object (`getItem`/`setItem`) so tests can pass a fake.

- Save the game as `{ version: 1, past: GameState[], present: GameState }`, keeping at most the last 200 `past` entries.
- `loadSettings` merges stored values over defaults and ignores unknown or invalid fields.
- Wrap all access in try/catch (Safari private mode can throw).

## 7. Layout and look

Clean and minimal, light and dark themes (`prefers-color-scheme` when theme is `system`; otherwise a `data-theme` attribute on `<html>`).

Portrait, top to bottom:
1. **Top row**: slots on the left, then stock and waste on the right. On narrow screens with 4 slots plus stock and waste = 6 card widths; that matches the 5-6 column width, so use the same card width.
2. **Tableau**: columns, cards overlapping vertically. Face-down cards offset ~18% of card height, face-up ~28%.
3. **Bottom toolbar** (fixed, safe-area aware): New game, Undo, Settings; move count shown in the middle when `showMoves` is on.

Card size: `--card-w = min( (100vw - padding - gaps) / max(columns, slots + 2), 96px )`, `--card-h = --card-w * 1.4`. Compute in CSS with `calc`/`min` using a `--cols` variable set on the board element.

Card faces:
- **Word card**: the word centered, dark text on a light card; font size fitted so the longest word fits: in `CardView`, `font-size = min(1rem-ish base, cardWidthPx * 1.7 / max(word.length, 4))`. Use a ResizeObserver-free approach: compute from the CSS variable via `calc()` using a `--len` custom property set per card: `font-size: min(calc(var(--card-w) * 0.22), calc(var(--card-w) * 1.7 / var(--len)))`.
- **Category card**: distinct look (a coloured header band or bold uppercase name, and "N words" below). Category colour comes from a fixed palette indexed by `categoryOrder` position; colour is secondary, the text always names the category.
- **Face-down card**: plain patterned back (CSS gradient), no text.
- **Slot**: when empty, a dashed outline labelled "Category"; when open, shows the category name and progress `placed/total`, with the last placed word visible.
- **Stock**: card back with remaining count; empty stock shows a recycle icon (↻) if the waste has cards.
- **Waste**: top card only (for drawCount 3, fan the top 3 slightly; only the top is tappable).
- Selected run: raised (translateY -4px, shadow). Highlighted destinations: outline glow. Shake: short CSS keyframe.

Interaction details:
- Every tappable thing is a `<button>` with an `aria-label` (e.g. "heron, Birds, column 3", "Stock, 14 cards", "Slot 2, Birds, 3 of 5").
- `touch-action: manipulation` on the board; `overscroll-behavior: none` on html/body; `user-select: none` on cards; no 300ms delay.
- `index.html`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `theme-color` meta for light and dark, title "Word Solitaire".
- Respect `prefers-reduced-motion` (disable shake and transitions).
- When a slot clears, a brief (300ms) fade on that slot is enough for now.

## 8. Win dialog

When `isWon`: a modal dialog (`<dialog>` or an ARIA dialog) "Solved!" with moves used (always shown here) and a "New game" button. Undo stays available behind it (closing the dialog returns to the board).

## 9. Settings sheet

Bottom sheet or modal with: Difficulty (Easy / Medium / Hard, segmented control), Draw (1 / 3), Counted mode toggle (shows the move counter), Theme (System / Light / Dark), a short "How to play" text (5-6 lines, plain), and a footer line "No ads. No tracking. Your progress stays on this device." Close button.

## 10. GitHub Pages workflow (prepared, manual)

Add `.github/workflows/pages.yml` that builds and deploys `dist` with `actions/upload-pages-artifact@v3` and `actions/deploy-pages@v4`, triggered only by `workflow_dispatch` for now (the repo is private until launch). Correct `permissions` (`pages: write`, `id-token: write`, `contents: read`) and `concurrency`.

## 11. Tests

- `tests/ui/destinations.test.ts`: collapsing empty slots/columns; ordering; invalid run gives empty list.
- `tests/ui/controller.test.ts`: stock tap draws / recycles; tap waste word with its slot open moves to slot; category card to first empty slot; single destination moves; multiple destinations select + highlight; tap highlight moves; tap elsewhere clears; tapping another card while selected re-picks; invalid pick shakes; face-down tap does nothing.
- `tests/ui/storage.test.ts`: round-trip; corrupt JSON returns null/defaults; past capped at 200; throwing storage does not crash.
- `tests/ui/render.test.tsx` (happy-dom): render `<App/>` with a fake storage or cleared `localStorage`, assert the toolbar buttons and at least one column render, click the stock button and see the waste change.

Use the `makeState` helper in `tests/game/helpers.ts` for hand-made states.

## 12. Done when

- `npm ci && npm run typecheck && npm test && npm run build` pass.
- `npm run dev` serves a playable game (you cannot open a browser; check that `vite build` output exists and the render test passes).
- Small commits on the current branch.
