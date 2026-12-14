import {
  applyBury,
  applyDig,
  canMove,
  canUndo,
  createHistory,
  createRng,
  isWon,
  play,
  undo as undoHistory,
  type CardId,
  type GameState,
  type Move,
  type PileRef,
  type Rng,
} from '../game';
import {
  CURSES,
  EVOLUTION_IDS,
  RUNE_IDS,
  UPGRADES,
  UPGRADE_IDS,
} from './catalog';
import { applyUpgrades, floorGrant, floorSpec, level as lvl } from './floor';
import { makeDoors } from './map';
import { applyXp, checkRunes, computeScore, goldGain, plainXp, undoCharges, wordXp } from './score';
import {
  BOSS_HEART_COST,
  BURN_FUEL,
  CHEST_ROLLS,
  CLEANSE_PRICE,
  FUEL_LOW,
  GOLD_CATEGORY,
  GOLD_WIN,
  HEAL_PRICE,
  MAGNET_REFUND,
  OFFER_SIZE,
  PERFECT_GOLD,
  PRICE,
  RARITY_WEIGHT,
  RESERVE_NOW,
  SHOP_POWER_OFFERS,
  SHOP_REROLL_PRICE,
  SHOP_STOCK,
  SKIP_GOLD,
  START_FUEL,
  START_HEARTS,
  TIERS,
  UNDER_GRANT_GOLD,
  XP_CATEGORY,
  XP_WIN,
  XP_WORD,
  REWIND_UNDOS,
} from './tuning';
import type {
  ChestResult,
  CurseId,
  Door,
  EvolutionId,
  FloorKind,
  FloorState,
  FxEvent,
  FxResult,
  RunState,
  ShopState,
  UpgradeId,
} from './types';

/* ---------- helpers ---------- */

/** Shallow copy with the nested objects that get edited copied too. Arrays are replaced, never edited. */
function draft(run: RunState): RunState {
  return {
    ...run,
    upgrades: { ...run.upgrades },
    levelUp: { ...run.levelUp },
    floor: run.floor ? { ...run.floor } : null,
    chest: run.chest ? { ...run.chest } : null,
    shop: run.shop ? { ...run.shop } : null,
  };
}

function weightedPick<T>(rng: Rng, items: readonly T[], weight: (t: T) => number): T {
  const total = items.reduce((n, t) => n + weight(t), 0);
  let r = rng() * total;
  for (const t of items) {
    r -= weight(t);
    if (r < 0) return t;
  }
  return items[items.length - 1] as T;
}

function weightedSample<T>(rng: Rng, items: readonly T[], n: number, weight: (t: T) => number): T[] {
  const pool = items.slice();
  const out: T[] = [];
  while (out.length < n && pool.length > 0) {
    const t = weightedPick(rng, pool, weight);
    out.push(t);
    pool.splice(pool.indexOf(t), 1);
  }
  return out;
}

function open(run: RunState): UpgradeId[] {
  return UPGRADE_IDS.filter((id) => lvl(run, id) < UPGRADES[id].maxLevel);
}
const rarityWeight = (id: UpgradeId): number => RARITY_WEIGHT[UPGRADES[id].rarity];

function floorLive(r: RunState): boolean {
  return r.floor !== null && r.floor.result === null;
}

export function movesUsed(f: FloorState): number {
  return Math.max(0, f.history.present.moves - f.refund);
}

/* ---------- start ---------- */

export function newRun(seed: string): RunState {
  return {
    v: 1,
    seed,
    step: 0,
    phase: 'map',
    hearts: START_HEARTS,
    maxHearts: START_HEARTS,
    fuel: START_FUEL,
    xp: 0,
    level: 1,
    gold: 0,
    upgrades: {},
    evolutions: [],
    curses: [],
    doors: makeDoors(seed, 0),
    retry: 0,
    pendingDeal: null,
    floor: null,
    levelUp: { queue: 0, offer: null, rerolls: 0, resume: 'floor' },
    chest: null,
    shop: null,
    secondWindUsed: false,
    floorsCleared: 0,
    bossCleared: false,
    chestsOpened: 0,
    won: null,
  };
}

export function score(run: RunState): number {
  return computeScore(run);
}

