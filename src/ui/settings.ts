export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  showMoves: boolean; // "Counted mode"
  theme: Theme;
  packs: string[];
  haptics: boolean; // vibration feedback, off by default
  seenIntro: boolean; // the first-run "How to play" overlay has been shown
}

export const DEFAULT_SETTINGS: Settings = {
  showMoves: false,
  theme: 'system',
  packs: ['everyday', 'trivia'],
  haptics: false,
  seenIntro: false,
};
