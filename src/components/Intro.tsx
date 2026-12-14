import type { GameState } from '../game';
import { CardView } from './CardView';
import { Dialog } from './Dialog';

/** A tiny made-up deal so the illustration uses the real card components. */
const DEMO = {
  categoryOrder: ['birds'],
  categories: { birds: { id: 'birds', name: 'Birds', wordCount: 3 } },
} as unknown as GameState;

const CAT = { id: 'c:birds', kind: 'category', categoryId: 'birds', text: 'Birds' } as const;
const HERON = { id: 'w:birds:heron', kind: 'word', categoryId: 'birds', text: 'heron' } as const;
const OWL = { id: 'w:birds:owl', kind: 'word', categoryId: 'birds', text: 'owl' } as const;

const STEPS = [
  'Tap a card, then tap where it should go. Or drag it.',
  'Category cards open a slot at the top.',
  'Words go on their category’s slot.',
  'In the columns, stack words of the same category, one card at a time.',
  'Only three slots: choose which categories to open.',
  'The stock turns three cards at a time, and you can turn it over only twice.',
  'Turning the stock is free. Every card move counts against par.',
  'Fill a category to clear its slot. Clear them all to win.',
];

export function Intro({ onClose }: { onClose(): void }) {
  return (
    <Dialog labelledBy="intro-title" onClose={onClose} class="intro">
      <h2 id="intro-title">How to play</h2>
      <div class="intro-art" aria-hidden="true">
        <div class="intro-board" style={{ '--card-w': '56px', '--card-h': '78px' }}>
          <CardView game={DEMO} card={CAT} label="Birds" decorative />
          <span class="intro-arrow">{'→'}</span>
          <div class="intro-stack">
            <CardView game={DEMO} card={HERON} label="heron" style={{ top: 0 }} decorative />
            <CardView game={DEMO} card={OWL} label="owl" style={{ top: '26px' }} decorative />
          </div>
        </div>
      </div>
      <ol class="howto">
        {STEPS.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
      <div class="dialog-actions">
        <button type="button" class="primary" onClick={onClose}>Got it</button>
      </div>
    </Dialog>
  );
}