function advance(r: RunState): void {
  r.step += 1;
  r.doors = makeDoors(r.seed, r.step);
  r.phase = 'map';
  r.floor = null;
  r.chest = null;
  r.shop = null;
  r.retry = 0;
  r.pendingDeal = null;
}

function floorSeed(r: RunState, step: number): string {
  return `${r.seed}:floor:${step}:${r.retry}`;
}

function floorDeal(r: RunState, door: Door): void {
  const kind = door.kind as FloorKind;
  r.pendingDeal = {
    step: r.step,
    kind,
    spec: floorSpec(r, r.step, kind, door.traits),
    seed: floorSeed(r, r.step),
  };
}

/** Picks a door on the map. Floors set `pendingDeal`; the other doors open their screen. */
export function chooseDoor(run: RunState, index: number): RunState {
  if (run.phase !== 'map' || run.pendingDeal) return run;
  const door = run.doors[index];
  if (!door) return run;
  const r = draft(run);
  switch (door.kind) {
    case 'battle':
    case 'elite':
    case 'boss':
      floorDeal(r, door);
      break;
    case 'shop':
      r.shop = { stock: shopStock(r, 0), rerolls: 0 };
      r.phase = 'shop';
      break;
    case 'campfire':
      r.phase = 'campfire';
      break;
    case 'altar':
      r.phase = 'altar';
      break;
  }
  return r;
}

/**
 * Starts the floor for `pendingDeal` with the solver-checked deal the UI fetched.
 * The grant comes from the deal's par as the solver saw it; upgrade transforms
 * (slot, column, pockets, stock turn) are applied to the state afterwards.
 */
export function beginFloorFx(run: RunState, deal: { state: GameState; par: number }): FxResult {
  const p = run.pendingDeal;
  if (run.phase !== 'map' || !p) return { run, events: [] };
  const r = draft(run);
  r.pendingDeal = null;
  r.phase = 'floor';
  const grant = floorGrant(deal.par, p.spec.grantMult, run, TIERS[p.spec.tier].parCap);
  r.fuel = run.fuel + grant;
  r.floor = {
    step: p.step,
    kind: p.kind,
    tier: p.spec.tier,
    traits: p.spec.traits,
    history: createHistory(applyUpgrades(deal.state, run)),
    par: deal.par,
    grant,
    fuelBefore: run.fuel,
    refund: 0,
    burned: 0,
    buryLeft: lvl(run, 'bury'),
    digLeft: lvl(run, 'dig'),
    charges: [],
    shortWords: 0,
    undosLeft: undoCharges(lvl(run, 'rewind')),
    peeksLeft: lvl(run, 'peek'),
    hintsLeft: lvl(run, 'oracle'),
    combo: 0,
    scoredCards: [],
    completedRewarded: [],
    lastPlacedWord: null,
    result: null,
    rewards: { xp: 0, gold: 0, efficiencyGold: 0 },
    heartsLost: 0,
  };
  return { run: r, events: [{ type: 'fuelGrant', amount: grant }] };
}

export function beginFloor(run: RunState, deal: { state: GameState; par: number }): RunState {
  return beginFloorFx(run, deal).run;
}

/* ---------- upgrades ---------- */

/** Adds one level to an upgrade, applying its immediate effects. False if maxed. */
function grantUpgrade(r: RunState, id: UpgradeId): boolean {
  const def = UPGRADES[id];
  const cur = r.upgrades[id] ?? 0;
  if (cur >= def.maxLevel) return false;
  r.upgrades[id] = cur + 1;
  if (id === 'vitality') {
    r.maxHearts += 1;
    r.hearts = Math.min(r.maxHearts, r.hearts + 1);
  }
  if (id === 'reserve') r.fuel += RESERVE_NOW;
  if (floorLive(r)) {
    const f = r.floor as FloorState;
    if (id === 'rewind') f.undosLeft += REWIND_UNDOS;
    if (id === 'bury') f.buryLeft += 1;
    if (id === 'dig') f.digLeft += 1;
    if (id === 'peek') f.peeksLeft += 1;
    if (id === 'oracle') f.hintsLeft += 1;
  }
  return true;
}

function addGold(r: RunState, base: number, ev: FxEvent[], cardId?: CardId): number {
  const amount = goldGain(base, r.upgrades.greed ?? 0);
  r.gold += amount;
  ev.push(cardId === undefined ? { type: 'gold', amount } : { type: 'gold', amount, cardId });
  return amount;
}

