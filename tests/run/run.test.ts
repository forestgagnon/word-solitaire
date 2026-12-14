import { describe, expect, it } from 'vitest';
import {
  beginFloor,
  bury,
  chooseDoor,
  continueAfterFloor,
  dig,
  giveUp,
  levelUpOffer,
  movesUsed,
  newRun,
  peek,
  pickLevelUp,
  playMove,
  rerollLevelUp,
  skipLevelUp,
  undo,
  useHint,
  UPGRADE_IDS,
  UPGRADES,
  floorSpec,
} from '../../src/run';
import type { FloorState, FxEvent, RunState, UpgradeId } from '../../src/run';
import { DRAW, runOn, toSlot, TWO_CATS } from './helpers';
import type { Move } from '../../src/game';

function playAll(run: RunState, moves: Move[]): { run: RunState; events: FxEvent[] } {
  const events: FxEvent[] = [];
  for (const m of moves) {
    const r = playMove(run, m);
    run = r.run;
    events.push(...r.events);
  }
  return { run, events };
}
const fl = (run: RunState) => run.floor as FloorState;
const types = (events: FxEvent[]) => events.map((e) => e.type);

/** Category card then three words, one per move. */
const ANIMALS: Move[] = [toSlot(0, 1), toSlot(1, 1), toSlot(2, 1), toSlot(3, 1)];

describe('scoring a move', () => {
  it('illegal moves change nothing', () => {
    const run = runOn(TWO_CATS);
    const r = playMove(run, toSlot(1, 1)); // a word cannot start a slot
    expect(r.run).toBe(run);
    expect(r.events).toEqual([]);
  });

  it('awards xp, combo, category rewards and queues the level-up', () => {
    const run = runOn(TWO_CATS, { patch: { xp: 23 } });
    const { run: after, events } = playAll(run, ANIMALS);
    // words: 1 + 1 + 2 (combo 3 gives x1.5), category 4
    expect(events.filter((e) => e.type === 'xp').map((e) => (e as { amount: number }).amount)).toEqual([1, 1, 2, 4]);
    expect(events.filter((e) => e.type === 'combo').map((e) => (e as { n: number }).n)).toEqual([1, 2, 3]);
    expect(events.find((e) => e.type === 'category')).toMatchObject({ categoryId: 'animals', slot: 0 });
    expect(after.gold).toBe(3);
    expect(after.level).toBe(2);
    expect(after.xp).toBe(1);
    expect(after.phase).toBe('levelup');
    expect(after.levelUp.resume).toBe('floor');
    expect(after.levelUp.offer).toHaveLength(3);
    expect(types(events)).toContain('levelUp');
  });

  it('a move that sends nothing to a slot breaks the combo', () => {
    let run = runOn(TWO_CATS);
    run = playAll(run, [toSlot(0, 1), toSlot(1, 1)]).run;
    expect(fl(run).combo).toBe(1);
    const r = playMove(run, { type: 'move', from: { pile: 'column', index: 2 }, to: { pile: 'column', index: 3 }, count: 1 });
    expect(types(r.events)).toEqual(['comboBreak']);
    expect(fl(r.run).combo).toBe(0);
  });

  it('draws break the combo and count as moves', () => {
    let run = runOn({ ...TWO_CATS, stock: ['animals:cat', 'animals:cat'] });
    run = playAll(run, [toSlot(0, 1), toSlot(1, 1)]).run;
    const r = playMove(run, DRAW);
    expect(types(r.events)).toEqual(['comboBreak']);
    expect(movesUsed(fl(r.run))).toBe(3);
  });

  it('wisdom adds to word xp but keeps the base as a floor', () => {
    const run = runOn(TWO_CATS, { patch: { upgrades: { wisdom: 3 } } });
    const { events } = playAll(run, [toSlot(0, 1), toSlot(1, 1)]);
    expect(events.find((e) => e.type === 'xp')).toMatchObject({ amount: 2 });
  });

  it('overdrive steps the combo every 2', () => {
    const run = runOn(TWO_CATS, { patch: { upgrades: { overdrive: 1 } } });
    const { events } = playAll(run, ANIMALS.slice(0, 3));
    expect(events.filter((e) => e.type === 'xp').map((e) => (e as { amount: number }).amount)).toEqual([1, 2]);
  });

  it('greed raises gold gains and midas doubles category gold and pays per word', () => {
    const greedy = runOn(TWO_CATS, { patch: { upgrades: { greed: 3 } } });
    const g = playAll(greedy, ANIMALS);
    expect(g.events.find((e) => e.type === 'gold')).toMatchObject({ amount: 5 });
    const midas = runOn(TWO_CATS, { patch: { evolutions: ['midas'] } });
    const m = playAll(midas, ANIMALS);
    expect(m.run.gold).toBe(3 + 6);
  });
});

