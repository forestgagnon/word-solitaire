import {
  addEmptyColumn,
  addPockets,
  addSlot,
  setDrawCount,
  setPocketRun,
  type DealConfig,
  type GameState,
} from '../game';
import {
  BASE_DRAW_COUNT,
  CHAINS_LOCK_UNTIL,
  DECOYS_CURSE,
  DEEP_POCKET_RUN,
  HOARDER_DECOYS,
  RESERVE_PER_FLOOR,
  SHORT_FUSE_MULT,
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
 * Deal shape for a floor. This is the plain tier deal: upgrades never reshape it
 * (they are applied to the dealt state by `applyUpgrades`, after par is known).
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
  const slots = Math.max(1, Math.min(categories, t.slots - (hasTrait('hoarder') ? 1 : 0)));

  const config: DealConfig = {
    categories,
    wordsPerCategory: [t.words[0], t.words[1]],
    slots,
    columns: t.faceDown.length,
    faceDown: t.faceDown.slice(),
    drawCount: BASE_DRAW_COUNT,
  };

  const mods: FloorMods = {};
  const decoys = (has('decoys') ? DECOYS_CURSE : 0) + (hasTrait('hoarder') ? HOARDER_DECOYS : 0);
  if (decoys > 0) mods.decoys = decoys;
  const locks = [...(has('chains') ? CHAINS_LOCK_UNTIL : []), ...(hasTrait('warden') ? WARDEN_LOCK_UNTIL : [])];
  if (locks.length > 0) mods.locks = locks;
  if (has('stingy')) mods.maxRecycles = STINGY_RECYCLES;

  return { config, mods, traits: [...traits], tier, grantMult: t.mult, candidates: t.candidates };
}

/**
 * Additive transforms from upgrades, applied to the dealt state after par is computed:
 * extra slot, empty column, pockets, a shorter stock turn, Deep Pockets runs.
 * They only add options, so a winnable deal stays winnable.
 */
export function applyUpgrades(
  state: GameState,
  run: Pick<RunState, 'upgrades' | 'evolutions'>,
): GameState {
  let s = state;
  for (let i = 0; i < level(run, 'extraSlot'); i++) s = addSlot(s);
  for (let i = 0; i < level(run, 'spareColumn'); i++) s = addEmptyColumn(s);
  if (level(run, 'pocket') > 0) s = addPockets(s, level(run, 'pocket'));
  if (level(run, 'lightTouch') > 0) s = setDrawCount(s, BASE_DRAW_COUNT - level(run, 'lightTouch'));
  if (run.evolutions.includes('deepPockets')) s = setPocketRun(s, DEEP_POCKET_RUN);
  return s;
}

/** ceil(par * mult) (x0.85 rounded up with Short Fuse) + Reserve Tank per level. */
export function floorGrant(
  par: number,
  grantMult: number,
  run: Pick<RunState, 'upgrades' | 'curses'>,
  parCap = Infinity,
): number {
  const base = Math.ceil(Math.min(par, parCap) * grantMult);
  const scaled = run.curses.includes('shortFuse') ? Math.ceil(base * SHORT_FUSE_MULT) : base;
  return scaled + RESERVE_PER_FLOOR * level(run, 'reserve');
}
