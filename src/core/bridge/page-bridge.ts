/**
 * Runs in the PAGE's main world (Chrome: content script with world "MAIN"; userscript: injected <script>).
 * Reads the game's lexical globals (`state`, `TYPE_CHART`, `PATCH_NOTES`, …) and answers requests from the
 * isolated world with plain JSON strings. It does not change the game's progress or storage. Exceptions (D-018,
 * D-019): `saveSettings` restricted to WRITABLE_SETTINGS (after confirmation), the documented UI openers, and the
 * simulations, which temporarily set the RNG seed and `_pokeUidCounter` and restore both exactly afterwards.
 */
import { runKey } from '../takeover';
import { readChallengeInfo, type GameGlobals } from './challenge-info';
import {
  simulateBoss,
  simulateCatch,
  simulateSwap,
  simulateGifts,
  type GiftSimRequest,
  simulateNodes,
  simulatePaths,
  simulateRelics,
  type CatchSimRequest,
  type SwapSimRequest,
  type NodeSimRequest,
  type PathSimRequest,
  type RelicSimRequest,
  type SimRequest,
} from './simulator';
import type { BridgeSnapshot, Mon, RunState, GameMap, MapNode } from '../types';
import {
  BRIDGE_VERSION,
  READY_ATTR,
  REQ_EVENT,
  RES_EVENT,
  WRITABLE_SETTINGS,
  type BridgeRequest,
  type BridgeResponse,
} from './protocol';
import { errorsSince, noteError, noteRejection, noteSeq } from '../log/note';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const state: any;
/** v3.9 Ranked runtime (pk.active while a Ranked run is open) – read only (D-054) */
declare const pk: any;
declare const TYPE_CHART: any;
declare const PATCH_NOTES: any;
declare const endlessState: any;
declare function getSettings(): any;
declare function saveSettings(s: any): void;
/** v3.9: getBestMove(types, baseStats, speciesId, moveTier = 1, heldItem = null, moveTypeShift = 0) */
declare function getBestMove(
  types: string[],
  baseStats: any,
  speciesId: any,
  tier?: number,
  item?: any,
  shift?: number,
): any;
/** the move a team member really uses: TM move, else getBestMove with its own tier, item and mega shift */
declare function resolveMove(m: any): any;
/** the game's own name of a Pokémon (its language, a nickname) – read only for the overlay (D-079) */
declare function displayName(m: any): string;
declare const WT_GAUNTLETS: any[];
declare const MEGA_STONES: any[];
declare function isMegaBraceletUnlocked(): boolean;
declare function orasMegasUnlocked(): boolean;
declare function megaWeekendActive(): boolean;
/** D-073: unused mega tokens (poke_mega_tokens), read only – the player sets them */
declare function getMegaTokens(): number;
declare function ownsMegaStone(s: any): boolean;
declare function megaLineMvpCount(s: any): number;
declare function megaTokenMvp(s: any): number;
declare function _megaLineSpecies(id: any): Set<any>;
declare function getDailyChallengeType(): unknown;
declare function isDailyChallengeCleared(): unknown;
declare function getCurrentWeeklyChallenge(): unknown;
declare function isWeeklySubCleared(subId: string, weekId?: string): unknown;
declare function isWeeklyBeaten(): unknown;
declare function weeklyGiftClaimable(week: unknown): unknown;
declare function applyDarkMode(...a: any[]): void;

function g<T>(read: () => T): T | null {
  try {
    const v = read();
    return v === undefined ? null : v;
  } catch (e) {
    noteError('page-bridge:read', e);
    return null;
  }
}

function num(v: unknown, d = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : d;
}

const TEAM_CAP = 6;

declare const LEGENDARY_ID_SET: { has(id: number): boolean } | undefined;
/** read-only: the game's own set of legendary species ids */
function isLegendary(id: unknown): boolean {
  try {
    return typeof LEGENDARY_ID_SET !== 'undefined' && !!LEGENDARY_ID_SET && LEGENDARY_ID_SET.has(Number(id));
  } catch (e) {
    noteError('bridge:legendary', e);
    return false;
  }
}

