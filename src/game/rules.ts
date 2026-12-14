import type { Card, CardId, GameState, Move, PileRef, Slot } from './types';

function card(state: GameState, id: CardId): Card {
  const c = state.cards[id];
  if (!c) throw new Error(`Unknown card ${id}`);
  return c;
}

/** Locks that still hold: fewer than `until` categories are completed. */
export function activeLocks(state: GameState): { column: number; until: number }[] {
  return state.locks.filter((l) => state.completed.length < l.until);
}

export function isColumnLocked(state: GameState, index: number): boolean {
  return state.locks.some((l) => l.column === index && state.completed.length < l.until);
}

/** All cards share one category; a category card may appear only at index 0. */
export function isValidRun(state: GameState, run: readonly CardId[]): boolean {
  if (run.length === 0) return false;
  const first = card(state, run[0] as CardId);
  for (let i = 0; i < run.length; i++) {
    const c = card(state, run[i] as CardId);
    if (c.categoryId !== first.categoryId) return false;
    if (i > 0 && c.kind === 'category') return false;
  }
  return true;
}

/** Cards a move would pick up, or null if the source is not legal. */
function sourceRun(state: GameState, from: PileRef, count: number): CardId[] | null {
  if (!Number.isInteger(count) || count < 1) return null;
  if (from.pile === 'waste') {
    if (count !== 1 || state.waste.length === 0) return null;
    return [state.waste[state.waste.length - 1] as CardId];
  }
  if (from.pile === 'column') {
    const col = state.columns[from.index];
    if (!col || count > col.up.length || isColumnLocked(state, from.index)) return null;
    const run = col.up.slice(col.up.length - count);
    return isValidRun(state, run) ? run : null;
  }
  if (from.pile === 'pocket') {
    const cell = state.pockets[from.index];
    if (!cell || count > cell.length) return null;
    const run = cell.slice(cell.length - count);
    return isValidRun(state, run) ? run : null;
  }
  return null; // slots are never a source
}

function slotAccepts(state: GameState, slot: Slot, run: readonly CardId[]): boolean {
  const base = card(state, run[0] as CardId);
  if (slot.categoryId === null) {
    if (base.kind !== 'category') return false;
    if (state.completed.includes(base.categoryId)) return false;
    if (state.slots.some((s) => s.categoryId === base.categoryId)) return false;
    return run.every((id, i) => (i === 0 ? true : card(state, id).kind === 'word'));
  }
  return run.every((id) => {
    const c = card(state, id);
    return c.kind === 'word' && c.categoryId === slot.categoryId;
  });
}

export function canMove(state: GameState, move: Move): boolean {
  if (move.type === 'draw') return state.stock.length > 0;
  if (move.type === 'recycle') {
    if (state.maxRecycles !== null && state.recycles >= state.maxRecycles) return false;
    return state.stock.length === 0 && state.waste.length > 0;
  }

  const run = sourceRun(state, move.from, move.count);
  if (!run) return false;
  const base = card(state, run[0] as CardId);

  if (move.to.pile === 'column') {
    if (move.from.pile === 'column' && move.from.index === move.to.index) return false;
    const dest = state.columns[move.to.index];
    if (!dest || isColumnLocked(state, move.to.index)) return false;
    if (dest.down.length === 0 && dest.up.length === 0) return true;
    if (dest.up.length === 0) return false;
    const top = card(state, dest.up[dest.up.length - 1] as CardId);
    return base.kind === 'word' && top.categoryId === base.categoryId;
  }
  if (move.to.pile === 'slot') {
    const slot = state.slots[move.to.index];
    return slot !== undefined && slotAccepts(state, slot, run);
  }
  if (move.to.pile === 'pocket') {
    if (move.from.pile === 'pocket' && move.from.index === move.to.index) return false;
    const cell = state.pockets[move.to.index];
    return cell !== undefined && cell.length === 0 && run.length <= state.pocketRun;
  }
  if (move.to.pile === 'pit') return run.length === 1 && base.kind === 'decoy';
  return false; // the waste is never a destination
}

