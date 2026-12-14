# Milestone 11: One mode: always hard, always draw 3

Owner decision: remove difficulty and draw-count choices. Every game, including the daily deal, uses the hard layout with a 3-card draw.

## Changes

1. **Config**: a single `GAME_CONFIG: DealConfig` = the current `PRESETS.hard` with `drawCount: 3`. Keep `PRESETS` only if tests or scripts need presets for small fixtures; the app uses `GAME_CONFIG` everywhere. `configFor(settings)` goes away (or returns `GAME_CONFIG`; prefer removing it).
2. **Settings**: remove `difficulty` and `drawCount` from `Settings`, `DEFAULT_SETTINGS`, `loadSettings` validation and the settings sheet. Old saved settings that still contain them must load without error (ignore unknown fields).
3. **Daily deal**: `src/ui/daily.ts` uses `GAME_CONFIG` (hard, draw 3) with the everyday pack as before. Note: this changes today's daily for anyone who already started it; that is fine. If a saved daily game in progress was dealt with another config, leave it as is (it still plays by the config stored in its state).
4. **New game menu**: "New game" (no difficulty label) and "Daily deal · <date>".
5. **Stats**: replace per-difficulty stats with one set: played, won, win %, best moves; plus daily deals solved and hints used. Migrate old stored stats by summing played/won across difficulties and taking the min best moves. Stats sheet updated.
6. **Intro / How to play / README**: remove mentions of difficulty and draw choice; say the stock turns three cards at a time and only the top one can be played.
7. **Solver check**: hard + draw 3 is a new combination. Run `npm run solve-stats` (update the script to accept/use `GAME_CONFIG`, and the merged everyday+trivia pack as well as core) for 100 seeds and record results in `docs/impl/M11-results.md`: % solved/unsolvable/unknown, p95 time. If unknown > 5% or p95 time > 1500 ms, improve the solver or raise the generation budget so new games still deal within about 2 seconds on a phone. `generateWinnableDeal` max attempts may need raising; report.
8. **Tests**: update everything that referenced difficulty/drawCount settings; add tests: settings without difficulty load from an old save, stats migration, daily uses GAME_CONFIG.

## Ground rules

No new deps. Public repo. Avoid the words "load-bearing", "genuinely", "structural". No per-category colours, no legal-move highlighting.

## Done when

`npm ci && npm run typecheck && npm test && npm run lint:content && npm run build && npm run test:pwa` pass.
