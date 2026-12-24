/** Shared, platform-independent types. */
import type { PauseKind } from './pause-reason';

export type PokeType =
  | 'Normal'
  | 'Fire'
  | 'Water'
  | 'Electric'
  | 'Grass'
  | 'Ice'
  | 'Fighting'
  | 'Poison'
  | 'Ground'
  | 'Flying'
  | 'Psychic'
  | 'Bug'
  | 'Rock'
  | 'Ghost'
  | 'Dragon'
  | 'Dark'
  | 'Steel'
  | 'Fairy';

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  speed: number;
  /** special attack */
  special: number;
  spdef: number;
}

export interface Move {
  name: string;
  power: number;
  type: string;
  isSpecial: boolean;
}

export interface Mon {
  uid?: number;
  speciesId: number;
  name: string;
  /** D-079: the name the game shows (its language, nickname), only for the overlay */
  label?: string;
  level: number;
  currentHp: number;
  maxHp: number;
  isShiny: boolean;
  types: string[];
  baseStats: BaseStats;
  heldItem: string | null;
  /** the held item is a Mega Stone (bridge: heldItem.isMegaStone) – never swapped away */
  heldMega?: boolean;
  moveTier: number;
  /** best move as computed by the game itself (bridge) – optional in DOM fallback */
  move?: Move | null;
  isStarter?: boolean;
  /** legendary species (bridge: LEGENDARY_ID_SET) – for relics like Legend Might */
  legendary?: boolean;
  /** true when baseStats hold the displayed (level-adjusted) stats from a DOM card, not base stats */
  actualStats?: boolean;
}

export type NodeType =
  | 'start'
  | 'catch'
  | 'battle'
  | 'trainer'
  | 'question'
  | 'item'
  | 'trade'
  | 'pokecenter'
  | 'move_tutor'
  | 'boss'
  | 'legendary'
  | 'shiny'
  | 'pokemart'
  | string;

export interface MapNode {
  id: string;
  type: NodeType;
  layer: number;
  col: number;
  visited: boolean;
  accessible: boolean;
}

export interface GameMap {
  nodes: Record<string, MapNode>;
  edges: { from: string; to: string }[];
  mapIndex: number;
}

export type RunMode = 'story' | 'tower' | 'challenge' | 'none';

export interface RunState {
  team: Mon[];
  items: string[];
  /** bag contents in order (index = bag index) */
  bag: { id: string; usable: boolean }[];
  badges: number;
  maxTeamSize: number;
  currentMap: number;
  eliteIndex: number;
  nuzlocke: boolean;
  mode: RunMode;
  /** 1 = Kanto … 6 = Kalos */
  gen: number;
  map: GameMap | null;
  currentNodeId: string | null;
  catchOffer: Mon[] | null;
  /** challenge relics (state.passives), ids – empty outside challenges (D-040) */
  relics?: string[];
  /** which challenge and badge level is played (state.challengeId / challengeBadge); null outside challenges */
  challenge?: { id: string | null; badge: number | null; stage?: number | null } | null;
  /** R-214, D-087: a hash of the run seed (the seed itself stays in the page); null without the bridge */
  key?: string | null;
}

/** Raw JSON delivered by the page bridge (main world). */
export interface BridgeSnapshot {
  ok: true;
  version: string | null;
  screenId: string | null;
  run: RunState | null;
  settings: Record<string, unknown> | null;
  typeChart: Record<string, Record<string, number>> | null;
  /** how many distinct errors the page world has noted (R-253): the reader fetches new ones with 'errors' */
  errSeq?: number;
  /** the Ranked site (PK_RANKED_SITE) or an active Ranked run (pk.active) – main world only (D-054) */
  ranked?: boolean;
}

export type ScreenKind =
  | 'title'
  | 'region-select'
  | 'tower-select'
  | 'trainer'
  | 'starter'
  | 'map'
  | 'battle'
  | 'catch'
  | 'item'
  | 'passive'
  | 'swap'
  | 'trade'
  | 'shiny'
  | 'badge'
  | 'transition'
  | 'elite-prep'
  | 'gameover'
  | 'win'
  | 'stat-buff'
  | 'stage-complete'
  | 'challenge-select'
  | 'challenge-level'
  | 'gift'
  | 'endless-menu'
  | 'unknown';

export type OverlayKind =
  | 'tutorial'
  | 'move-tutor'
  | 'item-equip'
  | 'usable-item'
  | 'evolution'
  | 'misclick-confirm'
  /** D-080: a notice of the game that only closes (v3.11: the Ultra Warp Ride refund, tickets already credited) */
  | 'notice'
  /** D-082: one of the game's own menus (Mega Bracelet, app menu, Pokédex …): only shows, chooses nothing */
  | 'game-menu'
  | 'unknown-modal'
  | null;