export function serializeMon(m: any): Mon | null {
  if (!m || typeof m !== 'object') return null;
  const bs = m.baseStats ?? {};
  const types: string[] = Array.isArray(m.types) ? m.types.map(String) : [];
  const moveTier = num(m.moveTier);
  const move = g(() => {
    const mv =
      typeof resolveMove === 'function'
        ? resolveMove(m)
        : typeof getBestMove === 'function'
          ? getBestMove(types, bs, m.speciesId ?? m.id, m.moveTier ?? 1, m.heldItem ?? null, 0)
          : null;
    return mv
      ? { name: String(mv.name), power: num(mv.power), type: String(mv.type), isSpecial: !!mv.isSpecial }
      : null;
  });
  return {
    uid: num(m._uid, undefined as unknown as number),
    speciesId: num(m.speciesId ?? m.id),
    name: String(m.name ?? ''),
    label: g(() => (typeof displayName === 'function' ? String(displayName(m)) : undefined)) ?? undefined,
    level: num(m.level, 1),
    currentHp: num(m.currentHp),
    maxHp: num(m.maxHp, 1),
    isShiny: !!m.isShiny,
    types,
    baseStats: {
      hp: num(bs.hp),
      atk: num(bs.atk),
      def: num(bs.def),
      speed: num(bs.speed),
      special: num(bs.special),
      spdef: num(bs.spdef),
    },
    heldItem:
      m.heldItem == null
        ? null
        : typeof m.heldItem === 'string'
          ? m.heldItem
          : String(m.heldItem.id ?? m.heldItem.name ?? 'item'),
    heldMega: !!(m.heldItem && typeof m.heldItem === 'object' && m.heldItem.isMegaStone),
    moveTier,
    move,
    isStarter: !!m._isStarter,
    legendary: isLegendary(m.speciesId),
  };
}

function serializeMap(map: any): GameMap | null {
  if (!map || typeof map !== 'object' || !map.nodes) return null;
  const nodes: Record<string, MapNode> = {};
  for (const [id, n] of Object.entries<any>(map.nodes)) {
    nodes[id] = {
      id,
      type: String(n.type),
      layer: num(n.layer),
      col: num(n.col),
      visited: !!n.visited,
      accessible: !!n.accessible,
    };
  }
  const edges = Array.isArray(map.edges) ? map.edges.map((e: any) => ({ from: String(e.from), to: String(e.to) })) : [];
  return { nodes, edges, mapIndex: num(map.mapIndex) };
}

function itemId(it: any): string {
  if (typeof it === 'string') return it;
  return String(it?.id ?? it?.key ?? it?.name ?? 'unknown');
}

/** 0-based stage of a challenge run: 3 maps per region (endlessState), null outside the game */
function challengeStage(): number | null {
  if (typeof endlessState === 'undefined' || !endlessState) return null;
  const r = Number(endlessState.regionNumber);
  const m = Number(endlessState.mapIndexInRegion);
  return Number.isFinite(r) && Number.isFinite(m) ? (r - 1) * 3 + m : null;
}

export function readRun(s: any): RunState | null {
  if (!s || typeof s !== 'object') return null;
  const team = Array.isArray(s.team) ? (s.team.map(serializeMon).filter(Boolean) as Mon[]) : [];
  const gen = s.gen6Mode ? 6 : s.gen5Mode ? 5 : s.gen4Mode ? 4 : s.gen3Mode ? 3 : s.gen2Mode ? 2 : 1;
  const challenge = Object.keys(s).some((k) => k.startsWith('challenge') && s[k] && k !== 'challengeGenRange');
  const mode = s.challengeId || challenge ? 'challenge' : s.isEndlessMode ? 'tower' : team.length ? 'story' : 'none';
  const cur = s.currentNode;
  const sc = s.savedCatch;
  return {
    team,
    items: Array.isArray(s.items) ? s.items.map(itemId) : [],
    bag: Array.isArray(s.items) ? s.items.map((it: any) => ({ id: itemId(it), usable: !!it?.usable })) : [],
    badges: num(s.badges),
    // NOTE: state.maxTeamSize is the largest team size reached so far (starts at 1), NOT the cap.
    // The cap is 6: catching with 6 members opens the swap ("Team full") screen.
    maxTeamSize: TEAM_CAP,
    currentMap: num(s.currentMap),
    eliteIndex: num(s.eliteIndex),
    nuzlocke: !!s.nuzlockeMode,
    mode,
    gen,
    map: serializeMap(s.map),
    currentNodeId:
      cur && typeof cur === 'object' ? String(cur.id) : typeof s.currentNodeId === 'string' ? s.currentNodeId : null,
    catchOffer: sc && Array.isArray(sc.instances) ? (sc.instances.map(serializeMon).filter(Boolean) as Mon[]) : null,
    relics: Array.isArray(s.passives) ? s.passives.map(itemId) : [],
    key: runKey(s.runSeed),
    challenge:
      mode === 'challenge'
        ? {
            id: s.challengeId != null ? String(s.challengeId) : null,
            badge:
              Number.isFinite(Number(s.challengeBadge)) && s.challengeBadge != null ? Number(s.challengeBadge) : null,
            stage: challengeStage(),
          }
        : null,
  };
}

