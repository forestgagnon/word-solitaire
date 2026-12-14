import type { GameState } from '../game';
import type { Tap, UiState } from '../ui/controller';
import { samePile } from '../ui/destinations';
import { ColumnView } from './ColumnView';
import { SlotView } from './SlotView';
import { StockWaste } from './StockWaste';

export interface BoardProps {
  game: GameState;
  ui: UiState;
  dealing?: boolean;
  onTap(t: Tap): void;
}

export function Board({ game, ui, dealing, onTap }: BoardProps) {
  const cols = Math.max(game.columns.length, game.slots.length + 2);
  const hl = (pile: { pile: 'column' | 'slot'; index: number }) =>
    ui.highlights.some((h) => samePile(h, pile));
  const sel = ui.selection;
  const hint = ui.hint;
  const hintTo = (pile: { pile: 'column' | 'slot'; index: number }) =>
    hint?.to != null && samePile(hint.to, pile);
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
              hintTo={hintTo({ pile: 'slot', index: i })}
              onTap={() => onTap({ on: 'slot', index: i })}
            />
          ))}
        </div>
        <StockWaste
          game={game}
          selected={sel?.from.pile === 'waste'}
          shake={shaking({ pile: 'waste' })}
          hintStock={hint?.from === 'stock'}
          hintWaste={hint != null && hint.from !== 'stock' && hint.from.pile === 'waste'}
          onTap={onTap}
        />
      </div>
      <div class="tableau">
        {game.columns.map((col, i) => {
          const from = sel?.from;
          const selectedFrom =
            from && from.pile === 'column' && from.index === i && sel ? col.up.length - sel.count : null;
          const hf = hint?.from;
          const hintFrom =
            hint && hf && hf !== 'stock' && hf.pile === 'column' && hf.index === i
              ? col.up.length - hint.count
              : null;
          return (
            <ColumnView
              key={i}
              game={game}
              index={i}
              selectedFrom={selectedFrom}
              highlight={hl({ pile: 'column', index: i })}
              shake={shaking({ pile: 'column', index: i })}
              hintFrom={hintFrom}
              hintTo={hintTo({ pile: 'column', index: i })}
              onTap={onTap}
            />
          );
        })}
      </div>
      {dealing && (
        <div class="dealing" role="status">
          Dealing…
        </div>
      )}
    </div>
  );
}
