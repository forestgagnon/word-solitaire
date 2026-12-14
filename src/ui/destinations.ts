import { canMove, type GameState, type PileRef } from '../game';

export interface Pick {
  from: PileRef;
  count: number;
}

/**
 * Legal destinations for a picked-up run. Equivalent empty targets are collapsed:
 * only the first empty slot and the first empty column are kept.
 * Order: slots, non-empty columns (left to right), then the empty column.
 */
export function destinationsFor(state: GameState, pick: Pick): PileRef[] {
  const ok = (to: PileRef) => canMove(state, { type: 'move', from: pick.from, to, count: pick.count });
  const slots: PileRef[] = [];
  let sawEmptySlot = false;
  state.slots.forEach((slot, index) => {
    const to: PileRef = { pile: 'slot', index };
    if (!ok(to)) return;
    if (slot.categoryId === null) {
      if (sawEmptySlot) return;
      sawEmptySlot = true;
    }
    slots.push(to);
  });
  const columns: PileRef[] = [];
  let emptyColumn: PileRef | null = null;
  state.columns.forEach((col, index) => {
    const to: PileRef = { pile: 'column', index };
    if (!ok(to)) return;
    if (col.down.length === 0 && col.up.length === 0) {
      emptyColumn ??= to;
    } else {
      columns.push(to);
    }
  });
  return emptyColumn ? [...slots, ...columns, emptyColumn] : [...slots, ...columns];
}

export function bestDestination(state: GameState, pick: Pick): PileRef | null {
  return destinationsFor(state, pick)[0] ?? null;
}

export function samePile(a: PileRef, b: PileRef): boolean {
  if (a.pile !== b.pile) return false;
  return a.pile === 'waste' || (a as { index: number }).index === (b as { index: number }).index;
}
