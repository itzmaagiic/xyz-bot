/**
 * R-109 (D-091): playing on after a reload. Safari reloads a tab it put to sleep, the player may hit F5 – a bot
 * that played until then plays on by itself. A pause clears the mark; a long time away or a reload loop does not
 * resume. The mark lives in the bot's own storage (`pkbot.*`), never in the game's (R-145).
 */
export const RUNNING_KEY = 'pkbot.running';

export interface RunningMark {
  /** Date.now() of the last sign of life while the bot played */
  at: number;
  /** when the bot resumed after a reload (the newest ones, for the loop guard) */
  resumes: number[];
}

/** longer away than this (the last sign of life): the player decides again */
export const RESUME_WITHIN_MS = 15 * 60_000;
/** this many resumes in LOOP_WINDOW_MS mean a reload loop – the bot waits for the player */
export const LOOP_MAX = 3;
export const LOOP_WINDOW_MS = 10 * 60_000;
/** how often the running bot renews its mark */
export const BEAT_MS = 30_000;

export function normalizeMark(v: unknown): RunningMark | null {
  if (!v || typeof v !== 'object') return null;
  const m = v as Partial<RunningMark>;
  if (typeof m.at !== 'number' || !Number.isFinite(m.at)) return null;
  const resumes = Array.isArray(m.resumes) ? m.resumes.filter((t) => typeof t === 'number') : [];
  return { at: m.at, resumes };
}

export function resumeAfterReload(
  mark: RunningMark | null,
  now: number,
  enabled: boolean,
): { resume: boolean; why: string | null } {
  if (!mark || !enabled) return { resume: false, why: null };
  if (now - mark.at > RESUME_WITHIN_MS) return { resume: false, why: null };
  const recent = mark.resumes.filter((t) => now - t <= LOOP_WINDOW_MS);
  if (recent.length >= LOOP_MAX)
    return {
      resume: false,
      why: `the page reloaded ${recent.length} times in ${LOOP_WINDOW_MS / 60_000} min while the bot played`,
    };
  return { resume: true, why: null };
}
