/** Pure decisions for challenge runs (Arena-Challenge, daily, weekly). */
import { TYPES, effectiveness } from '../data/typechart';
import { FLAGS } from '../flags';
import { MEGA_STONE_NAME } from '../data/mega';
import { MEGA_MIN_PER_HOUR, MEGA_MIN_RATE, megaMinutes, megaPerHour, megaRate, type MegaLearnLine } from './mega-learn';
import type { DecisionOption, Mon, RunState } from '../types';
import { noteError } from '../log/note';

export interface PcCard {
  speciesId: number;
  shiny: boolean;
  aurora: boolean;
  /** buff points from vitamins (title "50 Buff-Punkte") */
  buff: number;
  mega: boolean;
}

export interface SpeciesStats {
  bst: number;
  types: string[];
  /** type of the move the game gives this form at move tier 2 (getBestMove, signature moves included) */
  moveType?: string;
  /** base stats of this form (bridge, __POKEDEX__) */
  stats?: StatBlock;
  /** final form of the line (resolveEvoForLevel(id, 100)); absent when it cannot evolve or evolving is forbidden */
  final?: { id: number; name?: string; bst: number; types: string[]; stats?: StatBlock; moveType?: string };
}

/** The arena league's champion, known from the run start (D-044, D-060). `type` only for a mono-type champion. */
export interface LeagueChampion {
  name: string;
  champion: string;
  type: string | null;
}

/**
 * How well a carry fits a mono-type champion (D-060): √(damage multiplier of its move ÷ multiplier of the champion's
 * type against it). The champion's own moves follow its type. An immunity counts like a ×0.25 resistance, so one
 * lucky typing does not decide alone. Normal against Steel ≈ 0.71, Fire against Steel = 2.
 */
export function championMatchup(
  moveType: string | undefined,
  carryTypes: readonly string[],
  champType: string,
): number {
  if (!moveType) return 1;
  const offence = effectiveness(moveType, [champType]);
  const defence = Math.max(0.25, effectiveness(champType, carryTypes));
  return Math.sqrt(offence / defence);
}

export interface StatBlock {
  hp: number;
  atk: number;
  def: number;
  speed: number;
  special: number;
  spdef: number;
}

/** Parses the PC starter grid (challenge starter screen). Language independent: sprite path, number, badge. */
export function readPcCards(doc: Document): PcCard[] {
  return Array.from(doc.querySelectorAll('#starter-choices .dex-card')).map((c) => {
    const src = c.querySelector('img')?.getAttribute('src') ?? '';
    const m = src.match(/pokemon\/(?:(shiny|aurora)\/)?(\d+)/);
    const stars = c.querySelector('.pc-buff-stars')?.getAttribute('title') ?? '';
    return {
      speciesId: m ? Number(m[2]) : 0,
      shiny: m?.[1] === 'shiny' || c.className.includes('shiny'),
      aurora: m?.[1] === 'aurora' || c.className.includes('aurora'),
      buff: Number(stars.match(/\d+/)?.[0] ?? 0),
      mega: !!c.querySelector('.pc-mega-badge'),
    };
  });
}

/**
 * Carry potential of a stat block (D-050): an "offensive tank" – HP × the stronger attack stat × √ of the average
 * defence, /1000. Community meta ("Slaking carries a whole run alone … max HP and crit first") and our own
 * measurement (chal10: Slaking 3/8 wins, Mega Mewtwo Y 1/8) both favour bulk plus one big attack stat over a high
 * base stat total. Slaking 218, Mewtwo 155, Arceus 158.
 */
export function carryPotential(b: StatBlock): number {
  const off = Math.max(b.atk, b.special);
  return (b.hp * off * Math.sqrt((b.def + b.spdef) / 2)) / 1000;
}

/** ~ a species with all base stats 50 (BST 300) – used when the dex entry is unknown */
const UNKNOWN_POTENTIAL = carryPotential({ hp: 50, atk: 50, def: 50, speed: 50, special: 50, spdef: 50 });

