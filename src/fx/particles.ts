/**
 * Particle pool and renderer for the one full-screen effects canvas.
 *
 * The pool is allocated once (about 300 slots) and recycled, so a busy moment never creates
 * garbage. Shapes are cheap: circles, diamonds, spark lines with a trail, coins (gold ellipses
 * with a highlight), gems (cyan diamonds with a glow drawn additively), letter glyphs, rings
 * and floating text. Everything here works on plain points and rectangles, so it can be tested
 * without a canvas.
 */

export type Kind = 'circle' | 'diamond' | 'spark' | 'coin' | 'gem' | 'glyph' | 'ring' | 'text';

export interface Pt {
  x: number;
  y: number;
}

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const PALETTES = {
  gold: ['#ffd34d', '#fff6cf', '#ff9a2e', '#ffe27a'],
  cyan: ['#3ef0ff', '#a6fbff', '#ffffff', '#14a6d6'],
  violet: ['#b26bff', '#e0c8ff', '#ffffff', '#7a3cff'],
  red: ['#ff3d6e', '#ff8aa6', '#ffd0dc', '#a8002f'],
  white: ['#ffffff', '#e6eaff', '#c9d1ee'],
  rainbow: ['#ffd34d', '#3ef0ff', '#b26bff', '#ff3d6e', '#9dff9d', '#ffffff'],
} as const;
export type PaletteName = keyof typeof PALETTES;

export interface Particle {
  alive: boolean;
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Gravity in px/s^2. */
  g: number;
  /** Fraction of velocity kept per second (1 = none lost). */
  keep: number;
  life: number;
  max: number;
  size: number;
  rot: number;
  vr: number;
  color: string;
  additive: boolean;
  /** Seconds to wait before it shows. */
  delay: number;
  /** Follows a curve from (sx, sy) through (cx, cy) to (tx, ty) over its life. */
  path: boolean;
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  text: string;
  /** Grows to this size (rings). */
  grow: number;
  /** Must not be recycled while the pool is full. */
  keepAlive: boolean;
  onArrive: ((x: number, y: number) => void) | null;
}

export type ParticleInit = Partial<Omit<Particle, 'alive'>> & { kind: Kind };

function blank(): Particle {
  return {
    alive: false,
    kind: 'circle',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    g: 0,
    keep: 1,
    life: 0,
    max: 1,
    size: 3,
    rot: 0,
    vr: 0,
    color: '#fff',
    additive: false,
    delay: 0,
    path: false,
    sx: 0,
    sy: 0,
    cx: 0,
    cy: 0,
    tx: 0,
    ty: 0,
    text: '',
    grow: 0,
    keepAlive: false,
    onArrive: null,
  };
}

const BLANK = blank();

export const MAX_PARTICLES = 300;
export const REDUCED_PARTICLES = 12;

export function centerOf(r: RectLike): Pt {
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Point on a quadratic curve. */
export function bezier(p: Particle, t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * p.sx + 2 * u * t * p.cx + t * t * p.tx,
    y: u * u * p.sy + 2 * u * t * p.cy + t * t * p.ty,
  };
}

export class ParticleSystem {
  readonly capacity: number;
  private pool: Particle[];
  private limit: number;
  private cursor = 0;
  private rng: () => number;

  constructor(capacity = MAX_PARTICLES, rng: () => number = Math.random) {
    this.capacity = capacity;
    this.limit = capacity;
    this.rng = rng;
    this.pool = Array.from({ length: capacity }, blank);
  }

  /** Lower the usable size of the pool (reduced motion keeps a handful). */
  setLimit(n: number): void {
    this.limit = Math.max(0, Math.min(this.capacity, Math.floor(n)));
  }

  get maxActive(): number {
    return this.limit;
  }

  get count(): number {
    let n = 0;
    for (let i = 0; i < this.limit; i++) if (this.pool[i]!.alive) n++;
    return n;
  }

  /** Alive particles (for tests and drawing). */
  get all(): readonly Particle[] {
    return this.pool;
  }

  clear(): void {
    for (const p of this.pool) {
      p.alive = false;
      p.onArrive = null;
    }
  }

  /**
   * Takes a free slot. When the pool is full it recycles the particle with the least life left
   * among those that may be recycled. Returns null only when every particle is protected.
   */
  spawn(init: ParticleInit): Particle | null {
    if (this.limit === 0) return null;
    let slot: Particle | null = null;
    for (let k = 0; k < this.limit; k++) {
      const p = this.pool[(this.cursor + k) % this.limit]!;
      if (!p.alive) {
        slot = p;
        this.cursor = (this.cursor + k + 1) % this.limit;
        break;
      }
    }
    if (!slot) {
      let least = Infinity;
      for (let k = 0; k < this.limit; k++) {
        const p = this.pool[k]!;
        if (!p.keepAlive && p.life < least) {
          least = p.life;
          slot = p;
        }
      }
      if (!slot) return null;
      // A recycled arrival still counts: the bump on the target must not be lost.
      if (slot.path && slot.onArrive) slot.onArrive(slot.tx, slot.ty);
    }
    Object.assign(slot, BLANK, init, { alive: true });
    slot.max = slot.life = init.life ?? 1;
    return slot;
  }

