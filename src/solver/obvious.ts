import { applyMove, isWon, listLegalMoves, type Card, type GameState, type Move } from '../game';

/**
 * Plays a deal with no lookahead, always taking the most obvious move: words home first, then
 * opening slots, then moves that turn a face-down card, then waste cards onto columns, then the
 * stock. A deal this wins is a deal that needs no planning.
 */
export function obviousPlayWins(start: GameState, maxSteps = 3000): boolean {
  let s = start;
  let idle = 0;
  for (let step = 0; step < maxSteps && !isWon(s); step++) {
    const legal = listLegalMoves(s);
    const state = s;
    const base = (m: Move): Card | null => {
      if (m.type !== 'move') return null;
      if (m.from.pile === 'waste') return state.cards[state.waste[state.waste.length - 1]!]!;
      const col = state.columns[m.from.index]!;
      return state.cards[col.up[col.up.length - m.count]!]!;
    };
    const toEmptyColumn = (m: Move) =>
      m.type === 'move' &&
      m.to.pile === 'column' &&
      state.columns[m.to.index]!.up.length === 0 &&
      state.columns[m.to.index]!.down.length === 0;
    const flips = (m: Move) =>
      m.type === 'move' &&
      m.from.pile === 'column' &&
      m.count === state.columns[m.from.index]!.up.length &&
      state.columns[m.from.index]!.down.length > 0;
    const pick =
      legal.find((m) => m.type === 'move' && m.to.pile === 'slot' && state.slots[m.to.index]!.categoryId !== null) ??
      legal.find((m) => m.type === 'move' && m.to.pile === 'slot') ??
      legal.find((m) => flips(m) && !(toEmptyColumn(m) && base(m)!.kind === 'word')) ??
      legal.find((m) => m.type === 'move' && m.from.pile === 'waste' && m.to.pile === 'column' && !toEmptyColumn(m)) ??
      legal.find((m) => m.type === 'move' && m.from.pile === 'waste' && toEmptyColumn(m) && base(m)!.kind === 'category') ??
      legal.find((m) => m.type === 'draw') ??
      legal.find((m) => m.type === 'recycle');
    if (!pick) return false;
    if (pick.type === 'move') idle = 0;
    else if (++idle > 60) return false;
    s = applyMove(s, pick);
  }
  return isWon(s);
}
