import type {
  CurseId,
  DoorKind,
  EvolutionId,
  Rarity,
  RuneId,
  TraitId,
  UpgradeId,
} from './types';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  rarity: Rarity;
  maxLevel: number;
  icon: string;
  group: 'power' | 'rune';
  /** Applied to the dealt state, so it starts with the next floor. */
  nextFloor?: boolean;
}

const up = (
  id: UpgradeId,
  name: string,
  desc: string,
  rarity: Rarity,
  maxLevel: number,
  group: 'power' | 'rune',
  nextFloor = false,
): UpgradeDef => ({ id, name, desc, rarity, maxLevel, icon: id, group, nextFloor });

const defs: UpgradeDef[] = [
  up('rewind', 'Rewind', '+1 undo per floor.', 'common', 3, 'power'),
  up('peek', 'Peek', '+1 peek per floor.', 'common', 3, 'power'),
  up('oracle', 'Oracle', '+1 hint per floor.', 'rare', 2, 'power'),
  up('pocket', 'Pocket', '+1 pocket: a cell that holds any one card. Next floor.', 'rare', 2, 'power', true),
  up('bury', 'Bury', '+1 charge per floor: send a column top or the waste top to the bottom of the stock. Free.', 'common', 3, 'power'),
  up('dig', 'Dig', '+1 charge per floor: flip a column\'s top face-down card onto the waste. Free.', 'rare', 2, 'power'),
  up('reserve', 'Reserve Tank', '+12 fuel now, and +3 fuel at the start of every floor.', 'common', 3, 'power'),
  up('magnet', 'Magnet', 'Each category completed gives back 2 fuel.', 'rare', 2, 'power'),
  up('greed', 'Greed', '+25% gold.', 'common', 3, 'power'),
  up('wisdom', 'Wisdom', '+20% XP.', 'common', 3, 'power'),
  up('vitality', 'Vitality', '+1 max heart and heal 1.', 'rare', 2, 'power'),
  up('overdrive', 'Overdrive', 'Combo steps every 2 instead of 3.', 'rare', 1, 'power'),
  up('extraSlot', 'Extra Slot', '+1 slot, from the next floor.', 'epic', 1, 'power', true),
  up('spareColumn', 'Spare Column', '+1 empty column, from the next floor.', 'epic', 1, 'power', true),
  up('lightTouch', 'Light Touch', 'The stock turns 1 fewer card, from the next floor.', 'epic', 2, 'power', true),
  up('secondWind', 'Second Wind', 'The first heart you would burn is free.', 'legendary', 1, 'power'),
  up('runeLong', 'Long Rune', 'Words with 8+ letters give +2 XP.', 'common', 3, 'rune'),
  up('runeShort', 'Short Rune', 'Every second word with 4 or fewer letters gives +1 fuel.', 'common', 3, 'rune'),
  up('runeTwin', 'Twin Rune', 'Same first letter as the previous word: +1 combo.', 'rare', 2, 'rune'),
  up('runeEcho', 'Echo Rune', 'First letter matches the category name: +3 XP.', 'rare', 2, 'rune'),
  up('runeVowel', 'Vowel Rune', 'Words with 4+ vowels give +1 fuel.', 'rare', 2, 'rune'),
  up('runeDouble', 'Double Rune', 'Words with a doubled letter give +1 gold.', 'common', 2, 'rune'),
  up('runeSpace', 'Space Rune', 'Entries with two or more words give +3 gold.', 'rare', 2, 'rune'),
];

export const UPGRADES = Object.fromEntries(defs.map((d) => [d.id, d])) as Record<UpgradeId, UpgradeDef>;
export const UPGRADE_IDS: UpgradeId[] = defs.map((d) => d.id);
export const RUNE_IDS: RuneId[] = defs.filter((d) => d.group === 'rune').map((d) => d.id as RuneId);

export const RUNE_LABELS: Record<RuneId, string> = {
  runeLong: 'LONG!',
  runeShort: 'SHORT!',
  runeTwin: 'TWIN!',
  runeEcho: 'ECHO!',
  runeVowel: 'VOWEL!',
  runeDouble: 'DOUBLE!',
  runeSpace: 'SPACE!',
};

export interface EvolutionDef {
  id: EvolutionId;
  name: string;
  desc: string;
  requires: string;
  icon: string;
}

