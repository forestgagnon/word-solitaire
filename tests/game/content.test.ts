import { describe, expect, it } from 'vitest';
import { mergePacks, validatePack, type Pack, type PackCategory } from '../../src/game';
import { loadCorePack } from './helpers';

const words = (prefix: string, n = 8) => Array.from({ length: n }, (_, i) => `${prefix}${String.fromCharCode(97 + i)}`);
const cat = (id: string, extra: Partial<PackCategory> = {}): PackCategory => ({
  id,
  name: id,
  words: words(id),
  ...extra,
});
const pack = (categories: PackCategory[]): Pack => ({ id: 'p', name: 'P', version: 1, categories });
const messages = (p: Pack) => validatePack(p).map((x) => x.message);

describe('validatePack', () => {
  it('core pack has no problems', () => {
    const core = loadCorePack();
    expect(validatePack(core)).toEqual([]);
    expect(core.categories).toHaveLength(12);
  });

  it('accepts a good pack', () => {
    expect(validatePack(pack([cat('aaa'), cat('bbb')]))).toEqual([]);
  });

  it('detects duplicate ids', () => {
    expect(messages(pack([cat('aaa'), cat('aaa')])).some((m) => m.includes('duplicate category'))).toBe(true);
  });

  it('detects non-kebab ids', () => {
    expect(messages(pack([cat('Bad_Id')])).some((m) => m.includes('kebab'))).toBe(true);
  });

  it('detects too few and too many words', () => {
    expect(messages(pack([cat('aaa', { words: words('x', 7) })])).some((m) => m.includes('7 words'))).toBe(true);
    expect(messages(pack([cat('aaa', { words: words('x', 25) })])).some((m) => m.includes('25 words'))).toBe(true);
  });

  it('detects empty, untrimmed, badly spaced, odd-character and long words', () => {
    const bad = [...words('x', 3), '', ' pad ', 'a  b', 'c3po', 'abcdefghijklm'];
    const msgs = messages(pack([cat('aaa', { words: bad })]));
    expect(msgs.some((m) => m.includes('empty'))).toBe(true);
    expect(msgs.some((m) => m.includes('" pad "'))).toBe(true);
    expect(msgs.some((m) => m.includes('double space'))).toBe(true);
    expect(msgs.some((m) => m.includes('"c3po"'))).toBe(true);
    expect(msgs.some((m) => m.includes('longer than'))).toBe(true);
  });

  it('detects duplicate words within a category', () => {
    const msgs = messages(pack([cat('aaa', { words: [...words('x', 8), 'xa'] })]));
    expect(msgs.some((m) => m.includes('duplicate word'))).toBe(true);
  });

  it('detects a word shared by two categories unless excluded', () => {
    const shared = [...words('a', 7), 'shared'];
    const other = [...words('b', 7), 'shared'];
    const bad = pack([cat('aaa', { words: shared }), cat('bbb', { words: other })]);
    expect(messages(bad).some((m) => m.includes('"shared"'))).toBe(true);
    const ok = pack([cat('aaa', { words: shared, excludeWith: ['bbb'] }), cat('bbb', { words: other })]);
    expect(validatePack(ok)).toEqual([]);
  });

  it('detects unknown excludeWith references', () => {
    expect(messages(pack([cat('aaa', { excludeWith: ['nope'] })])).some((m) => m.includes('unknown id'))).toBe(true);
  });

  it('accepts mixed case, spaces, hyphens and apostrophes', () => {
    const ok = [...words('x', 4), 'Paris', 'ice cream', 'T-shirt', "rock 'n'"];
    expect(validatePack(pack([cat('aaa', { words: ok })]))).toEqual([]);
  });

  it('allows external excludeWith refs only with the option', () => {
    const p = pack([cat('aaa', { excludeWith: ['elsewhere'] })]);
    expect(validatePack(p, { allowExternalRefs: true })).toEqual([]);
    expect(validatePack(p)).not.toEqual([]);
  });
});

describe('mergePacks', () => {
  it('concatenates categories and resolves cross-pack refs', () => {
    const a = pack([cat('aaa', { excludeWith: ['bbb'] })]);
    const b = pack([cat('bbb')]);
    const merged = mergePacks([a, b], 'm');
    expect(merged.id).toBe('m');
    expect(merged.categories.map((c) => c.id)).toEqual(['aaa', 'bbb']);
    expect(validatePack(merged)).toEqual([]);
  });

  it('throws on duplicate ids across packs', () => {
    expect(() => mergePacks([pack([cat('aaa')]), pack([cat('aaa')])])).toThrow(/duplicate/);
  });
});
