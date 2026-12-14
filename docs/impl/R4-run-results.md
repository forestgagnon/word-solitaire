# R4: run layer results

Sections 1, 2, 3 and 5 of R4 (shared fuel, 7-step path, new upgrades, simulator). Code in `src/run`, tests in `tests/run`, simulator in `scripts/sim-run.ts`.

## What changed

- `RunState.fuel` (starts at 10). `beginFloor` adds `grant = ceil(min(par, parCap) * mult) (x0.85 rounded up with Short Fuse) + 3 per Reserve Tank level` from the par of the untouched deal. `beginFloorFx` returns the same run plus a `fuelGrant` event. Floor fields: `grant`, `fuelBefore`, `burned`, `refund`, `buryLeft`, `digLeft`, `charges` (charge counts before each history entry), `shortWords`. `budget`, `lowWarned` and the budget loss are gone.
- Every move (draws, recycles) costs 1 fuel. At 0 fuel after a move that did not win: lose a heart and gain 20 fuel (`fuelBurn`, `heartLost`; Second Wind makes the first burn free). At 0 hearts the floor is lost and the run ends. Give up costs 1 heart (boss 2), no Second Wind. `fuelLow` fires once when fuel drops under 15.
- Win gold: `+5` Perfect when moves used <= par, `+2` when under the grant (`rewards.efficiencyGold`, replacing `leftoverGold`). Magnet (2 per level), Vowel and Short runes give fuel back (`refund` event); Short Rune pays 1 fuel per level on every second short word; Reserve Tank gives +12 fuel when taken.
- Path: `STEPS` 7, `BOSS_STEP` 6, shops at 3 and 5, tier table from R4, `candidates` and `grantMult` in the floor spec, base undos 1, rewind +1 per level.
- Upgrades: removed `thinDeck`, `shallow`, `stamina`; added `pocket`, `bury`, `dig`, `reserve`; `extraSlot` (max 1), `spareColumn`, `lightTouch`, `pocket` are transforms applied by `applyUpgrades` in `beginFloor` after par (from the next floor). Evolution `deepPockets` (Pocket 2 + Bury 2) sets `pocketRun` 3; Chronomancer needs Reserve 2.
- Power moves: `bury(run, from: PileRef)` and `dig(run, column)` use `applyBury` and `applyDig`, push the new state onto the floor history, cost a charge and no fuel or XP. `undo` gives the charge back (and the move's fuel for normal moves).
- Shop: 2 of the 4 offers come from `POWER_UPGRADES` (pocket, bury, dig, extraSlot, spareColumn, lightTouch) when open. Prices common 20, rare 32, epic 50, legendary 75, heal 15, cleanse 30.
- `src/run/deal.ts`: `dealWithRepair` (used by the simulator and the solver-line test, see "Long pars").

## Final tuning (`src/run/tuning.ts`)

| name | value |
|---|---|
| START_FUEL / BURN_FUEL / FUEL_LOW | 10 / 20 / 15 |
| grant mult T1, T2, T3, Boss | 1.3, 1.25, 1.2, 1.15 |
| candidates T1, T2, T3, Boss | 2, 3, 4, 5 |
| parCap T1, T2, T3, Boss (new) | 80, 100, 115, 125 |
| BASE_UNDOS / REWIND_UNDOS | 1 / 1 |
| xpToNext(L) | 20 + 10 * L (R4 suggested 8 + 4 * L) |
| XP: word, category, win battle/elite/boss | 1, 4, 3 / 6 / 10 (unchanged) |
| Magnet | 2 fuel per level per category |
| Reserve Tank | +12 now, +3 per floor, per level |
| PERFECT_GOLD / UNDER_GRANT_GOLD | 5 / 2 |

The R4 numbers for fuel, tiers and grants already met the targets, so they are unchanged. Two values moved: `xpToNext` (8 + 4L gave about 2.5 level-ups per floor and level 16 at the boss; 20 + 10L gives about one per floor, level 9 at the boss) and the new `parCap`.

## Simulator

`npx tsx scripts/sim-run.ts --seeds 50` (options `--bot solver|greedy|both`, `--floors` for a line per run, `--cache file.json` to keep solved deals between runs, which makes re-runs about 70 s). A cold run of 50 seeds takes about 4 minutes, nearly all of it deal generation (shared by both bots). Level-ups pick option 0, doors prefer battle (so bots never reach shops), no powers are used by the greedy bot. The greedy bot reads only face-up cards, waste top, slots and counts, and tracks a visible-state key (face-down counts, never ids or stock order).

Result, 50 seeds, 350 deals (medians):

Solver bot: 50/50 runs won, no run lost, median 143 fuel and 3 hearts at the end.

| tier | floors | par | grant | moves used | fuel after floor | levels per floor |
|---|---|---|---|---|---|---|
| T1 | 100 | 44 | 58 | 43 | 36 | 1 (level 2.5 after) |
| T2 | 100 | 57 | 73 | 54 | 67 | 1 (level 6) |
| T3 | 100 | 70 | 86 | 66 | 111.5 | 1 (level 8) |
| Boss | 50 | 79 | 95 | 74 | 143 | 1 (level 9) |

Greedy bot: 0/50 runs won. Runs ended at step 1: 2, step 2: 14, step 3: 17, step 4: 6, step 5: 7, step 6 (boss): 4. Median hearts 0, median fuel left 24.5.

| tier | floors | par | grant | moves used | fuel after floor | floors won |
|---|---|---|---|---|---|---|
| T1 | 100 | 44 | 58 | 53.5 | 16 | 35% |
| T2 | 82 | 57 | 72 | 70.5 | 23.5 | 30% |
| T3 | 28 | 70 | 86 | 82 | 29 | 43% |
| Boss | 4 | 79 | 95 | 93 | 60 | 0% |

By step, solver bot fuel after the floor: 24, 38.5, 58, 78, 100.5, 119, 143; level after the floor: 2, 3, 5, 6, 7, 8, 9.

Notes on the numbers:

- The greedy bot loses mainly by getting stuck and giving up floors (a heart each), not by burning fuel (median burned 0). Fuel still matters for it: it finishes floors it wins with 14 to 36 fuel left against 24 to 143 for the solver bot, so a floor of sloppy play borrows from the next.
- The solver bot uses about 0.75 to 0.95 of par, so every floor banks fuel; a human who needs 1.3 times par or more starts burning hearts.
- Greedy wins about a third of floors from a standing start, which puts a careless player out around step 3, as targeted.

## Long pars (needs a decision from the engine side)

`generateToughDeal` keeps the highest par, and about 7% of deals (24 of 350 here, mostly the boss with Warden and Hoarder traits) have a par of 500 to 3000: the par search ran out of budget and left a raw solver line. Picking the highest par selects exactly those. A real short line for the same deals is 80 to 100. Effects and handling:

- In the app, `TIERS.parCap` limits the par the grant is built from, so such a floor gets a normal grant instead of hundreds of fuel. This is the only guard in the app today.
- The simulator and the solver-line test use `dealWithRepair`: re-search with 20 000 nodes, else deal again with `seed~1` and so on. In the 50 seed run 22 of the 24 were repaired and 2 needed a new deal.
- Suggested fix in `generateToughDeal` (not done, out of my scope): drop candidates whose par is above about 1.5 times the lowest par among the candidates, or run a longer shorten search when a candidate's par is far above the tier median.

## Deviations and notes

- Perfect gold applies at moves used <= par (the doc says under par; the solver line equals par, so a strict test could never pay).
- Second Wind now covers the first burned heart only (the doc's wording), not a give-up.
- `pocket` is also applied from the next floor (like Extra Slot), so a pocket never appears mid-floor.
- Old saved runs (fuel missing) fail validation and are dropped.
- The deal request in `src/app/useRun.ts` calls `generateToughDeal` on the main thread: `src/solver/protocol.ts` has no `tough` request. Boss floors use `maxNodes` 2000 (engine notes), others 5000. The boss deal takes up to about 1.2 s there; a worker request would remove the stall.
- UI compile shims (the UI agent will redo them): `Hud.tsx` shows `run.fuel` in the old fuse bar (hot under 15, critical under 5) and `FLOORS` 7; `Places.tsx` `FloorEnd` shows moves used, fuel banked and `efficiencyGold`; `fx/effects.ts` maps `fuelLow` to the old fuse effect; `FloorScreen.tsx` pop-ups `FUEL IS LOW!` and `+n FUEL`; `icons.tsx` swaps `stamina`, `thinDeck`, `shallow` for `reserve`, `pocket`, `bury`, `dig`, `deepPockets`. `tests/ui/render.test.tsx` was adjusted for the fuel HUD, 5 columns, 7 floors and the new XP curve.
