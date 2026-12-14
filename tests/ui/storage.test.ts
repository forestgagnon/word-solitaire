import { describe, expect, it } from 'vitest';
import { createHistory, dealGame, play, type History } from '../../src/game';
import { DEFAULT_SETTINGS, configFor } from '../../src/ui/settings';
import { GAME_KEY, MAX_PAST, SETTINGS_KEY, loadGame, loadSettings, saveGame, saveSettings } from '../../src/ui/storage';
import { loadCorePack } from '../game/helpers';

function fake() {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}
const throwing = {
  getItem: () => {
    throw new Error('denied');
  },
  setItem: () => {
    throw new Error('denied');
  },
};

function newHistory(): History {
  return createHistory(dealGame(loadCorePack(), configFor(DEFAULT_SETTINGS), 'seed1'));
}

describe('storage', () => {
  it('round-trips the game', () => {
    const s = fake();
    let h = newHistory();
    h = play(h, { type: 'draw' });
    saveGame(s, h);
    expect(loadGame(s)).toEqual(h);
  });

  it('round-trips settings and merges over defaults, ignoring invalid fields', () => {
    const s = fake();
    saveSettings(s, { ...DEFAULT_SETTINGS, theme: 'dark', drawCount: 3 });
    expect(loadSettings(s)).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark', drawCount: 3 });
    s.m.set(SETTINGS_KEY, JSON.stringify({ difficulty: 'nope', showMoves: true, extra: 1, theme: 5 }));
    expect(loadSettings(s)).toEqual({ ...DEFAULT_SETTINGS, showMoves: true });
  });

  it('returns null / defaults for corrupt data', () => {
    const s = fake();
    s.m.set(GAME_KEY, '{not json');
    s.m.set(SETTINGS_KEY, '{not json');
    expect(loadGame(s)).toBeNull();
    expect(loadSettings(s)).toEqual(DEFAULT_SETTINGS);
    s.m.set(GAME_KEY, JSON.stringify({ version: 2, past: [], present: {} }));
    expect(loadGame(s)).toBeNull();
    s.m.set(GAME_KEY, JSON.stringify({ version: 1, past: [], present: { seed: 1 } }));
    expect(loadGame(s)).toBeNull();
    s.m.set(GAME_KEY, 'null');
    expect(loadGame(s)).toBeNull();
    expect(loadGame(fake())).toBeNull();
  });

  it('caps past at 200 entries', () => {
    const s = fake();
    const h = newHistory();
    const big: History = { past: Array.from({ length: 250 }, () => h.present), present: h.present };
    saveGame(s, big);
    expect(loadGame(s)!.past).toHaveLength(MAX_PAST);
  });

  it('does not crash when storage throws', () => {
    const h = newHistory();
    expect(() => saveGame(throwing, h)).not.toThrow();
    expect(() => saveSettings(throwing, DEFAULT_SETTINGS)).not.toThrow();
    expect(loadGame(throwing)).toBeNull();
    expect(loadSettings(throwing)).toEqual(DEFAULT_SETTINGS);
  });
});
