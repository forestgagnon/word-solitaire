import type { GameState } from '../game';

/**
 * Canonical key for a state, ignoring the move counter. States with the same
 * key play the same: column order and the order of words inside a slot do not
 * matter, while stock and waste order does.
 */
export function stateKey(state: GameState): string {
  const columns = state.columns.map((c) => `${c.down.join(',')}|${c.up.join(',')}`).sort();
  const slots = state.slots
    .map((s) => (s.categoryId === null ? '-' : `${s.categoryId}:${s.words.length}`))
    .sort();
  const completed = state.completed.slice().sort();
  return [
    state.stock.join(','),
    state.waste.join(','),
    columns.join(';'),
    slots.join(';'),
    completed.join(','),
    state.config.maxRecycles === undefined ? '' : String(state.recycles ?? 0),
  ].join('#');
}
