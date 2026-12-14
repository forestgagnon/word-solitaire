import type { GameState, History } from '../game';
import { DEFAULT_SETTINGS, type Settings } from './settings';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SETTINGS_KEY = 'ws:v1:settings';
export const GAME_KEY = 'ws:v1:game';
export const MAX_PAST = 200;

export function loadSettings(storage: StorageLike): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    if (!raw) return out;
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (v === null || typeof v !== 'object') return out;
    if (v.difficulty === 'easy' || v.difficulty === 'medium' || v.difficulty === 'hard') {
      out.difficulty = v.difficulty;
    }
    if (v.drawCount === 1 || v.drawCount === 3) out.drawCount = v.drawCount;
    if (typeof v.showMoves === 'boolean') out.showMoves = v.showMoves;
    if (typeof v.haptics === 'boolean') out.haptics = v.haptics;
    if (v.theme === 'system' || v.theme === 'light' || v.theme === 'dark') out.theme = v.theme;
  } catch {
    // fall through to defaults
  }
  return out;
}

export function saveSettings(storage: StorageLike, settings: Settings): void {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // storage unavailable (e.g. private mode); play on without saving
  }
}

function isArray(v: unknown): v is unknown[] {
  return Array.isArray(v);
}

/** Shallow shape check; enough to avoid crashing on corrupt or foreign data. */
export function looksLikeGameState(v: unknown): v is GameState {
  if (v === null || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  const cfg = s.config as Record<string, unknown> | null;
  return (
    typeof s.seed === 'string' &&
    typeof s.moves === 'number' &&
    cfg !== null &&
    typeof cfg === 'object' &&
    (cfg.drawCount === 1 || cfg.drawCount === 3) &&
    typeof s.cards === 'object' &&
    s.cards !== null &&
    typeof s.categories === 'object' &&
    s.categories !== null &&
    isArray(s.stock) &&
    isArray(s.waste) &&
    isArray(s.completed) &&
    isArray(s.categoryOrder) &&
    isArray(s.columns) &&
    s.columns.every((c) => {
      const col = c as Record<string, unknown> | null;
      return col !== null && typeof col === 'object' && isArray(col.down) && isArray(col.up);
    }) &&
    isArray(s.slots) &&
    s.slots.every((x) => {
      const slot = x as Record<string, unknown> | null;
      return slot !== null && typeof slot === 'object' && isArray(slot.words);
    })
  );
}

export function saveGame(storage: StorageLike, history: History): void {
  try {
    const past = history.past.slice(-MAX_PAST);
    storage.setItem(GAME_KEY, JSON.stringify({ version: 1, past, present: history.present }));
  } catch {
    // ignore
  }
}

export function loadGame(storage: StorageLike): History | null {
  try {
    const raw = storage.getItem(GAME_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Record<string, unknown> | null;
    if (v === null || typeof v !== 'object' || v.version !== 1) return null;
    if (!isArray(v.past) || !v.past.every(looksLikeGameState)) return null;
    if (!looksLikeGameState(v.present)) return null;
    return { past: v.past as GameState[], present: v.present };
  } catch {
    return null;
  }
}
