import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  CURSES,
  EVOLUTIONS,
  TRAITS,
  UPGRADES,
  type CurseId,
  type EvolutionId,
  type Rarity,
  type RunState,
  type TraitId,
  type UpgradeId,
} from '../../run';
import { Icon } from './icons';

export type CardRarity = Rarity | 'evolution';

export interface ItemInfo {
  name: string;
  desc: string;
  rarity: CardRarity;
  maxLevel: number;
  icon: string;
  group: string;
}

export function upgradeInfo(id: UpgradeId): ItemInfo {
  const d = UPGRADES[id];
  return { name: d.name, desc: d.desc, rarity: d.rarity, maxLevel: d.maxLevel, icon: d.icon, group: d.group === 'rune' ? 'Rune' : 'Power' };
}
export function evolutionInfo(id: EvolutionId): ItemInfo {
  const d = EVOLUTIONS[id];
  return { name: d.name, desc: d.desc, rarity: 'evolution', maxLevel: 1, icon: d.icon, group: 'Evolution' };
}
export function curseInfo(id: CurseId): ItemInfo {
  const d = CURSES[id];
  return { name: d.name, desc: d.desc, rarity: 'common', maxLevel: 1, icon: d.icon, group: 'Curse' };
}
export function traitInfo(id: TraitId): ItemInfo {
  const d = TRAITS[id];
  return { name: d.name, desc: d.desc, rarity: 'common', maxLevel: 1, icon: d.icon, group: 'Trait' };
}

/** Slow drifting starfield and embers, drawn with box-shadow dots (no canvas needed). */
function dots(n: number, seed: number, w: number, h: number, color: string): string {
  let s = seed;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(`${Math.floor(rnd() * w)}px ${Math.floor(rnd() * h)}px ${color}`);
  return out.join(',');
}

export function Backdrop() {
  const layers = useMemo(
    () => ({
      a: dots(46, 7, 800, 1600, '#fff'),
      b: dots(30, 21, 800, 1600, '#9fb4ff'),
      c: dots(18, 99, 800, 1600, '#ffd34d'),
      e: dots(16, 5, 800, 1600, '#ff8a3d'),
    }),
    [],
  );
  return (
    <div class="backdrop" aria-hidden="true">
      <div class="stars s1" style={{ boxShadow: layers.a }} />
      <div class="stars s2" style={{ boxShadow: layers.b }} />
      <div class="stars s3" style={{ boxShadow: layers.c }} />
      <div class="stars embers" style={{ boxShadow: layers.e }} />
      <div class="ground" />
      <div class="vignette" />
    </div>
  );
}

export function Pips({ value, max, next = false }: { value: number; max: number; next?: boolean }) {
  return (
    <span class="pips" aria-hidden="true">
      {Array.from({ length: max }, (_, i) => (
        <i key={i} class={i < value ? 'on' : next && i === value ? 'next' : ''} />
      ))}
    </span>
  );
}

export interface ItemCardProps {
  info: ItemInfo;
  /** Level owned now (0 when new). */
  owned?: number;
  /** Show that taking it raises the level by one. */
  upgrade?: boolean;
  price?: number | null;
  disabled?: boolean;
  sold?: boolean;
  delay?: number;
  tag?: string;
  onClick?(): void;
}

/** Cards lean toward the pointer. CSS turns this off for reduced motion. */
function tiltMove(e: PointerEvent) {
  if (e.pointerType === 'touch') return;
  const el = e.currentTarget as HTMLElement;
  const r = el.getBoundingClientRect();
  const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
  const ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
  const mag = Math.min(1, Math.hypot(nx, ny));
  el.style.setProperty('--tilt', `${-ny} ${nx} 0 ${(mag * 9).toFixed(1)}deg`);
  el.style.setProperty('--shine-x', `${((nx + 1) * 50).toFixed(0)}%`);
}
function tiltEnd(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement;
  el.style.removeProperty('--tilt');
}

