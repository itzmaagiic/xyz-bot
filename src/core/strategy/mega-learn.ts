/**
 * D-070 (Änderung 25): the mega goal learns from its own runs. Per stone the bot counts how many runs its line
 * started as the carry and how many of them ended with an MVP win for it (the stone's MVP count rose). The count is
 * settled at the next starter screen, where the game's progress is read anyway (bridge `megaProgress`, read only).
 * Stored under the bot's own key (pkbot.megaLearn), never in the game's keys (R-145).
 */
import type { MegaProgress } from './challenge';

export interface MegaLearnLine {
  runs: number;
  mvp: number;
  /** D-072: runs with a usable duration (at most MEGA_MAX_RUN_MIN) and their minutes in total */
  timed?: number;
  min?: number;
}

export interface MegaLearn {
  lines: Record<string, MegaLearnLine>;
  /** the run in progress: its stone, the stone's MVP count at the start, and the starter-screen visit it began on */
  pending: { stone: string; mvp: number; visit: string; t?: number } | null;
}

/** weight of the prior (carry strength²) in runs */
export const MEGA_LEARN_K = 4;
/**
 * Below this estimated MVP rate a line drops out of the auto goal once it has played (D-070). 5 % (D-071): at 10 %
 * chal31 dropped Larvitar (5 MVP wins to go, about 6 % over all chal31 runs) after 7 runs and moved on to Latios, 50 to go.
 * The rank value (rate ÷ wins to go) still favoured Larvitar; the floor only keeps hopeless lines out.
 */
export const MEGA_MIN_RATE = 0.05;
/** D-072: minutes per run before a line has its own (about the mean of all lines in chal26–chal31) */
export const MEGA_PRIOR_MIN = 5;
/** a longer run counts without time: the bot was paused or the tab slept */
export const MEGA_MAX_RUN_MIN = 30;
/** D-072: below this estimated number of MVP wins per hour a line drops out (FLAGS.megaPerHour) */
export const MEGA_MIN_PER_HOUR = 0.5;

const count = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null);

export function normalizeMegaLearn(v: unknown): MegaLearn {
  const out: MegaLearn = { lines: {}, pending: null };
  if (!v || typeof v !== 'object') return out;
  const o = v as { lines?: unknown; pending?: unknown };
  if (o.lines && typeof o.lines === 'object')
    for (const [id, l] of Object.entries(o.lines as Record<string, unknown>)) {
      const runs = count((l as MegaLearnLine | null)?.runs);
      const mvp = count((l as MegaLearnLine | null)?.mvp);
      if (!/^[a-z0-9-]{1,40}$/.test(id) || runs == null || mvp == null) continue;
      const line: MegaLearnLine = { runs, mvp: Math.min(mvp, runs) };
      const timed = count((l as MegaLearnLine | null)?.timed);
      const min = (l as MegaLearnLine | null)?.min;
      if (timed != null && timed > 0 && timed <= runs && typeof min === 'number' && Number.isFinite(min) && min >= 0) {
        line.timed = timed;
        line.min = min;
      }
      out.lines[id] = line;
    }
  const p = o.pending as MegaLearn['pending'];
  if (
    p &&
    typeof p === 'object' &&
    typeof p.stone === 'string' &&
    count(p.mvp) != null &&
    typeof p.visit === 'string'
  ) {
    out.pending = { stone: p.stone, mvp: p.mvp, visit: p.visit };
    if (typeof p.t === 'number' && Number.isFinite(p.t)) out.pending.t = p.t;
  }
  return out;
}

/**
 * Settles the previous run at a new starter screen (`visit` differs from the one the run began on): runs +1, and
 * mvp +1 when the stone's MVP count rose or the stone is owned now. With a start time (`t`) and `now` the run's
 * minutes count too (D-072), unless it took longer than MEGA_MAX_RUN_MIN. Without progress data nothing changes.
 */
