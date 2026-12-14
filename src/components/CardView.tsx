import type { Card, GameState } from '../game';

export function catIndex(game: GameState, card: Card): number {
  return Math.max(0, game.categoryOrder.indexOf(card.categoryId));
}

export interface CardViewProps {
  game: GameState;
  card: Card;
  label: string;
  selected?: boolean;
  shake?: boolean;
  hint?: boolean;
  style?: Record<string, string | number>;
  onClick?: (e: MouseEvent) => void;
}

export function CardView({ game, card, label, selected, shake, hint, style, onClick }: CardViewProps) {
  const total = game.categories[card.categoryId]?.wordCount ?? 0;
  const cls =
    `card ${card.kind}` + (selected ? ' selected' : '') + (shake ? ' shake' : '') + (hint ? ' hint' : '');
  return (
    <button
      type="button"
      class={cls}
      aria-label={label}
      style={{ '--cat': `var(--cat-${catIndex(game, card) % 8})`, '--len': Math.max(4, card.text.length), ...style }}
      onClick={onClick}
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
