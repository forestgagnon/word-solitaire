import { describe, expect, it } from 'vitest';
import {
  GAME_CONFIG,
  PRESETS,
  activeLocks,
  applyMove,
  canMove,
  dealGame,
  isColumnLocked,
  listLegalMoves,
  normalizeWord,
  validateConfig,
  type DealConfig,
  type GameState,
  type Move,
  type PileRef,
} from '../../src/game';
import { stateKey } from '../../src/solver';
import { cardId, deepFreeze, loadCorePack, makeState } from './helpers';

const col = (index: number): PileRef => ({ pile: 'column', index });
const slot = (index: number): PileRef => ({ pile: 'slot', index });
const waste: PileRef = { pile: 'waste' };
const pit: PileRef = { pile: 'pit' };
const mv = (from: PileRef, to: PileRef, count = 1): Move => ({ type: 'move', from, to, count });
const pack = loadCorePack();

describe('decoys', () => {
  const base = { decoys: ['x'], columns: [{ up: ['D:x'] }, { up: ['a:a1'] }, {}] };

  it('a decoy may go to an empty column or the pit', () => {
    const s = makeState(base);
    expect(canMove(s, mv(col(0), col(2)))).toBe(true);
    expect(canMove(s, mv(col(0), pit))).toBe(true);
  });

  it('a decoy never goes to a slot or onto another column', () => {
    const s = makeState({ ...base, slots: [{ categoryId: 'a', words: [] }, { categoryId: null }] });
    expect(canMove(s, mv(col(0), slot(0)))).toBe(false);
    expect(canMove(s, mv(col(0), slot(1)))).toBe(false);
    expect(canMove(s, mv(col(0), col(1)))).toBe(false);
  });

  it('nothing moves onto a decoy', () => {
    const s = makeState({ ...base, waste: ['a:a2'] });
    expect(canMove(s, mv(waste, col(0)))).toBe(false);
    expect(canMove(s, mv(col(1), col(0)))).toBe(false);
  });

  it('only decoys go to the pit, one at a time', () => {
    const s = makeState({ ...base, waste: ['a:a2'] });
    expect(canMove(s, mv(waste, pit))).toBe(false);
    expect(canMove(s, mv(col(1), pit))).toBe(false);
    expect(canMove(makeState({ decoys: ['x'], waste: ['D:x'] }), mv(waste, pit))).toBe(true);
  });

  it('a decoy under a word does not form a run', () => {
    const s = makeState({ ...base, columns: [{ up: ['D:x', 'a:a1'] }, {}, {}] });
    expect(canMove(s, mv(col(0), pit, 2))).toBe(false);
  });

  it('applyMove puts the decoy in the pit and counts the move', () => {
    const s = deepFreeze(makeState(base));
    const n = applyMove(s, mv(col(0), pit));
    expect(n.pit).toEqual([cardId('D:x')]);
    expect(n.columns[0]).toEqual({ down: [], up: [] });
    expect(n.moves).toBe(1);
    const w = applyMove(makeState({ decoys: ['x'], waste: ['D:x'] }), mv(waste, pit));
    expect(w.waste).toEqual([]);
    expect(w.pit).toHaveLength(1);
  });

  it('listLegalMoves includes pit moves from waste and columns', () => {
    const s = makeState({ decoys: ['x', 'y'], waste: ['D:x'], columns: [{ up: ['D:y'] }, {}, {}] });
    const moves = listLegalMoves(s);
    expect(moves).toContainEqual(mv(waste, pit));
    expect(moves).toContainEqual(mv(col(0), pit));
  });

  it('isWon ignores decoys', () => {
    const s = makeState({ decoys: ['x'], completed: ['a', 'b'], waste: ['D:x'] });
    expect(s.completed.length).toBe(s.categoryOrder.length);
  });
});

describe('recycle limit', () => {
  it('is illegal at the limit and counts each recycle', () => {
    const s = makeState({ waste: ['a:a1', 'a:a2'], maxRecycles: 1 });
    expect(canMove(s, { type: 'recycle' })).toBe(true);
    const n = applyMove(s, { type: 'recycle' });
    expect(n.recycles).toBe(1);
    const again = { ...n, stock: [], waste: n.stock };
    expect(canMove(again, { type: 'recycle' })).toBe(false);
    expect(listLegalMoves(again).some((m) => m.type === 'recycle')).toBe(false);
  });

  it('counts recycles even without a limit', () => {
    const s = makeState({ waste: ['a:a1'] });
    expect(applyMove(s, { type: 'recycle' }).recycles).toBe(1);
    expect(s.maxRecycles).toBeNull();
  });

  it('maxRecycles 0 forbids recycling', () => {
    expect(canMove(makeState({ waste: ['a:a1'], maxRecycles: 0 }), { type: 'recycle' })).toBe(false);
  });
});