export function settleMegaLearn(s: MegaLearn, progress: MegaProgress | null, visit: string, now?: number): MegaLearn {
  const p = s.pending;
  if (!p || p.visit === visit || !progress) return s;
  const st = progress.stones.find((x) => x.id === p.stone);
  if (!st) return { lines: s.lines, pending: null };
  const old = s.lines[p.stone] ?? { runs: 0, mvp: 0 };
  const won = st.mvp > p.mvp || st.owned;
  const line: MegaLearnLine = { ...old, runs: old.runs + 1, mvp: old.mvp + (won ? 1 : 0) };
  const min = p.t != null && now != null ? (now - p.t) / 60_000 : null;
  if (min != null && min > 0 && min <= MEGA_MAX_RUN_MIN) {
    line.timed = (old.timed ?? 0) + 1;
    line.min = Math.round(((old.min ?? 0) + min) * 100) / 100;
  }
  return { lines: { ...s.lines, [p.stone]: line }, pending: null };
}

/** Notes the run that starts now (null: the starter works toward no stone); `now` is its start time (D-072). */
export function startMegaLearn(
  s: MegaLearn,
  stone: { id: string; mvp: number } | null,
  visit: string,
  now?: number,
): MegaLearn {
  if (!stone) return { lines: s.lines, pending: null };
  return { lines: s.lines, pending: { stone: stone.id, mvp: stone.mvp, visit, ...(now != null ? { t: now } : {}) } };
}

/**
 * R-265: a pause of the bot (`ms` long) is no play time – the start of the run in progress moves on by the pause.
 * Without a run in progress or its start time nothing changes (a long gap is caught by MEGA_MAX_RUN_MIN).
 */
export function pauseMegaLearn(s: MegaLearn, ms: number): MegaLearn {
  const p = s.pending;
  if (!p || p.t == null || !(ms > 0)) return s;
  return { lines: s.lines, pending: { ...p, t: p.t + ms } };
}

/** Estimated MVP-win rate of a line: the prior counts like MEGA_LEARN_K runs. */
export function megaRate(prior: number, line: MegaLearnLine | undefined): number {
  const runs = line?.runs ?? 0;
  const mvp = line?.mvp ?? 0;
  return (mvp + MEGA_LEARN_K * prior) / (runs + MEGA_LEARN_K);
}

/** Estimated minutes per run of a line (D-072): the prior counts like MEGA_LEARN_K runs. */
export function megaMinutes(line: MegaLearnLine | undefined): number {
  return ((line?.min ?? 0) + MEGA_LEARN_K * MEGA_PRIOR_MIN) / ((line?.timed ?? 0) + MEGA_LEARN_K);
}

/** Estimated MVP wins per hour of a line (D-072). */
export function megaPerHour(prior: number, line: MegaLearnLine | undefined): number {
  return (megaRate(prior, line) * 60) / megaMinutes(line);
}

/** D-076: a stone counts for the token tip once its line has this many own runs */
export const MEGA_TIP_MIN_RUNS = 8;
/**
 * D-076: prior MVP rate of the tip. Target-line MVP wins per run on level 1 were 5 to 7 % in chal32/chal33; the
 * mild 10 % keeps a line with few runs from looking hopeless, after 8 own runs the line's own count dominates.
 */
export const MEGA_TIP_PRIOR = 0.1;
/** MVP wins of one mega token (MEGA_TOKEN_MVP, v3.9) */
export const MEGA_TOKEN_MVP = 5;

/**
 * D-076 [eigene Idee]: the stone where one token (5 MVP wins, set by the player, D-073) saves the bot the most
 * farming time, from the bot's own runs: hours = MVP wins the token covers ÷ (estimated wins an hour × MVP per win).
 * Only reachable open stones whose line played at least MEGA_TIP_MIN_RUNS runs; null without such a stone.
 */
export function megaTokenTip(
  progress: MegaProgress | null | undefined,
  learn: MegaLearn,
): { stone: string; mvp: number; hours: number } | null {
  if (!progress?.bracelet) return null;
  let best: { stone: string; mvp: number; hours: number } | null = null;
  for (const s of progress.stones) {
    if (s.owned || (s.oras && !progress.oras)) continue;
    const l = learn.lines[s.id];
    if (!l || l.runs < MEGA_TIP_MIN_RUNS) continue;
    const mvp = Math.min(MEGA_TOKEN_MVP, Math.max(0, s.tier - s.mvp));
    if (mvp <= 0) continue;
    const perHour = megaPerHour(MEGA_TIP_PRIOR, l) * (progress.weekend ? 2 : 1);
    const hours = perHour > 0 ? mvp / perHour : Infinity;
    if (!best || hours > best.hours) best = { stone: s.id, mvp, hours };
  }
  return best;
}