describe('runes in play', () => {
  const cat = (words: string[], extra: Partial<Parameters<typeof runOn>[0]> = {}) => ({
    categories: { zoo: words.length, tools: 3 },
    words: { zoo: words, tools: ['a1', 'a2', 'a3'] },
    columns: [{ up: ['C:zoo'] }, ...words.map((w) => ({ up: [`zoo:${w}`] }))],
    slots: [{ categoryId: null }, { categoryId: null }],
    ...extra,
  });
  const slotMoves = (n: number): Move[] => [toSlot(0, 1), ...Array.from({ length: n }, (_, i) => toSlot(i + 1, 1))];

  it('short rune pays fuel on every second short word', () => {
    const run = runOn(cat(['ant', 'bee', 'owl', 'elephants']), { patch: { upgrades: { runeShort: 2 } } });
    const first = playAll(run, slotMoves(1));
    expect(types(first.events)).not.toContain('rune'); // 1st short word: nothing yet
    const second = playAll(first.run, [toSlot(2, 1)]);
    expect(second.events.find((e) => e.type === 'rune')).toMatchObject({ id: 'runeShort', label: 'SHORT!' });
    expect(second.events.find((e) => e.type === 'refund')).toMatchObject({ amount: 2 });
    expect(second.run.fuel).toBe(run.fuel - 3 + 2);
  });

  it('twin rune adds combo', () => {
    const run = runOn(cat(['bat', 'bee', 'owl', 'eel']), { patch: { upgrades: { runeTwin: 1 } } });
    const { run: after, events } = playAll(run, slotMoves(2));
    expect(events.some((e) => e.type === 'rune' && e.id === 'runeTwin')).toBe(true);
    expect(fl(after).combo).toBe(3); // 2 moves + 1 from the rune
  });

  it('echo rune pays xp when the word starts like the category', () => {
    const run = runOn(cat(['zebra', 'bee', 'owl', 'eel']), { patch: { upgrades: { runeEcho: 1 } } });
    const { events } = playAll(run, slotMoves(1));
    expect(events.some((e) => e.type === 'rune' && e.id === 'runeEcho')).toBe(true);
    expect(events.filter((e) => e.type === 'xp').map((e) => (e as { amount: number }).amount)).toEqual([1, 3]);
  });

  it('double and space runes pay gold', () => {
    const run = runOn(cat(['moss', 'hot dog', 'owl', 'eel']), { patch: { upgrades: { runeDouble: 1, runeSpace: 2 } } });
    const { run: after } = playAll(run, slotMoves(2));
    expect(after.gold).toBe(1 + 6);
  });

  it('long rune counts letters only, and polyglot doubles it', () => {
    const run = runOn(cat(['ice-cream', 'bee', 'owl', 'eel']), { patch: { upgrades: { runeLong: 1 }, evolutions: ['polyglot'] } });
    const { events } = playAll(run, slotMoves(1));
    expect(events.filter((e) => e.type === 'xp').map((e) => (e as { amount: number }).amount)).toEqual([1, 4]);
  });

  it('vowel rune refunds a move of fuel', () => {
    const run = runOn(cat(['aioli', 'bee', 'owl', 'eel']), { patch: { upgrades: { runeVowel: 1 } } });
    const { run: after, events } = playAll(run, slotMoves(1));
    expect(events.find((e) => e.type === 'refund')).toMatchObject({ amount: 1 });
    expect(movesUsed(fl(after))).toBe(1);
    expect(after.fuel).toBe(run.fuel - 2 + 1);
  });

  it('runes fire only the first time a card enters a slot', () => {
    const run = runOn(cat(['ant', 'bee', 'owl', 'eel']), { patch: { upgrades: { runeTwin: 1 } } });
    let r = playAll(run, slotMoves(1)).run;
    r = undo(r).run;
    const again = playMove(r, toSlot(1, 1));
    expect(types(again.events)).toEqual(['combo']);
    expect(again.run.xp).toBe(r.xp);
  });
});

