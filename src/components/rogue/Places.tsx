import { sound } from '../../fx/sound';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { RunApi } from '../../app/useRun';
import {
  campfireUpgrades,
  CLEANSE_PRICE,
  HEAL_PRICE,
  SHOP_REROLL_PRICE,
  SKIP_GOLD,
  UPGRADE_IDS,
  UPGRADES,
  type ChestResult,
  type RunState,
  type UpgradeId,
} from '../../run';
import { movesUsed } from '../../run';
import { Dialog } from '../Dialog';
import { curseInfo, evolutionInfo, GoldBadge, Hearts, ItemCard, Tray, upgradeInfo } from './common';
import { Icon } from './icons';

const noop = () => {};
const lvl = (run: RunState, id: UpgradeId) => run.upgrades[id] ?? 0;

/* ---------- level up ---------- */

export function LevelUpModal({ run, api }: { run: RunState; api: RunApi }) {
  const offer = run.levelUp.offer ?? [];
  const waiting = Math.max(0, run.levelUp.queue - 1);
  const at = run.level - run.levelUp.queue + 1;
  return (
    <Dialog labelledBy="lu-title" onClose={noop} class="levelup">
      <div class="rays" aria-hidden="true" />
      <h2 id="lu-title" class="levelup-title">
        LEVEL UP!
      </h2>
      <p class="lu-sub">
        Level {at}. Pick one upgrade.{waiting > 0 ? ` ${waiting} more waiting.` : ''}
      </p>
      <div class="offer">
        {offer.map((id, i) => (
          <ItemCard key={`${id}:${run.levelUp.rerolls}`} info={upgradeInfo(id)} owned={lvl(run, id)} upgrade delay={140 * i} onClick={() => api.pickLevelUp(i)} />
        ))}
      </div>
      <div class="modal-actions">
        <button type="button" class="btn ghost" onClick={api.rerollLevelUp} disabled={run.levelUp.rerolls >= 1}>
          <Icon name="die" size={20} /> Reroll
        </button>
        <button type="button" class="btn ghost" onClick={api.skipLevelUp}>
          Skip, +{SKIP_GOLD} gold
        </button>
      </div>
    </Dialog>
  );
}

/* ---------- floor end ---------- */

export function FloorEnd({ run, api }: { run: RunState; api: RunApi }) {
  const f = run.floor!;
  const won = f.result === 'won';
  const used = movesUsed(f);
  const left = Math.max(0, run.fuel);
  const perfect = won && used <= f.par;
  const bossAgain = !won && f.kind === 'boss' && run.hearts > 0;
  return (
    <Dialog labelledBy="fe-title" onClose={noop} class={'floor-end ' + (won ? 'won' : 'lost')}>
      {won && (
        <div class="coin-rain" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} style={{ '--i': i }} />
          ))}
        </div>
      )}
      <h2 id="fe-title" class="slam">
        {won ? 'FLOOR CLEARED' : 'FLOOR LOST'}
      </h2>
      <ul class="tally">
        <li style={{ '--delay': '250ms' }}>
          <span>Fuel granted</span>
          <b class="cyan">+{f.grant}</b>
        </li>
        <li style={{ '--delay': '400ms' }}>
          <span>Fuel spent ({used} {used === 1 ? 'move' : 'moves'})</span>
          <b class="red">-{used}</b>
        </li>
        {f.burned > 0 && (
          <li style={{ '--delay': '500ms' }}>
            <span>Burned for fuel</span>
            <b class="cyan">+{f.burned}</b>
          </li>
        )}
        <li style={{ '--delay': '600ms' }} class="banked">
          <span>Fuel banked</span>
          <b class="cyan">{left}</b>
        </li>
        {won && (
          <>
            <li style={{ '--delay': '750ms' }}>
              <span>Floor XP</span>
              <b class="cyan">+{f.rewards.xp}</b>
            </li>
            <li style={{ '--delay': '900ms' }}>
              <span>Floor gold</span>
              <b class="gold">+{f.rewards.gold - f.rewards.efficiencyGold}</b>
            </li>
            {f.rewards.efficiencyGold > 0 && (
              <li style={{ '--delay': '1050ms' }} class={perfect ? 'perfect' : ''}>
                <span>{perfect ? `Perfect! (par ${f.par})` : 'Under the grant'}</span>
                <b class="gold">+{f.rewards.efficiencyGold}</b>
              </li>
            )}
          </>
        )}
        {!won && (
          <li style={{ '--delay': '750ms' }}>
            <span>{f.heartsLost > 0 ? 'Hearts lost' : 'Second Wind saved your heart'}</span>
            <b class="red">{f.heartsLost > 0 ? `-${f.heartsLost}` : '0'}</b>
          </li>
        )}
      </ul>
      {!won && <Hearts hearts={run.hearts} max={run.maxHearts} />}
      {bossAgain && <p class="lu-sub">The boss waits with a fresh deal.</p>}
      <div class="modal-actions">
        <button type="button" class="btn primary" onClick={api.continueAfterFloor}>
          Continue
        </button>
      </div>
    </Dialog>
  );
}

