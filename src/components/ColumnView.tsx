import type { GameState } from '../game';
import type { Tap } from '../ui/controller';
import { columnSteps } from '../ui/layout';
import { CardBack, CardView } from './CardView';

export interface ColumnViewProps {
  game: GameState;
  index: number;
  selectedFrom: number | null; // cardIndex of the selected run's base, or null
  highlight: boolean;
  shake: boolean;
  hintFrom?: number | null; // cardIndex of the hinted run's base
  hintTo?: boolean;
  grow?: number; // shared overlap stretch when the viewport is taller than needed
  availUnits: number; // tableau height in card heights; long columns compress to fit
  dragFrom: number | null; // cardIndex of the run being dragged, or null
  onDown(index: number, cardIndex: number, e: PointerEvent): void;
  onTap(t: Tap): void;
}

export function ColumnView({ game, index, selectedFrom, highlight, shake, hintFrom = null, hintTo = false, availUnits, grow = 1, dragFrom, onDown, onTap }: ColumnViewProps) {
  const col = game.columns[index]!;
  const empty = col.down.length === 0 && col.up.length === 0;
  const { downStep, upStep, total } = columnSteps(col.down.length, col.up.length, availUnits, grow);
  const label = `column ${index + 1}`;
  return (
    <div
      data-pile={`column-${index}`}
      class={'column' + (highlight ? ' hl' : '') + (hintTo ? ' hint-to' : '')}
      style={{ '--col-h': `calc(var(--card-h) * ${total.toFixed(3)})` }}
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
        <CardBack key={id} style={{ top: `calc(var(--card-h) * ${(i * downStep).toFixed(3)})` }} />
      ))}
      {col.up.map((id, i) => {
        const card = game.cards[id]!;
        const y = col.down.length * downStep + i * upStep;
        const sel = selectedFrom !== null && i >= selectedFrom;
        return (
          <CardView
            key={id}
            game={game}
            card={card}
            label={card.kind === 'category' ? `${card.text}, category, ${label}` : `${card.text}, ${label}`}
            selected={sel}
            hint={hintFrom !== null && i >= hintFrom}
            dragging={dragFrom !== null && i >= dragFrom}
            shake={shake && i === col.up.length - 1}
            style={{ top: `calc(var(--card-h) * ${y.toFixed(3)})` }}
            onPointerDown={(e) => onDown(index, i, e)}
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
