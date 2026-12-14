import { useLayoutEffect, useRef } from 'preact/hooks';
import type { RefObject } from 'preact';
import { flipDelta, prefersReducedMotion, type Pt } from '../ui/flip';

export const FLIP_MS = 180;
export const TURN_MS = 150;

export interface Flip {
  /** Pretend a card was last seen at this position (used when it is dropped from a drag). */
  override(id: string, at: Pt): void;
}

/**
 * FLIP animation for cards. After every render, each [data-card] element is compared with where it
 * was last time; moved cards slide from the old spot, newly face-up cards turn over.
 * `resetKey` changes (a new deal) record positions without animating.
 */
export function useFlip(root: RefObject<HTMLElement>, resetKey: string): Flip {
  const seen = useRef(new Map<string, Pt>());
  const overrides = useRef(new Map<string, Pt>());
  const running = useRef(new Map<HTMLElement, Animation[]>());
  const lastKey = useRef(resetKey);
  const api = useRef<Flip>({ override: (id, at) => void overrides.current.set(id, at) });

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = prefersReducedMotion();
    for (const anims of running.current.values()) anims.forEach((a) => {
        a.finished?.catch(() => {}); // cancel() rejects `finished`; that is expected here
        a.cancel();
      });
    running.current.clear();

    const fresh = lastKey.current !== resetKey;
    lastKey.current = resetKey;
    const first = seen.current.size === 0 || fresh;
    const next = new Map<string, Pt>();
    el.querySelectorAll<HTMLElement>('[data-card]').forEach((node) => {
      const id = node.dataset.card!;
      const r = node.getBoundingClientRect();
      const at = { x: r.left, y: r.top };
      next.set(id, at);
      if (first || reduced || typeof node.animate !== 'function') return;
      const before = overrides.current.get(id) ?? seen.current.get(id);
      if (!before) {
        const a = node.animate(
          [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
          { duration: TURN_MS, easing: 'ease-out' },
        );
        running.current.set(node, [a]);
        return;
      }
      const d = flipDelta(before, at);
      if (!d) return;
      const a = node.animate(
        [{ transform: `translate(${d.x}px, ${d.y}px)` }, { transform: 'translate(0, 0)' }],
        { duration: FLIP_MS, easing: 'ease-out' },
      );
      running.current.set(node, [a]);
    });
    overrides.current.clear();
    seen.current = next;
  });

  useLayoutEffect(() => {
    const reset = () => seen.current.clear();
    window.addEventListener('resize', reset);
    return () => window.removeEventListener('resize', reset);
  }, []);

  return api.current;
}