/** A level-up, shop, chest or campfire card with a rarity frame. */
export function ItemCard({ info, owned = 0, upgrade = false, price = null, disabled, sold, delay = 0, tag, onClick }: ItemCardProps) {
  const body = (
    <>
      <span class="item-tag">{tag ?? info.group}</span>
      <span class="item-icon">
        <Icon name={info.icon} size={52} />
      </span>
      <span class="item-name">{info.name}</span>
      {info.maxLevel > 1 && <Pips value={owned} max={info.maxLevel} next={upgrade} />}
      <span class="item-desc">{info.desc}</span>
      {price !== null && (
        <span class="item-price">
          {sold ? 'SOLD' : (
            <>
              <Icon name="coin" size={16} /> {price}
            </>
          )}
        </span>
      )}
    </>
  );
  const cls = `item-card rarity-${info.rarity}` + (sold ? ' sold' : '') + (onClick ? ' tilts' : '');
  const style = { '--delay': `${delay}ms` };
  if (!onClick) {
    return (
      <div class={cls} style={style}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      class={cls}
      style={style}
      disabled={disabled || sold}
      aria-label={`${info.name}. ${info.desc}${price !== null ? (sold ? ' Sold.' : ` ${price} gold.`) : ''}`}
      onClick={onClick}
      onPointerMove={tiltMove}
      onPointerLeave={tiltEnd}
      onPointerCancel={tiltEnd}
    >
      {body}
    </button>
  );
}

/** Number that counts up or down to its target. */
export function useRoll(target: number, instant: boolean): number {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (instant || typeof requestAnimationFrame !== 'function') {
      from.current = target;
      setShown(target);
      return;
    }
    const start = from.current;
    if (start === target) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 500);
      const v = Math.round(start + (target - start) * k);
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, instant]);
  return shown;
}

export function Hearts({ hearts, max, shattering = 0 }: { hearts: number; max: number; shattering?: number }) {
  return (
    <span class="hearts" data-fx="hearts" role="img" aria-label={`${hearts} of ${max} hearts`}>
      {Array.from({ length: max }, (_, i) => {
        const breaking = i >= hearts && i < hearts + shattering;
        return (
          <span key={i} class={'heart' + (breaking ? ' shatter' : '')}>
            <Icon name={i < hearts || breaking ? 'heart' : 'heartEmpty'} size={22} />
          </span>
        );
      })}
    </span>
  );
}

export function GoldBadge({ gold, instant }: { gold: number; instant: boolean }) {
  const shown = useRoll(gold, instant);
  return (
    <span class="gold-badge" data-fx="gold" aria-label={`${gold} gold`}>
      <Icon name="coin" size={20} />
      <b>{shown}</b>
    </span>
  );
}

/** Owned upgrades, evolutions and curses as small icons. Tap one to read it. */
export function Tray({ run, compact = false }: { run: RunState; compact?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const items: { key: string; info: ItemInfo; level: number; curse: boolean }[] = [
    ...run.evolutions.map((id) => ({ key: `e:${id}`, info: evolutionInfo(id), level: 1, curse: false })),
    ...(Object.keys(run.upgrades) as UpgradeId[])
      .filter((id) => (run.upgrades[id] ?? 0) > 0)
      .map((id) => ({ key: `u:${id}`, info: upgradeInfo(id), level: run.upgrades[id] ?? 0, curse: false })),
    ...run.curses.map((id) => ({ key: `c:${id}`, info: curseInfo(id), level: 1, curse: true })),
  ];
  if (items.length === 0) return compact ? null : <p class="tray-empty">No upgrades yet.</p>;
  const sel = items.find((i) => i.key === open) ?? null;
  return (
    <div class={'tray' + (compact ? ' compact' : '')}>
      <ul class="tray-row">
        {items.map((it) => (
          <li key={it.key}>
            <button
              type="button"
              class={`chip rarity-${it.info.rarity}` + (it.curse ? ' curse' : '') + (open === it.key ? ' open' : '')}
              aria-label={`${it.info.name}${it.info.maxLevel > 1 ? `, level ${it.level}` : ''}. ${it.info.desc}`}
              aria-pressed={open === it.key}
              onClick={() => setOpen(open === it.key ? null : it.key)}
            >
              <Icon name={it.info.icon} size={compact ? 24 : 34} />
              {it.info.maxLevel > 1 && <Pips value={it.level} max={it.info.maxLevel} />}
            </button>
          </li>
        ))}
      </ul>
      {sel && (
        <div class="tray-info" role="status">
          <b>{sel.info.name}</b>
          {sel.info.maxLevel > 1 && <span class="lv"> Lv {sel.level}/{sel.info.maxLevel}</span>}
          <span class="d">{sel.info.desc}</span>
        </div>
      )}
    </div>
  );
}
