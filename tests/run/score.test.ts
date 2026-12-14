import { describe, expect, it } from 'vitest';
import { applyXp, checkRunes, comboMultiplier, computeScore, goldGain, plainXp, wordXp, xpToNext } from '../../src/run';

describe('score helpers', () => {
  it('xp thresholds are 20 + 10L', () => {
    expect(xpToNext(1)).toBe(30);
    expect(xpToNext(2)).toBe(40);
    expect(applyXp(1, 28, 2)).toEqual({ level: 2, xp: 0, levels: 1 });
    expect(applyXp(1, 0, 70)).toEqual({ level: 3, xp: 0, levels: 2 });
    expect(applyXp(1, 0, 29)).toEqual({ level: 1, xp: 29, levels: 0 });
  });

  it('combo multiplier steps every 3, or 2 with Overdrive', () => {
    expect(comboMultiplier(2, 0)).toBe(1);
    expect(comboMultiplier(3, 0)).toBe(1.5);
    expect(comboMultiplier(6, 0)).toBe(2);
    expect(comboMultiplier(2, 1)).toBe(1.5);
    expect(comboMultiplier(4, 1)).toBe(2);
    expect(wordXp(1, 6, 0, 0)).toBe(2);
    expect(wordXp(1, 0, 0, 3)).toBe(2);
    expect(plainXp(4, 1)).toBe(5);
  });

  it('greed rounds down and never goes below the base', () => {
    expect(goldGain(3, 0)).toBe(3);
    expect(goldGain(3, 1)).toBe(3);
    expect(goldGain(5, 1)).toBe(6);
    expect(goldGain(5, 3)).toBe(8);
    expect(goldGain(1, 3)).toBe(1);
  });

  it('score formula', () => {
    expect(computeScore({ floorsCleared: 3, level: 4, gold: 10, bossCleared: false })).toBe(300 + 80 + 10);
    expect(computeScore({ floorsCleared: 9, level: 4, gold: 10, bossCleared: true })).toBe(900 + 80 + 10 + 500);
  });
});

const all = { runeLong: 1, runeShort: 1, runeTwin: 1, runeEcho: 1, runeVowel: 1, runeDouble: 1, runeSpace: 1 };
const ids = (text: string, cat: string, prev: string | null, runes = all, poly = false) =>
  checkRunes(text, cat, prev, runes, poly).map((h) => h.id);

describe('runes', () => {
  it('long: 8 or more letters, ignoring non-letters', () => {
    expect(ids('elephants', 'zoo', null)).toContain('runeLong');
    expect(ids('ice-cream!', 'zoo', null)).toContain('runeLong');
    expect(ids('elephan', 'zoo', null)).not.toContain('runeLong');
    expect(checkRunes('elephants', 'zoo', null, { runeLong: 3 }, false)[0]?.xp).toBe(6);
  });
  it('short: 4 or fewer letters, pays fuel', () => {
    expect(ids('ant', 'zoo', null)).toContain('runeShort');
    expect(ids('moose', 'zoo', null)).not.toContain('runeShort');
    expect(checkRunes('ant', 'zoo', null, { runeShort: 2 }, false)[0]).toMatchObject({ refund: 2, xp: 0 });
  });
  it('twin: same first letter as the previous word, case-insensitive', () => {
    expect(ids('Bear', 'zoo', 'bee')).toContain('runeTwin');
    expect(ids('bear', 'zoo', 'ant')).not.toContain('runeTwin');
    expect(ids('bear', 'zoo', null)).not.toContain('runeTwin');
    expect(checkRunes('bear', 'zoo', 'bee', { runeTwin: 2 }, false)[0]?.combo).toBe(2);
  });
  it('echo: first letter equals the category name first letter', () => {
    expect(ids('zebra', 'Zoo', null)).toContain('runeEcho');
    expect(ids('ant', 'Zoo', null)).not.toContain('runeEcho');
  });
  it('vowel: 4 or more vowels', () => {
    expect(ids('education', 'x', null)).toContain('runeVowel');
    expect(ids('banana', 'x', null)).not.toContain('runeVowel');
    expect(checkRunes('queue', 'x', null, { runeVowel: 1 }, false)[0]?.refund).toBe(1);
  });
  it('double: a doubled letter', () => {
    expect(ids('apple', 'x', null)).toContain('runeDouble');
    expect(ids('moss', 'x', null)).toContain('runeDouble');
    expect(ids('plum', 'x', null)).not.toContain('runeDouble');
  });
  it('space: two or more words', () => {
    expect(ids('hot dog', 'x', null)).toContain('runeSpace');
    expect(ids('hotdog', 'x', null)).not.toContain('runeSpace');
    expect(checkRunes('hot dog', 'x', null, { runeSpace: 2 }, false)[0]?.gold).toBe(6);
  });
  it('polyglot doubles every reward', () => {
    expect(checkRunes('ant', 'x', null, { runeShort: 2 }, true)[0]?.refund).toBe(4);
  });
  it('unowned runes never fire', () => {
    expect(ids('elephants', 'zoo', null, {} as typeof all)).toEqual([]);
  });
});
