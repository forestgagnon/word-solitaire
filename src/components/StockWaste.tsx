import type { GameState } from '../game';
import type { Tap } from '../ui/controller';
import { CardView } from './CardView';

export interface StockWasteProps {
  game: GameState;
  selected: boolean;
  shake: boolean;
  hintStock?: boolean;
  hintWaste?: boolean;
  dragging: boolean;
  onDown(e: PointerEvent): void;
  onTap(t: Tap): void;
}

export function StockWaste({ game, selected, shake, hintStock, hintWaste, dragging, onDown, onTap }: StockWasteProps) {
  const n = game.stock.length;
  const fan = game.config.drawCount === 3 ? game.waste.slice(-3) : game.waste.slice(-1);
  return (
    <div class="stock-waste">
      <button
        type="button"
        class={'card stock' + (n === 0 ? ' empty' : ' back') + (hintStock ? ' hint' : '')}
        aria-label={n > 0 ? `Stock, ${n} cards` : game.waste.length > 0 ? 'Stock empty, tap to recycle waste' : 'Stock empty'}
        onClick={() => onTap({ on: 'stock' })}
      >
        {n > 0 ? <span class="stock-count">{n}</span> : game.waste.length > 0 ? <span class="recycle">↻</span> : null}
      </button>
      <div class="waste">
        {fan.map((id, i) => {
          const card = game.cards[id]!;
          const top = i === fan.length - 1;
          const offset = (fan.length - 1 - i) * 0.16;
          const style = { left: `calc(var(--card-w) * -${offset.toFixed(2)})` };
          return top ? (
            <CardView
              key={id}
              game={game}
              card={card}
              label={card.kind === 'category' ? `${card.text}, category, waste` : `${card.text}, waste`}
              selected={selected}
              shake={shake}
              hint={hintWaste}
              dragging={dragging}
              onPointerDown={onDown}
              style={style}
              onClick={() => onTap({ on: 'waste' })}
            />
          ) : (
            <div key={id} class="card fanned" style={style} aria-hidden="true" />
          );
        })}
        {fan.length === 0 && <div class="waste-empty" aria-hidden="true" />}
      </div>
    </div>
  );
}
