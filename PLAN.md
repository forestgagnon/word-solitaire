# Word Solitaire: Plan

A solitaire-style card game for phones, played in the browser. Cards carry words instead of suits and ranks. You sort words into their categories to clear the board.

Codename: **Word Solitaire** (final name to be decided).

## Principles

These come first because they are the reason this project exists.

- No ads, no tracking, no analytics that phone home.
- No lives, energy, timers that block play, or "watch a video to continue".
- No currency, no hint tokens, no paywalls. Hints and undo are free and unlimited.
- No push notifications, streak guilt, or nag screens.
- Works offline after the first visit. Installable to the home screen.
- Every deal is winnable (checked by a solver before it reaches the player).
- Fast: playable within a second on a mid-range phone over a slow connection.

## 1. Rules

### Cards

- **Category cards** name a category and show how many words it holds, for example `BIRDS · 5`. They play the role of aces.
- **Word cards** show one word, for example `heron`. Each word belongs to exactly one category in the current deal.

A deal uses several categories (4 to 8 depending on difficulty), each with one category card and 4 to 7 word cards.

### Layout

```
 [stock] [waste]           [slot] [slot] [slot] [slot]
 
 [col 1] [col 2] [col 3] [col 4] [col 5]
   ▢       ▢       ▢       ▢       ▢      (face down)
   ▢       ▢       ▢       ▢
   ■       ■       ■       ■       ■      (face up)
```

- **Stock and waste**: tap the stock to turn one card (or three, as a setting) onto the waste. When the stock is empty, tap to recycle the waste.
- **Tableau**: 4 to 6 columns. Each column has some face-down cards with one face-up card on top.
- **Category slots**: set by difficulty. Easy gives one slot per category. Medium and Hard give fewer slots than categories (for example 4 slots for 6 categories), so you must choose which categories to open and finish first.

### Moves

1. A **category card** can go into an empty slot. The slot now collects that category.
2. A **word card** can go onto the slot of its category.
3. In the tableau, a card can go onto another face-up card **of the same category**. Category cards can only sit at the base of a run, not on top of a word.
4. A run of same-category cards can be moved together.
5. Any card or run can go into an empty column.
6. When a column's face-up cards are all moved, its top face-down card flips.
7. When a slot holds every word of its category, it clears with a short animation and the slot is free again.

You win when every category has been completed.

### Modes

- **Relaxed** (default): no move limit, free undo, free hints.
- **Counted**: same rules, but the move count is your score. Par for the deal is shown (from the solver). Nothing is locked if you go over.
- **Daily deal**: one seeded deal per day, the same for everyone. Purely local; no accounts or leaderboards in v1.

### Difficulty knobs

Number of categories, words per category, number of slots, number of columns, face-down depth, and how "close" the categories are (Fruits vs. Vegetables is harder than Fruits vs. Planets).

## 2. Word content

- Content lives in the repo as JSON, one file per pack: `content/packs/<pack>.json`.
- Each category entry: `id`, `name`, `words[]` (8 to 20 candidates so deals vary), optional `tags` (e.g. `food`, `nature`, `kid-friendly`), and an optional `excludeWith[]` list of categories that overlap.
- A deal picks categories, then picks words from each. The deal builder rejects any word that also appears in, or obviously fits, another category in the same deal (checked against `excludeWith` and a shared word index).
- Starting set: about 60 hand-written categories across everyday themes (animals, food, sports, music, weather, tools, colors, jobs, geography, space). Written by us, reviewed by a person; no scraping from existing games.
- A small script (`scripts/lint-content.ts`) checks for duplicates, words in two categories, length limits (so words fit on a card), and profanity.
- Later: player-made packs via a paste-in JSON or a simple in-app editor, stored locally.

## 3. Tech stack

| Area | Choice | Why |
| --- | --- | --- |
| Language | TypeScript | Safe refactors for game rules |
| Build | Vite | Fast dev server, simple static output |
| UI | Preact + plain CSS (CSS variables) | Small bundle, familiar component model |
| Game logic | Plain TS module, no UI imports | Unit-testable, shared with solver and scripts |
| Randomness | Seeded PRNG (e.g. mulberry32) | Reproducible deals, daily seed, bug reports |
| Solver | Depth-first search with state hashing, in a Web Worker | Guarantees winnable deals and computes par |
| Storage | `localStorage` for settings, IndexedDB for game history | Offline, no server |
| Offline | `vite-plugin-pwa` (Workbox) + web app manifest | Installable, caches all assets and content |
| Tests | Vitest (logic), Playwright (mobile viewport e2e) | |
| Hosting | GitHub Pages (static, deployed by GitHub Actions) | Free, no backend |
| CI | GitHub Actions: typecheck, lint, tests, content lint, build | |

No backend in v1. Rendering uses DOM elements with CSS transforms rather than canvas: text stays crisp, accessibility is easier, and the card count is small.