/**
 * Starter value (D-050, D-052): the carry potential of the line's FINAL form (the PC lists line roots – Slakoth,
 * not Slaking), else of the shown form; times the early-phase factor; then vitamins (each buff point ≈ +0.5 %
 * stats) and shiny (+1 trait point) / aurora. Without stat blocks the base stat total stands in.
 */
export function pcStarterScore(c: PcCard, stats: SpeciesStats | undefined): number {
  const block = stats?.final?.stats ?? stats?.stats;
  const base = block ? carryPotential(block) : stats?.bst ? UNKNOWN_POTENTIAL * (stats.bst / 300) : UNKNOWN_POTENTIAL;
  // no bonus for a starting Mega Stone (D-052): it was a guess, and the one measured mega carry did worst (Mega
  // Mewtwo Y 1/8, chal10a); the stone still stays on its owner (D-045)
  return base * earlyFactor(stats) * (1 + c.buff / 200) * (c.shiny || c.aurora ? 1.08 : 1);
}

/**
 * Early-phase factor (D-052): a line that is weak at the start dies before it gets strong. Measured (chal10–13):
 * Slakoth (start/final potential 0.11) lost 6 of 24 runs on stage 1–2 (survival ≈ 0.75), starters without an
 * evolution 0 of 16. Linear between those points: 0.72 + 0.28 × min(1, start/final).
 */
export function earlyFactor(stats: SpeciesStats | undefined): number {
  if (!stats?.final?.stats || !stats.stats) return 1;
  const ratio = carryPotential(stats.stats) / Math.max(1e-9, carryPotential(stats.final.stats));
  return 0.72 + 0.28 * Math.min(1, ratio);
}

/** Mega stone progress read from the game (bridge `megaProgress`, D-063). */
export interface MegaProgress {
  /** Mega Bracelet unlocked (tower stage 6) – without it no stone can be owned */
  bracelet: boolean;
  /** ORAS stones unlocked (tower stage 7) */
  oras: boolean;
  /** mega weekend: every MVP of a mega line counts twice */
  weekend: boolean;
  /** D-073: unused mega tokens (5 MVP each), set by the player in the game */
  tokens?: number;
  stones: { id: string; tier: number; mvp: number; owned: boolean; oras: boolean; line: number[] }[];
}

/** settings.megaGoal ('auto' | 'off' | stone id) and the progress read at the starter screen */
export interface MegaGoalInput {
  goal: string;
  progress: MegaProgress | null;
  /** own runs per stone (D-070): how often its line started and how often that brought an MVP win */
  learned?: Record<string, MegaLearnLine> | null;
}

/**
 * A mega target needs at least this share of the best PC carry's value (D-063): a weak carry loses most runs and
 * an MVP only counts in a won run. Gible (0.45 of Regigigas) passes, Bagon (0.39) and Shuppet (0.21) do not.
 * Measured on the plain carry strength, without the champion matchup (D-068).
 */
export const MEGA_MIN_CARRY = 0.4;

/**
 * D-067 (Änderung 22): an MVP counts on every badge level (recordChallengeRunStats on a clear), the bot wins far
 * more often on level 1 (chal28: 15 of 25 against 9 of 29 on level 3, Gible MVP 7 against 2). So the badge level
 * "auto" plays level 1 while a reachable stone is still missing. Without data (bridge failed) nothing changes.
 */
export function megaFarmsLevelOne(goal: string, p: MegaProgress | null | undefined): boolean {
  if (goal === 'off' || !p?.bracelet) return false;
  return p.stones.some((x) => !x.owned && (!x.oras || p.oras));
}

const megaLeft = (s: MegaProgress['stones'][0], weekend: boolean) =>
  Math.ceil(Math.max(1, s.tier - s.mvp) / (weekend ? 2 : 1));