  update(dt: number): void {
    for (let i = 0; i < this.limit; i++) {
      const p = this.pool[i]!;
      if (!p.alive) continue;
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        const cb = p.onArrive;
        p.onArrive = null;
        if (cb) cb(p.path ? p.tx : p.x, p.path ? p.ty : p.y);
        continue;
      }
      if (p.path) {
        const t = easeInOut(1 - p.life / p.max);
        const q = bezier(p, t);
        p.x = q.x;
        p.y = q.y;
      } else {
        const k = Math.pow(p.keep, dt);
        p.vx *= k;
        p.vy = p.vy * k + p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      p.rot += p.vr * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < this.limit; i++) {
      const p = this.pool[i]!;
      if (p.alive && p.delay <= 0 && !p.additive) drawOne(ctx, p);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.limit; i++) {
      const p = this.pool[i]!;
      if (p.alive && p.delay <= 0 && p.additive) drawOne(ctx, p);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  /* ---- spawn helpers ---- */

  private r(a: number, b: number): number {
    return a + (b - a) * this.rng();
  }

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rng() * list.length)]!;
  }

  /** Round and diamond bits flying out from a rectangle. */
  burst(at: RectLike | Pt, n: number, palette: PaletteName = 'gold', power = 1): void {
    const c = 'left' in at ? centerOf(at) : at;
    for (let i = 0; i < n; i++) {
      const a = this.r(0, Math.PI * 2);
      const v = this.r(90, 320) * power;
      const spark = this.rng() < 0.35;
      this.spawn({
        kind: spark ? 'spark' : this.rng() < 0.5 ? 'diamond' : 'circle',
        x: c.x,
        y: c.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        g: 520,
        keep: 0.25,
        life: this.r(0.45, 0.95),
        size: spark ? this.r(1.5, 2.6) : this.r(2.5, 5.5),
        rot: this.r(0, 6),
        vr: this.r(-9, 9),
        color: this.pick(PALETTES[palette]),
        additive: spark,
      });
    }
  }

  /** A gem that arcs from one rectangle to another with a trail, then calls back. */
  gemTo(from: RectLike | Pt, to: RectLike | Pt, onArrive?: (x: number, y: number) => void, delay = 0): void {
    const a = 'left' in from ? centerOf(from) : from;
    const b = 'left' in to ? centerOf(to) : to;
    const side = this.rng() < 0.5 ? -1 : 1;
    this.spawn({
      kind: 'gem',
      path: true,
      sx: a.x,
      sy: a.y,
      cx: (a.x + b.x) / 2 + side * this.r(40, 110),
      cy: Math.min(a.y, b.y) - this.r(30, 90),
      tx: b.x,
      ty: b.y,
      x: a.x,
      y: a.y,
      life: this.r(0.55, 0.75),
      size: this.r(5, 7),
      color: '#3ef0ff',
      additive: true,
      delay,
      keepAlive: true,
      onArrive: onArrive ?? null,
    });
  }

  /** A few gold coins that fly to the target one after the other. */
  coinsTo(from: RectLike | Pt, to: RectLike | Pt, n: number, onArrive?: (x: number, y: number) => void): void {
    const a = 'left' in from ? centerOf(from) : from;
    const b = 'left' in to ? centerOf(to) : to;
    for (let i = 0; i < n; i++) {
      const spread = this.r(0, Math.PI * 2);
      const out = this.r(30, 90);
      this.spawn({
        kind: 'coin',
        path: true,
        sx: a.x,
        sy: a.y,
        cx: a.x + Math.cos(spread) * out,
        cy: a.y + Math.sin(spread) * out - 50,
        tx: b.x,
        ty: b.y,
        x: a.x,
        y: a.y,
        life: this.r(0.6, 0.85),
        size: this.r(5, 7),
        rot: this.r(0, 6),
        vr: this.r(10, 18),
        color: '#ffd34d',
        delay: i * 0.045,
        keepAlive: true,
        onArrive: onArrive && i === n - 1 ? onArrive : null,
      });
    }
  }

  /** Letters of a word flying out and falling. */
  letters(at: RectLike | Pt, word: string, power = 1): void {
    const c = 'left' in at ? centerOf(at) : at;
    const chars = word.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase().slice(0, 10);
    for (let i = 0; i < chars.length; i++) {
      const a = -Math.PI / 2 + this.r(-1.2, 1.2);
      const v = this.r(160, 340) * power;
      this.spawn({
        kind: 'glyph',
        text: chars[i]!,
        x: c.x,
        y: c.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: 620,
        keep: 0.4,
        life: this.r(0.8, 1.2),
        size: this.r(13, 19),
        rot: this.r(-0.4, 0.4),
        vr: this.r(-5, 5),
        color: this.pick(PALETTES.rainbow),
      });
    }
  }

  /** An expanding ring. */
  ring(at: RectLike | Pt, color = '#ffffff', to = 120): void {
    const c = 'left' in at ? centerOf(at) : at;
    this.spawn({ kind: 'ring', x: c.x, y: c.y, size: 6, grow: to, life: 0.5, color, additive: true });
  }

  /** Floating text that drifts up and fades. */
  floatText(at: RectLike | Pt, text: string, color = '#ffffff', size = 22): void {
    const c = 'left' in at ? centerOf(at) : at;
    this.spawn({ kind: 'text', text, x: c.x, y: c.y, vy: -70, keep: 0.6, life: 1.1, size, color, keepAlive: true });
  }

  /** Short bright sparks along a rectangle (a lit fuse, a crackling combo). */
  sparks(at: RectLike | Pt, n: number, palette: PaletteName = 'gold'): void {
    const c = 'left' in at ? centerOf(at) : at;
    for (let i = 0; i < n; i++) {
      const a = this.r(-Math.PI, 0);
      const v = this.r(60, 220);
      this.spawn({
        kind: 'spark',
        x: c.x + this.r(-14, 14),
        y: c.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: 380,
        keep: 0.35,
        life: this.r(0.3, 0.6),
        size: this.r(1.5, 2.4),
        color: this.pick(PALETTES[palette]),
        additive: true,
      });
    }
  }

  /** Heavy pieces that fall (broken heart). */
  shards(at: RectLike | Pt, n: number): void {
    const c = 'left' in at ? centerOf(at) : at;
    for (let i = 0; i < n; i++) {
      const a = this.r(0, Math.PI * 2);
      const v = this.r(60, 200);
      this.spawn({
        kind: 'diamond',
        x: c.x,
        y: c.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 80,
        g: 900,
        keep: 0.5,
        life: this.r(0.7, 1.2),
        size: this.r(3, 6),
        rot: this.r(0, 6),
        vr: this.r(-12, 12),
        color: this.pick(PALETTES.red),
      });
    }
  }

  /** Coins falling from the top of the screen. */
  rain(width: number, n: number): void {
    for (let i = 0; i < n; i++) {
      this.spawn({
        kind: 'coin',
        x: this.r(0, width),
        y: this.r(-60, -10),
        vy: this.r(120, 260),
        g: 500,
        keep: 1,
        life: this.r(1.4, 2.2),
        size: this.r(5, 8),
        rot: this.r(0, 6),
        vr: this.r(8, 16),
        color: '#ffd34d',
        delay: this.r(0, 0.9),
      });
    }
  }
}

