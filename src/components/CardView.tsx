import type { Card, GameState } from '../game';
import { textEm } from '../ui/layout';
import { Icon } from './rogue/icons';

export interface CardViewProps {
  game: GameState;
  card: Card;
  label: string;
  /** Text to draw instead of the card's own (curses and traits). */
  text?: string;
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

export function CardView({ game, card, label, text, selected, shake, hint, dragging, floating, decorative, style, onClick, onPointerDown }: CardViewProps) {
  const total = game.categories[card.categoryId]?.wordCount ?? 0;
  const shown = text ?? card.text;
  const warped = text !== undefined && text !== card.text;
  const cls =
    `card ${card.kind}` + (selected ? ' selected' : '') + (shake ? ' shake' : '') + (hint ? ' hint' : '') +
    (dragging ? ' dragging' : '') + (floating ? ' floating' : '') + (warped ? ' warped' : '');
  return (
    <button
      type="button"
      class={cls}
      aria-label={label}
      data-card={floating || decorative ? undefined : card.id}
      aria-hidden={floating || decorative ? true : undefined}
      tabIndex={floating || decorative ? -1 : undefined}
      style={{ '--em': textEm(shown).toFixed(2), ...style }}
      onClick={onClick}
      onPointerDown={onPointerDown}
    >
      {card.kind === 'category' ? (
        <>
          <span class="crown" aria-hidden="true">
            <Icon name="crown" size="100%" />
          </span>
          <span class="cat-name">{shown}</span>
          {!warped && <span class="cat-count">{total} words</span>}
        </>
      ) : (
        <span class="word-text">{shown}</span>
      )}
    </button>
  );
}

export interface CardBackProps {
  style?: Record<string, string | number>;
  /** Tap target while peeking. */
  peekable?: boolean;
  /** Text to show for a moment (peek or Third Eye). */
  text?: string;
  onPeek?: () => void;
}

export function CardBack({ style, peekable, text, onPeek }: CardBackProps) {
  if (text !== undefined) {
    return (
      <div class="card back revealed" style={{ '--em': textEm(text).toFixed(2), ...style }} role="img" aria-label={text}>
        <span class="word-text">{text}</span>
      </div>
    );
  }
  if (peekable) {
    return (
      <button type="button" class="card back peekable" style={style} aria-label="Face-down card, tap to peek" onClick={(e) => {
        e.stopPropagation();
        onPeek?.();
      }} />
    );
  }
  return <div class="card back" style={style} aria-hidden="true" />;
}
