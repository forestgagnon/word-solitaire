# Milestone 7: Wire up packs and solver, hints, daily deal, stats

Goal: connect the parts built in milestones 2-4. New games use the everyday and trivia packs and are always winnable (solver). Counted mode shows par. A free hint button. A daily deal. Local stats with no streaks.

Read `PLAN.md`, then `src/app/useGame.ts`, `src/ui/*`, `src/components/*`, `src/solver/*`, `src/game/content.ts` before starting. Other milestones are running in parallel and will touch drag/animation (components `CardView`, `ColumnView`, `Board`) and PWA (`vite.config.ts`, `index.html`, `src/main.tsx`). Keep your changes to those files small to make merging easy.

## 0. Ground rules

- Public repo: no personal data. Avoid the words "load-bearing", "genuinely", "structural".
- No new runtime deps.
- No dark patterns: hints are free and unlimited, nothing nags, no streaks, no "come back tomorrow" pressure.

## 1. Packs

- `src/content/packs.ts`: import `everyday.json` and `trivia.json`. Export `PACKS` (id, name, pack) and `packFor(ids: string[]): Pack` that returns `mergePacks` of the chosen packs (at least one; fall back to everyday).
- Settings: add `packs: string[]` (default `['everyday', 'trivia']`). In the settings sheet, a checkbox per pack ("Everyday", "Trivia"); the last checked one cannot be unchecked. Applies to the next game.
- Keep `core.json` for tests only; the app no longer uses it.

## 2. Winnable deals through the solver

- Create one solver client for the app (`createSolverClient()` from `src/solver/client.ts`) in a small module `src/app/solver.ts` (lazy singleton).
- `newGame()` becomes async: set a `dealing` flag (the board shows a subtle "Dealing…" overlay; keep the old board visible underneath), call `client.generate(pack, config, randomSeed())`, then start the new history with the result's `state`, and keep `par` and the `seed` used.
- If generation fails or times out, fall back to plain `dealGame` with `par: null` (never block the player).
- Saved game format becomes version 2: `{ version: 2, past, present, meta: { par: number | null, mode: 'random' | 'daily', date?: string, hintsUsed: number, counted: boolean } }`. Version 1 saves load with default meta (`par: null`, `mode: 'random'`, `hintsUsed: 0`). Bump the storage key only if you must; prefer reading both versions.

## 3. Counted mode and par

When `settings.showMoves` is on, the toolbar shows `Moves 12 · Par 65` (or only moves when par is null). The win dialog shows moves and par ("Solved in 70 moves. Par 65."). No stars, no grades. Par is the solver's first solution length, so say "Par" only; do not claim it is optimal.

## 4. Hint

- Toolbar gets a "Hint" button.
- On press: call `client.hint(state)` (async; disable the button while waiting).
  - `{ kind: 'move', move }`: show it without playing it. Extend `UiState` with `hint: { from: PileRef | 'stock'; to: PileRef | null } | null`. For `draw`/`recycle`, highlight the stock. For a move, highlight the source card run and the destination pile with a distinct style (not the same as selection highlights). The hint clears on the next tap or after 4 seconds.
  - `{ kind: 'stuck' }`: show a toast: "No winning line from here. Undo a few moves to get back on track."
  - `{ kind: 'none' }`: toast "No moves left."
- Increment `meta.hintsUsed`. It is shown in stats as a plain number, nothing more.
- Add a minimal `Toast` component (`role="status"`, auto-hide after 3 s, one at a time).

## 5. Daily deal

- `src/ui/daily.ts`: `dailyKey(date: Date): string` → local date `YYYY-MM-DD`. `dailySeed(key) = 'daily-' + key`. Config: `PRESETS.medium` with `drawCount: 1`, pack `everyday` only (fixed, so every player gets the same deal regardless of settings).
- Generated with `generateWinnableDeal` (deterministic for a seed, so all players see the same deal).
- The "New" button opens a small menu (popover or bottom sheet): "New game" (with the current difficulty shown, e.g. "New game · Medium") and "Daily deal · Dec 14" (with a check mark and move count if already solved today). Starting the daily while it is in progress resumes it; if a random game is in progress, it is replaced without confirmation only if no moves have been made, otherwise ask with a simple confirm sheet ("Leave this game?" Leave / Stay).
- When the daily is solved, record `dailyResults[key] = moves` (keep the best).

## 6. Stats

- `src/ui/stats.ts`: pure functions plus load/save to `localStorage` key `ws:v1:stats` (same `StorageLike` pattern as `storage.ts`).
  ```ts
  interface DifficultyStats { played: number; won: number; bestMoves: number | null }
  interface Stats { byDifficulty: Record<'easy'|'medium'|'hard', DifficultyStats>; dailyResults: Record<string, number>; hintsUsed: number }
  ```
- A game counts as played when its first move is made (record once per game; use a `meta.recorded` flag). Won when the win state is first reached (record once; undoing and re-winning does not count twice). Daily games count under medium too.
- Stats sheet (from Settings: a "Stats" button, or a toolbar overflow): per difficulty played / won / win % / best moves; "Daily deals solved: N"; total hints used. A "Reset stats" button with a confirm step.
- No streaks anywhere.

## 7. Tests

- `tests/ui/packs.test.ts`: `packFor` combos and fallback.
- `tests/ui/storage.test.ts`: v1 save loads with default meta; v2 round-trip.
- `tests/ui/daily.test.ts`: key from local date; same key gives the same deal (deep-equal state) twice; daily uses everyday only.
- `tests/ui/stats.test.ts`: played recorded once; won recorded once; best moves keeps the minimum; daily best kept; reset.
- `tests/ui/hint.test.ts` (controller level): applying a hint result sets `ui.hint`; a tap clears it.
- Update the render smoke test so it still passes (the solver client runs in direct mode in Node).

## 8. Done when

`npm ci && npm run typecheck && npm test && npm run lint:content && npm run build` pass. Small commits.