export function snapshot(includeTypeChart: boolean): BridgeSnapshot {
  const version =
    g(() => (Array.isArray(PATCH_NOTES) && PATCH_NOTES[0] ? String(PATCH_NOTES[0].version) : null)) ??
    g(() => document.querySelector('.title-version')?.textContent?.replace(/^v/i, '').trim() ?? null);
  return {
    ok: true,
    version,
    screenId: g(() => (window as any)._currentScreenId ?? null),
    run: g(() => readRun(typeof state !== 'undefined' ? state : null)),
    settings: g(() => (typeof getSettings === 'function' ? { ...getSettings() } : null)),
    typeChart: includeTypeChart
      ? g(() => (typeof TYPE_CHART !== 'undefined' ? JSON.parse(JSON.stringify(TYPE_CHART)) : null))
      : null,
    errSeq: noteSeq(),
    // fair play (D-054): read only, like the game's own rankedSite() / rankedOpenFromUrl() checks
    ranked:
      g(() => (window as any).PK_RANKED_SITE === true || (typeof pk !== 'undefined' && !!pk && pk.active === true)) ??
      false,
  };
}

function doSaveSettings(patch: Record<string, unknown>): Record<string, unknown> {
  const allowed = new Set<string>(WRITABLE_SETTINGS);
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) if (allowed.has(k) && typeof v === 'boolean') clean[k] = v;
  if (!Object.keys(clean).length) throw new Error('no writable settings in patch');
  const before = getSettings();
  saveSettings({ ...before, ...clean });
  if ('darkMode' in clean && typeof applyDarkMode === 'function') g(() => applyDarkMode());
  return { ...getSettings() };
}

declare function openUsableItemModal(item: any, idx: number, cb?: any): void;
declare function openItemEquipModal(item: any, opts: any): void;

/**
 * Opens a bag item exactly like a tap on its badge would. The badge only reacts to a pointer gesture that calls
 * setPointerCapture, which synthetic events cannot satisfy – so this is the one UI opener the bot calls directly.
 * It does not change any game data by itself; the choice is then clicked in the dialog like a human would.
 */
declare const __POKEDEX__: Record<string, any>;
/** the game's species name in the chosen language (D-081) – read only */
declare function tSpecies(name: string): string;

/** Base stat totals and types from the game's own Pokédex table (for the PC starter choice). */
declare function resolveEvoForLevel(id: number, level: number): number;

type StatBlock = { hp: number; atk: number; def: number; speed: number; special: number; spdef: number };
function statBlock(b: any): StatBlock {
  return {
    hp: num(b.hp),
    atk: num(b.atk),
    def: num(b.def),
    speed: num(b.speed),
    special: num(b.special),
    spdef: num(b.spdef),
  };
}
const sumStats = (b: StatBlock) => b.hp + b.atk + b.def + b.speed + b.special + b.spdef;

/**
 * Dex data for the PC starter choice (read only): stats of the shown form and of the line's final form
 * (resolveEvoForLevel(id, 100)) – the PC lists line roots, so Slakoth must be judged as Slaking (D-050). No final
 * form when the challenge forbids evolving (state.challengeNoEvo, e.g. baby challenges).
 */