function addXp(r: RunState, amount: number, ev: FxEvent[], cardId?: CardId): void {
  if (amount <= 0) return;
  ev.push(cardId === undefined ? { type: 'xp', amount } : { type: 'xp', amount, cardId });
  const res = applyXp(r.level, r.xp, amount);
  r.xp = res.xp;
  for (let i = 1; i <= res.levels; i++) ev.push({ type: 'levelUp', level: r.level + i });
  r.level = res.level;
  r.levelUp.queue += res.levels;
}

/* ---------- playing ---------- */

function slotWordSet(s: GameState): Set<CardId> {
  const out = new Set<CardId>();
  for (const slot of s.slots) for (const id of slot.words) out.add(id);
  if (s.completed.length > 0) {
    for (const c of Object.values(s.cards)) {
      if (c.kind === 'word' && s.completed.includes(c.categoryId)) out.add(c.id);
    }
  }
  return out;
}

/** Cards a legal slot move picks up, in order. */
function movedCards(prev: GameState, move: Move): CardId[] {
  if (move.type !== 'move') return [];
  if (move.from.pile === 'waste') return prev.waste.slice(-1);
  if (move.from.pile === 'column') {
    const col = prev.columns[move.from.index];
    return col ? col.up.slice(col.up.length - move.count) : [];
  }
  return [];
}

/** Ends the floor as lost. `cost` hearts are taken (the caller has already applied any free pass). */
function lose(r: RunState, ev: FxEvent[], cost: number): void {
  const f = r.floor as FloorState;
  f.result = 'lost';
  ev.push({ type: 'floorLost' });
  if (cost > 0) {
    r.hearts = Math.max(0, r.hearts - cost);
    f.heartsLost += cost;
    ev.push({ type: 'heartLost', amount: cost });
  }
}

/** Fuel hit 0: lose a heart (the first is free with Second Wind) and gain BURN_FUEL, or lose the floor at 0 hearts. */
function burn(r: RunState, ev: FxEvent[]): void {
  const f = r.floor as FloorState;
  let free = false;
  if ((r.upgrades.secondWind ?? 0) > 0 && !r.secondWindUsed) {
    r.secondWindUsed = true;
    free = true;
    ev.push({ type: 'secondWind' });
  }
  if (!free) {
    r.hearts = Math.max(0, r.hearts - 1);
    f.heartsLost += 1;
    ev.push({ type: 'heartLost', amount: 1 });
    if (r.hearts <= 0) {
      f.result = 'lost';
      ev.push({ type: 'floorLost' });
      return;
    }
  }
  r.fuel += BURN_FUEL;
  f.burned += BURN_FUEL;
  ev.push({ type: 'fuelBurn', amount: BURN_FUEL, free });
}

function win(r: RunState, ev: FxEvent[]): void {
  const f = r.floor as FloorState;
  f.result = 'won';
  r.floorsCleared += 1;
  if (f.kind === 'boss') r.bossCleared = true;
  ev.push({ type: 'floorWon' });
  const xp = plainXp(XP_WIN[f.kind], lvl(r, 'wisdom'));
  const used = movesUsed(f);
  const efficiency = used <= f.par ? PERFECT_GOLD : used < f.grant ? UNDER_GRANT_GOLD : 0;
  const base = GOLD_WIN[f.kind] + efficiency;
  f.rewards = { xp, gold: goldGain(base, lvl(r, 'greed')), efficiencyGold: efficiency };
  addXp(r, xp, ev);
  addGold(r, base, ev);
}

/**
 * Sets the phase after an action that may have queued level-ups or ended the floor.
 * Order: the move is scored in full (words, categories, runes, refunds), then the
 * win or a fuel burn is checked and its rewards are added, then, if any level-ups
 * are queued, play stops in 'levelup' (resuming in 'floorEnd' when the floor is over),
 * otherwise the phase becomes 'floorEnd' when the floor ended.
 */
function settle(r: RunState): void {
  const f = r.floor as FloorState;
  if (r.levelUp.queue > 0) {
    ensureOffer(r);
  }
  if (r.levelUp.queue > 0) {
    r.levelUp.resume = f.result ? 'floorEnd' : 'floor';
    r.phase = 'levelup';
  } else if (f.result) {
    r.phase = 'floorEnd';
  }
}

