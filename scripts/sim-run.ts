/**
 * Balance simulator for the roguelike run (R4 section 5).
 *
 *   npx tsx scripts/sim-run.ts --seeds 50 [--bot solver|greedy|both] [--floors]
 *
 * Plays whole runs with two bots and prints per-tier medians (par, grant, moves used,
 * fuel left after the floor), XP and levels per floor, the win rate and where runs end.
 *
 * - solver bot: plays the solver's short line on every floor (best case).
 * - greedy bot: plays only from what a player sees (face-up cards, waste top, slots,
 *   counts). It never reads face-down cards or the stock order, and uses no powers.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { DEFAULT_PACK_IDS, packFor } from '../src/content/packs';
import {
  applyMove,
  canMove,
  listLegalMoves,
  type GameState,
  type Move,
  type Pack,
} from '../src/game';
import { shortestLine, solve, type WinnableDeal } from '../src/solver';
import {
  altar,
  applyUpgrades,
  beginFloor,
  campfire,
  chooseDoor,
  dealWithRepair,
  closeChest,
  continueAfterFloor,
  giveUp,
  leaveShop,
  movesUsed,
  newRun,
  openChest,
  pickLevelUp,
  playMove,
  POWER_UPGRADES,
  shopBuy,
  type RunState,
  type Tier,
} from '../src/run';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return (i >= 0 ? process.argv[i + 1] : undefined) ?? fallback;
}
const SEEDS = Number(arg('seeds', '50'));
const BOT = arg('bot', 'both');
const SHOW_FLOORS = process.argv.includes('--floors');
const DEAL_NODES = 5000;
const DEAL_ATTEMPTS = 50;

const pack: Pack = packFor(DEFAULT_PACK_IDS);

/* ---------- deals (cached, shared by both bots) ---------- */

const dealCache = new Map<string, WinnableDeal>();
// --cache <file> keeps solved deals between invocations (the deals do not depend on the tuning knobs).
const CACHE = arg('cache', '');
if (CACHE && existsSync(CACHE)) {
  for (const [k, v] of Object.entries(JSON.parse(readFileSync(CACHE, 'utf8')) as Record<string, WinnableDeal>)) {
    dealCache.set(k, v);
  }
}
let dealMs = 0;
const dealStats = { total: 0, longLines: 0, repaired: 0, redealt: 0 };

/**
 * The deal the app would get, with the long-line repair from src/run/deal.ts: the
 * highest-par pick likes deals where the par search gave up, so the solver bot would
 * otherwise play a raw line of several hundred moves. The counts are printed at the end.
 */
function dealFor(run: RunState): WinnableDeal {
  const p = run.pendingDeal!;
  const key = `${p.seed}|${JSON.stringify(p.spec.config)}|${JSON.stringify(p.spec.mods)}|${p.spec.candidates}`;
  let d = dealCache.get(key);
  if (d) return d;
  const t0 = performance.now();
  const out = dealWithRepair(pack, p, { maxNodes: DEAL_NODES, maxAttempts: DEAL_ATTEMPTS });
  dealStats.total++;
  if (out.long) dealStats.longLines++;
  if (out.repaired) dealStats.repaired++;
  dealStats.redealt += out.redealt;
  d = out.deal;
  dealMs += performance.now() - t0;
  dealCache.set(key, d);
  return d;
}

/* ---------- bots ---------- */

type Bot = 'solver' | 'greedy';

/** What a player can see of a state: no face-down card ids, no stock order. */
function visibleKey(s: GameState): string {
  const cols = s.columns.map((c) => `${c.down.length}:${c.up.join(',')}`).join(';');
  const slots = s.slots.map((sl) => `${sl.categoryId ?? '-'}${sl.words.length}`).join(',');
  return `${cols}|${s.waste.join(',')}|${s.stock.length}|${slots}|${s.completed.length}`;
}