function drawOne(ctx: CanvasRenderingContext2D, p: Particle): void {
  const fade = Math.min(1, (p.life / p.max) * 3.2);
  ctx.globalAlpha = p.kind === 'ring' ? Math.max(0, p.life / p.max) : p.path ? 1 : fade;
  switch (p.kind) {
    case 'circle':
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'diamond':
      diamond(ctx, p.x, p.y, p.size, p.rot, p.color);
      break;
    case 'spark': {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      break;
    }
    case 'coin': {
      const w = Math.max(0.15, Math.abs(Math.cos(p.rot))) * p.size;
      ctx.fillStyle = '#c98a14';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 1, w, p.size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, w, p.size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(p.x - w * 0.3, p.y - p.size * 0.35, w * 0.28, p.size * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'gem': {
      if (p.path) {
        // Trail: earlier points on the same curve, smaller and dimmer.
        const t = easeInOut(1 - p.life / p.max);
        for (let k = 1; k <= 5; k++) {
          const q = bezier(p, Math.max(0, t - k * 0.035));
          ctx.globalAlpha = 0.5 - k * 0.09;
          ctx.fillStyle = '#3ef0ff';
          ctx.beginPath();
          ctx.arc(q.x, q.y, p.size * (1 - k * 0.14), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#3ef0ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      diamond(ctx, p.x, p.y, p.size, 0, '#a6fbff');
      break;
    }
    case 'glyph':
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.font = `800 ${p.size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0b0820';
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
      break;
    case 'ring': {
      const k = 1 - p.life / p.max;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size + (p.grow - p.size) * (1 - Math.pow(1 - k, 3)), 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'text': {
      const pop = 1 + Math.max(0, 1 - (p.max - p.life) * 8) * 0.5;
      ctx.font = `700 ${p.size * pop}px 'Pixelify Sans', ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0b0820';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
      break;
    }
  }
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.3);
  ctx.lineTo(s, 0);
  ctx.lineTo(0, s * 1.3);
  ctx.lineTo(-s, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
