# M4 solver results

Command: `npm run solve-stats` (200 seeds `stats-0` to `stats-199`, `content/packs/core.json`, default budget of 200,000 nodes, one machine with few cores).

| Preset | Solved | Unsolvable | Unknown | Nodes median / p95 | Time ms median / p95 | Solution length median |
| --- | --- | --- | --- | --- | --- | --- |
| easy | 100.0% | 0.0% | 0.0% | 25 / 31 | 0.6 / 2.4 | 37 |
| medium | 100.0% | 0.0% | 0.0% | 46 / 132 | 1.6 / 5.0 | 65 |
| hard | 100.0% | 0.0% | 0.0% | 151 / 2795 | 6.5 / 160.9 | 180 |

All targets are met with large margins, so `PRESETS` are unchanged.

Observations:
- Every sampled deal is winnable. The rules are permissive (any card may go into an empty column, unlimited recycles), so generation needs one attempt in practice. The retry loop in `generateWinnableDeal` is still kept as a guarantee.
- Difficulty rises with preset in nodes, time and solution length (hard has a heavy tail: p95 about 18 times the median).
- Solution length is the first line found, not the shortest, so `par` is an upper bound on the best possible score.
