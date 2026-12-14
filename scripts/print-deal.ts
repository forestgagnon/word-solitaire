import { readFileSync } from 'node:fs';
import { GAME_CONFIG, dealGame, formatState, listLegalMoves } from '../src/game';
import type { Move, PileRef, Pack } from '../src/game';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  return v ?? fallback;
}

const pile = (p: PileRef): string =>
  p.pile === 'waste' || p.pile === 'pit'
    ? p.pile
    : p.pile === 'column'
      ? `col ${p.index + 1}`
      : `slot ${p.index + 1}`;

const describe = (m: Move): string =>
  m.type === 'move' ? `move ${m.count} from ${pile(m.from)} to ${pile(m.to)}` : m.type;

const seed = arg('seed', 'demo');
const preset = GAME_CONFIG;
const pack = JSON.parse(readFileSync(new URL('../content/packs/core.json', import.meta.url), 'utf8')) as Pack;

const state = dealGame(pack, preset, seed);
console.log(formatState(state));
console.log('\nlegal moves:');
for (const m of listLegalMoves(state)) console.log(`  ${describe(m)}`);
