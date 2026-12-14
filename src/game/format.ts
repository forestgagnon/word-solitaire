import type { CardId, GameState } from './types';

export function formatState(state: GameState): string {
  const label = (id: CardId): string => {
    const c = state.cards[id]!;
    const cat = state.categories[c.categoryId]!.name;
    return c.kind === 'category' ? `[${cat}]` : `${c.text}(${cat})`;
  };
  const lines: string[] = [];
  lines.push(`seed: ${state.seed}   moves: ${state.moves}`);
  const top = state.waste[state.waste.length - 1];
  lines.push(`stock: ${state.stock.length}   waste: [${top === undefined ? '' : state.cards[top]!.text}]`);
  const slots = state.slots.map((s) =>
    s.categoryId === null
      ? '[—]'
      : `[${state.categories[s.categoryId]!.name} ${s.words.length}/${state.categories[s.categoryId]!.wordCount}]`,
  );
  lines.push(`slots: ${slots.join(' ')}`);
  lines.push(`done:  ${state.completed.map((id) => state.categories[id]!.name).join(' ')}`);
  state.columns.forEach((col, i) => {
    const parts = [...col.down.map(() => '##'), ...col.up.map(label)];
    lines.push(`col ${i + 1}: ${parts.join(' ')}`);
  });
  return lines.join('\n');
}
