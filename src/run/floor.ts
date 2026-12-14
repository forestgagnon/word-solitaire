import type { DealConfig } from '../game';
import {
  BASE_DRAW_COUNT,
  CHAINS_LOCK_UNTIL,
  DECOYS_CURSE,
  HOARDER_DECOYS,
  MIN_WORDS,
  SHORT_FUSE_MULT,
  STAMINA_BUDGET,
  STINGY_RECYCLES,
  TIERS,
  WARDEN_LOCK_UNTIL,
  tierForStep,
} from './tuning';
import type { FloorKind, FloorMods, FloorSpec, RunState, TraitId, UpgradeId } from './types';

export function level(run: Pick<RunState, 'upgrades'>, id: UpgradeId): number {
  return run.upgrades[id] ?? 0;
}

/**
 * Deal shape for a floor. Read at door-choice time, which is after any level-up,
 * so "next floor" upgrades apply from the next floor dealt.
 */
export function floorSpec(
  run: Pick<RunState, 'upgrades' | 'curses'>,
  step: number,
  kind: FloorKind,
  traits: TraitId[] = [],
): FloorSpec {
  const tier = kind === 'boss' ? 'boss' : tierForStep(step);
  const t = TIERS[tier];
  const has = (c: RunState['curses'][number]) => run.curses.includes(c);
  const hasTrait = (id: TraitId) => traits.includes(id);

  const categories = t.categories + (has('crowded') ? 1 : 0);
  let slots = t.slots + level(run, 'extraSlot') - (hasTrait('hoarder') ? 1 : 0);
  slots = Math.max(1, Math.min(categories, slots));

  let min = t.words[0];
  let max = t.words[1];
  if (level(run, 'thinDeck') > 0) {
    min -= 1;
    max -= 1;
  }
  min = Math.max(MIN_WORDS, min);
  max = Math.max(min, max);

  let faceDown = t.faceDown.map((n) => (level(run, 'shallow') > 0 && n >= 2 ? n - 1 : n));
  faceDown = faceDown.map((n) => Math.max(0, n));
  // Spare Column adds one column dealt with no face-down cards.
  for (let i = 0; i < level(run, 'spareColumn'); i++) faceDown.push(0);

  const drawCount = Math.max(1, BASE_DRAW_COUNT - level(run, 'lightTouch')) as DealConfig['drawCount'];

  const config: DealConfig = {
    categories,
    wordsPerCategory: [min, max],
    slots,
    columns: faceDown.length,
    faceDown,
    drawCount,
  };

  const mods: FloorMods = {};
  const decoys = (has('decoys') ? DECOYS_CURSE : 0) + (hasTrait('hoarder') ? HOARDER_DECOYS : 0);
  if (decoys > 0) mods.decoys = decoys;
  const locks = [...(has('chains') ? CHAINS_LOCK_UNTIL : []), ...(hasTrait('warden') ? WARDEN_LOCK_UNTIL : [])];
  if (locks.length > 0) mods.locks = locks;
  if (has('stingy')) mods.maxRecycles = STINGY_RECYCLES;

  return { config, mods, traits: [...traits], tier, budgetMult: t.mult };
}

/** ceil(par * mult) + 6 per Stamina level, then x0.85 (rounded up) with Short Fuse. */
export function floorBudget(
  par: number,
  budgetMult: number,
  run: Pick<RunState, 'upgrades' | 'curses'>,
): number {
  const base = Math.ceil(par * budgetMult) + STAMINA_BUDGET * level(run, 'stamina');
  return run.curses.includes('shortFuse') ? Math.ceil(base * SHORT_FUSE_MULT) : base;
}
