import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import {
  canMove,
  scoredMoves,
  createHistory,
  dealGame,
  GAME_CONFIG,
  isWon,
  play,
  undo as undoHistory,
  type GameState,
  type History,
  type PileRef,
} from '../game';
import { packFor } from '../content/packs';
import { applyHint, handleTap, IDLE, type Tap, type UiState } from '../ui/controller';
import { dailyConfig, dailyKey, dailyPack, dailySeed } from '../ui/daily';
import { randomSeed } from '../ui/seed';
import type { Settings } from '../ui/settings';
import {
  addHints,
  emptyStats,
  loadStats,
  recordDaily,
  recordPlayed,
  recordWon,
  saveStats,
  type Stats,
} from '../ui/stats';
import {
  defaultMeta,
  loadSavedGame,
  loadSettings,
  saveGame,
  saveSettings,
  type GameMeta,
  type StorageLike,
} from '../ui/storage';
import { isStockStuck, STUCK_TOAST } from '../ui/stuck';
import { getSolver } from './solver';
import { generateWinnableDeal } from '../solver/generate';

export function defaultStorage(): StorageLike {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}

interface Dealt {
  history: History;
  meta: GameMeta;
}

/**
 * Solver-checked deal computed on the main thread. Used for the very first deal and whenever the
 * worker is unavailable, so a player is never handed a game that cannot be won.
 */
function checkedDealSync(settings: Settings): Dealt {
  const deal = generateWinnableDeal(packFor(settings.packs), GAME_CONFIG, randomSeed(), { maxAttempts: 200 });
  return {
    history: createHistory(deal.state),
    meta: { ...defaultMeta(), par: deal.par, counted: settings.showScore },
  };
}

async function dealRandom(settings: Settings): Promise<Dealt> {
  try {
    const deal = await getSolver().generate(packFor(settings.packs), GAME_CONFIG, randomSeed());
    return {
      history: createHistory(deal.state),
      meta: { ...defaultMeta(), par: deal.par, counted: settings.showScore },
    };
  } catch {
    return checkedDealSync(settings);
  }
}

async function dealDaily(key: string, settings: Settings): Promise<Dealt> {
  const base = { ...defaultMeta(), mode: 'daily' as const, date: key, counted: settings.showScore };
  try {
    const deal = await getSolver().generate(dailyPack(), dailyConfig(), dailySeed(key));
    return { history: createHistory(deal.state), meta: { ...base, par: deal.par } };
  } catch {
    // Same seed, same result as the worker would give: every player still gets the same daily deal.
    const deal = generateWinnableDeal(dailyPack(), dailyConfig(), dailySeed(key));
    return { history: createHistory(deal.state), meta: { ...base, par: deal.par } };
  }
}

export interface ToastMsg {
  id: number;
  text: string;
}

export interface GameApi {
  game: GameState;
  ui: UiState;
  settings: Settings;
  meta: GameMeta;
  stats: Stats;
  won: boolean;
  canUndo: boolean;
  /** True once a move has been made in a game that is not yet won. */
  inProgress: boolean;
  dealing: boolean;
  hinting: boolean;
  toast: ToastMsg | null;
  tap(t: Tap): void;
  dropMove(from: PileRef, count: number, to: PileRef): boolean;
  clearShake(): void;
  undo(): void;
  hint(): void;
  newGame(): void;
  startDaily(): void;
  dismissToast(): void;
  resetStats(): void;
  setSettings(partial: Partial<Settings>): void;
}

