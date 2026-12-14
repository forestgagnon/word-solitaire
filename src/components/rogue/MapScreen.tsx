import type { RunApi } from '../../app/useRun';
import { DOOR_DEFS, floorSpec, type Door, type FloorKind, type RunState } from '../../run';
import { BOSS_STEP, STEPS } from '../../run';
import { GoldBadge, Hearts, Tray, traitInfo } from './common';
import { Icon } from './icons';

function DoorCard({ door, run, index, disabled, onPick }: { door: Door; run: RunState; index: number; disabled: boolean; onPick(): void }) {
  const def = DOOR_DEFS[door.kind];
  const isFloor = door.kind === 'battle' || door.kind === 'elite' || door.kind === 'boss';
  const spec = isFloor ? floorSpec(run, run.step, door.kind as FloorKind, door.traits) : null;
  return (
    <button
      type="button"
      class={`door door-${door.kind}`}
      style={{ '--delay': `${index * 90}ms` }}
      disabled={disabled}
      onClick={onPick}
      aria-label={`${def.name}. ${def.desc}${door.traits.map((t) => ` ${traitInfo(t).name}: ${traitInfo(t).desc}`).join('')}`}
    >
      <span class="door-icon">
        <Icon name={def.icon} size={56} />
      </span>
      <span class="door-text">
        <span class="door-name">{def.name}</span>
        <span class="door-desc">{def.desc}</span>
        {spec && (
          <span class="door-meta">
            {spec.config.categories} categories, {spec.config.columns} columns, {spec.config.slots} slots
          </span>
        )}
        {door.traits.map((t) => (
          <span key={t} class="door-trait">
            <Icon name={traitInfo(t).icon} size={24} />
            <span>
              <b>{traitInfo(t).name}</b> {traitInfo(t).desc}
            </span>
          </span>
        ))}
      </span>
    </button>
  );
}

export function MapScreen({ api, onPause }: { api: RunApi; onPause(): void }) {
  const run = api.run!;
  const busy = run.pendingDeal !== null;
  return (
    <main class="screen map" aria-label="Map">
      <header class="map-head">
        <Hearts hearts={run.hearts} max={run.maxHearts} />
        <GoldBadge gold={run.gold} instant={api.reduced} />
        <span class="level-badge small" aria-label={`Level ${run.level}`}>
          <small>LV</small>
          <b>{run.level}</b>
        </span>
        <button type="button" class="icon-btn" onClick={onPause} aria-label="Menu">
          <Icon name="pause" size={22} />
        </button>
      </header>
      <div class="map-body">
        <ol class="rail" aria-label="Run progress">
          {Array.from({ length: STEPS }, (_, i) => STEPS - 1 - i).map((step) => (
            <li
              key={step}
              class={'node' + (step < run.step ? ' done' : '') + (step === run.step ? ' current' : '') + (step === BOSS_STEP ? ' boss' : '')}
              aria-current={step === run.step ? 'step' : undefined}
            >
              <span class="node-dot">
                {step === BOSS_STEP ? <Icon name="boss" size={22} /> : step < run.step ? <Icon name="star" size={14} /> : step + 1}
              </span>
              <span class="sr-only">{`Step ${step + 1}${step < run.step ? ', done' : step === run.step ? ', now' : ''}`}</span>
            </li>
          ))}
        </ol>
        <div class="doors">
          <h1 class="map-title">{run.step === BOSS_STEP ? 'THE BOSS' : run.doors.length === 1 ? 'THE ROAD' : 'CHOOSE A DOOR'}</h1>
          {run.doors.map((door, i) => (
            <DoorCard key={`${run.step}:${i}`} door={door} run={run} index={i} disabled={busy} onPick={() => api.chooseDoor(i)} />
          ))}
        </div>
      </div>
      <section class="map-tray" aria-label="Your upgrades and curses">
        <h2>Your gear</h2>
        <Tray run={run} />
      </section>
      {busy && (
        <div class="dealing" role="status">
          Dealing the floor...
        </div>
      )}
    </main>
  );
}
