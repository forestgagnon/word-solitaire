import { applyMove, isWon, listLegalMoves, type GameState, type Move } from '../game';
import { stateKey } from './key';

export interface SolveOptions {
  maxNodes?: number;
}

export type SolveResult =
  | { status: 'solved'; moves: Move[]; nodes: number }
  | { status: 'unsolvable'; nodes: number }
  | { status: 'unknown'; nodes: number };

export const DEFAULT_MAX_NODES = 200_000;

function isEmptyColumn(state: GameState, index: number): boolean {
  const c = state.columns[index]!;
  return c.down.length === 0 && c.up.length === 0;
}

/**
 * A word that can go onto an already open slot is always safe to send home:
 * the slot only ever collects that one category. Returns the longest such move.
 */
function safeMove(state: GameState, legal: Move[]): Move | null {
  let best: Move | null = null;
  for (const m of legal) {
    if (m.type !== 'move' || m.to.pile !== 'slot') continue;
    if (state.slots[m.to.index]!.categoryId === null) continue;
    if (best === null || (best.type === 'move' && m.count > best.count)) best = m;
  }
  if (best) return best;
  // A decoy in the pit never matters again, so sending one there is always safe.
  return legal.find((m) => m.type === 'move' && m.to.pile === 'pit') ?? null;
}

/** Legal moves in the order the search tries them, with equivalent moves collapsed. */
export function orderedMoves(state: GameState, legal: Move[]): Move[] {
  const toPit: Move[] = [];
  const toSlot: Move[] = [];
  const flipping: Move[] = [];
  const other: Move[] = [];
  const toEmpty: Move[] = [];
  const toPocket: Move[] = [];
  const stockMoves: Move[] = [];
  // Empty slots (and empty columns) are interchangeable: one destination per source run.
  const seenEmptySlot = new Set<string>();
  const seenEmptyColumn = new Set<string>();

  for (const m of legal) {
    if (m.type !== 'move') {
      stockMoves.push(m);
      continue;
    }
    const sourceKey = JSON.stringify([m.from, m.count]);
    if (m.to.pile === 'pit') {
      toPit.push(m);
    } else if (m.to.pile === 'pocket') {
      toPocket.push(m);
    } else if (m.to.pile === 'slot') {
      if (state.slots[m.to.index]!.categoryId === null) {
        if (seenEmptySlot.has(sourceKey)) continue;
        seenEmptySlot.add(sourceKey);
      }
      toSlot.push(m);
    } else if (m.to.pile === 'column') {
      if (isEmptyColumn(state, m.to.index)) {
        if (seenEmptyColumn.has(sourceKey)) continue;
        seenEmptyColumn.add(sourceKey);
        toEmpty.push(m);
      } else if (
        m.from.pile === 'column' &&
        m.count === state.columns[m.from.index]!.up.length &&
        state.columns[m.from.index]!.down.length > 0
      ) {
        flipping.push(m);
      } else {
        other.push(m);
      }
    }
  }
  return [...toPit, ...toSlot, ...flipping, ...other, ...toEmpty, ...toPocket, ...stockMoves];
}

interface Frame {
  state: GameState;
  moves: Move[];
  next: number;
  pathLen: number; // path length when this frame's children are entered
}

export function solve(initial: GameState, opts: SolveOptions = {}): SolveResult {
  const maxNodes = opts.maxNodes ?? DEFAULT_MAX_NODES;
  const visited = new Set<string>();
  const path: Move[] = [];
  const stack: Frame[] = [];
  let nodes = 0;
  let budgetHit = false;

  /** Enters a state: applies safe moves, returns the state reached, or null if seen. */
  const enter = (start: GameState): GameState | null => {
    let state = start;
    for (;;) {
      if (isWon(state)) return state;
      const legal = listLegalMoves(state);
      const safe = safeMove(state, legal);
      if (!safe) {
        const key = stateKey(state);
        if (visited.has(key)) return null;
        visited.add(key);
        nodes++;
        stack.push({ state, moves: orderedMoves(state, legal), next: 0, pathLen: path.length });
        return state;
      }
      path.push(safe);
      state = applyMove(state, safe);
    }
  };

  const root = enter(initial);
  if (root && isWon(root)) return { status: 'solved', moves: path.slice(), nodes };

  while (stack.length > 0) {
    const frame = stack[stack.length - 1]!;
    if (frame.next >= frame.moves.length) {
      stack.pop();
      path.length = frame.pathLen;
      continue;
    }
    if (nodes >= maxNodes) {
      budgetHit = true;
      break;
    }
    const move = frame.moves[frame.next++]!;
    path.length = frame.pathLen;
    path.push(move);
    const child = applyMove(frame.state, move);
    const entered = enter(child);
    if (entered && isWon(entered)) return { status: 'solved', moves: path.slice(), nodes };
    if (entered === null) path.length = frame.pathLen;
  }

  return budgetHit ? { status: 'unknown', nodes } : { status: 'unsolvable', nodes };
}