export function useGame(storage: StorageLike): GameApi {
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings(storage));
  const [initial] = useState<{ dealt: Dealt; fresh: boolean }>(() => {
    const saved = loadSavedGame(storage);
    return saved
      ? { dealt: saved, fresh: false }
      : { dealt: checkedDealSync(loadSettings(storage)), fresh: true };
  });
  const [history, setHistory] = useState<History>(initial.dealt.history);
  const [meta, setMeta] = useState<GameMeta>(initial.dealt.meta);
  const [stats, setStats] = useState<Stats>(() => loadStats(storage));
  const [ui, setUi] = useState<UiState>(IDLE);
  const [dealing, setDealing] = useState(false);
  const [hinting, setHinting] = useState(false);
  const [toast, setToast] = useState<ToastMsg | null>(null);

  const latest = useRef({ history, settings, meta });
  latest.current = { history, settings, meta };
  const dealToken = useRef(0);
  const toastId = useRef(0);
  const stuckShown = useRef(false); // the stuck toast shows once per game

  useEffect(() => saveGame(storage, history, meta), [history, meta, storage]);
  useEffect(() => saveSettings(storage, settings), [settings, storage]);
  useEffect(() => saveStats(storage, stats), [stats, storage]);

  const showToast = useCallback((text: string) => setToast({ id: ++toastId.current, text }), []);

  // Stats: count a game when its first move is made, and a win once.
  useEffect(() => {
    const state = history.present;
    const played = history.past.length > 0 && !meta.recorded;
    const won = isWon(state) && !meta.wonRecorded;
    if (!played && !won) return;
    setStats((s) => {
      let next = s;
      if (played) next = recordPlayed(next);
      if (won) {
        next = recordWon(next, scoredMoves(state), meta.par);
        if (meta.mode === 'daily' && meta.date) next = recordDaily(next, meta.date, scoredMoves(state));
      }
      return next;
    });
    setMeta((m) => ({ ...m, ...(played || won ? { recorded: true } : {}), ...(won ? { wonRecorded: true } : {}) }));
  }, [history, meta.recorded, meta.wonRecorded, meta.mode, meta.date]);

  const deal = useCallback(async (make: () => Promise<Dealt>, onlyIfUntouched = false) => {
    const token = ++dealToken.current;
    setDealing(true);
    const dealt = await make();
    if (token !== dealToken.current) return;
    setDealing(false);
    if (onlyIfUntouched && latest.current.history.past.length > 0) return;
    setHistory(dealt.history);
    setMeta(dealt.meta);
    stuckShown.current = false;
    setUi(IDLE);
  }, []);


  const tap = useCallback(
    (t: Tap) => {
      const r = handleTap(history.present, ui, t);
      if (r.move) {
        const next = play(history, r.move);
        setHistory(next);
        // a full turn of the stock has just ended: say so once if it offered nothing
        if (r.move.type === 'recycle' && !stuckShown.current && !isWon(next.present) && isStockStuck(next.present)) {
          stuckShown.current = true;
          showToast(STUCK_TOAST);
        }
      }
      setUi(r.ui);
    },
    [history, ui, showToast],
  );

  // A hint fades by itself after 4 seconds.
  useEffect(() => {
    if (!ui.hint) return;
    const t = setTimeout(() => setUi((u) => (u.hint ? { ...u, hint: null } : u)), 4000);
    return () => clearTimeout(t);
  }, [ui.hint]);

  const hint = useCallback(() => {
    if (hinting) return;
    const state = history.present;
    setHinting(true);
    getSolver()
      .hint(state)
      .then((result) => {
        if (latest.current.history.present !== state) return;
        setMeta((m) => ({ ...m, hintsUsed: m.hintsUsed + 1 }));
        setStats((s) => addHints(s, 1));
        const r = applyHint(IDLE, result);
        setUi(r.ui);
        if (r.toast) showToast(r.toast);
      })
      .catch(() => {})
      .finally(() => setHinting(false));
  }, [history, hinting, showToast]);

  const startDaily = useCallback(() => {
    const key = dailyKey(new Date());
    const cur = latest.current.meta;
    if (cur.mode === 'daily' && cur.date === key) return;
    void deal(() => dealDaily(key, latest.current.settings));
  }, [deal]);
  const dropMove = useCallback(
    (from: PileRef, count: number, to: PileRef) => {
      const move = { type: 'move' as const, from, to, count };
      if (!canMove(history.present, move)) return false;
      setHistory(play(history, move));
      setUi(IDLE);
      return true;
    },
    [history],
  );

  return {
    game: history.present,
    ui,
    settings,
    meta,
    stats,
    won: isWon(history.present),
    canUndo: history.past.length > 0,
    inProgress: history.past.length > 0 && !isWon(history.present),
    dealing,
    hinting,
    toast,
    tap,
    dropMove,
    clearShake: useCallback(() => setUi((u) => (u.shake ? { ...u, shake: null } : u)), []),
    undo: useCallback(() => {
      setHistory((h) => undoHistory(h));
      setUi(IDLE);
    }, []),
    hint,
    newGame: useCallback(() => void deal(() => dealRandom(latest.current.settings)), [deal]),
    startDaily,
    dismissToast: useCallback(() => setToast(null), []),
    resetStats: useCallback(() => setStats(emptyStats()), []),
    setSettings: useCallback((partial: Partial<Settings>) => {
      setSettingsState((s) => ({ ...s, ...partial }));
    }, []),
  };
}
