import { useEffect, useState } from 'preact/hooks';
import { Board } from '../components/Board';
import { ConfirmLeave, NewMenu } from '../components/NewMenu';
import { SettingsSheet } from '../components/SettingsSheet';
import { StatsSheet } from '../components/StatsSheet';
import { Toast } from '../components/Toast';
import { Toolbar } from '../components/Toolbar';
import { WinDialog } from '../components/WinDialog';
import { dailyKey, dailyLabel } from '../ui/daily';
import type { StorageLike } from '../ui/storage';
import { UpdateNotice } from './UpdateNotice';
import { defaultStorage, useGame } from './useGame';

type Sheet = 'none' | 'settings' | 'stats' | 'new' | 'confirm-daily';

export function App({ storage }: { storage?: StorageLike }) {
  const g = useGame(storage ?? defaultStorage());
  const [sheet, setSheet] = useState<Sheet>('none');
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

  const startNew = () => {
    setSheet('none');
    g.newGame();
    setWinDismissed(false);
  };
  const startDaily = () => {
    setSheet('none');
    g.startDaily();
    setWinDismissed(false);
  };
  const chooseDaily = () => {
    const key = dailyKey(new Date());
    const resuming = g.meta.mode === 'daily' && g.meta.date === key;
    if (!resuming && g.inProgress) setSheet('confirm-daily');
    else startDaily();
  };

  const today = dailyKey(new Date());
  const level = g.settings.difficulty[0]!.toUpperCase() + g.settings.difficulty.slice(1);

  return (
    <div class="app">
      <UpdateNotice />
      <Board game={g.game} ui={g.ui} dealing={g.dealing} onTap={g.tap} />
      <Toolbar
        moves={g.game.moves}
        par={g.meta.par}
        showMoves={g.settings.showMoves}
        canUndo={g.canUndo}
        hinting={g.hinting}
        onNew={() => setSheet('new')}
        onUndo={g.undo}
        onHint={g.hint}
        onSettings={() => setSheet('settings')}
      />
      {g.toast && <Toast id={g.toast.id} text={g.toast.text} onDone={g.dismissToast} />}
      {sheet === 'settings' && (
        <SettingsSheet
          settings={g.settings}
          onChange={g.setSettings}
          onStats={() => setSheet('stats')}
          onClose={() => setSheet('none')}
        />
      )}
      {sheet === 'stats' && (
        <StatsSheet stats={g.stats} onReset={g.resetStats} onClose={() => setSheet('settings')} />
      )}
      {sheet === 'new' && (
        <NewMenu
          difficultyLabel={level}
          dailyLabel={dailyLabel(today)}
          dailyMoves={g.stats.dailyResults[today] ?? null}
          onNew={startNew}
          onDaily={chooseDaily}
          onClose={() => setSheet('none')}
        />
      )}
      {sheet === 'confirm-daily' && <ConfirmLeave onLeave={startDaily} onStay={() => setSheet('none')} />}
      {g.won && !winDismissed && (
        <WinDialog moves={g.game.moves} par={g.meta.par} onNew={startNew} onClose={() => setWinDismissed(true)} />
      )}
    </div>
  );
}
