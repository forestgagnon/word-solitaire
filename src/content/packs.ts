import type { Pack } from '../game';
import core from '../../content/packs/core.json';

export function activePack(): Pack {
  return core as Pack;
}
