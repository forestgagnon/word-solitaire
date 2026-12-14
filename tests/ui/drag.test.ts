import { describe, expect, it } from 'vitest';
import {
  chooseDropTarget,
  legalPiles,
  movedPastThreshold,
  overlapFraction,
  parsePileAttr,
  type PileBox,
} from '../../src/ui/drag';
import { makeState } from '../game/helpers';

const box = (left: number, top: number, w: number, h: number) => ({ left, top, right: left + w, bottom: top + h });

describe('movedPastThreshold', () => {
  it('stays a tap below 8px and drags from 8px', () => {
    expect(movedPastThreshold({ x: 0, y: 0 }, { x: 5, y: 5 })).toBe(false); // ~7.07
    expect(movedPastThreshold({ x: 0, y: 0 }, { x: 7, y: 0 })).toBe(false);
    expect(movedPastThreshold({ x: 0, y: 0 }, { x: 8, y: 0 })).toBe(true);
    expect(movedPastThreshold({ x: 10, y: 10 }, { x: 10, y: 2 })).toBe(true);
  });
});

describe('overlapFraction', () => {
  it('is the covered share of the first box', () => {
    expect(overlapFraction(box(0, 0, 10, 10), box(5, 0, 10, 10))).toBeCloseTo(0.5);
    expect(overlapFraction(box(0, 0, 10, 10), box(20, 0, 10, 10))).toBe(0);
    expect(overlapFraction(box(0, 0, 0, 0), box(0, 0, 10, 10))).toBe(0);
  });
});

describe('chooseDropTarget', () => {
  const boxes: PileBox[] = [
    { pile: { pile: 'column', index: 0 }, rect: box(0, 100, 50, 80) },
    { pile: { pile: 'column', index: 1 }, rect: box(60, 100, 50, 80) },
    { pile: { pile: 'slot', index: 0 }, rect: box(0, 0, 50, 70) },
  ];
  const dragged = (left: number, top: number) => box(left, top, 50, 70);
  const legal = [{ pile: 'column' as const, index: 0 }, { pile: 'column' as const, index: 1 }];

  it('prefers the legal pile under the pointer', () => {
    expect(chooseDropTarget({ x: 70, y: 120 }, dragged(200, 300), boxes, legal)).toEqual({ pile: 'column', index: 1 });
  });

  it('falls back to the legal pile overlapped by more than 30%', () => {
    expect(chooseDropTarget({ x: 300, y: 300 }, dragged(30, 100), boxes, legal)).toEqual({ pile: 'column', index: 0 });
    // 20% overlap is not enough
    expect(chooseDropTarget({ x: 300, y: 300 }, dragged(-40, 100), boxes, legal)).toBeNull();
  });

  it('picks the larger overlap when two piles qualify', () => {
    expect(chooseDropTarget({ x: 300, y: 300 }, dragged(25, 100), boxes, legal)).toEqual({ pile: 'column', index: 0 });
    expect(chooseDropTarget({ x: 300, y: 300 }, dragged(32, 100), boxes, legal)).toEqual({ pile: 'column', index: 1 });
  });

  it('returns null for illegal piles or empty space', () => {
    expect(chooseDropTarget({ x: 20, y: 20 }, dragged(0, 0), boxes, legal)).toBeNull(); // over the slot, not legal
    expect(chooseDropTarget({ x: 500, y: 500 }, dragged(480, 480), boxes, legal)).toBeNull();
    expect(chooseDropTarget({ x: 20, y: 120 }, dragged(0, 100), boxes, [])).toBeNull();
  });
});

describe('legalPiles / parsePileAttr', () => {
  it('lists every accepting pile', () => {
    const s = makeState({
      columns: [{ up: ['a:a1'] }, { up: ['a:a2'] }, {}],
      slots: [{ categoryId: 'a', words: [] }, { categoryId: null }],
    });
    const piles = legalPiles(s, { from: { pile: 'column', index: 0 }, count: 1 });
    expect(piles).toContainEqual({ pile: 'slot', index: 0 });
    expect(piles).toContainEqual({ pile: 'column', index: 1 });
    expect(piles).toContainEqual({ pile: 'column', index: 2 });
    expect(piles).not.toContainEqual({ pile: 'column', index: 0 });
    expect(piles).not.toContainEqual({ pile: 'slot', index: 1 });
  });

  it('parses data-pile values', () => {
    expect(parsePileAttr('column-2')).toEqual({ pile: 'column', index: 2 });
    expect(parsePileAttr('slot-0')).toEqual({ pile: 'slot', index: 0 });
    expect(parsePileAttr('waste')).toBeNull();
    expect(parsePileAttr(undefined)).toBeNull();
  });
});
