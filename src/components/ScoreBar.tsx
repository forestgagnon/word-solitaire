export interface ScoreBarProps {
  moves: number;
  par: number | null;
}

/** Bold score strip across the top of the screen: moves so far and the deal's par. */
export function ScoreBar({ moves, par }: ScoreBarProps) {
  const label = par === null ? `Moves ${moves}` : `Moves ${moves} · Par ${par}`;
  return (
    <header class="scorebar" aria-label="Score">
      <div class="score-item">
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
