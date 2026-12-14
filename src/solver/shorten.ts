import { applyMove, isWon, listLegalMoves, type GameState, type Move } from '../game';
import { stateKey } from './key';
import { orderedMoves } from './solver';

export interface ShortenOptions {
  /** Cost of a draw or recycle; card moves cost 1. Default 1 (every move counts). */
  stockCost?: number;
  /** Node expansions allowed. The primary limit: results do not depend on device speed. */
  maxNodes?: number;
  /** Wall-clock safety cap in ms. Only reached on very slow devices; the node budget normally ends the search first. */
  timeBudgetMs?: number;
  /** Heuristic weight, above 1 trades optimality for speed. */
  weight?: number;
}

export const DEFAULT_SHORTEN_NODES = 2_000;
export const DEFAULT_SHORTEN_TIME_MS = 1_000;
export const DEFAULT_SHORTEN_WEIGHT = 6;

function replay(state: GameState, moves: readonly Move[]): GameState | null {
  let s = state;
  try {
    for (const m of moves) s = applyMove(s, m);
  } catch {
    return null;
  }
  return s;
}

/**
 * Cuts stretches of a line that return to a state already seen (for example a
 * full pass through the stock and a recycle with nothing played in between).
 * The result is checked by replaying it; if a cut would break the line it is skipped.
 */
export function removeLoops(state: GameState, moves: readonly Move[]): Move[] {
  let line = moves.slice();
  for (;;) {
    const seen = new Map<string, number>();
    let s = state;
    seen.set(stateKey(s), 0);
    let cut: [number, number] | null = null;
    for (let i = 0; i < line.length; i++) {
      s = applyMove(s, line[i]!);
      const key = stateKey(s);
      const at = seen.get(key);
      if (at !== undefined) {
        const candidate = [...line.slice(0, at), ...line.slice(i + 1)];
        const end = replay(state, candidate);
        if (end && isWon(end)) {
          cut = [at, i + 1];
          line = candidate;
          break;
        }
      } else {
        seen.set(key, i + 1);
      }
    }
    if (!cut) return line;
  }
}

/** Cards still to be sent to a slot: each needs at least one more move (runs make this approximate). */
function remaining(state: GameState): number {
  let n = 0;
  for (const id of state.categoryOrder) {
    if (state.completed.includes(id)) continue;
    const need = state.categories[id]!.wordCount;
    const slot = state.slots.find((s) => s.categoryId === id);
    n += slot ? need - slot.words.length : need + 1;
  }
  return n;
}

interface Node {
  state: GameState;
  parent: Node | null;
  move: Move | null;
  g: number;
}

class Heap {
  private items: { f: number; seq: number; node: Node }[] = [];
  get size(): number {
    return this.items.length;
  }
  private less(a: number, b: number): boolean {
    const x = this.items[a]!;
    const y = this.items[b]!;
    return x.f < y.f || (x.f === y.f && x.seq < y.seq);
  }
  push(f: number, seq: number, node: Node): void {
    const it = this.items;
    it.push({ f, seq, node });
    let i = it.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(i, p)) break;
      [it[i], it[p]] = [it[p]!, it[i]!];
      i = p;
    }
  }
  pop(): Node {
    const it = this.items;
    const top = it[0]!;
    const last = it.pop()!;
    if (it.length > 0) {
      it[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < it.length && this.less(l, m)) m = l;
        if (r < it.length && this.less(r, m)) m = r;
        if (m === i) break;
        [it[i], it[m]] = [it[m]!, it[i]!];
        i = m;
      }
    }
    return top.node;
  }
}

/**
 * Looks for a shorter winning line than `known` with weighted A*. Returns the
 * best line found (never longer than `known`, after loop removal).
 */
export function shortestLine(
  state: GameState,
  known: readonly Move[],
  opts: ShortenOptions = {},
): Move[] {
  const maxNodes = opts.maxNodes ?? DEFAULT_SHORTEN_NODES;
  const deadline = performance.now() + (opts.timeBudgetMs ?? DEFAULT_SHORTEN_TIME_MS);
  const weight = opts.weight ?? DEFAULT_SHORTEN_WEIGHT;

  const stockCost = opts.stockCost ?? 1;
  const cost = (m: Move) => (m.type === 'move' ? 1 : stockCost);
  const lineCost = (line: readonly Move[]) => line.reduce((sum, m) => sum + cost(m), 0);
  let best = removeLoops(state, known);
  let bestCost = lineCost(best);
  const bestG = new Map<string, number>();
  const open = new Heap();
  let seq = 0;
  open.push(weight * remaining(state), seq++, { state, parent: null, move: null, g: 0 });
  bestG.set(stateKey(state), 0);

  let expanded = 0;
  while (open.size > 0 && expanded < maxNodes) {
    if ((expanded & 63) === 0 && performance.now() > deadline) break;
    const node = open.pop();
    if (node.g + Math.min(1, stockCost) >= bestCost) continue;
    if (bestG.get(stateKey(node.state))! < node.g) continue;
    expanded++;
    for (const move of orderedMoves(node.state, listLegalMoves(node.state))) {
      const g = node.g + cost(move);
      if (g >= bestCost) continue;
      const next = applyMove(node.state, move);
      const child: Node = { state: next, parent: node, move, g };
      if (isWon(next)) {
        const line: Move[] = [];
        for (let n: Node | null = child; n && n.move; n = n.parent) line.push(n.move);
        best = line.reverse();
        bestCost = g;
        continue;
      }
      const key = stateKey(next);
      const prev = bestG.get(key);
      if (prev !== undefined && prev <= g) continue;
      bestG.set(key, g);
      open.push(g + weight * remaining(next), seq++, child);
    }
  }
  return best;
}
