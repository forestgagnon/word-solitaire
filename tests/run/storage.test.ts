import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RECORDS,
  DEFAULT_SETTINGS,
  KEYS,
  loadRecords,
  loadRun,
  loadSettings,
  parseRun,
  recordRunEnd,
  recordRunStart,
  saveRecords,
  saveRun,
  saveSettings,
  score,
  serializeRun,
  type KV,
} from '../../src/run';
import { runOn, toSlot, TWO_CATS } from './helpers';
import { playMove } from '../../src/run';

function memory(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('storage', () => {
  it('uses wr:v1 keys only', () => {
    expect(Object.values(KEYS).every((k) => k.startsWith('wr:v1:'))).toBe(true);
  });

  it('round-trips a run mid-floor including undo history', () => {
    let run = runOn(TWO_CATS);
    run = playMove(run, toSlot(0, 1)).run;
    run = playMove(run, toSlot(1, 1)).run;
    const kv = memory();
    saveRun(run, kv);
    const loaded = loadRun(kv);
    expect(loaded).toEqual(JSON.parse(JSON.stringify(run)));
    expect(loaded?.floor?.history.past).toHaveLength(2);
    // the compact form does not repeat the card table for every past state
    expect(serializeRun(run).length).toBeLessThan(JSON.stringify(run).length);
  });

  it('is plain JSON', () => {
    const run = runOn(TWO_CATS);
    expect(JSON.parse(JSON.stringify(run))).toEqual(run);
  });

  it('falls back to null on bad data', () => {
    const kv = memory();
    expect(loadRun(kv)).toBeNull();
    for (const bad of ['{', 'null', '[]', '{"v":2}', '{"v":1,"seed":1}', '"x"']) {
      kv.data.set(KEYS.run, bad);
      expect(loadRun(kv)).toBeNull();
    }
    const run = runOn(TWO_CATS);
    const broken = JSON.parse(serializeRun(run));
    broken.phase = 'nonsense';
    expect(parseRun(JSON.stringify(broken))).toBeNull();
    const noFloor = JSON.parse(serializeRun(run));
    noFloor.floor = null;
    expect(parseRun(JSON.stringify(noFloor))).toBeNull();
    const badUp = JSON.parse(serializeRun(run));
    badUp.upgrades = { greed: 99 };
    expect(parseRun(JSON.stringify(badUp))).toBeNull();
    expect(loadRun(null)).toBeNull();
  });

  it('settings and records default on bad data and clamp types', () => {
    const kv = memory();
    expect(loadSettings(kv)).toEqual(DEFAULT_SETTINGS);
    expect(loadRecords(kv)).toEqual(DEFAULT_RECORDS);
    kv.data.set(KEYS.settings, '{"sound":false,"reducedMotion":"weird"}');
    expect(loadSettings(kv)).toEqual({ ...DEFAULT_SETTINGS, sound: false });
    kv.data.set(KEYS.records, 'garbage');
    expect(loadRecords(kv)).toEqual(DEFAULT_RECORDS);
    saveSettings({ sound: false, haptics: false, reducedMotion: 'on' }, kv);
    expect(loadSettings(kv)).toEqual({ sound: false, haptics: false, reducedMotion: 'on' });
    saveRecords({ bestScore: 5, runsStarted: 2, runsWon: 1, bestStep: 4 }, kv);
    expect(loadRecords(kv).bestScore).toBe(5);
  });

  it('updates records', () => {
    let rec = recordRunStart(DEFAULT_RECORDS);
    expect(rec.runsStarted).toBe(1);
    const run = runOn(TWO_CATS, { patch: { gold: 20, won: true, step: 6 } });
    rec = recordRunEnd(rec, run, score(run));
    expect(rec).toEqual({ bestScore: 20 + 20, runsStarted: 1, runsWon: 1, bestStep: 7 });
    rec = recordRunEnd(rec, { ...run, won: false, step: 2 }, 5);
    expect(rec).toMatchObject({ bestScore: 40, runsWon: 1, bestStep: 7 });
  });
});
