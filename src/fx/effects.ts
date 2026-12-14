/**
 * Pure mapping from run events to effect descriptors. The canvas component turns descriptors
 * into particles, sounds and CSS pulses; this file only decides what should happen, so it can
 * be tested without a DOM.
 */
import type { FxEvent } from '../run/types';
import type { PaletteName } from './particles';
import type { SfxName } from './sound';

export type Target = 'xp' | 'gold' | 'fuel' | 'combo' | 'hearts' | 'level' | 'center';

/** Where an effect starts or lands. A card may have left the board by the time effects run. */
export type Anchor = { card: string } | { slot: number } | { target: Target };

export type Effect =
  | { kind: 'gem'; from: Anchor; count: number }
  | { kind: 'coins'; from: Anchor; count: number }
  | { kind: 'burst'; at: Anchor; n: number; palette: PaletteName; power?: number }
  | { kind: 'letters'; at: Anchor; word: string }
  | { kind: 'ring'; at: Anchor; color: string; size: number }
  | { kind: 'float'; at: Anchor; text: string; color: string }
  | { kind: 'sparks'; at: Anchor; n: number; palette: PaletteName }
  | { kind: 'shards'; at: Anchor; n: number }
  | { kind: 'rain'; n: number }
  | { kind: 'pulse'; target: Target }
  | { kind: 'sfx'; name: SfxName; arg?: number };

export interface EffectContext {
  reduced: boolean;
  /** Text of a card, if the card is on the floor. */
  wordOf(cardId: string): string | undefined;
  /** Name of a category on the floor. */
  categoryName(categoryId: string): string | undefined;
  /** True when the floor that just ended was the boss: the run's biggest moment. */
  boss?: boolean;
}

const CYAN = '#3ef0ff';
const GOLD = '#ffd34d';
const GREEN = '#9dff9d';

/** How many gems a gain of this size shows: more XP, more gems, never a flood. */
export function gemCount(amount: number): number {
  return Math.max(1, Math.min(5, Math.ceil(amount / 2)));
}

export function coinCount(amount: number): number {
  return Math.max(1, Math.min(10, Math.ceil(amount / 2)));
}

/** Step on the combo ladder used for pitch and size (0 with no combo). */
export function comboStep(n: number): number {
  return Math.max(0, n - 1);
}

