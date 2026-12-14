# Milestone 6: Offline and installable (PWA)

Goal: after the first visit the game loads and plays with no network, can be installed to the home screen on Android and iOS, and updates itself without interrupting a game.

Read `PLAN.md` section 5, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/app/App.tsx`. Other milestones run in parallel and change components, `useGame.ts`, settings and the toolbar. Keep your edits outside `vite.config.ts`, `index.html`, `src/main.tsx`, `public/`, and new files minimal: one small mount point in `App.tsx` for the update notice.

## 0. Ground rules

- Dev dependency allowed: `vite-plugin-pwa` (v2, supports vite 8; it brings workbox). If npm fails with an `edgesOut` error, use `npm install --legacy-peer-deps -D vite-plugin-pwa`. Runtime: `workbox-window` only if the plugin's virtual module needs it.
- Public repo: no personal data. Avoid the words "load-bearing", "genuinely", "structural".
- The site is served from a sub-path on GitHub Pages (`/word-solitaire/`). Keep `base: './'` working, and make sure the manifest `start_url` and `scope` are relative (`./`) so the app works under any sub-path.

## 1. Icons (`public/icons/`)

Create original, simple icons as SVG source plus PNG exports: 192, 512, 512 maskable (with safe padding), 180 Apple touch icon, and a favicon (SVG + 32 px PNG). Design: a rounded card shape with two stacked smaller cards, or a single card with "Aa", in the app's accent colour on a plain background. Generate PNGs with a small Node script `scripts/make-icons.ts` using no new deps if possible (for example render via `sharp` is NOT allowed; instead write the PNGs with a tiny pure-TS PNG encoder using `zlib` from Node, drawing simple shapes on a pixel buffer). Commit the generated PNGs; the script is for regeneration.

## 2. Manifest (via the plugin)

- `name: "Word Solitaire"`, `short_name: "Word Solitaire"`, `description`, `start_url: "./"`, `scope: "./"`, `display: "standalone"`, `orientation: "any"`, `background_color` and `theme_color` matching the light theme, icons from section 1 (with `purpose: "maskable"` on the maskable one).
- `categories: ["games"]`.

## 3. Service worker

- `registerType: 'prompt'` (not auto-reload): precache all build assets (JS, CSS, HTML, JSON content is bundled into JS already; include icons).
- `src/app/UpdateNotice.tsx`: uses `virtual:pwa-register/preact` (or `virtual:pwa-register`) to learn when an update is waiting. Shows a small, dismissible bar at the top: "A new version is ready. [Reload]". Never reloads on its own. Saved state survives a reload (it is already saved after each move).
- Mount `<UpdateNotice/>` once in `App.tsx`.
- Add the TypeScript reference for the virtual module (`vite-plugin-pwa/client` or `/preact`) in `src/vite-env.d.ts`.
- In tests (Node), the virtual module must not break the render test: mock it with `vi.mock` in the render test, or guard the import.

## 4. iOS details (`index.html`)

- `<link rel="apple-touch-icon" href="icons/apple-touch-icon-180.png">`
- `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-status-bar-style" content="default">`, `<meta name="apple-mobile-web-app-title" content="Word Solitaire">`.
- Favicon links. A `<noscript>` line: "Word Solitaire needs JavaScript."
- Keep existing viewport and theme-color metas.

## 5. Offline check

- Add a Node test `tests/pwa/build.test.ts` that is skipped unless `dist/` exists, which checks that `dist/manifest.webmanifest` parses, has the fields above with relative URLs, that every icon file it lists exists in `dist/`, and that `dist/sw.js` exists and references `index.html`.
- Add `"test:pwa": "npm run build && vitest run tests/pwa"` to package.json scripts and run it in CI after the build.

## 6. Done when

`npm ci && npm run typecheck && npm test && npm run build && npm run test:pwa` pass. Small commits. In your report, list the generated files and the manifest.
