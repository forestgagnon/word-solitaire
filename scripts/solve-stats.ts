import { readFileSync } from 'node:fs';
import { GAME_CONFIG, dealGame, type Pack } from '../src/game';
import { packFor } from '../src/content/packs';
import { solve } from '../src/solver/solver';
import { shortestLine } from '../src/solver/shorten';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return (i >= 0 ? process.argv[i + 1] : undefined) ?? fallback;
}

const seeds = Number(arg('seeds', '100'));
const maxNodes = Number(arg('maxNodes', '200000'));
const parNodes = Number(arg('parNodes', '2000'));
const core = JSON.parse(readFileSync(new URL('../content/packs/core.json', import.meta.url), 'utf8')) as Pack;
const packs: [string, Pack][] = [
  ['core', core],
  ['everyday', packFor(['everyday'])],
  ['everyday+trivia', packFor(['everyday', 'trivia'])],
];

function pct(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
}
const sortNum = (a: number[]) => a.slice().sort((x, y) => x - y);

console.log(`GAME_CONFIG (hard, draw 3) seeds=${seeds} maxNodes=${maxNodes} parNodes=${parNodes}`);
console.log('pack             solved%  unsolv%  unknown%  nodes med/p95  time ms med/p95  solution len med');
for (const [name, pack] of packs) {
  const counts = { solved: 0, unsolvable: 0, unknown: 0 };
  const nodes: number[] = [];
  const times: number[] = [];
  const lens: number[] = [];
  for (let i = 0; i < seeds; i++) {
    const state = dealGame(pack, GAME_CONFIG, `stats-${i}`);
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
    `${name.padEnd(16)} ${f(counts.solved)}  ${f(counts.unsolvable)}  ${f(counts.unknown)}   ` +
      `${pct(sn, 50)}/${pct(sn, 95)}`.padEnd(15) +
      `${pct(st, 50).toFixed(1)}/${pct(st, 95).toFixed(1)}`.padEnd(17) +
      `${pct(sortNum(lens), 50)}`,
  );
}

console.log('\npar (DFS line vs shortened line), everyday+trivia, same deals');
console.log('weight  dfs med/p95   par med/p95   shorten ms med/p95  total gen ms p95');
const parPack = packFor(['everyday', 'trivia']);
for (const weight of [Number(arg('weight', '6'))]) {
  const before: number[] = [];
  const after: number[] = [];
  const shortenMs: number[] = [];
  const totalMs: number[] = [];
  for (let i = 0; i < seeds; i++) {
    const state = dealGame(parPack, GAME_CONFIG, `stats-${i}`);
    const t0 = performance.now();
    const r = solve(state, { maxNodes });
    if (r.status !== 'solved') continue;
    const t1 = performance.now();
    const line = shortestLine(state, r.moves, { maxNodes: parNodes, weight, timeBudgetMs: 60_000 });
    const t2 = performance.now();
    before.push(r.moves.length);
    after.push(line.length);
    shortenMs.push(t2 - t1);
    totalMs.push(t2 - t0);
  }
  const b = sortNum(before);
  const a = sortNum(after);
  const sm = sortNum(shortenMs);
  console.log(
    `${String(weight).padEnd(7)} ${`${pct(b, 50)}/${pct(b, 95)}`.padEnd(13)} ${`${pct(a, 50)}/${pct(a, 95)}`.padEnd(13)} ` +
      `${pct(sm, 50).toFixed(0)}/${pct(sm, 95).toFixed(0)}`.padEnd(20) +
      `${pct(sortNum(totalMs), 95).toFixed(0)}`,
  );
}
