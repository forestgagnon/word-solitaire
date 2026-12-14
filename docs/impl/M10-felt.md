# Milestone 10: Classic green felt look

Owner feedback after playing: "The card art sucks, the cards blend together visually. Switch to classic green background." The minimal cream look is replaced by a classic card-table look. Rules from earlier still hold: NO per-category colours, NO highlighting of legal moves.

## Look

- **Table**: green felt background for the whole app (both themes). A rich mid green (around `#1f6b3a` to `#2a7a45`) with a subtle radial vignette (lighter centre, darker edges) and a very faint noise texture made with CSS only (for example a repeating radial-gradient or an inline SVG `feTurbulence` data URI). Dark theme = a deeper, darker green (around `#123f24`), same structure.
- **Word cards (face up)**: bright white/ivory card faces (`#fffdf7`) with a thin darker border (`1px solid rgba(0,0,0,.35)`), rounded corners ~8% of card width, and a clear drop shadow (`0 1px 2px rgba(0,0,0,.4), 0 2px 6px rgba(0,0,0,.25)`). Each overlapped card in a column must read as a separate card: its top edge must be clearly visible over the card below (the border plus a small shadow cast upward/downward is enough). Text near-black, serif or a classic card font stack (`Georgia, "Times New Roman", serif` for words is fine; pick one that reads well small), word at the top-left area like a card index, so it stays visible when overlapped. Keep current auto-fitting of word size.
- **Category cards**: same white face and border as words (so the colour gives nothing away), set apart by layout: name in bold small caps, a thin double rule under it, and "N words" below; a small suit-like ornament (e.g. ◆ or ❖, same for all categories) in the corner.
- **Card backs (face-down and stock)**: classic back: deep red or navy (choose one, e.g. `#8e1b1b`) with a white inner border and a fine CSS lattice pattern. Must contrast strongly with the green felt and with the white faces. Overlapped face-down cards also need visible edges.
- **Slots and empty piles**: on felt, show a thin light outline (`2px solid rgba(255,255,255,.35)`, rounded) with the label in muted light text ("Category"), no dashed boxes. Open slot: a white card face showing the category name and "placed/total", like a category card. Empty waste: faint outline only, no label.
- **Selected card/run**: lift (translateY -6px) with a stronger shadow and a 2px gold outline (`#f2c14e`). Hint keeps its own distinct style (e.g. a dashed white outline), still opt-in only.
- **Toolbar and sheets**: toolbar sits on a darker green strip with light text buttons (rounded, subtle). Sheets/dialogs: white or dark panels with good contrast; keep them simple.
- Text contrast >= 4.5:1 for all text on felt (labels, move counter).
- `theme-color` meta and the PWA manifest `theme_color`/`background_color` change to the felt green. Regenerate the app icons with the felt green background and a white card in front (update `scripts/make-icons.ts` and re-run it).

## Constraints

- CSS changes mostly in `src/styles/app.css`; touch components only where markup is needed (ornament, rule, index placement).
- No new deps, no images other than CSS/SVG data URIs and the generated icons.
- Respect reduced motion. Public repo. Avoid the words "load-bearing", "genuinely", "structural".

## Verify by eye

Use the headless Chrome screenshot setup (see docs/impl/M8-polish.md section 4; Chrome at /usr/bin/google-chrome, playwright-core in /tmp/shot). Check portrait 390x844 light and dark, 320x640, landscape 844x390, hard difficulty with long columns (play a few moves or use a deal with several face-up cards), a selected card, the settings sheet and the intro. The key test: in a column with several face-up cards, every card's edge is plainly visible. Save final screenshots as /tmp/shot/felt-*.png.

## Done when

`npm ci && npm run typecheck && npm test && npm run lint:content && npm run build && npm run test:pwa` pass and screenshots look like a clean classic card table.