export function playMove(run: RunState, move: Move): FxResult {
  const none: FxResult = { run, events: [] };
  const f0 = run.floor;
  if (run.phase !== 'floor' || !f0 || f0.result) return none;
  const prev = f0.history.present;
  if (!canMove(prev, move)) return none;

  const history = play(f0.history, move);
  const next = history.present;
  const r = draft(run);
  const f = r.floor as FloorState;
  f.history = history;
  f.charges = [...f0.charges, { bury: f0.buryLeft, dig: f0.digLeft }];
  const fuelBefore = r.fuel;
  r.fuel -= 1;
  const ev: FxEvent[] = [];

  const prevSet = slotWordSet(prev);
  const nextSet = slotWordSet(next);
  const placed =
    move.type === 'move' && move.to.pile === 'slot'
      ? movedCards(prev, move).filter(
          (id) => prev.cards[id]?.kind === 'word' && nextSet.has(id) && !prevSet.has(id),
        )
      : [];

  let combo = f.combo;
  if (placed.length > 0) {
    combo += 1;
    ev.push({ type: 'combo', n: combo });
  } else if (combo > 0) {
    combo = 0;
    ev.push({ type: 'comboBreak' });
  }

  const wisdom = lvl(r, 'wisdom');
  const overdrive = lvl(r, 'overdrive');
  const polyglot = r.evolutions.includes('polyglot');
  const midas = r.evolutions.includes('midas');
  const scored = f.scoredCards.slice();
  let last = f.lastPlacedWord;
  let refund = 0;
  const comboForXp = combo;

  for (const id of placed) {
    if (scored.includes(id)) continue;
    scored.push(id);
    const card = prev.cards[id]!;
    addXp(r, wordXp(XP_WORD, comboForXp, overdrive, wisdom), ev, id);
    if (midas) addGold(r, 1, ev, id);
    const catName = prev.categories[card.categoryId]?.name ?? '';
    const prevText = last ? (prev.cards[last]?.text ?? null) : null;
    for (const hit of checkRunes(card.text, catName, prevText, r.upgrades, polyglot)) {
      if (hit.id === 'runeShort') {
        // Every second short word pays out.
        f.shortWords += 1;
        if (f.shortWords % 2 === 1) continue;
      }
      ev.push({ type: 'rune', id: hit.id, label: hit.label, cardId: id });
      if (hit.xp > 0) addXp(r, hit.xp, ev, id);
      if (hit.gold > 0) addGold(r, hit.gold, ev, id);
      if (hit.combo > 0) {
        combo += hit.combo;
        ev.push({ type: 'combo', n: combo });
      }
      refund += hit.refund;
    }
    last = id;
  }

  const rewarded = f.completedRewarded.slice();
  for (const cat of next.completed) {
    if (prev.completed.includes(cat) || rewarded.includes(cat)) continue;
    rewarded.push(cat);
    ev.push({
      type: 'category',
      categoryId: cat,
      slot: move.type === 'move' && move.to.pile === 'slot' ? move.to.index : 0,
    });
    addXp(r, plainXp(XP_CATEGORY, wisdom), ev);
    addGold(r, GOLD_CATEGORY * (midas ? 2 : 1), ev);
    refund += MAGNET_REFUND * lvl(r, 'magnet');
    if (r.evolutions.includes('chronomancer')) {
      f.undosLeft = Math.max(f.undosLeft, undoCharges(lvl(r, 'rewind')));
    }
  }

  if (refund > 0) {
    f.refund += refund;
    r.fuel += refund;
    ev.push({ type: 'refund', amount: refund });
  }

  f.combo = combo;
  f.scoredCards = scored;
  f.lastPlacedWord = last;
  f.completedRewarded = rewarded;

  if (isWon(next)) {
    win(r, ev);
  } else {
    if (r.fuel <= 0) burn(r, ev);
    else if (fuelBefore >= FUEL_LOW && r.fuel < FUEL_LOW) ev.push({ type: 'fuelLow' });
  }
  settle(r);
  return { run: r, events: ev };
}

