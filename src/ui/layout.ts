export const CARD_RATIO = 1.4; // height / width
export const DOWN_STEP = 0.18; // face-down overlap, in card heights
export const UP_STEP = 0.28; // face-up overlap, in card heights
const MIN_SCALE = 0.3; // never squeeze overlap below this share of the normal step
const MAX_CARD_W = 96;
const GAP = 6;

export interface LayoutInput {
  width: number; // usable content width in px (safe areas and padding already removed)
  height: number; // usable content height in px (toolbar already removed)
  cols: number;
  slots: number;
  landscape: boolean;
}

export interface Layout {
  cardW: number;
  cardH: number;
  /** Height available to the tableau, in px. */
  tableauH: number;
}

const MIN_TABLEAU_CARDS = 3.5; // the tableau must at least show this many card heights

export function computeLayout(i: LayoutInput): Layout {
  let cardW: number;
  let tableauH: number;
  if (i.landscape) {
    const railRows = Math.ceil(i.slots / 2) + 1; // slots in two columns, plus the stock row
    const byRail = (i.height - (railRows - 1) * GAP) / railRows / CARD_RATIO;
    const byTableau = (i.height / MIN_TABLEAU_CARDS) / CARD_RATIO;
    const byWidth = (i.width - 2 * (GAP * 2) - (i.cols + 2 - 1) * GAP) / (i.cols + 2);
    cardW = Math.min(byRail, byTableau, byWidth, MAX_CARD_W);
    tableauH = i.height;
  } else {
    const byWidth = (i.width - (i.cols - 1) * GAP) / i.cols;
    // the top row (one card) plus at least MIN_TABLEAU_CARDS card heights must fit
    const byHeight = (i.height - 2 * GAP) / ((1 + MIN_TABLEAU_CARDS) * CARD_RATIO);
    cardW = Math.min(byWidth, byHeight, MAX_CARD_W);
    tableauH = i.height - cardW * CARD_RATIO - 2 * GAP;
  }
  cardW = Math.max(24, Math.floor(cardW * 100) / 100);
  return { cardW, cardH: cardW * CARD_RATIO, tableauH: Math.max(0, tableauH) };
}

export interface ColumnSteps {
  downStep: number; // in card heights
  upStep: number;
  total: number; // column height in card heights
}

/** Overlap steps for a column; squeezed when the normal layout would be taller than `availUnits` card heights. */
export function columnSteps(down: number, up: number, availUnits: number): ColumnSteps {
  const span = down * DOWN_STEP + Math.max(0, up - 1) * UP_STEP; // height above the last card
  let scale = 1;
  if (span > 0 && span + 1 > availUnits) {
    scale = Math.min(1, Math.max(MIN_SCALE, (availUnits - 1) / span));
  }
  return {
    downStep: DOWN_STEP * scale,
    upStep: UP_STEP * scale,
    total: span * scale + 1,
  };
}

/** Longest unbreakable piece of a text; two-word entries may wrap, so only this has to fit on a line. */
export function longestToken(text: string): number {
  return text.split(/\s+/).reduce((m, t) => Math.max(m, t.length), 0);
}

/** Font size in px for a word that must fit on one line inside a card of the given width (mirrors the CSS). */
export function wordFontSize(cardW: number, token: number): number {
  return Math.min(cardW * 0.22, (cardW - 8) / (Math.max(4, token) * 0.58));
}
