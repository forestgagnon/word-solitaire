import { useEffect, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import { computeLayout, type Layout } from '../ui/layout';

export const LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 500px)';

export interface BoardLayout extends Layout {
  landscape: boolean;
}

/**
 * Measures the room the board has (its parent's content box) and derives the card size from both
 * width and height. Returns null when nothing can be measured; CSS fallbacks apply then.
 */
export function useBoardLayout(board: RefObject<HTMLElement>, cols: number, slots: number): BoardLayout | null {
  const [layout, setLayout] = useState<BoardLayout | null>(null);

  useEffect(() => {
    const measure = () => {
      const parent = board.current?.parentElement;
      if (!parent) return;
      const cs = getComputedStyle(parent);
      const px = (v: string) => parseFloat(v) || 0;
      const width = parent.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
      const height = parent.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom);
      if (width <= 0 || height <= 0) return;
      const landscape = typeof window.matchMedia === 'function' && window.matchMedia(LANDSCAPE_QUERY).matches;
      const next = { ...computeLayout({ width, height, cols, slots, landscape }), landscape };
      setLayout((p) =>
        p && p.cardW === next.cardW && p.tableauH === next.tableauH && p.landscape === landscape ? p : next,
      );
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [cols, slots]);

  return layout;
}
