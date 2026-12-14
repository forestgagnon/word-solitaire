import { useEffect, useRef, useState } from 'preact/hooks';
import { Toast } from '../components/Toast';
import { Backdrop } from '../components/rogue/common';
import { FloorScreen } from '../components/rogue/FloorScreen';
import { MapScreen } from '../components/rogue/MapScreen';
import { AltarScreen, CampfireScreen, ChestScreen, FloorEnd, LevelUpModal, ShopScreen } from '../components/rogue/Places';
import { PauseMenu, RunOverScreen, TitleScreen } from '../components/rogue/Title';
import type { FxEvent, KV, RunState } from '../run';
import { haptic } from '../ui/haptics';
import { FxCanvas } from '../components/FxCanvas';
import { UpdateNotice } from './UpdateNotice';
import { useRun } from './useRun';

const SETTLE_MS = 450;

function describe(e: FxEvent, run: RunState): string | null {
  switch (e.type) {
    case 'levelUp':
      return `Level up. Level ${e.level}.`;
    case 'category':
      return `${run.floor?.history.present.categories[e.categoryId]?.name ?? 'Category'} cleared.`;
    case 'floorWon':
      return 'Floor cleared.';
    case 'floorLost':
      return 'Floor lost.';
    case 'heartLost':
      return `Lost ${e.amount} ${e.amount === 1 ? 'heart' : 'hearts'}.`;
    case 'rune':
      return e.label.replace('!', '');
    default:
      return null;
  }
}

export function App({ store }: { store?: KV | null }) {
  const api = useRun(store);
  const { run } = api;
  const [paused, setPaused] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [modalReady, setModalReady] = useState(false);

  // Key events are spoken once, in order.
  useEffect(() => {
    if (!run || api.fx.id === 0) return;
    const text = api.fx.events.map((e) => describe(e, run)).filter(Boolean).join(' ');
    if (text) setAnnouncement(text);
    const kinds = api.fx.events.map((e) => e.type);
    if (kinds.includes('levelUp')) haptic('levelUp', api.settings.haptics);
    else if (kinds.includes('heartLost')) haptic('heart', api.settings.haptics);
    else if (kinds.includes('category')) haptic('complete', api.settings.haptics);
    else if (kinds.includes('xp') || kinds.includes('combo')) haptic('move', api.settings.haptics);
  }, [api.fx.id]);

  useEffect(() => {
    if (api.ui.shake) haptic('invalid', api.settings.haptics);
  }, [api.ui.shake]);

  // The level-up and floor-end panels wait a moment so the move that caused them can play out.
  const phase = run?.phase ?? null;
  const queue = run?.levelUp.queue ?? 0;
  const readyFor = useRef('');
  useEffect(() => {
    if (phase !== 'levelup' && phase !== 'floorEnd') {
      setModalReady(false);
      readyFor.current = '';
      return;
    }
    const key = `${phase}:${queue}`;
    if (readyFor.current === key) return;
    const chained = readyFor.current.startsWith('levelup') && phase === 'levelup';
    readyFor.current = key;
    if (chained || api.reduced) {
      setModalReady(true);
      return;
    }
    setModalReady(false);
    const t = setTimeout(() => setModalReady(true), SETTLE_MS);
    return () => clearTimeout(t);
  }, [phase, queue]);

  let body;
  if (!run || api.onTitle) {
    body = <TitleScreen api={api} />;
  } else {
    switch (run.phase) {
      case 'map':
        body = <MapScreen api={api} onPause={() => setPaused(true)} />;
        break;
      case 'floor':
      case 'levelup':
      case 'floorEnd':
        body = (
          <>
            <FloorScreen api={api} onPause={() => setPaused(true)} />
            {run.phase === 'levelup' && modalReady && <LevelUpModal run={run} api={api} />}
            {run.phase === 'floorEnd' && modalReady && <FloorEnd run={run} api={api} />}
          </>
        );
        break;
      case 'chest':
        body = <ChestScreen run={run} api={api} />;
        break;
      case 'shop':
        body = <ShopScreen run={run} api={api} />;
        break;
      case 'campfire':
        body = <CampfireScreen run={run} api={api} />;
        break;
      case 'altar':
        body = <AltarScreen run={run} api={api} />;
        break;
      case 'over':
        body = <RunOverScreen run={run} api={api} />;
        break;
    }
  }

  return (
    <div class={'app' + (api.reduced ? ' reduced' : '') + (api.settings.reducedMotion === 'off' ? ' motion-full' : '')} data-phase={api.onTitle || !run ? 'title' : run.phase}>
      <Backdrop />
      <UpdateNotice />
      {body}
      <FxCanvas api={api} />
      {paused && run && !api.onTitle && <PauseMenu api={api} onClose={() => setPaused(false)} />}
      {api.toast && <Toast id={api.toast.id} text={api.toast.text} onDone={api.dismissToast} />}
      <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
