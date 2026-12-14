import { describe, expect, it } from 'vitest';
import { GAME_CONFIG, createHistory, dealGame, play, type History } from '../../src/game';
import { DEFAULT_SETTINGS } from '../../src/ui/settings';
import { GAME_KEY, MAX_PAST, SETTINGS_KEY, defaultMeta, loadGame, loadSavedGame, loadSettings, saveGame, saveSettings } from '../../src/ui/storage';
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
  return createHistory(dealGame(loadCorePack(), GAME_CONFIG, 'seed1'));
}

describe('storage', () => {
  it('round-trips the game', () => {
    const s = fake();
    let h = newHistory();
    h = play(h, { type: 'draw' });
    saveGame(s, h);
    expect(loadGame(s)).toEqual(h);
  });

  it('loads a v1 save with default meta', () => {
    const s = fake();
    const h = newHistory();
    s.m.set(GAME_KEY, JSON.stringify({ version: 1, past: h.past, present: h.present }));
    expect(loadSavedGame(s)).toEqual({ history: h, meta: defaultMeta() });
    expect(defaultMeta()).toMatchObject({ par: null, mode: 'random', hintsUsed: 0 });
  });

  it('round-trips a v2 save with meta', () => {
    const s = fake();
    const h = play(newHistory(), { type: 'draw' });
    const meta = { par: 61, mode: 'daily' as const, date: '2026-12-14', hintsUsed: 2, counted: true, recorded: true };
    saveGame(s, h, meta);
    expect(JSON.parse(s.m.get(GAME_KEY)!).version).toBe(2);
    expect(loadSavedGame(s)).toEqual({ history: h, meta });
  });

  it('round-trips settings and merges over defaults, ignoring invalid fields', () => {
    const s = fake();
    saveSettings(s, { ...DEFAULT_SETTINGS, theme: 'dark' });
    expect(loadSettings(s)).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark' });
    s.m.set(SETTINGS_KEY, JSON.stringify({ difficulty: 'hard', drawCount: 3, showScore: true, theme: 'dark' }));
    const old = loadSettings(s);
    expect(old).toEqual({ ...DEFAULT_SETTINGS, showScore: true, theme: 'dark' });
    expect(old).not.toHaveProperty('difficulty');
    expect(old).not.toHaveProperty('drawCount');
    // saves from before the score bar used showMoves (off by default); they now get the score shown
    s.m.set(SETTINGS_KEY, JSON.stringify({ showMoves: false }));
    expect(loadSettings(s).showScore).toBe(true);
    s.m.set(SETTINGS_KEY, JSON.stringify({ difficulty: 'nope', showScore: true, extra: 1, theme: 5 }));
    expect(loadSettings(s)).toEqual({ ...DEFAULT_SETTINGS, showScore: true });
    s.m.set(SETTINGS_KEY, JSON.stringify({ packs: ['trivia', 'bogus'] }));
    expect(loadSettings(s).packs).toEqual(['trivia']);
    s.m.set(SETTINGS_KEY, JSON.stringify({ packs: [] }));
    expect(loadSettings(s).packs).toEqual(DEFAULT_SETTINGS.packs);
  });

  it('seenIntro defaults to false and validates its type', () => {
    const s = fake();
    expect(loadSettings(s).seenIntro).toBe(false);
    s.m.set(SETTINGS_KEY, JSON.stringify({ seenIntro: true }));
    expect(loadSettings(s).seenIntro).toBe(true);
    s.m.set(SETTINGS_KEY, JSON.stringify({ seenIntro: 1 }));
    expect(loadSettings(s).seenIntro).toBe(false);
  });

  it('returns null / defaults for corrupt data', () => {
    const s = fake();
    s.m.set(GAME_KEY, '{not json');
    s.m.set(SETTINGS_KEY, '{not json');
    expect(loadGame(s)).toBeNull();
    expect(loadSettings(s)).toEqual(DEFAULT_SETTINGS);
    s.m.set(GAME_KEY, JSON.stringify({ version: 3, past: [], present: {} }));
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
