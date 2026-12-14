# Milestone 3: Word content

Goal: the word lists the game ships with, plus tooling that keeps them clean. Two packs: **everyday** (about 60 categories) and **trivia** (about 25 categories). Family-friendly throughout.

Read `PLAN.md` (sections 2 and 8) and `src/game/content.ts`, `src/game/deal.ts` before starting.

## 0. Ground rules

- All lists are written by you from general knowledge. Do not copy category lists or levels from any existing word-solitaire app or website.
- Family-friendly: nothing violent, sexual, drug-related, scary for kids, political, or religious-controversial. No brand names. No real living people.
- Accuracy matters for trivia: only include facts you are sure of and that do not change often (no "current" anything: no current leaders, records, or populations).
- Avoid the words "load-bearing", "genuinely", "structural" in comments and docs.
- Public repo later: no personal data.

## 1. Pack files

- Keep `content/packs/core.json` untouched (tests use it as a fixture).
- New: `content/packs/everyday.json` (`id: "everyday"`, ~60 categories, tag `everyday`).
- New: `content/packs/trivia.json` (`id: "trivia"`, ~25 categories, tag `trivia`).
- Each category: 12 to 20 words (more words = more variety between deals). Max word length 12 characters (the UI must fit them on a small card). Prefer single words; a two-word term with a space is allowed if it is the natural name (e.g. "ice cream"), counted with the space.

Everyday theme ideas (mix concrete, easy-to-recognise groups): birds, mammals, sea creatures, insects, reptiles, fruits, vegetables, desserts, breakfast foods, drinks, spices & herbs, cheeses, breads, kitchen tools, furniture, rooms of a house, clothing, footwear, hats, jewelry, colors, shapes, weather, seasons & holidays (non-religious ones only, or skip), tools, vehicles, parts of a car, things at a beach, camping gear, sports, ball games, board & card games (generic, no brands), musical instruments, music genres, dances, jobs, school supplies, office items, body parts, emotions, family members, toys, garden plants, trees, flowers, gems, metals, fabrics, landforms, bodies of water, buildings, things in the sky, kitchen appliances, bathroom items, baby animals, animal sounds, sewing items, art supplies, hobbies, bugs vs. insects (avoid duplicates), weather instruments, units of time, units of measure.

Trivia theme ideas: chemical elements, planets & dwarf planets, constellations, world capitals (well-known only), countries of Europe, countries of Africa, countries of Asia, countries of South America, US states, oceans & seas, mountain ranges, rivers, greek gods, roman gods, norse gods (mythology is fine), art movements, painters (historical, long dead), classical composers, units of measurement (SI), dinosaurs, bones of the body, organs, geometry terms, math terms, parts of a cell, rocks & minerals, ancient wonders, languages of the world, currencies, cloud types, famous ships (historical) — pick ~25 with clear, unambiguous membership.

Proper nouns: keep their capitalisation in the data (e.g. "Paris", "Saturn"). Common nouns stay lowercase.

## 2. Overlap control

A word that fits two categories in the same deal makes the game unfair. Rules:

1. No normalised word may appear in two categories across **both packs together**, unless the two categories list each other in `excludeWith` (then the deal builder never puts them together).
2. For themes that overlap in meaning even without shared words (fruits/vegetables, mammals/baby animals, birds/animals, metals/elements, planets/things in the sky, countries/capitals of the same region if names coincide like "Mexico", "Panama"…), add `excludeWith` both ways. Be generous: a smaller pool of combinations is better than an unfair deal.
3. Watch double meanings: "mercury" (planet / element), "orange" (fruit / color), "jupiter" (planet / roman god), "bat" (mammal / sports gear), "seal", "crane", "jack", "bass", "squash", "date", "kiwi", "turkey", "china". Either leave such a word out or `excludeWith` the categories involved.
4. `excludeWith` may refer to categories in the other pack. Use globally unique ids across packs: prefix nothing, just make sure ids do not repeat between packs.

## 3. Code changes (`src/game/content.ts`)

- Change word validation: words must be trimmed, non-empty, no double spaces, length <= 12, and contain only letters (any case), spaces, hyphens and apostrophes. Remove the "lowercase" requirement; comparisons already use `normalizeWord`. Raise `MAX_WORDS` to 24.
- Add `mergePacks(packs: Pack[], id = 'merged'): Pack` that concatenates categories (throws on duplicate category ids across packs) and keeps `excludeWith` as is.
- `validatePack` should treat an `excludeWith` reference to an unknown id as a problem only when validating a merged pack; add an option `validatePack(pack, { allowExternalRefs: true })` for single-pack validation.
- Update `tests/game/content.test.ts` for the new rules (keep existing tests passing where still valid).

## 4. Content lint script

`scripts/lint-content.ts`, npm script `"lint:content": "tsx scripts/lint-content.ts"`:

1. Load every `content/packs/*.json` except `core.json`.
2. Validate each pack with `allowExternalRefs`, then validate `mergePacks(all)` strictly.
3. Check a small blocklist of unsuitable words (kept in `scripts/blocklist.txt`, one per line; include common profanity stems and slurs written out only as short stems, plus words like "kill", "gun", "blood", "drug", "beer", "wine", "vodka"; keep it short and plain).
4. Print a summary: categories per pack, words per pack, min/max words per category, longest word.
5. Exit non-zero on any problem.

Add `npm run lint:content` to `.github/workflows/ci.yml` after typecheck.

## 5. Tests

`tests/game/packs.test.ts`:
- everyday and trivia each validate (allowExternalRefs) with no problems; the merged pack validates strictly.
- everyday has >= 55 categories, trivia >= 22.
- `dealGame(mergePacks([everyday, trivia]), PRESETS.hard, seed)` succeeds for 100 seeds, and for each deal no normalised word belongs to two dealt categories (it cannot, but assert it).
- Same for `everyday` alone with all presets.

## 6. Done when

- `npm ci && npm run typecheck && npm test && npm run lint:content && npm run build` pass.
- Small commits on the current branch.
- Your report lists every category name per pack and every `excludeWith` pair, so a reviewer can scan them.
