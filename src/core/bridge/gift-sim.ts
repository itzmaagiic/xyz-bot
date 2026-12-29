/* eslint-disable @typescript-eslint/no-explicit-any -- the game objects (state.team members) are untyped, like in simulator.ts */
/**
 * D-078, R-271: Delibird's Delivery – pure helpers of the gift simulation. Each gift becomes a variant of the team,
 * built on copies only; the game functions it needs come in as `deps` (in the page: delibirdGiftLevels,
 * delibirdFittingItem, giftTypeOk, giftJoinLevel). Never applyGift / giftGetDelibird / loadBuffsIntoPokemon (D-057).
 */

export interface GiftDeps {
  /** delibirdGiftLevels(mon, n): +n levels with the game's HP rule (mutates the copy) */
  levels: (mon: any, n: number) => void;
  /** delibirdFittingItem(mon): the held item a gift would give, or null */
  fittingItem: (mon: any) => unknown;
  /** giftTypeOk(mon, type): the type may be given */
  typeOk: (mon: any, type: string) => boolean;
  /** giftJoinLevel(): the level a new Delibird joins with */
  joinLevel: () => number;
  /** a fresh id for a new team member (negative: never clashes with the game's) */
  newUid: () => number;
}

const DELIBIRD = 225;

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/**
 * The team after a gift, as copies; `idx` is the team index of the target (-1: none or all). Null when the gift
 * cannot be simulated (transform: the result is random) or does not apply.
 */
export function giftVariant(team: any[], kind: string, idx: number, deps: GiftDeps, type?: string): any[] | null {
  const t = team.map(copy);
  const target = idx >= 0 ? t[idx] : null;
  switch (kind) {
    case 'get': {
      const birds = t.filter((m) => m?.speciesId === DELIBIRD);
      if (!birds.length) return null;
      const base = copy(birds.reduce((a, b) => ((a.level ?? 0) <= (b.level ?? 0) ? a : b)));
      base._uid = deps.newUid();
      base.heldItem = null;
      base.isShiny = false;
      base.isAurora = false;
      base.moveTier = 1;
      base.types = ['Ice', 'Flying'];
      base._giftType = null;
      const join = Math.round(deps.joinLevel());
      if (join > (base.level ?? 0)) deps.levels(base, join - (base.level ?? 0));
      base.currentHp = base.maxHp;
      t.push(base);
      return t;
    }
    case 'levels3':
      if (!target) return null;
      deps.levels(target, 3);
      return t;
    case 'levels1':
      for (const m of t) if (m?.speciesId === DELIBIRD || m?._giftType != null) deps.levels(m, 1);
      return t;
    case 'attack':
      if (!target) return null;
      target.moveTier = Math.min(2, (target.moveTier ?? 1) + 1);
      return t;
    case 'item': {
      const it = target ? deps.fittingItem(target) : null;
      if (!target || !it) return null;
      target.heldItem = copy(it);
      return t;
    }
    case 'retype':
      if (!target || !type) return null;
      target.types = [type, 'Flying'];
      target._giftType = type;
      return t;
    case 'shiny':
      if (!target) return null;
      target.isShiny = true;
      return t;
    case 'aurora':
      if (!target) return null;
      target.isAurora = true;
      return t;
    default:
      return null;
  }
}

/** Expected maximum of k values drawn without replacement from `values` (the type pick offers 3 of the allowed). */
export function expectedBestOf(values: number[], k: number): number {
  const v = [...values].sort((a, b) => a - b);
  const n = v.length;
  if (!n) return 0;
  const kk = Math.min(k, n);
  // P(max = v[i]) = C(i, kk-1) / C(n, kk) for sorted values (index i = number of smaller values)
  const choose = (a: number, b: number) => {
    if (b < 0 || b > a) return 0;
    let r = 1;
    for (let j = 1; j <= b; j++) r = (r * (a - b + j)) / j;
    return r;
  };
  const total = choose(n, kk);
  let e = 0;
  for (let i = kk - 1; i < n; i++) e += (v[i]! * choose(i, kk - 1)) / total;
  return e;
}

/**
 * D-078: a gift node on the route (path simulation). Its gift is drawn later; the most frequent strong one is another
 * Delibird while the team has room (DELIBIRD_TEAM_MAX 6), else +3 levels for the weakest Delibird. Null outside
 * Delibird's Delivery (no Delibird in the team).
 */
export function giftNodeVariant(team: any[], deps: GiftDeps): any[] | null {
  const birds = team.map((m, i) => ({ m, i })).filter((x) => x.m?.speciesId === DELIBIRD || x.m?._giftType != null);
  if (!birds.length) return null;
  if (team.length < 6) {
    const avg = Math.round(team.reduce((a, m) => a + (m?.level ?? 1), 0) / team.length);
    return giftVariant(team, 'get', -1, { ...deps, joinLevel: () => avg });
  }
  const weakest = birds.reduce((a, b) => ((a.m.level ?? 0) <= (b.m.level ?? 0) ? a : b));
  return giftVariant(team, 'levels3', weakest.i, deps);
}

// ---------------------------------------------------------------------------------------------------------------
// D-084: Christmas Express (weekly challenge, v3.11) – a box before each boss, opened now or packed for a bigger one
// ---------------------------------------------------------------------------------------------------------------