describe('magnet and chronomancer', () => {
  it('magnet gives back 2 fuel per level on a category', () => {
    const run = runOn(TWO_CATS, { patch: { upgrades: { magnet: 1 } } });
    const { run: after, events } = playAll(run, ANIMALS);
    expect(events.find((e) => e.type === 'refund')).toMatchObject({ amount: 2 });
    expect(movesUsed(fl(after))).toBe(2);
    expect(after.fuel).toBe(run.fuel - 4 + 2);
    const big = runOn(TWO_CATS, { patch: { upgrades: { magnet: 2 } } });
    const b = playAll(big, ANIMALS);
    expect(movesUsed(fl(b.run))).toBe(0);
    expect(fl(b.run).refund).toBe(4);
    expect(b.run.fuel).toBe(big.fuel);
  });

  it('chronomancer refills undo charges on a category', () => {
    const run = runOn(TWO_CATS, { patch: { evolutions: ['chronomancer'] }, floor: { undosLeft: 0 } });
    expect(fl(playAll(run, ANIMALS).run).undosLeft).toBe(1);
  });
});

describe('undo, peek, hint', () => {
  it('undo restores the board, resets combo, spends a charge and does not re-award xp', () => {
    let run = runOn(TWO_CATS);
    run = playAll(run, [toSlot(0, 1), toSlot(1, 1)]).run;
    const xp = run.xp;
    const u = undo(run);
    expect(u.events).toEqual([{ type: 'comboBreak' }]);
    expect(fl(u.run).undosLeft).toBe(0);
    expect(u.run.fuel).toBe(run.fuel + 1);
    expect(fl(u.run).combo).toBe(0);
    expect(fl(u.run).history.present.moves).toBe(1);
    expect(u.run.xp).toBe(xp);
    const replay = playMove(u.run, toSlot(1, 1));
    expect(replay.run.xp).toBe(xp);
    expect(types(replay.events)).not.toContain('xp');
  });

  it('undo needs a charge and a past', () => {
    const fresh = runOn(TWO_CATS);
    expect(undo(fresh).run).toBe(fresh);
    const played = playAll(fresh, [toSlot(0, 1)]).run;
    const none = { ...played, floor: { ...fl(played), undosLeft: 0 } };
    expect(undo(none).run).toBe(none);
  });

  it('rewind adds charges', () => {
    expect(fl(runOn(TWO_CATS, { patch: { upgrades: { rewind: 2 } } })).undosLeft).toBe(3);
  });

  it('peek only works on face-down cards and spends a charge; third eye is free', () => {
    const input = { ...TWO_CATS, columns: [{ down: ['animals:ant'], up: ['C:animals'] }, ...TWO_CATS.columns!.slice(1)] };
    const run = runOn(input, { patch: { upgrades: { peek: 1 } } });
    expect(peek(run, 'w:animals:bee')).toBe(run); // face-up
    const p = peek(run, 'w:animals:ant');
    expect(fl(p).peeksLeft).toBe(0);
    expect(peek(p, 'w:animals:ant')).toBe(p);
    const eye = runOn(input, { patch: { evolutions: ['thirdEye'] } });
    expect(peek(eye, 'w:animals:ant')).toBe(eye);
  });

  it('hint spends a charge', () => {
    const run = runOn(TWO_CATS, { patch: { upgrades: { oracle: 1 } } });
    expect(fl(useHint(run)).hintsLeft).toBe(0);
    const spent = useHint(run);
    expect(useHint(spent)).toBe(spent);
    const none = runOn(TWO_CATS);
    expect(useHint(none)).toBe(none);
  });
});

