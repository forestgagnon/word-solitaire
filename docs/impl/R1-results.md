# R1: engine results

Section 5 of R0 is implemented in `src/game` and `src/solver`.

## What changed

- `DealConfig.drawCount` is `1 | 2 | 3`.
- `Card.kind` adds `'decoy'`. A decoy has id `d:<n>:<word>` and categoryId `decoy:<n>` (not in `categories`).
- `GameState` adds `pit`, `recycles`, `maxRecycles`, `locks`. `PileRef` adds `{ pile: 'pit' }` (destination only).
- `rules.ts`: decoy runs, pit destination, recycle limit, locked columns (source and destination). New exports `isColumnLocked(state, index)` and `activeLocks(state)`. `listLegalMoves` adds pit moves.
- `deal.ts`: `dealGame(pack, config, seed, mods?)` and the exported `DealMods` type. All mod choices use a second rng seeded `${seed}:mods`. Decoys are inserted at random positions of the already shuffled deck, so the main rng sequence is unchanged. With no mods the state equals the old one plus `pit: []`, `recycles: 0`, `maxRecycles: null`, `locks: []` (checked against `tests/game/fixtures/deals-before-mods.json`, taken before the change).
- Lock columns are distinct; the count is clamped to `columns - 1`. Every column starts with a card, so no lock lands on an empty column.
- `stateKey` adds pit length, `recycles` (only when `maxRecycles !== null`) and a `!until:` prefix on each actively locked column.
- Solver: decoy-to-pit is a safe move (taken automatically when no safe slot move exists) and comes first in `orderedMoves`. `shorten.ts` needed no change: its heuristic already counts only category cards and words.
- `generateWinnableDeal` passes `opts.mods` to `dealGame`. The worker protocol already carries `opts` unchanged.
- `src/ui/storage.ts` accepts saved `drawCount` 2. `scripts/print-deal.ts` handles the pit.

## Timings

Boss config from R0 (7 categories, words [4,6], 3 slots, 6 columns, faceDown [1,1,2,2,3,3], draw 3), mods `{ decoys: 3, locks: [1, 2], maxRecycles: 2 }`, 20 seeds, `generateWinnableDeal`:

| maxNodes | median ms | p95 ms | max ms | failures | attempts |
|---|---|---|---|---|---|
| 200000 (default) | 102 | 10176 | 27297 | 0 | 1 for 17 seeds, 2 for 3 seeds |
| 20000 | 79 | 1069 | 2273 | 0 | 1 for 18, 2 for 2 |
| 5000 | 79 | 353 | 416 | 0 | 1 for 15, 2 for 5 |

The cost comes from the two locks: with locks, the search sometimes cannot prove a deal unsolvable and runs to the node cap. Without mods, or with decoys or the recycle limit alone, every seed solves in under 10 ms. Recommendation: the run layer passes `maxNodes: 5000` for floors with mods and keeps the default `maxAttempts` of 50.
