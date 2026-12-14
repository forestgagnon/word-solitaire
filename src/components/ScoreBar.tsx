export interface ScoreBarProps {
  moves: number;
  par: number | null;
}

/** Bold score strip across the top of the screen: card moves so far (turning the stock is free) and par. */
export function ScoreBar({ moves, par }: ScoreBarProps) {
  const over = par !== null && moves > par;
  const label = par === null ? `Moves ${moves}` : `Moves ${moves} · Par ${par}${over ? ' · over par' : ''}`;
  return (
    <header class="scorebar" aria-label="Score">
      <div class={'score-item' + (over ? ' over' : '')}>
        <span class="score-label">Moves</span>
        <span class="score-value" aria-live="polite">{moves}</span>
      </div>
      {par !== null && (
        <div class="score-item">
          <span class="score-label">Par</span>
          <span class="score-value">{par}</span>
        </div>
      )}
      <span class="sr-only">{label}</span>
    </header>
  );
}
