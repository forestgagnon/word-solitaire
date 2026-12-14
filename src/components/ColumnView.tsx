import type { GameState } from '../game';
import type { Tap } from '../ui/controller';
import { CardBack, CardView } from './CardView';

const DOWN_STEP = 0.18;
const UP_STEP = 0.28;

export interface ColumnViewProps {
  game: GameState;
  index: number;
  selectedFrom: number | null; // cardIndex of the selected run's base, or null
  highlight: boolean;
  shake: boolean;
  hintFrom?: number | null; // cardIndex of the hinted run's base
  hintTo?: boolean;
  onTap(t: Tap): void;
}

export function ColumnView({ game, index, selectedFrom, highlight, shake, hintFrom = null, hintTo = false, onTap }: ColumnViewProps) {
  const col = game.columns[index]!;
  const empty = col.down.length === 0 && col.up.length === 0;
  const topY = col.down.length * DOWN_STEP + Math.max(0, col.up.length - 1) * UP_STEP;
  const label = `column ${index + 1}`;
  return (
    <div
      class={'column' + (highlight ? ' hl' : '') + (hintTo ? ' hint-to' : '')}
      style={{ '--col-h': `calc(var(--card-h) * ${(topY + 1).toFixed(2)})` }}
      onClick={() => onTap({ on: 'column', index, cardIndex: null })}
    >
      {empty && (
        <button
          type="button"
          class={'placeholder' + (highlight ? ' hl' : '')}
          aria-label={`Empty ${label}`}
        />
      )}
      {col.down.map((id, i) => (
        <CardBack key={id} style={{ top: `calc(var(--card-h) * ${(i * DOWN_STEP).toFixed(2)})` }} />
      ))}
      {col.up.map((id, i) => {
        const card = game.cards[id]!;
        const y = col.down.length * DOWN_STEP + i * UP_STEP;
        const sel = selectedFrom !== null && i >= selectedFrom;
        return (
          <CardView
            key={id}
            game={game}
            card={card}
            label={`${card.text}, ${game.categories[card.categoryId]?.name ?? ''}, ${label}`}
            selected={sel}
            hint={hintFrom !== null && i >= hintFrom}
            shake={shake && i === col.up.length - 1}
            style={{ top: `calc(var(--card-h) * ${y.toFixed(2)})` }}
            onClick={(e) => {
              e.stopPropagation();
              onTap({ on: 'column', index, cardIndex: i });
            }}
          />
        );
      })}
    </div>
  );
}
