import { describe, expect, it } from 'vitest';
import { stateKey } from '../../src/solver';
import { makeState } from '../game/helpers';

describe('stateKey', () => {
  const cols = [{ up: ['C:a'] }, { down: ['b:b1'], up: ['a:a1'] }];

  it('ignores column order and the move counter', () => {
    const a = makeState({ columns: cols });
    const b = { ...makeState({ columns: [cols[1]!, cols[0]!] }), moves: 7 };
    expect(stateKey(a)).toBe(stateKey(b));
  });

  it('ignores word order inside a slot', () => {
    const a = makeState({ slots: [{ categoryId: 'a', words: ['a:a1', 'a:a2'] }, { categoryId: null }] });
    const b = makeState({ slots: [{ categoryId: null }, { categoryId: 'a', words: ['a:a2', 'a:a1'] }] });
    expect(stateKey(a)).toBe(stateKey(b));
  });

  it('distinguishes stock order', () => {
    const a = makeState({ stock: ['a:a1', 'a:a2'] });
    const b = makeState({ stock: ['a:a2', 'a:a1'] });
    expect(stateKey(a)).not.toBe(stateKey(b));
  });

  it('distinguishes waste from stock and slot fill', () => {
    expect(stateKey(makeState({ stock: ['a:a1'] }))).not.toBe(stateKey(makeState({ waste: ['a:a1'] })));
    const open = (n: number) =>
      makeState({ slots: [{ categoryId: 'a', words: ['a:a1', 'a:a2'].slice(0, n) }, { categoryId: null }] });
    expect(stateKey(open(1))).not.toBe(stateKey(open(2)));
  });
});
