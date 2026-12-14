import { Dialog } from './Dialog';

export interface WinDialogProps {
  moves: number;
  par: number | null;
  onNew(): void;
  onClose(): void;
}

export function WinDialog({ moves, par, onNew, onClose }: WinDialogProps) {
  return (
    <Dialog labelledBy="win-title" onClose={onClose}>
        <h2 id="win-title">Solved!</h2>
        <p>{par !== null ? `Solved in ${moves} moves. Par ${par}.` : `Solved in ${moves} moves.`}</p>
        <div class="dialog-actions">
          <button type="button" class="primary" onClick={onNew}>New game</button>
          <button type="button" onClick={onClose}>Close</button>
        </div>
    </Dialog>
  );
}
