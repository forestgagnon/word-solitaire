import { describe, expect, it } from 'vitest';
import {
  PRESETS,
  applyMove,
  canMove,
  createRng,
  dealGame,
  isWon,
  listLegalMoves,
  type GameState,
} from '../../src/game';
import { countCards, loadCorePack, makeState } from './helpers';

const pack = loadCorePack();

describe('listLegalMoves', () => {
  it('only returns moves that pass canMove, without duplicates', () => {
    for (let i = 0; i < 20; i++) {
      const s = dealGame(pack, PRESETS.medium, `lm-${i}`);
      const moves = listLegalMoves(s);
      for (const m of moves) expect(canMove(s, m)).toBe(true);
      expect(new Set(moves.map((m) => JSON.stringify(m))).size).toBe(moves.length);
    }
  });

  it('orders slot moves, then column moves, then empty-column moves, then draw, then recycle', () => {
    const s = makeState({
      columns: [{ up: ['C:a'] }, { down: ['b:b2'], up: ['a:a1'] }, {}],
      stock: ['b:b1'],
    });
    const kinds = listLegalMoves(s).map((m) =>
      m.type !== 'move'
        ? m.type
        : m.to.pile === 'slot'
          ? 'slot'
          : m.to.pile === 'column' && s.columns[m.to.index]!.up.length
            ? 'col'
            : 'empty',
    );
    expect(kinds).toEqual(['slot', 'slot', 'col', 'empty', 'draw']);
  });

  it('offers only the largest run to an empty column and skips pointless whole-column moves', () => {
    const s = makeState({
      columns: [{ up: ['C:a', 'a:a1', 'a:a2'] }, { down: ['b:b1'], up: ['b:b2'] }, {}],
      slots: [{ categoryId: null }],
    });
    const toEmpty = listLegalMoves(s).filter((m) => m.type === 'move' && m.to.pile === 'column' && m.to.index === 2);
    // Column 0 is all up with nothing under it, so moving it is pointless; column 1 can move.
    expect(toEmpty).toEqual([{ type: 'move', from: { pile: 'column', index: 1 }, to: { pile: 'column', index: 2 }, count: 1 }]);
  });

  it('includes recycle when the stock is empty and waste is not', () => {
    const s = makeState({ waste: ['a:a1'] });
    expect(listLegalMoves(s).some((m) => m.type === 'recycle')).toBe(true);
  });

  it('random playouts never throw and conserve cards', () => {
    for (const [name, cfg] of Object.entries(PRESETS)) {
      for (let g = 0; g < 4; g++) {
        let s: GameState = dealGame(pack, cfg, `playout-${name}-${g}`);
        const total = countCards(s);
        const rng = createRng(`pick-${name}-${g}`);
        for (let step = 0; step < 300; step++) {
          const moves = listLegalMoves(s);
          if (moves.length === 0 || isWon(s)) break;
          s = applyMove(s, moves[Math.floor(rng() * moves.length)]!);
          expect(countCards(s)).toBe(total);
        }
      }
    }
  });
});
