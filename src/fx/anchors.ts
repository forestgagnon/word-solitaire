/** Finds screen rectangles for effect anchors using data attributes in the page. */
import type { Anchor, Target } from './effects';
import type { RectLike } from './particles';

const q = (sel: string): HTMLElement | null => (typeof document === 'undefined' ? null : document.querySelector<HTMLElement>(sel));
const esc = (s: string) => s.replace(/["\\]/g, '\\$&');

export function targetEl(t: Target): HTMLElement | null {
  return t === 'center' ? null : q(`[data-fx="${t}"]`);
}

export function slotEl(index: number): HTMLElement | null {
  return q(`[data-pile="slot-${index}"]`);
}

function rectOf(el: HTMLElement | null): RectLike | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width === 0 && r.height === 0 ? null : r;
}

function screenCenter(): RectLike {
  const w = typeof window === 'undefined' ? 390 : window.innerWidth;
  const h = typeof window === 'undefined' ? 844 : window.innerHeight;
  return { left: w / 2 - 1, top: h * 0.42 - 1, width: 2, height: 2 };
}

/** A fixed spot on the right edge where the combo counter sits. */
function comboSpot(): RectLike {
  const w = typeof window === 'undefined' ? 390 : window.innerWidth;
  const h = typeof window === 'undefined' ? 844 : window.innerHeight;
  return { left: w - 44, top: h * 0.4, width: 2, height: 2 };
}

/**
 * Where an anchor is right now. A card that already left the board is looked for in the slot that
 * holds it as its last word, then in the slot named by `fallbackSlot`, then the middle of the screen.
 */
export function resolveAnchor(a: Anchor, fallbackSlot: number | null = null): RectLike {
  if ('card' in a) {
    return (
      rectOf(q(`[data-card="${esc(a.card)}"]`)) ??
      rectOf(q(`[data-last="${esc(a.card)}"]`)) ??
      (fallbackSlot !== null ? rectOf(slotEl(fallbackSlot)) : null) ??
      screenCenter()
    );
  }
  if ('slot' in a) return rectOf(slotEl(a.slot)) ?? screenCenter();
  if (a.target === 'center') return screenCenter();
  return rectOf(targetEl(a.target)) ?? (a.target === 'combo' ? comboSpot() : screenCenter());
}

/** Restarts a one-shot CSS pulse on an element. */
export function pulseEl(el: HTMLElement | null, cls = 'fx-pulse', ms = 520): void {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}