/* ---------- chest ---------- */

const REEL_MS = 1100;
const TICK_MS = 80;

function resultInfo(r: ChestResult) {
  return r.kind === 'evolution' ? evolutionInfo(r.id) : upgradeInfo(r.id);
}

export function ChestScreen({ run, api }: { run: RunState; api: RunApi }) {
  const chest = run.chest!;
  const [results, setResults] = useState<ChestResult[] | null>(chest.results);
  const [landed, setLanded] = useState(chest.results ? chest.results.length : 0);
  const [spin, setSpin] = useState('question');
  const total = results?.length ?? 0;
  const spinning = results !== null && landed < total;
  const skipping = useRef(false);

  useEffect(() => {
    if (!results) return;
    if (api.reduced) {
      setLanded(results.length);
      return;
    }
    if (landed >= results.length) return;
    const pool = UPGRADE_IDS.map((id) => UPGRADES[id].icon);
    let n = 0;
    const tick = setInterval(() => {
      setSpin(pool[(n++ * 7 + landed) % pool.length] as string);
      sound.play('reelTick', n);
    }, TICK_MS);
    const land = setTimeout(() => {
      sound.play('chestLand', landed);
      setLanded((l) => l + 1);
    }, skipping.current ? 0 : REEL_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(land);
    };
  }, [results, landed, api.reduced]);

  const open = (e: MouseEvent) => {
    e.stopPropagation(); // the tap that opens the chest must not also skip the reel
    if (results) return;
    setResults(api.openChest());
  };
  const skip = () => {
    if (spinning) {
      skipping.current = true;
      setLanded(total);
    }
  };
  const done = results !== null && landed >= total;
  const last = results && landed > 0 ? results[landed - 1] : null;

  return (
    <main class="screen chest" aria-label="Chest" onClick={skip}>
      <h1 class="screen-title">{chest.source === 'altar' ? 'ALTAR GIFT' : 'TREASURE'}</h1>
      {chest.curse && (
        <div class="curse-note">
          <Icon name={curseInfo(chest.curse).icon} size={30} />
          <span>
            <b>Cursed: {curseInfo(chest.curse).name}.</b> {curseInfo(chest.curse).desc}
          </span>
        </div>
      )}
      <div class={'chest-stage' + (results ? ' open' : '') + (spinning ? ' spinning' : '')}>
        <div class="beams" aria-hidden="true" />
        <button type="button" class="chest-art" onClick={open} disabled={results !== null} aria-label={results ? 'Chest, open' : 'Open the chest'}>
          <Icon name="chest" size={120} />
        </button>
        {results && (
          <div class={'reel' + (spinning ? ' spin' : ' landed')} aria-hidden={spinning}>
            <Icon name={spinning ? spin : last ? resultInfo(last).icon : 'star'} size={64} />
          </div>
        )}
      </div>
      {!results && <p class="lu-sub">Tap the chest to open it.</p>}
      {results && total === 0 && <p class="lu-sub">The chest is empty.</p>}
      <div class="chest-results" role="status" aria-live="polite">
        {results?.slice(0, landed).map((r, i) => (
          <ItemCard
            key={i}
            info={resultInfo(r)}
            owned={r.kind === 'upgrade' ? lvl(run, r.id) : 1}
            tag={r.kind === 'evolution' ? 'Evolution!' : 'Level +1'}
            delay={0}
          />
        ))}
      </div>
      {done && (
        <button type="button" class="btn primary big" onClick={api.closeChest}>
          Take it
        </button>
      )}
    </main>
  );
}