export interface ScreenInfo {
  kind: ScreenKind;
  /** raw id of the active .screen element */
  screenId: string | null;
  overlay: OverlayKind;
  /** raw id/class of the blocking overlay, if any */
  overlayId: string | null;
  /** stable signature used to verify that an action had an effect */
  signature: string;
}

export interface GameState {
  screen: ScreenInfo;
  /** D-082: ms since the player's own last input on the page (null: none since the page loaded) */
  userIdleMs?: number | null;
  run: RunState | null;
  version: string | null;
  settings: Record<string, unknown> | null;
  /** true when the page bridge answered; false = DOM-only fallback */
  bridge: boolean;
  /** a Ranked run (real players) is open on this page – the bot never plays it (D-054) */
  ranked?: boolean;
  /** simulation results from the game's own battle engine (map screen) */
  sim?: import('./strategy/sim-route').SimData | null;
  /** evaluated battle orders for the upcoming boss (elite-prep screen) */
  /** lead orders tried at the boss prep: full-chain win rate, survivors, share of the chain won (D-043) */
  /** D-074/D-075: species of the current run's mega-stone line (null: the run works toward no stone) */
  megaLine?: number[] | null;
  orderSim?:
    | {
        order: number[];
        winRate: number;
        avgAlive: number;
        progress?: number;
        /** D-074: chance that the run is won and the mega line is its MVP */
        mvpRate?: number;
      }[]
    | null;
  /** simulated relic offers (challenge relic screen) */
  relicSim?: {
    baseline: number;
    offers: { id: string | null; value: number; combat: boolean; league?: number | null; clear?: number | null }[];
    replace: number[];
    /** share of the arena league won with the owned relics (D-044), null outside */
    league?: number | null;
    /** share of full league clears with the owned relics (D-058) */
    clear?: number | null;
    leagueName?: string | null;
  } | null;
  /** species stats for the PC starter grid (challenge starter screen) */
  pcStats?: Record<number, { bst: number; types: string[] }> | null;
  /** champion of the arena league, rolled before the starter screen (D-060) */
  pcLeague?: { name: string; champion: string; type: string | null } | null;
  /** mega stone progress for the mega goal (D-063) */
  pcMega?: import('./strategy/challenge').MegaProgress | null;
  /** own runs per mega stone (D-070, pkbot.megaLearn) */
  pcMegaLearn?: Record<string, import('./strategy/mega-learn').MegaLearnLine> | null;
  /** D-073: the bot's attempts on the badge ladder (pkbot.badgeLadder) */
  badgeLadder?: import('./strategy/ladder').LadderState | null;
  /** D-078: the plan of "Automatisch (alle)" at the challenge screen (bot.ts) */
  challengePlan?: import('./strategy/plan').PlanDecision | null;
  /** D-078: daily and weekly state from the bridge (read only), on the challenge and weekly screens */
  challengeInfo?: import('./bridge/challenge-info').ChallengeInfo | null;
  /** D-078: Delibird's Delivery – gift values from the bridge and the gift chosen on the options screen */
  giftSim?: import('./strategy/gift').GiftSim | null;
  giftMemo?: import('./strategy/gift').GiftMemo | null;
  /** simulated value of each catch option (index -1 = skip) */
  catchSim?:
    | {
        index: number;
        current: number;
        next: number;
        league?: number | null;
        clear?: number | null;
        /** league fights won + HP share removed in the lost one (D-061) */
        reach?: number | null;
        value: number;
      }[]
    | null;
  /** simulated swap choices with a full team: keep (-1) or replace member i (D-057) */
  swapSim?: import('./strategy/swap-sim').SwapSim | null;
}

/** One alternative the strategy weighed (run logs, D-005/R-006). */
export interface DecisionOption {
  id: string;
  label: string;
  score: number | null;
  factors?: Record<string, number>;
}

/** All options of a decision with their scores, the chosen option id and a confidence (e.g. simulated odds). */
export interface DecisionTrace {
  options: DecisionOption[];
  chosen: string | null;
  confidence: number | null;
}

/** What the bot decided to do. */
export type Decision =
  | { kind: 'click'; selector: string; index?: number; why: string; trace?: DecisionTrace }
  | { kind: 'swapTeam'; from: number; to: number; where: 'map' | 'elite-prep'; why: string; trace?: DecisionTrace }
  /** sequence of "swap lead with slot k" presses (Shift+k) realising a full battle order */
  | { kind: 'reorder'; swaps: number[]; target: number[]; why: string; trace?: DecisionTrace }
  /** open a bag item (use/equip dialog) – the game only opens it via a pointer-capture gesture */
  | { kind: 'openBag'; index: number; itemId: string; why: string; trace?: DecisionTrace }
  | { kind: 'wait'; ms: number; why: string }
  | { kind: 'pause'; why: string; cause: PauseKind; trace?: DecisionTrace }
  | { kind: 'stop'; why: string; result?: 'win' | 'loss'; trace?: DecisionTrace };
