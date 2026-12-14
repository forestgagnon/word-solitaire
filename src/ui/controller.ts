import { canMove, type GameState, type Move, type PileRef } from '../game';
import { destinationsFor, samePile, type Pick } from './destinations';

export interface UiState {
  selection: Pick | null;
  highlights: PileRef[];
  shake: PileRef | null;
}

export type Tap =
  | { on: 'stock' }
  | { on: 'waste' }
  | { on: 'column'; index: number; cardIndex: number | null }
  | { on: 'slot'; index: number };

export interface TapResult {
  ui: UiState;
  move: Move | null;
}

export const IDLE: UiState = { selection: null, highlights: [], shake: null };

function pickFor(game: GameState, tap: Tap): Pick | null {
  if (tap.on === 'waste') {
    return game.waste.length > 0 ? { from: { pile: 'waste' }, count: 1 } : null;
  }
  if (tap.on === 'column' && tap.cardIndex !== null) {
    const col = game.columns[tap.index];
    if (!col || tap.cardIndex < 0 || tap.cardIndex >= col.up.length) return null;
    return { from: { pile: 'column', index: tap.index }, count: col.up.length - tap.cardIndex };
  }
  return null;
}

function tapPile(tap: Tap): PileRef | null {
  if (tap.on === 'waste') return { pile: 'waste' };
  if (tap.on === 'column') return { pile: 'column', index: tap.index };
  if (tap.on === 'slot') return { pile: 'slot', index: tap.index };
  return null;
}

function freshTap(game: GameState, pick: Pick): TapResult {
  const dests = destinationsFor(game, pick);
  const first = dests[0];
  if (!first) return { ui: { ...IDLE, shake: pick.from }, move: null };
  if (first.pile === 'slot' || dests.length === 1) {
    return { ui: IDLE, move: { type: 'move', from: pick.from, to: first, count: pick.count } };
  }
  return { ui: { selection: pick, highlights: dests, shake: null }, move: null };
}

export function handleTap(game: GameState, ui: UiState, tap: Tap): TapResult {
  if (tap.on === 'stock') {
    if (canMove(game, { type: 'draw' })) return { ui: IDLE, move: { type: 'draw' } };
    if (canMove(game, { type: 'recycle' })) return { ui: IDLE, move: { type: 'recycle' } };
    return { ui: IDLE, move: null };
  }

  const pile = tapPile(tap);
  const pick = pickFor(game, tap);

  if (ui.selection) {
    const sel = ui.selection;
    if (pile && ui.highlights.some((h) => samePile(h, pile))) {
      return { ui: IDLE, move: { type: 'move', from: sel.from, to: pile, count: sel.count } };
    }
    if (pick && !(samePile(pick.from, sel.from) && pick.count === sel.count)) {
      return freshTap(game, pick);
    }
    return { ui: IDLE, move: null };
  }

  if (!pick) return { ui: IDLE, move: null };
  return freshTap(game, pick);
}
