import { readFileSync } from 'node:fs';
import { PRESETS, dealGame, type Pack } from '../src/game';
import { solve } from '../src/solver/solver';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return (i >= 0 ? process.argv[i + 1] : undefined) ?? fallback;
}

const seeds = Number(arg('seeds', '200'));
const maxNodes = Number(arg('maxNodes', '200000'));
const only = arg('preset', '');
const names = (only ? [only] : Object.keys(PRESETS)) as (keyof typeof PRESETS)[];
for (const n of names) {
  if (!(n in PRESETS)) {
    console.error(`Unknown preset "${n}". Use easy, medium or hard.`);
    process.exit(1);
  }
}
const pack = JSON.parse(readFileSync(new URL('../content/packs/core.json', import.meta.url), 'utf8')) as Pack;

function pct(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
}
const sortNum = (a: number[]) => a.slice().sort((x, y) => x - y);

console.log(`seeds=${seeds} maxNodes=${maxNodes}`);
console.log('preset  solved%  unsolv%  unknown%  nodes med/p95  time ms med/p95  solution len med');
for (const name of names) {
  const counts = { solved: 0, unsolvable: 0, unknown: 0 };
  const nodes: number[] = [];
  const times: number[] = [];
  const lens: number[] = [];
  for (let i = 0; i < seeds; i++) {
    const state = dealGame(pack, PRESETS[name], `stats-${i}`);
    const t0 = performance.now();
    const r = solve(state, { maxNodes });
    times.push(performance.now() - t0);
    nodes.push(r.nodes);
    counts[r.status]++;
    if (r.status === 'solved') lens.push(r.moves.length);
  }
  const f = (n: number) => ((100 * n) / seeds).toFixed(1).padStart(6);
  const sn = sortNum(nodes);
  const st = sortNum(times);
  console.log(
    `${name.padEnd(7)} ${f(counts.solved)}  ${f(counts.unsolvable)}  ${f(counts.unknown)}   ` +
      `${pct(sn, 50)}/${pct(sn, 95)}`.padEnd(15) +
      `${pct(st, 50).toFixed(1)}/${pct(st, 95).toFixed(1)}`.padEnd(17) +
      `${pct(sortNum(lens), 50)}`,
  );
}
