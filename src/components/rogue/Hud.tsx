import { useEffect, useRef, useState } from 'preact/hooks';
import { comboMultiplier, DOOR_DEFS, FUEL_LOW, STEPS, xpToNext, type RunState } from '../../run';
import type { FxBatch } from '../../app/useRun';
import { Hearts, GoldBadge, Tray, traitInfo, useRoll } from './common';
import { Icon } from './icons';

/** Fuel at which the gauge reads full (the tank can hold more; the number then keeps counting). */
const GAUGE_FULL = 60;
/** Fuel at or under which the tank pulses. */
export const FUEL_CRITICAL = 5;
const TICK_MS = 1700;

type Tick = { key: number; kind: 'grant' | 'burn'; text: string };

/**
 * The run's one fuel tank: a gauge, a big number, a "+N" tick when a floor adds its grant, hot under
 * FUEL_LOW and pulsing at FUEL_CRITICAL. A burned heart flies down into the tank and the tank fills.
 */
export function FuelTank({ fuel, fx, reduced }: { fuel: number; fx: FxBatch; reduced: boolean }) {
  const left = Math.max(0, fuel);
  // single moves change the number at once; a grant or a burn counts up
  const last = useRef(left);
  const jump = Math.abs(left - last.current) > 3;
  useEffect(() => {
    last.current = left;
  }, [left]);
  const shown = useRoll(left, reduced || !jump);
  const frac = Math.min(1, left / GAUGE_FULL);
  const heat = left <= FUEL_CRITICAL ? ' hot critical' : left < FUEL_LOW ? ' hot' : '';

  const [tick, setTick] = useState<Tick | null>(null);
  useEffect(() => {
    const grant = fx.events.find((e) => e.type === 'fuelGrant');
    const burn = fx.events.find((e) => e.type === 'fuelBurn');
    const next: Tick | null =
      burn && burn.type === 'fuelBurn'
        ? { key: fx.id, kind: 'burn', text: `+${burn.amount}` }
        : grant && grant.type === 'fuelGrant'
          ? { key: fx.id, kind: 'grant', text: `+${grant.amount}` }
          : null;
    if (!next) return;
    setTick(next);
    const t = setTimeout(() => setTick((c) => (c && c.key === next.key ? null : c)), TICK_MS);
    return () => clearTimeout(t);
  }, [fx.id]);

  return (
    <div class={'fuel' + heat + (tick?.kind === 'burn' ? ' burning' : '')} data-fx="fuel" role="img" aria-label={`Fuel ${left}`}>
      <span class="fuel-cap" aria-hidden="true">
        <Icon name="fuel" size={30} />
      </span>
      <span class="fuel-gauge" aria-hidden="true">
        <i style={{ width: `${frac * 100}%` }} />
        <em />
      </span>
      <span class="fuel-num">
        <b>{shown}</b>
        <small>FUEL</small>
      </span>
      {tick && (
        <span key={tick.key} class={'fuel-tick ' + tick.kind} aria-hidden="true">
          {tick.text}
        </span>
      )}
      {tick?.kind === 'burn' && (
        <span key={`h${tick.key}`} class="burn-heart" aria-hidden="true">
          <Icon name="heart" size={26} />
        </span>
      )}
    </div>
  );
}

export function Hud({ run, fx, reduced }: { run: RunState; fx: FxBatch; reduced: boolean }) {
  const f = run.floor!;
  const need = xpToNext(run.level);
  const xpShown = useRoll(run.xp, reduced);
  const pct = Math.min(100, (xpShown / need) * 100);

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
            FLOOR <span class="num">{f.step + 1} / {STEPS}</span>
          </b>
          {f.traits.map((t) => (
            <span key={t} class="trait-chip" title={traitInfo(t).name}>
              <Icon name={traitInfo(t).icon} size={20} title={traitInfo(t).name} />
            </span>
          ))}
        </span>
      </div>
      <FuelTank fuel={run.fuel} fx={fx} reduced={reduced} />
      <Tray run={run} compact />
    </header>
  );
}

export function ComboCounter({ combo, overdrive }: { combo: number; overdrive: number }) {
  const [crumble, setCrumble] = useState<number | null>(null);
  const [prev, setPrev] = useState(combo);
  useEffect(() => {
    if (combo === 0 && prev >= 3) {
      setCrumble(prev);
      const t = setTimeout(() => setCrumble(null), 700);
      setPrev(0);
      return () => clearTimeout(t);
    }
    setPrev(combo);
  }, [combo]);
  const n = crumble ?? combo;
  if (n < 3) return null;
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
