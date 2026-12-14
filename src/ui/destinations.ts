import type { PileRef } from '../game';

export interface Pick {
  from: PileRef;
  count: number;
}

export function samePile(a: PileRef, b: PileRef): boolean {
  if (a.pile !== b.pile) return false;
  return a.pile === 'waste' || a.pile === 'pit' || (a as { index: number }).index === (b as { index: number }).index;
}
