export interface NewMenuProps {
  difficultyLabel: string;
  dailyLabel: string;
  /** Moves used if today's daily is already solved. */
  dailyMoves: number | null;
  onNew(): void;
  onDaily(): void;
  onClose(): void;
}

export function NewMenu({ difficultyLabel, dailyLabel, dailyMoves, onNew, onDaily, onClose }: NewMenuProps) {
  return (
    <div class="overlay sheet-overlay" onClick={onClose}>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="new-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="new-title">Start a game</h2>
        <div class="menu-list">
          <button type="button" onClick={onNew}>New game · {difficultyLabel}</button>
          <button type="button" onClick={onDaily}>
            Daily deal · {dailyLabel}
            {dailyMoves !== null && <span class="done"> ✓ {dailyMoves} moves</span>}
          </button>
        </div>
        <button type="button" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

export interface ConfirmLeaveProps {
  onLeave(): void;
  onStay(): void;
}

export function ConfirmLeave({ onLeave, onStay }: ConfirmLeaveProps) {
  return (
    <div class="overlay" onClick={onStay}>
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="leave-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="leave-title">Leave this game?</h2>
        <div class="dialog-actions">
          <button type="button" onClick={onStay}>Stay</button>
          <button type="button" class="primary" onClick={onLeave}>Leave</button>
        </div>
      </div>
    </div>
  );
}
