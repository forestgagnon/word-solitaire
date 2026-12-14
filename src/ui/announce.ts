import type { GameState } from '../game';

/** Screen-reader text for what the last move did to the slots, or null when it did nothing there. */
export function announceMove(prev: GameState, next: GameState): string | null {
  if (prev.seed !== next.seed || next.moves <= prev.moves) return null;
  const parts: string[] = [];
  next.slots.forEach((slot, i) => {
    const before = prev.slots[i];
    if (!before) return;
    if (slot.categoryId !== null && slot.categoryId !== before.categoryId) {
      const name = next.categories[slot.categoryId]?.name ?? '';
      parts.push(`${name} opened in slot ${i + 1}`);
    } else if (slot.categoryId !== null && slot.words.length > before.words.length) {
      const word = next.cards[slot.words[slot.words.length - 1]!]?.text ?? '';
      const cat = next.categories[slot.categoryId];
      parts.push(`${word} to ${cat?.name ?? ''}, ${slot.words.length} of ${cat?.wordCount ?? 0}`);
    }
  });
  for (const id of next.completed) {
    if (!prev.completed.includes(id)) parts.push(`${next.categories[id]?.name ?? ''} complete`);
  }
  return parts.length > 0 ? parts.join('. ') : null;
}