export function undo(run: RunState): FxResult {
  const f = run.floor;
  if (run.phase !== 'floor' || !f || f.result || f.undosLeft <= 0 || !canUndo(f.history)) {
    return { run, events: [] };
  }
  const r = draft(run);
  const nf = r.floor as FloorState;
  nf.history = undoHistory(f.history);
  nf.undosLeft -= 1;
  // The taken-back move gives its fuel back; power moves cost none, and give their charge back.
  r.fuel += f.history.present.moves - nf.history.present.moves;
  const snap = f.charges[f.charges.length - 1];
  if (snap) {
    nf.buryLeft = snap.bury;
    nf.digLeft = snap.dig;
  }
  nf.charges = f.charges.slice(0, -1);
  const events: FxEvent[] = f.combo > 0 ? [{ type: 'comboBreak' }] : [];
  nf.combo = 0;
  return { run: r, events };
}

/** Spends a peek charge on a face-down card. The UI shows the text for 1.5 s. */
export function peek(run: RunState, cardId: CardId): RunState {
  const f = run.floor;
  if (run.phase !== 'floor' || !f || f.result) return run;
  const buried = f.history.present.columns.some((c) => c.down.includes(cardId));
  if (!buried) return run;
  if (run.evolutions.includes('thirdEye')) return run;
  if (f.peeksLeft <= 0) return run;
  const r = draft(run);
  (r.floor as FloorState).peeksLeft -= 1;
  return r;
}

/** Spends a hint charge. The UI asks the solver. */
export function useHint(run: RunState): RunState {
  const f = run.floor;
  if (run.phase !== 'floor' || !f || f.result || f.hintsLeft <= 0) return run;
  const r = draft(run);
  (r.floor as FloorState).hintsLeft -= 1;
  return r;
}

export function giveUp(run: RunState): FxResult {
  const f = run.floor;
  if (run.phase !== 'floor' || !f || f.result) return { run, events: [] };
  const r = draft(run);
  const ev: FxEvent[] = [];
  lose(r, ev, f.kind === 'boss' ? BOSS_HEART_COST : 1);
  settle(r);
  return { run: r, events: ev };
}

/**
 * Power move: sends the top card of a column or the waste to the bottom of the stock.
 * Costs a Bury charge, no fuel. It goes through the history, so undo takes it back.
 */
export function bury(run: RunState, from: PileRef): RunState {
  const f = run.floor;
  if (run.phase !== 'floor' || !f || f.result || f.buryLeft <= 0) return run;
  const next = applyBury(f.history.present, from);
  if (!next) return run;
  return pushPower(run, next, 'bury');
}

/**
 * Power move: lifts the top face-down card of a column onto the waste, face up.
 * Costs a Dig charge, no fuel. Undo takes it back.
 */
export function dig(run: RunState, column: number): RunState {
  const f = run.floor;
  if (run.phase !== 'floor' || !f || f.result || f.digLeft <= 0) return run;
  const next = applyDig(f.history.present, column);
  if (!next) return run;
  return pushPower(run, next, 'dig');
}

function pushPower(run: RunState, next: GameState, kind: 'bury' | 'dig'): RunState {
  const f = run.floor as FloorState;
  const r = draft(run);
  const nf = r.floor as FloorState;
  nf.history = { past: [...f.history.past, f.history.present], present: next };
  nf.charges = [...f.charges, { bury: f.buryLeft, dig: f.digLeft }];
  if (kind === 'bury') nf.buryLeft -= 1;
  else nf.digLeft -= 1;
  return r;
}

/* ---------- level-ups ---------- */

export function levelUpOffer(run: RunState): UpgradeId[] {
  const lv = run.level - run.levelUp.queue + 1;
  const rng = createRng(`${run.seed}:levelup:${lv}:${run.levelUp.rerolls}`);
  return weightedSample(rng, open(run), OFFER_SIZE, rarityWeight);
}

/** Makes sure the current level-up has an offer; with nothing left to offer it pays out gold. */
function ensureOffer(r: RunState): void {
  while (r.levelUp.queue > 0 && !r.levelUp.offer) {
    const offer = levelUpOffer(r);
    if (offer.length > 0) {
      r.levelUp.offer = offer;
      return;
    }
    r.levelUp.queue -= 1;
    addGold(r, SKIP_GOLD, []);
  }
}

