# M12 results: a fair par

Par is now the length of a short winning line, found by `shortestLine` (`src/solver/shorten.ts`).

## Approach

- DFS confirms winnability and gives the seed line (and the upper bound).
- Weighted A* on `stateKey` (g = moves, h = cards still to reach a slot, plus one per category not yet in a slot) with weight 6 searches for a shorter line. It keeps the best complete line and prunes anything that cannot beat it.
- `removeLoops` cuts stretches that return to an already seen state (draw/recycle cycles); each cut is checked by replay.
- Hints still use the DFS solver (a hint only needs a sure next move).

## Determinism

The node budget (`maxNodes`, default 2000 expansions) is the limit that decides the result. The time cap (`timeBudgetMs`, default 1000 ms) is only a safety net for very slow devices; on a normal run the node budget ends the search first, so the daily deal gets the same par everywhere. Ties in the open list break by insertion order and move order is fixed, so there is no other source of variation.

## Before / after (GAME_CONFIG hard, draw 3, everyday+trivia, 100 seeds `stats-0..99`)

| | median | p95 |
|---|---|---|
| par before (first DFS line) | 89 | 988 |
| par after | 72 | 79 |

Timing on the dev machine: DFS median 2.3 ms / p95 75 ms; shortening median 101 ms / p95 141 ms; whole generation p95 175 ms.

Weights 1 to 2 barely helped at this budget (the search rarely reached a goal); weights 6 to 30 gave the same median, and more nodes (8000) did not lower it further, so 6 with 2000 nodes was chosen for speed.

Run: `npx tsx scripts/solve-stats.ts --seeds 100`.