/** The greedy bot's choice, or null to give up. */
function greedyMove(s: GameState, seen: Map<string, number>): Move | null {
  const legal = listLegalMoves(s).filter(
    (m) => !(m.type === 'move' && (m.from.pile === 'pocket' || m.to.pile === 'pocket')),
  );
  const moves = legal.filter((m): m is Move & { type: 'move' } => m.type === 'move');
  const bySize = (a: Move & { type: 'move' }, b: Move & { type: 'move' }) => b.count - a.count;
  const isFresh = (m: Move) => !seen.has(visibleKey(applyMove(s, m)));

  // 0. Decoys go to the pit.
  const pit = moves.find((m) => m.to.pile === 'pit');
  if (pit) return pit;
  // 1. A word to an open slot that already has its category.
  const toOpen = moves
    .filter((m) => m.to.pile === 'slot' && s.slots[m.to.index]?.categoryId !== null)
    .sort(bySize)[0];
  if (toOpen) return toOpen;
  // 2. A category card to an empty slot.
  const toEmpty = moves
    .filter((m) => m.to.pile === 'slot' && s.slots[m.to.index]?.categoryId === null)
    .sort(bySize)[0];
  if (toEmpty) return toEmpty;
  // 3. A move that flips a face-down card.
  const flip = moves.find((m) => {
    if (m.from.pile !== 'column' || m.to.pile !== 'column') return false;
    const col = s.columns[m.from.index];
    return col !== undefined && col.down.length > 0 && m.count === col.up.length && isFresh(m);
  });
  if (flip) return flip;
  // 4. A column to column move that frees a run (never back into a state already seen).
  const shuffle = moves.find(
    (m) => m.from.pile === 'column' && m.to.pile === 'column' && isFresh(m),
  );
  if (shuffle) return shuffle;
  // 5. Draw, or recycle when the stock is empty.
  const draw = legal.find((m) => m.type === 'draw');
  if (draw) return draw;
  const recycle = legal.find((m) => m.type === 'recycle');
  if (recycle) return recycle;
  return null;
}

/** The solver's short line for the state the floor actually starts from (upgrade transforms included). */
function solverLine(run: RunState, deal: WinnableDeal): Move[] {
  const start = applyUpgrades(deal.state, run);
  if (start.config.drawCount === deal.state.config.drawCount) return deal.solution;
  const r = solve(start, { maxNodes: 200_000 });
  if (r.status !== 'solved') return [];
  return shortestLine(start, r.moves, { maxNodes: 80_000, timeBudgetMs: 20_000 });
}

/* ---------- one run ---------- */

interface FloorLog {
  step: number;
  tier: Tier;
  kind: string;
  par: number;
  grant: number;
  moves: number;
  fuelAfter: number;
  won: boolean;
  burned: number;
  xpAfter: number;
  levelAfter: number;
  levelsGained: number;
}

interface RunLog {
  floors: FloorLog[];
  won: boolean;
  endStep: number;
  hearts: number;
  fuel: number;
}

function playFloor(run: RunState, bot: Bot, deal: WinnableDeal, log: FloorLog[]): RunState {
  const levelBefore = run.level;
  run = beginFloor(run, { state: deal.state, par: deal.par });
  const seen = new Map<string, number>();
  const line = bot === 'solver' ? solverLine(run, deal) : [];
  let i = 0;
  for (let guard = 0; guard < 5000 && run.phase === 'floor'; guard++) {
    const f = run.floor!;
    const s = f.history.present;
    let move: Move | null;
    if (bot === 'solver') {
      move = line[i++] ?? null;
    } else {
      const key = visibleKey(s);
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      move = n > 3 ? null : greedyMove(s, seen);
    }
    if (!move || !canMove(s, move)) {
      run = giveUp(run).run;
    } else {
      run = playMove(run, move).run;
    }
    while (run.phase === 'levelup') run = pickLevelUp(run, 0);
  }
  while (run.phase === 'levelup') run = pickLevelUp(run, 0);
  const f = run.floor!;
  log.push({
    step: f.step,
    tier: f.tier,
    kind: f.kind,
    par: f.par,
    grant: f.grant,
    moves: movesUsed(f),
    fuelAfter: run.fuel,
    won: f.result === 'won',
    burned: f.burned,
    xpAfter: run.xp,
    levelAfter: run.level,
    levelsGained: run.level - levelBefore,
  });
  return continueAfterFloor(run);
}

function playRun(seed: string, bot: Bot): RunLog {
  let run = newRun(seed);
  const floors: FloorLog[] = [];
  for (let guard = 0; guard < 300 && run.phase !== 'over'; guard++) {
    switch (run.phase) {
      case 'map': {
        if (run.pendingDeal) {
          run = playFloor(run, bot, dealFor(run), floors);
        } else {
          const battle = run.doors.findIndex((d) => d.kind === 'battle');
          run = chooseDoor(run, battle >= 0 ? battle : 0);
        }
        break;
      }
      case 'levelup':
        run = pickLevelUp(run, 0);
        break;
      case 'chest':
        run = closeChest(openChest(run).run);
        break;
      case 'shop': {
        // The first affordable power, else leave.
        const idx = run.shop!.stock.findIndex(
          (it) => !it.sold && it.price <= run.gold && POWER_UPGRADES.includes(it.id),
        );
        const next = idx >= 0 ? shopBuy(run, idx) : run;
        run = next !== run ? next : leaveShop(run);
        break;
      }
      case 'campfire':
        run = campfire(run, { kind: 'heal' });
        break;
      case 'altar':
        run = altar(run, false);
        break;
      default:
        throw new Error(`stuck in ${run.phase}`);
    }
  }
  return { floors, won: run.won === true, endStep: run.step, hearts: run.hearts, fuel: run.fuel };
}

