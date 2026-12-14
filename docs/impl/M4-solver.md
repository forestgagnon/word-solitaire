# Milestone 4: Solver, winnable deals, hints

Goal: a solver that finds a winning line for a deal (or proves there is none within a budget). Use it to hand out only winnable deals, to give a par value for Counted mode, and to power a hint. Then tune the difficulty presets with data.

Read `PLAN.md` and all of `src/game/` first. The solver must use only the public rules API (`canMove`, `applyMove`, `listLegalMoves`, `isWon`) so it can never disagree with the game.

## 0. Ground rules

- Pure TypeScript, no new runtime dependencies. Runs in Node (tests, scripts) and a Web Worker.
- Public repo later: no personal data. Avoid the words "load-bearing", "genuinely", "structural".

## 1. Files

```
src/solver/key.ts            # canonical state key
src/solver/solver.ts         # solve()
src/solver/generate.ts       # generateWinnableDeal()
src/solver/hint.ts           # hint()
src/solver/protocol.ts       # worker message types
src/solver/solver.worker.ts  # Web Worker entry
src/solver/client.ts         # promise API; uses Worker in browsers, direct call otherwise
scripts/solve-stats.ts       # tuning report
tests/solver/*.test.ts
```

## 2. Canonical key (`key.ts`)

`stateKey(state): string` identifies states that play the same, ignoring `moves`:
- stock and waste as ordered id lists (order matters for drawing);
- columns as strings `down|up`, **sorted** (column order does not change what is solvable);
- slots as `categoryId:wordCount` strings, sorted, empty slots as `-` (word order inside a slot does not matter);
- completed as a sorted list.

## 3. Solver (`solver.ts`)

```ts
export interface SolveOptions { maxNodes?: number /* default 200_000 */; }
export type SolveResult =
  | { status: 'solved'; moves: Move[]; nodes: number }
  | { status: 'unsolvable'; nodes: number }      // search space exhausted
  | { status: 'unknown'; nodes: number };        // budget hit
export function solve(state: GameState, opts?: SolveOptions): SolveResult;
```

Approach: iterative DFS with an explicit stack (no recursion depth problems) and a `visited` Set of `stateKey`s.

Move ordering at each node (try in this order):
1. Moves to a slot.
2. Column-to-column moves that empty a column's face-up stack and flip a face-down card.
3. Other column-to-column moves and waste-to-column moves.
4. Moves into an empty column.
5. `draw`, then `recycle`.

Pruning:
- **Safe auto-move**: if a word can go onto its open slot, do only that move at this node (sending a word home never hurts, since every other word of that category can follow it). Apply repeatedly before branching.
- Skip moving a whole column (no face-down cards) into an empty column.
- Skip moves whose result key is already visited.
- Collapse equivalent destinations: first empty slot only, first empty column only.

Return the move list from the initial state to a won state. Every returned line must replay with `applyMove` to `isWon === true` (assert in tests).

Optional (only if time allows, behind an option `shorten: true`): after finding a solution, try a few re-runs with a tighter depth bound to shorten it. Not required.

## 4. Winnable deals (`generate.ts`)

```ts
export interface WinnableDeal { state: GameState; seed: string; solution: Move[]; par: number; attempts: number }
export function generateWinnableDeal(pack: Pack, config: DealConfig, baseSeed: string, opts?: { maxAttempts?: number /* 50 */; maxNodes?: number }): WinnableDeal;
```

Tries seeds `baseSeed`, `baseSeed + '-1'`, `baseSeed + '-2'`… with `dealGame`, returns the first with status `solved`. `par = solution.length`. Throws after `maxAttempts`. Deterministic for a given base seed.

## 5. Hint (`hint.ts`)

`hint(state, opts?): Move | null` — solve from the current state with a smaller budget (default 50_000 nodes); return the first move if solved. If the result is `unsolvable`, return null and let the caller say "No winning line from here, try undo". If `unknown`, fall back to the first move from `listLegalMoves` that is not `draw`/`recycle`, else `draw`, else null. Return a tagged result so the UI can tell these apart:

```ts
export type HintResult = { kind: 'move'; move: Move; sure: boolean } | { kind: 'stuck' } | { kind: 'none' };
```

## 6. Worker and client

- `protocol.ts`: request `{ id: number; type: 'solve' | 'hint' | 'generate'; payload }`, response `{ id; ok: true; result } | { id; ok: false; error: string }`.
- `solver.worker.ts`: listens to messages and calls the functions above. Must not import DOM types beyond the worker global.
- `client.ts`: `createSolverClient()` returning `{ solve, hint, generate, dispose }` as promise-returning functions. In a browser, uses `new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' })`. If `Worker` is undefined (Node/tests), call the functions directly (still async). Include a request timeout (default 10 s) that rejects.
- Do not wire into the UI in this milestone (another milestone is building the UI in parallel). Keep the client ready to use.

## 7. Tuning (`scripts/solve-stats.ts`)

npm script `"solve-stats": "tsx scripts/solve-stats.ts"`. For each preset, for 200 seeds of `content/packs/core.json` (`--seeds N`, `--preset name`, `--maxNodes N` flags), report: % solved / unsolvable / unknown, median and p95 nodes, median and p95 time (ms), median solution length.

Targets with default budget on core.json:
- every preset: unknown rate < 5%;
- winnable rate: easy > 60%, medium > 35%, hard > 20% (so generation rarely needs many attempts);
- medium p95 solve time < 300 ms on this machine.

If targets are not met, first improve the solver (ordering, pruning). Then you may adjust `PRESETS` in `src/game/deal.ts` (faceDown depths, words per category, columns, slots). Keep the intent: easy has slots === categories; medium and hard have fewer slots than categories; hard is harder than medium. Put the final report table in `docs/impl/M4-solver-results.md`.

## 8. Tests (`tests/solver/`)

- Hand-built tiny states (use `tests/game/helpers.ts` `makeState`): solvable in a few moves → `solved` and replays to a win; a state with a buried card that can never be reached (construct one, e.g. 1 slot, two categories whose category cards are each buried under the other's words in a way with no empty column) → `unsolvable`; tiny budget → `unknown`.
- `stateKey` equality for column order swaps; inequality for different stock order.
- `generateWinnableDeal` is deterministic and its solution replays to a win, for each preset, a few seeds.
- `hint` returns a legal move on a fresh winnable deal and `stuck` on the unsolvable state.
- `client.ts` direct mode (Node) resolves `solve` and `hint`.

## 9. Done when

- `npm ci && npm run typecheck && npm test && npm run build && npm run solve-stats -- --seeds 50` pass/run.
- Small commits on the current branch. Report the stats table and any preset changes.