export const EVOLUTIONS: Record<EvolutionId, EvolutionDef> = {
  thirdEye: {
    id: 'thirdEye',
    name: 'Third Eye',
    desc: 'Peeks are unlimited, and every face-down card shows briefly at floor start.',
    requires: 'Peek 3 + Oracle 1',
    icon: 'thirdEye',
  },
  chronomancer: {
    id: 'chronomancer',
    name: 'Chronomancer',
    desc: 'Undo charges refill on each category completion.',
    requires: 'Rewind 3 + Reserve 2',
    icon: 'chronomancer',
  },
  midas: {
    id: 'midas',
    name: 'Midas',
    desc: 'Category gold is doubled and each word placed gives +1 gold.',
    requires: 'Greed 3 + Magnet 1',
    icon: 'midas',
  },
  deepPockets: {
    id: 'deepPockets',
    name: 'Deep Pockets',
    desc: 'Pockets also take a run of up to 3 cards of one category.',
    requires: 'Pocket 2 + Bury 2',
    icon: 'deepPockets',
  },
  polyglot: {
    id: 'polyglot',
    name: 'Polyglot',
    desc: 'Every rune reward is doubled.',
    requires: 'Any 3 runes at level 2+',
    icon: 'polyglot',
  },
};
export const EVOLUTION_IDS: EvolutionId[] = ['thirdEye', 'chronomancer', 'midas', 'polyglot', 'deepPockets'];

export interface CurseDef {
  id: CurseId;
  name: string;
  desc: string;
  icon: string;
}

export const CURSES: Record<CurseId, CurseDef> = {
  chains: { id: 'chains', name: 'Chains', desc: 'One column is locked until 1 category is complete.', icon: 'chains' },
  decoys: { id: 'decoys', name: 'Decoys', desc: '+2 decoy cards per floor.', icon: 'decoys' },
  shortFuse: { id: 'shortFuse', name: 'Short Fuse', desc: 'Floor fuel grants x0.85.', icon: 'shortFuse' },
  stingy: { id: 'stingy', name: 'Stingy Stock', desc: 'At most 2 recycles per floor.', icon: 'stingy' },
  crowded: { id: 'crowded', name: 'Crowded', desc: '+1 category per floor.', icon: 'crowded' },
  fog: { id: 'fog', name: 'Fog', desc: 'Only the top face-up card in a column shows its text.', icon: 'fog' },
};

export interface TraitDef {
  id: TraitId;
  name: string;
  desc: string;
  icon: string;
}

export const TRAITS: Record<TraitId, TraitDef> = {
  censor: { id: 'censor', name: 'The Censor', desc: 'Vowels on buried face-up cards show as dots.', icon: 'censor' },
  mirror: { id: 'mirror', name: 'The Mirror', desc: 'Buried face-up cards show reversed text.', icon: 'mirror' },
  warden: { id: 'warden', name: 'The Warden', desc: 'Two columns are locked until 1 and 2 categories are complete.', icon: 'warden' },
  hoarder: { id: 'hoarder', name: 'The Hoarder', desc: '-1 slot and +3 decoys.', icon: 'hoarder' },
};
export const TRAIT_IDS: TraitId[] = ['censor', 'mirror', 'warden', 'hoarder'];

export interface DoorDef {
  kind: DoorKind;
  name: string;
  desc: string;
  icon: string;
}

export const DOOR_DEFS: Record<DoorKind, DoorDef> = {
  battle: { kind: 'battle', name: 'Battle', desc: 'A solitaire floor.', icon: 'battle' },
  elite: { kind: 'elite', name: 'Elite', desc: 'A floor with a boss trait. Ends with a chest.', icon: 'elite' },
  shop: { kind: 'shop', name: 'Shop', desc: 'Spend gold on upgrades, healing and cleansing.', icon: 'shop' },
  campfire: { kind: 'campfire', name: 'Campfire', desc: 'Heal 1 heart, or raise an upgrade by 1 level.', icon: 'campfire' },
  altar: { kind: 'altar', name: 'Altar', desc: 'Take a random curse for a chest. You may decline.', icon: 'altar' },
  boss: { kind: 'boss', name: 'Boss', desc: 'The final floor, with two traits.', icon: 'boss' },
};
