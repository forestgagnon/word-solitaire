import { useRef, useState } from 'preact/hooks';
import { isColumnLocked, type CardId, type CategoryId, type GameState, type PileRef } from '../game';
import { useDrag } from '../app/useDrag';
import { useFlip } from '../app/useFlip';
import { useBoardLayout } from '../app/useLayout';
import type { Tap, UiState } from '../ui/controller';
import { samePile, type Pick } from '../ui/destinations';
import type { Point } from '../ui/drag';
import { CARD_RATIO, columnSpan, growFor } from '../ui/layout';
import { HIDDEN_LABEL, isCardWarped, NO_WARP, warpText, type WarpMode } from '../ui/warp';
import { CardView } from './CardView';
import { ColumnView, type PeekProps } from './ColumnView';
import { PitView } from './PitView';
import { PocketRow } from './PocketRow';
import { Popover, type PopoverInfo } from './Popover';
import { SlotView } from './SlotView';
import { StockWaste } from './StockWaste';

export interface BoardProps {
  game: GameState;
  ui: UiState;
  dealing?: boolean;
  warp?: WarpMode;
  peek?: PeekProps;
  onTap(t: Tap): void;
  onDrop(from: PileRef, count: number, to: PileRef): boolean;
}

export function Board({ game, ui, dealing, warp = NO_WARP, peek, onTap, onDrop }: BoardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const hasPit = game.pit.length > 0 || Object.values(game.cards).some((c) => c.kind === 'decoy');
  const pockets = game.pockets.length;
  const cols = Math.max(game.columns.length, game.slots.length + 2 + (hasPit ? 1 : 0), pockets);
  const layout = useBoardLayout(ref, game.columns.length, game.slots.length, hasPit, pockets);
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

  const sel = ui.selection;
  const hint = ui.hint;
  const hintTo = (pile: PileRef) => hint?.to != null && samePile(hint.to, pile);
  const shaking = (pile: { pile: 'column' | 'slot' | 'waste' | 'pit'; index?: number }) =>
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
      class={'board' + (layout?.landscape ? ' landscape' : '')}
      style={style}
    >
      <div class="top-row">
        <div class="slots">
          {game.slots.map((slot, i) => (
            <SlotView
              key={i}
              game={game}
              index={i}
              shake={shaking({ pile: 'slot', index: i })}
              hintTo={hintTo({ pile: 'slot', index: i })}
              onDown={press({ pick: null, category: slot.categoryId })}
              onTap={() => onTap({ on: 'slot', index: i })}
            />
          ))}
        </div>
        <div class="stock-group">
        {hasPit && (
          <PitView
            game={game}
            shake={shaking({ pile: 'pit' })}
            hintTo={hintTo({ pile: 'pit' })}
            onTap={() => onTap({ on: 'pit' })}
          />
        )}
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
      </div>
      {pockets > 0 && (
        <PocketRow
          game={game}
          selected={sel?.from.pile === 'pocket' ? { index: sel.from.index, count: sel.count } : null}
          dragging={dragFrom?.pile === 'pocket' && drag ? { index: dragFrom.index, count: drag.pick.count } : null}
          hintFrom={hint && hint.from !== 'stock' && hint.from.pile === 'pocket' ? { index: hint.from.index, count: hint.count } : null}
          hintTo={hint?.to?.pile === 'pocket' ? hint.to.index : null}
          shake={ui.shake?.pile === 'pocket' ? ui.shake.index : null}
          onDown={(index, cardIndex, e) => {
            const id = game.pockets[index]?.[cardIndex];
            const card = id ? game.cards[id] : undefined;
            press({
              pick: { from: { pile: 'pocket', index }, count: game.pockets[index]!.length - cardIndex },
              category: card?.kind === 'category' ? card.categoryId : null,
            })(e);
          }}
          onTap={onTap}
        />
      )}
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
              shake={shaking({ pile: 'column', index: i })}
              warp={warp}
              peek={peek}
              lockNeeded={isColumnLocked(game, i) ? (game.locks.find((l) => l.column === i)?.until ?? 0) - game.completed.length : null}
              hintFrom={hintFrom}
              hintTo={hintTo({ pile: 'column', index: i })}
              onDown={(index, cardIndex, e) => {
                if (isColumnLocked(game, index)) return;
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
            const warped = isCardWarped(game, c.id, warp);
            return (
              <CardView
                key={c.id}
                game={game}
                card={card}
                label={warped ? HIDDEN_LABEL : card.text}
                text={warped ? warpText(card.text, warp) : undefined}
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

