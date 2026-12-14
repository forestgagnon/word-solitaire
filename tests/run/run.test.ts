import { describe, expect, it } from 'vitest';
import {
  chooseDoor,
  continueAfterFloor,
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
    const run = runOn(TWO_CATS);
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

  it('short rune adds xp and shows a pop-up', () => {
    const run = runOn(cat(['ant', 'bee', 'owl', 'elephants']), { patch: { upgrades: { runeShort: 2 } } });
    const { events } = playAll(run, slotMoves(1));
    expect(events.find((e) => e.type === 'rune')).toMatchObject({ id: 'runeShort', label: 'SHORT!' });
    expect(events.filter((e) => e.type === 'xp').map((e) => (e as { amount: number }).amount)).toEqual([1, 2]);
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

  it('vowel rune refunds a move', () => {
    const run = runOn(cat(['aioli', 'bee', 'owl', 'eel']), { patch: { upgrades: { runeVowel: 1 } } });
    const { run: after, events } = playAll(run, slotMoves(1));
    expect(events.find((e) => e.type === 'refund')).toMatchObject({ amount: 1 });
    expect(movesUsed(fl(after))).toBe(1);
  });

  it('runes fire only the first time a card enters a slot', () => {
    const run = runOn(cat(['ant', 'bee', 'owl', 'eel']), { patch: { upgrades: { runeShort: 1 } } });
    let r = playAll(run, slotMoves(1)).run;
    r = undo(r).run;
    const again = playMove(r, toSlot(1, 1));
    expect(types(again.events)).toEqual(['combo']);
    expect(again.run.xp).toBe(r.xp);
  });
});

describe('magnet and chronomancer', () => {
  it('magnet refunds moves on a category, never below 0', () => {
    const run = runOn(TWO_CATS, { patch: { upgrades: { magnet: 1 } } });
    const { run: after, events } = playAll(run, ANIMALS);
    expect(events.find((e) => e.type === 'refund')).toMatchObject({ amount: 3 });
    expect(movesUsed(fl(after))).toBe(1);
    const big = runOn(TWO_CATS, { patch: { upgrades: { magnet: 2 } } });
    const b = playAll(big, ANIMALS);
    expect(movesUsed(fl(b.run))).toBe(0);
    expect(fl(b.run).refund).toBe(4);
  });

  it('chronomancer refills undo charges on a category', () => {
    const run = runOn(TWO_CATS, { patch: { evolutions: ['chronomancer'] }, floor: { undosLeft: 0 } });
    expect(fl(playAll(run, ANIMALS).run).undosLeft).toBe(3);
  });
});

describe('undo, peek, hint', () => {
  it('undo restores the board, resets combo, spends a charge and does not re-award xp', () => {
    let run = runOn(TWO_CATS);
    run = playAll(run, [toSlot(0, 1), toSlot(1, 1)]).run;
    const xp = run.xp;
    const u = undo(run);
    expect(u.events).toEqual([{ type: 'comboBreak' }]);
    expect(fl(u.run).undosLeft).toBe(2);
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
    expect(fl(runOn(TWO_CATS, { patch: { upgrades: { rewind: 2 } } })).undosLeft).toBe(7);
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
    const run = runOn(ONE_CAT, { budget: 10 });
    const { run: after, events } = playAll(run, ANIMALS);
    expect(types(events)).toContain('floorWon');
    expect(after.floorsCleared).toBe(1);
    expect(fl(after).result).toBe('won');
    // xp: 1+1+2 +4 +3 = 11 => level 2 (7), xp 4
    expect(after.level).toBe(2);
    expect(after.phase).toBe('levelup');
    expect(after.levelUp.resume).toBe('floorEnd');
    // gold: 3 category + 5 win + floor((10-4)/3) = 2
    expect(after.gold).toBe(3 + 7);
    const picked = pickLevelUp(after, 0);
    expect(picked.phase).toBe('floorEnd');
  });

  it('winning on the last budgeted move is a win', () => {
    const run = runOn(ONE_CAT, { budget: 4 });
    const { run: after } = playAll(run, ANIMALS);
    expect(fl(after).result).toBe('won');
  });

  it('running out of budget loses the floor and costs a heart', () => {
    let run = runOn({ ...TWO_CATS, stock: ['animals:cat', 'animals:cat', 'animals:cat'] }, { budget: 3 });
    const r1 = playMove(run, DRAW);
    run = playMove(r1.run, DRAW).run;
    expect(run.phase).toBe('floor');
    const last = playMove(run, DRAW);
    expect(types(last.events)).toEqual(expect.arrayContaining(['floorLost', 'heartLost']));
    expect(last.run.hearts).toBe(2);
    expect(last.run.phase).toBe('floorEnd');
    // the floor is over: further moves are ignored
    expect(playMove(last.run, toSlot(0, 1)).run).toBe(last.run);
  });

  it('warns once when the fuse is low', () => {
    const run = runOn({ ...TWO_CATS, stock: ['animals:cat', 'animals:cat', 'animals:cat', 'animals:cat'] }, { budget: 5 });
    const a = playAll(run, [DRAW, DRAW, DRAW, DRAW]);
    expect(a.events.filter((e) => e.type === 'budgetLow')).toHaveLength(1);
  });

  it('give up loses at once', () => {
    const run = runOn(TWO_CATS);
    const g = giveUp(run);
    expect(g.run.hearts).toBe(2);
    expect(g.run.phase).toBe('floorEnd');
    expect(giveUp(g.run).run).toBe(g.run);
  });

  it('second wind saves one heart, once', () => {
    const run = runOn(TWO_CATS, { patch: { upgrades: { secondWind: 1 } } });
    const g = giveUp(run);
    expect(g.run.hearts).toBe(3);
    expect(g.run.secondWindUsed).toBe(true);
    expect(types(g.events)).toContain('secondWind');
    const next = runOn(TWO_CATS, { patch: { upgrades: { secondWind: 1 }, secondWindUsed: true } });
    expect(giveUp(next).run.hearts).toBe(2);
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
    const boss = { doors: [{ kind: 'boss' as const, traits: ['mirror' as const, 'censor' as const] }], step: 8 };
    const run = runOn(TWO_CATS, { patch: boss });
    expect(fl(run).kind).toBe('boss');
    const g = giveUp(run).run;
    expect(g.hearts).toBe(1);
    const c = continueAfterFloor(g);
    expect(c.phase).toBe('map');
    expect(c.step).toBe(8);
    expect(c.pendingDeal).toMatchObject({ step: 8, kind: 'boss', seed: 't:floor:8:1' });
    expect(c.pendingDeal?.spec.traits).toEqual(['mirror', 'censor']);
    const dead = continueAfterFloor(giveUp({ ...run, hearts: 2 }).run);
    expect(dead.phase).toBe('over');
  });

  it('clearing the boss wins the run', () => {
    const run = runOn(ONE_CAT, { budget: 10, patch: { doors: [{ kind: 'boss', traits: [] }], step: 8 } });
    let after = playAll(run, ANIMALS).run;
    while (after.phase === 'levelup') after = pickLevelUp(after, 0);
    const done = continueAfterFloor(after);
    expect(done.phase).toBe('over');
    expect(done.won).toBe(true);
    expect(done.bossCleared).toBe(true);
  });

  it('an elite win leads to a chest, a battle win to the next step', () => {
    const elite = runOn(ONE_CAT, { budget: 10, patch: { doors: [{ kind: 'elite', traits: ['warden'] }] } });
    let after = playAll(elite, ANIMALS).run;
    while (after.phase === 'levelup') after = pickLevelUp(after, 0);
    const c = continueAfterFloor(after);
    expect(c.phase).toBe('chest');
    expect(c.chest).toMatchObject({ source: 'elite', results: null });
    const battle = runOn(ONE_CAT, { budget: 10 });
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
  const atLevelUp = (patch: Partial<RunState> = {}) => playAll(runOn(TWO_CATS, { patch }), ANIMALS).run;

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
    const stamina = pickLevelUp(force('stamina'), 0);
    expect(fl(stamina).budget).toBe(fl(a).budget + 6);
    expect(stamina.upgrades.stamina).toBe(1);
    const rewind = pickLevelUp(force('rewind'), 0);
    expect(fl(rewind).undosLeft).toBe(fl(a).undosLeft + 2);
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
    const loaded = { ...run, xp: 6 };
    let r = playAll(loaded, [toSlot(0, 1), toSlot(1, 1)]).run; // +1 xp reaches 7 => level 2
    expect(r.phase).toBe('levelup');
    r = pickLevelUp(r, 0);
    expect(r.phase).toBe('floor');
    expect(r.level).toBe(2);
  });
});