/**
 * The PC card whose line earns a missing mega stone fastest (D-063): value = (carry value ÷ best)² ÷ MVP wins still
 * needed – the square because a weaker carry also wins less often. A chosen stone (settings) is taken whenever the PC
 * has its line.
 */
function megaTarget(
  cards: readonly PcCard[],
  mega: MegaGoalInput,
  value: (i: number) => number,
  strength: (i: number) => number = value,
): { index: number; why: string } {
  const p = mega.progress;
  if (!p) return { index: -1, why: '' };
  if (!p.bracelet) return { index: -1, why: '; mega goal: no Mega Bracelet yet (tower stage 6)' };
  const open = p.stones.filter((x) => !x.owned && (!x.oras || p.oras));
  const want = mega.goal !== 'auto' ? open.filter((x) => x.id === mega.goal) : [];
  const pool = want.length ? want : open;
  const top = Math.max(1e-9, ...cards.map((_, i) => value(i)));
  const topStrength = Math.max(1e-9, ...cards.map((_, i) => strength(i)));
  let best = -1;
  let bestV = -1;
  let bestStone: MegaProgress['stones'][0] | null = null;
  const dropped: string[] = [];
  const name = (id: string) => MEGA_STONE_NAME[id] ?? id;
  const perHour = FLAGS.megaPerHour;
  const record = (id: string, prior: number) => {
    const l = mega.learned?.[id];
    if (!l || l.runs <= 0) return '';
    const h = perHour && l.timed ? `, ~${megaPerHour(prior, l).toFixed(1)}/h` : '';
    return `MVP in ${l.mvp} of ${l.runs} run${l.runs === 1 ? '' : 's'}${h}`;
  };
  let bestPrior = 0;
  cards.forEach((c, i) => {
    const st = pool
      .filter((x) => x.line.includes(c.speciesId))
      .sort((a, b) => megaLeft(a, p.weekend) - megaLeft(b, p.weekend))[0];
    if (!st) return;
    const rel = value(i) / top;
    const relS = strength(i) / topStrength;
    if (!want.length && relS < MEGA_MIN_CARRY) return;
    // D-070: the prior (strength²) weighed with the line's own runs; a line that keeps failing drops out
    const prior = Math.min(1, relS) ** 2;
    const l = mega.learned?.[st.id];
    const rate = megaRate(prior, l);
    // D-072: per hour – a line that fails fast costs little; D-071: per run as before when the switch is off
    const hopeless = perHour ? megaPerHour(prior, l) < MEGA_MIN_PER_HOUR : rate < MEGA_MIN_RATE;
    if (!want.length && l && l.runs > 0 && hopeless) {
      dropped.push(`${name(st.id)} (${record(st.id, prior)})`);
      return;
    }
    const minutes = perHour ? megaMinutes(l) : 1;
    const v = want.length ? rel : (rel * rel * (prior > 0 ? rate / prior : 1)) / megaLeft(st, p.weekend) / minutes;
    if (v > bestV) {
      bestV = v;
      best = i;
      bestStone = st;
      bestPrior = prior;
    }
  });
  const drop = dropped.length ? `; dropped ${dropped.join(', ')}` : '';
  if (best < 0 || !bestStone)
    return { index: -1, why: `; mega goal: no viable carry for a missing stone in the PC${drop}` };
  const s0 = bestStone as MegaProgress['stones'][0];
  const left = megaLeft(s0, p.weekend);
  const rec = record(s0.id, bestPrior);
  return {
    index: best,
    why: `; mega goal ${name(s0.id)} ${s0.mvp}/${s0.tier}, ${left} win${left === 1 ? '' : 's'} as MVP to go${rec ? ` (${rec})` : ''}${drop}`,
  };
}

/**
 * The missing stone the chosen starter's line works toward (overlay, R-262): the chosen stone if it belongs to the
 * line, else the one with the fewest MVP wins left. Null when the goal is off, the bracelet is missing or the line
 * has no missing reachable stone.
 */
