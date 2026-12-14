import { describe, expect, it } from 'vitest';
import {
  chooseDropTarget,
  movedPastThreshold,
  overlapFraction,
  parsePileAttr,
  type PileBox,
} from '../../src/ui/drag';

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

  it('prefers the pile under the pointer', () => {
    expect(chooseDropTarget({ x: 70, y: 120 }, dragged(200, 300), boxes)).toEqual({ pile: 'column', index: 1 });
  });

  it('pointer over a pile wins even when another pile overlaps the dragged box more', () => {
    expect(chooseDropTarget({ x: 70, y: 120 }, dragged(0, 100), boxes)).toEqual({ pile: 'column', index: 1 });
  });

  it('falls back to the pile overlapped by more than 30%, among all piles', () => {
    expect(chooseDropTarget({ x: 300, y: 300 }, dragged(30, 100), boxes)).toEqual({ pile: 'column', index: 0 });
    expect(chooseDropTarget({ x: 300, y: 300 }, dragged(0, 10), boxes)).toEqual({ pile: 'slot', index: 0 });
    // 20% overlap is not enough
    expect(chooseDropTarget({ x: 300, y: 300 }, dragged(-40, 100), boxes)).toBeNull();
  });

  it('picks the larger overlap when two piles qualify', () => {
    expect(chooseDropTarget({ x: 300, y: 300 }, dragged(25, 100), boxes)).toEqual({ pile: 'column', index: 0 });
    expect(chooseDropTarget({ x: 300, y: 300 }, dragged(32, 100), boxes)).toEqual({ pile: 'column', index: 1 });
  });

  it('returns null over empty space', () => {
    expect(chooseDropTarget({ x: 500, y: 500 }, dragged(480, 480), boxes)).toBeNull();
  });
});

describe('parsePileAttr', () => {
  it('parses data-pile values', () => {
    expect(parsePileAttr('column-2')).toEqual({ pile: 'column', index: 2 });
    expect(parsePileAttr('pit')).toEqual({ pile: 'pit' });
    expect(parsePileAttr('slot-0')).toEqual({ pile: 'slot', index: 0 });
    expect(parsePileAttr('waste')).toBeNull();
    expect(parsePileAttr(undefined)).toBeNull();
  });
});

describe('parsePileAttr pockets', () => {
  it('reads pocket-N', async () => {
    const { parsePileAttr } = await import('../../src/ui/drag');
    expect(parsePileAttr('pocket-1')).toEqual({ pile: 'pocket', index: 1 });
  });
});
