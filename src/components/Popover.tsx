import type { GameState } from '../game';

export interface PopoverInfo {
  categoryId: string;
  rect: { left: number; top: number; bottom: number; width: number };
}

/** Shows how far a category has got. Never lists the words still to place. */
export function Popover({ game, info }: { game: GameState; info: PopoverInfo }) {
  const cat = game.categories[info.categoryId];
  if (!cat) return null;
  const slot = game.slots.find((s) => s.categoryId === info.categoryId);
  const done = game.completed.includes(info.categoryId);
  const words = slot ? slot.words.map((id) => game.cards[id]?.text ?? '') : [];
  const placed = done ? cat.wordCount : words.length;
  const left = Math.max(8, Math.min(info.rect.left, window.innerWidth - 188));
  const below = info.rect.bottom + 8;
  const top = below + 120 > window.innerHeight ? Math.max(8, info.rect.top - 128) : below;
  return (
    <div class="popover" role="status" style={{ left: `${left}px`, top: `${top}px` }}>
      <strong>{cat.name}</strong>
      {words.length > 0 && <span class="popover-words">{words.join(', ')}</span>}
      <span class="popover-count">
        {placed} of {cat.wordCount} placed
      </span>
    </div>
  );
}
