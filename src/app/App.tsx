import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Board } from '../components/Board';
import { SettingsSheet } from '../components/SettingsSheet';
import { Toolbar } from '../components/Toolbar';
import { WinDialog } from '../components/WinDialog';
import { haptic } from '../ui/haptics';
import { prefersReducedMotion } from '../ui/flip';
import type { StorageLike } from '../ui/storage';
import { defaultStorage, useGame } from './useGame';

const CELEBRATE_MS = 1400;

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

  const prevMoves = useRef(g.game.moves);
  const prevDone = useRef(g.game.completed.length);
  const prevSeed = useRef(g.game.seed);
  useEffect(() => {
    const sameGame = prevSeed.current === g.game.seed;
    if (sameGame && g.game.completed.length > prevDone.current) haptic('complete', g.settings.haptics);
    else if (sameGame && g.game.moves > prevMoves.current) haptic('move', g.settings.haptics);
    prevSeed.current = g.game.seed;
    prevMoves.current = g.game.moves;
    prevDone.current = g.game.completed.length;
  }, [g.game]);

  useEffect(() => {
    if (g.ui.shake) haptic('invalid', g.settings.haptics);
  }, [g.ui.shake]);

  const [celebrating, setCelebrating] = useState(false);
  const wasWon = useRef(g.won);
  useLayoutEffect(() => {
    const started = g.won && !wasWon.current;
    wasWon.current = g.won;
    if (!g.won) setCelebrating(false);
    if (!started || prefersReducedMotion()) return;
    setCelebrating(true);
    const t = setTimeout(() => setCelebrating(false), CELEBRATE_MS);
    return () => clearTimeout(t);
  }, [g.won]);

  const newGame = () => {
    g.newGame();
    setWinDismissed(false);
  };

  return (
    <div class="app">
      <Board game={g.game} ui={g.ui} celebrate={celebrating} onTap={g.tap} onDrop={g.dropMove} />
      {celebrating && (
        <div class="confetti" aria-hidden="true">
          {Object.values(g.game.categories).flatMap((c, i) =>
            [c.name, ...Object.values(g.game.cards).filter((k) => k.kind === 'word' && k.categoryId === c.id).slice(0, 2).map((k) => k.text)].map(
              (text, j) => (
                <span key={`${c.id}-${j}`} style={{ '--x': `${(i * 37 + j * 23) % 90}%`, '--d': `${((i + j) % 5) * 90}ms` }}>
                  {text}
                </span>
              ),
            ),
          )}
        </div>
      )}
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
      {g.won && !celebrating && !winDismissed && (
        <WinDialog moves={g.game.moves} onNew={newGame} onClose={() => setWinDismissed(true)} />
      )}
    </div>
  );
}