export function applyMove(state: GameState, move: Move): GameState {
  if (!canMove(state, move)) throw new Error(`Illegal move: ${JSON.stringify(move)}`);

  if (move.type === 'draw') {
    const n = Math.min(state.config.drawCount, state.stock.length);
    const stock = state.stock.slice(0, state.stock.length - n);
    const drawn = state.stock.slice(state.stock.length - n).reverse();
    return { ...state, stock, waste: [...state.waste, ...drawn], moves: state.moves + 1 };
  }
  if (move.type === 'recycle') {
    return {
      ...state,
      stock: state.waste.slice().reverse(),
      waste: [],
      moves: state.moves + 1,
      recycles: state.recycles + 1,
    };
  }

  const run = sourceRun(state, move.from, move.count) as CardId[];
  let waste = state.waste;
  let columns = state.columns;
  let slots = state.slots;
  let completed = state.completed;
  let pit = state.pit;
  let pockets = state.pockets;

  // Remove from source.
  if (move.from.pile === 'waste') {
    waste = waste.slice(0, -1);
  } else if (move.from.pile === 'column') {
    const idx = move.from.index;
    const col = columns[idx]!;
    let up = col.up.slice(0, col.up.length - move.count);
    let down = col.down;
    if (up.length === 0 && down.length > 0) {
      up = [down[down.length - 1] as CardId];
      down = down.slice(0, -1);
    }
    columns = columns.map((c, i) => (i === idx ? { down, up } : c));
  } else if (move.from.pile === 'pocket') {
    const idx = move.from.index;
    pockets = pockets.map((p, i) => (i === idx ? p.slice(0, p.length - move.count) : p));
  }

  // Add to destination.
  if (move.to.pile === 'column') {
    const idx = move.to.index;
    columns = columns.map((c, i) => (i === idx ? { down: c.down, up: [...c.up, ...run] } : c));
  } else if (move.to.pile === 'pit') {
    pit = [...pit, ...run];
  } else if (move.to.pile === 'pocket') {
    const idx = move.to.index;
    pockets = pockets.map((p, i) => (i === idx ? run.slice() : p));
  } else if (move.to.pile === 'slot') {
    const idx = move.to.index;
    const target = slots[idx]!;
    const base = card(state, run[0] as CardId);
    let next: Slot;
    if (target.categoryId === null) {
      next = { categoryId: base.categoryId, words: run.slice(1) };
    } else {
      next = { categoryId: target.categoryId, words: [...target.words, ...run] };
    }
    const need = state.categories[next.categoryId as string]!.wordCount;
    if (next.words.length === need) {
      completed = [...completed, next.categoryId as string];
      next = { categoryId: null, words: [] };
    }
    slots = slots.map((s, i) => (i === idx ? next : s));
  }

  return { ...state, waste, columns, slots, completed, pit, pockets, moves: state.moves + 1 };
}

export function isWon(state: GameState): boolean {
  return state.completed.length === state.categoryOrder.length;
}

/** Length of the longest valid run at the top of a column's face-up cards. */
function maxRunLength(state: GameState, index: number): number {
  const col = state.columns[index];
  if (!col || col.up.length === 0) return 0;
  const top = card(state, col.up[col.up.length - 1] as CardId);
  let n = 0;
  for (let i = col.up.length - 1; i >= 0; i--) {
    const c = card(state, col.up[i] as CardId);
    if (c.categoryId !== top.categoryId) break;
    n++;
    if (c.kind === 'category') break; // a category card can only be the base
  }
  return n;
}