export function megaStatusFor(
  speciesId: number,
  progress: MegaProgress | null,
  goal: string,
): { name: string; mvp: number; tier: number } | null {
  const s = megaStoneFor(speciesId, progress, goal);
  return s ? { name: MEGA_STONE_NAME[s.id] ?? s.id, mvp: s.mvp, tier: s.tier } : null;
}

/** The stone itself (id, MVP count) behind megaStatusFor – the run the mega learning notes (D-070). */
export function megaStoneFor(
  speciesId: number,
  progress: MegaProgress | null,
  goal: string,
): MegaProgress['stones'][0] | null {
  if (!progress?.bracelet || goal === 'off') return null;
  const open = progress.stones.filter((x) => !x.owned && (!x.oras || progress.oras) && x.line.includes(speciesId));
  const want = goal !== 'auto' ? open.filter((x) => x.id === goal) : [];
  return (
    (want.length ? want : open).sort((a, b) => megaLeft(a, progress.weekend) - megaLeft(b, progress.weekend))[0] ?? null
  );
}

export function choosePcStarter(
  cards: readonly PcCard[],
  stats: Record<number, SpeciesStats>,
  preferred?: number | null,
  league?: LeagueChampion | null,
  mega?: MegaGoalInput | null,
): { index: number; why: string; options?: DecisionOption[] } {
  if (!cards.length) return { index: -1, why: 'no PC Pokémon', options: [] };
  const base = (i: number) => pcStarterScore(cards[i]!, stats[cards[i]!.speciesId]);
  const moveOf = (i: number) => {
    const st = stats[cards[i]!.speciesId];
    return { move: st?.final?.moveType ?? st?.moveType, types: st?.final?.types ?? st?.types ?? [] };
  };
  let best = -1;
  // preferred species: the strongest copy of it (shiny / buffed / mega) if the PC has it, else the overall best
  if (preferred != null)
    cards.forEach((c, i) => c.speciesId === preferred && (best < 0 || base(i) > base(best)) && (best = i));
  const isPreferred = best >= 0;
  if (!isPreferred) cards.forEach((_, i) => (best < 0 || base(i) > base(best)) && (best = i));
  // D-060: against a mono-type champion that resists the usual carry's move, the matchup joins the score
  const champType = FLAGS.leagueStarter && !isPreferred && league?.type ? league.type : null;
  const usual = moveOf(best);
  const fit = champType && usual.move && effectiveness(usual.move, [champType]) < 1 ? champType : null;
  const score = (i: number) => {
    if (!fit) return base(i);
    const m = moveOf(i);
    return base(i) * championMatchup(m.move, m.types, fit);
  };
  const usualIdx = best;
  if (fit) cards.forEach((_, i) => score(i) > score(best) && (best = i));
  // D-063: the mega goal picks among the lines whose stone is missing; against a mono-type champion with the matchup
  let megaWhy = '';
  let megaPick = false;
  if (!isPreferred && mega && mega.goal !== 'off') {
    const champ = FLAGS.leagueStarter && league?.type ? league.type : null;
    const value = (i: number) => {
      if (!champ) return base(i);
      const m = moveOf(i);
      return base(i) * championMatchup(m.move, m.types, champ);
    };
    // D-068: viability on the plain strength, the matchup only ranks (switch off: the matchup decides both)
    const t = megaTarget(cards, mega, value, FLAGS.megaAnyLeague ? base : value);
    if (t.index >= 0) {
      best = t.index;
      megaPick = true;
    }
    megaWhy = t.why;
  }
  const options: DecisionOption[] = cards.map((c, i) => ({
    id: `starter:${i}`,
    label: `#${c.speciesId}`,
    score: score(i),
  }));
  const c = cards[best]!;
  const tags = [c.shiny ? 'shiny' : '', c.aurora ? 'aurora' : '', c.mega ? 'mega' : '', c.buff ? `${c.buff} buff` : '']
    .filter(Boolean)
    .join(', ');
  const st = stats[c.speciesId];
  const into = st?.final ? ` → #${st.final.id}${st.final.name ? ' ' + st.final.name : ''}` : '';
  let vs = '';
  const champType0 = FLAGS.leagueStarter && league?.type ? league.type : null;
  if (megaPick && champType0 && league) {
    const now = moveOf(best);
    if (now.move) vs = `; vs ${league.champion} (${champType0}): ${now.move} ×${effectiveness(now.move, [champType0])}`;
  } else if (fit && league) {
    const now = moveOf(best);
    vs =
      best === usualIdx
        ? `; vs ${league.champion} (${fit}) its ${usual.move} hits ×${effectiveness(usual.move!, [fit])}, no better match in the PC`
        : `; vs ${league.champion} (${fit}): ${now.move} ×${effectiveness(now.move ?? 'Normal', [fit])} instead of #${cards[usualIdx]!.speciesId}'s ${usual.move} ×${effectiveness(usual.move!, [fit])}`;
  }
  return {
    index: best,
    why: `${isPreferred ? 'chosen' : 'PC'} starter #${c.speciesId}${into} (carry ${Math.round(base(best))}, BST ${st?.final?.bst ?? st?.bst ?? '?'}${tags ? ', ' + tags : ''})${vs}${megaWhy}`,
    options,
  };
}

