import type { Card, GameState } from '../game';
import { textEm } from '../ui/layout';

export interface CardViewProps {
  game: GameState;
  card: Card;
  label: string;
  selected?: boolean;
  shake?: boolean;
  hint?: boolean;
  dragging?: boolean; // original of a card being dragged: dimmed
  floating?: boolean; // clone shown in the drag layer
  decorative?: boolean; // picture only: hidden from assistive tech and not focusable
  style?: Record<string, string | number>;
  onClick?: (e: MouseEvent) => void;
  onPointerDown?: (e: PointerEvent) => void;
}

export function CardView({ game, card, label, selected, shake, hint, dragging, floating, decorative, style, onClick, onPointerDown }: CardViewProps) {
  const total = game.categories[card.categoryId]?.wordCount ?? 0;
  const cls =
    `card ${card.kind}` + (selected ? ' selected' : '') + (shake ? ' shake' : '') + (hint ? ' hint' : '') +
    (dragging ? ' dragging' : '') + (floating ? ' floating' : '');
  return (
    <button
      type="button"
      class={cls}
      aria-label={label}
      data-card={floating || decorative ? undefined : card.id}
      aria-hidden={floating || decorative ? true : undefined}
      tabIndex={floating || decorative ? -1 : undefined}
      style={{ '--em': textEm(card.text).toFixed(2), ...style }}
      onClick={onClick}
      onPointerDown={onPointerDown}
    >
      {card.kind === 'category' ? (
        <>
          <span class="cat-name">{card.text}</span>
          <span class="cat-count">{total} words</span>
        </>
      ) : (
        <span class="word-text">{card.text}</span>
      )}
    </button>
  );
}

export function CardBack({ style }: { style?: Record<string, string | number> }) {
  return <div class="card back" style={style} aria-hidden="true" />;
}