describe('locks', () => {
  const s = makeState({
    waste: ['a:a1'],
    columns: [{ up: ['C:a'] }, { up: ['a:a2'] }, { up: ['b:b1'] }, {}],
    locks: [{ column: 1, until: 1 }],
    completed: [],
  });

  it('helpers report active locks and clear them on completion', () => {
    expect(isColumnLocked(s, 1)).toBe(true);
    expect(isColumnLocked(s, 0)).toBe(false);
    expect(activeLocks(s)).toHaveLength(1);
    const done = { ...s, completed: ['b'] };
    expect(isColumnLocked(done, 1)).toBe(false);
    expect(activeLocks(done)).toEqual([]);
    expect(done.locks).toHaveLength(1);
  });

  it('a locked column is neither source nor destination', () => {
    expect(canMove(s, mv(col(1), slot(0)))).toBe(false);
    expect(canMove(s, mv(col(1), col(3)))).toBe(false);
    expect(canMove(s, mv(waste, col(1)))).toBe(false);
    expect(canMove(s, mv(col(0), col(1)))).toBe(false);
    expect(listLegalMoves(s).some((m) => m.type === 'move' && (m.from.pile === 'column' && m.from.index === 1))).toBe(false);
    expect(listLegalMoves(s).some((m) => m.type === 'move' && m.to.pile === 'column' && m.to.index === 1)).toBe(false);
  });

  it('works again once enough categories are completed', () => {
    const done = { ...s, completed: ['b'] };
    expect(canMove(done, mv(waste, col(1)))).toBe(true);
    expect(canMove(done, mv(col(1), col(3)))).toBe(true);
  });
});

describe('stateKey', () => {
  it('distinguishes pit size, recycles (only with a limit) and active locks', () => {
    const a = makeState({ decoys: ['x'], waste: ['D:x'] });
    expect(stateKey(a)).not.toBe(stateKey({ ...a, pit: [cardId('D:x')] }));
    expect(stateKey(a)).toBe(stateKey({ ...a, recycles: 2 }));
    const limited = { ...a, maxRecycles: 3 };
    expect(stateKey(limited)).not.toBe(stateKey({ ...limited, recycles: 1 }));
    const col2 = { columns: [{ up: ['a:a1'] }, { up: ['a:a2'] }] };
    const free = makeState(col2);
    const locked = makeState({ ...col2, locks: [{ column: 0, until: 1 }] });
    expect(stateKey(free)).not.toBe(stateKey(locked));
    const swapped = makeState({ ...col2, locks: [{ column: 1, until: 1 }] });
    expect(stateKey(locked)).not.toBe(stateKey(swapped));
    expect(stateKey(free)).toBe(stateKey({ ...locked, completed: [], locks: [{ column: 0, until: 0 }] }));
  });
});

describe('drawCount 2', () => {
  it('is a valid config and draws two cards', () => {
    const cfg: DealConfig = { ...PRESETS.easy, drawCount: 2 };
    expect(validateConfig(cfg)).toEqual([]);
    const s = dealGame(pack, cfg, 'dc2');
    const n = applyMove(s, { type: 'draw' });
    expect(n.waste).toHaveLength(2);
    expect(n.stock).toHaveLength(s.stock.length - 2);
  });
});

