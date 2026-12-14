import { isWon, listLegalMoves, type GameState, type Move } from '../game';
import { solve } from './solver';

export type HintResult =
  | { kind: 'move'; move: Move; sure: boolean }
  | { kind: 'stuck' }
  | { kind: 'none' };

export interface HintOptions {
  maxNodes?: number;
}

export function hint(state: GameState, opts: HintOptions = {}): HintResult {
  if (isWon(state)) return { kind: 'none' };
  const result = solve(state, { maxNodes: opts.maxNodes ?? 50_000 });
  if (result.status === 'solved') {
    const first = result.moves[0];
    return first ? { kind: 'move', move: first, sure: true } : { kind: 'none' };
  }
  if (result.status === 'unsolvable') return { kind: 'stuck' };

  const legal = listLegalMoves(state);
  const play = legal.find((m) => m.type === 'move');
  if (play) return { kind: 'move', move: play, sure: false };
  const stock = legal.find((m) => m.type === 'draw') ?? legal.find((m) => m.type === 'recycle');
  return stock ? { kind: 'move', move: stock, sure: false } : { kind: 'none' };
}
