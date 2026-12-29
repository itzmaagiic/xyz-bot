/**
 * D-078 (Änderung 30): the plan behind the challenge "Automatisch (alle)". The daily challenge pays 2,000 ₽ for the
 * first clear of the day, each weekly stage 2,000–10,000 ₽ (or presents) for its first clear, and an MVP counts for
 * the mega stones in every scored challenge (GAME_RECON §9a). So: the open daily first, then the open required weekly
 * stages, then the arena with ladder and mega farm (D-067, D-073). Tries are capped so a stage the bot cannot win
 * does not eat the mega farm.
 */
import type { ChallengeInfo, WeeklySubInfo } from '../bridge/challenge-info';

export const DAILY_MAX_TRIES = 3;
export const WEEKLY_MAX_TRIES = 4;
/** stage mechanics with their own screens the bot does not know: co-op partners and Spire decks */
export const UNSUPPORTED_WEEKLY_FLAGS: readonly string[] = [
  'soulLink',
  'slParallel',
  'slPartner',
  'slSolo',
  'deck',
  'spEndless',
];

export interface PlanTries {
  /** local day (YYYY-MM-DD) of the daily tries */
  day: string;
  daily: number;
  /** weekly challenge id of the stage tries (null: not known yet) */
  week: string | null;
  subs: Record<string, number>;
}

export interface PlanDecision {
  kind: 'daily' | 'weekly' | 'arena';
  sub?: string;
  why: string;
}

/** The local calendar day, like the game's daily reset. */
export function localDay(now: number): string {
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const count = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : 0);

/** Stored tries for today and this week; a new day resets the daily, a new (known) week the stages. */
export function normalizePlanTries(v: unknown, day: string, week: string | null): PlanTries {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<PlanTries>;
  const subs: Record<string, number> = {};
  if (o.subs && typeof o.subs === 'object')
    for (const [k, n] of Object.entries(o.subs)) if (/^[\w-]{1,40}$/.test(k) && count(n)) subs[k] = count(n);
  const storedWeek = typeof o.week === 'string' ? o.week : null;
  const sameWeek = week == null || storedWeek === week;
  return {
    day,
    daily: o.day === day ? count(o.daily) : 0,
    week: week ?? storedWeek,
    subs: sameWeek ? subs : {},
  };
}

export function notePlanStart(t: PlanTries, d: PlanDecision): PlanTries {
  if (d.kind === 'daily') return { ...t, daily: t.daily + 1 };
  if (d.kind === 'weekly' && d.sub) return { ...t, subs: { ...t.subs, [d.sub]: (t.subs[d.sub] ?? 0) + 1 } };
  return t;
}

export function weeklySupported(sub: WeeklySubInfo): boolean {
  return !sub.flags.some((f) => UNSUPPORTED_WEEKLY_FLAGS.includes(f));
}

const pd = (n: number) => `${n.toLocaleString('en-US')} ₽`;

export function nextChallenge(
  info: ChallengeInfo | null,
  dom: { dailyOffered: boolean; dailyDone: boolean; weeklyOffered: boolean },
  tries: PlanTries,
): PlanDecision {
  const dailyDone = dom.dailyDone || !!info?.daily?.done;
  if (dom.dailyOffered && !dailyDone && tries.daily < DAILY_MAX_TRIES)
    return {
      kind: 'daily',
      why: `plan: daily challenge ${info?.daily?.type ?? ''}, ${pd(2000)} for the first clear today (try ${tries.daily + 1} of ${DAILY_MAX_TRIES}, D-078)`.replace(
        'challenge ,',
        'challenge,',
      ),
    };
  const w = info?.weekly ?? null;
  const why: string[] = [];
  if (dom.dailyOffered) why.push(dailyDone ? 'daily done' : `daily tried ${tries.daily} times`);
  if (!dom.weeklyOffered || !w) why.push(dom.weeklyOffered ? 'weekly unknown (no bridge)' : 'no weekly');
  else if (w.beaten) why.push('weekly done');
  else {
    const open = w.subs.filter((s) => !s.optional && !s.cleared);
    const playable = open.filter(weeklySupported);
    const next = playable.find((s) => (tries.subs[s.id] ?? 0) < WEEKLY_MAX_TRIES);
    if (next)
      return {
        kind: 'weekly',
        sub: next.id,
        why: `plan: weekly stage ${next.id}, ${next.reward != null ? pd(next.reward) : 'presents'} for the first clear (try ${(tries.subs[next.id] ?? 0) + 1} of ${WEEKLY_MAX_TRIES}, D-078)`,
      };
    why.push(
      open.length && !playable.length
        ? `weekly ${w.id} not supported (${open[0]!.flags.join(', ')})`
        : open.length
          ? `weekly stages tried ${WEEKLY_MAX_TRIES} times`
          : 'weekly done',
    );
  }
  return { kind: 'arena', why: `plan: arena (${why.join(', ')}, D-078)` };
}

/** German type names for the overlay (the overlay is German, UI.md) */
const TYPE_DE: Record<string, string> = {
  Normal: 'Normal',
  Fire: 'Feuer',
  Water: 'Wasser',
  Electric: 'Elektro',
  Grass: 'Pflanze',
  Ice: 'Eis',
  Fighting: 'Kampf',
  Poison: 'Gift',
  Ground: 'Boden',
  Flying: 'Flug',
  Psychic: 'Psycho',
  Bug: 'Käfer',
  Rock: 'Gestein',
  Ghost: 'Geist',
  Dragon: 'Drache',
  Dark: 'Unlicht',
  Steel: 'Stahl',
  Fairy: 'Fee',
};

const pdDe = (n: number) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ₽`;

/**
 * R-273: what "Automatisch (alle)" has on today, for the overlay: the daily (type and reward, or done), the week
 * (required stages cleared, or not supported), then the arena; a claimable weekly gift as its amount.
 */
export function planLine(
  info: ChallengeInfo | null,
  dom: { dailyOffered: boolean; dailyDone: boolean; weeklyOffered: boolean },
): { line: string; gift: number | null } {
  const parts: string[] = [];
  if (dom.dailyOffered) {
    const done = dom.dailyDone || !!info?.daily?.done;
    const type = info?.daily ? (TYPE_DE[info.daily.type] ?? info.daily.type) : null;
    parts.push(
      done ? 'Tages-Challenge erledigt' : type ? `Tages-Challenge ${type} (+${pdDe(2000)})` : 'Tages-Challenge offen',
    );
  }
  const w = info?.weekly ?? null;
  if (dom.weeklyOffered && w) {
    const req = w.subs.filter((s) => !s.optional);
    const open = req.filter((s) => !s.cleared);
    parts.push(
      open.length && !open.some(weeklySupported)
        ? 'Woche nicht unterstützt'
        : `Woche ${req.length - open.length}/${req.length}`,
    );
  }
  parts.push('dann Arena');
  return { line: parts.join(' · '), gift: w?.giftClaimable && w.giftAmount > 0 ? w.giftAmount : null };
}