/** one tier of the game's SLEIGH_GIFTS (1, 2 or 3 packed presents) */
export interface SleighTier {
  levels: number;
  candy: number;
  hp: number;
  guard: number;
  moves: number;
  miracle: number;
}

/** the game's SLEIGH_GIFTS of v3.11, used when the page does not offer them */
export const SLEIGH_FALLBACK: readonly SleighTier[] = [
  { levels: 1, candy: 2, hp: 40, guard: 4, moves: 1, miracle: 0.04 },
  { levels: 3, candy: 4, hp: 70, guard: 9, moves: 2, miracle: 0.1 },
  { levels: 6, candy: 8, hp: 100, guard: 18, moves: 3, miracle: 0.2 },
];

/** the reward of one visitor for the whole team: levels, extra max HP, heal in % and move tier upgrades */
export interface SleighReward {
  levels: number;
  guard: number;
  hp: number;
  moves: number;
}

const ARTICUNO = 144;
const CELEBI = 251;
const JIRACHI = 385;
const LUGIA = 249;

/**
 * The expected reward of the box – the mean over the visitors that may come, like the game's sleighVisitor and
 * sleighReward, but without its seeded pick: the bot never predicts which visitor really comes (R-239).
 */
export function sleighExpected(tier: SleighTier, team: any[], lastGuest: number | null): SleighReward {
  const low = team.filter((m) => (m?.moveTier ?? 1) < 2).length;
  const pool = [DELIBIRD, ARTICUNO];
  if (team.some((m) => m && m.currentHp < m.maxHp)) pool.push(CELEBI);
  if (low > 0) pool.push(JIRACHI);
  const guests = pool.filter((u) => u !== lastGuest);
  const reward = (u: number): SleighReward => {
    const all = u === LUGIA;
    return {
      levels: u === DELIBIRD || all ? tier.candy : tier.levels,
      guard: u === ARTICUNO || all ? tier.guard : 0,
      hp: u === CELEBI || all ? tier.hp : 0,
      moves: u === JIRACHI || all ? Math.min(tier.moves, low) : 0,
    };
  };
  const p = lastGuest === LUGIA ? 0 : tier.miracle;
  const out: SleighReward = { levels: 0, guard: 0, hp: 0, moves: 0 };
  const keys = ['levels', 'guard', 'hp', 'moves'] as const;
  for (const u of guests) {
    const r = reward(u);
    for (const k of keys) out[k] += ((1 - p) * r[k]) / guests.length;
  }
  const l = reward(LUGIA);
  for (const k of keys) out[k] += p * l[k];
  return out;
}

/** the team after the box, on copies, in the game's order (applySleighReward): guard, levels, heal, move tier */
export function sleighVariant(team: any[], r: SleighReward, levels: (mon: any, n: number) => void): any[] {
  const t = team.map(copy);
  const guard = Math.round(r.guard);
  const lv = Math.max(0, Math.round(r.levels));
  let moves = Math.round(r.moves);
  for (const m of t) {
    if (!m) continue;
    if (guard) m._runMaxHp = (m._runMaxHp || 0) + guard;
    if (lv) levels(m, lv);
    if (r.hp) m.currentHp = Math.min(m.maxHp, Math.max(0, m.currentHp) + Math.ceil((m.maxHp * r.hp) / 100));
    if (moves > 0 && (m.moveTier ?? 1) < 2) {
      m.moveTier = (m.moveTier ?? 1) + 1;
      moves--;
    }
  }
  return t;
}

// D-094: "Raus mit dem Alten" (weekly challenge, v3.12) – after every boss one member leaves for a newcomer

/**
 * The game's oldTypesKeep: the newcomer's own types first, then the inherited ones it does not have yet; `_ownTypes`
 * marks how many are its own. A copy without inherited types keeps its types as they are.
 */
export function oldNewTypes(mon: any, own: string[]): string[] {
  const old: string[] = Array.isArray(mon?._oldTypes) ? mon._oldTypes : [];
  if (!old.length) return own;
  mon._ownTypes = own.length;
  return [...own, ...old.filter((t) => !own.includes(t))];
}

/**
 * The game's oldTypesInherit, on the newcomer `mon` (a fresh instance) for the leaving member `old`: the types of the
 * leaver and everything it had inherited pile up on the newcomer.
 */
export function oldNewInherit(mon: any, old: any): any {
  const own: string[] = mon._ownTypes ? mon.types.slice(0, mon._ownTypes) : (mon.types ?? []);
  // old.types already holds everything the leaver had inherited (exactly like the game)
  mon._oldTypes = [...new Set([...(old?.types ?? []), ...(mon._oldTypes ?? [])])];
  mon.types = oldNewTypes(mon, own);
  return mon;
}

/**
 * The team after the member in `idx` left for `newcomer` (built by the game's oldNewInstance or the fallback above),
 * as copies: the newcomer takes the slot and keeps the leaver's held item, like takeOldForNew. Never
 * loadBuffsIntoPokemon (D-057) – persistent vitamin buffs are left out of the simulation.
 */
export function oldNewVariant(team: any[], idx: number, newcomer: any): any[] {
  const t = team.map(copy);
  const mon = copy(newcomer);
  mon.heldItem = team[idx]?.heldItem ?? null;
  t[idx] = mon;
  return t;
}
