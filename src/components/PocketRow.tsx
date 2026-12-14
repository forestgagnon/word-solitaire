import type { GameState } from '../game';
import type { Tap } from '../ui/controller';
import { POCKET_LABEL } from '../ui/layout';
import { CardView } from './CardView';

export interface PocketRowProps {
  game: GameState;
  /** Selected run: the pocket and how many cards (from the top). */
  selected: { index: number; count: number } | null;
  dragging: { index: number; count: number } | null;
  hintFrom: { index: number; count: number } | null;
  hintTo: number | null;
  shake: number | null;
  onDown(index: number, cardIndex: number, e: PointerEvent): void;
  onTap(t: Tap): void;
}

/** Cards of a stacked pocket overlap by this share of a card height (the cell is clipped). */
const STACK_STEP = 0.17;

/**
 * The pockets: cells that each hold one card, or a short run with Deep Pockets. Every cell is a
 * source and a destination like a column. The cell shows the top part of its cards, like a column.
 */
export function PocketRow({ game, selected, dragging, hintFrom, hintTo, shake, onDown, onTap }: PocketRowProps) {
  const n = game.pockets.length;
  return (
    <div class="pocket-row" role="group" aria-label={`Pockets, ${n}`}>
      {game.pockets.map((cell, i) => {
        const label = `pocket ${i + 1}`;
        const sel = selected?.index === i ? selected.count : 0;
        const drag = dragging?.index === i ? dragging.count : 0;
        const hf = hintFrom?.index === i ? hintFrom.count : 0;
        return (
          <div
            key={i}
            data-pile={`pocket-${i}`}
            class={'pocket' + (cell.length === 0 ? ' empty' : '') + (hintTo === i ? ' hint-to' : '') + (shake === i ? ' shake' : '')}
            onClick={() => onTap({ on: 'pocket', index: i, cardIndex: null })}
          >
            {cell.length === 0 && (
              <button type="button" class="pocket-empty" aria-label={`Empty ${label}`}>
                <span>{POCKET_LABEL}</span>
              </button>
            )}
            {cell.map((id, k) => {
              const card = game.cards[id]!;
              const fromTop = cell.length - 1 - k;
              return (
                <CardView
                  key={id}
                  game={game}
                  card={card}
                  label={`${card.text}, ${card.kind === 'category' ? 'category, ' : ''}${label}`}
                  selected={fromTop < sel}
                  hint={fromTop < hf}
                  dragging={fromTop < drag}
                  shake={shake === i && k === cell.length - 1}
                  style={{ top: `calc(var(--card-h) * ${(k * STACK_STEP).toFixed(3)})` }}
                  onPointerDown={(e) => onDown(i, k, e)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onTap({ on: 'pocket', index: i, cardIndex: k });
                  }}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
