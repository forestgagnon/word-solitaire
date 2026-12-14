import { describe, expect, it } from 'vitest';
import { FOG_TEXT, isCardWarped, isWarping, NO_WARP, warpMode, warpText } from '../../src/ui/warp';
import { makeState } from '../game/helpers';

describe('display warps', () => {
  it('reads the mode from curses and traits', () => {
    expect(warpMode([], [])).toEqual(NO_WARP);
    expect(warpMode(['fog'], ['mirror'])).toEqual({ fog: true, censor: false, mirror: true });
    expect(isWarping(warpMode(['chains'], ['warden']))).toBe(false);
  });

  it('censor blanks vowels, mirror reverses, fog hides everything', () => {
    expect(warpText('Heron', { ...NO_WARP, censor: true })).toBe('H•r•n');
    expect(warpText('Heron', { ...NO_WARP, mirror: true })).toBe('noreH');
    expect(warpText('Heron', { ...NO_WARP, censor: true, mirror: true })).toBe('n•r•H');
    expect(warpText('Heron', { ...NO_WARP, fog: true })).toBe(FOG_TEXT);
    expect(warpText('Heron', NO_WARP)).toBe('Heron');
  });

  it('only face-up column cards below the top are warped', () => {
    const s = makeState({ columns: [{ up: ['a:a1', 'a:a2', 'a:a3'] }, { up: ['b:b1'] }], waste: ['b:b2'] });
    const m = { ...NO_WARP, mirror: true };
    expect(isCardWarped(s, 'w:a:a1', m)).toBe(true);
    expect(isCardWarped(s, 'w:a:a2', m)).toBe(true);
    expect(isCardWarped(s, 'w:a:a3', m)).toBe(false); // the top card
    expect(isCardWarped(s, 'w:b:b1', m)).toBe(false); // alone in its column
    expect(isCardWarped(s, 'w:b:b2', m)).toBe(false); // waste
    expect(isCardWarped(s, 'w:a:a1', NO_WARP)).toBe(false);
  });
});
