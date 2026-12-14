import type { JSX } from 'preact';

/**
 * Our own chunky inline icons, one per catalog icon key (upgrades, evolutions, curses, traits, doors)
 * plus a few for the interface. All are drawn on a 24 x 24 grid with a dark outline.
 */
const K = '#0b0820';
const GOLD = '#ffd34d';
const CYAN = '#3ef0ff';
const RED = '#ff3d6e';
const VIOLET = '#b26bff';
const PALE = '#eef0ff';

/** A path stroked twice, so thin lines get the same dark outline as the filled shapes. */
function Ln({ d, c, w = 2.6 }: { d: string; c: string; w?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={K} stroke-width={w + 2.2} />
      <path d={d} fill="none" stroke={c} stroke-width={w} />
    </>
  );
}

function Rune({ glyph }: { glyph: string }) {
  return (
    <>
      <rect x="3.5" y="3" width="17" height="18" rx="4.5" fill="#3a3070" />
      <path d="M6.5 6.5h2M15.5 17.5h2" stroke="#6a5fb8" stroke-width="1.4" />
      <path d={glyph} fill="none" stroke="#ffe9a0" stroke-width="2.4" />
    </>
  );
}

const Eye = ({ iris }: { iris: string }) => (
  <>
    <path d="M1.5 12C5 6.5 9 5 12 5s7 1.5 10.5 7C19 17.5 15 19 12 19S5 17.5 1.5 12z" fill={PALE} />
    <circle cx="12" cy="12" r="4.4" fill={iris} />
    <circle cx="12" cy="12" r="1.8" fill={K} />
    <circle cx="10.6" cy="10.6" r="1" fill="#fff" stroke="none" />
  </>
);

