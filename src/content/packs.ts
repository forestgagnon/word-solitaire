import { mergePacks, type Pack } from '../game';
import everyday from '../../content/packs/everyday.json';
import trivia from '../../content/packs/trivia.json';

export interface PackEntry {
  id: string;
  name: string;
  pack: Pack;
}

export const PACKS: PackEntry[] = [
  { id: 'everyday', name: 'Everyday', pack: everyday as Pack },
  { id: 'trivia', name: 'Trivia', pack: trivia as Pack },
];

export const DEFAULT_PACK_IDS = ['everyday', 'trivia'];

/** Merge of the chosen packs. Unknown ids are ignored; an empty choice falls back to everyday. */
export function packFor(ids: string[]): Pack {
  const chosen = PACKS.filter((p) => ids.includes(p.id));
  const entries = chosen.length > 0 ? chosen : PACKS.filter((p) => p.id === 'everyday');
  if (entries.length === 1) return entries[0]!.pack;
  return mergePacks(entries.map((e) => e.pack), entries.map((e) => e.id).join('+'));
}