/* ---------- shop ---------- */

export function ShopScreen({ run, api }: { run: RunState; api: RunApi }) {
  const shop = run.shop!;
  return (
    <main class="screen shop" aria-label="Shop">
      <header class="map-head">
        <h1 class="screen-title left">SHOP</h1>
        <Hearts hearts={run.hearts} max={run.maxHearts} />
        <GoldBadge gold={run.gold} instant={api.reduced} />
      </header>
      <div class="shop-grid">
        {shop.stock.map((item, i) => (
          <ItemCard
            key={`${shop.rerolls}:${i}`}
            info={upgradeInfo(item.id)}
            owned={lvl(run, item.id)}
            upgrade
            price={item.price}
            sold={item.sold}
            disabled={run.gold < item.price}
            delay={i * 80}
            onClick={() => api.shopBuy(i)}
          />
        ))}
      </div>
      <div class="shop-services">
        <button type="button" class="btn" onClick={api.shopHeal} disabled={run.gold < HEAL_PRICE || run.hearts >= run.maxHearts}>
          <Icon name="heart" size={20} /> Heal 1 heart <span class="price"><Icon name="coin" size={16} /> {HEAL_PRICE}</span>
        </button>
        {run.curses.map((c) => (
          <button key={c} type="button" class="btn" onClick={() => api.shopCleanse(c)} disabled={run.gold < CLEANSE_PRICE}>
            <Icon name={curseInfo(c).icon} size={20} /> Cleanse {curseInfo(c).name}{' '}
            <span class="price"><Icon name="coin" size={16} /> {CLEANSE_PRICE}</span>
          </button>
        ))}
        <button type="button" class="btn" onClick={api.shopReroll} disabled={run.gold < SHOP_REROLL_PRICE}>
          <Icon name="die" size={20} /> Reroll stock <span class="price"><Icon name="coin" size={16} /> {SHOP_REROLL_PRICE}</span>
        </button>
      </div>
      <Tray run={run} compact />
      <div class="sticky-foot">
        <button type="button" class="btn primary big" onClick={api.leaveShop}>
          Leave the shop
        </button>
      </div>
    </main>
  );
}

/* ---------- campfire ---------- */

export function CampfireScreen({ run, api }: { run: RunState; api: RunApi }) {
  const options = campfireUpgrades(run);
  return (
    <main class="screen campfire" aria-label="Campfire">
      <h1 class="screen-title">CAMPFIRE</h1>
      <div class="fire-art" aria-hidden="true">
        <Icon name="campfire" size={96} />
      </div>
      <p class="lu-sub">Rest here. Heal one heart, or raise an upgrade you own by one level.</p>
      <Hearts hearts={run.hearts} max={run.maxHearts} />
      <button type="button" class="btn primary big" onClick={() => api.campfire({ kind: 'heal' })}>
        <Icon name="heart" size={22} /> Heal 1 heart
      </button>
      {options.length > 0 && (
        <>
          <h2 class="sub-title">Or raise an upgrade</h2>
          <div class="shop-grid">
            {options.map((id, i) => (
              <ItemCard key={id} info={upgradeInfo(id)} owned={lvl(run, id)} upgrade delay={i * 70} onClick={() => api.campfire({ kind: 'upgrade', id })} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}

/* ---------- altar ---------- */

export function AltarScreen({ run, api }: { run: RunState; api: RunApi }) {
  return (
    <main class="screen altar" aria-label="Altar">
      <h1 class="screen-title">ALTAR</h1>
      <div class="fire-art" aria-hidden="true">
        <Icon name="altar" size={110} />
      </div>
      <p class="lu-sub">
        The altar offers a chest. In return, a random curse is added to your run. You can walk away.
      </p>
      {run.curses.length > 0 && (
        <p class="note">Curses so far: {run.curses.map((c) => curseInfo(c).name).join(', ')}.</p>
      )}
      <button type="button" class="btn danger big" onClick={() => api.altar(true)}>
        <Icon name="chest" size={22} /> Accept the curse
      </button>
      <button type="button" class="btn ghost big" onClick={() => api.altar(false)}>
        Walk away
      </button>
    </main>
  );
}
