# R0: Word Rogue (roguelike experiment)

Working title **Word Rogue** (codename, like "Word Solitaire"). This branch turns the finished word solitaire game into a roguelike run. It is an experiment, deployed at `/word-solitaire/rogue/` next to the main game, which stays untouched.

Design goals, in order:

1. A run lasts about 20 minutes, can be lost, and can be restarted at once.
2. Constant small rewards while playing well, with the loud, generous feedback of the swarm-survivor genre: XP gems that fly to a bar, mid-floor level-ups with pick-one-of-three, chests that spin, coin showers, combo counters, screen shake. Use the genre as inspiration for feel only. Never copy names, art, icons, sounds or layouts from any existing game.
3. Our own twist, built on words: **runes** are upgrades that trigger on the letters and shape of the word you just placed, and **bosses warp the text** on the cards (hidden vowels, mirrored words, chained columns).
4. The base game's rules still hold: no ads, no tracking, no real-money anything, no streaks or nags, no per-category colours, no legal-destination highlighting, no auto-moves, every deal solver-checked as winnable, draw 3 by default. In-run gold and XP reset every run; the only thing kept between runs is a small local records table.

## 1. The run

- A run is a path of **9 steps** (0 to 8). Step 0 is always a Battle. Step 8 is always the Boss. Steps 1 to 7 each offer **3 doors**; the player picks one. At least one door per step is a Battle. Steps 4 and 7 always include a Shop door.
- Door kinds: **Battle** (a floor), **Elite** (a floor with one boss trait, ends with a chest), **Shop**, **Campfire** (heal 1 heart, or +1 level to an owned upgrade), **Altar** (accept a random curse for a chest; may be declined).
- Door weights for steps 1 to 7 (before the guarantees): Battle 45, Elite 20, Shop 12, Campfire 12, Altar 11. No repeated kind within one step's three doors except Battle.
- A floor is one solitaire deal. Typical floor: 2 to 3 minutes. A run is about 6 to 8 floors.
- **Hearts**: start 3 of max 3. Failing a floor costs 1 heart (2 for the boss). At 0 hearts the run is over. After a failed non-boss floor you go on to the next step with no reward. After a failed boss with hearts left you face the boss again with a fresh deal.
- **Winning the run**: clear the boss.
- **Restart**: one tap from the pause menu and from the run-over screen. A run in progress is saved after every action and resumes on reload.

## 2. A floor

### Deal shape by step (draw 3 throughout)

| tier | steps | categories | words | slots | columns | faceDown |
|---|---|---|---|---|---|---|
| T1 | 0 to 2 | 4 | [3,4] | 2 | 4 | [0,1,1,2] |
| T2 | 3 to 5 | 5 | [4,5] | 3 | 5 | [0,1,1,2,2] |
| T3 | 6 to 7 | 6 | [4,5] | 3 | 5 | [0,1,2,2,3] |
| Boss | 8 | 7 | [4,6] | 3 | 6 | [1,1,2,2,3,3] |

Upgrades and curses then adjust this (section 4). Slots never drop below 1 or exceed categories. Words min never below 3.

### Move budget (the pressure)

Every move counts, draws and recycles included, as in the base game. Each floor has a **budget**:

`budget = ceil(par * mult) + 6 * staminaLevel`, then `* 0.85` (rounded up) with the Short Fuse curse.

`mult`: T1 2.4, T2 2.1, T3 1.9, Boss 1.8. Par comes from the solver's short line (`generateWinnableDeal`), which knows hidden cards, so the multiplier is generous on purpose. These are tunables in one place (`src/run/tuning.ts`).

When `moves >= budget` and the floor is not won, the floor is lost. A **Give up** button ends the floor as a loss at once.

The budget shows as a **fuse** bar that burns down; under 25% it turns hot and pulses, under 10% it shakes.

### Charges per floor

- **Undo**: 3 per floor (+2 per Rewind level). Undo restores the previous board fully (moves too). XP, gold and levels already earned are kept; undo resets the combo to 0. To stop farming, a word card earns XP only the **first** time that card enters a slot this floor (track `scoredCards: CardId[]`), and a category earns its completion reward only once.
- **Peek**: 0 base (+1 per Peek level). Tap a face-down card to see its text for 1.5 s. Display only, no state change.
- **Hint**: 0 base (+1 per Oracle level). Uses the existing solver hint.

