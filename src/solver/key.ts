import { activeLocks, type GameState } from '../game';

/**
 * Canonical key for a state, ignoring the move counter. States with the same
 * key play the same: column order and the order of words inside a slot do not
 * matter, while stock and waste order does.
 */
export function stateKey(state: GameState): string {
  const until = new Map(activeLocks(state).map((l) => [l.column, l.until]));
  const columns = state.columns
    .map((c, i) => `${until.has(i) ? `!${until.get(i)}:` : ''}${c.down.join(',')}|${c.up.join(',')}`)
    .sort();
  const slots = state.slots
    .map((s) => (s.categoryId === null ? '-' : `${s.categoryId}:${s.words.length}`))
    .sort();
  const completed = state.completed.slice().sort();
  const pockets = state.pockets.map((p) => p.join('+')).sort();
  return [
    state.stock.join(','),
    state.waste.join(','),
    columns.join(';'),
    slots.join(';'),
    completed.join(','),
    String(state.pit.length),
    state.maxRecycles === null ? '' : String(state.recycles),
    pockets.join(','),
  ].join('#');
}
