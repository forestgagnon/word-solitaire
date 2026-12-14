import { RUNE_LABELS } from './catalog';
import {
  BASE_UNDOS,
  COMBO_BONUS,
  COMBO_STEP,
  GREED_BONUS,
  LONG_LETTERS,
  OVERDRIVE_COMBO_STEP,
  REWIND_UNDOS,
  RUNE_COMBO,
  RUNE_GOLD,
  RUNE_REFUND,
  RUNE_XP,
  SCORE,
  SHORT_LETTERS,
  VOWEL_COUNT,
  WISDOM_BONUS,
  xpToNext,
} from './tuning';
import type { RuneId } from './types';

export { xpToNext };

export function comboMultiplier(combo: number, overdrive: number): number {
  const step = overdrive > 0 ? OVERDRIVE_COMBO_STEP : COMBO_STEP;
  return 1 + COMBO_BONUS * Math.floor(combo / step);
}

/** XP for one word entering a slot: base x combo x wisdom, at least the base. */
export function wordXp(base: number, combo: number, overdrive: number, wisdom: number): number {
  return Math.max(base, Math.round(base * comboMultiplier(combo, overdrive) * (1 + WISDOM_BONUS * wisdom)));
}

/** XP without a combo (category and floor rewards). */
export function plainXp(base: number, wisdom: number): number {
  return Math.max(base, Math.round(base * (1 + WISDOM_BONUS * wisdom)));
}

/** Greed: +25% per level, rounded down, never below the base. */
export function goldGain(base: number, greed: number): number {
  return Math.max(base, Math.floor(base * (1 + GREED_BONUS * greed)));
}

export function applyXp(level: number, xp: number, gained: number): { level: number; xp: number; levels: number } {
  let l = level;
  let x = xp + gained;
  let levels = 0;
  while (x >= xpToNext(l)) {
    x -= xpToNext(l);
    l += 1;
    levels += 1;
  }
  return { level: l, xp: x, levels };
}

export function undoCharges(rewind: number): number {
  return BASE_UNDOS + REWIND_UNDOS * rewind;
}

export function letters(text: string): string {
  return text.toLowerCase().replace(/[^a-z]/g, '');
}

export interface RuneHit {
  id: RuneId;
  label: string;
  xp: number;
  gold: number;
  combo: number;
  refund: number;
}

/** Rune checks for one word (refund is fuel; Short Rune's every-second-word rule is applied by the caller). Only the word, its category name and the previous word are looked at. */
export function checkRunes(
  text: string,
  categoryName: string,
  prevText: string | null,
  runes: Partial<Record<RuneId, number>>,
  polyglot: boolean,
): RuneHit[] {
  const l = letters(text);
  const mult = polyglot ? 2 : 1;
  const hits: RuneHit[] = [];
  const add = (id: RuneId, part: Partial<RuneHit>) => {
    const lv = runes[id] ?? 0;
    if (lv <= 0) return;
    hits.push({ id, label: RUNE_LABELS[id], xp: 0, gold: 0, combo: 0, refund: 0, ...scale(part, lv * mult) });
  };
  if (l.length >= LONG_LETTERS) add('runeLong', { xp: RUNE_XP.runeLong });
  if (l.length > 0 && l.length <= SHORT_LETTERS) add('runeShort', { refund: RUNE_REFUND });
  if (prevText !== null && l.length > 0) {
    const p = letters(prevText);
    if (p.length > 0 && p[0] === l[0]) add('runeTwin', { combo: RUNE_COMBO });
  }
  const c = letters(categoryName);
  if (l.length > 0 && c.length > 0 && l[0] === c[0]) add('runeEcho', { xp: RUNE_XP.runeEcho });
  if ((l.match(/[aeiou]/g) ?? []).length >= VOWEL_COUNT) add('runeVowel', { refund: RUNE_REFUND });
  if (/(.)\1/.test(l)) add('runeDouble', { gold: RUNE_GOLD.runeDouble });
  if (text.trim().split(/\s+/).filter((w) => letters(w).length > 0).length >= 2) {
    add('runeSpace', { gold: RUNE_GOLD.runeSpace });
  }
  return hits;
}

function scale(part: Partial<RuneHit>, k: number): Partial<RuneHit> {
  const out: Partial<RuneHit> = {};
  for (const key of ['xp', 'gold', 'combo', 'refund'] as const) {
    const v = part[key];
    if (v !== undefined) out[key] = v * k;
  }
  return out;
}

export function computeScore(r: {
  floorsCleared: number;
  level: number;
  gold: number;
  bossCleared: boolean;
}): number {
  return (
    SCORE.perFloor * r.floorsCleared +
    SCORE.perLevel * r.level +
    r.gold +
    (r.bossCleared ? SCORE.bossBonus : 0)
  );
}