### Combo

`combo` counts consecutive moves that put at least one word into a slot. A draw, a recycle, or a move that sends nothing to a slot resets it to 0 (a column-to-column move resets it too). XP multiplier: `1 + 0.5 * floor(combo / 3)` (the Overdrive upgrade lowers 3 to 2).

### XP and levels

- Each word card entering a slot for the first time this floor: 1 XP (times combo multiplier, times Wisdom bonus, plus rune bonuses).
- Completing a category: 4 XP.
- Winning the floor: 3 XP (Elite 6, Boss 10).
- Level `L` to `L+1` needs `4 + 3 * L` XP (L starts at 1). XP carries over.
- A level-up pauses play (after the move's animation settles, about 450 ms) and offers **3 upgrade cards**. The player picks one, or **Reroll** once per level-up, or **Skip** for +5 gold. Several level-ups from one move queue up one after another.

### Gold

- Category complete: +3.
- Floor win: +5 (Elite +10, Boss +25), plus `floor((budget - moves) / 3)` for leftover budget.
- Greed: +25% per level on all gold gains (round down, at least the base).
- Shop prices: common 15, rare 25, epic 40, legendary 60; heal 1 heart 12; cleanse one curse 25; reroll stock 5.

### Records and score

Score at run end: `100 * floorsCleared + 20 * level + gold + (500 if boss cleared)`. Records kept locally: best score, runs started, runs won, best floor reached. No streaks.

## 3. Upgrades

Each upgrade has a max level and a rarity (common, rare, epic, legendary). Level-up offers draw 3 distinct upgrades that are not maxed, weighted by rarity: common 60, rare 28, epic 10, legendary 2. Upgrades marked *next floor* change the deal shape and apply from the next floor dealt; all others apply at once.

### Powers

| id | name | max | rarity | effect per level |
|---|---|---|---|---|
| rewind | Rewind | 3 | common | +2 undo charges per floor |
| peek | Peek | 3 | common | +1 peek per floor |
| oracle | Oracle | 2 | rare | +1 hint per floor |
| stamina | Stamina | 3 | common | +6 budget |
| magnet | Magnet | 2 | rare | completing a category refunds 3 moves per level (moves counter goes down, never below 0) |
| greed | Greed | 3 | common | +25% gold |
| wisdom | Wisdom | 3 | common | +20% XP |
| vitality | Vitality | 2 | rare | +1 max heart and heal 1 |
| overdrive | Overdrive | 1 | rare | combo steps every 2 instead of 3 |
| extraSlot | Extra Slot | 2 | epic | +1 slot (*next floor*) |
| spareColumn | Spare Column | 1 | epic | +1 empty column (*next floor*) |
| lightTouch | Light Touch | 2 | epic | stock turns 1 fewer card (3 to 2 to 1) (*next floor*) |
| thinDeck | Thin Deck | 1 | rare | words per category -1 (min 3) (*next floor*) |
| shallow | Shallow Graves | 1 | rare | -1 face-down card in every column that has 2 or more (*next floor*) |
| secondWind | Second Wind | 1 | legendary | the first floor loss this run costs no heart |

Magnet note: refunding moves changes `state.moves`. Do it in the run layer by lowering a separate `refund` counter: `movesUsed = game.moves - refund`. Do not touch the game state.

### Runes (the word twist)

Runes trigger when a word card enters a slot for the first time this floor. They look only at the word just placed, its category name, and the previous placed word, all of which the player already sees, so they give nothing away. Each rune fires a named pop-up ("LONG!", "TWIN!") over the slot.

| id | name | max | rarity | trigger | reward per level |
|---|---|---|---|---|---|
| runeLong | Long Rune | 3 | common | word has 8+ letters (letters only) | +2 XP |
| runeShort | Short Rune | 3 | common | word has 4 or fewer letters | +1 XP |
| runeTwin | Twin Rune | 2 | rare | same first letter as the previous word placed this floor | +1 combo |
| runeEcho | Echo Rune | 2 | rare | first letter equals the first letter of its category name | +3 XP |
| runeVowel | Vowel Rune | 2 | rare | 4+ vowels (a e i o u) | refund 1 move |
| runeDouble | Double Rune | 2 | common | contains a doubled letter (apple, moss) | +1 gold |
| runeSpace | Space Rune | 2 | rare | entry has two or more words (hot dog) | +3 gold |

Letter checks are case-insensitive and ignore anything that is not a letter.

### Evolutions

A chest offers an evolution, instead of a roll, when its requirements are met and it is not owned yet. Evolutions are shown with a unique gold-and-prism frame.

| id | name | requires | effect |
|---|---|---|---|
| thirdEye | Third Eye | Peek 3 + Oracle 1 | peeks are unlimited; at floor start every face-down card shows its text for 1.2 s |
| chronomancer | Chronomancer | Rewind 3 + Stamina 2 | undo charges refill on each category completion |
| midas | Midas | Greed 3 + Magnet 1 | category gold x2 and +1 gold per word placed |
| polyglot | Polyglot | any 3 runes at level 2+ | every rune reward is doubled |

### Chests

Elite win, Boss win and Altar give a chest. If an evolution is available, the chest gives it. Otherwise it rolls 1 upgrade level (70%), 3 (25%) or 5 (5%), each a random non-maxed upgrade (weighted as level-ups). The chest screen plays a reel that spins through upgrade icons and lands on each result in turn.

## 4. Curses and boss traits

### Curses (persistent for the run; from the Altar; Shop can cleanse)

| id | name | effect |
|---|---|---|
| chains | Chains | one column (chosen by the deal's rng) is locked until 1 category is complete |
| decoys | Decoys | +2 decoy cards per floor |
| shortFuse | Short Fuse | budget x0.85 |
| stingy | Stingy Stock | at most 2 recycles per floor |
| crowded | Crowded | +1 category per floor |
| fog | Fog | in columns, only the top face-up card shows its text; the others show a rune pattern |

### Boss traits (per floor: Elite gets 1, Boss gets 2, drawn by the run rng, never the same twice in one floor)

| id | name | effect |
|---|---|---|
| censor | The Censor | vowels on face-up column cards except the top card show as a dot |
| mirror | The Mirror | text on face-up column cards except the top card is shown reversed |
| warden | The Warden | two columns locked, until 1 and 2 categories are complete |
| hoarder | The Hoarder | -1 slot, +3 decoys |

Display-only effects (fog, censor, mirror, peek, third eye) change only what is drawn. The accessible label of a hidden or warped card must say "Hidden card" so screen readers do not leak it either; selected cards and cards being dragged show the same warped text.

### Decoys

A decoy is a word card from a category **not** in the deal (pick from the pack, skipping words that clash with any dealt word after `normalizeWord`, and categories in an `excludeWith` relation with dealt ones). It belongs to no slot and nothing stacks on it. It can go to an empty column, or to the **Pit**, a new pile in the top row that only accepts decoys (one at a time, from the waste or a column top). Each decoy sent to the Pit is a move. Decoys are not needed for the win.

### Locks

A locked column cannot be a source or a destination, and its cards stay as dealt. It unlocks when `completed.length >= until`. Shown with chains and the number of completions still needed.

## 5. Engine changes (src/game, src/solver)

Keep the base rules, add the following. Everything stays pure and deterministic.

- `DealConfig.drawCount: 1 | 2 | 3`.
- `Card.kind: 'category' | 'word' | 'decoy'`. A decoy gets a unique `categoryId` like `decoy:<n>` that is not in `categories` and never matches anything.
- `GameState` gets: `pit: CardId[]`, `recycles: number`, `maxRecycles: number | null`, `locks: { column: number; until: number }[]`.
- `PileRef` gets `{ pile: 'pit' }` (destination only).
- Rules: a decoy run is the decoy alone; it may move to an empty column or the pit; nothing may move onto a decoy. `recycle` is illegal when `maxRecycles !== null && recycles >= maxRecycles`; applying a recycle increments `recycles`. A column whose lock is active is neither a source nor a destination; locks with `completed.length >= until` are inactive (keep them in the array; derive active-ness).
- `listLegalMoves` adds pit moves; `stateKey` includes pit length, `recycles` when `maxRecycles !== null`, and active locks. `shorten` heuristic must ignore decoys.
- `dealGame(pack, config, seed, mods?: DealMods)` with `DealMods = { decoys?: number; locks?: number[] /* the until value of each lock */; maxRecycles?: number | null }`. Decoys are shuffled into the deck with everything else. Locked columns are distinct, chosen with the deal rng, and must not be a column that starts empty. Without mods the result for a given seed must be exactly what it is today (existing tests and the daily deal rely on it): draw any extra rng values only after the existing dealing is done, or from a second rng seeded with `seed + ':mods'`.
- `generateWinnableDeal(..., opts)` passes `opts.mods` to `dealGame`; the worker protocol carries it.
- Tests for all of the above, including: solver wins a deal with decoys, a lock and a recycle limit; a deal with locks never locks every column; no mods means identical states to before for a set of seeds.

## 6. Run layer (src/run, pure TypeScript)

All run logic is pure functions over a serialisable `RunState`, tested with Vitest, no DOM. Randomness comes from `createRng` with derived seeds like `${run.seed}:doors:${step}` or `${run.seed}:levelup:${level}:${rerolls}`, so no rng state needs saving and the same choices give the same run.

Files:

- `types.ts`: `RunState`, `FloorState`, `Phase` (`'map' | 'floor' | 'levelup' | 'floorEnd' | 'chest' | 'shop' | 'campfire' | 'altar' | 'over'`), `Door`, `UpgradeId`, `CurseId`, `TraitId`, `EvolutionId`, `FxEvent`.
- `catalog.ts`: the tables in sections 3 and 4 as data, with display name, short description, rarity, max level and an `icon` key (the UI maps keys to SVG).
- `tuning.ts`: every number from this document.
- `map.ts`: door generation per step.
- `floor.ts`: `floorSpec(run, step, kind)` returns `{ config, mods, traits, tier, budgetMult }` from tier, upgrades, curses and traits.
- `score.ts`: XP, combo, runes, gold, level thresholds.
- `run.ts`: the reducer. Suggested API (names may change if the reasons are given):
  - `newRun(seed): RunState`
  - `chooseDoor(run, index)`
  - `beginFloor(run, deal: { state, par })` after the UI has fetched a solver-checked deal for `floorSpec`
  - `playMove(run, move): { run, events: FxEvent[] }` applies the move through `play()` on the floor history, scores it, queues level-ups, checks win and budget
  - `undo(run)`, `peek(run, cardId)`, `useHint(run)` (charge only; the UI asks the solver)
  - `pickLevelUp(run, index)`, `rerollLevelUp(run)`, `skipLevelUp(run)`
  - `giveUp(run)`, `continueAfterFloor(run)`
  - `openChest(run)` returns the results the reel shows
  - `shopBuy(run, index)`, `shopHeal(run)`, `shopCleanse(run, curse)`, `shopReroll(run)`, `leaveShop(run)`
  - `campfire(run, choice)`, `altar(run, accept)`
  - `score(run)`
- `storage.ts`: keys `wr:v1:run`, `wr:v1:settings` (`sound`, `haptics`, `reducedMotion: 'system' | 'on' | 'off'`), `wr:v1:records`. Never the base game's `ws:` keys.

`FxEvent` is what the UI animates. At least: `xp { amount, cardId }`, `gold { amount, cardId? }`, `combo { n }`, `comboBreak`, `rune { id, label, cardId }`, `category { categoryId, slot }`, `levelUp { level }`, `budgetLow`, `floorWon`, `floorLost`, `heartLost`, `refund { amount }`.

## 7. Visual direction: loud, juicy, original

Not minimalist. Night-time arcade survival look, our own art.

- **Palette**: deep indigo-to-black background with a slow drifting starfield and embers (canvas), a soft vignette, and a faint ground pattern drawn with CSS gradients. Accent neon: XP cyan `#3ef0ff`, gold `#ffd34d`, danger magenta-red `#ff3d6e`, level-up violet `#b26bff`. Rarity frames: common silver, rare cyan, epic violet, legendary gold, evolution prism (animated conic gradient). None of these colours ever depend on a card's category.
- **Type**: `@fontsource/pixelify-sans` (OFL) for HUD numbers, titles, banners and pop-ups. Card words stay in a bold, very readable sans (system UI stack, weight 800) so words are always legible.
- **Cards**: chunky "sticker" tiles: dark slate face with a 2px bright outline, a hard offset shadow, rounded corners, slight bevel. Category cards have a gold frame and a small crown glyph. Face-down cards: animated rune pattern with a sweeping foil sheen. Decoys look like normal words until they reach the pit (the player has to spot them).
- **HUD top**: full-width XP bar (cyan, glowing, with tick shimmer when filling) with a level badge; hearts (pixel hearts that shatter when lost); gold counter that rolls up; step indicator "FLOOR 3 / 9" with the door icon; the fuse bar for the move budget with `moves / budget`.
- **Bottom action bar**: Undo (charges), Peek (charges), Hint (charges), Pause. Charges show as pips. Buttons are big, chunky, with press squish.
- **Feedback per event**:
  - word into slot: an XP gem pops from the card, arcs to the XP bar with a trail, "+1" float text, small pitch-rising blip (pitch rises with combo).
  - combo: a counter on the right edge, "x4 COMBO", scaling bounce on each step, crackle at multiplier steps; a break makes it crumble.
  - rune: its name slams in over the slot ("TWIN!") with a short burst.
  - category complete: slot bursts into particles, coins spray and fly to the gold counter, 120 ms white flash, 6px screen shake, banner "BIRDS CLEARED".
  - level up: time stops, background darkens, radial rays spin behind "LEVEL UP!", three upgrade cards fly in with rarity glow; picking one stamps it and bursts.
  - floor won: "FLOOR CLEARED" slam, tally counts up leftover moves into gold with coin rain.
  - floor lost: red flash, the fuse sputters out, a heart shatters.
  - chest: chest bounces, cracks open with light beams, reel spins and lands with a fanfare.
- **Screens**: Title (big animated logo, Start run, Continue, records, sound toggle), Map (vertical path of the 9 steps, the 3 doors for the current step as big animated door cards with icons and a one-line description; Elite and Boss show their traits), Floor, Level-up modal, Floor end, Chest, Shop, Campfire, Altar, Run over / Victory (score tally, records, New run).
- **Icons**: our own inline SVGs (simple chunky shapes), one per upgrade, curse, trait and door. No icon fonts, no external images.
- **Sound**: tiny WebAudio synth, no audio files: gem blip (pitch with combo), coin clink, level-up arpeggio, chest fanfare, heart break, button tick. Default on; toggle on the title screen and in pause. Audio starts only after the first tap.
- **Motion**: honour `prefers-reduced-motion` and the setting: no shake, no flash, particles cut to a few, reels skip to results.
- **Performance**: one full-screen canvas for particles, `requestAnimationFrame` only while particles live, cap at about 300 particles, devicePixelRatio capped at 2. Must stay smooth on a mid-range phone.
- No legal-destination highlighting, ever. Selection highlight of the picked card only, as in the base game.

## 8. Deploy

- The experiment lives on branch `claude/project-thread-xgyvgh` and builds with `base: './'`, so it works under `/word-solitaire/rogue/`.
- Its PWA manifest is its own: name "Word Rogue", scope `./`, new theme colours. Storage keys are its own (`wr:`), so it never touches the main game's saves.
- The Pages workflow on `main` builds main into `dist/` and then, if the branch exists, builds the branch into `dist/rogue/` in a step that may fail without stopping main's deploy. Main's service worker gets `navigateFallbackDenylist: [/\/rogue\//]` so it never answers navigations to the experiment.
- A small workflow on the branch (`rogue-deploy.yml`) runs on push to the branch and triggers the Pages workflow on `main` with `workflow_dispatch`, so a push to the experiment redeploys the site with main unchanged.

## 9. Work split

- **R1 engine** (section 5): `src/game`, `src/solver`, `tests/game`, `tests/solver`, scripts if needed.
- **R2 run layer** (section 6): `src/run`, `tests/run`.
- **R3 UI and juice** (section 7): `src/app`, `src/components`, `src/fx`, `src/styles`, `index.html`, `vite.config.ts`, removal of main-game-only screens that no longer apply (daily deal, stats sheet, intro), README section.

Ground rules for every part: no tracking or network calls at runtime, no new dependency except `@fontsource/pixelify-sans`, public repo so no secrets or private notes, plain wording in docs and UI. Avoid the words "load-bearing", "genuinely" and "structural".
