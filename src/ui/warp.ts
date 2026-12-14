import type { CardId, GameState } from '../game';
import type { CurseId, TraitId } from '../run';

/** Display-only text warps from curses and boss traits. They change what is drawn, never the state. */
export interface WarpMode {
  fog: boolean;
  censor: boolean;
  mirror: boolean;
}

export const NO_WARP: WarpMode = { fog: false, censor: false, mirror: false };
export const HIDDEN_LABEL = 'Hidden card';
export const FOG_TEXT = '◆◇◆';

export function warpMode(curses: readonly CurseId[], traits: readonly TraitId[]): WarpMode {
  return {
    fog: curses.includes('fog'),
    censor: traits.includes('censor'),
    mirror: traits.includes('mirror'),
  };
}

export function isWarping(m: WarpMode): boolean {
  return m.fog || m.censor || m.mirror;
}

/** What a warped card shows. Fog hides everything; censor blanks vowels; mirror reverses. */
export function warpText(text: string, m: WarpMode): string {
  if (m.fog) return FOG_TEXT;
  let out = text;
  if (m.censor) out = out.replace(/[aeiou]/gi, '•');
  if (m.mirror) out = Array.from(out).reverse().join('');
  return out;
}

/** True for a face-up column card that is not the top one, when any warp is on. */
export function isCardWarped(game: GameState, id: CardId, m: WarpMode): boolean {
  if (!isWarping(m)) return false;
  return game.columns.some((c) => {
    const i = c.up.indexOf(id);
    return i >= 0 && i < c.up.length - 1;
  });
}
