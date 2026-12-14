import type { GameState } from '../game';

export interface PitViewProps {
  game: GameState;
  shake?: boolean;
  hintTo?: boolean;
  onTap(): void;
}

/** The Pit: a hole that only takes decoys. Sits in the top row. */
export function PitView({ game, shake, hintTo, onTap }: PitViewProps) {
  const n = game.pit.length;
  return (
    <button
      type="button"
      class={'pit' + (shake ? ' shake' : '') + (hintTo ? ' hint-to' : '')}
      data-pile="pit"
      aria-label={`Pit, ${n} ${n === 1 ? 'card' : 'cards'}. Takes decoys only.`}
      onClick={onTap}
    >
      <span class="pit-name">PIT</span>
      <span class="pit-count">{n}</span>
    </button>
  );
}