function speciesStats(ids: number[]): Record<number, unknown> {
  const dex = (typeof __POKEDEX__ !== 'undefined' && __POKEDEX__) || null;
  const out: Record<number, unknown> = {};
  const noEvo = typeof state !== 'undefined' && !!state?.challengeNoEvo;
  for (const id of ids.slice(0, 1000)) {
    const e = dex?.[id];
    if (!e?.baseStats) continue;
    const stats = statBlock(e.baseStats);
    let final: unknown;
    if (!noEvo && typeof resolveEvoForLevel === 'function') {
      try {
        const f = Number(resolveEvoForLevel(id, 100));
        const fe = f && f !== id ? dex?.[f] : null;
        if (fe?.baseStats) {
          const fs = statBlock(fe.baseStats);
          const ft = (fe.types ?? []).map(String);
          final = {
            id: f,
            name: fe.name,
            bst: sumStats(fs),
            types: ft,
            stats: fs,
            moveType: tier2MoveType(ft, fe.baseStats, f),
          };
        }
      } catch (err) {
        noteError('bridge:evo', err);
      }
    }
    const types = (e.types ?? []).map(String);
    const moveType = tier2MoveType(types, e.baseStats, id);
    // D-081: the name the game shows in its language (the overlay's starter list); the strategy keeps the ids
    const label = g(() => (typeof tSpecies === 'function' ? String(tSpecies(String(e.name ?? ''))) : null)) || e.name;
    out[id] = {
      bst: sumStats(stats),
      types,
      stats,
      ...(label ? { label: String(label) } : {}),
      ...(moveType ? { moveType } : {}),
      ...(final ? { final } : {}),
    };
  }
  return out;
}

/** Type of the move the game gives a species at move tier 2 – a carry gets there by tutors (D-060). Read only. */
function tier2MoveType(types: string[], baseStats: any, id: number): string | undefined {
  if (typeof getBestMove !== 'function') return undefined;
  try {
    const mv = getBestMove(types, baseStats, id, 2, null, 0);
    return mv?.type ? String(mv.type) : undefined;
  } catch (err) {
    noteError('bridge:best-move', err);
    return undefined;
  }
}

/**
 * The arena league's champion (D-060). The game rolls the league before the starter screen
 * (initWorldTournamentTypes, then showStarterSelect), so the starter can be chosen for it. Read only.
 */
export function leagueChampion(): { name: string; champion: string; type: string | null } | null {
  const s = typeof state !== 'undefined' ? state : null;
  const es = typeof endlessState !== 'undefined' ? endlessState : null;
  if (!s?.isEndlessMode || es?.wtGauntletPick == null || typeof WT_GAUNTLETS === 'undefined') return null;
  const gt = WT_GAUNTLETS[Number(es.wtGauntletPick)];
  if (!gt?.champion) return null;
  return {
    name: String(gt.name ?? 'League'),
    champion: String(gt.champion.name ?? 'Champion'),
    type: gt.champion.type ? String(gt.champion.type) : null,
  };
}

/**
 * Mega stone progress (D-063), read only with the game's own functions: a stone belongs to the player once its line
 * was MVP in `tier` won challenge runs (megaLineMvpCount + megaTokenMvp >= tier) and the Mega Bracelet is unlocked.
 */
/** D-078: the game's daily/weekly functions that exist in this version (read only) */
function challengeGlobals(): GameGlobals {
  const f = <T>(fn: T): T | undefined => (typeof fn === 'function' ? fn : undefined);
  return {
    getDailyChallengeType: typeof getDailyChallengeType === 'function' ? f(getDailyChallengeType) : undefined,
    isDailyChallengeCleared: typeof isDailyChallengeCleared === 'function' ? f(isDailyChallengeCleared) : undefined,
    getCurrentWeeklyChallenge:
      typeof getCurrentWeeklyChallenge === 'function' ? f(getCurrentWeeklyChallenge) : undefined,
    isWeeklySubCleared: typeof isWeeklySubCleared === 'function' ? f(isWeeklySubCleared) : undefined,
    isWeeklyBeaten: typeof isWeeklyBeaten === 'function' ? f(isWeeklyBeaten) : undefined,
    weeklyGiftClaimable: typeof weeklyGiftClaimable === 'function' ? f(weeklyGiftClaimable) : undefined,
  };
}

