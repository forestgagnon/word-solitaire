import { PACKS } from '../content/packs';
import { canVibrate } from '../ui/haptics';
import type { Settings } from '../ui/settings';

export interface SettingsSheetProps {
  settings: Settings;
  onChange(partial: Partial<Settings>): void;
  onStats(): void;
  onClose(): void;
}

function Segmented<T extends string | number>(props: {
  label: string;
  value: T;
  options: { value: T; text: string }[];
  onPick(v: T): void;
}) {
  return (
    <div class="setting" role="group" aria-label={props.label}>
      <span class="setting-label">{props.label}</span>
      <div class="segmented">
        {props.options.map((o) => (
          <button
            type="button"
            key={String(o.value)}
            aria-pressed={o.value === props.value}
            class={o.value === props.value ? 'on' : ''}
            onClick={() => props.onPick(o.value)}
          >
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SettingsSheet({ settings, onChange, onStats, onClose }: SettingsSheetProps) {
  return (
    <div class="overlay sheet-overlay" onClick={onClose}>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="settings-title">Settings</h2>
        <Segmented
          label="Difficulty"
          value={settings.difficulty}
          options={[
            { value: 'easy', text: 'Easy' },
            { value: 'medium', text: 'Medium' },
            { value: 'hard', text: 'Hard' },
          ]}
          onPick={(difficulty) => onChange({ difficulty })}
        />
        <Segmented
          label="Draw"
          value={settings.drawCount}
          options={[
            { value: 1, text: '1 card' },
            { value: 3, text: '3 cards' },
          ]}
          onPick={(drawCount) => onChange({ drawCount: drawCount as 1 | 3 })}
        />
        <p class="note">Difficulty, draw and packs apply to your next game.</p>
        <div class="setting" role="group" aria-label="Word packs">
          <span class="setting-label">Word packs</span>
          <div class="pack-list">
            {PACKS.map((p) => {
              const on = settings.packs.includes(p.id);
              const last = on && settings.packs.length === 1;
              return (
                <label key={p.id} class="pack-option">
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={last}
                    onChange={(e) => {
                      const checked = (e.currentTarget as HTMLInputElement).checked;
                      const next = checked ? [...settings.packs, p.id] : settings.packs.filter((x) => x !== p.id);
                      if (next.length > 0) onChange({ packs: PACKS.map((x) => x.id).filter((id) => next.includes(id)) });
                    }}
                  />
                  {p.name}
                </label>
              );
            })}
          </div>
        </div>
        <label class="setting toggle">
          <span class="setting-label">Counted mode (show move count)</span>
          <input
            type="checkbox"
            checked={settings.showMoves}
            onChange={(e) => onChange({ showMoves: (e.currentTarget as HTMLInputElement).checked })}
          />
        </label>
        {canVibrate() && (
          <label class="setting toggle">
            <span class="setting-label">Vibration</span>
            <input
              type="checkbox"
              checked={settings.haptics}
              onChange={(e) => onChange({ haptics: (e.currentTarget as HTMLInputElement).checked })}
            />
          </label>
        )}
        <Segmented
          label="Theme"
          value={settings.theme}
          options={[
            { value: 'system', text: 'System' },
            { value: 'light', text: 'Light' },
            { value: 'dark', text: 'Dark' },
          ]}
          onPick={(theme) => onChange({ theme })}
        />
        <h3>How to play</h3>
        <ul class="howto">
          <li>Tap a category card to open it in a slot.</li>
          <li>Tap a word to send it to its category slot.</li>
          <li>Stack a card on another card of the same category, or move it to an empty column.</li>
          <li>Tap a card in a stack to move it and everything above it.</li>
          <li>Tap the stock to draw; tap it again when empty to recycle.</li>
          <li>Fill a slot with every word of its category to clear it. Clear all categories to win.</li>
        </ul>
        <p class="note">No ads. No tracking. Your progress stays on this device.</p>
        <div class="dialog-actions">
          <button type="button" onClick={onStats}>Stats</button>
          <button type="button" class="primary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
