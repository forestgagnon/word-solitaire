import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameState } from '../game';
import { prefersReducedMotion } from '../ui/flip';

export const GATHER_MS = 300;
export const CHECK_MS = 600;

export interface SlotViewProps {
  game: GameState;
  index: number;
  highlight: boolean;
  hintTo?: boolean;
  onDown(e: PointerEvent): void;
  onTap(): void;
}

interface Finished {
  name: string;
  ci: number;
  count: number;
}

export function SlotView({ game, index, highlight, hintTo, onDown, onTap }: SlotViewProps) {
  const slot = game.slots[index]!;
  const prev = useRef(slot.categoryId);
  const [phase, setPhase] = useState<'gather' | 'check' | null>(null);
  const [done, setDone] = useState<Finished | null>(null);

  useEffect(() => {
    const was = prev.current;
    prev.current = slot.categoryId;
    if (was === null || slot.categoryId !== null || !game.completed.includes(was)) return;
    if (prefersReducedMotion()) return;
    const cat = game.categories[was]!;
    setDone({ name: cat.name, ci: Math.max(0, game.categoryOrder.indexOf(was)) % 8, count: cat.wordCount });
    setPhase('gather');
    const t1 = setTimeout(() => setPhase('check'), GATHER_MS);
    const t2 = setTimeout(() => setPhase(null), GATHER_MS + CHECK_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [slot.categoryId, game.completed]);

  const cls = 'slot' + (highlight ? ' hl' : '') + (hintTo ? ' hint-to' : '');
  const pile = `slot-${index}`;
  if (slot.categoryId === null) {
    if (phase && done) {
      return (
        <button
          type="button"
          class={`${cls} open finishing ${phase}`}
          data-pile={pile}
          style={{ '--cat': `var(--cat-${done.ci})` }}
          aria-label={`Slot ${index + 1}, ${done.name} complete`}
          onClick={onTap}
        >
          <span class="cat-name">{done.name}</span>
          <span class="slot-check" aria-hidden="true">{phase === 'check' ? '✓' : ''}</span>
          <span class="slot-progress">
            {done.count}/{done.count}
          </span>
        </button>
      );
    }
    return (
      <button
        type="button"
        class={cls + ' empty'}
        data-pile={pile}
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
      data-pile={pile}
      style={{ '--cat': `var(--cat-${ci})` }}
      aria-label={`Slot ${index + 1}, ${cat.name}, ${slot.words.length} of ${cat.wordCount}`}
      onPointerDown={onDown}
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
