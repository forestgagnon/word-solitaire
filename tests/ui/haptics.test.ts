import { afterEach, describe, expect, it, vi } from 'vitest';
import { canVibrate, haptic } from '../../src/ui/haptics';

const nav = globalThis as unknown as { navigator?: { vibrate?: unknown } };
const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

function setNavigator(value: unknown) {
  Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true });
}

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'navigator', original);
  else delete nav.navigator;
});

describe('haptic', () => {
  it('is a no-op when unsupported', () => {
    setNavigator({});
    expect(canVibrate()).toBe(false);
    expect(haptic('move', true)).toBe(false);
  });

  it('is a no-op when switched off', () => {
    const vibrate = vi.fn();
    setNavigator({ vibrate });
    expect(haptic('move', false)).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('uses the right pattern for each event', () => {
    const vibrate = vi.fn();
    setNavigator({ vibrate });
    expect(haptic('move', true)).toBe(true);
    haptic('complete', true);
    haptic('invalid', true);
    expect(vibrate.mock.calls).toEqual([[10], [30], [[15, 40, 15]]]);
  });

  it('swallows errors from vibrate', () => {
    setNavigator({ vibrate: () => { throw new Error('blocked'); } });
    expect(haptic('move', true)).toBe(false);
  });
});
