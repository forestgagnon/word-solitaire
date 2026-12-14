// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { App } from '../../src/app/App';

vi.mock('virtual:pwa-register/preact', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

function fakeStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

afterEach(cleanup);

describe('App', () => {
  it('renders the board and responds to the stock', () => {
    const { container } = render(<App storage={fakeStorage()} />);
    expect(screen.getByRole('button', { name: 'New' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
    expect(container.querySelectorAll('.column').length).toBeGreaterThanOrEqual(4);
    expect(container.querySelectorAll('.waste .card').length).toBe(0); // empty outline only
    expect(container.querySelector('.waste .waste-empty')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Stock, \d+ cards$/ }));
    expect(container.querySelector('.waste .waste-empty')).toBeNull();
    expect(container.querySelector('.waste .card.word, .waste .card.category')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows the how-to-play overlay once and remembers it', () => {
    const storage = fakeStorage();
    render(<App storage={storage} />);
    expect(screen.getByRole('dialog', { name: 'How to play' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
    render(<App storage={storage} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
    expect(screen.getByRole('dialog', { name: 'How to play' })).toBeTruthy();
  });

  it('no card or slot carries a per-category colour', () => {
    const storage = fakeStorage();
    storage.setItem('ws:v1:settings', JSON.stringify({ seenIntro: true }));
    const { container } = render(<App storage={storage} />);
    fireEvent.click(screen.getByRole('button', { name: /^Stock, \d+ cards$/ }));
    const els = container.querySelectorAll('.card, .slot');
    expect(els.length).toBeGreaterThan(5);
    for (const el of Array.from(els)) {
      const style = el.getAttribute('style') ?? '';
      expect(style).not.toMatch(/--cat|color|background|border/i);
    }
    expect(container.querySelector('.colour-hints')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.queryByRole('checkbox', { name: /colour/i })).toBeNull();
  });

  it('asks before replacing a game in progress', () => {
    const storage = fakeStorage();
    storage.setItem('ws:v1:settings', JSON.stringify({ seenIntro: true }));
    render(<App storage={storage} />);
    fireEvent.click(screen.getByRole('button', { name: /^Stock, \d+ cards$/ }));
    fireEvent.click(screen.getByRole('button', { name: 'New' }));
    fireEvent.click(screen.getByRole('button', { name: /^New game · Medium$/ }));
    expect(screen.getByRole('dialog', { name: 'Start a new game?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens settings and shows the move counter in counted mode', () => {
    const { container } = render(<App storage={fakeStorage()} />);
    expect(container.querySelector('.moves')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Counted mode/ }));
    expect(container.querySelector('.moves')?.textContent).toContain('Moves 0');
  });

  it('offers new game and daily deal from the New button', () => {
    render(<App storage={fakeStorage()} />);
    fireEvent.click(screen.getByRole('button', { name: 'New' }));
    expect(screen.getByRole('button', { name: /^New game · Medium$/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Daily deal · \w{3} \d+/ })).toBeTruthy();
  });

  it('keeps the last pack checked', () => {
    render(<App storage={fakeStorage()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Trivia' }));
    expect((screen.getByRole('checkbox', { name: 'Everyday' }) as HTMLInputElement).disabled).toBe(true);
  });

  it('shows stats from settings', () => {
    render(<App storage={fakeStorage()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Stats' }));
    expect(screen.getByText(/Hints used: 0/)).toBeTruthy();
  });

  it('shows par next to moves once the solver deal arrives', async () => {
    const { container } = render(<App storage={fakeStorage()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Counted mode/ }));
    await waitFor(() => expect(container.querySelector('.moves')?.textContent).toMatch(/Moves 0 · Par \d+/), {
      timeout: 15000,
    });
  }, 20000);
});
