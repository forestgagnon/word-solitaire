# R3a results: roguelike shell, screens and style

The base game's app shell is replaced by the run. Engine, solver and run layer are used as they are (no changes in `src/run`).

## Shell

- `src/app/useRun.ts`: one hook holds the `RunState`, saves it after every action (`wr:` keys), records run start and end, and exposes an action for every run reducer. When `run.pendingDeal` is set it asks the worker for a solver-checked deal (`maxNodes: 5000`, `maxAttempts: 50`, the floor's mods) and falls back to `generateWinnableDeal` on the main thread, then calls `beginFloor`. Taps go through `ui/controller.ts` `handleTap` and then `playMove`; drops go through `dropMove`. The latest `FxEvent[]` of each action is kept as `fx = { id, events }` (id increases), which R3b can build particles on.
- Hints: the charge is spent only when the solver returns a move, then `applyHint` draws the usual dashed mark. Peek: the Peek button turns on peek mode, the next tap on a face-down card shows its text for 1.5 s and spends a charge through `run.peek` (free with Third Eye). Third Eye also shows every face-down card for 1.2 s when a floor starts.
- `?dev` in the address adds `window.__run` (`run`, `set(fn)`, `lib`, `game`, `solve`) for screenshots and manual checks. Without it nothing is exposed.
- Screens in `src/components/rogue/`: `Title`, `MapScreen`, `FloorScreen` (+ `Hud`), `Places` (level-up, floor end, chest, shop, campfire, altar), `Title.tsx` also has pause and run over. `icons.tsx` has one inline SVG per catalog icon key (upgrades, runes, evolutions, curses, traits, doors) plus interface icons. `common.tsx` has the backdrop, item cards with rarity frames, the owned-things tray, hearts and gold.
- Floor effects are simple DOM: float text for XP and gold, rune name slam, category banner, combo counter, white flash and 6 px shake on a category, red flash and heart shatter on a lost floor. None of shake or flash runs when reduced motion is on (system or the in-app setting); looping decoration stops too.

## Board

- Pit pile in the top row when the deal has decoys (`PitView`, `data-pile="pit"`, tap and drag both work). `computeLayout` takes `pit` and reserves a card width for it, so Boss (6 columns, 3 slots, stock, waste, pit) and Extra Slot + Spare Column fit a 320 px phone.
- Locked columns show chains and a badge with completions still needed; a tap on one shakes it and cannot select, drag or drop (`handleTap` and the drag press both check `isColumnLocked`).
- Fog, Censor and Mirror are display-only (`src/ui/warp.ts`): face-up column cards except the top one are drawn warped and labelled "Hidden card". Dragged or selected cards use the same text.
- No legal-destination highlighting and no per-category colour (tests check both).

## Removed

Daily deal, stats sheet, intro, new-game menu, score bar, settings sheet, win dialog, `useGame`, and the `src/ui` modules `daily`, `stats`, `storage`, `settings`, `stuck`, `announce` with their tests. Kept in `src/ui`: controller, destinations, drag, flip, haptics, layout, seed, plus new `warp`.

## Style

`src/styles/app.css` (background, board, cards) and `src/styles/rogue.css` (screens, HUD, modals, effects). Pixelify Sans (latin 400 and 700 only) for titles, HUD labels, banners and buttons. Numbers (levels, XP, moves, gold, prices) use the bold system face because the pixel digits are easy to confuse (1 and 7, 3 and 9). Card words are the system sans at weight 800.

## Tests

`tests/ui/render.test.tsx` covers title, start run, door to floor with in-process solver, HUD moves/budget, stock tap, pause then restart, continue, give up, a saved level-up run (modal, pick), and a saved shop run (prices, disabled buys). New tests for pit and lock taps, warp text, pit layout, and `parsePileAttr('pit')`.

## Known gaps

- No sound yet (the toggle only stores the setting), no particles or flying gems (R3b).
- Phone landscape is usable but tight: the HUD takes about a third of the height.
- Reduced motion "Off" in the app also turns the system preference off (the `motion-full` class skips the CSS media query).
- Long single words in narrow columns on the Boss tier are small (6 to 8 px); there is a 6 px floor.
