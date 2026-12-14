import { useEffect, useState } from 'preact/hooks';
import type { RunApi } from '../../app/useRun';
import type { FxEvent, RunState } from '../../run';
import { warpMode } from '../../ui/warp';
import { Board } from '../Board';
import { ComboCounter, Hud } from './Hud';
import { Icon } from './icons';

interface Pop {
  key: string;
  cls: string;
  text: string;
  delay: number;
}

function popsFor(events: FxEvent[], run: RunState): { pops: Pop[]; banner: Pop | null } {
  const pops: Pop[] = [];
  let banner: Pop | null = null;
  let xp = 0;
  let gold = 0;
  let order = 0;
  const cats = run.floor?.history.present.categories ?? {};
  for (const e of events) {
    if (e.type === 'xp') xp += e.amount;
    else if (e.type === 'gold') gold += e.amount;
    else if (e.type === 'rune') pops.push({ key: `r${order}`, cls: 'pop-rune', text: e.label, delay: 120 * order++ });
    else if (e.type === 'refund') pops.push({ key: `f${order}`, cls: 'pop-refund', text: `-${e.amount} MOVES`, delay: 120 * order++ });
    else if (e.type === 'category') {
      banner = { key: `c${e.categoryId}`, cls: 'banner-cat', text: `${(cats[e.categoryId]?.name ?? 'CATEGORY').toUpperCase()} CLEARED`, delay: 0 };
    } else if (e.type === 'budgetLow') pops.push({ key: 'low', cls: 'pop-low', text: 'FUSE IS LOW!', delay: 200 });
    else if (e.type === 'secondWind') banner = { key: 'sw', cls: 'banner-cat', text: 'SECOND WIND', delay: 0 };
    else if (e.type === 'floorWon') banner = { key: 'won', cls: 'banner-cat won', text: 'FLOOR CLEARED', delay: 0 };
    else if (e.type === 'floorLost') banner = { key: 'lost', cls: 'banner-cat lost', text: 'FLOOR LOST', delay: 0 };
  }
  if (xp > 0) pops.unshift({ key: 'xp', cls: 'pop-xp', text: `+${xp} XP`, delay: 0 });
  if (gold > 0) pops.push({ key: 'gold', cls: 'pop-gold', text: `+${gold} GOLD`, delay: 160 });
  return { pops, banner };
}

function FxLayer({ fx, run }: { fx: RunApi['fx']; run: RunState }) {
  const [shown, setShown] = useState<{ id: number; pops: Pop[]; banner: Pop | null } | null>(null);
  useEffect(() => {
    if (fx.id === 0) return;
    const { pops, banner } = popsFor(fx.events, run);
    if (pops.length === 0 && !banner) return;
    setShown({ id: fx.id, pops, banner });
    const t = setTimeout(() => setShown((s) => (s && s.id === fx.id ? null : s)), 1600);
    return () => clearTimeout(t);
  }, [fx.id]);
  if (!shown) return null;
  return (
    <div class="fx-layer" aria-hidden="true" key={shown.id}>
      {shown.banner && <div class={'banner ' + shown.banner.cls}>{shown.banner.text}</div>}
      <div class="pops">
        {shown.pops.map((p) => (
          <span key={p.key} class={'pop ' + p.cls} style={{ '--delay': `${p.delay}ms` }}>
            {p.text}
          </span>
        ))}
      </div>
    </div>
  );
}

function Pips({ n, max = 6 }: { n: number; max?: number }) {
  if (n > max) return <span class="count">{n}</span>;
  return (
    <span class="charge-pips" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

export function FloorScreen({ api, onPause }: { api: RunApi; onPause(): void }) {
  const run = api.run!;
  const f = run.floor!;
  const game = f.history.present;
  const live = run.phase === 'floor' && f.result === null;
  const thirdEye = run.evolutions.includes('thirdEye');
  const canPeek = live && (thirdEye || f.peeksLeft > 0);
  const [impact, setImpact] = useState<'shake' | null>(null);
  const [flash, setFlash] = useState<'white' | 'red' | null>(null);

  useEffect(() => {
    if (api.fx.id === 0 || api.reduced) return;
    const t = api.fx.events.map((e) => e.type);
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (t.includes('category')) {
      setImpact('shake');
      setFlash('white');
      timers.push(setTimeout(() => setImpact(null), 450), setTimeout(() => setFlash(null), 140));
    }
    else if (t.includes('levelUp')) {
      setFlash('white');
      timers.push(setTimeout(() => setFlash(null), 140));
    }
    if (t.includes('floorLost') || t.includes('heartLost')) {
      setFlash('red');
      timers.push(setTimeout(() => setFlash(null), 700));
    }
    return () => timers.forEach(clearTimeout);
  }, [api.fx.id]);

  return (
    <div class={'floor' + (impact ? ' shaking' : '')}>
      <Hud run={run} fx={api.fx} reduced={api.reduced} />
      <div class="floor-main">
        <Board
          game={game}
          ui={api.ui}
          warp={warpMode(run.curses, f.traits)}
          peek={{ mode: api.peekMode, shown: api.peeked, onPeek: api.peekCard }}
          onTap={api.tap}
          onDrop={api.dropMove}
        />
        <ComboCounter combo={f.combo} overdrive={run.upgrades.overdrive ?? 0} />
        {api.peekMode && <div class="peek-note" role="status">Tap a face-down card to peek.</div>}
      </div>
      <nav class="action-bar" aria-label="Floor actions">
        <button type="button" class="act" onClick={api.undo} disabled={!live || f.undosLeft <= 0 || f.history.past.length === 0} aria-label={`Undo, ${f.undosLeft} left`}>
          <Icon name="rewind" size={26} />
          <span class="act-name">Undo</span>
          <Pips n={f.undosLeft} />
        </button>
        <button
          type="button"
          class={'act' + (api.peekMode ? ' active' : '')}
          onClick={api.togglePeek}
          disabled={!canPeek}
          aria-pressed={api.peekMode}
          aria-label={thirdEye ? 'Peek, unlimited' : `Peek, ${f.peeksLeft} left`}
        >
          <Icon name="peek" size={26} />
          <span class="act-name">Peek</span>
          {thirdEye ? <span class="count">&infin;</span> : <Pips n={f.peeksLeft} />}
        </button>
        <button type="button" class="act" onClick={api.hint} disabled={!live || f.hintsLeft <= 0 || api.hinting} aria-label={`Hint, ${f.hintsLeft} left`}>
          <Icon name="bulb" size={26} />
          <span class="act-name">Hint</span>
          <Pips n={f.hintsLeft} />
        </button>
        <button type="button" class="act" onClick={onPause} aria-label="Pause">
          <Icon name="pause" size={26} />
          <span class="act-name">Pause</span>
          <span class="charge-pips" aria-hidden="true" />
        </button>
      </nav>
      <FxLayer fx={api.fx} run={run} />
      {flash && <div class={'flash ' + flash} aria-hidden="true" />}
    </div>
  );
}
