import { applyMove, listLegalMoves, type GameState } from '../game';

export const STUCK_TOAST = 'No moves left from the stock. Try Undo or Hint.';

const isStockMove = (m: { type: string }) => m.type === 'draw' || m.type === 'recycle';

/**
 * True when no move other than draw/recycle exists now, and none appears while turning the
 * whole stock over once. Drawing never changes the columns or slots, so only the waste card on
 * top can open a new move.
 */
export function isStockStuck(state: GameState): boolean {
  let s = state;
  const turns = Math.ceil((s.stock.length + s.waste.length) / s.config.drawCount) + 1;
  for (let i = 0; i <= turns; i++) {
    const moves = listLegalMoves(s);
    if (moves.some((m) => !isStockMove(m))) return false;
    const next = moves.find((m) => m.type === 'draw') ?? moves.find((m) => m.type === 'recycle');
    if (!next) return true;
    s = applyMove(s, next);
  }
  return true;
}
