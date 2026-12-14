import { useState } from 'preact/hooks';
import { Dialog } from './Dialog';
import { dailySolvedCount, winPercent, type Stats } from '../ui/stats';

export interface StatsSheetProps {
  stats: Stats;
  onReset(): void;
  onClose(): void;
}

export function StatsSheet({ stats, onReset, onClose }: StatsSheetProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <Dialog sheet labelledBy="stats-title" onClose={onClose}>
        <h2 id="stats-title">Stats</h2>
        <table class="stats-table">
          <thead>
            <tr>
              <th scope="col">Played</th>
              <th scope="col">Won</th>
              <th scope="col">Win %</th>
              <th scope="col">Best moves</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{stats.played}</td>
              <td>{stats.won}</td>
              <td>{winPercent(stats)}%</td>
              <td>{stats.bestMoves ?? '–'}</td>
            </tr>
          </tbody>
        </table>
        <p>Wins at or under par: {stats.parOrBetter}</p>
        <p>
          Best against par:{' '}
          {stats.bestVsPar === null ? '–' : stats.bestVsPar === 0 ? 'on par' : stats.bestVsPar < 0 ? `${-stats.bestVsPar} under` : `${stats.bestVsPar} over`}
        </p>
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
    </Dialog>
  );
}