export function effectsFor(events: readonly FxEvent[], ctx: EffectContext): Effect[] {
  const out: Effect[] = [];
  const r = ctx.reduced;
  const comboN = events.reduce((m, e) => (e.type === 'combo' ? Math.max(m, e.n) : m), 0);
  const cat = events.find((e): e is Extract<FxEvent, { type: 'category' }> => e.type === 'category');
  const fromSlot: Anchor | null = cat ? { slot: cat.slot } : null;

  for (const e of events) {
    switch (e.type) {
      case 'xp': {
        const from: Anchor = e.cardId ? { card: e.cardId } : (fromSlot ?? { target: 'center' });
        // Everyday reward: a gem drifts to the bar and a soft blip. No text, no confetti.
        out.push({ kind: 'gem', from, count: r ? 1 : Math.min(2, gemCount(e.amount)) });
        out.push({ kind: 'sfx', name: 'gem', arg: comboStep(comboN) });
        break;
      }
      case 'gold': {
        const from: Anchor = e.cardId ? { card: e.cardId } : (fromSlot ?? { target: 'center' });
        // A category already sprays coins from its slot, so gold that comes with it only adds the clink.
        if (!cat) out.push({ kind: 'coins', from, count: r ? 1 : coinCount(e.amount) });
        out.push({ kind: 'sfx', name: 'coin' });
        break;
      }
      case 'combo':
        if (e.n >= 3) {
          out.push({ kind: 'pulse', target: 'combo' });
          // sparks every third link, not on every link
          if (!r && e.n % 3 === 0) out.push({ kind: 'sparks', at: { target: 'combo' }, n: Math.min(16, 4 + e.n), palette: 'gold' });
        }
        break;
      case 'comboBreak':
        out.push({ kind: 'sfx', name: 'comboBreak' });
        break;
      case 'rune': {
        const at: Anchor = { card: e.cardId };
        out.push({ kind: 'sfx', name: 'rune' });
        // A rune is a build paying off: a little louder than a placement, the word's letters spill out.
        if (!r) {
          out.push({ kind: 'burst', at, n: 10, palette: 'violet' });
          const word = ctx.wordOf(e.cardId);
          if (word) out.push({ kind: 'letters', at, word });
        }
        break;
      }
      case 'category': {
        const at: Anchor = { slot: e.slot };
        // A category is a step toward the floor, not a finale: one ring, a few coins, a chime.
        out.push({ kind: 'sfx', name: 'category' });
        out.push({ kind: 'coins', from: at, count: r ? 1 : 3 });
        if (!r) out.push({ kind: 'ring', at, color: GOLD, size: 80 });
        break;
      }
      case 'levelUp':
        out.push({ kind: 'sfx', name: 'levelUp' });
        out.push({ kind: 'pulse', target: 'level' });
        out.push({ kind: 'burst', at: { target: 'level' }, n: r ? 6 : 36, palette: 'violet', power: 1.3 });
        if (!r) {
          out.push({ kind: 'ring', at: { target: 'level' }, color: '#b26bff', size: 140 });
          out.push({ kind: 'burst', at: { target: 'center' }, n: 30, palette: 'violet', power: 1.6 });
        }
        break;
      case 'fuelLow':
        out.push({ kind: 'sfx', name: 'fuse' });
        out.push({ kind: 'sparks', at: { target: 'fuel' }, n: r ? 3 : 20, palette: 'red' });
        break;
      case 'fuelGrant':
        // A small beat: the tank ticks up (the HUD draws the +N), a soft tick, no particles.
        out.push({ kind: 'sfx', name: 'tick' });
        out.push({ kind: 'pulse', target: 'fuel' });
        break;
      case 'fuelBurn':
        // A loss paid for with a heart: louder than a grant, quieter than a floor. The heart
        // shards and red flash come from the heartLost event that arrives with it.
        out.push({ kind: 'pulse', target: 'fuel' });
        if (e.free) {
          out.push({ kind: 'burst', at: { target: 'fuel' }, n: r ? 4 : 18, palette: 'cyan' });
        } else {
          out.push({ kind: 'burst', at: { target: 'fuel' }, n: r ? 4 : 26, palette: 'red', power: 1.2 });
          if (!r) out.push({ kind: 'ring', at: { target: 'fuel' }, color: '#ff3d6e', size: 110 });
        }
        break;
      case 'floorWon': {
        // The floor is the main payoff; the boss is the biggest moment of the run.
        const boss = ctx.boss === true;
        out.push({ kind: 'sfx', name: 'floorWon' });
        out.push({ kind: 'burst', at: { target: 'center' }, n: r ? 8 : boss ? 120 : 50, palette: boss ? 'rainbow' : 'gold', power: boss ? 2 : 1.4 });
        if (!r) {
          out.push({ kind: 'ring', at: { target: 'center' }, color: CYAN, size: boss ? 320 : 200 });
          out.push({ kind: 'rain', n: boss ? 90 : 30 });
          if (boss) out.push({ kind: 'ring', at: { target: 'center' }, color: GOLD, size: 240 });
        }
        break;
      }
      case 'floorLost':
        out.push({ kind: 'sfx', name: 'floorLost' });
        break;
      case 'heartLost':
        out.push({ kind: 'sfx', name: 'heart' });
        out.push({ kind: 'shards', at: { target: 'hearts' }, n: r ? 4 : 10 + 6 * e.amount });
        out.push({ kind: 'pulse', target: 'hearts' });
        break;
      case 'secondWind':
        out.push({ kind: 'burst', at: { target: 'hearts' }, n: r ? 4 : 20, palette: 'cyan' });
        break;
      case 'refund':
        out.push({ kind: 'float', at: { target: 'fuel' }, text: `+${e.amount} fuel`, color: GREEN });
        out.push({ kind: 'pulse', target: 'fuel' });
        break;
    }
  }
  return out;
}
