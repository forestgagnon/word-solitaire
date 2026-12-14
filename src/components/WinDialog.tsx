export interface WinDialogProps {
  moves: number;
  par: number | null;
  onNew(): void;
  onClose(): void;
}

export function WinDialog({ moves, par, onNew, onClose }: WinDialogProps) {
  return (
    <div class="overlay" onClick={onClose}>
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="win-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="win-title">Solved!</h2>
        <p>{par !== null ? `Solved in ${moves} moves. Par ${par}.` : `Solved in ${moves} moves.`}</p>
        <div class="dialog-actions">
          <button type="button" class="primary" onClick={onNew}>New game</button>
          <button type="button" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
