# R4: Make the run a challenge

Playtest result: the first floor was won in one go with little effort, and upgrades felt irrelevant. Causes:

- Tier 1 floors are tiny (4 categories, 3 to 4 words, 4 columns). There is almost nothing to plan.
- The move budget was 1.8x to 2.4x par. It never pressed, so +6 moves, extra undos and similar upgrades changed nothing.
- Most upgrades are small number bumps. None of them changes how you play.

This milestone fixes all three. It replaces parts of R0 sections 1 to 4; where the two disagree, this document wins. The reward ladder from the last revision of R0 section 7 stays.

## 1. Shared fuel instead of per-floor budgets

- The run has one move pool, **fuel**. Every move spends 1 fuel (draws and recycles too).
- Starting a floor adds a **grant** to the pool: `ceil(par * mult)`, where `par` is the solver's short line for the deal **before any upgrade is applied** (section 3). `mult` by tier: T1 1.3, T2 1.25, T3 1.2, Boss 1.15.
- The run starts with a reserve of 10 fuel. Fuel left over after a floor carries over. Efficient floors bank fuel for the boss; sloppy ones borrow from it.
- When fuel hits 0 mid-floor, you **burn a heart**: lose 1 heart and gain 20 fuel, then keep playing. At 0 hearts the run is over. (Second Wind: the first burn costs no heart.)
- **Give up** still exists: costs 1 heart (boss: 2) and moves to the next step with no reward. The floor's grant is spent either way.
- Shown in the HUD as one fuel tank with the number, plus a small tick showing this floor's grant when it is added.
- Gold for efficiency: winning a floor with moves under par * 1.0 gives +5 gold ("Perfect"), under the grant gives +2.

## 2. Harder floors, fewer of them

A run keeps its target of about 20 minutes, so floors get bigger and the path gets shorter.

- Path: **7 steps** (0 to 6). Step 0 Battle, step 6 Boss. Steps 1 to 5 offer 3 doors. Shop guaranteed at step 3 and step 5.
- Tiers (draw 3):

| tier | steps | categories | words | slots | columns | faceDown |
|---|---|---|---|---|---|---|
| T1 | 0 to 1 | 6 | [4,5] | 3 | 5 | [0,1,2,2,3] |
| T2 | 2 to 3 | 7 | [4,6] | 3 | 6 | [1,1,2,2,3,3] |
| T3 | 4 to 5 | 8 | [5,6] | 4 | 6 | [1,2,2,3,3,4] |
| Boss | 6 | 8 | [5,7] | 3 | 7 | [1,2,2,3,3,4,4] |

- **Tougher deal picking**: for each floor, generate `candidates` solver-checked deals from seeds `${seed}`, `${seed}/1`, ... and keep the one with the highest par. Candidates: T1 2, T2 3, T3 4, Boss 5. Deterministic for a seed. Keep the whole generation under about 1.5 s in the worker (measure).
- Base undo charges: **1** per floor (was 3).
- Elite floors add their trait as before; the boss gets 2 traits.

## 3. Upgrades that change how you play

Upgrades are applied to the dealt state **after** par is computed, as additive transforms that only add options (so a winnable deal stays winnable, and anything an upgrade saves is fuel you keep). Remove `thinDeck`, `shallow` and `stamina` (they reshaped the deal or were pure bumps).

### New rule-bending powers

| id | name | max | rarity | effect |
|---|---|---|---|---|
| pocket | Pocket | 2 | rare | +1 pocket per level: a cell that holds any one card. Any single card may move into an empty pocket, and out of it to anywhere that card could legally go. |
| bury | Bury | 3 | common | +1 charge per floor per level: send the top card of a column or the waste to the bottom of the stock. Costs no fuel. |
| dig | Dig | 2 | rare | +1 charge per floor per level: lift the top face-down card of a column onto the top of the waste, face up. Costs no fuel. |
| extraSlot | Extra Slot | 1 | epic | +1 slot (now a transform, applies from the next floor) |
| spareColumn | Spare Column | 1 | epic | +1 truly empty column (transform) |
| lightTouch | Light Touch | 2 | epic | stock turns one fewer card (transform) |
| reserve | Reserve Tank | 3 | common | +12 fuel now, and +3 fuel at the start of every floor per level |
| magnet | Magnet | 2 | rare | each category completed gives back 2 fuel per level |

