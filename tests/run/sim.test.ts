import { describe, expect, it } from 'vitest';
import { shortestLine, solve } from '../../src/solver';
import { loadCorePack } from '../game/helpers';
import {
  altar,
  applyUpgrades,
  beginFloor,
  campfire,
  chooseDoor,
  closeChest,
  continueAfterFloor,
  dealWithRepair,
  leaveShop,
  newRun,
  openChest,
  pickLevelUp,
  playMove,
  score,
  type RunState,
} from '../../src/run';

function simulate(seed: string): { run: RunState; floors: number } {
  const pack = loadCorePack();
  let run = newRun(seed);
  let floors = 0;
  for (let guard = 0; guard < 400 && run.phase !== 'over'; guard++) {
    switch (run.phase) {
      case 'map': {
        if (run.pendingDeal) {
          const p = run.pendingDeal;
          const { deal } = dealWithRepair(pack, p, { maxNodes: 5000 });
          run = beginFloor(run, { state: deal.state, par: deal.par });
          let line = deal.solution;
          const start = applyUpgrades(deal.state, run);
          if (start.config.drawCount !== deal.state.config.drawCount) {
            // Light Touch changed the stock turn, so the line has to be found again.
            const re = solve(start, { maxNodes: 200_000 });
            expect(re.status).toBe('solved');
            line = re.status === 'solved' ? shortestLine(start, re.moves, { maxNodes: 80_000, timeBudgetMs: 20_000 }) : [];
          }
          for (const move of line) {
            if (run.phase === 'levelup') run = pickLevelUp(run, 0);
            expect(run.phase).toBe('floor');
            const next = playMove(run, move);
            expect(next.run).not.toBe(run);
            run = next.run;
          }
          expect(run.fuel).toBeGreaterThan(0);
          floors++;
        } else {
          run = chooseDoor(run, 0);
        }
        break;
      }
      case 'levelup':
        run = pickLevelUp(run, 0);
        break;
      case 'floorEnd':
        run = continueAfterFloor(run);
        break;
      case 'chest':
        run = closeChest(openChest(run).run);
        break;
      case 'shop':
        run = leaveShop(run);
        break;
      case 'campfire':
        run = campfire(run, { kind: 'heal' });
        break;
      case 'altar':
        run = altar(run, false);
        break;
      default:
        throw new Error(`stuck in ${run.phase}`);
    }
  }
  return { run, floors };
}

describe('full run along the solver line', () => {
  it('reaches the end with a win', () => {
    for (const seed of ['sim-2', 'sim-3']) expect(simulate(seed).run.won).toBe(true);
    const { run, floors } = simulate('sim-1');
    expect(run.phase).toBe('over');
    expect(run.won).toBe(true);
    expect(run.bossCleared).toBe(true);
    expect(run.hearts).toBeGreaterThanOrEqual(3);
    expect(floors).toBeGreaterThanOrEqual(2);
    expect(run.floorsCleared).toBe(floors);
    expect(score(run)).toBeGreaterThan(500);
    expect(JSON.parse(JSON.stringify(run))).toEqual(run);
  }, 180_000);
});
