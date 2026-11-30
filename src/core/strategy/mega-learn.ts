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
}

export interface MegaLearn {
  lines: Record<string, MegaLearnLine>;
  /** the run in progress: its stone, the stone's MVP count at the start, and the starter-screen visit it began on */
  pending: { stone: string; mvp: number; visit: string } | null;
}

/** weight of the prior (carry strength²) in runs */
export const MEGA_LEARN_K = 4;
/**
 * Below this estimated MVP rate a line drops out of the auto goal once it has played (D-070). 5 % (D-071): at 10 %
 * chal31 dropped Larvitar (5 MVP wins to go, about 6 % over all chal31 runs) after 7 runs and moved on to Latios, 50 to go.
 * The rank value (rate ÷ wins to go) still favoured Larvitar; the floor only keeps hopeless lines out.
 */
export const MEGA_MIN_RATE = 0.05;

const count = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null);

export function normalizeMegaLearn(v: unknown): MegaLearn {
  const out: MegaLearn = { lines: {}, pending: null };
  if (!v || typeof v !== 'object') return out;
  const o = v as { lines?: unknown; pending?: unknown };
  if (o.lines && typeof o.lines === 'object')
    for (const [id, l] of Object.entries(o.lines as Record<string, unknown>)) {
      const runs = count((l as MegaLearnLine | null)?.runs);
      const mvp = count((l as MegaLearnLine | null)?.mvp);
      if (/^[a-z0-9-]{1,40}$/.test(id) && runs != null && mvp != null)
        out.lines[id] = { runs, mvp: Math.min(mvp, runs) };
    }
  const p = o.pending as MegaLearn['pending'];
  if (p && typeof p === 'object' && typeof p.stone === 'string' && count(p.mvp) != null && typeof p.visit === 'string')
    out.pending = { stone: p.stone, mvp: p.mvp, visit: p.visit };
  return out;
}

/**
 * Settles the previous run at a new starter screen (`visit` differs from the one the run began on): runs +1, and
 * mvp +1 when the stone's MVP count rose or the stone is owned now. Without progress data nothing changes.
 */
export function settleMegaLearn(s: MegaLearn, progress: MegaProgress | null, visit: string): MegaLearn {
  const p = s.pending;
  if (!p || p.visit === visit || !progress) return s;
  const now = progress.stones.find((x) => x.id === p.stone);
  if (!now) return { lines: s.lines, pending: null };
  const old = s.lines[p.stone] ?? { runs: 0, mvp: 0 };
  const won = now.mvp > p.mvp || now.owned;
  return { lines: { ...s.lines, [p.stone]: { runs: old.runs + 1, mvp: old.mvp + (won ? 1 : 0) } }, pending: null };
}

/** Notes the run that starts now (null: the starter works toward no stone). */
export function startMegaLearn(s: MegaLearn, stone: { id: string; mvp: number } | null, visit: string): MegaLearn {
  return { lines: s.lines, pending: stone ? { stone: stone.id, mvp: stone.mvp, visit } : null };
}

/** Estimated MVP-win rate of a line: the prior counts like MEGA_LEARN_K runs. */
export function megaRate(prior: number, line: MegaLearnLine | undefined): number {
  const runs = line?.runs ?? 0;
  const mvp = line?.mvp ?? 0;
  return (mvp + MEGA_LEARN_K * prior) / (runs + MEGA_LEARN_K);
}