const ART: Record<string, () => JSX.Element> = {
  /* doors */
  battle: () => (
    <>
      <path d="M17 3h4v4L10 18 6 14z" fill="#dfe8ff" />
      <path d="M4.5 12.5l7 7" stroke={K} stroke-width="5" />
      <path d="M4.5 12.5l7 7" stroke={GOLD} stroke-width="2.6" />
      <path d="M6 18l-3 3" stroke="#a05a1e" stroke-width="3" />
    </>
  ),
  elite: () => (
    <>
      <path d="M12 3C7 3 4 6.5 4 10.5c0 2.5 1.2 4 2.5 5V20h11v-4.5c1.3-1 2.5-2.5 2.5-5C20 6.5 17 3 12 3z" fill={PALE} />
      <circle cx="9" cy="11" r="2.2" fill={K} />
      <circle cx="15" cy="11" r="2.2" fill={K} />
      <path d="M12 13.5l-1.2 2.2h2.4z" fill={K} />
      <path d="M9.5 20v-2.6M12 20v-2.6M14.5 20v-2.6" fill="none" />
    </>
  ),
  boss: () => (
    <>
      <path d="M3 2c0 5 1.5 7 4 8M21 2c0 5-1.5 7-4 8" fill="none" stroke={K} stroke-width="5" />
      <path d="M3 2c0 5 1.5 7 4 8M21 2c0 5-1.5 7-4 8" fill="none" stroke={GOLD} stroke-width="2.4" />
      <path d="M12 5C7.5 5 4.5 8 4.5 12c0 2.4 1.2 3.8 2.5 4.8V21h10v-4.2c1.3-1 2.5-2.4 2.5-4.8 0-4-3-7-7.5-7z" fill={RED} />
      <path d="M6.5 10.5l4 2.2M17.5 10.5l-4 2.2" stroke={K} stroke-width="2.4" />
      <path d="M9 21v-2.5M12 21v-2.5M15 21v-2.5M9 16.8h6" fill="none" />
    </>
  ),
  shop: () => (
    <>
      <path d="M3 9l2-5.5h14L21 9z" fill={RED} />
      <path d="M8 3.5L7 9M12 3.5V9M16 3.5L17 9" stroke={PALE} stroke-width="1.6" fill="none" />
      <rect x="4.5" y="9" width="15" height="11.5" rx="1.5" fill="#c27a2c" />
      <rect x="4.5" y="12.5" width="15" height="2.6" fill="#8d531a" />
      <circle cx="12" cy="17.8" r="2" fill={GOLD} />
    </>
  ),
  campfire: () => (
    <>
      <path d="M12 2.5c1 3.5 5 5 5 10a5 5 0 0 1-10 0c0-2.4 1-3.6 1.6-5 .6 1.2 1.2 1.8 2 2 0-2.2-.6-4.4 1.4-7z" fill="#ff8a3d" />
      <path d="M12 10c.4 1.6 2.4 2.4 2.4 4.6a2.4 2.4 0 0 1-4.8 0c0-1.2.6-1.8 1-2.6.3.5.7.8 1 .8z" fill={GOLD} stroke="none" />
      <path d="M4 21l16-4M4 17l16 4" stroke={K} stroke-width="5" />
      <path d="M4 21l16-4M4 17l16 4" stroke="#a05a1e" stroke-width="2.6" />
    </>
  ),
  altar: () => (
    <>
      <path d="M12 2.5l3.4 4.2L12 11 8.6 6.7z" fill={VIOLET} />
      <path d="M8.5 19l1.2-6.5h4.6l1.2 6.5z" fill="#b9b0e0" />
      <path d="M5.5 21.5v-2.5h13v2.5z" fill="#8a7fb8" />
    </>
  ),
  chest: () => (
    <>
      <rect x="3" y="10" width="18" height="10.5" rx="2" fill="#c27a2c" />
      <path d="M3 11.5V9a4.5 4.5 0 0 1 4.5-4.5h9A4.5 4.5 0 0 1 21 9v2.5z" fill="#e6a04a" />
      <rect x="10" y="10.5" width="4" height="5.5" rx="1" fill={GOLD} />
      <path d="M3 14.5h18" fill="none" />
    </>
  ),
  /* interface */
  heart: () => <path d="M12 21s-8.5-5.4-8.5-11.4A4.6 4.6 0 0 1 12 7.2a4.6 4.6 0 0 1 8.5 2.4C20.5 15.6 12 21 12 21z" fill={RED} />,
  heartEmpty: () => (
    <path d="M12 21s-8.5-5.4-8.5-11.4A4.6 4.6 0 0 1 12 7.2a4.6 4.6 0 0 1 8.5 2.4C20.5 15.6 12 21 12 21z" fill="#2a2450" />
  ),
  coin: () => (
    <>
      <circle cx="12" cy="12" r="9" fill={GOLD} />
      <circle cx="12" cy="12" r="5.4" fill="none" stroke="#c98f00" stroke-width="1.8" />
      <path d="M12 9v6" stroke="#c98f00" stroke-width="1.8" />
    </>
  ),
  gem: () => (
    <>
      <path d="M7 3.5h10l4.5 6L12 21 2.5 9.5z" fill={CYAN} />
      <path d="M2.5 9.5h19M9 3.5l-1.5 6L12 21l4.5-11.5-1.5-6" fill="none" stroke="#1a8fa0" stroke-width="1.2" />
    </>
  ),
  crown: () => <path d="M3 19L2 8l5.2 4L12 4.5 16.8 12 22 8l-1 11z" fill={GOLD} />,
  lock: () => (
    <>
      <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke={K} stroke-width="4.6" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="#c9cfe8" stroke-width="2.4" />
      <rect x="5" y="10.5" width="14" height="10.5" rx="2.5" fill={GOLD} />
      <circle cx="12" cy="15.5" r="1.6" fill={K} />
    </>
  ),
  pause: () => (
    <>
      <rect x="5.5" y="4" width="4.5" height="16" rx="1.5" fill={PALE} />
      <rect x="14" y="4" width="4.5" height="16" rx="1.5" fill={PALE} />
    </>
  ),
  bulb: () => (
    <>
      <path d="M12 2.5a6.5 6.5 0 0 0-3.6 11.9c.7.6 1 1.3 1 2.1h5.2c0-.8.3-1.5 1-2.1A6.5 6.5 0 0 0 12 2.5z" fill={GOLD} />
      <rect x="9.2" y="17.5" width="5.6" height="3.5" rx="1.5" fill="#c9cfe8" />
      <path d="M10 8.5c.5-1 1.2-1.4 2-1.4" stroke="#fff" stroke-width="1.4" fill="none" />
    </>
  ),
  sound: () => (
    <>
      <path d="M3.5 9.5h4l5-4.5v14l-5-4.5h-4z" fill={PALE} />
      <Ln d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" c={CYAN} w={1.8} />
    </>
  ),
  soundOff: () => (
    <>
      <path d="M3.5 9.5h4l5-4.5v14l-5-4.5h-4z" fill={PALE} />
      <Ln d="M16 9l5 6M21 9l-5 6" c={RED} w={1.8} />
    </>
  ),
  die: () => (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" fill={PALE} />
      <circle cx="8.5" cy="8.5" r="1.6" fill={K} />
      <circle cx="15.5" cy="8.5" r="1.6" fill={K} />
      <circle cx="12" cy="12" r="1.6" fill={K} />
      <circle cx="8.5" cy="15.5" r="1.6" fill={K} />
      <circle cx="15.5" cy="15.5" r="1.6" fill={K} />
    </>
  ),
  star: () => <path d="M12 2.5l2.8 6 6.5.8-4.8 4.5 1.3 6.5L12 17l-5.8 3.3 1.3-6.5L2.7 9.3l6.5-.8z" fill={GOLD} />,
  question: () => (
    <>
      <circle cx="12" cy="12" r="9" fill="#2b2260" />
      <Ln d="M9.2 9.5a2.8 2.8 0 1 1 4 2.5c-.9.5-1.2 1-1.2 2" c={PALE} w={2} />
      <circle cx="12" cy="17" r="1.2" fill={PALE} stroke="none" />
    </>
  ),
  /* powers */
  rewind: () => (
    <>
      <Ln d="M12 5.5a7 7 0 1 1-6.6 4.7" c={CYAN} w={2.8} />
      <path d="M2.2 4.5l5.8.4-1.6 5.6z" fill={CYAN} />
      <path d="M12 8.5V12l2.6 1.6" stroke={PALE} stroke-width="2" fill="none" />
    </>
  ),
  peek: () => <Eye iris="#3b82f6" />,
  oracle: () => (
    <>
      <circle cx="12" cy="10.5" r="7.5" fill={VIOLET} />
      <path d="M8 6.5a5 5 0 0 1 3-1.8" stroke="#fff" stroke-width="1.8" fill="none" />
      <path d="M12 8.5l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill={GOLD} stroke="none" />
      <path d="M6.5 18.5h11l1.5 3h-14z" fill="#5a4a9a" />
    </>
  ),
  /* a jerry can with a plus: a bigger tank */
  reserve: () => (
    <>
      <path d="M5 8.5c0-1.4 1-2.5 2.4-2.5H15l3.6 3.6V20a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 20z" fill="#e0623a" />
      <path d="M5 8.5c0-1.4 1-2.5 2.4-2.5H12v3H5z" fill="#ff9a6a" />
      <path d="M12.5 6V2.8h3.6V6" fill="#6a5fb8" />
      <path d="M11.8 12.5v6M8.8 15.5h6" stroke={PALE} stroke-width="2.6" fill="none" />
    </>
  ),
  /* interface: one drop of fuel */
  fuel: () => (
    <>
      <path d="M12 2.5C9 7 5.5 10.4 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 10.4 15 7 12 2.5z" fill={GOLD} />
      <path d="M8.6 14.6a3.4 3.4 0 0 0 2.4 3.2" stroke="#fff6c2" stroke-width="1.8" fill="none" />
    </>
  ),
  magnet: () => (
    <>
      <path d="M4.5 3.5v8.5a7.5 7.5 0 0 0 15 0V3.5H15V12a3 3 0 0 1-6 0V3.5z" fill={RED} />
      <path d="M4.5 3.5H9v3.5H4.5zM15 3.5h4.5V7H15z" fill={PALE} />
    </>
  ),
  greed: () => (
    <>
      <circle cx="8.5" cy="15" r="5.5" fill="#e0a800" />
      <circle cx="15.5" cy="15" r="5.5" fill={GOLD} />
      <circle cx="12" cy="8.5" r="5.5" fill="#ffe27a" />
      <path d="M12 6.5v4" stroke="#c98f00" stroke-width="1.8" />
    </>
  ),
  wisdom: () => (
    <>
      <path d="M2.5 6c3.5-1.8 6.5-1.6 9.5 1 3-2.6 6-2.8 9.5-1v13c-3.5-1.8-6.5-1.6-9.5 1-3-2.6-6-2.8-9.5-1z" fill="#8fd0ff" />
      <path d="M12 7v13" fill="none" />
      <path d="M5 9.5c1.6-.5 3-.4 4.4.4M5 13c1.6-.5 3-.4 4.4.4" stroke="#fff" stroke-width="1.4" fill="none" />
    </>
  ),
  vitality: () => (
    <>
      <path d="M12 21s-8.5-5.4-8.5-11.4A4.6 4.6 0 0 1 12 7.2a4.6 4.6 0 0 1 8.5 2.4C20.5 15.6 12 21 12 21z" fill={RED} />
      <path d="M12 9.8v6M9 12.8h6" stroke="#fff" stroke-width="2.4" />
    </>
  ),
  overdrive: () => (
    <>
      <Ln d="M4 5l7 7-7 7" c={GOLD} w={3} />
      <Ln d="M13 5l7 7-7 7" c={RED} w={3} />
    </>
  ),
  extraSlot: () => (
    <>
      <rect x="4" y="3" width="16" height="18" rx="3.5" fill="#2b2260" stroke-dasharray="3.2 2.2" />
      <path d="M12 8v8M8 12h8" stroke={CYAN} stroke-width="2.8" />
    </>
  ),
  spareColumn: () => (
    <>
      <rect x="3.5" y="3" width="11" height="8" rx="2" fill="#4a3f94" />
      <rect x="3.5" y="7.5" width="11" height="8" rx="2" fill="#6a5fb8" />
      <rect x="3.5" y="12" width="11" height="8.5" rx="2" fill={PALE} />
      <circle cx="17.5" cy="16.5" r="5" fill={CYAN} />
      <path d="M17.5 14v5M15 16.5h5" stroke={K} stroke-width="2" />
    </>
  ),
  lightTouch: () => (
    <>
      <path d="M20.5 3.5c-9.5 0-15 5-15 12.5L3 21l5-2.5c7.5 0 12.5-5 12.5-15z" fill={PALE} />
      <path d="M5.5 19L16 8" fill="none" />
    </>
  ),
  /* a pocket with a card poking out of the top */
  pocket: () => (
    <>
      <rect x="7.5" y="2.5" width="9" height="11" rx="2" fill={PALE} />
      <path d="M10 6h4" stroke="#6a5fb8" stroke-width="1.8" fill="none" />
      <path d="M3.5 9.5h17v6.5a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5z" fill="#6f80d8" />
      <path d="M3.5 9.5h17" stroke={PALE} stroke-width="2.6" fill="none" />
      <path d="M6.5 13.6h11" stroke="#a9b6ff" stroke-width="1.6" stroke-dasharray="2.2 2" fill="none" />
    </>
  ),
  /* two nested pockets with a small stack of cards in the back one */
  deepPockets: () => (
    <>
      <rect x="4.5" y="1.8" width="8" height="6" rx="1.6" fill="#8f98c8" />
      <rect x="7" y="3.4" width="8" height="6" rx="1.6" fill="#c9d0ff" />
      <rect x="9.5" y="5" width="8" height="6" rx="1.6" fill={PALE} />
      <path d="M2.5 10.5h19v5.5a5 5 0 0 1-5 5h-9a5 5 0 0 1-5-5z" fill="#6f80d8" />
      <path d="M2.5 10.5h19" stroke={PALE} stroke-width="2.6" fill="none" />
      <path d="M8 16.6h8" stroke={GOLD} stroke-width="2.4" fill="none" />
    </>
  ),
  /* a card sinks into a stack below it */
  bury: () => (
    <>
      <rect x="4" y="14" width="16" height="3.4" rx="1.4" fill="#4a3f94" />
      <rect x="4" y="18" width="16" height="3.4" rx="1.4" fill="#6a5fb8" />
      <rect x="7.5" y="2.5" width="9" height="8.5" rx="2" fill={PALE} />
      <path d="M12 12v5.5M8.8 14.6l3.2 3.4 3.2-3.4" stroke={RED} stroke-width="2.8" fill="none" />
    </>
  ),
  /* a spade lifting a card out of a pile */
  dig: () => (
    <>
      <rect x="4" y="16.5" width="16" height="4.6" rx="1.6" fill="#4a3f94" />
      <rect x="8" y="2.5" width="8.5" height="8.2" rx="2" fill={CYAN} />
      <path d="M12.2 15V8.2M9.4 10.8l2.8-2.8 2.8 2.8" stroke={K} stroke-width="2.6" fill="none" />
      <path d="M12.2 15V8.2M9.4 10.8l2.8-2.8 2.8 2.8" stroke={GOLD} stroke-width="1.4" fill="none" />
      <path d="M3.5 16.5h5.2l1.1-3.2h4.4l1.1 3.2" fill="none" stroke="none" />
    </>
  ),
  secondWind: () => (
    <>
      <Ln d="M3 9h10.5a3 3 0 1 0-3-3" c={CYAN} w={2.4} />
      <Ln d="M3 14h14.5a3 3 0 1 1-3 3" c={PALE} w={2.4} />
      <Ln d="M3 19h6" c={CYAN} w={2.4} />
    </>
  ),
  /* runes */
  runeLong: () => <Rune glyph="M12 5.5v13M12 7l4.5 3.6M12 12l4.5 3.6" />,
  runeShort: () => <Rune glyph="M12 9v6.5M12 10l3.2 2.4" />,
  runeTwin: () => <Rune glyph="M8.5 6v12M15.5 6v12M8.5 9.5l7 5" />,
  runeEcho: () => <Rune glyph="M9 12h.2M12 8.5a5 5 0 0 1 0 7M15.5 6a9 9 0 0 1 0 12" />,
  runeVowel: () => <Rune glyph="M7.5 18L12 6l4.5 12M9.2 14h5.6" />,
  runeDouble: () => <Rune glyph="M7.5 8l4.5 4-4.5 4M12.5 8l4.5 4-4.5 4" />,
  runeSpace: () => <Rune glyph="M6.5 12h3M14.5 12h3M12 7.5v9" />,
  /* evolutions */
  thirdEye: () => (
    <>
      <path d="M12 1.5l1.6 3M6 3.5l2 2.5M18 3.5l-2 2.5" stroke={GOLD} stroke-width="2" fill="none" />
      <path d="M1.5 13C5 8 9 6.5 12 6.5s7 1.5 10.5 6.5C19 18.5 15 20 12 20S5 18.5 1.5 13z" fill={PALE} />
      <path d="M12 8.5l4 7h-8z" fill={VIOLET} />
      <circle cx="12" cy="13.5" r="1.7" fill={K} />
    </>
  ),
  chronomancer: () => (
    <>
      <path d="M6 2.5h12v3.5c0 3.2-4 5-6 6 2 1 6 2.8 6 6v3.5H6v-3.5c0-3.2 4-5 6-6-2-1-6-2.8-6-6z" fill={VIOLET} />
      <path d="M8 21.5v-1.5c0-1.5 2-3 4-3s4 1.5 4 3v1.5z" fill={GOLD} />
      <path d="M4.5 2.5h15M4.5 21.5h15" stroke={K} stroke-width="2.6" />
    </>
  ),
  midas: () => (
    <>
      <path d="M3 18L2 8l5.2 4L12 4l4.8 8L22 8l-1 10z" fill={GOLD} />
      <circle cx="12" cy="13" r="2.6" fill={RED} />
      <path d="M3.5 20.5h17" stroke={K} stroke-width="2.6" />
      <path d="M19.5 2l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="#fff" stroke="none" />
    </>
  ),
  polyglot: () => (
    <>
      <path d="M2.5 4h12a2 2 0 0 1 2 2v5.5a2 2 0 0 1-2 2H8l-4 3v-3H2.5z" fill={CYAN} />
      <path d="M10 11.5h9.5a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H18v3l-4-3h-4a2 2 0 0 1-2-2v-4.5a2 2 0 0 1 2-2z" fill={GOLD} />
    </>
  ),
  /* curses */
  chains: () => (
    <>
      <rect x="2.5" y="7.5" width="11" height="7" rx="3.5" fill="none" stroke={K} stroke-width="5" transform="rotate(-30 8 11)" />
      <rect x="2.5" y="7.5" width="11" height="7" rx="3.5" fill="none" stroke="#c9cfe8" stroke-width="2.6" transform="rotate(-30 8 11)" />
      <rect x="10.5" y="10.5" width="11" height="7" rx="3.5" fill="none" stroke={K} stroke-width="5" transform="rotate(-30 16 14)" />
      <rect x="10.5" y="10.5" width="11" height="7" rx="3.5" fill="none" stroke="#8f98c8" stroke-width="2.6" transform="rotate(-30 16 14)" />
    </>
  ),
  decoys: () => (
    <>
      <rect x="5" y="3" width="14" height="18" rx="3" fill="#2b2260" transform="rotate(-8 12 12)" />
      <Ln d="M9.7 9.2a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.8" c={PALE} w={2} />
      <circle cx="12.2" cy="16.7" r="1.2" fill={PALE} stroke="none" />
    </>
  ),
  shortFuse: () => (
    <>
      <circle cx="10.5" cy="14" r="7.5" fill="#2a2450" />
      <path d="M7.5 11a4 4 0 0 1 3-2" stroke="#6a5fb8" stroke-width="1.6" fill="none" />
      <path d="M15.5 8.5l2.5-2.5" stroke={K} stroke-width="4.5" />
      <path d="M15.5 8.5l2.5-2.5" stroke="#c9a05a" stroke-width="2.2" />
      <path d="M19.5 1.5l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill={GOLD} />
    </>
  ),
  stingy: () => (
    <>
      <Ln d="M5 12a7 7 0 0 1 12-4.5" c={CYAN} w={2.4} />
      <Ln d="M19 12a7 7 0 0 1-12 4.5" c={CYAN} w={2.4} />
      <path d="M13 3.5l5 .5-1.5 4.8zM11 20.5l-5-.5 1.5-4.8z" fill={CYAN} />
      <Ln d="M10 10l4 4M14 10l-4 4" c={RED} w={2} />
    </>
  ),
  crowded: () => (
    <>
      <rect x="4" y="5" width="11" height="15" rx="2.5" fill="#4a3f94" transform="rotate(-18 9.5 12.5)" />
      <rect x="6.5" y="4" width="11" height="15" rx="2.5" fill="#6a5fb8" />
      <rect x="9" y="5" width="11" height="15" rx="2.5" fill={PALE} transform="rotate(16 14.5 12.5)" />
    </>
  ),
  fog: () => (
    <>
      <path d="M7 16.5a4.2 4.2 0 0 1-.5-8.3A5.8 5.8 0 0 1 17.5 7.5a4.8 4.8 0 0 1 .5 9z" fill="#aab4e0" />
      <Ln d="M4 20h9M10 22.5h10" c="#8f98c8" w={1.6} />
    </>
  ),
  /* traits */
  censor: () => (
    <>
      <path d="M3.5 5.5h17M3.5 18.5h12" stroke={PALE} stroke-width="2.6" />
      <rect x="2.5" y="9.5" width="19" height="5.5" rx="1" fill={K} stroke={PALE} stroke-width="1.4" />
      <path d="M6 12.3h6" stroke={RED} stroke-width="1.8" />
    </>
  ),
  mirror: () => (
    <>
      <ellipse cx="12" cy="10.5" rx="7" ry="8.5" fill="#bdefff" />
      <path d="M8 7.5l4-2M7.8 11.5l6.5-4" stroke="#fff" stroke-width="1.6" fill="none" />
      <path d="M9.5 19v3h5v-3" fill="#c27a2c" />
    </>
  ),
  warden: () => (
    <>
      <path d="M12 2.5l8 3v6.5c0 5-3.8 8-8 9.5-4.2-1.5-8-4.5-8-9.5V5.5z" fill="#8a7fb8" />
      <circle cx="12" cy="10.5" r="2.2" fill={GOLD} />
      <path d="M12 12.5v4" stroke={GOLD} stroke-width="2.6" />
    </>
  ),
  hoarder: () => (
    <>
      <path d="M12 3c-2 2-5 3-5 7l-3.5 9c0 1.5 2 2.5 4.5 2.5h8c2.5 0 4.5-1 4.5-2.5L17 10c0-4-3-5-5-7z" fill="#c27a2c" />
      <path d="M8.5 4.5h7" stroke={K} stroke-width="2.6" />
      <circle cx="12" cy="15" r="3.2" fill={GOLD} />
    </>
  ),
};

export type IconName = keyof typeof ART | string;

export function Icon({ name, size = 28, title }: { name: IconName; size?: number | string; title?: string }) {
  const art = ART[name] ?? ART.question!;
  return (
    <svg
      class={`icon icon-${name}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      stroke={K}
      stroke-width="1.6"
      stroke-linejoin="round"
      stroke-linecap="round"
    >
      {art()}
    </svg>
  );
}

export const ICON_NAMES = Object.keys(ART);
