import { Dialog } from './Dialog';

/** Headline and line for a finished deal, judged against par. */
export function parVerdict(moves: number, par: number | null): { title: string; line: string } {
  if (par === null) return { title: 'Solved!', line: `Solved in ${moves} moves.` };
  const d = moves - par;
  if (d < 0) return { title: 'Under par!', line: `${moves} moves, ${-d} under par ${par}. Better than the solver's line.` };
  if (d === 0) return { title: 'On par', line: `${moves} moves, exactly par.` };
  return { title: `${d} over par`, line: `Solved in ${moves} moves. Par was ${par}. Undo and find a tighter line?` };
}

export interface WinDialogProps {
  moves: number;
  par: number | null;
  onNew(): void;
  onClose(): void;
}

export function WinDialog({ moves, par, onNew, onClose }: WinDialogProps) {
  const verdict = parVerdict(moves, par);
  return (
    <Dialog labelledBy="win-title" onClose={onClose}>
        <h2 id="win-title">{verdict.title}</h2>
        <p>{verdict.line}</p>
        <div class="dialog-actions">
          <button type="button" class="primary" onClick={onNew}>New game</button>
          <button type="button" onClick={onClose}>Close</button>
        </div>
    </Dialog>
  );
}
