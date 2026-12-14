export interface Pt {
  x: number;
  y: number;
}

/** Offset to invert from the new position back to the old one, or null when the move is too small to animate. */
export function flipDelta(prev: Pt, next: Pt, min = 5): Pt | null {
  const dx = prev.x - next.x;
  const dy = prev.y - next.y;
  return Math.hypot(dx, dy) < min ? null : { x: dx, y: dy };
}

let motionOverride: boolean | null = null;

/** The in-app setting wins over the system one. null follows the system. */
export function setMotionOverride(reduced: boolean | null): void {
  motionOverride = reduced;
}

export function prefersReducedMotion(): boolean {
  if (motionOverride !== null) return motionOverride;
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}
