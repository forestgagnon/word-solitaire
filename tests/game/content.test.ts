import { describe, expect, it } from 'vitest';
import { validatePack, type Pack, type PackCategory } from '../../src/game';
import { loadCorePack } from './helpers';

const words = (prefix: string, n = 8) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);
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
    expect(messages(pack([cat('aaa', { words: words('x', 21) })])).some((m) => m.includes('21 words'))).toBe(true);
  });

  it('detects empty, untrimmed, uppercase and long words', () => {
    const bad = [...words('x', 5), '', ' pad ', 'Upper', 'abcdefghijklm'];
    const msgs = messages(pack([cat('aaa', { words: bad })]));
    expect(msgs.some((m) => m.includes('empty'))).toBe(true);
    expect(msgs.some((m) => m.includes('" pad "'))).toBe(true);
    expect(msgs.some((m) => m.includes('"Upper"'))).toBe(true);
    expect(msgs.some((m) => m.includes('longer than'))).toBe(true);
  });

  it('detects duplicate words within a category', () => {
    const msgs = messages(pack([cat('aaa', { words: [...words('x', 8), 'x0'] })]));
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
});
