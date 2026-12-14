import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dealGame, mergePacks, normalizeWord, PRESETS, validatePack, type Pack } from '../../src/game';

const load = (name: string): Pack =>
  JSON.parse(readFileSync(new URL(`../../content/packs/${name}.json`, import.meta.url), 'utf8')) as Pack;

const everyday = load('everyday');
const trivia = load('trivia');
const merged = mergePacks([everyday, trivia]);

describe('shipped packs', () => {
  it('everyday validates and is large enough', () => {
    expect(validatePack(everyday, { allowExternalRefs: true })).toEqual([]);
    expect(everyday.categories.length).toBeGreaterThanOrEqual(55);
  });

  it('trivia validates and is large enough', () => {
    expect(validatePack(trivia, { allowExternalRefs: true })).toEqual([]);
    expect(trivia.categories.length).toBeGreaterThanOrEqual(22);
  });

  it('merged pack validates strictly', () => {
    expect(validatePack(merged)).toEqual([]);
  });

  it('excludeWith pairs are symmetric', () => {
    const byId = new Map(merged.categories.map((c) => [c.id, c]));
    for (const c of merged.categories) {
      for (const other of c.excludeWith ?? []) {
        expect(byId.get(other)?.excludeWith ?? [], `${c.id} <-> ${other}`).toContain(c.id);
      }
    }
  });
});

function assertNoSharedWords(pack: Pack, preset: keyof typeof PRESETS, seed: string) {
  const state = dealGame(pack, PRESETS[preset], seed);
  const seen = new Map<string, string>();
  for (const card of Object.values(state.cards)) {
    if (card.kind !== 'word') continue;
    const norm = normalizeWord(card.text);
    const prev = seen.get(norm);
    expect(prev === undefined || prev === card.categoryId, `${norm} in two categories (seed ${seed})`).toBe(true);
    seen.set(norm, card.categoryId);
  }
}

describe('dealing from shipped packs', () => {
  it('hard deals from everyday + trivia succeed for 100 seeds', () => {
    for (let i = 0; i < 100; i++) assertNoSharedWords(merged, 'hard', `merged-${i}`);
  });

  it('every preset deals from everyday alone', () => {
    for (const preset of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
      for (let i = 0; i < 50; i++) assertNoSharedWords(everyday, preset, `${preset}-${i}`);
    }
  });
});
