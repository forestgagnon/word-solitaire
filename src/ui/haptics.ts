export type HapticKind = 'move' | 'complete' | 'invalid';

export const PATTERNS: Record<HapticKind, number | number[]> = {
  move: 10,
  complete: 30,
  invalid: [15, 40, 15],
};

export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/** Vibrates for the given event. No-op when disabled or unsupported. Returns true if it fired. */
export function haptic(kind: HapticKind, enabled: boolean): boolean {
  if (!enabled || !canVibrate()) return false;
  try {
    navigator.vibrate(PATTERNS[kind]);
    return true;
  } catch {
    return false;
  }
}
