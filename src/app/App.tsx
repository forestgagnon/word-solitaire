import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Board } from '../components/Board';
import { ConfirmLeave, ConfirmNew, NewMenu } from '../components/NewMenu';
import { Intro } from '../components/Intro';
import { SettingsSheet } from '../components/SettingsSheet';
import { StatsSheet } from '../components/StatsSheet';
import { Toast } from '../components/Toast';
import { Toolbar } from '../components/Toolbar';
import { ScoreBar } from '../components/ScoreBar';
import { WinDialog } from '../components/WinDialog';
import { scoredMoves } from '../game';
import { dailyKey, dailyLabel } from '../ui/daily';
import { announceMove } from '../ui/announce';
import { haptic } from '../ui/haptics';
import { prefersReducedMotion } from '../ui/flip';
import type { StorageLike } from '../ui/storage';
import { UpdateNotice } from './UpdateNotice';
import { defaultStorage, useGame } from './useGame';

type Sheet = 'none' | 'settings' | 'stats' | 'new' | 'confirm-daily' | 'confirm-new' | 'intro';
const CELEBRATE_MS = 1400;

export function App({ storage }: { storage?: StorageLike }) {
  const g = useGame(storage ?? defaultStorage());
  const [sheet, setSheet] = useState<Sheet>('none');
  const [winDismissed, setWinDismissed] = useState(false);
  const [introOpen, setIntroOpen] = useState(!g.settings.seenIntro);
  const [announcement, setAnnouncement] = useState('');
  const prevGame = useRef(g.game);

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

  useEffect(() => {
    const text = announceMove(prevGame.current, g.game);
    prevGame.current = g.game;
    if (text) setAnnouncement(text);
  }, [g.game]);

  const closeIntro = () => {
    setIntroOpen(false);
    if (sheet === 'intro') setSheet('settings');
    if (!g.settings.seenIntro) g.setSettings({ seenIntro: true });
  };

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

  const askNew = () => {
    if (g.inProgress) setSheet('confirm-new');
    else startNew();
  };

  const today = dailyKey(new Date());

  return (
    <div class={g.settings.showScore ? "app with-score" : "app"}>
      <UpdateNotice />
      {g.settings.showScore && <ScoreBar moves={scoredMoves(g.game)} par={g.meta.par} />}
      <Board game={g.game} ui={g.ui} dealing={g.dealing} celebrate={celebrating} onTap={g.tap} onDrop={(from, count, to) => {
          const ok = g.dropMove(from, count, to);
          if (!ok) haptic('invalid', g.settings.haptics);
          return ok;
        }} />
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
          onIntro={() => setSheet('intro')}
          onClose={() => setSheet('none')}
        />
      )}
      {sheet === 'stats' && (
        <StatsSheet stats={g.stats} onReset={g.resetStats} onClose={() => setSheet('settings')} />
      )}
      {sheet === 'new' && (
        <NewMenu
          dailyLabel={dailyLabel(today)}
          dailyMoves={g.stats.dailyResults[today] ?? null}
          onNew={askNew}
          onDaily={chooseDaily}
          onClose={() => setSheet('none')}
        />
      )}
      {sheet === 'confirm-new' && <ConfirmNew onNew={startNew} onCancel={() => setSheet('none')} />}
      {sheet === 'confirm-daily' && <ConfirmLeave onLeave={startDaily} onStay={() => setSheet('none')} />}
      {(introOpen || sheet === 'intro') && <Intro onClose={closeIntro} />}
      <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
      {g.won && !celebrating && !winDismissed && (
        <WinDialog moves={scoredMoves(g.game)} par={g.meta.par} onNew={startNew} onClose={() => setWinDismissed(true)} />
      )}
    </div>
  );
}
