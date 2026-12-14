/**
 * Pure mapping from run events to effect descriptors. The canvas component turns descriptors
 * into particles, sounds and CSS pulses; this file only decides what should happen, so it can
 * be tested without a DOM.
 */
import type { FxEvent } from '../run/types';
import type { PaletteName } from './particles';
import type { SfxName } from './sound';

export type Target = 'xp' | 'gold' | 'fuse' | 'combo' | 'hearts' | 'level' | 'center';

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
        out.push({ kind: 'gem', from, count: r ? 1 : gemCount(e.amount) });
        out.push({ kind: 'float', at: from, text: `+${e.amount}`, color: CYAN });
        out.push({ kind: 'sfx', name: 'gem', arg: comboStep(comboN) });
        if (!r && comboN >= 4 && e.cardId) {
          const word = ctx.wordOf(e.cardId);
          if (word) out.push({ kind: 'letters', at: from, word });
        }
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
        if (e.n >= 2) {
          out.push({ kind: 'pulse', target: 'combo' });
          if (!r && e.n >= 3) out.push({ kind: 'sparks', at: { target: 'combo' }, n: Math.min(24, 4 + e.n * 2), palette: e.n >= 6 ? 'rainbow' : 'gold' });
        }
        break;
      case 'comboBreak':
        out.push({ kind: 'sfx', name: 'comboBreak' });
        if (!r) out.push({ kind: 'shards', at: { target: 'combo' }, n: 8 });
        break;
      case 'rune': {
        const at: Anchor = { card: e.cardId };
        out.push({ kind: 'sfx', name: 'rune' });
        if (!r) {
          out.push({ kind: 'burst', at, n: 18, palette: 'violet' });
          out.push({ kind: 'ring', at, color: '#b26bff', size: 90 });
          const word = ctx.wordOf(e.cardId);
          if (word) out.push({ kind: 'letters', at, word });
        }
        break;
      }
      case 'category': {
        const at: Anchor = { slot: e.slot };
        out.push({ kind: 'sfx', name: 'category' });
        out.push({ kind: 'burst', at, n: r ? 6 : 30, palette: 'gold', power: 1.2 });
        out.push({ kind: 'coins', from: at, count: r ? 2 : 10 });
        if (!r) {
          out.push({ kind: 'ring', at, color: '#ffffff', size: 150 });
          out.push({ kind: 'ring', at, color: GOLD, size: 110 });
          const name = ctx.categoryName(e.categoryId);
          if (name) out.push({ kind: 'letters', at, word: name });
        }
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
      case 'budgetLow':
        out.push({ kind: 'sfx', name: 'fuse' });
        out.push({ kind: 'sparks', at: { target: 'fuse' }, n: r ? 3 : 20, palette: 'red' });
        break;
      case 'floorWon':
        out.push({ kind: 'sfx', name: 'floorWon' });
        out.push({ kind: 'burst', at: { target: 'center' }, n: r ? 8 : 60, palette: 'rainbow', power: 1.5 });
        if (!r) {
          out.push({ kind: 'ring', at: { target: 'center' }, color: CYAN, size: 220 });
          out.push({ kind: 'rain', n: 40 });
        }
        break;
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
        out.push({ kind: 'float', at: { target: 'fuse' }, text: `+${e.amount} ${e.amount === 1 ? 'move' : 'moves'}`, color: GREEN });
        out.push({ kind: 'pulse', target: 'fuse' });
        break;
    }
  }
  return out;
}
