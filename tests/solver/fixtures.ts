import { makeState } from '../game/helpers';

/** Every needed card is face down under a card that cannot move: no winning line exists. */
export const buried = () =>
  makeState({
    categories: { a: 1, b: 1 },
    columns: [
      { down: ['C:a'], up: ['b:b1'] },
      { down: ['C:b'], up: ['a:a1'] },
    ],
    slots: [{ categoryId: null }],
  });
