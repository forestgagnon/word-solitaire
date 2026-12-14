export interface ToolbarProps {
  moves: number;
  showMoves: boolean;
  canUndo: boolean;
  onNew(): void;
  onUndo(): void;
  onSettings(): void;
}

export function Toolbar({ moves, showMoves, canUndo, onNew, onUndo, onSettings }: ToolbarProps) {
  return (
    <nav class="toolbar" aria-label="Game controls">
      <button type="button" onClick={onNew}>New</button>
      <button type="button" onClick={onUndo} disabled={!canUndo}>Undo</button>
      {showMoves && (
        <span class="moves" aria-live="polite">
          Moves: {moves}
        </span>
      )}
      <button type="button" onClick={onSettings}>Settings</button>
    </nav>
  );
}
