# Word Solitaire

A solitaire-style card game for phones, played in the browser. Cards carry words instead of suits and ranks: you sort words into their categories to clear the board. No ads, no tracking, works offline, and every deal is checked by a solver so it can be won.

See [PLAN.md](PLAN.md) for the full rules, tech stack and milestones.

## How to play

1. Category cards open a slot at the top of the board.
2. Words go on their category's slot.
3. In the columns, stack words of the same category. A run can be moved together, and any card can go into an empty column.
4. Fill a category to clear its slot. Clear them all to win.

Tap the stock to turn three cards at a time; only the top one can be played. Tap it again when empty to recycle the waste. Undo and Hint are free and unlimited.

## Features

- One mode: a hard layout where the stock turns three cards at a time, with an optional move counter and par from the solver.
- A daily deal, the same for everyone, stored only on your device.
- Tap or drag to move; long-press a category for a peek at its words.
- Light and dark themes, keyboard and screen reader support, reduced-motion support.
- Installable and playable offline.

## Privacy

There is no account, no analytics and no network call that carries your data. Settings, stats and the current game are saved in your browser's local storage and never leave your device.

## Development

```
npm ci
npm run dev           # dev server
npm test              # unit and component tests
npm run typecheck
npm run lint:content  # check the word packs
npm run solve-stats   # solver statistics over many deals
npm run build         # production build in dist/
```

## Adding content

Word packs live in `content/packs/*.json`, one file per pack. Each category has an `id`, a `name`, 8 to 20 `words`, optional `tags`, and an optional `excludeWith` list of categories that overlap with it.

- Keep it family-friendly.
- Words must belong to one category only: no word may also fit another category in the same pack. List near-neighbours in `excludeWith` so they are never dealt together.
- Keep words short enough to fit on a card, and category names short too (no single word over about 11 letters; names wrap only at spaces).
- Write original lists; do not copy from other games.
- Run `npm run lint:content` before opening a pull request.

## Project layout

```
content/packs/   word packs (JSON)
src/game/        rules engine, deal builder, history (no UI)
src/solver/      solver, hints and deal checking (runs in a worker)
src/ui/          pure UI logic: layout, controller, settings, storage, stats
src/app/         hooks that wire the game to the UI
src/components/  Preact components
src/styles/      CSS
scripts/         content lint, solver stats, icon generation
tests/           unit and component tests
docs/impl/       milestone implementation notes
```

## License

Copyright (C) 2026 the Word Solitaire contributors.

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [LICENSE](LICENSE). The word lists in `content/` are covered by the same license.