export interface PcRosterEntry {
  id: number;
  name: string;
  bst: number;
  shiny: boolean;
  aurora: boolean;
}

/**
 * The PC (challenge starter pool) from the game's own save – read only. The grid lists exactly the evolution-line
 * roots of poke_hof_index; names and BST come from the cached dex entries (pkrl_poke_<id>). Sorted by BST.
 */
export function readPcRoster(get: (key: string) => string | null): PcRosterEntry[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped save JSON
  const json = (k: string): any => {
    try {
      return JSON.parse(get(k) ?? 'null');
    } catch (e) {
      noteError('challenge:json', e);
      return null;
    }
  };
  const hof = json('poke_hof_index');
  const roots: unknown[] = Array.isArray(hof?.evoLineRoots) ? hof.evoLineRoots : [];
  const shiny = new Set<number>((hof?.shinySpecies ?? []).map(Number));
  const aurora = new Set<number>((hof?.auroraSpecies ?? []).map(Number));
  const names = new Map<number, string>();
  const list = json('pkrl_species_list');
  if (Array.isArray(list)) for (const e of list) names.set(Number(e?.id), String(e?.name ?? ''));
  const out: PcRosterEntry[] = [];
  for (const r of roots) {
    const id = Number(r);
    if (!Number.isInteger(id) || id <= 0) continue;
    const e = json(`pkrl_poke_${id}`);
    const name = String(e?.name ?? names.get(id) ?? `#${id}`);
    out.push({
      id,
      name: name.charAt(0).toUpperCase() + name.slice(1),
      bst: Number(e?.bst) || 0,
      shiny: shiny.has(id),
      aurora: aurora.has(id),
    });
  }
  return out.sort((a, b) => b.bst - a.bst || a.name.localeCompare(b.name));
}

/**
 * D-081: since game 3.11 the pkrl_* cache is mostly empty; names (in the game's language) and BST come from the game's
 * own dex through the bridge (speciesStats). Fills what the save cache lacks and sorts again, strongest first.
 */
export function mergeRosterInfo(
  roster: PcRosterEntry[],
  info: Record<number, { label?: string; name?: string; bst?: number } | undefined>,
): PcRosterEntry[] {
  return roster
    .map((r) => {
      const i = info[r.id];
      const label = i?.label || i?.name;
      return {
        ...r,
        name: label ? label.charAt(0).toUpperCase() + label.slice(1) : r.name,
        bst: Number(i?.bst) || r.bst,
      };
    })
    .sort((a, b) => b.bst - a.bst || a.name.localeCompare(b.name));
}

