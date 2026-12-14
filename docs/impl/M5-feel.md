# Milestone 5: Feel (drag, animation, haptics, layout)

Goal: make the game feel good in the hand. Drag and drop next to tap, smooth card motion, clear feedback, a landscape layout, and a check of text fitting.

Read `PLAN.md` section 4, then `src/components/*`, `src/ui/controller.ts`, `src/ui/destinations.ts`, `src/styles/app.css`, `src/app/useGame.ts`. Other milestones run in parallel: one changes `useGame.ts`, `Toolbar.tsx`, `SettingsSheet.tsx`, `settings.ts` (packs, hints, daily, stats); another changes `vite.config.ts`, `index.html`, `src/main.tsx` (PWA). Keep your edits to those files minimal and additive.

## 0. Ground rules

- No new runtime deps (no animation or gesture libraries). Public repo: no personal data. Avoid the words "load-bearing", "genuinely", "structural".
- The rules engine and the tap controller's behaviour stay as they are. Drag is a second way to issue the same moves.
- Everything respects `prefers-reduced-motion: reduce` (no motion, instant moves).

## 1. Drag and drop (`src/ui/drag.ts` + component wiring)

- Pointer Events on face-up cards (waste top and column cards). Pick = the card plus everything above it in its column (same as tap).
- Start a drag only after the pointer moves 8 px; below that it stays a tap (existing click path). Call `setPointerCapture`.
- While dragging: render the picked run in a fixed-position layer that follows the pointer, offset so the card is lifted ~12 px above the finger (keep the grab point). The original cards get reduced opacity. Highlight legal destinations (use `destinationsFor`), same style as selection highlights.
- Drop target: the pile whose bounding box contains the pointer, or the nearest legal pile whose box overlaps the dragged card by > 30%. Compute boxes once at drag start (`getBoundingClientRect` on elements with `data-pile="column-2"` / `"slot-0"` attributes).
- On drop on a legal pile: issue the move (add `dropMove(from, count, to)` to the game hook API: validates with `canMove` and plays it). Otherwise animate back to the origin (150 ms).
- Pure logic (threshold check, target choice from rects) goes in `src/ui/drag.ts` with unit tests; the DOM glue stays in components or a small `useDrag` hook in `src/app/useDrag.ts`.
- `pointercancel` and loss of capture cancel the drag cleanly.

## 2. Motion

- Card moves (tap or drop): FLIP animation. Before a state change, record each card element's rect keyed by card id (`data-card="<id>"`); after render, invert and play a 180 ms ease-out transform. Implement as a small hook `src/app/useFlip.ts` run on the board. Skip when reduced motion is on.
- Flip of a face-down card: a quick 150 ms scaleX flip.
- Slot completion: the slot's cards gather and fade (300 ms), then the slot shows a small check for 600 ms before going empty.
- Win: a short, calm celebration (cards in the slots area pulse once, or a soft confetti made of CSS-animated words from the deal; under 1.5 s; no sound). Then the win dialog.
- Shake for invalid taps stays as is.

## 3. Haptics

- Settings: add `haptics: boolean` (default false) with a toggle in the settings sheet labelled "Vibration". Hide the toggle when `navigator.vibrate` is not available.
- Vibrate 10 ms on a successful move, 30 ms on a slot completion, a [15, 40, 15] pattern on invalid. Wrap in a helper `src/ui/haptics.ts` that is a no-op when off or unsupported.

## 4. Long-press on a slot or category card

- Holding 450 ms on an open slot or on a face-up category card opens a small popover listing the category name, the words already placed (for a slot), and "N of M placed". No list of remaining words (that would give the puzzle away). Releasing or tapping outside closes it. A long-press must not also fire a tap.

## 5. Layout

- Landscape (`orientation: landscape` and short height): slots and stock/waste move to a left rail, tableau to the right, toolbar compact. Card size computed from available height as well as width so nothing scrolls.
- Long columns: if a column would overflow the viewport, compress the face-up overlap for that column (computed from column length and available height) so the whole column stays visible. No scrolling of the board during play.
- Check text fitting for the longest words in `content/packs/*.json` (12 chars, including spaces like "Sargasso Sea"): words must not overflow or be cut at 320 px wide viewports. Allow two-word entries to wrap onto two lines.
- Safe-area insets on all edges.

## 6. Tests

- `tests/ui/drag.test.ts`: threshold, target selection from rects (inside, overlap rule, none), illegal target returns null.
- `tests/ui/haptics.test.ts`: no-op when off/unsupported; correct patterns when on (mock `navigator.vibrate`).
- Keep all existing tests passing. Add a happy-dom test that dispatches pointer events on a card and checks a move happens on drop over a legal column (if happy-dom's layout returns zero rects, mock `getBoundingClientRect`).

## 7. Done when

`npm ci && npm run typecheck && npm test && npm run build` pass. Small commits.
