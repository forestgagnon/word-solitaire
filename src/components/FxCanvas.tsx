import { useEffect, useRef } from 'preact/hooks';
import type { RunApi } from '../app/useRun';
import { pulseEl, resolveAnchor, targetEl } from '../fx/anchors';
import { effectsFor, type Effect } from '../fx/effects';
import { MAX_PARTICLES, ParticleSystem, REDUCED_PARTICLES } from '../fx/particles';
import { sound } from '../fx/sound';
import type { RunState } from '../run';

const isJsdom = () => typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);

/** Runs one effect against the particle system. Exported for the dev check pages and tests of wiring. */
export function runEffect(sys: ParticleSystem, e: Effect, fallbackSlot: number | null): void {
  switch (e.kind) {
    case 'gem': {
      const from = resolveAnchor(e.from, fallbackSlot);
      const to = resolveAnchor({ target: 'xp' });
      for (let i = 0; i < e.count; i++) {
        sys.gemTo(from, to, (x, y) => {
          pulseEl(targetEl('xp'));
          sys.burst({ x, y }, 5, 'cyan', 0.4);
        }, i * 0.06);
      }
      break;
    }
    case 'coins':
      sys.coinsTo(resolveAnchor(e.from, fallbackSlot), resolveAnchor({ target: 'gold' }), e.count, () => pulseEl(targetEl('gold')));
      break;
    case 'burst':
      sys.burst(resolveAnchor(e.at, fallbackSlot), e.n, e.palette, e.power ?? 1);
      break;
    case 'letters':
      sys.letters(resolveAnchor(e.at, fallbackSlot), e.word);
      break;
    case 'ring':
      sys.ring(resolveAnchor(e.at, fallbackSlot), e.color, e.size);
      break;
    case 'float':
      sys.floatText(resolveAnchor(e.at, fallbackSlot), e.text, e.color);
      break;
    case 'sparks':
      sys.sparks(resolveAnchor(e.at, fallbackSlot), e.n, e.palette);
      break;
    case 'shards':
      sys.shards(resolveAnchor(e.at, fallbackSlot), e.n);
      break;
    case 'rain':
      sys.rain(typeof window === 'undefined' ? 390 : window.innerWidth, e.n);
      break;
    case 'pulse':
      pulseEl(targetEl(e.target));
      break;
    case 'sfx':
      sound.play(e.name, e.arg ?? 0);
      break;
  }
}

/**
 * The one effects canvas: fixed, full screen, never takes a tap, above the board and below the
 * modals. It runs animation frames only while particles are alive. It also owns the sound
 * unlock, the sound setting and the button tick.
 */
export function FxCanvas({ api }: { api: RunApi }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sys = useRef<ParticleSystem | null>(null);
  const loop = useRef<{ raf: number; last: number; kick(): void }>({ raf: 0, last: 0, kick: () => {} });
  if (!sys.current) sys.current = new ParticleSystem(MAX_PARTICLES);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    sound.setEnabled(api.settings.sound);
  }, [api.settings.sound]);

  useEffect(() => {
    sys.current!.setLimit(api.reduced ? REDUCED_PARTICLES : MAX_PARTICLES);
    document.documentElement.classList.toggle('reduced-motion', api.reduced);
  }, [api.reduced]);

  useEffect(() => {
    const s = sys.current!;
    const lp = loop.current;
    let ctx: CanvasRenderingContext2D | null = null;
    let dpr = 1;
    let w = 0;
    let h = 0;
    const frame = (t: number) => {
      lp.raf = 0;
      const canvas = ref.current;
      if (!canvas) return;
      ctx ??= isJsdom() ? null : canvas.getContext('2d');
      if (!ctx) {
        s.clear();
        return;
      }
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w !== window.innerWidth || h !== window.innerHeight || canvas.width !== Math.round(w * dpr)) {
        w = window.innerWidth;
        h = window.innerHeight;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const dt = Math.min(0.05, Math.max(0, (t - lp.last) / 1000));
      lp.last = t;
      s.update(dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (s.count > 0) {
        s.draw(ctx);
        lp.raf = requestAnimationFrame(frame);
      }
    };
    lp.kick = () => {
      if (lp.raf || typeof requestAnimationFrame !== 'function') return;
      lp.last = performance.now();
      lp.raf = requestAnimationFrame(frame);
    };
    const onVis = () => {
      document.documentElement.classList.toggle('tab-hidden', document.hidden);
      if (document.hidden) s.clear();
    };
    const onClick = (ev: Event) => {
      const el = ev.target as Element | null;
      if (el?.closest?.('button.btn, .act, .icon-btn, .door, .item-card, .seg, .chip')) sound.play('tick');
    };
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('click', onClick, true);
    const stopUnlock = sound.unlockOnGesture(document);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('click', onClick, true);
      stopUnlock();
      if (lp.raf) cancelAnimationFrame(lp.raf);
      lp.raf = 0;
    };
  }, []);

  useEffect(() => {
    if (api.fx.id === 0) return;
    const run: RunState | null = api.run;
    const game = run?.floor?.history.present;
    const effects = effectsFor(api.fx.events, {
      reduced: api.reduced,
      wordOf: (id) => game?.cards[id]?.text,
      categoryName: (id) => game?.categories[id]?.name,
      boss: run?.floor?.kind === 'boss',
    });
    const cat = api.fx.events.find((e) => e.type === 'category');
    const slot = cat && cat.type === 'category' ? cat.slot : null;
    for (const e of effects) runEffect(sys.current!, e, slot);
    loop.current.kick();
  }, [api.fx.id]);

  return <canvas ref={ref} class="fx-canvas" aria-hidden="true" />;
}
