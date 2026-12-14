import type { PileRef } from '../game';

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

/**
 * Picks the drop target: the pile whose box holds the pointer, otherwise the pile covered most by
 * the dragged box (more than MIN_OVERLAP of it). Legality is not considered. Null when nothing qualifies.
 */
export function chooseDropTarget(pointer: Point, dragged: Box, boxes: PileBox[]): PileRef | null {
  const under = boxes.find((b) => pointInBox(pointer, b.rect));
  if (under) return under.pile;
  let best: PileRef | null = null;
  let bestFrac = MIN_OVERLAP;
  for (const b of boxes) {
    const f = overlapFraction(dragged, b.rect);
    if (f > bestFrac) {
      best = b.pile;
      bestFrac = f;
    }
  }
  return best;
}

export function parsePileAttr(v: string | null | undefined): PileRef | null {
  if (v === 'pit') return { pile: 'pit' };
  const m = /^(column|slot|pocket)-(\d+)$/.exec(v ?? '');
  return m ? { pile: m[1] as 'column' | 'slot' | 'pocket', index: Number(m[2]) } : null;
}
