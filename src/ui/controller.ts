import { canMove, isColumnLocked, isValidRun, type GameState, type Move, type PileRef } from '../game';
import type { HintResult } from '../solver/hint';
import type { Pick } from './destinations';

export interface UiState {
  selection: Pick | null;
  shake: PileRef | null;
  hint: HintMark | null;
}

export interface HintMark {
  from: PileRef | 'stock';
  count: number;
  to: PileRef | null;
}

export type Tap =
  | { on: 'stock' }
  | { on: 'waste' }
  | { on: 'column'; index: number; cardIndex: number | null }
  | { on: 'slot'; index: number }
  | { on: 'pit' }
  | { on: 'pocket'; index: number; cardIndex: number | null };

export interface TapResult {
  ui: UiState;
  move: Move | null;
}

export const IDLE: UiState = { selection: null, shake: null, hint: null };

/** What a tap on a card would pick up: the card and everything above it. Null when nothing is there. */
function pickFor(game: GameState, tap: Tap): Pick | null {
  if (tap.on === 'waste') {
    return game.waste.length > 0 ? { from: { pile: 'waste' }, count: 1 } : null;
  }
  if (tap.on === 'column' && tap.cardIndex !== null) {
    const col = game.columns[tap.index];
    if (!col || tap.cardIndex < 0 || tap.cardIndex >= col.up.length) return null;
    return { from: { pile: 'column', index: tap.index }, count: col.up.length - tap.cardIndex };
  }
  if (tap.on === 'pocket') {
    const cell = game.pockets[tap.index];
    if (!cell || cell.length === 0) return null;
    // a tap on the cell itself takes the top card; a tap on a card of a stack takes it and those above
    const from = tap.cardIndex === null || tap.cardIndex >= cell.length ? cell.length - 1 : Math.max(0, tap.cardIndex);
    return { from: { pile: 'pocket', index: tap.index }, count: cell.length - from };
  }
  return null;
}

export function tapPile(tap: Tap): PileRef | null {
  if (tap.on === 'waste') return { pile: 'waste' };
  if (tap.on === 'column') return { pile: 'column', index: tap.index };
  if (tap.on === 'slot') return { pile: 'slot', index: tap.index };
  if (tap.on === 'pit') return { pile: 'pit' };
  if (tap.on === 'pocket') return { pile: 'pocket', index: tap.index };
  return null;
}

/** Select the picked run, or shake it when the cards above it are not one run. Never moves anything. */
function select(game: GameState, pick: Pick): TapResult {
  if (pick.from.pile === 'column') {
    const up = game.columns[pick.from.index]!.up;
    if (!isValidRun(game, up.slice(up.length - pick.count))) {
      return { ui: { ...IDLE, shake: pick.from }, move: null };
    }
  }
  if (pick.from.pile === 'pocket') {
    const cell = game.pockets[pick.from.index]!;
    if (!isValidRun(game, cell.slice(cell.length - pick.count))) {
      return { ui: { ...IDLE, shake: pick.from }, move: null };
    }
  }
  return { ui: { ...IDLE, selection: pick }, move: null };
}

function inSelectedRun(game: GameState, sel: Pick, tap: Tap): boolean {
  if (tap.on === 'waste') return sel.from.pile === 'waste';
  if (tap.on === 'pocket') {
    if (sel.from.pile !== 'pocket' || sel.from.index !== tap.index) return false;
    const cell = game.pockets[tap.index];
    if (!cell) return false;
    return tap.cardIndex === null ? sel.count === 1 : tap.cardIndex >= cell.length - sel.count;
  }
  if (tap.on !== 'column' || tap.cardIndex === null || sel.from.pile !== 'column') return false;
  if (sel.from.index !== tap.index) return false;
  const col = game.columns[tap.index];
  return !!col && tap.cardIndex >= col.up.length - sel.count;
}

export function handleTap(game: GameState, ui: UiState, tap: Tap): TapResult {
  if (tap.on === 'stock') {
    if (canMove(game, { type: 'draw' })) return { ui: IDLE, move: { type: 'draw' } };
    if (canMove(game, { type: 'recycle' })) return { ui: IDLE, move: { type: 'recycle' } };
    return { ui: IDLE, move: null };
  }

  // a locked column is neither a source nor a destination: it just shakes
  if (tap.on === 'column' && isColumnLocked(game, tap.index)) {
    return { ui: { ...IDLE, shake: { pile: 'column', index: tap.index } }, move: null };
  }

  const pick = pickFor(game, tap);
  const sel = ui.selection;
  if (!sel) return pick ? select(game, pick) : { ui: IDLE, move: null };

  if (inSelectedRun(game, sel, tap)) return { ui: IDLE, move: null };
  if (tap.on === 'waste') return pick ? select(game, pick) : { ui: IDLE, move: null };

  const pile = tapPile(tap)!;
  const move: Move = { type: 'move', from: sel.from, to: pile, count: sel.count };
  if (canMove(game, move)) return { ui: IDLE, move };
  if (pick) return select(game, pick);
  return { ui: { ...IDLE, shake: pile }, move: null };
}

export const HINT_STUCK_TOAST = 'No winning line from here. Undo a few moves to get back on track.';
export const HINT_NONE_TOAST = 'No moves left.';

/** Turns a solver hint into UI state (a mark, never a played move) and an optional toast. */
export function applyHint(ui: UiState, result: HintResult): { ui: UiState; toast: string | null } {
  if (result.kind === 'stuck') return { ui, toast: HINT_STUCK_TOAST };
  if (result.kind === 'none') return { ui, toast: HINT_NONE_TOAST };
  const m = result.move;
  const hint: HintMark =
    m.type === 'move'
      ? { from: m.from, count: m.count, to: m.to }
      : { from: 'stock', count: 1, to: null };
  return { ui: { ...IDLE, hint }, toast: null };
}

/** A power that asks for a target: the next tap picks the card or column it works on. */
export type PowerMode = 'bury' | 'dig';

export type PowerAction = { kind: 'bury'; from: PileRef } | { kind: 'dig'; column: number };

export const BURY_NOTE = 'Tap a card to bury it.';
export const DIG_NOTE = 'Tap a column with face-down cards.';

/**
 * What a tap does while Bury or Dig waits for a target. Bury takes the waste or the top of any
 * column; Dig takes a column that still has face-down cards. Null: nothing to do there.
 */
export function powerTap(game: GameState, mode: PowerMode, tap: Tap): PowerAction | null {
  if (mode === 'bury') {
    if (tap.on === 'waste') return game.waste.length > 0 ? { kind: 'bury', from: { pile: 'waste' } } : null;
    if (tap.on === 'column') {
      const col = game.columns[tap.index];
      if (!col || isColumnLocked(game, tap.index) || col.up.length === 0) return null;
      return { kind: 'bury', from: { pile: 'column', index: tap.index } };
    }
    return null;
  }
  if (tap.on === 'column') {
    const col = game.columns[tap.index];
    if (!col || isColumnLocked(game, tap.index) || col.down.length === 0) return null;
    return { kind: 'dig', column: tap.index };
  }
  return null;
}
