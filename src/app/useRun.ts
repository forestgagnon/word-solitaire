import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { CardId, Move, PileRef } from '../game';
import { DEFAULT_PACK_IDS, packFor } from '../content/packs';
import * as R from '../run';
import {
  loadRecords,
  loadRun,
  loadSettings,
  clearRun,
  recordRunEnd,
  recordRunStart,
  saveRecords,
  saveRun,
  saveSettings,
  type CampfireChoice,
  type ChestResult,
  type CurseId,
  type FxEvent,
  type KV,
  type Records,
  type RunState,
  type Settings,
} from '../run';
import * as G from '../game';
import { generateToughDeal } from '../solver/generate';
import { solve } from '../solver/solver';
import { applyHint, handleTap, IDLE, powerTap, tapPile, type PowerAction, type PowerMode, type Tap, type UiState } from '../ui/controller';
import { setMotionOverride } from '../ui/flip';
import { randomSeed } from '../ui/seed';
import { getSolver } from './solver';

const PEEK_MS = 1500;
const REVEAL_MS = 1200;
const DEAL_NODES = 5000;
// Boss deals carry locks and decoys; a lower node cap keeps five candidates under about 1.2 s (R4 engine notes).
const BOSS_DEAL_NODES = 2000;
const DEAL_ATTEMPTS = 50;

export interface FxBatch {
  id: number;
  events: FxEvent[];
}

/** A small flight for a power move: the card sinks into the stock (bury) or rises to the waste (dig). */
export interface PowerFx {
  id: number;
  kind: PowerMode;
  from: { left: number; top: number; width: number; height: number };
  to: { left: number; top: number; width: number; height: number };
  /** Text on the flying card (bury only; the card is face up). */
  text: string | null;
}

export interface ToastMsg {
  id: number;
  text: string;
}

let cachedPack: ReturnType<typeof packFor> | null = null;
type Box = PowerFx['from'];
const boxOf = (el: Element | null): Box | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width === 0 && r.height === 0 ? null : { left: r.left, top: r.top, width: r.width, height: r.height };
};

/** Where a power move starts and ends on screen, read before the state changes. Null when nothing is measurable. */
function measurePower(game: G.GameState, a: PowerAction): Omit<PowerFx, 'id'> | null {
  if (typeof document === 'undefined') return null;
  if (a.kind === 'bury') {
    const id = a.from.pile === 'waste' ? game.waste[game.waste.length - 1] : a.from.pile === 'column' ? game.columns[a.from.index]?.up.at(-1) : undefined;
    if (!id) return null;
    const from = boxOf(document.querySelector(`[data-card="${id}"]`));
    const to = boxOf(document.querySelector('.card.stock'));
    return from && to ? { kind: 'bury', from, to, text: game.cards[id]?.text ?? null } : null;
  }
  const backs = document.querySelectorAll(`[data-pile="column-${a.column}"] > .card.back`);
  const from = boxOf(backs[backs.length - 1] ?? null);
  const to = boxOf(document.querySelector('.waste'));
  return from && to ? { kind: 'dig', from, to, text: null } : null;
}

const pack = () => (cachedPack ??= packFor(DEFAULT_PACK_IDS));

export interface RunApi {
  run: RunState | null;
  /** The title screen is showing (a run may be saved behind it). */
  onTitle: boolean;
  hasSaved: boolean;
  settings: Settings;
  records: Records;
  ui: UiState;
  peekMode: boolean;
  /** Bury or Dig is waiting for a target. Peek, Bury and Dig never wait together. */
  powerMode: PowerMode | null;
  powerFx: PowerFx | null;
  /** Face-down cards whose text is showing right now. */
  peeked: CardId[];
  dealing: boolean;
  hinting: boolean;
  toast: ToastMsg | null;
  fx: FxBatch;
  reduced: boolean;
  startRun(): void;
  continueRun(): void;
  toTitle(): void;
  setSettings(partial: Partial<Settings>): void;
  chooseDoor(index: number): void;
  tap(t: Tap): void;
  dropMove(from: PileRef, count: number, to: PileRef): boolean;
  clearShake(): void;
  undo(): void;
  togglePeek(): void;
  togglePower(mode: PowerMode): void;
  /** Leaves peek, bury and dig modes. */
  cancelModes(): void;
  peekCard(id: CardId): void;
  hint(): void;
  giveUp(): void;
  pickLevelUp(index: number): void;
  rerollLevelUp(): void;
  skipLevelUp(): void;
  continueAfterFloor(): void;
  openChest(): ChestResult[];
  closeChest(): void;
  shopBuy(index: number): void;
  shopHeal(): void;
  shopCleanse(curse: CurseId): void;
  shopReroll(): void;
  leaveShop(): void;
  campfire(choice: CampfireChoice): void;
  altar(accept: boolean): void;
  dismissToast(): void;
}

