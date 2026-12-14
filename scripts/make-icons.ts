// Regenerates public/icons/*. Run: npx tsx scripts/make-icons.ts
// Draws simple shapes on a pixel buffer and writes PNGs with node:zlib (no image deps).
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

type RGBA = [number, number, number, number];
const BG: RGBA = [35, 111, 62, 255];
const ACCENT: RGBA = [255, 253, 247, 255]; // white card face
const ACCENT_SOFT: RGBA = [142, 27, 27, 255]; // red card back
const WHITE: RGBA = [21, 23, 27, 255]; // dark word lines

// Shapes are in a 100x100 design space.
interface Shape {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  color: RGBA;
  rot?: number; // degrees, around the shape centre
}

const CARDS: Shape[] = [
  { x: 24, y: 20, w: 46, h: 62, r: 7, color: ACCENT_SOFT, rot: -10 },
  { x: 30, y: 18, w: 46, h: 62, r: 7, color: ACCENT, rot: 6 },
];
// "Word" lines on the front card, in the front card's rotated frame.
const LINES: Shape[] = [
  { x: 37, y: 33, w: 24, h: 5, r: 2.5, color: WHITE, rot: 6 },
  { x: 37, y: 45, w: 16, h: 5, r: 2.5, color: WHITE, rot: 6 },
];

function inside(s: Shape, px: number, py: number): boolean {
  let x = px;
  let y = py;
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  if (s.rot) {
    const a = (-s.rot * Math.PI) / 180;
    const dx = px - cx;
    const dy = py - cy;
    x = cx + dx * Math.cos(a) - dy * Math.sin(a);
    y = cy + dx * Math.sin(a) + dy * Math.cos(a);
  }
  const qx = Math.abs(x - cx) - (s.w / 2 - s.r);
  const qy = Math.abs(y - cy) - (s.h / 2 - s.r);
  const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - s.r;
  return d <= 0;
}

function layers(scale: number): Shape[] {
  // Scale the artwork about the centre of the design space.
  const f = (s: Shape): Shape => ({
    ...s,
    x: 50 + (s.x - 50) * scale,
    y: 50 + (s.y - 50) * scale,
    w: s.w * scale,
    h: s.h * scale,
    r: s.r * scale,
  });
  return [...CARDS, ...LINES].map(f);
}

/** bgRadius: corner radius of the background in design units; 0 = full bleed. */
function render(size: number, opts: { bgRadius: number; scale: number }): Uint8Array {
  const shapes = layers(opts.scale);
  const bg: Shape = { x: 0, y: 0, w: 100, h: 100, r: opts.bgRadius, color: BG };
  const SS = 4;
  const px = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sj = 0; sj < SS; sj++) {
        for (let si = 0; si < SS; si++) {
          const x = ((i + (si + 0.5) / SS) / size) * 100;
          const y = ((j + (sj + 0.5) / SS) / size) * 100;
          let c: RGBA | null = opts.bgRadius === 0 || inside(bg, x, y) ? BG : null;
          if (c) for (const s of shapes) if (inside(s, x, y)) c = s.color;
          if (!c) {
            // Transparent background pixel, but cards may still overhang it.
            for (const s of shapes) if (inside(s, x, y)) c = s.color;
          }
          if (c) {
            r += c[0];
            g += c[1];
            b += c[2];
            a += c[3];
          }
        }
      }
      const n = SS * SS;
      const o = (j * size + i) * 4;
      const cov = a / 255;
      px[o] = cov ? Math.round(r / cov) : 0;
      px[o + 1] = cov ? Math.round(g / cov) : 0;
      px[o + 2] = cov ? Math.round(b / cov) : 0;
      px[o + 3] = Math.round(a / n);
    }
  }
  return px;
}

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of buf) c = (crcTable[(c ^ byte) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function encodePng(size: number, rgba: Uint8Array): Buffer {
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, size);
  dv.setUint32(4, size);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = new Uint8Array(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    raw.set(rgba.subarray(y * size * 4, (y + 1) * size * 4), y * (size * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

function svg(bgRadius: number, scale: number): string {
  const hex = (c: RGBA) => '#' + c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('');
  const rect = (s: Shape) =>
    `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r}" fill="${hex(s.color)}"` +
    (s.rot ? ` transform="rotate(${s.rot} ${s.x + s.w / 2} ${s.y + s.h / 2})"` : '') +
    '/>';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n` +
    `  <rect width="100" height="100" rx="${bgRadius}" fill="${hex(BG)}"/>\n` +
    layers(scale)
      .map((s) => `  ${rect(s)}\n`)
      .join('') +
    `</svg>\n`
  );
}

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(outDir, { recursive: true });
const png = (name: string, size: number, opts: { bgRadius: number; scale: number }) =>
  writeFileSync(join(outDir, name), encodePng(size, render(size, opts)));

png('icon-192.png', 192, { bgRadius: 20, scale: 1.1 });
png('icon-512.png', 512, { bgRadius: 20, scale: 1.1 });
png('icon-512-maskable.png', 512, { bgRadius: 0, scale: 0.8 }); // artwork inside the 80% safe zone
png('apple-touch-icon-180.png', 180, { bgRadius: 0, scale: 1 }); // iOS rounds the corners itself
png('favicon-32.png', 32, { bgRadius: 20, scale: 1.2 });
writeFileSync(join(outDir, 'icon.svg'), svg(20, 1.1));
writeFileSync(join(outDir, 'icon-maskable.svg'), svg(0, 0.8));
writeFileSync(join(outDir, 'favicon.svg'), svg(20, 1.2));
console.log('icons written to', outDir);
