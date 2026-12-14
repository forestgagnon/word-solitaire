import type { RunApi } from '../../app/useRun';
import { SCORE, score, type RunState } from '../../run';
import { Dialog } from '../Dialog';
import { Icon } from './icons';

function Logo() {
  const word = (w: string, row: number) =>
    w.split('').map((ch, i) => (
      <span key={`${row}${i}`} class="logo-letter" style={{ '--i': i + row * 5 }} aria-hidden="true">
        {ch}
      </span>
    ));
  return (
    <h1 class="logo" aria-label="Word Rogue">
      <span class="logo-row">{word('WORD', 0)}</span>
      <span class="logo-row rogue">{word('ROGUE', 1)}</span>
    </h1>
  );
}

export function SoundToggle({ api }: { api: RunApi }) {
  const on = api.settings.sound;
  return (
    <button type="button" class="btn ghost" aria-pressed={on} onClick={() => api.setSettings({ sound: !on })}>
      <Icon name={on ? 'sound' : 'soundOff'} size={22} /> Sound {on ? 'on' : 'off'}
    </button>
  );
}

function Records({ api }: { api: RunApi }) {
  const rec = api.records;
  return (
    <dl class="records" aria-label="Records">
      <div>
        <dt>Best score</dt>
        <dd>{rec.bestScore}</dd>
      </div>
      <div>
        <dt>Best floor</dt>
        <dd>{rec.bestStep}</dd>
      </div>
      <div>
        <dt>Runs</dt>
        <dd>{rec.runsStarted}</dd>
      </div>
      <div>
        <dt>Wins</dt>
        <dd>{rec.runsWon}</dd>
      </div>
    </dl>
  );
}

export function TitleScreen({ api }: { api: RunApi }) {
  return (
    <main class="screen title" aria-label="Title">
      <div class="title-art" aria-hidden="true">
        <Icon name="battle" size={44} />
        <Icon name="crown" size={44} />
        <Icon name="elite" size={44} />
      </div>
      <Logo />
      <p class="tagline">Seven floors. One tank of fuel. Beat the boss.</p>
      <div class="title-actions">
        {api.hasSaved ? (
          <>
            <button type="button" class="btn primary big" onClick={api.continueRun}>
              Continue
            </button>
            <button type="button" class="btn ghost" onClick={api.startRun}>
              New run
            </button>
          </>
        ) : (
          <button type="button" class="btn primary big" onClick={api.startRun}>
            Start run
          </button>
        )}
        <SoundToggle api={api} />
      </div>
      <Records api={api} />
    </main>
  );
}

export function RunOverScreen({ run, api }: { run: RunState; api: RunApi }) {
  const won = run.won === true;
  const total = score(run);
  const rows: [string, string][] = [
    [`Floors cleared x ${SCORE.perFloor}`, String(run.floorsCleared * SCORE.perFloor)],
    [`Level ${run.level} x ${SCORE.perLevel}`, String(run.level * SCORE.perLevel)],
    ['Gold', String(run.gold)],
  ];
  if (run.bossCleared) rows.push(['Boss cleared', String(SCORE.bossBonus)]);
  const best = total > 0 && total >= api.records.bestScore;
  return (
    <main class={'screen over ' + (won ? 'won' : 'lost')} aria-label={won ? 'Victory' : 'Run over'}>
      <h1 class="screen-title big slam">{won ? 'VICTORY!' : 'RUN OVER'}</h1>
      <ul class="tally">
        {rows.map(([k, v], i) => (
          <li key={k} style={{ '--delay': `${250 + i * 200}ms` }}>
            <span>{k}</span>
            <b>{v}</b>
          </li>
        ))}
        <li class="total" style={{ '--delay': `${250 + rows.length * 200}ms` }}>
          <span>Score</span>
          <b>{total}</b>
        </li>
      </ul>
      {best && <p class="new-best">NEW BEST SCORE</p>}
      <Records api={api} />
      <button type="button" class="btn primary big" onClick={api.startRun}>
        New run
      </button>
      <button type="button" class="btn ghost" onClick={api.toTitle}>
        Title
      </button>
    </main>
  );
}

export function PauseMenu({ api, onClose }: { api: RunApi; onClose(): void }) {
  const run = api.run;
  const s = api.settings;
  const floorLive = run?.phase === 'floor' && run.floor?.result === null;
  const motion = (v: 'system' | 'on' | 'off') => (
    <button type="button" class={'seg' + (s.reducedMotion === v ? ' on' : '')} aria-pressed={s.reducedMotion === v} onClick={() => api.setSettings({ reducedMotion: v })}>
      {v === 'system' ? 'System' : v === 'on' ? 'On' : 'Off'}
    </button>
  );
  return (
    <Dialog labelledBy="pause-title" onClose={onClose} class="pause">
      <h2 id="pause-title" class="screen-title small">
        PAUSED
      </h2>
      <div class="pause-list">
        <button type="button" class="btn primary big" onClick={onClose}>
          Resume
        </button>
        {floorLive && (
          <button
            type="button"
            class="btn danger"
            onClick={() => {
              onClose();
              api.giveUp();
            }}
          >
            Give up floor
          </button>
        )}
        <button
          type="button"
          class="btn"
          onClick={() => {
            onClose();
            api.startRun();
          }}
        >
          Restart run
        </button>
        <button
          type="button"
          class="btn ghost"
          onClick={() => {
            onClose();
            api.toTitle();
          }}
        >
          Quit to title
        </button>
      </div>
      <div class="setting">
        <span>Sound</span>
        <button type="button" class={'seg' + (s.sound ? ' on' : '')} aria-pressed={s.sound} onClick={() => api.setSettings({ sound: !s.sound })}>
          {s.sound ? 'On' : 'Off'}
        </button>
      </div>
      <div class="setting">
        <span>Haptics</span>
        <button type="button" class={'seg' + (s.haptics ? ' on' : '')} aria-pressed={s.haptics} onClick={() => api.setSettings({ haptics: !s.haptics })}>
          {s.haptics ? 'On' : 'Off'}
        </button>
      </div>
      <div class="setting">
        <span>Reduced motion</span>
        <span class="segmented">
          {motion('system')}
          {motion('on')}
          {motion('off')}
        </span>
      </div>
    </Dialog>
  );
}
