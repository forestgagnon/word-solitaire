export interface WinDialogProps {
  moves: number;
  onNew(): void;
  onClose(): void;
}

export function WinDialog({ moves, onNew, onClose }: WinDialogProps) {
  return (
    <div class="overlay" onClick={onClose}>
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="win-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="win-title">Solved!</h2>
        <p>You used {moves} moves.</p>
        <div class="dialog-actions">
          <button type="button" class="primary" onClick={onNew}>New game</button>
          <button type="button" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