/**
 * The Poké Mart node (`pokemart`, v3.8 `doPokeMartNode`) reuses the relic screen: bag items appear as
 * `#passive-choices .item-card.passive-card` and clicking one SELLS it for a rare candy; `#btn-skip-passive` is
 * "Leave". The screen alone cannot tell the two apart, the node the game is resolving can (`state.currentNode`,
 * set by `onNodeClick` before the node runs; a "?" never resolves to a Mart). D-042.
 */
export function isPokeMart(run: RunState | null | undefined): boolean {
  if (!run?.currentNodeId || !run.map) return false;
  return run.map.nodes[run.currentNodeId]?.type === 'pokemart';
}

export interface RelicCard {
  /** types the relic refers to (from kw-<Type> classes, English) */
  types: string[];
  starter: boolean;
}

const TYPE_SET = new Set<string>(TYPES);

export function readRelicCards(doc: Document): RelicCard[] {
  return Array.from(doc.querySelectorAll('#passive-choices .item-card.passive-card')).map((c) => {
    const types = new Set<string>();
    for (const e of Array.from(c.querySelectorAll('[class*="kw-"]'))) {
      for (const cls of Array.from(e.classList)) {
        const t = cls.startsWith('kw-') ? cls.slice(3) : '';
        if (TYPE_SET.has(t)) types.add(t);
      }
    }
    return { types: [...types], starter: !!c.querySelector('.item-tag--starter') };
  });
}

/**
 * Relics boost a type (trait synergy) or are neutral. Prefer relics for types the team actually has (counted per
 * member – traits scale with how many members share a type); neutral relics are a solid middle.
 */
/** Team synergy of one relic (same scale as chooseRelic). */
export function relicScore(c: RelicCard, team: readonly Mon[]): number {
  const count: Record<string, number> = {};
  for (const m of team) for (const t of m.types) count[t] = (count[t] ?? 0) + (m.isShiny ? 2 : 1);
  return c.types.length
    ? Math.max(...c.types.map((t) => count[t] ?? 0)) * 3 + (c.types.some((t) => count[t]) ? 2 : -1)
    : 3.5;
}

/**
 * Relic slots full: the dialog lists the owned relics (click = drop it for the new one), then the new relic, then
 * skip. Replace the weakest owned relic only if the new one fits the current team clearly better.
 */
export function chooseRelicReplace(
  owned: readonly RelicCard[],
  incoming: RelicCard,
  team: readonly Mon[],
): { index: number; why: string } {
  if (!owned.length) return { index: -1, why: 'no relic to replace' };
  let worst = 0;
  owned.forEach((c, i) => {
    if (relicScore(c, team) < relicScore(owned[worst]!, team)) worst = i;
  });
  const gain = relicScore(incoming, team) - relicScore(owned[worst]!, team);
  if (gain >= 2)
    return {
      index: worst,
      why: `replace relic for ${owned[worst]!.types.join('/') || 'any'} (synergy +${gain.toFixed(1)})`,
    };
  return { index: -1, why: 'new relic is not better than the owned ones' };
}

export function chooseRelic(cards: readonly RelicCard[], team: readonly Mon[]): { index: number; why: string } {
  if (!cards.length) return { index: -1, why: 'no relic offered' };
  const count: Record<string, number> = {};
  for (const m of team) for (const t of m.types) count[t] = (count[t] ?? 0) + (m.isShiny ? 2 : 1);
  const score = (c: RelicCard) =>
    c.types.length
      ? Math.max(...c.types.map((t) => count[t] ?? 0)) * 3 + (c.types.some((t) => count[t]) ? 2 : -1)
      : 3.5;
  let best = 0;
  cards.forEach((c, i) => {
    if (score(c) > score(cards[best]!)) best = i;
  });
  const c = cards[best]!;
  return { index: best, why: `relic for ${c.types.join('/') || 'any type'} (team synergy ${score(c).toFixed(1)})` };
}