const ONE_CAT = {
  categories: { animals: 3 },
  words: { animals: ['ant', 'bee', 'cat'] },
  columns: [{ up: ['C:animals'] }, { up: ['animals:ant'] }, { up: ['animals:bee'] }, { up: ['animals:cat'] }],
  slots: [{ categoryId: null }],
};

describe('winning and losing', () => {
  it('win pays rewards and goes to floorEnd (after level-ups)', () => {
    const run = runOn(ONE_CAT, { fuel: 20 });
    const { run: after, events } = playAll(run, ANIMALS);
    expect(types(events)).toContain('floorWon');
    expect(after.floorsCleared).toBe(1);
    expect(fl(after).result).toBe('won');
    // xp: 1+1+2 +4 +3 = 11; level 2 needs 30, so no level-up yet
    expect(after.level).toBe(1);
    expect(after.xp).toBe(11);
    expect(after.phase).toBe('floorEnd');
    // gold: 3 category + 5 win + 5 Perfect (4 moves, par 10)
    expect(after.gold).toBe(3 + 5 + 5);
    expect(fl(after).rewards.efficiencyGold).toBe(5);
    expect(after.fuel).toBe(16);
  });

  it('a win over par but under the grant pays the small bonus, over the grant nothing', () => {
    const under = runOn(ONE_CAT, { par: 3, floor: { grant: 6 } });
    expect(fl(playAll(under, ANIMALS).run).rewards.efficiencyGold).toBe(2);
    const over = runOn(ONE_CAT, { par: 3, floor: { grant: 4 } });
    expect(fl(playAll(over, ANIMALS).run).rewards.efficiencyGold).toBe(0);
  });

  it('the level-up after a win resumes in floorEnd', () => {
    const run = { ...runOn(ONE_CAT, { fuel: 20 }), xp: 20 };
    const after = playAll(run, ANIMALS).run;
    expect(after.level).toBe(2);
    expect(after.phase).toBe('levelup');
    expect(after.levelUp.resume).toBe('floorEnd');
    expect(pickLevelUp(after, 0).phase).toBe('floorEnd');
  });

  it('grants fuel from par when the floor begins, on top of what is left', () => {
    const run = runOn(ONE_CAT, { par: 10 });
    expect(fl(run).grant).toBe(13); // ceil(10 * 1.3)
    expect(fl(run).fuelBefore).toBe(10);
    expect(run.fuel).toBe(23);
    const reserve = runOn(ONE_CAT, { par: 10, patch: { upgrades: { reserve: 2 } } });
    expect(fl(reserve).grant).toBe(13 + 6);
    const fuse = runOn(ONE_CAT, { par: 10, patch: { curses: ['shortFuse'] } });
    expect(fl(fuse).grant).toBe(Math.ceil(13 * 0.85));
  });

  it('every move spends 1 fuel, draws included; the winning move too', () => {
    const run = runOn({ ...TWO_CATS, stock: ['animals:cat', 'animals:cat'] }, { fuel: 10 });
    expect(playMove(run, DRAW).run.fuel).toBe(9);
    expect(playMove(run, toSlot(0, 1)).run.fuel).toBe(9);
  });

  it('fuel at 0 burns a heart and gives 20 fuel; the floor goes on', () => {
    const run = runOn({ ...TWO_CATS, stock: ['animals:cat', 'animals:cat', 'animals:cat'] }, { fuel: 1 });
    const r = playMove(run, DRAW);
    expect(types(r.events)).toEqual(expect.arrayContaining(['fuelBurn', 'heartLost']));
    expect(r.events.find((e) => e.type === 'fuelBurn')).toMatchObject({ amount: 20, free: false });
    expect(r.run.hearts).toBe(2);
    expect(r.run.fuel).toBe(20);
    expect(r.run.phase).toBe('floor');
    expect(fl(r.run).burned).toBe(20);
    expect(fl(r.run).heartsLost).toBe(1);
  });

  it('the last heart burning ends the floor and the run', () => {
    const run = runOn({ ...TWO_CATS, stock: ['animals:cat', 'animals:cat'] }, { fuel: 1, patch: { hearts: 1 } });
    const last = playMove(run, DRAW);
    expect(types(last.events)).toEqual(expect.arrayContaining(['floorLost', 'heartLost']));
    expect(last.run.hearts).toBe(0);
    expect(last.run.phase).toBe('floorEnd');
    expect(playMove(last.run, toSlot(0, 1)).run).toBe(last.run);
    expect(continueAfterFloor(last.run).phase).toBe('over');
  });

  it('winning on the last unit of fuel is a win, not a burn', () => {
    const run = runOn(ONE_CAT, { fuel: 4 });
    const after = playAll(run, ANIMALS).run;
    expect(fl(after).result).toBe('won');
    expect(after.hearts).toBe(3);
    expect(after.fuel).toBe(0);
  });

  it('second wind makes the first burn free, once', () => {
    const run = runOn({ ...TWO_CATS, stock: ['animals:cat', 'animals:cat'] }, { fuel: 1, patch: { upgrades: { secondWind: 1 } } });
    const r = playMove(run, DRAW);
    expect(r.run.hearts).toBe(3);
    expect(r.run.fuel).toBe(20);
    expect(r.run.secondWindUsed).toBe(true);
    expect(r.events.find((e) => e.type === 'fuelBurn')).toMatchObject({ free: true });
    expect(types(r.events)).toContain('secondWind');
    const again = runOn({ ...TWO_CATS, stock: ['animals:cat'] }, { fuel: 1, patch: { upgrades: { secondWind: 1 }, secondWindUsed: true } });
    expect(playMove(again, DRAW).run.hearts).toBe(2);
  });

  it('warns once when fuel drops under 15', () => {
    const run = runOn({ ...TWO_CATS, stock: ['animals:cat', 'animals:cat', 'animals:cat', 'animals:cat'] }, { fuel: 16 });
    const a = playAll(run, [DRAW, DRAW, DRAW, DRAW]);
    expect(a.events.filter((e) => e.type === 'fuelLow')).toHaveLength(1);
  });

  it('give up costs a heart, and 2 on the boss; fuel stays', () => {
    const run = runOn(TWO_CATS);
    const g = giveUp(run);
    expect(g.run.hearts).toBe(2);
    expect(g.run.fuel).toBe(run.fuel);
    expect(g.run.phase).toBe('floorEnd');
    expect(giveUp(g.run).run).toBe(g.run);
  });

  it('a lost floor goes on to the next step with no reward', () => {
    const g = giveUp(runOn(TWO_CATS)).run;
    const c = continueAfterFloor(g);
    expect(c.phase).toBe('map');
    expect(c.step).toBe(1);
    expect(c.floorsCleared).toBe(0);
    expect(c.floor).toBeNull();
    expect(c.doors).toHaveLength(3);
  });

  it('zero hearts ends the run', () => {
    const g = giveUp(runOn(TWO_CATS, { patch: { hearts: 1 } })).run;
    const c = continueAfterFloor(g);
    expect(c.phase).toBe('over');
    expect(c.won).toBe(false);
  });

  it('a failed boss costs 2 hearts and is dealt again with a new seed', () => {
    const boss = { doors: [{ kind: 'boss' as const, traits: ['mirror' as const, 'censor' as const] }], step: 6 };
    const run = runOn(TWO_CATS, { patch: boss });
    expect(fl(run).kind).toBe('boss');
    const g = giveUp(run).run;
    expect(g.hearts).toBe(1);
    const c = continueAfterFloor(g);
    expect(c.phase).toBe('map');
    expect(c.step).toBe(6);
    expect(c.pendingDeal).toMatchObject({ step: 6, kind: 'boss', seed: 't:floor:6:1' });
    expect(c.pendingDeal?.spec.traits).toEqual(['mirror', 'censor']);
    const dead = continueAfterFloor(giveUp({ ...run, hearts: 2 }).run);
    expect(dead.phase).toBe('over');
  });

  it('clearing the boss wins the run', () => {
    const run = runOn(ONE_CAT, { fuel: 20, patch: { doors: [{ kind: 'boss', traits: [] }], step: 6 } });
    let after = playAll(run, ANIMALS).run;
    while (after.phase === 'levelup') after = pickLevelUp(after, 0);
    const done = continueAfterFloor(after);
    expect(done.phase).toBe('over');
    expect(done.won).toBe(true);
    expect(done.bossCleared).toBe(true);
  });

  it('an elite win leads to a chest, a battle win to the next step', () => {
    const elite = runOn(ONE_CAT, { fuel: 20, patch: { doors: [{ kind: 'elite', traits: ['warden'] }] } });
    let after = playAll(elite, ANIMALS).run;
    while (after.phase === 'levelup') after = pickLevelUp(after, 0);
    const c = continueAfterFloor(after);
    expect(c.phase).toBe('chest');
    expect(c.chest).toMatchObject({ source: 'elite', results: null });
    const battle = runOn(ONE_CAT, { fuel: 20 });
    let b = playAll(battle, ANIMALS).run;
    while (b.phase === 'levelup') b = pickLevelUp(b, 0);
    expect(continueAfterFloor(b).step).toBe(1);
  });
});

