# Milestone 8: Fixes from the visual check, polish, accessibility

A headless Chrome check of the deployed build at phone sizes found the issues in section 1. Fix those first, then do the polish items. Use the screenshot tool in section 4 to check your work by eye; do not rely on tests alone for layout.

## 0. Ground rules

- No new runtime deps. Public repo: no personal data. Avoid the words "load-bearing", "genuinely", "structural".
- Keep all existing tests passing; add tests for logic changes.

## 1. Bugs found in the visual check

1. **Waste pile is missing in portrait.** At 390x844 with medium (4 slots, 5 columns), the top row shows 4 slots + stock, and the waste is off-screen or not rendered. After drawing, the stock count drops but no waste card is visible. The top row needs `slots + 2` card widths. Fix the card-width calculation so the top row always fits (`cols = max(columns, slots + 2)`), and check that the waste is visible and tappable after a draw, with draw 1 and draw 3. Check all three difficulties (hard has 4 slots + 6 columns).
2. **No category colours anywhere (decided by the owner).** Word cards currently have a coloured bar in their category's colour, which gives away the puzzle. The game must take some brain power: players group words by reading them. Remove every per-category colour: no colour bar on word cards, no per-category colour on category cards, slots, popovers, the drag layer, the win confetti or anywhere else. Category cards and open slots use one shared neutral accent style that is the same for every category (they are still clearly different from word cards, for example a bold uppercase name and a header band in the single app accent colour). No setting to turn colours back on. Remove the `--cat-N` palette from the CSS and any code that computes a category colour index.
3. **Category names break mid-word.** "ART MOVEMENTS" renders as "ART / MOVEMENT / S". Category text must wrap only at spaces, never inside a word: `overflow-wrap: normal; word-break: keep-all; hyphens: manual`, and fit the font size to the longest single word of the name (same approach as word cards), with a sensible minimum. Check all category names in `content/packs/*.json` (the longest names) at 320 px width.
4. **Landscape spacing.** At 844x390 the tableau columns are spread across the full width with large gaps. Columns should sit together with a normal gap, centred or left-aligned next to the rail. The empty dashed waste placeholder next to the stock looks like a slot; make the empty waste look different from an empty slot (no "Category" label; a faint outline only, or nothing).
5. **Wasted vertical space in portrait.** The board uses the top third of the screen. Let cards grow taller in height-rich viewports up to a cap (the width is the real limit, so keep the width; increase the face-up overlap so more of each card shows). Columns compress only when they would overflow.

## 2. Polish

1. **How to play**: a first-run overlay (shown once, stored in settings as `seenIntro: true`) with 4 short steps and a tiny illustration made of real card components: (1) Category cards open a slot. (2) Words go on their category's slot. (3) In the columns, stack words of the same category. (4) Fill a category to clear its slot; clear them all to win. A "How to play" button in settings reopens it.
2. **Stuck detection** (no pressure, just help): if the only legal moves are `draw`/`recycle` and a full cycle through the stock has produced no other move, show a gentle toast once: "No moves left from the stock. Try Undo or Hint." Do not end the game.
3. **Confirm new game** when the current game has moves and is not won: small sheet "Start a new game? This one will be lost." New game / Cancel.
4. **Accessibility pass**: every control has an accessible name; focus is visible (`:focus-visible` ring); dialogs trap focus and return it on close; Escape closes sheets; colour contrast of text >= 4.5:1 in both themes (check the "Category" placeholder text and the muted labels); `aria-live` region announces moves to slots ("heron to Birds, 3 of 5") and slot completion ("Birds complete").
5. **About** section in settings: one paragraph — "Word Solitaire is free and open source (GPL-3.0). No ads, no tracking. Your progress stays on this device." with a link to the GitHub repository `https://github.com/forestgagnon/word-solitaire`.
6. **README**: replace with a proper README: what it is, how to play (short), features, privacy statement, development (`npm ci`, `npm run dev`, `npm test`, `npm run lint:content`, `npm run solve-stats`), content guidelines for adding categories (family-friendly, no overlap, `excludeWith`), project layout, license. Keep the existing License section text.

## 3. Tests

- Layout: top row fits for all presets at 320, 360, 390 px widths (`src/ui/layout.ts` functions).
- Settings: `seenIntro` loads/validates with a default. A test asserts no rendered card or slot has an inline per-category colour style.
- Stuck detection logic as a pure function with tests.
- Category name fitting: longest word of every category name fits at 320 px (like the existing word-fit test).

## 4. Screenshot tool (for checking by eye)

A headless Chrome is installed at `/usr/bin/google-chrome` and `playwright-core` is installed in `/tmp/shot` (do not add it to the repo). After `npm run build`, start `npx vite preview --port 4173 --strictPort` in the background (record its PID and kill it when done), then write a script under `/tmp/shot/` like this and run it with `node` from `/tmp/shot`:

```js
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: 'light' });
const p = await ctx.newPage();
p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://localhost:4173/');
await p.waitForTimeout(1500);
await p.screenshot({ path: '/tmp/shot/out.png' });
await b.close();
```

Look at the PNGs with your file-reading tool. Check at least: portrait 390x844 and 320x640 (light), 360x740 (dark), landscape 844x390, each difficulty, after a few stock taps, with the intro overlay, and with the settings sheet open. Set difficulty through `localStorage` (`ws:v1:settings`) before load, or through the UI. Leave the final screenshots in `/tmp/shot/final-*.png` and list them in your report.

## 5. Done when

`npm ci && npm run typecheck && npm test && npm run lint:content && npm run build` pass, and the screenshots show the section 1 issues fixed.
