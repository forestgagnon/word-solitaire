import { useCallback, useEffect, useState } from 'preact/hooks';
import {
  canMove,
  createHistory,
  dealGame,
  isWon,
  play,
  undo as undoHistory,
  type GameState,
  type History,
  type PileRef,
} from '../game';
import { activePack } from '../content/packs';
import { handleTap, IDLE, type Tap, type UiState } from '../ui/controller';
import { randomSeed } from '../ui/seed';
import { configFor, type Settings } from '../ui/settings';
import {
  loadGame,
  loadSettings,
  saveGame,
  saveSettings,
  type StorageLike,
} from '../ui/storage';

export function defaultStorage(): StorageLike {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}

function freshHistory(settings: Settings): History {
  return createHistory(dealGame(activePack(), configFor(settings), randomSeed()));
}

export interface GameApi {
  game: GameState;
  ui: UiState;
  settings: Settings;
  won: boolean;
  canUndo: boolean;
  tap(t: Tap): void;
  dropMove(from: PileRef, count: number, to: PileRef): boolean;
  clearShake(): void;
  undo(): void;
  newGame(): void;
  setSettings(partial: Partial<Settings>): void;
}

export function useGame(storage: StorageLike): GameApi {
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings(storage));
  const [history, setHistory] = useState<History>(
    () => loadGame(storage) ?? freshHistory(loadSettings(storage)),
  );
  const [ui, setUi] = useState<UiState>(IDLE);

  useEffect(() => saveGame(storage, history), [history, storage]);
  useEffect(() => saveSettings(storage, settings), [settings, storage]);

  const tap = useCallback(
    (t: Tap) => {
      const r = handleTap(history.present, ui, t);
      if (r.move) setHistory(play(history, r.move));
      setUi(r.ui);
    },
    [history, ui],
  );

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
    won: isWon(history.present),
    canUndo: history.past.length > 0,
    tap,
    dropMove,
    clearShake: useCallback(() => setUi((u) => (u.shake ? { ...u, shake: null } : u)), []),
    undo: useCallback(() => {
      setHistory((h) => undoHistory(h));
      setUi(IDLE);
    }, []),
    newGame: useCallback(() => {
      setHistory(freshHistory(settings));
      setUi(IDLE);
    }, [settings]),
    setSettings: useCallback((partial: Partial<Settings>) => {
      setSettingsState((s) => ({ ...s, ...partial }));
    }, []),
  };
}
