import type { CardId, GameState } from '../game';
import type { Tap } from '../ui/controller';
import { columnSteps } from '../ui/layout';
import { HIDDEN_LABEL, isWarping, warpText, type WarpMode } from '../ui/warp';
import { CardBack, CardView } from './CardView';
import { Icon } from './rogue/icons';

export interface PeekProps {
  mode: boolean;
  shown: CardId[];
  onPeek(id: CardId): void;
}

export interface ColumnViewProps {
  game: GameState;
  index: number;
  selectedFrom: number | null; // cardIndex of the selected run's base, or null
  shake: boolean;
  hintFrom?: number | null; // cardIndex of the hinted run's base
  hintTo?: boolean;
  grow?: number; // shared overlap stretch when the viewport is taller than needed
  availUnits: number; // tableau height in card heights; long columns compress to fit
  dragFrom: number | null; // cardIndex of the run being dragged, or null
  warp?: WarpMode;
  /** Completions still needed to open this column, or null when it is not locked. */
  lockNeeded?: number | null;
  peek?: PeekProps;
  onDown(index: number, cardIndex: number, e: PointerEvent): void;
  onTap(t: Tap): void;
}

export function ColumnView({
  game,
  index,
  selectedFrom,
  shake,
  hintFrom = null,
  hintTo = false,
  availUnits,
  grow = 1,
  dragFrom,
  warp,
  lockNeeded = null,
  peek,
  onDown,
  onTap,
}: ColumnViewProps) {
  const col = game.columns[index]!;
  const empty = col.down.length === 0 && col.up.length === 0;
  const { downStep, upStep, total } = columnSteps(col.down.length, col.up.length, availUnits, grow);
  const locked = lockNeeded !== null;
  const label = `column ${index + 1}` + (locked ? `, locked, ${lockNeeded} more ${lockNeeded === 1 ? 'category' : 'categories'} to open` : '');
  const warping = warp ? isWarping(warp) : false;
  return (
    <div
      data-pile={`column-${index}`}
      class={'column' + (hintTo ? ' hint-to' : '') + (locked ? ' locked' : '') + (locked && shake ? ' shake' : '')}
      style={{ '--col-h': `calc(var(--card-h) * ${total.toFixed(3)})` }}
      onClick={() => onTap({ on: 'column', index, cardIndex: null })}
    >
      {empty && (
        <button
          type="button"
          class={'placeholder' + (shake ? ' shake' : '')}
          aria-label={`Empty ${label}`}
        />
      )}
      {col.down.map((id, i) => (
        <CardBack
          key={id}
          style={{ top: `calc(var(--card-h) * ${(i * downStep).toFixed(3)})` }}
          peekable={peek?.mode && !locked}
          text={peek?.shown.includes(id) ? game.cards[id]?.text : undefined}
          onPeek={() => peek?.onPeek(id)}
        />
      ))}
      {col.up.map((id, i) => {
        const card = game.cards[id]!;
        const y = col.down.length * downStep + i * upStep;
        const sel = selectedFrom !== null && i >= selectedFrom;
        const hidden = warping && warp !== undefined && i < col.up.length - 1;
        return (
          <CardView
            key={id}
            game={game}
            card={card}
            label={
              hidden
                ? HIDDEN_LABEL
                : card.kind === 'category'
                  ? `${card.text}, category, ${label}`
                  : `${card.text}, ${label}`
            }
            text={hidden && warp ? warpText(card.text, warp) : undefined}
            selected={sel}
            hint={hintFrom !== null && i >= hintFrom}
            dragging={dragFrom !== null && i >= dragFrom}
            shake={shake && !locked && i === col.up.length - 1}
            style={{ top: `calc(var(--card-h) * ${y.toFixed(3)})` }}
            onPointerDown={(e) => onDown(index, i, e)}
            onClick={(e) => {
              e.stopPropagation();
              onTap({ on: 'column', index, cardIndex: i });
            }}
          />
        );
      })}
      {locked && (
        <div class="chains" aria-hidden="true">
          <span class="lock-badge">
            <Icon name="lock" size={16} />
            <b>{lockNeeded}</b>
          </span>
        </div>
      )}
    </div>
  );
}