export function megaProgress(): {
  bracelet: boolean;
  oras: boolean;
  weekend: boolean;
  tokens: number;
  stones: { id: string; tier: number; mvp: number; owned: boolean; oras: boolean; line: number[] }[];
} | null {
  if (typeof MEGA_STONES === 'undefined' || typeof ownsMegaStone !== 'function') return null;
  const call = <T>(f: () => T, d: T): T => {
    try {
      return f();
    } catch (e) {
      noteError('bridge:mega', e);
      return d;
    }
  };
  const stones = (MEGA_STONES ?? []).map((st: any) => {
    const line = call(
      () => (typeof _megaLineSpecies === 'function' ? [..._megaLineSpecies(st.species)] : [st.species]),
      [st.species],
    )
      .map((x: unknown) => Number(x))
      .filter((x: number) => Number.isFinite(x));
    const mvp =
      call(() => (typeof megaLineMvpCount === 'function' ? Number(megaLineMvpCount(st)) || 0 : 0), 0) +
      call(() => (typeof megaTokenMvp === 'function' ? Number(megaTokenMvp(st)) || 0 : 0), 0);
    return {
      id: String(st.id),
      tier: num(st.tier, 1),
      mvp,
      owned: call(() => !!ownsMegaStone(st), false),
      oras: !!st.oras,
      line,
    };
  });
  return {
    bracelet: call(() => typeof isMegaBraceletUnlocked === 'function' && !!isMegaBraceletUnlocked(), false),
    oras: call(() => typeof orasMegasUnlocked === 'function' && !!orasMegasUnlocked(), false),
    weekend: call(() => typeof megaWeekendActive === 'function' && !!megaWeekendActive(), false),
    tokens: call(() => (typeof getMegaTokens === 'function' ? Math.max(0, Number(getMegaTokens()) || 0) : 0), 0),
    stones,
  };
}

function openBagItem(index: number, expectId: string): boolean {
  const it = state?.items?.[index];
  if (!it || (expectId && itemId(it) !== expectId)) throw new Error('bag item changed');
  if (it.usable) openUsableItemModal(it, index);
  else openItemEquipModal(it, { fromBagIdx: index });
  return true;
}

export async function handle(req: BridgeRequest): Promise<BridgeResponse> {
  try {
    switch (req.cmd) {
      case 'simulateRelics':
        return { id: req.id, ok: true, result: await simulateRelics((req.args ?? {}) as unknown as RelicSimRequest) };
      case 'simulatePaths':
        return { id: req.id, ok: true, result: await simulatePaths((req.args ?? {}) as unknown as PathSimRequest) };
      case 'simulateCatch':
        return { id: req.id, ok: true, result: await simulateCatch((req.args ?? {}) as CatchSimRequest) };
      case 'simulateGifts':
        return { id: req.id, ok: true, result: await simulateGifts((req.args ?? {}) as unknown as GiftSimRequest) };
      case 'simulateSwap':
        return { id: req.id, ok: true, result: await simulateSwap((req.args ?? {}) as unknown as SwapSimRequest) };
      case 'simulateNodes':
        return { id: req.id, ok: true, result: await simulateNodes((req.args ?? {}) as unknown as NodeSimRequest) };
      case 'simulateBoss':
        return { id: req.id, ok: true, result: await simulateBoss((req.args ?? {}) as SimRequest) };
      case 'ping':
        return { id: req.id, ok: true, result: BRIDGE_VERSION };
      case 'snapshot':
        return { id: req.id, ok: true, result: snapshot(!!req.args?.typeChart) };
      case 'errors':
        return { id: req.id, ok: true, result: { seq: noteSeq(), errors: errorsSince(Number(req.args?.since) || 0) } };
      case 'speciesStats':
        return { id: req.id, ok: true, result: speciesStats((req.args?.ids as number[]) ?? []) };
      case 'megaProgress':
        return { id: req.id, ok: true, result: megaProgress() };
      case 'challengeInfo':
        return { id: req.id, ok: true, result: readChallengeInfo(challengeGlobals()) };
      case 'leagueChampion':
        return { id: req.id, ok: true, result: leagueChampion() };
      case 'openBagItem':
        return { id: req.id, ok: true, result: openBagItem(Number(req.args?.index), String(req.args?.itemId ?? '')) };
      case 'saveSettings':
        return { id: req.id, ok: true, result: doSaveSettings((req.args?.patch as Record<string, unknown>) ?? {}) };
      default:
        return { id: req.id, ok: false, error: 'unknown command' };
    }
  } catch (e) {
    noteError(`page-bridge:${req.cmd}`, e);
    return { id: req.id, ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export function installBridge(): void {
  const root = document.documentElement;
  if (root.getAttribute(READY_ATTR)) return;
  document.addEventListener(REQ_EVENT, (ev) => {
    const detail = (ev as CustomEvent).detail;
    if (typeof detail !== 'string') return;
    let req: BridgeRequest;
    try {
      req = JSON.parse(detail);
    } catch (e) {
      noteError('page-bridge:parse', e);
      return;
    }
    noteRejection(
      'page-bridge:respond',
      handle(req).then((res) => document.dispatchEvent(new CustomEvent(RES_EVENT, { detail: JSON.stringify(res) }))),
    );
  });
  root.setAttribute(READY_ATTR, BRIDGE_VERSION);
}