Kept: rewind (+1 undo per level now, max 3), peek, oracle, greed, wisdom, vitality, overdrive, secondWind, all runes. Runes that refunded moves now refund fuel. Change Short Rune to "+1 fuel every second short word" so more runes touch the scarce resource; keep the others.

Evolutions: replace Chronomancer's requirement Stamina 2 with Reserve 2. Add **Deep Pockets** (Pocket 2 + Bury 2): pockets also accept a run of up to 3 cards of one category.  Leave Third Eye, Midas, Polyglot.

Power moves (bury, dig) are run-layer actions that go through the floor history, so undo can take them back (the charge comes back too). They are not part of `listLegalMoves`, so the solver, par and hints never assume them.

### Shop and chests

- Shop stock leans toward powers: at least 2 of the 4 offers are from {pocket, bury, dig, extraSlot, spareColumn, lightTouch} when any is available.
- Prices up by about 30% (common 20, rare 32, epic 50, legendary 75), heal 15, cleanse 30.
- XP curve: `xpToNext(L) = 8 + 4 * L` (floors have about twice as many words now). Aim: about one level-up per floor plus chests. Measure with the simulator and adjust.

## 4. Engine work

- `GameState.pockets: (CardId | null)[]` (default `[]`), `PileRef { pile: 'pocket'; index }` as source (count 1) and destination (count 1, empty pocket only). With Deep Pockets the run layer can set `pocketRun: 3` on the state (default 1) to allow runs. Include pockets in `listLegalMoves` and `stateKey` (sorted, since pockets are interchangeable). Pockets only exist when an upgrade adds them, so dealing and par are unaffected.
- `applyBury(state, from: PileRef): GameState | null` and `applyDig(state, column): GameState | null`: pure, return null when not possible (empty source, locked column, no face-down card). Bury counts as no move (moves unchanged). Dig puts the card on top of the waste and leaves the column's face-up cards in place.
- Transforms: `addSlot(state)`, `addEmptyColumn(state)`, `addPockets(state, n)`, `setDrawCount(state, n)`.
- `generateToughDeal(pack, config, seed, { candidates, mods, maxNodes })` returning the highest-par candidate.
- Tests for each, including that the solver still finds wins with pockets present (so hints work) and that bury/dig respect locks.

## 5. Balance simulator (needed before tuning)

`scripts/sim-run.ts`: plays whole runs with two bots and prints, per tier, median par, grant, moves used and fuel at the end of each floor, plus win rate over 50 seeds.

- **Solver bot**: plays the solver's short line on every floor (the best case; it should bank a lot of fuel and always win).
- **Greedy bot**: never looks at hidden cards. Each turn: send a word to an open matching slot; else open a slot with a category card; else a move that flips a face-down card; else a column-to-column move that frees a run (no ping-pong, track seen states); else draw; recycle when the stock is empty. Uses no powers. When it repeats a state too many times, it gives up the floor.

Targets for the numbers in this doc (adjust tuning until they hold, and report the final values):

- Greedy bot: loses most runs, typically by step 3 to 4, burning hearts on fuel.
- Solver bot: wins every run with a large fuel surplus.
- A human sits between. The run should be winnable for a careful player with a few good upgrades, and lost by careless play.

## 6. UI work

- Fuel tank in the HUD replacing the fuse: number, grant tick on floor start, hot under 15 fuel, pulsing at 5.
- Pockets row (cells next to the stock/waste row or under the slots; fit the layout on a 390 px phone with the Boss tier plus 2 pockets plus Spare Column).
- Action bar: Undo, Bury, Dig, Peek, Hint, Pause (hide powers with 0 charges and no upgrade; overflow into a "Powers" tray if more than 5 buttons). Bury: tap Bury, then tap a column top or the waste. Dig: tap Dig, then tap a column with face-down cards. Clear "choose a card" note like peek mode.
- Floor end tally shows fuel in, fuel spent, fuel banked, Perfect bonus.
- Title screen tagline and the map reflect 7 steps.

## Ground rules

Same as R0: no tracking, public repo, no new dependencies, no per-category colours, no legal-destination highlighting. Avoid the words "load-bearing", "genuinely" and "structural".
