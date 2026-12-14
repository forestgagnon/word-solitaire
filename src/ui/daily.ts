import { PRESETS, type DealConfig, type Pack } from '../game';
import { packFor } from '../content/packs';
import { generateWinnableDeal, type WinnableDeal } from '../solver/generate';

/** Local calendar date as YYYY-MM-DD. */
export function dailyKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dailySeed(key: string): string {
  return 'daily-' + key;
}

export function dailyConfig(): DealConfig {
  const p = PRESETS.medium;
  return { ...p, wordsPerCategory: [...p.wordsPerCategory] as [number, number], faceDown: [...p.faceDown], drawCount: 1 };
}

/** Fixed pack so every player gets the same deal regardless of settings. */
export function dailyPack(): Pack {
  return packFor(['everyday']);
}

export function dailyDeal(key: string): WinnableDeal {
  return generateWinnableDeal(dailyPack(), dailyConfig(), dailySeed(key));
}

/** "2026-12-14" -> "Dec 14" */
export function dailyLabel(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${names[(m ?? 1) - 1]} ${d}`;
}
