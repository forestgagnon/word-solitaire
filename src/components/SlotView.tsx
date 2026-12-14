import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameState } from '../game';


export interface SlotViewProps {
  game: GameState;
  index: number;
  highlight: boolean;
  hintTo?: boolean;
  onTap(): void;
}

export function SlotView({ game, index, highlight, hintTo, onTap }: SlotViewProps) {
  const slot = game.slots[index]!;
  const prev = useRef(slot.categoryId);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (prev.current !== null && slot.categoryId === null && game.completed.includes(prev.current)) {
      setClearing(true);
      timer = setTimeout(() => setClearing(false), 300);
    }
    prev.current = slot.categoryId;
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [slot.categoryId, game.completed]);

  const cls = 'slot' + (highlight ? ' hl' : '') + (hintTo ? ' hint-to' : '') + (clearing ? ' clearing' : '');
  if (slot.categoryId === null) {
    return (
      <button
        type="button"
        class={cls + ' empty'}
        aria-label={`Slot ${index + 1}, empty`}
        onClick={onTap}
      >
        <span class="slot-hint">Category</span>
      </button>
    );
  }
  const cat = game.categories[slot.categoryId]!;
  const last = slot.words.length > 0 ? game.cards[slot.words[slot.words.length - 1]!]?.text : '';
  const ci = Math.max(0, game.categoryOrder.indexOf(cat.id)) % 8;
  return (
    <button
      type="button"
      class={cls + ' open'}
      style={{ '--cat': `var(--cat-${ci})` }}
      aria-label={`Slot ${index + 1}, ${cat.name}, ${slot.words.length} of ${cat.wordCount}`}
      onClick={onTap}
    >
      <span class="cat-name">{cat.name}</span>
      <span class="slot-last">{last}</span>
      <span class="slot-progress">
        {slot.words.length}/{cat.wordCount}
      </span>
    </button>
  );
}