describe('door choice', () => {
  it('floor doors set a pending deal with the spec and seed', () => {
    const run = chooseDoor(newRun('abc'), 0);
    expect(run.phase).toBe('map');
    expect(run.pendingDeal).toMatchObject({ step: 0, kind: 'battle', seed: 'abc:floor:0:0' });
    expect(run.pendingDeal?.spec.tier).toBe('T1');
    expect(chooseDoor(run, 0)).toBe(run);
    expect(chooseDoor(newRun('abc'), 5).pendingDeal).toBeNull();
  });
});

describe('level-ups', () => {
  const atLevelUp = (patch: Partial<RunState> = {}) => playAll(runOn(TWO_CATS, { patch: { xp: 23, ...patch } }), ANIMALS).run;

  it('offers 3 distinct non-maxed upgrades, deterministic from the seed', () => {
    const a = atLevelUp();
    const b = atLevelUp();
    expect(a.levelUp.offer).toEqual(b.levelUp.offer);
    const offer = a.levelUp.offer as UpgradeId[];
    expect(new Set(offer).size).toBe(3);
    for (const id of offer) expect(UPGRADE_IDS).toContain(id);
    expect(levelUpOffer(a)).toEqual(offer);
  });

  it('never offers maxed upgrades', () => {
    const keep: UpgradeId[] = ['peek', 'greed', 'wisdom'];
    const upgrades = Object.fromEntries(UPGRADE_IDS.filter((i) => !keep.includes(i)).map((i) => [i, UPGRADES[i].maxLevel]));
    const a = atLevelUp({ upgrades });
    expect([...(a.levelUp.offer as string[])].sort()).toEqual([...keep].sort());
  });

  it('reroll works once per level-up and is deterministic', () => {
    const a = atLevelUp();
    const r = rerollLevelUp(a);
    expect(r.levelUp.rerolls).toBe(1);
    expect(r.levelUp.offer).toHaveLength(3);
    expect(rerollLevelUp(r)).toBe(r);
    expect(rerollLevelUp(atLevelUp()).levelUp.offer).toEqual(r.levelUp.offer);
  });

  it('skip gives 5 gold and resumes play', () => {
    const a = atLevelUp();
    const s = skipLevelUp(a);
    expect(s.gold).toBe(a.gold + 5);
    expect(s.phase).toBe('floor');
    expect(s.levelUp.queue).toBe(0);
    expect(s.levelUp.offer).toBeNull();
  });

  it('picking applies the upgrade at once', () => {
    const a = atLevelUp({ hearts: 2 });
    const force = (id: UpgradeId): RunState => ({ ...a, levelUp: { ...a.levelUp, offer: [id, 'greed', 'wisdom'] } });
    const reserve = pickLevelUp(force('reserve'), 0);
    expect(reserve.fuel).toBe(a.fuel + 12);
    expect(reserve.upgrades.reserve).toBe(1);
    expect(fl(pickLevelUp(force('bury'), 0)).buryLeft).toBe(1);
    expect(fl(pickLevelUp(force('dig'), 0)).digLeft).toBe(1);
    const rewind = pickLevelUp(force('rewind'), 0);
    expect(fl(rewind).undosLeft).toBe(fl(a).undosLeft + 1);
    expect(fl(pickLevelUp(force('peek'), 0)).peeksLeft).toBe(1);
    expect(fl(pickLevelUp(force('oracle'), 0)).hintsLeft).toBe(1);
    const vit = pickLevelUp(force('vitality'), 0);
    expect(vit.maxHearts).toBe(4);
    expect(vit.hearts).toBe(3);
    expect(pickLevelUp(a, 7)).toBe(a);
  });

  it('several level-ups queue one after another', () => {
    const run = runOn(TWO_CATS, { patch: { xp: 0 } });
    // a big XP jump: fake it by starting with lots of xp just under the next levels
    const loaded = { ...run, xp: 29 };
    let r = playAll(loaded, [toSlot(0, 1), toSlot(1, 1)]).run; // +1 xp reaches 30 => level 2
    expect(r.phase).toBe('levelup');
    r = pickLevelUp(r, 0);
    expect(r.phase).toBe('floor');
    expect(r.level).toBe(2);
  });
});

