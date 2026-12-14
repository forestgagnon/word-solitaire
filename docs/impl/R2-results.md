# R2 results: run layer

Code in `src/run` (import from `src/run/index.ts`), tests in `tests/run`. Pure TypeScript, no DOM. `RunState` is plain JSON.

## Phase flow

```
newRun -> map (doors for step)
map --chooseDoor(battle|elite|boss)--> map with pendingDeal  --UI deals--> beginFloor --> floor
map --chooseDoor(shop|campfire|altar)--> shop | campfire | altar
floor --playMove/giveUp--> floor | levelup | floorEnd
levelup --pickLevelUp/skipLevelUp (queue empty)--> floor, or floorEnd if the floor already ended
floorEnd --continueAfterFloor-->
    won  boss   -> over (won)
    won  elite  -> chest -> openChest -> closeChest -> map (step+1)
    won  battle -> map (step+1)
    lost, hearts 0 -> over (lost)
    lost boss    -> map (same step), pendingDeal with seed ...:floor:8:<retry+1>
    lost other   -> map (step+1), no reward
shop --leaveShop--> map (step+1)      campfire --campfire()--> map (step+1)
altar --decline--> map (step+1)       altar --accept--> chest (curse added) -> closeChest -> map (step+1)
```

Order inside `playMove`: the move is scored in full (combo, word XP, runes, Midas gold, categories with gold, XP, Magnet refund, Chronomancer refill), then a win is checked (win rewards added), otherwise the budget (`movesUsed >= budget`, a win on the last move counts as a win), then `budgetLow`. If level-ups are queued the phase is `levelup` (resuming to `floor` or `floorEnd`), else `floorEnd` when the floor ended.

## API

```ts
newRun(seed: string): RunState
chooseDoor(run, index): RunState
beginFloor(run, deal: { state: GameState; par: number }): RunState
playMove(run, move: Move): { run; events: FxEvent[] }
undo(run): { run; events: FxEvent[] }
giveUp(run): { run; events: FxEvent[] }
peek(run, cardId): RunState          // spends a charge, display is the UI's job
useHint(run): RunState               // spends a charge
pickLevelUp(run, index): RunState
rerollLevelUp(run): RunState         // once per level-up
skipLevelUp(run): RunState           // +5 gold
levelUpOffer(run): UpgradeId[]
continueAfterFloor(run): RunState
openChest(run): { run; results: ChestResult[] }
closeChest(run): RunState
shopBuy(run, index) / shopHeal(run) / shopCleanse(run, curse) / shopReroll(run) / leaveShop(run): RunState
campfire(run, { kind: 'heal' } | { kind: 'upgrade'; id }): RunState
campfireUpgrades(run): UpgradeId[]
altar(run, accept: boolean): RunState
score(run): number
movesUsed(floor): number             // max(0, game.moves - refund)
eligibleEvolution(run): EvolutionId | null
floorSpec(run, step, kind, traits?): FloorSpec   // { config, mods, traits, tier, budgetMult }
floorBudget(par, mult, run): number
makeDoors(seed, step): Door[]
// score.ts: xpToNext, comboMultiplier, wordXp, plainXp, goldGain, applyXp, checkRunes, computeScore
// storage.ts: loadRun/saveRun/clearRun, loadSettings/saveSettings, loadRecords/saveRecords,
//             recordRunStart(records), recordRunEnd(records, run, score), parseRun/serializeRun
```

Illegal calls (wrong phase, no charge, bad index, not enough gold) return the same `run` object, so `next === run` means "nothing happened".

```ts
type FxEvent =
  | { type: 'xp'; amount: number; cardId?: CardId }
  | { type: 'gold'; amount: number; cardId?: CardId }
  | { type: 'combo'; n: number }
  | { type: 'comboBreak' }
  | { type: 'rune'; id: RuneId; label: string; cardId: CardId }
  | { type: 'category'; categoryId: CategoryId; slot: number }
  | { type: 'levelUp'; level: number }
  | { type: 'budgetLow' }
  | { type: 'floorWon' }
  | { type: 'floorLost' }
  | { type: 'heartLost'; amount: number }
  | { type: 'secondWind' }
  | { type: 'refund'; amount: number };
```

## Notes for the UI

- Whenever `run.pendingDeal` is non-null (after `chooseDoor`, after a failed boss, or after a reload), call `generateWinnableDeal(pack, spec.config, seed, { mods: spec.mods })` and then `beginFloor`.
- Save with `saveRun` after every action. `serializeRun` stores past undo states as differences from the present state, so the card table is not repeated per move.
- Call `recordRunStart` on `newRun` and `recordRunEnd` once when the phase becomes `over`.
- Third Eye's start-of-floor reveal is display only: check `run.evolutions`.

## Deviations from R0

- Level-up queue and offer live on `run.levelUp`, not in the floor (the queue can outlive a floor's last move and the floor object is dropped when you leave floorEnd).
- Boss win goes through `floorEnd` and then `continueAfterFloor` to `over`, so the tally screen shows. Boss wins give no chest.
- Spare Column adds one column dealt with no face-down cards (the engine always deals one face-up card per column, so a truly empty column cannot be expressed in `DealConfig`).
- `floorSpec` takes the door's traits as a fourth argument, because traits are drawn when the doors are made and shown on the map.
- Undo keeps the refund counter (movesUsed never goes below 0), and refunds are only given the first time a card or category is rewarded, so they cannot be farmed.
- Category and floor-win XP use Wisdom but not the combo multiplier. Word XP is rounded and never below the base.
- Added `closeChest` (needed to leave the chest screen), `secondWind` event and an `amount` on `heartLost`.
- `bestStep` records the highest floor number reached (1 to 9).
- Chest rolls pick one upgrade level per roll, so a 5-level chest can raise one upgrade several times.
