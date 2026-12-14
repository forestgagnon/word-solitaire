import { useEffect, useState } from 'preact/hooks';
import { Board } from '../components/Board';
import { SettingsSheet } from '../components/SettingsSheet';
import { Toolbar } from '../components/Toolbar';
import { WinDialog } from '../components/WinDialog';
import type { StorageLike } from '../ui/storage';
import { UpdateNotice } from './UpdateNotice';
import { defaultStorage, useGame } from './useGame';

export function App({ storage }: { storage?: StorageLike }) {
  const g = useGame(storage ?? defaultStorage());
  const [showSettings, setShowSettings] = useState(false);
  const [winDismissed, setWinDismissed] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (g.settings.theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', g.settings.theme);
  }, [g.settings.theme]);

  useEffect(() => {
    if (!g.won) setWinDismissed(false);
  }, [g.won]);

  useEffect(() => {
    if (!g.ui.shake) return;
    const t = setTimeout(g.clearShake, 400);
    return () => clearTimeout(t);
  }, [g.ui.shake]);

  const newGame = () => {
    g.newGame();
    setWinDismissed(false);
  };

  return (
    <div class="app">
      <UpdateNotice />
      <Board game={g.game} ui={g.ui} onTap={g.tap} />
      <Toolbar
        moves={g.game.moves}
        showMoves={g.settings.showMoves}
        canUndo={g.canUndo}
        onNew={newGame}
        onUndo={g.undo}
        onSettings={() => setShowSettings(true)}
      />
      {showSettings && (
        <SettingsSheet settings={g.settings} onChange={g.setSettings} onClose={() => setShowSettings(false)} />
      )}
      {g.won && !winDismissed && (
        <WinDialog moves={g.game.moves} onNew={newGame} onClose={() => setWinDismissed(true)} />
      )}
    </div>
  );
}
