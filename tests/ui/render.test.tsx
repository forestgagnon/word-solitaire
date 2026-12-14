// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { App } from '../../src/app/App';
import { KEYS, playMove, saveRun, type KV } from '../../src/run';
import { runOn, toSlot, TWO_CATS } from '../run/helpers';

vi.mock('virtual:pwa-register/preact', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

function fakeStore(): KV & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

beforeEach(() => {
  // happy-dom has no Worker, so the solver client runs in-process; make sure of it
  vi.stubGlobal('Worker', undefined);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function startFloor(store: KV) {
  const view = render(<App store={store} />);
  fireEvent.click(screen.getByRole('button', { name: 'Start run' }));
  expect(screen.getByRole('main', { name: 'Map' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /^Battle\./ }));
  await waitFor(() => expect(view.container.querySelector('.hud')).toBeTruthy(), { timeout: 15000 });
  // saving runs in an effect after the render
  await waitFor(() => expect(JSON.parse(store.getItem(KEYS.run) ?? '{}').phase).toBe('floor'));
  return view;
}

describe('Word Rogue shell', () => {
  it('shows the title, then the map after starting a run', () => {
    const { container } = render(<App store={fakeStore()} />);
    expect(screen.getByRole('heading', { name: 'Word Rogue' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start run' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    expect(container.querySelector('.records')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start run' }));
    expect(screen.getByRole('main', { name: 'Map' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Battle\./ }).length).toBe(1); // step 0 is one battle
  });

  it('choosing a door deals a floor and the HUD shows the fuel tank', async () => {
    const store = fakeStore();
    const { container } = await startFloor(store);
    const tank = container.querySelector('.fuel');
    expect(tank?.getAttribute('aria-label')).toMatch(/^Fuel \d+$/);
    expect(container.querySelector('.fuel-num b')?.textContent).toMatch(/^\d+$/);
    expect(container.querySelector('.floor-tag')?.textContent).toContain('FLOOR 1 / 7');
    expect(container.querySelectorAll('.column').length).toBe(5);
    expect(screen.getByRole('button', { name: /^Undo/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    // the run is saved under the rogue keys
    expect(store.map.has(KEYS.run)).toBe(true);
  }, 20000);

  it('a stock tap spends a move and no card or slot carries a per-category colour', async () => {
    const { container } = await startFloor(fakeStore());
    const before = Number(container.querySelector('.fuel-num b')?.textContent);
    fireEvent.click(screen.getByRole('button', { name: /^Stock, \d+ cards$/ }));
    expect(Number(container.querySelector('.fuel-num b')?.textContent)).toBe(before - 1);
    for (const el of Array.from(container.querySelectorAll('.card, .slot'))) {
      expect(el.getAttribute('style') ?? '').not.toMatch(/--cat|color|background|border/i);
    }
    expect(container.querySelector('.hl, .legal')).toBeNull();
  }, 20000);

  it('pause then restart run starts again from the map', async () => {
    const { container } = await startFloor(fakeStore());
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('dialog', { name: 'PAUSED' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Give up floor' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restart run' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('main', { name: 'Map' })).toBeTruthy();
    expect(container.querySelector('.hud')).toBeNull();
  }, 20000);

  it('offers Continue when a run is saved', async () => {
    const store = fakeStore();
    await startFloor(store);
    cleanup();
    render(<App store={store} />);
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  }, 20000);

  it('give up ends the floor and shows the floor-lost panel', async () => {
    await startFloor(fakeStore());
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('button', { name: 'Give up floor' }));
    expect(await screen.findByRole('dialog', { name: 'FLOOR LOST' }, { timeout: 3000 })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('main', { name: 'Map' })).toBeTruthy();
  }, 20000);

  it('a saved run in the level-up phase shows the modal, and picking a card goes back to the floor', async () => {
    let run = runOn(TWO_CATS, { patch: { xp: 29 } });
    run = playMove(run, toSlot(0, 1)).run; // opens the animals slot
    run = playMove(run, toSlot(1, 1)).run; // first word: the thirtieth XP
    expect(run.phase).toBe('levelup');
    const store = fakeStore();
    saveRun(run, store);
    const { container } = render(<App store={store} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    const dialog = await screen.findByRole('dialog', { name: 'LEVEL UP!' }, { timeout: 3000 });
    expect(dialog.querySelectorAll('.item-card').length).toBe(3);
    expect(container.querySelector('.rays')).toBeTruthy();
    fireEvent.click(dialog.querySelector('.item-card') as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(container.querySelector('.hud')).toBeTruthy();
  });

  it('a saved run at the shop shows prices and disables what cannot be afforded', () => {
    const base = runOn(TWO_CATS, { patch: { gold: 20 } });
    const store = fakeStore();
    saveRun({ ...base, phase: 'shop', floor: null, shop: { stock: [{ id: 'rewind', price: 15, sold: false }, { id: 'oracle', price: 25, sold: false }], rerolls: 0 } }, store);
    render(<App store={store} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect((screen.getByRole('button', { name: /^Rewind\./ }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole('button', { name: /^Oracle\./ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: /Heal 1 heart/ }) as HTMLButtonElement).disabled).toBe(true); // hearts are full
    fireEvent.click(screen.getByRole('button', { name: /^Rewind\./ }));
    expect(screen.getByText('SOLD')).toBeTruthy();
  });
});

const bar = () => within(document.querySelector('nav.action-bar') as HTMLElement);

describe('R4 floor UI', () => {
  const state = {
    categories: { a: 3, b: 3 },
    columns: [{ down: ['b:b1'], up: ['a:a1'] }, { up: ['C:a'] }, {}],
    waste: ['b:b2'],
    stock: ['b:b3'],
    slots: [{ categoryId: null }, { categoryId: null }],
    pockets: [[], ['b:b2']],
  };
  async function open(patch: Parameters<typeof runOn>[1] = {}) {
    const store = fakeStore();
    saveRun(runOn(state, { fuel: 30, ...patch }), store);
    const view = render(<App store={store} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    return view;
  }

  it('HUD shows the fuel tank hot under 15 and pulsing at 5', async () => {
    const { container, rerender } = await open({ fuel: 30 });
    expect(container.querySelector('.fuel')?.className).not.toMatch(/hot/);
    cleanup();
    await open({ fuel: 12 });
    expect(document.querySelector('.fuel')?.className).toMatch(/hot/);
    expect(document.querySelector('.fuel')?.className).not.toMatch(/critical/);
    cleanup();
    await open({ fuel: 5 });
    expect(document.querySelector('.fuel')?.className).toMatch(/critical/);
    expect(document.querySelector('.fuel-num b')?.textContent).toBe('5');
    void rerender;
  });

  it('pockets render as cells; tap a card, tap an empty pocket', async () => {
    const { container } = await open();
    expect(container.querySelectorAll('.pocket').length).toBe(2);
    expect(container.querySelector('[data-pile="pocket-1"] .card')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^a1, column 1/ }));
    fireEvent.click(container.querySelector('[data-pile="pocket-0"]') as HTMLElement);
    expect(container.querySelector('[data-pile="pocket-0"] .card')).toBeTruthy();
    expect(container.querySelector('.hl, .legal')).toBeNull();
  });

  it('action bar hides unowned powers and shows owned ones', async () => {
    await open();
    expect(bar().queryByRole('button', { name: /^Bury/ })).toBeNull();
    expect(bar().queryByRole('button', { name: /^Dig/ })).toBeNull();
    expect(bar().queryByRole('button', { name: /^Hint/ })).toBeNull();
    cleanup();
    await open({ patch: { upgrades: { bury: 1, dig: 1, oracle: 1, peek: 1 } }, floor: { buryLeft: 1, digLeft: 1, hintsLeft: 1, peeksLeft: 1 } });
    for (const n of ['Undo', 'Bury', 'Dig', 'Peek', 'Hint', 'Pause']) expect(bar().getByRole('button', { name: new RegExp(`^${n}`) })).toBeTruthy();
    expect(document.querySelector('.action-bar.compact')).toBeTruthy();
  });

  it('bury mode: note, bury a column top, Escape cancels', async () => {
    const { container } = await open({ patch: { upgrades: { bury: 1 } }, floor: { buryLeft: 1 } });
    fireEvent.click(bar().getByRole('button', { name: /^Bury/ }));
    expect(screen.getByText('Tap a card to bury it.')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Tap a card to bury it.')).toBeNull();
    fireEvent.click(bar().getByRole('button', { name: /^Bury/ }));
    const stock = () => screen.getByRole('button', { name: /^Stock, \d+ cards$/ }).textContent;
    expect(stock()).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /^a1, column 1/ }));
    expect(stock()).toBe('2');
    expect(container.querySelector('.fuel-num b')?.textContent).toBe('30'); // free
    expect(screen.queryByText('Tap a card to bury it.')).toBeNull();
    expect((bar().getByRole('button', { name: /^Bury/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('dig mode flips a face-down card onto the waste and costs no fuel', async () => {
    const { container } = await open({ patch: { upgrades: { dig: 1 } }, floor: { digLeft: 1 } });
    fireEvent.click(bar().getByRole('button', { name: /^Dig/ }));
    expect(screen.getByText('Tap a column with face-down cards.')).toBeTruthy();
    fireEvent.click(container.querySelector('[data-pile="column-2"]') as HTMLElement); // empty column: stays in mode
    expect(screen.getByText('Tap a column with face-down cards.')).toBeTruthy();
    fireEvent.click(container.querySelector('[data-pile="column-0"]') as HTMLElement);
    expect(container.querySelector('.waste .card.word')?.textContent).toContain('b1');
    expect(container.querySelector('.fuel-num b')?.textContent).toBe('30');
  });

  it('the floor end tally shows fuel granted, spent, banked and the Perfect bonus', async () => {
    const base = runOn(state, { fuel: 30 });
    const f = base.floor!;
    const done = { ...base, phase: 'floorEnd' as const, floor: { ...f, result: 'won' as const, rewards: { xp: 6, gold: 15, efficiencyGold: 5 } } };
    const store = fakeStore();
    saveRun(done, store);
    render(<App store={store} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    const dlg = await screen.findByRole('dialog', { name: 'FLOOR CLEARED' }, { timeout: 3000 });
    const text = dlg.textContent ?? '';
    for (const w of ['Fuel granted', 'Fuel spent', 'Fuel banked', 'Perfect!']) expect(text).toContain(w);
  });

  it('title and map speak of seven floors', () => {
    render(<App store={fakeStore()} />);
    expect(screen.getByText(/Seven floors/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start run' }));
    expect(document.querySelectorAll('.rail .node').length).toBe(7);
  });
});
