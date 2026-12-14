export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  showScore: boolean; // "Counted mode"
  theme: Theme;
  packs: string[];
  haptics: boolean; // vibration feedback, off by default
  seenIntro: boolean; // the first-run "How to play" overlay has been shown
}

export const DEFAULT_SETTINGS: Settings = {
  showScore: true,
  theme: 'system',
  packs: ['everyday', 'trivia'],
  haptics: false,
  seenIntro: false,
};
