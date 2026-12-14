import { describe, expect, it } from 'vitest';
import { PACKS, packFor } from '../../src/content/packs';

const ids = (p: { categories: { id: string }[] }) => p.categories.map((c) => c.id);

describe('packFor', () => {
  const everyday = PACKS.find((p) => p.id === 'everyday')!.pack;
  const trivia = PACKS.find((p) => p.id === 'trivia')!.pack;

  it('returns one pack or the merge of both', () => {
    expect(ids(packFor(['everyday']))).toEqual(ids(everyday));
    expect(ids(packFor(['trivia']))).toEqual(ids(trivia));
    expect(ids(packFor(['everyday', 'trivia']))).toEqual([...ids(everyday), ...ids(trivia)]);
  });

  it('falls back to everyday for empty or unknown choices', () => {
    expect(ids(packFor([]))).toEqual(ids(everyday));
    expect(ids(packFor(['nope']))).toEqual(ids(everyday));
  });
});
