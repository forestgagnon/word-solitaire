import type { GameState } from '../game';
import { CURSES, EVOLUTION_IDS, UPGRADES } from './catalog';
import { BOSS_STEP } from './tuning';
import type { Phase, Records, RunState, Settings } from './types';

export const KEYS = {
  run: 'wr:v1:run',
  settings: 'wr:v1:settings',
  records: 'wr:v1:records',
} as const;

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStore(): KV | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export const DEFAULT_SETTINGS: Settings = { sound: true, haptics: true, reducedMotion: 'system' };
export const DEFAULT_RECORDS: Records = { bestScore: 0, runsStarted: 0, runsWon: 0, bestStep: 0 };

const PHASES: Phase[] = ['map', 'floor', 'levelup', 'floorEnd', 'chest', 'shop', 'campfire', 'altar', 'over'];

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isInt = (x: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
const isArr = (x: unknown): x is unknown[] => Array.isArray(x);

/* ---- history compaction: past states repeat the static parts of the deal ---- */

type Json = Record<string, unknown>;

function compactRun(run: RunState): unknown {
  const f = run.floor;
  if (!f) return run;
  const present = f.history.present as unknown as Json;
  const past = f.history.past.map((s) => {
    const out: Json = {};
    for (const [k, v] of Object.entries(s as unknown as Json)) if (present[k] !== v) out[k] = v;
    return out;
  });
  return { ...run, floor: { ...f, history: { past, present } } };
}

function isGameState(x: unknown): x is GameState {
  if (!isObj(x)) return false;
  return (
    isObj(x.cards) &&
    isObj(x.categories) &&
    isObj(x.config) &&
    isArr(x.categoryOrder) &&
    isArr(x.stock) &&
    isArr(x.waste) &&
    isArr(x.pockets) &&
    isArr(x.columns) &&
    isArr(x.slots) &&
    isArr(x.completed) &&
    isInt(x.moves)
  );
}

function validRun(x: unknown): x is RunState {
  if (!isObj(x) || x.v !== 1) return false;
  if (typeof x.seed !== 'string') return false;
  if (!isInt(x.step, 0, BOSS_STEP)) return false;
  if (typeof x.phase !== 'string' || !PHASES.includes(x.phase as Phase)) return false;
  if (!isInt(x.hearts) || !isInt(x.maxHearts, 1) || x.hearts > x.maxHearts) return false;
  if (!isInt(x.fuel) || !isInt(x.xp) || !isInt(x.level, 1) || !isInt(x.gold)) return false;
  if (!isObj(x.upgrades)) return false;
  for (const [k, v] of Object.entries(x.upgrades)) {
    const def = (UPGRADES as Record<string, { maxLevel: number }>)[k];
    if (!def || !isInt(v, 0, def.maxLevel)) return false;
  }
  if (!isArr(x.evolutions) || !x.evolutions.every((e) => (EVOLUTION_IDS as unknown[]).includes(e))) return false;
  if (!isArr(x.curses) || !x.curses.every((c) => typeof c === 'string' && c in CURSES)) return false;
  if (!isArr(x.doors) || !x.doors.every((d) => isObj(d) && typeof d.kind === 'string' && isArr(d.traits))) return false;
  if (!isInt(x.retry)) return false;
  if (!isObj(x.levelUp) || !isInt(x.levelUp.queue) || !isInt(x.levelUp.rerolls)) return false;
  if (x.levelUp.offer !== null && !isArr(x.levelUp.offer)) return false;
  if (x.pendingDeal !== null) {
    const p = x.pendingDeal;
    if (!isObj(p) || !isInt(p.step) || typeof p.seed !== 'string' || !isObj(p.spec) || !isObj(p.spec.config)) {
      return false;
    }
  }
  const needsFloor = x.phase === 'floor' || x.phase === 'levelup' || x.phase === 'floorEnd';
  if (needsFloor !== (x.floor !== null)) return false;
  if (x.floor !== null) {
    const f = x.floor;
    if (!isObj(f) || !isObj(f.history) || !isGameState(f.history.present) || !isArr(f.history.past)) return false;
    if (!isInt(f.grant) || !isInt(f.par) || !isInt(f.buryLeft) || !isInt(f.digLeft) || !isArr(f.charges) || !isInt(f.undosLeft) || !isInt(f.combo)) return false;
    if (!isArr(f.scoredCards) || !isArr(f.completedRewarded)) return false;
  }
  if (x.phase === 'chest' && !isObj(x.chest)) return false;
  if (x.phase === 'shop' && (!isObj(x.shop) || !isArr(x.shop.stock))) return false;
  if (x.phase === 'levelup' && !(x.levelUp.queue > 0 && isArr(x.levelUp.offer))) return false;
  if (!isInt(x.floorsCleared)) return false;
  return true;
}

export function parseRun(text: string | null): RunState | null {
  if (!text) return null;
  try {
    const data: unknown = JSON.parse(text);
    if (!isObj(data) || (isObj(data.floor) && !isObj(data.floor.history))) return null;
    if (isObj(data.floor) && isObj(data.floor.history) && isArr(data.floor.history.past)) {
      const hist = data.floor.history;
      const present = hist.present;
      if (!isObj(present)) return null;
      hist.past = (hist.past as unknown[]).map((p) => (isObj(p) ? { ...present, ...p } : p));
    }
    return validRun(data) ? data : null;
  } catch {
    return null;
  }
}

export function serializeRun(run: RunState): string {
  return JSON.stringify(compactRun(run));
}

export function loadRun(store: KV | null = defaultStore()): RunState | null {
  try {
    return parseRun(store?.getItem(KEYS.run) ?? null);
  } catch {
    return null;
  }
}

export function saveRun(run: RunState, store: KV | null = defaultStore()): void {
  try {
    store?.setItem(KEYS.run, serializeRun(run));
  } catch {
    // storage full or blocked: the run just will not resume
  }
}

export function clearRun(store: KV | null = defaultStore()): void {
  try {
    store?.removeItem(KEYS.run);
  } catch {
    // ignore
  }
}

export function loadSettings(store: KV | null = defaultStore()): Settings {
  try {
    const d: unknown = JSON.parse(store?.getItem(KEYS.settings) ?? 'null');
    if (!isObj(d)) return { ...DEFAULT_SETTINGS };
    return {
      sound: typeof d.sound === 'boolean' ? d.sound : DEFAULT_SETTINGS.sound,
      haptics: typeof d.haptics === 'boolean' ? d.haptics : DEFAULT_SETTINGS.haptics,
      reducedMotion:
        d.reducedMotion === 'on' || d.reducedMotion === 'off' || d.reducedMotion === 'system'
          ? d.reducedMotion
          : DEFAULT_SETTINGS.reducedMotion,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings, store: KV | null = defaultStore()): void {
  try {
    store?.setItem(KEYS.settings, JSON.stringify(s));
  } catch {
    // ignore
  }
}

export function loadRecords(store: KV | null = defaultStore()): Records {
  try {
    const d: unknown = JSON.parse(store?.getItem(KEYS.records) ?? 'null');
    if (!isObj(d)) return { ...DEFAULT_RECORDS };
    const n = (v: unknown) => (isInt(v) ? v : 0);
    return {
      bestScore: n(d.bestScore),
      runsStarted: n(d.runsStarted),
      runsWon: n(d.runsWon),
      bestStep: n(d.bestStep),
    };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

export function saveRecords(r: Records, store: KV | null = defaultStore()): void {
  try {
    store?.setItem(KEYS.records, JSON.stringify(r));
  } catch {
    // ignore
  }
}

export function recordRunStart(r: Records): Records {
  return { ...r, runsStarted: r.runsStarted + 1 };
}

/** Folds a finished run into the records. Call once when the phase becomes 'over'. */
export function recordRunEnd(r: Records, run: RunState, runScore: number): Records {
  return {
    ...r,
    bestScore: Math.max(r.bestScore, runScore),
    runsWon: r.runsWon + (run.won ? 1 : 0),
    bestStep: Math.max(r.bestStep, run.step + 1),
  };
}
