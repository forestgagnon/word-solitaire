import { Dialog } from './Dialog';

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
    <Dialog sheet labelledBy="new-title" onClose={onClose}>
        <h2 id="new-title">Start a game</h2>
        <div class="menu-list">
          <button type="button" onClick={onNew}>New game · {difficultyLabel}</button>
          <button type="button" onClick={onDaily}>
            Daily deal · {dailyLabel}
            {dailyMoves !== null && <span class="done"> ✓ {dailyMoves} moves</span>}
          </button>
        </div>
        <button type="button" onClick={onClose}>Cancel</button>
    </Dialog>
  );
}

export interface ConfirmLeaveProps {
  onLeave(): void;
  onStay(): void;
}

export function ConfirmLeave({ onLeave, onStay }: ConfirmLeaveProps) {
  return (
    <Dialog labelledBy="leave-title" onClose={onStay}>
        <h2 id="leave-title">Leave this game?</h2>
        <div class="dialog-actions">
          <button type="button" onClick={onStay}>Stay</button>
          <button type="button" class="primary" onClick={onLeave}>Leave</button>
        </div>
    </Dialog>
  );
}

export interface ConfirmNewProps {
  onNew(): void;
  onCancel(): void;
}

export function ConfirmNew({ onNew, onCancel }: ConfirmNewProps) {
  return (
    <Dialog labelledBy="confirm-new-title" onClose={onCancel}>
      <h2 id="confirm-new-title">Start a new game?</h2>
      <p>This one will be lost.</p>
      <div class="dialog-actions">
        <button type="button" onClick={onCancel}>Cancel</button>
        <button type="button" class="primary" onClick={onNew}>New game</button>
      </div>
    </Dialog>
  );
}
