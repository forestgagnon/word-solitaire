import { canMove, type GameState, type PileRef } from '../game';
import { samePile, type Pick } from './destinations';

export const DRAG_THRESHOLD = 8; // px of pointer travel before a press becomes a drag
export const LIFT = 12; // px the dragged run floats above the finger
export const LONG_PRESS_MS = 450;
export const MIN_OVERLAP = 0.3;

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PileBox {
  pile: PileRef;
  rect: Box;
}

export function movedPastThreshold(from: Point, to: Point, threshold = DRAG_THRESHOLD): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) >= threshold;
}

export function pointInBox(p: Point, b: Box): boolean {
  return p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom;
}

/** Share of box `a` that is covered by box `b` (0 to 1). */
export function overlapFraction(a: Box, b: Box): number {
  const area = (a.right - a.left) * (a.bottom - a.top);
  if (area <= 0) return 0;
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? (w * h) / area : 0;
}

/** Every column and slot that accepts the picked run (no collapsing of equivalent empties). */
export function legalPiles(game: GameState, pick: Pick): PileRef[] {
  const out: PileRef[] = [];
  const consider = (to: PileRef) => {
    if (canMove(game, { type: 'move', from: pick.from, to, count: pick.count })) out.push(to);
  };
  game.slots.forEach((_, index) => consider({ pile: 'slot', index }));
  game.columns.forEach((_, index) => consider({ pile: 'column', index }));
  return out;
}

/**
 * Picks the drop target: the legal pile whose box holds the pointer, otherwise the legal pile
 * covered most by the dragged box (more than MIN_OVERLAP of it). Null when nothing qualifies.
 */
export function chooseDropTarget(
  pointer: Point,
  dragged: Box,
  boxes: PileBox[],
  legal: PileRef[],
): PileRef | null {
  const ok = boxes.filter((b) => legal.some((l) => samePile(l, b.pile)));
  const under = ok.find((b) => pointInBox(pointer, b.rect));
  if (under) return under.pile;
  let best: PileRef | null = null;
  let bestFrac = MIN_OVERLAP;
  for (const b of ok) {
    const f = overlapFraction(dragged, b.rect);
    if (f > bestFrac) {
      best = b.pile;
      bestFrac = f;
    }
  }
  return best;
}

export function parsePileAttr(v: string | null | undefined): PileRef | null {
  const m = /^(column|slot)-(\d+)$/.exec(v ?? '');
  return m ? { pile: m[1] as 'column' | 'slot', index: Number(m[2]) } : null;
}