function systemReduced(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

export function useRun(store?: KV | null): RunApi {
  const kv = store === undefined ? undefined : store;
  const [run, setRunState] = useState<RunState | null>(() => (kv === undefined ? loadRun() : loadRun(kv)));
  const [onTitle, setOnTitle] = useState(true);
  const [settings, setSettingsState] = useState<Settings>(() => (kv === undefined ? loadSettings() : loadSettings(kv)));
  const [records, setRecords] = useState<Records>(() => (kv === undefined ? loadRecords() : loadRecords(kv)));
  const [ui, setUi] = useState<UiState>(IDLE);
  const [peekMode, setPeekMode] = useState(false);
  const [powerMode, setPowerMode] = useState<PowerMode | null>(null);
  const [powerFx, setPowerFx] = useState<PowerFx | null>(null);
  const [peeked, setPeeked] = useState<CardId[]>([]);
  const [dealing, setDealing] = useState(false);
  const [hinting, setHinting] = useState(false);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [fx, setFx] = useState<FxBatch>({ id: 0, events: [] });
  const [hasSaved, setHasSaved] = useState(() => run !== null && run.phase !== 'over');

  const runRef = useRef(run);
  const fxId = useRef(0);
  const toastId = useRef(0);
  const powerFxId = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const endedFor = useRef<string | null>(null);

  const commit = useCallback((next: RunState, events: FxEvent[] = []): boolean => {
    if (next === runRef.current) return false;
    runRef.current = next;
    setRunState(next);
    if (events.length > 0) setFx({ id: ++fxId.current, events });
    return true;
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const reduced = settings.reducedMotion === 'on' || (settings.reducedMotion === 'system' && systemReduced());
  useEffect(() => {
    setMotionOverride(settings.reducedMotion === 'system' ? null : settings.reducedMotion === 'on');
    return () => setMotionOverride(null);
  }, [settings.reducedMotion]);

  useEffect(() => {
    if (kv === undefined) saveSettings(settings);
    else saveSettings(settings, kv);
  }, [settings, kv]);
  useEffect(() => {
    if (kv === undefined) saveRecords(records);
    else saveRecords(records, kv);
  }, [records, kv]);

  // Persist after every action. A finished run is folded into the records once and not kept.
  useEffect(() => {
    if (!run) return;
    if (run.phase === 'over') {
      if (endedFor.current !== run.seed) {
        endedFor.current = run.seed;
        setRecords((r) => recordRunEnd(r, run, R.score(run)));
      }
      if (kv === undefined) clearRun();
      else clearRun(kv);
      setHasSaved(false);
      return;
    }
    if (kv === undefined) saveRun(run);
    else saveRun(run, kv);
    setHasSaved(true);
  }, [run, kv]);

  const showToast = useCallback((text: string) => setToast({ id: ++toastId.current, text }), []);

  /* ---- deals ---- */

  const pending = run?.pendingDeal ?? null;
  const pendingSeed = pending?.seed ?? '';
  useEffect(() => {
    const p = runRef.current?.pendingDeal;
    if (!p) return;
    let cancelled = false;
    setDealing(true);
    void (async () => {
      const opts = {
        mods: p.spec.mods,
        maxNodes: p.spec.tier === 'boss' ? BOSS_DEAL_NODES : DEAL_NODES,
        maxAttempts: DEAL_ATTEMPTS,
        candidates: p.spec.candidates,
      };
      let deal;
      try {
        deal = await getSolver().tough(pack(), p.spec.config, p.seed, opts);
      } catch {
        // The worker failed or timed out: deal on the main thread instead.
        try {
          deal = generateToughDeal(pack(), p.spec.config, p.seed, opts);
        } catch {
          deal = undefined;
        }
      }
      if (!deal) {
        if (!cancelled) {
          setDealing(false);
          showToast('Could not deal a floor. Try again.');
        }
        return;
      }
      if (cancelled) return;
      setDealing(false);
      const cur = runRef.current;
      if (cur?.pendingDeal?.seed === p.seed) {
        const out = R.beginFloorFx(cur, deal);
        commit(out.run, out.events);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pendingSeed]);

  // A fresh floor starts clean; Third Eye shows every face-down card for a moment.
  const floorKey = run?.floor ? run.floor.history.present.seed : '';
  useEffect(() => {
    setUi(IDLE);
    setPeekMode(false);
    setPowerMode(null);
    setPeeked([]);
    const r = runRef.current;
    if (!r?.floor || !r.evolutions.includes('thirdEye') || r.floor.history.past.length > 0) return;
    const ids = r.floor.history.present.columns.flatMap((c) => c.down);
    setPeeked(ids);
    later(() => setPeeked([]), REVEAL_MS);
  }, [floorKey]);

  useEffect(() => {
    if (!ui.hint) return;
    const t = setTimeout(() => setUi((u) => (u.hint ? { ...u, hint: null } : u)), 4000);
    return () => clearTimeout(t);
  }, [ui.hint]);

  useEffect(() => {
    if (!ui.shake) return;
    const t = setTimeout(() => setUi((u) => (u.shake ? { ...u, shake: null } : u)), 400);
    return () => clearTimeout(t);
  }, [ui.shake]);

  /* ---- actions ---- */

  const plain = useCallback(
    (fn: (r: RunState) => RunState) => {
      const r = runRef.current;
      if (r) commit(fn(r));
    },
    [commit],
  );

  const withFx = useCallback(
    (fn: (r: RunState) => R.FxResult): boolean => {
      const r = runRef.current;
      if (!r) return false;
      const out = fn(r);
      return commit(out.run, out.events);
    },
    [commit],
  );

  const startRun = useCallback(() => {
    const r = R.newRun(randomSeed());
    endedFor.current = null;
    setRecords((rec) => recordRunStart(rec));
    commit(r);
    setUi(IDLE);
    setPeekMode(false);
    setPowerMode(null);
    setOnTitle(false);
  }, [commit]);

  const play = useCallback(
    (move: Move): boolean => {
      const ok = withFx((r) => R.playMove(r, move));
      if (ok) {
        setUi(IDLE);
        setPeekMode(false);
        setPowerMode(null);
      }
      return ok;
    },
    [withFx],
  );

  /** Plays a bury or dig through the run (it keeps the history, so undo takes it back). */
  const runPower = useCallback(
    (action: PowerAction): boolean => {
      const r = runRef.current;
      const f = r?.floor;
      if (!r || !f || r.phase !== 'floor' || f.result) return false;
      const game = f.history.present;
      const fxIn = measurePower(game, action);
      const next = action.kind === 'bury' ? R.bury(r, action.from) : R.dig(r, action.column);
      if (!commit(next)) return false;
      setUi(IDLE);
      setPowerMode(null);
      if (fxIn) setPowerFx({ id: ++powerFxId.current, ...fxIn });
      return true;
    },
    [commit],
  );

  const tap = useCallback(
    (t: Tap) => {
      const r = runRef.current;
      if (!r || r.phase !== 'floor' || !r.floor || r.floor.result) return;
      const game = r.floor.history.present;
      if (powerMode) {
        // the next tap is the target; a tap on the stock just leaves the mode
        if (t.on === 'stock') return setPowerMode(null);
        const action = powerTap(game, powerMode, t);
        if (action && runPower(action)) return;
        const pile = tapPile(t);
        if (pile && (pile.pile === 'column' || pile.pile === 'waste')) setUi({ ...IDLE, shake: pile });
        return;
      }
      const res = handleTap(game, ui, t);
      if (res.move && play(res.move)) return;
      setUi(res.ui);
    },
    [ui, play, powerMode, runPower],
  );

  const dropMove = useCallback(
    (from: PileRef, count: number, to: PileRef) => play({ type: 'move', from, to, count }),
    [play],
  );

  const peekCard = useCallback(
    (id: CardId) => {
      const r = runRef.current;
      const f = r?.floor;
      if (!r || !f || r.phase !== 'floor' || f.result) return;
      if (!f.history.present.columns.some((c) => c.down.includes(id))) return;
      if (!r.evolutions.includes('thirdEye') && !commit(R.peek(r, id))) return;
      setPeeked((p) => (p.includes(id) ? p : [...p, id]));
      later(() => setPeeked((p) => p.filter((x) => x !== id)), PEEK_MS);
      setPeekMode(false);
    },
    [commit, later],
  );

  const hint = useCallback(() => {
    const r = runRef.current;
    const f = r?.floor;
    if (!r || !f || r.phase !== 'floor' || f.result || f.hintsLeft <= 0 || hinting) return;
    const state = f.history.present;
    setHinting(true);
    getSolver()
      .hint(state, { maxNodes: 20_000 })
      .then((result) => {
        const cur = runRef.current;
        if (!cur || cur.floor?.history.present !== state) return;
        if (result.kind === 'move') commit(R.useHint(cur));
        const a = applyHint(IDLE, result);
        setUi(a.ui);
        if (a.toast) showToast(a.toast);
      })
      .catch(() => {})
      .finally(() => setHinting(false));
  }, [commit, hinting, showToast]);

  const api: RunApi = {
    run,
    onTitle,
    hasSaved,
    settings,
    records,
    ui,
    peekMode,
    powerMode,
    powerFx,
    peeked,
    dealing,
    hinting,
    toast,
    fx,
    reduced,
    startRun,
    continueRun: useCallback(() => setOnTitle(false), []),
    toTitle: useCallback(() => setOnTitle(true), []),
    setSettings: useCallback((partial) => setSettingsState((s) => ({ ...s, ...partial })), []),
    chooseDoor: useCallback((i) => plain((r) => R.chooseDoor(r, i)), [plain]),
    tap,
    dropMove,
    clearShake: useCallback(() => setUi((u) => (u.shake ? { ...u, shake: null } : u)), []),
    undo: useCallback(() => {
      if (withFx((r) => R.undo(r))) {
        setUi(IDLE);
        setPowerMode(null);
        setPeekMode(false);
      }
    }, [withFx]),
    togglePeek: useCallback(() => {
      const f = runRef.current?.floor;
      if (!f) return;
      const free = runRef.current?.evolutions.includes('thirdEye') ?? false;
      if (free || f.peeksLeft > 0) {
        setPowerMode(null);
        setUi(IDLE);
        setPeekMode((m) => !m);
      }
    }, []),
    togglePower: useCallback((mode: PowerMode) => {
      const f = runRef.current?.floor;
      if (!f || f.result) return;
      if ((mode === 'bury' ? f.buryLeft : f.digLeft) <= 0) return;
      setPeekMode(false);
      setUi(IDLE);
      setPowerMode((m) => (m === mode ? null : mode));
    }, []),
    cancelModes: useCallback(() => {
      setPeekMode(false);
      setPowerMode(null);
    }, []),
    peekCard,
    hint,
    giveUp: useCallback(() => void withFx((r) => R.giveUp(r)), [withFx]),
    pickLevelUp: useCallback((i) => plain((r) => R.pickLevelUp(r, i)), [plain]),
    rerollLevelUp: useCallback(() => plain((r) => R.rerollLevelUp(r)), [plain]),
    skipLevelUp: useCallback(() => plain((r) => R.skipLevelUp(r)), [plain]),
    continueAfterFloor: useCallback(() => plain((r) => R.continueAfterFloor(r)), [plain]),
    openChest: useCallback(() => {
      const r = runRef.current;
      if (!r) return [];
      const out = R.openChest(r);
      commit(out.run);
      return out.results;
    }, [commit]),
    closeChest: useCallback(() => plain((r) => R.closeChest(r)), [plain]),
    shopBuy: useCallback((i) => plain((r) => R.shopBuy(r, i)), [plain]),
    shopHeal: useCallback(() => plain((r) => R.shopHeal(r)), [plain]),
    shopCleanse: useCallback((c) => plain((r) => R.shopCleanse(r, c)), [plain]),
    shopReroll: useCallback(() => plain((r) => R.shopReroll(r)), [plain]),
    leaveShop: useCallback(() => plain((r) => R.leaveShop(r)), [plain]),
    campfire: useCallback((c) => plain((r) => R.campfire(r, c)), [plain]),
    altar: useCallback((a) => plain((r) => R.altar(r, a)), [plain]),
    dismissToast: useCallback(() => setToast(null), []),
  };

  // Dev helpers for screenshots and manual checks: only with ?dev in the address.
  useEffect(() => {
    if (typeof window === 'undefined' || !new URLSearchParams(window.location.search).has('dev')) return;
    (window as unknown as Record<string, unknown>).__run = {
      get run() {
        return runRef.current;
      },
      set: (fn: (r: RunState) => RunState) => {
        setOnTitle(false);
        plain(fn);
      },
      lib: R,
      game: G,
      solve,
      play: (m: Move) => play(m),
    };
  }, [plain, play]);

  return api;
}
