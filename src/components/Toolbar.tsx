export interface ToolbarProps {
  canUndo: boolean;
  hinting: boolean;
  onNew(): void;
  onUndo(): void;
  onHint(): void;
  onSettings(): void;
}

export function Toolbar({ canUndo, hinting, onNew, onUndo, onHint, onSettings }: ToolbarProps) {
  return (
    <nav class="toolbar" aria-label="Game controls">
      <button type="button" onClick={onNew}>New</button>
      <button type="button" onClick={onUndo} disabled={!canUndo}>Undo</button>
      <button type="button" onClick={onHint} disabled={hinting}>Hint</button>
      <span class="spacer" />
      <button type="button" onClick={onSettings}>Settings</button>
    </nav>
  );
}
