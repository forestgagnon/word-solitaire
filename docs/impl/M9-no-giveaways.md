# Milestone 9: Remove giveaways (the game should take thought)

Owner feedback from playing the live build: the game must not reveal which moves are legal. Players work out where a word goes by reading. No per-category colours (already done in M8). This milestone removes the remaining assists that leak the answer.

## Changes

1. **No destination highlighting, anywhere.** Remove `highlights` from `UiState` and from the drag state. Remove the `highlight` props, the `.hl` class and its CSS from `Board`, `ColumnView`, `SlotView`. `destinationsFor` / `legalPiles` may stay in `src/ui/` only if something still needs them (hint or tests); otherwise delete them and their tests.

2. **Tap is two-step, never automatic.** Rewrite `handleTap` in `src/ui/controller.ts`:
   - Stock tap: unchanged (draw, else recycle). Clears any selection.
   - No selection + tap on a pickable face-up card (waste top, or a column card whose run above it is a valid run): select it (pick = card plus everything above it). Show it as selected (raised). Do not check destinations. Tapping a card whose run is not a valid run (mixed categories above it): shake that card, no selection. Note that the shake only says "you can't pick up this stack", which is fine.
   - With a selection:
     - Tap the selected card (or any card in the selected run) again: deselect.
     - Tap a slot or a column (anywhere on it, including any of its cards or its empty placeholder): if `canMove(selection → that pile)` play it and clear selection. If not legal: for a tap on a card in another column, treat it as a fresh pick of that card (rule above) instead; for a tap on a slot or an empty column, shake that pile and clear the selection.
     - Tap the waste top while a column run is selected: re-pick the waste card.
   - Never move a card without the player choosing the destination.
3. **Drag drops only where the pointer is.** In `src/ui/drag.ts` / `src/app/useDrag.ts`: the drop target is the pile whose box contains the pointer; if none, the pile with the largest overlap > 30% with the dragged card, chosen among ALL piles (not filtered by legality). If the move to that pile is illegal, animate back (150 ms) and give the invalid haptic. Remove the dimmed "legal" logic and any highlight.
4. **Hint stays** as the explicit opt-in button (unchanged). The stuck toast stays.
5. **How-to-play text**: update the intro and the settings "How to play" text: "Tap a card, then tap where it should go. Or drag it." Remove any line that promises the game will show you where cards fit.
6. **Tests**: rewrite `tests/ui/controller.test.ts` for the new rules (select, deselect, legal second tap moves, illegal second tap on slot shakes and clears, tap on another column's card re-picks when illegal, no auto-move ever: a fresh tap on a word whose slot is open does NOT move it). Update drag tests: drop over an illegal pile snaps back even if a legal pile overlaps; no highlights in state. Update render and dragdom tests. Keep the random-tap fuzz test (every produced move is legal).

## Ground rules

No new deps. Public repo. Avoid the words "load-bearing", "genuinely", "structural". Check by eye with the screenshot tool described in docs/impl/M8-polish.md section 4 (headless Chrome at /usr/bin/google-chrome, playwright-core in /tmp/shot): select a card and confirm nothing else lights up. Kill any preview server you start.

## Done when

`npm ci && npm run typecheck && npm test && npm run lint:content && npm run build` pass.
