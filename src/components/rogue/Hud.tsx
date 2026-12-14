import { useEffect, useState } from 'preact/hooks';
import { comboMultiplier, DOOR_DEFS, xpToNext, type RunState } from '../../run';
import { movesUsed } from '../../run';
import type { FxBatch } from '../../app/useRun';
import { Hearts, GoldBadge, Tray, traitInfo, useRoll } from './common';
import { Icon } from './icons';

const FLOORS = 9;

export function Hud({ run, fx, reduced }: { run: RunState; fx: FxBatch; reduced: boolean }) {
  const f = run.floor!;
  const need = xpToNext(run.level);
  const xpShown = useRoll(run.xp, reduced);
  const pct = Math.min(100, (xpShown / need) * 100);
  const used = movesUsed(f);
  const left = Math.max(0, f.budget - used);
  const frac = f.budget > 0 ? left / f.budget : 0;
  const heat = frac < 0.1 ? ' critical hot' : frac < 0.25 ? ' hot' : '';

  const [shattering, setShattering] = useState(0);
  useEffect(() => {
    const lost = fx.events.find((e) => e.type === 'heartLost');
    if (!lost || lost.type !== 'heartLost') return;
    setShattering(lost.amount);
    const t = setTimeout(() => setShattering(0), 1100);
    return () => clearTimeout(t);
  }, [fx.id]);

  const door = DOOR_DEFS[f.kind];
  return (
    <header class="hud">
      <div class="xp-row">
        <span class="level-badge" data-fx="level" aria-label={`Level ${run.level}`}>
          <small>LV</small>
          <b>{run.level}</b>
        </span>
        <div
          class={'xp-bar' + (xpShown !== run.xp ? ' filling' : '')}
          data-fx="xp"
          role="progressbar"
          aria-label="Experience"
          aria-valuemin={0}
          aria-valuemax={need}
          aria-valuenow={run.xp}
        >
          <i style={{ width: `${pct}%` }} />
          <span>
            {run.xp} / {need}
          </span>
        </div>
      </div>
      <div class="stat-row">
        <Hearts hearts={run.hearts} max={run.maxHearts} shattering={shattering} />
        <GoldBadge gold={run.gold} instant={reduced} />
        <span class="floor-tag">
          <Icon name={door.icon} size={20} />
          <b>
            FLOOR <span class="num">{f.step + 1} / {FLOORS}</span>
          </b>
          {f.traits.map((t) => (
            <span key={t} class="trait-chip" title={traitInfo(t).name}>
              <Icon name={traitInfo(t).icon} size={20} title={traitInfo(t).name} />
            </span>
          ))}
        </span>
      </div>
      <div class={'fuse' + heat} data-fx="fuse" role="img" aria-label={`Moves ${used} of ${f.budget}`}>
        <i style={{ width: `${frac * 100}%` }} />
        <span class="fuse-label">
          <Icon name="shortFuse" size={16} />
          <b>
            {used} / {f.budget}
          </b>
          <small>moves</small>
        </span>
      </div>
      <Tray run={run} compact />
    </header>
  );
}

export function ComboCounter({ combo, overdrive }: { combo: number; overdrive: number }) {
  const [crumble, setCrumble] = useState<number | null>(null);
  const [prev, setPrev] = useState(combo);
  useEffect(() => {
    if (combo === 0 && prev >= 2) {
      setCrumble(prev);
      const t = setTimeout(() => setCrumble(null), 700);
      setPrev(0);
      return () => clearTimeout(t);
    }
    setPrev(combo);
  }, [combo]);
  const n = crumble ?? combo;
  if (n < 2) return null;
  const mult = comboMultiplier(n, overdrive);
  const step = Math.min(6, Math.floor(n / 2));
  return (
    <div
      class={'combo' + (crumble ? ' crumble' : '') + ` step-${step}`}
      style={{ '--step': step }}
      data-fx="combo"
      key={crumble ? 'x' : combo}
      aria-hidden="true"
    >
      <b>x{n}</b>
      <span>COMBO</span>
      {mult > 1 && <small>XP x{mult}</small>}
    </div>
  );
}
