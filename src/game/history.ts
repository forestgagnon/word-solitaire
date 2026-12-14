import { applyMove } from './rules';
import type { GameState, Move } from './types';

export interface History {
  past: GameState[];
  present: GameState;
}

export function createHistory(state: GameState): History {
  return { past: [], present: state };
}

export function play(h: History, move: Move): History {
  const next = applyMove(h.present, move);
  return { past: [...h.past, h.present], present: next };
}

export function canUndo(h: History): boolean {
  return h.past.length > 0;
}

export function undo(h: History): History {
  if (!canUndo(h)) return h;
  const past = h.past.slice(0, -1);
  return { past, present: h.past[h.past.length - 1] as GameState };
}
