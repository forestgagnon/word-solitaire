import { useState } from 'preact/hooks';
import { dailySolvedCount, winPercent, type Stats } from '../ui/stats';

export interface StatsSheetProps {
  stats: Stats;
  onReset(): void;
  onClose(): void;
}

const LEVELS = [
  ['easy', 'Easy'],
  ['medium', 'Medium'],
  ['hard', 'Hard'],
] as const;

export function StatsSheet({ stats, onReset, onClose }: StatsSheetProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div class="overlay sheet-overlay" onClick={onClose}>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="stats-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="stats-title">Stats</h2>
        <table class="stats-table">
          <thead>
            <tr>
              <th scope="col">Level</th>
              <th scope="col">Played</th>
              <th scope="col">Won</th>
              <th scope="col">Win %</th>
              <th scope="col">Best moves</th>
            </tr>
          </thead>
          <tbody>
            {LEVELS.map(([id, name]) => {
              const s = stats.byDifficulty[id];
              return (
                <tr key={id}>
                  <th scope="row">{name}</th>
                  <td>{s.played}</td>
                  <td>{s.won}</td>
                  <td>{winPercent(s)}%</td>
                  <td>{s.bestMoves ?? '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p>Daily deals solved: {dailySolvedCount(stats)}</p>
        <p>Hints used: {stats.hintsUsed}</p>
        {confirming ? (
          <div class="dialog-actions">
            <span class="note">Erase all stats?</span>
            <button type="button" onClick={() => setConfirming(false)}>Keep</button>
            <button
              type="button"
              class="primary"
              onClick={() => {
                onReset();
                setConfirming(false);
              }}
            >
              Erase
            </button>
          </div>
        ) : (
          <div class="dialog-actions">
            <button type="button" onClick={() => setConfirming(true)}>Reset stats</button>
            <button type="button" class="primary" onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
}
