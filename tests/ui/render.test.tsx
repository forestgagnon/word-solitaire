// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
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
    const fuse = container.querySelector('.fuse');
    expect(fuse?.getAttribute('aria-label')).toMatch(/^Fuel \d+$/);
    expect(container.querySelector('.fuse-label b')?.textContent).toMatch(/^\d+$/);
    expect(container.querySelector('.floor-tag')?.textContent).toContain('FLOOR 1 / 7');
    expect(container.querySelectorAll('.column').length).toBe(5);
    expect(screen.getByRole('button', { name: /^Undo/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    // the run is saved under the rogue keys
    expect(store.map.has(KEYS.run)).toBe(true);
  }, 20000);

  it('a stock tap spends a move and no card or slot carries a per-category colour', async () => {
    const { container } = await startFloor(fakeStore());
    const before = Number(container.querySelector('.fuse-label b')?.textContent);
    fireEvent.click(screen.getByRole('button', { name: /^Stock, \d+ cards$/ }));
    expect(Number(container.querySelector('.fuse-label b')?.textContent)).toBe(before - 1);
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