export function listLegalMoves(state: GameState): Move[] {
  const moves: Move[] = [];
  const add = (m: Move) => {
    if (canMove(state, m)) moves.push(m);
  };

  type Source = { from: PileRef; counts: number[] };
  const sources: Source[] = [];
  if (state.waste.length > 0) sources.push({ from: { pile: 'waste' }, counts: [1] });
  state.columns.forEach((_, index) => {
    const max = maxRunLength(state, index);
    if (max > 0) {
      sources.push({
        from: { pile: 'column', index },
        counts: Array.from({ length: max }, (_, k) => k + 1),
      });
    }
  });

  state.pockets.forEach((cell, index) => {
    if (cell.length > 0) {
      sources.push({
        from: { pile: 'pocket', index },
        counts: Array.from({ length: cell.length }, (_, k) => k + 1),
      });
    }
  });

  // 1. To slots.
  for (const { from, counts } of sources) {
    for (const count of counts) {
      state.slots.forEach((_, index) => add({ type: 'move', from, to: { pile: 'slot', index }, count }));
    }
  }
  // 2. To non-empty columns.
  const isEmpty = (i: number) => {
    const c = state.columns[i]!;
    return c.down.length === 0 && c.up.length === 0;
  };
  for (const { from, counts } of sources) {
    for (const count of counts) {
      state.columns.forEach((_, index) => {
        if (!isEmpty(index)) add({ type: 'move', from, to: { pile: 'column', index }, count });
      });
    }
  }
  // 2b. To the pit (decoys only; canMove filters the rest).
  for (const { from } of sources) add({ type: 'move', from, to: { pile: 'pit' }, count: 1 });
  // 3. To empty columns: largest valid run only, skipping pointless whole-column moves.
  for (const { from, counts } of sources) {
    const count = counts[counts.length - 1] as number;
    if (from.pile === 'column') {
      const col = state.columns[from.index]!;
      if (col.down.length === 0 && count === col.up.length) continue;
    }
    state.columns.forEach((_, index) => {
      if (isEmpty(index)) add({ type: 'move', from, to: { pile: 'column', index }, count });
    });
  }
  // 4. Into the first empty pocket (pockets are interchangeable); never pocket to pocket.
  const emptyPocket = state.pockets.findIndex((p) => p.length === 0);
  if (emptyPocket >= 0) {
    for (const { from, counts } of sources) {
      if (from.pile === 'pocket') continue;
      for (const count of counts) {
        if (count <= state.pocketRun) add({ type: 'move', from, to: { pile: 'pocket', index: emptyPocket }, count });
      }
    }
  }
  add({ type: 'draw' });
  add({ type: 'recycle' });
  return moves;
}

/**
 * Bury (power move): the top card of the waste or of an unlocked column goes to the
 * bottom of the stock. Costs no move. Returns null when impossible.
 */
export function applyBury(state: GameState, from: PileRef): GameState | null {
  if (from.pile === 'waste') {
    if (state.waste.length === 0) return null;
    const id = state.waste[state.waste.length - 1] as CardId;
    return { ...state, waste: state.waste.slice(0, -1), stock: [id, ...state.stock] };
  }
  if (from.pile === 'column') {
    const col = state.columns[from.index];
    if (!col || col.up.length === 0 || isColumnLocked(state, from.index)) return null;
    const id = col.up[col.up.length - 1] as CardId;
    let up = col.up.slice(0, -1);
    let down = col.down;
    if (up.length === 0 && down.length > 0) {
      up = [down[down.length - 1] as CardId];
      down = down.slice(0, -1);
    }
    const columns = state.columns.map((c, i) => (i === from.index ? { down, up } : c));
    return { ...state, columns, stock: [id, ...state.stock] };
  }
  return null;
}

/**
 * Dig (power move): the top face-down card of an unlocked column is lifted face up
 * onto the waste. The column's face-up cards stay. Costs no move.
 */
export function applyDig(state: GameState, column: number): GameState | null {
  const col = state.columns[column];
  if (!col || col.down.length === 0 || isColumnLocked(state, column)) return null;
  const id = col.down[col.down.length - 1] as CardId;
  const columns = state.columns.map((c, i) => (i === column ? { down: c.down.slice(0, -1), up: c.up } : c));
  return { ...state, columns, waste: [...state.waste, id] };
}

/** Transform: one more empty slot. */
export function addSlot(state: GameState): GameState {
  return {
    ...state,
    slots: [...state.slots, { categoryId: null, words: [] }],
    config: { ...state.config, slots: state.config.slots + 1 },
  };
}

/** Transform: one more empty column (appended, so lock indices stay valid). */
export function addEmptyColumn(state: GameState): GameState {
  return {
    ...state,
    columns: [...state.columns, { down: [], up: [] }],
    config: { ...state.config, columns: state.config.columns + 1, faceDown: [...state.config.faceDown, 0] },
  };
}

/** Transform: n more empty pockets. */
export function addPockets(state: GameState, n: number): GameState {
  const extra = Array.from({ length: Math.max(0, Math.floor(n)) }, () => [] as CardId[]);
  return { ...state, pockets: [...state.pockets, ...extra] };
}

/** Transform: set how many cards the stock turns (clamped to 1..3). */
export function setDrawCount(state: GameState, n: number): GameState {
  const drawCount = Math.min(3, Math.max(1, Math.round(n))) as 1 | 2 | 3;
  return { ...state, config: { ...state.config, drawCount } };
}

/** Transform: longest run an empty pocket accepts (Deep Pockets sets 3). */
export function setPocketRun(state: GameState, n: number): GameState {
  return { ...state, pocketRun: Math.max(1, Math.floor(n)) };
}
