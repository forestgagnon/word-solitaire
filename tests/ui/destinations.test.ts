import { describe, expect, it } from 'vitest';
import { bestDestination, destinationsFor } from '../../src/ui/destinations';
import { makeState } from '../game/helpers';

describe('destinationsFor', () => {
  it('collapses empty slots and empty columns', () => {
    const s = makeState({
      columns: [{ up: ['C:a'] }, {}, {}],
      slots: [{ categoryId: null }, { categoryId: null }],
    });
    const d = destinationsFor(s, { from: { pile: 'column', index: 0 }, count: 1 });
    expect(d).toEqual([
      { pile: 'slot', index: 0 },
      { pile: 'column', index: 1 },
    ]);
  });

  it('orders slots, then non-empty columns, then the empty column', () => {
    const s = makeState({
      columns: [{}, { up: ['b:b1'] }, { up: ['a:a1'] }, { up: ['a:a2'] }],
      slots: [{ categoryId: 'b', words: [] }, { categoryId: 'a', words: [] }],
    });
    const d = destinationsFor(s, { from: { pile: 'column', index: 3 }, count: 1 });
    expect(d).toEqual([
      { pile: 'slot', index: 1 },
      { pile: 'column', index: 2 },
      { pile: 'column', index: 0 },
    ]);
    expect(bestDestination(s, { from: { pile: 'column', index: 3 }, count: 1 })).toEqual({
      pile: 'slot',
      index: 1,
    });
  });

  it('returns nothing for an invalid run', () => {
    const s = makeState({ columns: [{ up: ['a:a1', 'b:b1'] }, {}], slots: [{ categoryId: null }] });
    expect(destinationsFor(s, { from: { pile: 'column', index: 0 }, count: 2 })).toEqual([]);
    expect(bestDestination(s, { from: { pile: 'column', index: 0 }, count: 2 })).toBeNull();
  });
});
