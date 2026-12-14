import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { CardId, CategoryId, GameState, PileRef } from '../game';
import { destinationsFor, type Pick } from '../ui/destinations';
import {
  chooseDropTarget,
  DRAG_THRESHOLD,
  legalPiles,
  LIFT,
  LONG_PRESS_MS,
  movedPastThreshold,
  parsePileAttr,
  type PileBox,
  type Point,
} from '../ui/drag';
import { prefersReducedMotion } from '../ui/flip';

export const RETURN_MS = 150;

export interface DragView {
  pick: Pick;
  cards: { id: CardId; dx: number; dy: number }[]; // offsets inside the dragged run
  w: number;
  h: number;
  x: number; // top-left of the run, viewport px
  y: number;
  returning: boolean;
  highlights: PileRef[];
}

export interface PressInfo {
  pick: Pick | null; // what a drag would move (null: not draggable)
  category: CategoryId | null; // what a long press describes
}

export interface DragOptions {
  game: GameState;
  /** Called with the run's last-seen positions just before a successful drop is played. */
  onDrop(from: PileRef, count: number, to: PileRef, at: Map<CardId, Point>): boolean;
  onLongPress(category: CategoryId, rect: DOMRect): void;
  onPressEnd(): void;
}

export interface DragApi {
  drag: DragView | null;
  press(info: PressInfo): (e: PointerEvent) => void;
}

function runIds(game: GameState, pick: Pick): CardId[] {
  if (pick.from.pile === 'waste') return game.waste.slice(-1);
  if (pick.from.pile === 'column') return game.columns[pick.from.index]!.up.slice(-pick.count);
  return [];
}

/** After a drag or long press the browser still sends a click; swallow that one. */
function swallowNextClick() {
  const stop = (ev: Event) => {
    ev.stopPropagation();
    ev.preventDefault();
    cleanup();
  };
  const cleanup = () => {
    window.removeEventListener('click', stop, true);
    clearTimeout(timer);
  };
  const timer = setTimeout(cleanup, 120);
  window.addEventListener('click', stop, true);
}

export function useDrag(opts: DragOptions): DragApi {
  const [drag, setDrag] = useState<DragView | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const active = useRef(false);
  const returnTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(returnTimer.current), []);

  const press = useCallback(
    (info: PressInfo) => (e: PointerEvent) => {
      if (active.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const el = e.currentTarget as HTMLElement;
      const start: Point = { x: e.clientX, y: e.clientY };
      const pointerId = e.pointerId;
      active.current = true;
      try {
        el.setPointerCapture?.(pointerId);
      } catch {
        // capture can fail for synthetic events; listeners on the element still work
      }

      let dragging = false;
      let longPressed = false;
      let view: DragView | null = null;
      let boxes: PileBox[] = [];
      let legal: PileRef[] = [];
      let grab: Point = { x: 0, y: 0 };
      let home: Point = start;

      const timer = info.category
        ? setTimeout(() => {
            if (dragging) return;
            longPressed = true;
            optsRef.current.onLongPress(info.category!, el.getBoundingClientRect());
          }, LONG_PRESS_MS)
        : undefined;

      const beginDrag = () => {
        const { game } = optsRef.current;
        const pick = info.pick!;
        const ids = runIds(game, pick);
        const rects = new Map<string, DOMRect>();
        document.querySelectorAll<HTMLElement>('[data-card]').forEach((n) => {
          if (ids.includes(n.dataset.card!)) rects.set(n.dataset.card!, n.getBoundingClientRect());
        });
        const first = rects.get(ids[0]!);
        if (!first) return false;
        const last = rects.get(ids[ids.length - 1]!) ?? first;
        boxes = [];
        document.querySelectorAll<HTMLElement>('[data-pile]').forEach((n) => {
          const pile = parsePileAttr(n.dataset.pile);
          if (pile) boxes.push({ pile, rect: n.getBoundingClientRect() });
        });
        legal = legalPiles(game, pick);
        home = { x: first.left, y: first.top };
        grab = { x: start.x - first.left, y: start.y - first.top };
        view = {
          pick,
          cards: ids.map((id) => {
            const r = rects.get(id) ?? first;
            return { id, dx: r.left - first.left, dy: r.top - first.top };
          }),
          w: first.width,
          h: last.bottom - first.top,
          x: first.left,
          y: first.top,
          returning: false,
          highlights: destinationsFor(game, pick),
        };
        return true;
      };

      const finish = () => {
        clearTimeout(timer);
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', cancel);
        el.removeEventListener('lostpointercapture', cancel);
        try {
          el.releasePointerCapture?.(pointerId);
        } catch {
          // already released
        }
        active.current = false;
        if (longPressed) optsRef.current.onPressEnd();
        if (dragging || longPressed) swallowNextClick();
      };

      const place = (p: Point) => {
        if (view) {
          view = { ...view, x: p.x - grab.x, y: p.y - grab.y - LIFT };
          setDrag(view);
        }
      };

      function move(ev: PointerEvent) {
        if (ev.pointerId !== pointerId) return;
        const p = { x: ev.clientX, y: ev.clientY };
        if (!dragging) {
          if (!info.pick || !movedPastThreshold(start, p, DRAG_THRESHOLD) || longPressed) return;
          clearTimeout(timer);
          if (!beginDrag()) return;
          dragging = true;
        }
        place(p);
      }

      function up(ev: PointerEvent) {
        if (ev.pointerId !== pointerId) return;
        const v = view;
        const wasDragging = dragging;
        const p = { x: ev.clientX, y: ev.clientY };
        finish();
        if (!wasDragging || !v) return;
        const dragged = {
          left: p.x - grab.x,
          top: p.y - grab.y - LIFT,
          right: p.x - grab.x + v.w,
          bottom: p.y - grab.y - LIFT + v.h,
        };
        const target = chooseDropTarget(p, dragged, boxes, legal);
        if (target) {
          const rects = new Map<CardId, Point>();
          for (const c of v.cards) rects.set(c.id, { x: dragged.left + c.dx, y: dragged.top + c.dy });
          if (optsRef.current.onDrop(v.pick.from, v.pick.count, target, rects)) {
            setDrag(null);
            return;
          }
        }
        if (prefersReducedMotion()) {
          setDrag(null);
          return;
        }
        setDrag({ ...v, x: home.x, y: home.y, returning: true });
        returnTimer.current = setTimeout(() => setDrag(null), RETURN_MS);
      }

      function cancel() {
        const wasDragging = dragging;
        finish();
        if (wasDragging) setDrag(null);
      }

      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', cancel);
      el.addEventListener('lostpointercapture', cancel);
    },
    [],
  );

  return { drag, press };
}