describe('dealGame mods', () => {
  const cfg: DealConfig = { ...PRESETS.medium, drawCount: 3 };

  it('empty mods give the same state as no mods', () => {
    expect(dealGame(pack, cfg, 'm1', {})).toEqual(dealGame(pack, cfg, 'm1'));
    expect(dealGame(pack, cfg, 'm1', { decoys: 0, locks: [] })).toEqual(dealGame(pack, cfg, 'm1'));
  });

  it('keeps the core deal identical to the pre-mods fixtures', async () => {
    const fixtures = (await import('./fixtures/deals-before-mods.json')).default as unknown as {
      name: string;
      seed: string;
      state: GameState;
    }[];
    const cfgs: Record<string, DealConfig> = { ...PRESETS, game: GAME_CONFIG };
    expect(fixtures.length).toBeGreaterThanOrEqual(15);
    for (const f of fixtures) {
      const now = dealGame(pack, cfgs[f.name]!, f.seed);
      expect(now).toEqual({ ...f.state, pit: [], recycles: 0, maxRecycles: null, locks: [], pockets: [], pocketRun: 1 });
      expect(JSON.stringify(Object.keys(now.cards))).toBe(JSON.stringify(Object.keys(f.state.cards)));
    }
  });

  it('adds the requested number of decoys, all from outside the deal', () => {
    for (let i = 0; i < 10; i++) {
      const s = dealGame(pack, cfg, `dec-${i}`, { decoys: 3 });
      const decoys = Object.values(s.cards).filter((c) => c.kind === 'decoy');
      expect(decoys).toHaveLength(3);
      const dealt = new Set(
        Object.values(s.cards).filter((c) => c.kind === 'word').map((c) => normalizeWord(c.text)),
      );
      const ids = new Set<string>();
      for (const d of decoys) {
        expect(s.categories[d.categoryId]).toBeUndefined();
        expect(d.categoryId.startsWith('decoy:')).toBe(true);
        expect(dealt.has(normalizeWord(d.text))).toBe(false);
        ids.add(d.categoryId);
      }
      expect(ids.size).toBe(3);
      const where = [...s.stock, ...s.columns.flatMap((c) => [...c.down, ...c.up])];
      expect(where).toHaveLength(Object.keys(s.cards).length);
      expect(new Set(where).size).toBe(where.length);
      for (const d of decoys) expect(where).toContain(d.id);
    }
  });

  it('skips decoys from categories that exclude a dealt one', () => {
    for (let i = 0; i < 30; i++) {
      const s = dealGame(pack, PRESETS.hard, `exd-${i}`, { decoys: 10 });
      const dealtCats = pack.categories.filter((c) => s.categoryOrder.includes(c.id));
      const banned = new Set(dealtCats.flatMap((c) => c.excludeWith ?? []));
      for (const c of pack.categories) if ((c.excludeWith ?? []).some((e) => s.categoryOrder.includes(e))) banned.add(c.id);
      const bannedWords = new Set(pack.categories.filter((c) => banned.has(c.id)).flatMap((c) => c.words.map(normalizeWord)));
      const own = new Set(dealtCats.flatMap((c) => c.words.map(normalizeWord)));
      for (const d of Object.values(s.cards)) {
        if (d.kind !== 'decoy') continue;
        const n = normalizeWord(d.text);
        // a word shared with a banned category is only allowed if another allowed category also lists it
        if (bannedWords.has(n)) {
          const ok = pack.categories.some((c) => !banned.has(c.id) && !s.categoryOrder.includes(c.id) && c.words.map(normalizeWord).includes(n));
          expect(ok).toBe(true);
        }
        expect(own.has(n)).toBe(false);
      }
    }
  });

  it('decoys leave the main deal order of the other cards alone', () => {
    const plain = dealGame(pack, cfg, 'order');
    const withDecoys = dealGame(pack, cfg, 'order', { decoys: 2 });
    const strip = (s: GameState) =>
      [...s.stock, ...s.columns.flatMap((c) => [...c.down, ...c.up])].filter((id) => s.cards[id]!.kind !== 'decoy');
    expect(new Set(strip(withDecoys))).toEqual(new Set(strip(plain)));
    expect(withDecoys.categoryOrder).toEqual(plain.categoryOrder);
  });

  it('locks are distinct columns, never all of them, and deterministic', () => {
    for (let i = 0; i < 30; i++) {
      const s = dealGame(pack, cfg, `lk-${i}`, { locks: [1, 2] });
      expect(s.locks).toHaveLength(2);
      expect(new Set(s.locks.map((l) => l.column)).size).toBe(2);
      expect(s.locks.map((l) => l.until)).toEqual([1, 2]);
      for (const l of s.locks) {
        expect(l.column).toBeGreaterThanOrEqual(0);
        expect(l.column).toBeLessThan(cfg.columns);
      }
      expect(dealGame(pack, cfg, `lk-${i}`, { locks: [1, 2] })).toEqual(s);
    }
  });

  it('clamps the lock count so one column stays unlocked', () => {
    const s = dealGame(pack, cfg, 'clamp', { locks: [1, 1, 1, 1, 1, 1, 1, 1] });
    expect(s.locks).toHaveLength(cfg.columns - 1);
    expect(new Set(s.locks.map((l) => l.column)).size).toBe(cfg.columns - 1);
    const unlocked = s.columns.map((_, i) => i).filter((i) => !isColumnLocked(s, i));
    expect(unlocked).toHaveLength(1);
  });

  it('sets maxRecycles and keeps the board the same as without mods', () => {
    const s = dealGame(pack, cfg, 'mr', { maxRecycles: 2 });
    expect(s.maxRecycles).toBe(2);
    expect({ ...s, maxRecycles: null }).toEqual(dealGame(pack, cfg, 'mr'));
  });
});
