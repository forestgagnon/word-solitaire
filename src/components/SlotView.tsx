import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameState } from '../game';
import { prefersReducedMotion } from '../ui/flip';
import { textEm } from '../ui/layout';
import { Icon } from './rogue/icons';

export const GATHER_MS = 300;
export const CHECK_MS = 600;

export interface SlotViewProps {
  game: GameState;
  index: number;
  shake?: boolean;
  hintTo?: boolean;
  onDown(e: PointerEvent): void;
  onTap(): void;
}

interface Finished {
  name: string;
  count: number;
}

export function SlotView({ game, index, shake = false, hintTo, onDown, onTap }: SlotViewProps) {
  const slot = game.slots[index]!;
  const prev = useRef(slot.categoryId);
  const [phase, setPhase] = useState<'gather' | 'check' | null>(null);
  const [done, setDone] = useState<Finished | null>(null);
  const [landed, setLanded] = useState(0);
  const count = slot.words.length;
  const prevCount = useRef(count);
  useEffect(() => {
    const was = prevCount.current;
    prevCount.current = count;
    if (count <= was || was === 0 && slot.categoryId === null) return;
    setLanded((n) => n + 1);
    const t = setTimeout(() => setLanded(0), 420);
    return () => clearTimeout(t);
  }, [count]);

  useEffect(() => {
    const was = prev.current;
    prev.current = slot.categoryId;
    if (was === null || slot.categoryId !== null || !game.completed.includes(was)) return;
    if (prefersReducedMotion()) return;
    const cat = game.categories[was]!;
    setDone({ name: cat.name, count: cat.wordCount });
    setPhase('gather');
    const t1 = setTimeout(() => setPhase('check'), GATHER_MS);
    const t2 = setTimeout(() => setPhase(null), GATHER_MS + CHECK_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [slot.categoryId, game.completed]);

  const cls = 'slot' + (shake ? ' shake' : '') + (hintTo ? ' hint-to' : '') + (landed > 0 ? (landed % 2 ? ' landed' : ' landed alt') : '');
  const pile = `slot-${index}`;
  if (slot.categoryId === null) {
    if (phase && done) {
      return (
        <button
          type="button"
          class={`${cls} open finishing ${phase}`}
          data-pile={pile}
          style={{ '--em': textEm(done.name).toFixed(2) }}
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
  return (
    <button
      type="button"
      class={cls + ' open'}
      data-pile={pile}
      data-last={slot.words.length > 0 ? slot.words[slot.words.length - 1] : undefined}
      style={{ '--em': textEm(cat.name).toFixed(2), '--p': (slot.words.length / Math.max(1, cat.wordCount)).toFixed(3) }}
      aria-label={`Slot ${index + 1}, ${cat.name}, ${slot.words.length} of ${cat.wordCount}`}
      onPointerDown={onDown}
      onClick={onTap}
    >
      <span class="crown" aria-hidden="true">
        <Icon name="crown" size="100%" />
      </span>
      <span class="cat-name">{cat.name}</span>
      <span class="slot-last">{last}</span>
      <span class="slot-progress">
        {slot.words.length}/{cat.wordCount}
      </span>
    </button>
  );
}
