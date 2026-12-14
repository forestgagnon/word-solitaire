export interface ToolbarProps {
  moves: number;
  par: number | null;
  showMoves: boolean;
  canUndo: boolean;
  hinting: boolean;
  onNew(): void;
  onUndo(): void;
  onHint(): void;
  onSettings(): void;
}

export function Toolbar({ moves, par, showMoves, canUndo, hinting, onNew, onUndo, onHint, onSettings }: ToolbarProps) {
  return (
    <nav class="toolbar" aria-label="Game controls">
      <button type="button" onClick={onNew}>New</button>
      <button type="button" onClick={onUndo} disabled={!canUndo}>Undo</button>
      <button type="button" onClick={onHint} disabled={hinting}>Hint</button>
      {showMoves ? (
        <span class="moves" aria-live="polite">
          <span>Moves {moves}</span>
          {par !== null && (
            <>
              <span class="sep"> · </span>
              <span>Par {par}</span>
            </>
          )}
        </span>
      ) : (
        <span class="spacer" />
      )}
      <button type="button" onClick={onSettings}>Settings</button>
    </nav>
  );
}