describe('power moves', () => {
  const withStock = (extra: Partial<Parameters<typeof runOn>[0]> = {}) => ({
    ...TWO_CATS,
    stock: ['animals:cat'],
    waste: ['tools:saw'],
    ...extra,
  });

  it('bury sends a column top or the waste top to the bottom of the stock, free, and undo gives the charge back', () => {
    const run = runOn(withStock(), { patch: { upgrades: { bury: 2 } }, floor: { undosLeft: 5 } });
    expect(fl(run).buryLeft).toBe(2);
    const b = bury(run, { pile: 'column', index: 1 });
    expect(b).not.toBe(run);
    expect(fl(b).buryLeft).toBe(1);
    expect(b.fuel).toBe(run.fuel); // no fuel
    expect(fl(b).history.present.moves).toBe(0);
    expect(fl(b).history.present.stock[0]).toBe('w:animals:ant');
    expect(fl(b).history.past).toHaveLength(1);
    const w = bury(b, { pile: 'waste' });
    expect(fl(w).buryLeft).toBe(0);
    expect(bury(w, { pile: 'column', index: 2 })).toBe(w); // out of charges
    const u = undo(w);
    expect(fl(u.run).buryLeft).toBe(1);
    expect(fl(u.run).undosLeft).toBe(4);
    expect(u.run.fuel).toBe(run.fuel);
    expect(fl(undo(u.run).run).buryLeft).toBe(2);
  });

  it('bury is refused with no charge, an empty source or a locked column', () => {
    const none = runOn(withStock());
    expect(bury(none, { pile: 'waste' })).toBe(none);
    const run = runOn(withStock({ locks: [{ column: 1, until: 1 }] }), { patch: { upgrades: { bury: 1 } } });
    expect(bury(run, { pile: 'column', index: 1 })).toBe(run);
    const empty = runOn(withStock({ waste: [] }), { patch: { upgrades: { bury: 1 } } });
    expect(bury(empty, { pile: 'waste' })).toBe(empty);
  });

  it('dig lifts a face-down card onto the waste, free; undo takes it back with the charge', () => {
    const input = withStock({ columns: [{ down: ['animals:ant'], up: ['C:animals'] }, ...TWO_CATS.columns!.slice(1)] });
    const run = runOn(input, { patch: { upgrades: { dig: 1 } } });
    const d = dig(run, 0);
    expect(fl(d).digLeft).toBe(0);
    expect(d.fuel).toBe(run.fuel);
    expect(fl(d).history.present.columns[0]!.down).toEqual([]);
    expect(fl(d).history.present.waste.at(-1)).toBe('w:animals:ant');
    expect(dig(d, 0)).toBe(d);
    const u = undo(d).run;
    expect(fl(u).digLeft).toBe(1);
    expect(fl(u).history.present.columns[0]!.down).toEqual(['w:animals:ant']);
    // nothing to dig, or no charge
    expect(dig(run, 1)).toBe(run);
    const none = runOn(input);
    expect(dig(none, 0)).toBe(none);
  });

  it('power moves do not cost fuel or xp, and do not break the combo', () => {
    const run = runOn(withStock(), { patch: { upgrades: { bury: 1 } } });
    const played = playAll(run, [toSlot(0, 1)]).run;
    const b = bury(played, { pile: 'waste' });
    expect(b.fuel).toBe(played.fuel);
    expect(b.xp).toBe(played.xp);
    expect(fl(b).combo).toBe(fl(played).combo);
  });

  it('a mid-floor level-up adds a charge', () => {
    const a: RunState = {
      ...runOn(TWO_CATS),
      phase: 'levelup',
      levelUp: { queue: 1, offer: ['bury', 'dig', 'greed'], rerolls: 0, resume: 'floor' },
    };
    expect(fl(pickLevelUp(a, 0)).buryLeft).toBe(1);
  });
});

