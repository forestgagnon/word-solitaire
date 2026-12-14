import type { GameState, Move } from '../../src/game';
import { makeState, type MakeStateInput } from '../game/helpers';
import { beginFloor, chooseDoor, newRun } from '../../src/run';
import type { FloorState, RunState } from '../../src/run';

export const toSlot = (col: number, count: number, slot = 0): Move => ({
  type: 'move',
  from: { pile: 'column', index: col },
  to: { pile: 'slot', index: slot },
  count,
});
export const wasteToSlot = (slot = 0): Move => ({
  type: 'move',
  from: { pile: 'waste' },
  to: { pile: 'slot', index: slot },
  count: 1,
});
export const DRAW: Move = { type: 'draw' };

/** A run standing on the first floor with a hand-made state. */
export function runOn(
  input: MakeStateInput,
  opts: { budget?: number; par?: number; patch?: Partial<RunState>; floor?: Partial<FloorState> } = {},
): RunState {
  let run: RunState = { ...newRun('t'), ...opts.patch };
  run = chooseDoor(run, 0);
  const state: GameState = makeState(input);
  run = beginFloor(run, { state, par: opts.par ?? 10 });
  if (opts.budget !== undefined || opts.floor) {
    run = { ...run, floor: { ...(run.floor as FloorState), ...(opts.budget !== undefined ? { budget: opts.budget } : {}), ...opts.floor } };
  }
  return run;
}

/** Two categories, three words each, words laid out one per column. */
export const TWO_CATS: MakeStateInput = {
  categories: { animals: 3, tools: 3 },
  words: { animals: ['ant', 'bee', 'cat'], tools: ['saw', 'axe', 'awl'] },
  columns: [
    { up: ['C:animals'] },
    { up: ['animals:ant'] },
    { up: ['animals:bee'] },
    { up: ['animals:cat'] },
    { up: ['C:tools'] },
  ],
  slots: [{ categoryId: null }, { categoryId: null }],
};
