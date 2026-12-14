// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/preact';
import { Board } from '../../src/components/Board';
import type { PileRef } from '../../src/game';
import { IDLE } from '../../src/ui/controller';
import { makeState } from '../game/helpers';

const rect = (left: number, top: number, w: number, h: number) =>
  ({ left, top, right: left + w, bottom: top + h, width: w, height: h, x: left, y: top, toJSON() {} }) as DOMRect;

// happy-dom has no layout: columns are 60px wide at x = 100 * index, cards sit at the top of their column.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const pile = this.dataset.pile;
    const col = /^column-(\d+)$/.exec(pile ?? '');
    if (col) return rect(Number(col[1]) * 100, 200, 60, 300);
    const slot = /^slot-(\d+)$/.exec(pile ?? '');
    if (slot) return rect(Number(slot[1]) * 100, 0, 60, 84);
    if (this.dataset.card) {
      const parent = this.closest('[data-pile]') as HTMLElement | null;
      const c = /^column-(\d+)$/.exec(parent?.dataset.pile ?? '');
      return rect(c ? Number(c[1]) * 100 : 0, 200, 60, 84);
    }
    return rect(0, 0, 0, 0);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function setup() {
  const game = makeState({
    columns: [{ up: ['a:a1'] }, { up: ['a:a2'] }, { up: ['b:b1'] }],
    slots: [{ categoryId: null }, { categoryId: null }],
  });
  const onDrop = vi.fn((_from: PileRef, _count: number, _to: PileRef) => true);
  const onTap = vi.fn();
  const view = render(<Board game={game} ui={IDLE} onTap={onTap} onDrop={onDrop} />);
  const card = (name: string) => view.container.querySelector(`[aria-label^="${name},"]`) as HTMLElement;
  return { ...view, onDrop, onTap, card };
}

const ptr = (x: number, y: number) => ({ clientX: x, clientY: y, pointerId: 1, button: 0, pointerType: 'touch' });

describe('drag and drop', () => {
  it('drops a card on a legal column and plays the move', () => {
    const { card, onDrop, onTap, container } = setup();
    const el = card('a1');
    fireEvent.pointerDown(el, ptr(30, 220));
    fireEvent.pointerMove(el, ptr(60, 230)); // past the 8px threshold: drag starts
    expect(container.querySelector('.drag-layer .card.floating')).toBeTruthy();
    expect(el.classList.contains('dragging')).toBe(true);
    expect(container.querySelector('.hl')).toBeNull(); // nothing lights up while dragging
    fireEvent.pointerMove(el, ptr(130, 230));
    fireEvent.pointerUp(el, ptr(130, 230));
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onDrop).toHaveBeenCalledWith({ pile: 'column', index: 0 }, 1, { pile: 'column', index: 1 });
    expect(container.querySelector('.drag-layer')).toBeNull();
    fireEvent.click(el); // the click after a drag is swallowed
    expect(onTap).not.toHaveBeenCalled();
  });

  it('a short movement stays a tap', () => {
    const { card, onDrop, onTap, container } = setup();
    const el = card('a1');
    fireEvent.pointerDown(el, ptr(30, 220));
    fireEvent.pointerMove(el, ptr(34, 223));
    fireEvent.pointerUp(el, ptr(34, 223));
    fireEvent.click(el);
    expect(container.querySelector('.drag-layer')).toBeNull();
    expect(onDrop).not.toHaveBeenCalled();
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('dropping on an illegal column offers that column, and the card returns when refused', () => {
    const { card, onDrop, container } = setup();
    onDrop.mockReturnValue(false);
    const el = card('a1');
    fireEvent.pointerDown(el, ptr(30, 220));
    fireEvent.pointerMove(el, ptr(60, 230));
    fireEvent.pointerMove(el, ptr(230, 230)); // over column 2 (category b)
    fireEvent.pointerUp(el, ptr(230, 230));
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onDrop.mock.calls[0]?.[2]).toEqual({ pile: 'column', index: 2 });
    expect(container.querySelector('.card.floating')?.getAttribute('style')).toContain('left: 0px');
  });

  it('pointercancel ends the drag cleanly', () => {
    const { card, onDrop, container } = setup();
    const el = card('a1');
    fireEvent.pointerDown(el, ptr(30, 220));
    fireEvent.pointerMove(el, ptr(60, 230));
    fireEvent.pointerCancel(el, ptr(60, 230));
    expect(container.querySelector('.drag-layer')).toBeNull();
    expect(el.classList.contains('dragging')).toBe(false);
    expect(onDrop).not.toHaveBeenCalled();
  });
});

describe('long press', () => {
  it('shows progress for an open slot without a word list of what remains, and does not tap', () => {
    vi.useFakeTimers();
    try {
      const game = makeState({
        columns: [{}, {}, {}],
        slots: [{ categoryId: 'a', words: ['a:a1'] }, { categoryId: null }],
      });
      const onTap = vi.fn();
      const { container } = render(<Board game={game} ui={IDLE} onTap={onTap} onDrop={() => false} />);
      const slot = container.querySelector('[data-pile="slot-0"]') as HTMLElement;
      fireEvent.pointerDown(slot, ptr(10, 10));
      act(() => void vi.advanceTimersByTime(460));
      const pop = container.querySelector('.popover');
      expect(pop?.textContent).toContain('1 of 3 placed');
      expect(pop?.textContent).toContain('a1');
      expect(pop?.textContent).not.toContain('a2');
      fireEvent.pointerUp(slot, ptr(10, 10));
      expect(container.querySelector('.popover')).toBeNull();
      fireEvent.click(slot);
      expect(onTap).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
