# M11 solver results

`npm run solve-stats`: `GAME_CONFIG` (hard layout, draw 3), 100 seeds (`stats-0` to `stats-99`), maxNodes 200000.

| Pack | Solved % | Unsolvable % | Unknown % | Nodes med/p95 | Time ms med/p95 | Solution length (median) |
|---|---|---|---|---|---|---|
| core | 100.0 | 0.0 | 0.0 | 67/2761 | 3.3/114.8 | 95 |
| everyday | 100.0 | 0.0 | 0.0 | 67/2762 | 3.1/63.9 | 95 |
| everyday+trivia | 100.0 | 0.0 | 0.0 | 66/961 | 2.4/58.2 | 89 |

Unknown is 0% (limit 5%) and p95 time is well under 1500 ms, so no solver change and no change to
`generateWinnableDeal` max attempts (50) was needed. Times are from Node on a desktop CPU; a phone
will be slower, but there is a wide margin.