function nextLevelUp(r: RunState): void {
  r.levelUp.queue = Math.max(0, r.levelUp.queue - 1);
  r.levelUp.offer = null;
  r.levelUp.rerolls = 0;
  ensureOffer(r);
  if (r.levelUp.queue === 0) r.phase = r.levelUp.resume;
}

export function pickLevelUp(run: RunState, index: number): RunState {
  const id = run.levelUp.offer?.[index];
  if (run.phase !== 'levelup' || !id) return run;
  const r = draft(run);
  grantUpgrade(r, id);
  nextLevelUp(r);
  return r;
}

/** One reroll per level-up. */
export function rerollLevelUp(run: RunState): RunState {
  if (run.phase !== 'levelup' || !run.levelUp.offer || run.levelUp.rerolls >= 1) return run;
  const r = draft(run);
  r.levelUp.rerolls = 1;
  const offer = levelUpOffer(r);
  r.levelUp.offer = offer.length > 0 ? offer : run.levelUp.offer;
  return r;
}

export function skipLevelUp(run: RunState): RunState {
  if (run.phase !== 'levelup' || !run.levelUp.offer) return run;
  const r = draft(run);
  addGold(r, SKIP_GOLD, []);
  nextLevelUp(r);
  return r;
}

/* ---------- after the floor ---------- */

function over(r: RunState, won: boolean): void {
  r.phase = 'over';
  r.won = won;
  r.floor = null;
  r.pendingDeal = null;
  r.chest = null;
  r.shop = null;
}

export function continueAfterFloor(run: RunState): RunState {
  const f = run.floor;
  if (run.phase !== 'floorEnd' || !f || !f.result) return run;
  const r = draft(run);
  if (f.result === 'won') {
    if (f.kind === 'boss') over(r, true);
    else if (f.kind === 'elite') {
      r.chest = { source: 'elite', results: null, curse: null };
      r.floor = null;
      r.phase = 'chest';
    } else advance(r);
  } else if (r.hearts <= 0) {
    over(r, false);
  } else if (f.kind === 'boss') {
    r.retry += 1;
    r.floor = null;
    r.phase = 'map';
    floorDeal(r, r.doors[0] as Door);
  } else {
    advance(r);
  }
  return r;
}

/* ---------- chest ---------- */

export function eligibleEvolution(run: RunState): EvolutionId | null {
  const ok = (id: EvolutionId): boolean => {
    switch (id) {
      case 'thirdEye':
        return lvl(run, 'peek') >= 3 && lvl(run, 'oracle') >= 1;
      case 'chronomancer':
        return lvl(run, 'rewind') >= 3 && lvl(run, 'reserve') >= 2;
      case 'midas':
        return lvl(run, 'greed') >= 3 && lvl(run, 'magnet') >= 1;
      case 'deepPockets':
        return lvl(run, 'pocket') >= 2 && lvl(run, 'bury') >= 2;
      case 'polyglot':
        return RUNE_IDS.filter((id) => lvl(run, id) >= 2).length >= 3;
    }
  };
  return EVOLUTION_IDS.find((id) => !run.evolutions.includes(id) && ok(id)) ?? null;
}

/** Opens the chest and applies what is inside. `results` is what the reel lands on, in order. */
export function openChest(run: RunState): { run: RunState; results: ChestResult[] } {
  if (run.phase !== 'chest' || !run.chest) return { run, results: [] };
  if (run.chest.results) return { run, results: run.chest.results };
  const r = draft(run);
  const rng = createRng(`${r.seed}:chest:${r.chestsOpened}`);
  const results: ChestResult[] = [];
  const evo = eligibleEvolution(r);
  if (evo) {
    r.evolutions = [...r.evolutions, evo];
    results.push({ kind: 'evolution', id: evo });
  } else {
    const n = weightedPick(rng, CHEST_ROLLS, (c) => c.weight).levels;
    for (let i = 0; i < n; i++) {
      const pool = open(r);
      if (pool.length === 0) break;
      const id = weightedPick(rng, pool, rarityWeight);
      grantUpgrade(r, id);
      results.push({ kind: 'upgrade', id });
    }
  }
  r.chestsOpened += 1;
  (r.chest as NonNullable<RunState['chest']>).results = results;
  return { run: r, results };
}

export function closeChest(run: RunState): RunState {
  if (run.phase !== 'chest' || !run.chest?.results) return run;
  const r = draft(run);
  advance(r);
  return r;
}

