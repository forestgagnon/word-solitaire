export const CARD_RATIO = 1.4; // height / width
export const DOWN_STEP = 0.18; // face-down overlap, in card heights
export const UP_STEP = 0.28; // face-up overlap, in card heights
const MIN_SCALE = 0.3; // never squeeze overlap below this share of the normal step
export const MAX_RATIO = 2; // cards may grow taller than CARD_RATIO when the viewport has room
const WANT_TABLEAU_CARDS = 6.5; // tableau height to keep, in card heights, before cards stretch
const MAX_CARD_W = 96;
const GAP = 6;

/** Height of the pocket row in card heights (cells show the top part of a card). */
export const POCKET_ROW = 0.62;
/** Label of an empty pocket cell. */
export const POCKET_LABEL = 'POCKET';

export interface LayoutInput {
  width: number; // usable content width in px (safe areas and padding already removed)
  height: number; // usable content height in px (toolbar already removed)
  cols: number;
  slots: number;
  landscape: boolean;
  /** The Pit sits in the top row (it takes one more card width). */
  pit?: boolean;
  /** Number of pockets; they get a row of their own under the top row (in the rail in landscape). */
  pockets?: number;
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
  const pr = i.pockets ? POCKET_ROW : 0; // pocket row height in card heights
  const pg = i.pockets ? GAP : 0; // and the gap under it
  if (i.landscape) {
    const rail = i.pit ? 3 : 2; // the stock row is two cards wide, three with the pit
    const railRows = Math.ceil(i.slots / 2) + 1; // slots in two columns, plus the stock row (the pit shares it)
    const byRail = (i.height - (railRows - 1) * GAP - pg) / (railRows + pr) / CARD_RATIO;
    const byTableau = (i.height / MIN_TABLEAU_CARDS) / CARD_RATIO;
    const byWidth = (i.width - 2 * (GAP * 2) - (i.cols + rail - 1) * GAP) / (i.cols + rail);
    cardW = Math.min(byRail, byTableau, byWidth, MAX_CARD_W);
    tableauH = i.height;
  } else {
    // the top row holds every slot plus the stock, the waste and maybe the pit, so it may be wider than the tableau
    const cols = Math.max(i.cols, i.slots + 2 + (i.pit ? 1 : 0), i.pockets ?? 0);
    const byWidth = (i.width - (cols - 1) * GAP) / cols;
    // the top row (one card), the pocket row and at least MIN_TABLEAU_CARDS card heights must fit
    const byHeight = (i.height - 2 * GAP - pg) / ((1 + pr + MIN_TABLEAU_CARDS) * CARD_RATIO);
    cardW = Math.min(byWidth, byHeight, MAX_CARD_W);
    tableauH = i.height - cardW * CARD_RATIO * (1 + pr) - 2 * GAP - pg;
  }
  cardW = Math.max(24, Math.floor(cardW * 100) / 100);
  let ratio = CARD_RATIO;
  if (!i.landscape) {
    // height to spare: make the cards taller (the width stays) while the tableau keeps its room
    const fit = (i.height - 2 * GAP - pg) / (cardW * (1 + pr + WANT_TABLEAU_CARDS));
    ratio = Math.min(MAX_RATIO, Math.max(CARD_RATIO, fit));
    tableauH = i.height - cardW * ratio * (1 + pr) - 2 * GAP - pg;
  }
  return { cardW, cardH: cardW * ratio, tableauH: Math.max(0, tableauH) };
}

export interface ColumnSteps {
  downStep: number; // in card heights
  upStep: number;
  total: number; // column height in card heights
}

export const MAX_GROW = 2; // tallest overlap stretch when the viewport has room to spare

/** Height above the last card of a column, in card heights, at the normal overlap. */
export function columnSpan(down: number, up: number): number {
  return down * DOWN_STEP + Math.max(0, up - 1) * UP_STEP;
}

/**
 * Shared overlap stretch for all columns: 1 when the tallest column already fills the room,
 * up to MAX_GROW when there is space to spare (cards show more of their face, not more width).
 */
export function growFor(maxSpan: number, availUnits: number): number {
  if (maxSpan <= 0 || !Number.isFinite(availUnits)) return 1;
  return Math.min(MAX_GROW, Math.max(1, (availUnits - 1) / maxSpan));
}

/** Overlap steps for a column; squeezed when the normal layout would be taller than `availUnits` card heights. */
export function columnSteps(down: number, up: number, availUnits: number, grow = 1): ColumnSteps {
  const span = columnSpan(down, up);
  let scale = grow;
  if (span > 0 && span * grow + 1 > availUnits) {
    scale = Math.min(grow, Math.max(MIN_SCALE, (availUnits - 1) / span));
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

const NARROW = new Set('iljtfrI.,\'1');
const WIDE = new Set('mwMW');

/** Rough width in em of the widest unbreakable piece of a text (narrow letters count less, m and w more). */
export function textEm(text: string): number {
  let widest = 0;
  for (const token of text.split(/\s+/)) {
    let w = 0;
    for (const ch of token) {
      if (WIDE.has(ch)) w += 0.92;
      else if (NARROW.has(ch)) w += 0.36;
      else if (ch !== ch.toLowerCase()) w += 0.7; // capitals
      else w += 0.6;
    }
    widest = Math.max(widest, w);
  }
  return Math.max(2.4, widest);
}

/** Font size in px for a word that must fit on one line inside a card of the given width (mirrors the CSS). */
export function wordFontSize(cardW: number, em: number): number {
  return Math.min(cardW * 0.22, (cardW - 8) / Math.max(2.4, em));
}

export const CAT_MIN_FONT = 7;
const CAT_BOLD = 1.08; // category names are bolder than words

/** Font size in px for a category name inside a card of the given width (mirrors the CSS). */
export function catNameFontSize(cardW: number, em: number): number {
  return Math.max(CAT_MIN_FONT, Math.min(cardW * 0.18, (cardW - 9) / (Math.max(2.4, em) * CAT_BOLD)));
}