## 4. Touch UX

- **Tap to move** is the primary input. Tap a card: if it has exactly one legal destination, it goes there. If it has several, the destinations highlight and the next tap picks one.
- **Drag** also works, using Pointer Events with a small movement threshold so taps are not read as drags. The dragged card follows the finger, lifted slightly above it so it is not hidden.
- Long-press a category card to see its full word list for words already placed.
- Thumb-friendly layout: stock, undo, and hint sit at the bottom of the screen in portrait.
- Card size is computed from viewport width; words use a font size that fits the longest word in the deal. Minimum tap target 44 px.
- Portrait first; landscape uses a wider tableau.
- Haptics through `navigator.vibrate` where supported, off by default, toggle in settings.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`. Light and dark themes.
- Accessibility: every card is a button with an accessible label ("heron, Birds, column 3"), full keyboard play, category shown by text and not only by color.
- Prevent accidental page gestures: `touch-action` set on the board, no pull-to-refresh during drags, `overscroll-behavior: none`.

## 5. Offline / PWA

- Web app manifest with name, icons, `display: standalone`, portrait orientation, theme colors.
- Service worker precaches the app shell and all content packs at install. Updates are picked up on next launch, with a small "updated" note and no forced reload mid-game.
- Current game state is saved after every move so closing the tab never loses progress.
- iOS Safari: add the Apple touch icon and status bar meta tags; test the installed mode on a real device.

## 6. Project structure

```
word-solitaire/
  PLAN.md
  README.md
  index.html
  vite.config.ts
  public/
    icons/
  content/
    packs/
      core.json
  scripts/
    lint-content.ts
    generate-daily.ts      # optional: precompute daily seeds + par
  src/
    main.tsx
    app/                   # screens: home, game, settings, stats, how-to-play
    components/            # Card, Column, Slot, Stock, Toolbar
    game/
      types.ts             # Card, Pile, GameState, Move
      rules.ts             # legal moves, apply move, win check
      deal.ts              # seeded deal builder
      rng.ts
      undo.ts
      hint.ts
    solver/
      solver.ts
      solver.worker.ts
    storage/
    styles/
  tests/
    game/                  # Vitest unit tests
    e2e/                   # Playwright, mobile viewports
  .github/workflows/ci.yml
```

## 7. Milestones

1. **Rules engine** (no UI): types, deal builder, legal moves, apply/undo, win check, unit tests. Deals print to the console.
2. **Playable prototype**: minimal board with tap-to-move, stock/waste, slots clearing, win screen. Deployed to a private preview URL for phone testing.
3. **Content**: write the first ~60 categories, content lint script, overlap checks in the deal builder.
4. **Solver**: worker-based solver; only serve winnable deals; compute par; hint button uses the solver's next move.
5. **Feel**: drag support, animations, haptics toggle, themes, responsive sizing, reduced motion.
6. **Offline**: PWA manifest, service worker, save/resume, install test on iOS and Android.
7. **Modes**: difficulty presets, Counted mode, daily deal, local stats (games played, wins, best moves). No streak pressure.
8. **Polish and release**: accessibility pass, how-to-play screen, performance check on a low-end Android device, public deploy.

Later ideas: custom packs, share a deal by link (seed in the URL), color-blind friendly category tints, multiple languages.

## 8. Decisions (confirmed 2026-12-14)

- Single player only.
- Stock draw is a setting: one card (default) or three.
- Category cards may sit in an empty column.
- Slots depend on difficulty: Easy has one slot per category; harder levels have fewer slots than categories, so you choose which to finish first.
- Counted mode (move count as score) is optional; Relaxed is the default.
- Content is family-friendly. Ships with everyday categories plus a trivia pack (capitals, elements, art and similar knowledge categories). Player-made categories come after the first release.
- Clean, minimal look with light and dark themes. No sound in v1.
- "Word Solitaire" is a codename. The real name will be decided later.
- Daily deal and local stats, with no streak pressure.
- Hosting: GitHub Pages, deployed on every push to main. The repo is public.
- License: GPL-3.0-or-later (code and word lists).
- Update 2026-12-14: one mode only, always the hard layout with three-card draw. Rules tightened after playtesting found it too easy: 3 slots for 8 categories, only one card at a time moves onto a non-empty column, the stock can be turned over twice, and the dealer skips deals that playing the obvious move always wins.
- Update 2026-12-14: score and par count card moves only (turning the stock is free). The win screen judges the result against par, and stats track wins at or under par.
- Update 2026-12-14: categories are things, not people (no painters, scientists, composers or gods).

## 9. Working rules

- The repo is public. Never commit secrets, tokens, personal data, or private notes. No `.env` files are needed (there is no backend).
- Each milestone gets a detailed implementation plan in `docs/impl/` before code is written.
