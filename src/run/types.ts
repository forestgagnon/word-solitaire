import type { CardId, CategoryId, DealConfig, GameState, History, Move } from '../game';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type PowerId =
  | 'rewind'
  | 'peek'
  | 'oracle'
  | 'pocket'
  | 'bury'
  | 'dig'
  | 'reserve'
  | 'magnet'
  | 'greed'
  | 'wisdom'
  | 'vitality'
  | 'overdrive'
  | 'extraSlot'
  | 'spareColumn'
  | 'lightTouch'
  | 'secondWind';

export type RuneId =
  | 'runeLong'
  | 'runeShort'
  | 'runeTwin'
  | 'runeEcho'
  | 'runeVowel'
  | 'runeDouble'
  | 'runeSpace';

export type UpgradeId = PowerId | RuneId;
export type EvolutionId = 'thirdEye' | 'chronomancer' | 'midas' | 'polyglot' | 'deepPockets';
export type CurseId = 'chains' | 'decoys' | 'shortFuse' | 'stingy' | 'crowded' | 'fog';
export type TraitId = 'censor' | 'mirror' | 'warden' | 'hoarder';

export type DoorKind = 'battle' | 'elite' | 'shop' | 'campfire' | 'altar' | 'boss';
export type FloorKind = 'battle' | 'elite' | 'boss';
export type Tier = 'T1' | 'T2' | 'T3' | 'boss';

export type Phase =
  | 'map'
  | 'floor'
  | 'levelup'
  | 'floorEnd'
  | 'chest'
  | 'shop'
  | 'campfire'
  | 'altar'
  | 'over';

export interface Door {
  kind: DoorKind;
  /** Elite doors carry 1 trait, the boss door 2. Empty for every other kind. */
  traits: TraitId[];
}

/** Same shape as the engine's DealMods. */
export interface FloorMods {
  decoys?: number;
  locks?: number[];
  maxRecycles?: number | null;
}

export interface FloorSpec {
  config: DealConfig;
  mods: FloorMods;
  traits: TraitId[];
  tier: Tier;
  /** Fuel grant multiplier on par. */
  grantMult: number;
  /** Solver-checked deals compared for this floor (the highest par is kept). */
  candidates: number;
}

export interface PendingDeal {
  step: number;
  kind: FloorKind;
  spec: FloorSpec;
  seed: string;
}

export interface FloorState {
  step: number;
  kind: FloorKind;
  tier: Tier;
  traits: TraitId[];
  history: History;
  /** The solver's line length before upgrades were applied. */
  par: number;
  /** Fuel added when the floor began (par grant plus Reserve Tank). */
  grant: number;
  /** Fuel in the tank before the grant. */
  fuelBefore: number;
  /** Fuel given back by Magnet and runes. movesUsed = game.moves - refund. */
  refund: number;
  /** Fuel gained from burning hearts on this floor. */
  burned: number;
  buryLeft: number;
  digLeft: number;
  /** Charge counts before each entry of history.past, so undo can give power charges back. */
  charges: { bury: number; dig: number }[];
  /** Short words placed this floor (Short Rune refunds every second one). */
  shortWords: number;
  undosLeft: number;
  peeksLeft: number;
  hintsLeft: number;
  combo: number;
  scoredCards: CardId[];
  completedRewarded: CategoryId[];
  lastPlacedWord: CardId | null;
  result: 'won' | 'lost' | null;
  rewards: { xp: number; gold: number; efficiencyGold: number };
  heartsLost: number;
}

export interface LevelUpState {
  /** Level-ups still to resolve. */
  queue: number;
  offer: UpgradeId[] | null;
  /** Rerolls used for the level-up being resolved (0 or 1). */
  rerolls: number;
  /** Phase to go back to when the queue is empty. */
  resume: 'floor' | 'floorEnd';
}

export type ChestResult =
  | { kind: 'evolution'; id: EvolutionId }
  | { kind: 'upgrade'; id: UpgradeId };

export interface ChestState {
  source: 'elite' | 'altar';
  /** null until openChest is called. */
  results: ChestResult[] | null;
  /** Curse taken at the altar, shown with the chest. */
  curse: CurseId | null;
}

export interface ShopItem {
  id: UpgradeId;
  price: number;
  sold: boolean;
}

export interface ShopState {
  stock: ShopItem[];
  rerolls: number;
}

export interface RunState {
  v: 1;
  seed: string;
  step: number;
  phase: Phase;
  hearts: number;
  maxHearts: number;
  /** One move pool for the whole run. */
  fuel: number;
  xp: number;
  level: number;
  gold: number;
  upgrades: Partial<Record<UpgradeId, number>>;
  evolutions: EvolutionId[];
  curses: CurseId[];
  doors: Door[];
  /** Failed boss attempts so far (part of the floor seed). */
  retry: number;
  pendingDeal: PendingDeal | null;
  floor: FloorState | null;
  levelUp: LevelUpState;
  chest: ChestState | null;
  shop: ShopState | null;
  secondWindUsed: boolean;
  floorsCleared: number;
  bossCleared: boolean;
  chestsOpened: number;
  /** null while the run is going. */
  won: boolean | null;
}

export type FxEvent =
  | { type: 'xp'; amount: number; cardId?: CardId }
  | { type: 'gold'; amount: number; cardId?: CardId }
  | { type: 'combo'; n: number }
  | { type: 'comboBreak' }
  | { type: 'rune'; id: RuneId; label: string; cardId: CardId }
  | { type: 'category'; categoryId: CategoryId; slot: number }
  | { type: 'levelUp'; level: number }
  | { type: 'fuelLow' }
  | { type: 'fuelGrant'; amount: number }
  | { type: 'fuelBurn'; amount: number; free: boolean }
  | { type: 'floorWon' }
  | { type: 'floorLost' }
  | { type: 'heartLost'; amount: number }
  | { type: 'secondWind' }
  /** Fuel given back (Magnet, runes). */
  | { type: 'refund'; amount: number };

export interface FxResult {
  run: RunState;
  events: FxEvent[];
}

export interface Records {
  bestScore: number;
  runsStarted: number;
  runsWon: number;
  /** Highest floor number reached (1 to 7). */
  bestStep: number;
}

export interface Settings {
  sound: boolean;
  haptics: boolean;
  reducedMotion: 'system' | 'on' | 'off';
}

export type { GameState, Move };
