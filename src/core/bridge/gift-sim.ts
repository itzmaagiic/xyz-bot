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
