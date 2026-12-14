import { createRng, pickN, type Rng } from '../game';
import { TRAIT_IDS } from './catalog';
import { BOSS_STEP, DOOR_WEIGHTS, DOORS_PER_STEP, SHOP_STEPS } from './tuning';
import type { Door, DoorKind } from './types';

type PlainKind = keyof typeof DOOR_WEIGHTS;
const KINDS = Object.keys(DOOR_WEIGHTS) as PlainKind[];

function pickKind(rng: Rng, allowed: PlainKind[]): PlainKind {
  const total = allowed.reduce((n, k) => n + DOOR_WEIGHTS[k], 0);
  let r = rng() * total;
  for (const k of allowed) {
    r -= DOOR_WEIGHTS[k];
    if (r < 0) return k;
  }
  return allowed[allowed.length - 1] as PlainKind;
}

/** The doors on offer at a step. Step 0 is one Battle, the last step one Boss. */
export function makeDoors(seed: string, step: number): Door[] {
  const rng = createRng(`${seed}:doors:${step}`);
  if (step === 0) return [{ kind: 'battle', traits: [] }];
  if (step >= BOSS_STEP) return [{ kind: 'boss', traits: pickN(rng, TRAIT_IDS, 2) }];

  const kinds: DoorKind[] = [];
  for (let i = 0; i < DOORS_PER_STEP; i++) {
    const allowed = KINDS.filter((k) => k === 'battle' || !kinds.includes(k));
    kinds.push(pickKind(rng, allowed));
  }
  if (SHOP_STEPS.includes(step) && !kinds.includes('shop')) {
    let idx = kinds.findIndex((k) => k !== 'battle');
    if (idx < 0) idx = 0;
    kinds[idx] = 'shop';
  }
  if (!kinds.includes('battle')) {
    kinds[kinds.findIndex((k) => k !== 'shop')] = 'battle';
  }
  return kinds.map((kind) => ({
    kind,
    traits: kind === 'elite' ? pickN(rng, TRAIT_IDS, 1) : [],
  }));
}
