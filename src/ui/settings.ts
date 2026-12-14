import { PRESETS, type DealConfig } from '../game';

export type Difficulty = 'easy' | 'medium' | 'hard';
export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  difficulty: Difficulty;
  drawCount: 1 | 3;
  showMoves: boolean; // "Counted mode"
  theme: Theme;
  packs: string[];
  haptics: boolean; // vibration feedback, off by default
}

export const DEFAULT_SETTINGS: Settings = {
  difficulty: 'medium',
  drawCount: 1,
  showMoves: false,
  theme: 'system',
  packs: ['everyday', 'trivia'],
  haptics: false,
};

export function configFor(s: Settings): DealConfig {
  const p = PRESETS[s.difficulty];
  return {
    ...p,
    wordsPerCategory: [...p.wordsPerCategory] as [number, number],
    faceDown: [...p.faceDown],
    drawCount: s.drawCount,
  };
}
