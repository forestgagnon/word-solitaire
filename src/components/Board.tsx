import type { GameState } from '../game';
import type { Tap, UiState } from '../ui/controller';
import { samePile } from '../ui/destinations';
import { ColumnView } from './ColumnView';
import { SlotView } from './SlotView';
import { StockWaste } from './StockWaste';

export interface BoardProps {
  game: GameState;
  ui: UiState;
  onTap(t: Tap): void;
}

export function Board({ game, ui, onTap }: BoardProps) {
  const cols = Math.max(game.columns.length, game.slots.length + 2);
  const hl = (pile: { pile: 'column' | 'slot'; index: number }) =>
    ui.highlights.some((h) => samePile(h, pile));
  const sel = ui.selection;
  const shaking = (pile: { pile: 'column' | 'slot' | 'waste'; index?: number }) =>
    ui.shake !== null && samePile(ui.shake, pile as never);
  return (
    <div class="board" style={{ '--cols': cols }}>
      <div class="top-row">
        <div class="slots">
          {game.slots.map((_, i) => (
            <SlotView
              key={i}
              game={game}
              index={i}
              highlight={hl({ pile: 'slot', index: i })}
              onTap={() => onTap({ on: 'slot', index: i })}
            />
          ))}
        </div>
        <StockWaste
          game={game}
          selected={sel?.from.pile === 'waste'}
          shake={shaking({ pile: 'waste' })}
          onTap={onTap}
        />
      </div>
      <div class="tableau">
        {game.columns.map((col, i) => {
          const from = sel?.from;
          const selectedFrom =
            from && from.pile === 'column' && from.index === i && sel ? col.up.length - sel.count : null;
          return (
            <ColumnView
              key={i}
              game={game}
              index={i}
              selectedFrom={selectedFrom}
              highlight={hl({ pile: 'column', index: i })}
              shake={shaking({ pile: 'column', index: i })}
              onTap={onTap}
            />
          );
        })}
      </div>
    </div>
  );
}
