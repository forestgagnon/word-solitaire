// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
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
    expect(container.querySelectorAll('.waste .card').length).toBe(1); // placeholder only
    expect(container.querySelector('.waste .placeholder-card')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Stock, \d+ cards$/ }));
    expect(container.querySelector('.waste .placeholder-card')).toBeNull();
    expect(container.querySelector('.waste .card.word, .waste .card.category')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('opens settings and shows the move counter in counted mode', () => {
    const { container } = render(<App storage={fakeStorage()} />);
    expect(container.querySelector('.moves')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('checkbox'));
    expect(container.querySelector('.moves')?.textContent).toContain('Moves: 0');
  });
});