/* ---------- report ---------- */

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const pad = (v: string | number, w: number) => String(v).padStart(w);

function report(bot: Bot, logs: RunLog[]): void {
  const wins = logs.filter((l) => l.won).length;
  console.log(`\n== ${bot} bot: ${wins}/${logs.length} runs won (${Math.round((100 * wins) / logs.length)}%) ==`);
  console.log('tier  floors  par  grant  moves  fuel after  burned  won%   xp/levels gained');
  for (const tier of ['T1', 'T2', 'T3', 'boss'] as Tier[]) {
    const fl = logs.flatMap((l) => l.floors).filter((f) => f.tier === tier);
    if (fl.length === 0) continue;
    const col = (g: (f: FloorLog) => number) => median(fl.map(g));
    console.log(
      `${tier.padEnd(5)} ${pad(fl.length, 6)} ${pad(fmt(col((f) => f.par)), 4)} ${pad(fmt(col((f) => f.grant)), 6)} ${pad(fmt(col((f) => f.moves)), 6)} ${pad(fmt(col((f) => f.fuelAfter)), 11)} ${pad(fmt(col((f) => f.burned)), 7)} ${pad(Math.round((100 * fl.filter((f) => f.won).length) / fl.length), 4)}%   ${fmt(col((f) => f.levelsGained))} levels, level ${fmt(col((f) => f.levelAfter))} after`,
    );
  }
  console.log('by step (median): par grant moves fuel-after level-after  won%');
  for (let step = 0; step <= 6; step++) {
    const fl = logs.flatMap((l) => l.floors).filter((f) => f.step === step);
    if (fl.length === 0) continue;
    const col = (g: (f: FloorLog) => number) => median(fl.map(g));
    console.log(
      `  step ${step}: ${pad(fmt(col((f) => f.par)), 4)} ${pad(fmt(col((f) => f.grant)), 5)} ${pad(fmt(col((f) => f.moves)), 5)} ${pad(fmt(col((f) => f.fuelAfter)), 5)} ${pad(fmt(col((f) => f.levelAfter)), 5)}  ${pad(Math.round((100 * fl.filter((f) => f.won).length) / fl.length), 4)}%  (n=${fl.length})`,
    );
  }
  const ends = new Map<number, number>();
  for (const l of logs) if (!l.won) ends.set(l.endStep, (ends.get(l.endStep) ?? 0) + 1);
  const where = [...ends.entries()].sort((a, b) => a[0] - b[0]).map(([s, n]) => `step ${s}: ${n}`);
  console.log(`runs lost at: ${where.length > 0 ? where.join(', ') : 'none'}`);
  console.log(`median fuel at the end: ${fmt(median(logs.map((l) => l.fuel)))}, median hearts: ${fmt(median(logs.map((l) => l.hearts)))}`);
  if (SHOW_FLOORS) {
    for (const [i, l] of logs.entries()) {
      console.log(
        `  #${i} ${l.won ? 'WON ' : 'LOST'} ` +
          l.floors.map((f) => `${f.step}${f.won ? '+' : '-'}(p${f.par}/g${f.grant}/m${f.moves}/f${f.fuelAfter})`).join(' '),
      );
    }
  }
}

const t0 = performance.now();
console.log(`seeds=${SEEDS} bot=${BOT}`);
for (const bot of ['solver', 'greedy'] as Bot[]) {
  if (BOT !== 'both' && BOT !== bot) continue;
  const logs: RunLog[] = [];
  for (let i = 0; i < SEEDS; i++) logs.push(playRun(`sim-${i}`, bot));
  report(bot, logs);
}
if (CACHE) writeFileSync(CACHE, JSON.stringify(Object.fromEntries(dealCache)));
console.log(
  `\ndeals: ${dealStats.total}, par over the cap ${dealStats.longLines}, repaired by a longer search ${dealStats.repaired}, dealt again ${dealStats.redealt}`,
);
console.log(`deal generation ${(dealMs / 1000).toFixed(1)} s, total ${((performance.now() - t0) / 1000).toFixed(1)} s`);
