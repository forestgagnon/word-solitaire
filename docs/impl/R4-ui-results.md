# R4: UI results

Section 6 of R4 plus two engine follow-ups.

## Engine follow-ups

- `generateToughDeal` drops candidates whose par is above 1.5x the lowest candidate par (`TOUGH_PAR_SPREAD`), then keeps the highest of the rest. `parCap` in the run layer stays as a second guard. Test in `tests/solver/pockets.test.ts`.
- Worker protocol has a `tough` request (`protocol.ts`, `handle.ts`, `client.ts` `tough()`). `useRun` asks the worker and falls back to the main thread if the request fails or times out. In headless Chromium a boss floor deals in about 3.6 s from door tap to board, off the main thread (the HUD stays responsive; the "Dealing" note shows).

## UI

- Fuel tank (`Hud.tsx` `FuelTank`): drop icon, 60-fuel gauge with ticks every 10, big number, "+N" tick on `fuelGrant`, hot under 15, pulsing and shaking at 5 or less. On `fuelBurn` a heart drops into the tank, the gauge flares and a gold "+20" tick shows. The old fuse is gone; no "budget" wording is left in `src`.
- Pockets (`PocketRow.tsx`): a row under the top row (in the left rail in landscape), cells 0.62 card heights tall showing the top part of their cards, stacked with a small step for Deep Pockets runs. Tap and drag work as source and destination: `Tap` has `{ on: 'pocket', index, cardIndex }`, `parsePileAttr` reads `pocket-N`, `useDrag` lifts pocket runs, `handleTap` selects, deselects and moves. No legal-destination highlight.
- `computeLayout` takes `pockets` and reserves the row (portrait: height; landscape: rail). Tests cover Boss + Spare Column + 2 pockets at 390x844.
- Action bar: Undo, Bury, Dig, Peek, Hint, Pause. Bury, Dig, Peek and Hint hide at 0 charges unless the upgrade is owned (Third Eye keeps Peek). More than 5 buttons gives the compact row (smaller buttons, one line). Landscape stacks them in a column.
- Bury mode: tap Bury, then the waste or a column (note "Tap a card to bury it."). Dig mode: tap Dig, then a column with face-down cards (note "Tap a column with face-down cards."). A refused target shakes and stays in the mode; Escape, tapping the button again, or tapping the stock leaves it. Peek, Bury and Dig never wait together. Logic is `powerTap` in `ui/controller.ts`; `useRun` has `powerMode`, `togglePower`, `cancelModes`, `powerFx`.
- Power effects (small, no particles): bury sends a face-up ghost card sinking to the stock; dig sends a face-down ghost rising to the waste; the landing pile gets a short pulse and a soft tick. None under reduced motion.
- Floor end tally: fuel granted, fuel spent (moves), burned for fuel (only if a heart was burned), fuel banked, XP, gold, and "Perfect! (par N)" or "Under the grant" gold.
- Title tagline "Seven floors. One tank of fuel. Beat the boss."; the map and HUD use `STEPS` (7).
- Icons redrawn: `reserve` (jerry can), `pocket`, `deepPockets`, `bury`, `dig`, plus new `fuel`.
- Fx mapping: `fuelGrant` is a tick and a pulse only; `fuelBurn` is a red burst and ring (cyan burst, no ring when free, since Second Wind); `fuelLow` sparks the tank; `refund` floats "+N fuel". Target `fuse` is now `fuel`. `beginFloorFx` is used so the grant event reaches the HUD.

## Tests

`tests/ui`: layout (pockets), drag attr, controller (pocket taps, `powerTap`), fx (fuel), render (fuel hot/critical, pocket tap, hidden/shown powers, bury and dig modes, tally, title and map). `tests/solver`: par spread, `client.tough`. `typecheck`, `npm test` (359), `build` and `tests/pwa` pass.

## Screenshots

`/tmp/r4-shots/` (`p390-*` at 390x844, `d1280-*` at 1280x800): boss-full, bury-mode, bury-fly, dig-mode, dig-fly, pocket-filled, fuel-hot, fuel-critical, fuel-burn, floor-end.

## Known gaps

- The gauge saturates at 60 fuel; banked fuel above that only shows in the number.
- At 390 px the Boss + Spare Column board is width-limited (8 columns, about 42 px cards); long words such as "mouthguard" wrap mid-word at the 6 px floor (existing behaviour).
- A pocket stack of 3 shows only the top strip of each card.
- Dig and bury flights are DOM ghosts measured before the state change; if the source card is not on screen no flight plays.
- Sounds for bury and dig reuse the button tick.
