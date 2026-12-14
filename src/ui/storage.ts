import type { GameState, History } from '../game';
import { PACKS } from '../content/packs';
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
    if (typeof v.seenIntro === 'boolean') out.seenIntro = v.seenIntro;
    if (v.theme === 'system' || v.theme === 'light' || v.theme === 'dark') out.theme = v.theme;
    if (isArray(v.packs)) {
      const ids = PACKS.map((p) => p.id).filter((id) => (v.packs as unknown[]).includes(id));
      if (ids.length > 0) out.packs = ids;
    }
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

export interface GameMeta {
  par: number | null;
  mode: 'random' | 'daily';
  date?: string;
  hintsUsed: number;
  counted: boolean;
  /** Set once the first move has been counted in stats. */
  recorded?: boolean;
  /** Set once the win has been counted in stats. */
  wonRecorded?: boolean;
}

export function defaultMeta(): GameMeta {
  return { par: null, mode: 'random', hintsUsed: 0, counted: false };
}

export interface SavedGame {
  history: History;
  meta: GameMeta;
}

export function saveGame(storage: StorageLike, history: History, meta: GameMeta = defaultMeta()): void {
  try {
    const past = history.past.slice(-MAX_PAST);
    storage.setItem(GAME_KEY, JSON.stringify({ version: 2, past, present: history.present, meta }));
  } catch {
    // ignore
  }
}

function readMeta(v: unknown): GameMeta {
  const out = defaultMeta();
  if (v === null || typeof v !== 'object') return out;
  const m = v as Record<string, unknown>;
  if (typeof m.par === 'number' || m.par === null) out.par = m.par;
  if (m.mode === 'random' || m.mode === 'daily') out.mode = m.mode;
  if (typeof m.date === 'string') out.date = m.date;
  if (typeof m.hintsUsed === 'number') out.hintsUsed = m.hintsUsed;
  if (typeof m.counted === 'boolean') out.counted = m.counted;
  if (typeof m.recorded === 'boolean') out.recorded = m.recorded;
  if (typeof m.wonRecorded === 'boolean') out.wonRecorded = m.wonRecorded;
  return out;
}

export function loadSavedGame(storage: StorageLike): SavedGame | null {
  try {
    const raw = storage.getItem(GAME_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Record<string, unknown> | null;
    if (v === null || typeof v !== 'object' || (v.version !== 1 && v.version !== 2)) return null;
    if (!isArray(v.past) || !v.past.every(looksLikeGameState)) return null;
    if (!looksLikeGameState(v.present)) return null;
    return {
      history: { past: v.past as GameState[], present: v.present },
      meta: v.version === 2 ? readMeta(v.meta) : defaultMeta(),
    };
  } catch {
    return null;
  }
}

export function loadGame(storage: StorageLike): History | null {
  return loadSavedGame(storage)?.history ?? null;
}
