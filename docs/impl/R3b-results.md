# R3b results: particles, sound and extra juice

## What was added
- `src/fx/particles.ts`: fixed-size particle pool (300, 12 under reduced motion) with recycling; gems with trails and an arrival callback, coins, bursts, letter confetti, rings, sparks, heart shards, coin rain, floating text. `src/components/FxCanvas.tsx` owns the single canvas (DPR cap 2, rAF only while particles live, cleared when the tab is hidden).
- `src/fx/effects.ts`: pure mapping from `FxEvent` lists to effect descriptors (tested). `src/fx/anchors.ts` finds rectangles through `data-card`, `data-pile`, `data-fx` and `data-last`.
- `src/fx/sound.ts`: WebAudio synth without files. The context is created on the first gesture, nothing plays when the sound setting is off. The combo gem blip climbs a pentatonic scale. Chest reel ticks and landing chord are played from the chest screen.
- `src/styles/fx.css`: nebula and heavier vignette, card face gradient and top highlight, identical slot breathing (not tied to selection or legal moves), slot squash on placement, XP bar shimmer, combo counter growing per step, door float, tilt on offer cards, pulse class for landings.
- Floor screen: flash on level up, red flash on heart loss as well as floor loss. Haptics for level up and heart loss.
- Dev helper `window.__run.play(move)` (only with `?dev`) so screenshots can drive real fx events.

## Reduced motion
No shake, flash, tilt, float or breathing; few particles; no letter confetti, rings or coin rain; the chest reel skips to results.

## Measurements (390x844, DPR 2, 4x CPU throttle, headless Chromium, category burst plus 1.8 s)
Median frame 16.7 ms, p95 33 ms, worst 50 to 83 ms (a dropped frame or two when the level-up modal mounts).

## Known gaps
- Sound is untested by ear (no audio device here); only the gate and pitch logic are unit tested.
- The combo counter still sits over the right column, as before.
- Xp and gold floats on the canvas overlap the DOM "+N XP" pops from R3a for a moment.