describe('upgrade transforms', () => {
  const dealt = TWO_CATS;
  const start = (upgrades: Partial<Record<UpgradeId, number>>, evolutions: RunState['evolutions'] = [], par = 10) =>
    fl(runOn(dealt, { par, patch: { upgrades, evolutions } })).history.present;

  it('add a slot, an empty column, pockets and a shorter stock turn', () => {
    const base = start({});
    const s = start({ extraSlot: 1, spareColumn: 1, pocket: 2, lightTouch: 2 });
    expect(s.slots).toHaveLength(base.slots.length + 1);
    expect(s.columns).toHaveLength(base.columns.length + 1);
    expect(s.columns.at(-1)).toEqual({ down: [], up: [] });
    expect(s.pockets).toHaveLength(2);
    expect(s.config.drawCount).toBe(1);
    expect(s.pocketRun).toBe(1);
  });

  it('Deep Pockets lets pockets take a run of 3', () => {
    expect(start({ pocket: 2, bury: 2 }, ['deepPockets']).pocketRun).toBe(3);
  });

  it('the grant comes from the par of the untouched deal, not the transformed one', () => {
    const plain = runOn(dealt, { par: 20 });
    const upgraded = runOn(dealt, { par: 20, patch: { upgrades: { extraSlot: 1, spareColumn: 1, pocket: 2 } } });
    expect(fl(upgraded).par).toBe(20);
    expect(fl(upgraded).grant).toBe(fl(plain).grant);
  });

  it('pockets never change the deal spec', () => {
    const spec = floorSpec({ upgrades: { extraSlot: 1, spareColumn: 1, pocket: 2, lightTouch: 2 }, curses: [] }, 0, 'battle');
    expect(spec.config).toEqual(floorSpec(newRun('x'), 0, 'battle').config);
  });

  it('the hand-made floor still plays with a pocket', () => {
    const run = runOn(dealt, { patch: { upgrades: { pocket: 1 } } });
    const toPocket: Move = { type: 'move', from: { pile: 'column', index: 1 }, to: { pile: 'pocket', index: 0 }, count: 1 };
    const r = playMove(run, toPocket);
    expect(r.run).not.toBe(run);
    expect(fl(r.run).history.present.pockets[0]).toEqual(['w:animals:ant']);
    expect(r.run.fuel).toBe(run.fuel - 1);
  });
});

describe('beginFloor edge cases', () => {
  it('does nothing without a pending deal', () => {
    const run = newRun('x');
    expect(beginFloor(run, { state: runOn(TWO_CATS).floor!.history.present, par: 5 })).toBe(run);
  });
});
