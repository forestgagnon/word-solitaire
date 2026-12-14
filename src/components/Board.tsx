import { useRef, useState } from 'preact/hooks';
import type { CardId, CategoryId, GameState, PileRef } from '../game';
import { useDrag } from '../app/useDrag';
import { useFlip } from '../app/useFlip';
import { useBoardLayout } from '../app/useLayout';
import type { Tap, UiState } from '../ui/controller';
import { samePile, type Pick } from '../ui/destinations';
import type { Point } from '../ui/drag';
import { CARD_RATIO, columnSpan, growFor } from '../ui/layout';
import { CardView } from './CardView';
import { ColumnView } from './ColumnView';
import { Popover, type PopoverInfo } from './Popover';
import { SlotView } from './SlotView';
import { StockWaste } from './StockWaste';

export interface BoardProps {
  game: GameState;
  ui: UiState;
  dealing?: boolean;
  celebrate?: boolean;
  onTap(t: Tap): void;
  onDrop(from: PileRef, count: number, to: PileRef): boolean;
}

export function Board({ game, ui, dealing, celebrate, onTap, onDrop }: BoardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const cols = Math.max(game.columns.length, game.slots.length + 2);
  const layout = useBoardLayout(ref, game.columns.length, game.slots.length);
  const flip = useFlip(ref, game.seed);
  const [popover, setPopover] = useState<PopoverInfo | null>(null);

  const { drag, press } = useDrag({
    game,
    onDrop: (from, count, to, at: Map<CardId, Point>) => {
      for (const [id, p] of at) flip.override(id, p);
      return onDrop(from, count, to);
    },
    onLongPress: (categoryId: CategoryId, rect) => setPopover({ categoryId, rect }),
    onPressEnd: () => setPopover(null),
  });

  const hl = (pile: { pile: 'column' | 'slot'; index: number }) =>
    ui.highlights.some((h) => samePile(h, pile)) || (drag?.highlights.some((h) => samePile(h, pile)) ?? false);
  const sel = ui.selection;
  const hint = ui.hint;
  const hintTo = (pile: { pile: 'column' | 'slot'; index: number }) =>
    hint?.to != null && samePile(hint.to, pile);
  const shaking = (pile: { pile: 'column' | 'slot' | 'waste'; index?: number }) =>
    ui.shake !== null && samePile(ui.shake, pile as never);
  const dragFrom = drag?.pick.from;

  const columnPick = (index: number, cardIndex: number): Pick => ({
    from: { pile: 'column', index },
    count: game.columns[index]!.up.length - cardIndex,
  });

  const style: Record<string, string | number> = { '--cols': cols };
  if (layout) {
    style['--card-w'] = `${layout.cardW}px`;
    style['--card-h'] = `${layout.cardH}px`;
    style['--avail-h'] = `${layout.tableauH}px`;
  }
  const availUnits = layout ? layout.tableauH / layout.cardH : 99;
  const maxSpan = game.columns.reduce((m, c) => Math.max(m, columnSpan(c.down.length, c.up.length)), 0);
  const grow = layout ? growFor(maxSpan, availUnits) : 1;

  return (
    <div
      ref={ref}
      class={'board' + (layout?.landscape ? ' landscape' : '') + (celebrate ? ' celebrate' : '')}
      style={style}
    >
      <div class="top-row">
        <div class="slots">
          {game.slots.map((slot, i) => (
            <SlotView
              key={i}
              game={game}
              index={i}
              highlight={hl({ pile: 'slot', index: i })}
              hintTo={hintTo({ pile: 'slot', index: i })}
              onDown={press({ pick: null, category: slot.categoryId })}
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
          dragging={dragFrom?.pile === 'waste'}
          onDown={(e) => {
            const id = game.waste[game.waste.length - 1];
            if (!id) return;
            press({
              pick: { from: { pile: 'waste' }, count: 1 },
              category: game.cards[id]?.kind === 'category' ? game.cards[id]!.categoryId : null,
            })(e);
          }}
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
          const dragCol = dragFrom?.pile === 'column' && dragFrom.index === i && drag ? col.up.length - drag.pick.count : null;
          return (
            <ColumnView
              key={i}
              game={game}
              index={i}
              selectedFrom={selectedFrom}
              dragFrom={dragCol}
              availUnits={availUnits}
              grow={grow}
              highlight={hl({ pile: 'column', index: i })}
              shake={shaking({ pile: 'column', index: i })}
              hintFrom={hintFrom}
              hintTo={hintTo({ pile: 'column', index: i })}
              onDown={(index, cardIndex, e) => {
                const card = game.cards[game.columns[index]!.up[cardIndex]!];
                press({
                  pick: columnPick(index, cardIndex),
                  category: card?.kind === 'category' ? card.categoryId : null,
                })(e);
              }}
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
      {drag && (
        <div class="drag-layer" aria-hidden="true">
          {drag.cards.map((c) => {
            const card = game.cards[c.id]!;
            return (
              <CardView
                key={c.id}
                game={game}
                card={card}
                label={card.text}
                floating
                style={{
                  position: 'fixed',
                  left: `${drag.x + c.dx}px`,
                  top: `${drag.y + c.dy}px`,
                  width: `${drag.w}px`,
                  height: `${drag.w * (layout ? layout.cardH / layout.cardW : CARD_RATIO)}px`,
                  transition: drag.returning ? 'left 150ms ease-out, top 150ms ease-out' : 'none',
                  pointerEvents: 'none',
                }}
              />
            );
          })}
        </div>
      )}
      {popover && <Popover game={game} info={popover} />}
    </div>
  );
}

