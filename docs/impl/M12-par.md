# Milestone 12: A fair par

Par is currently the length of the first winning line the DFS solver finds. With hard + draw 3 that line is often very long (one sample deal had par 524), so par is not a fair target. Make par the length of a short winning line.

## Approach

1. Add `src/solver/shorten.ts`: `shortestLine(state, opts: { timeBudgetMs?: number /* default 400 */; maxNodes?: number })` that searches for a short winning line. Suggested: weighted A* / best-first search on `stateKey`, cost g = moves so far, heuristic h = an admissible-ish lower bound on remaining moves (e.g. number of cards not yet in completed categories or slots: each needs at least one move to reach a slot, plus face-down cards that still need uncovering), with weight w around 1.5-2 for speed; keep the best complete line found; stop at budget and return the best so far. Seed the upper bound with the DFS solution so the result is never longer than today's.
2. Also add a cheap post-pass that removes no-op stretches from any line: a sequence of draws/recycles that returns the stock/waste to a state already seen with nothing else changed (use `stateKey` to detect revisits and cut the loop).
3. `generateWinnableDeal` uses DFS to confirm winnability (fast) and then `shortestLine` for par, within the time budget. Keep total generation well under 2 s on a phone (the worker runs it). Hints keep using the existing solver (or the shorter line if cheap; your call, report it).
4. Update `scripts/solve-stats.ts` to report par median/p95 before vs after and timing, using `GAME_CONFIG` and the merged everyday+trivia pack, 100 seeds. Record in `docs/impl/M12-results.md`.
5. Tests: shortened line replays to a win; never longer than the DFS line; loop-cutting removes a draw cycle in a hand-made case; generation still deterministic for a seed (budget-based searches must stay deterministic: budget by node count in tests, or make the time budget only a cap that does not change results across runs; prefer a node budget for determinism, e.g. `maxNodes`, and use time only as a safety cap).

Determinism matters: the daily deal must give everyone the same par. Use a node budget as the primary limit so results are the same on fast and slow devices.

## Ground rules

No new deps. Public repo. Avoid the words "load-bearing", "genuinely", "structural".

## Done when

`npm ci && npm run typecheck && npm test && npm run build` pass, and median par drops clearly. Report the before/after table.