/* ---------- shop ---------- */

/** Upgrades that bend the rules; the shop always leans toward them. */
export const POWER_UPGRADES: UpgradeId[] = ['pocket', 'bury', 'dig', 'extraSlot', 'spareColumn', 'lightTouch'];

function shopStock(r: RunState, rerolls: number): ShopState['stock'] {
  const rng = createRng(`${r.seed}:shop:${r.step}:${rerolls}`);
  const pool = open(r);
  const powers = weightedSample(
    rng,
    pool.filter((id) => POWER_UPGRADES.includes(id)),
    SHOP_POWER_OFFERS,
    rarityWeight,
  );
  const rest = weightedSample(
    rng,
    pool.filter((id) => !powers.includes(id)),
    SHOP_STOCK - powers.length,
    rarityWeight,
  );
  const ids = [...powers, ...rest];
  const keys = new Map(ids.map((id) => [id, rng()]));
  ids.sort((a, b) => (keys.get(a) as number) - (keys.get(b) as number));
  return ids.map((id) => ({ id, price: PRICE[UPGRADES[id].rarity], sold: false }));
}

export function shopBuy(run: RunState, index: number): RunState {
  const item = run.shop?.stock[index];
  if (run.phase !== 'shop' || !run.shop || !item || item.sold || run.gold < item.price) return run;
  if (lvl(run, item.id) >= UPGRADES[item.id].maxLevel) return run;
  const r = draft(run);
  r.gold -= item.price;
  grantUpgrade(r, item.id);
  (r.shop as ShopState).stock = run.shop.stock.map((s, i) => (i === index ? { ...s, sold: true } : s));
  return r;
}

export function shopHeal(run: RunState): RunState {
  if (run.phase !== 'shop' || run.gold < HEAL_PRICE || run.hearts >= run.maxHearts) return run;
  return { ...run, gold: run.gold - HEAL_PRICE, hearts: run.hearts + 1 };
}

export function shopCleanse(run: RunState, curse: CurseId): RunState {
  if (run.phase !== 'shop' || run.gold < CLEANSE_PRICE || !run.curses.includes(curse)) return run;
  return { ...run, gold: run.gold - CLEANSE_PRICE, curses: run.curses.filter((c) => c !== curse) };
}

export function shopReroll(run: RunState): RunState {
  if (run.phase !== 'shop' || !run.shop || run.gold < SHOP_REROLL_PRICE) return run;
  const r = draft(run);
  r.gold -= SHOP_REROLL_PRICE;
  const rerolls = run.shop.rerolls + 1;
  r.shop = { stock: shopStock(r, rerolls), rerolls };
  return r;
}

export function leaveShop(run: RunState): RunState {
  if (run.phase !== 'shop') return run;
  const r = draft(run);
  advance(r);
  return r;
}

/* ---------- campfire and altar ---------- */

export type CampfireChoice = { kind: 'heal' } | { kind: 'upgrade'; id: UpgradeId };

export function campfireUpgrades(run: RunState): UpgradeId[] {
  return UPGRADE_IDS.filter((id) => lvl(run, id) > 0 && lvl(run, id) < UPGRADES[id].maxLevel);
}

export function campfire(run: RunState, choice: CampfireChoice): RunState {
  if (run.phase !== 'campfire') return run;
  const r = draft(run);
  if (choice.kind === 'heal') {
    r.hearts = Math.min(r.maxHearts, r.hearts + 1);
  } else if (!campfireUpgrades(run).includes(choice.id) || !grantUpgrade(r, choice.id)) {
    return run;
  }
  advance(r);
  return r;
}

export function altar(run: RunState, accept: boolean): RunState {
  if (run.phase !== 'altar') return run;
  const r = draft(run);
  if (!accept) {
    advance(r);
    return r;
  }
  const rng = createRng(`${r.seed}:altar:${r.step}`);
  const pool = (Object.keys(CURSES) as CurseId[]).filter((c) => !r.curses.includes(c));
  const curse = pool.length > 0 ? (pool[Math.floor(rng() * pool.length)] as CurseId) : null;
  if (curse) r.curses = [...r.curses, curse];
  r.chest = { source: 'altar', results: null, curse };
  r.phase = 'chest';
  return r;
}
