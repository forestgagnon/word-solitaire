# R4: engine results

Section 4 of R4 is implemented in `src/game` and `src/solver`.

## API

- `GameState.pockets: CardId[][]` (default `[]`) and `GameState.pocketRun: number` (default 1). **Deviation from the R4 text:** the doc says `(CardId | null)[]`; a cell is now a card list (base first) so Deep Pockets can hold a run. An empty cell is `[]`. Pockets with 0 or 1 cards behave as in the doc.
- `PileRef` adds `{ pile: 'pocket'; index }`.
  - Source: any count from 1 to the cell length (the top `count` cards, which must form a valid run). Normal use is count 1.
  - Destination: the cell must be empty and `count <= pocketRun`. `canMove` allows pocket to pocket; `listLegalMoves` never lists it.
  - Locked columns still cannot be a source or destination.
- `listLegalMoves`: pocket sources join the normal sources (slots, columns, pit, empty columns). Moves into a pocket target only the first empty pocket, for every source run of up to `pocketRun` cards.
- `stateKey`: appends the pockets, each joined by `+`, sorted.
- Solver `orderedMoves`: moves into pockets come after column moves (including empty column moves) and before draw/recycle; pocket-to-slot moves are ordinary slot moves, so they sort early (and a pocket card that fits an open slot is a safe move).
- `applyBury(state, from)`: waste top or an unlocked column's top face-up card goes to `stock[0]`. If the column's face-up cards run out and it has face-down cards, the top face-down card flips. `moves` unchanged. Null for empty source, locked column, bad index, or any other pile (pockets and slots are not valid bury sources).
- `applyDig(state, column)`: unlocked column with face-down cards; the last face-down card is pushed on the waste; face-up cards stay; `moves` unchanged. Null otherwise.
- Transforms (all in `rules.ts`, exported from `src/game`): `addSlot`, `addEmptyColumn` (appended, so lock indices stay valid), `addPockets(state, n)`, `setDrawCount(state, n)` (clamped 1..3), `setPocketRun(state, n)`. The first two, and `setDrawCount`, also update `state.config` (`slots`, `columns` and `faceDown`, `drawCount`) so config matches the board.
- `generateToughDeal(pack, config, seed, { candidates, mods?, maxNodes?, maxAttempts?, shorten? })` in `src/solver/generate.ts`: candidate seeds `seed`, `seed/1`, ...; each goes through `generateWinnableDeal`; returns the highest par (first on ties). Returns a `WinnableDeal`; its `seed` is the winning candidate's (with a `-n` suffix if attempts were needed). Deterministic.
- `dealGame` sets `pockets: []`, `pocketRun: 1`. The deals fixture comparison adds those two fields; the fixture itself is unchanged.

## Timings

`generateToughDeal`, R4 section 2 tiers, draw 3, `maxNodes: 5000`, 20 seeds, default shorten options, one Node process (not a worker):

| tier | candidates | median ms | p95 ms | max ms | median par |
|---|---|---|---|---|---|
| T1 | 2 | 172 | 200 | 274 | 44 |
| T2 | 3 | 318 | 366 | 369 | 57 |
| T3 | 4 | 421 | 493 | 526 | 69 |
| Boss (mods `{locks:[1,2], decoys:3}`) | 5 | 2090 | 3484 | 3542 | 88 |

Boss p95 is over 2000 ms. Most of it is the solver hitting the 5000 node cap on lock deals (about 1.9 attempts per candidate); the par search is the smaller part. Boss variants (20 seeds):

| candidates | maxNodes | median ms | p95 ms | median par |
|---|---|---|---|---|
| 5 | 5000 | 2090 | 3484 | 88 |
| 5 | 2000 | 1351 | 1849 | 90 |
| 5 | 1000 | 937 | 1160 | 90 |
| 4 | 2000 | 942 | 1686 | 85 |
| 3 | 5000 | 992 | 2910 | 83 |

Recommendation: Boss uses `maxNodes: 1000` (or 2000) with 5 candidates. Par is unchanged or higher, and p95 drops under 1.2 s (1.85 s). Lowering the shorten budget is not a fix: it only inflates par (median 165 at 500 nodes) because the par line gets longer.

## Tests

- `tests/game/pockets.test.ts`: pocket legality and apply, runs with `pocketRun`, locks, listing, `stateKey`, bury, dig, transforms.
- `tests/solver/pockets.test.ts`: solver wins with 1 and 2 pockets and with Deep Pockets runs (lines replay), transforms keep deals winnable, `generateToughDeal` determinism, par >= first candidate, mods.
- `tests/game/helpers.ts` `makeState` takes `pockets` (card spec lists) and `pocketRun`.
