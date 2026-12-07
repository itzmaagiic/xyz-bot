/**
 * D-073 (Änderung 28): badge ladder for the mega tokens. The first clear of a badge level of the arena challenge pays
 * a one-time reward (CHALLENGE_BADGES, v3.9). Level 7 (data-level 6, Volcano Badge) pays 2 mega tokens, each worth 5
 * MVP wins for a stone of the player's choice. A weak mega line brings about 1 to 3 MVP wins an hour (chal31), so
 * "auto" first climbs the levels not earned yet with the strongest carry, then farms level 1 (D-067).
 * Read only: the level picks come from the DOM (`.is-earned`, `.is-locked`), the attempts are the bot's own
 * (pkbot.badgeLadder).
 */
import { FLAGS } from '../flags';
import { megaFarmsLevelOne, type MegaProgress } from './challenge';

/** data-level of the Volcano Badge: its first clear pays the 2 mega tokens */
export const LADDER_TARGET = 6;
/** failed attempts on one level before the ladder pauses and the bot farms level 1 again */
export const LADDER_MAX_ATTEMPTS = 12;

export interface LadderState {
  /** data-level of the attempts */
  level: number;
  /** runs started on that level since it became the next one to earn */
  attempts: number;
}

export interface GymPick {
  level: number;
  earned: boolean;
  locked: boolean;
  selected: boolean;
}

export function readGymPicks(doc: Document): GymPick[] {
  return Array.from(doc.querySelectorAll('#weekly-select .gym-pick'))
    .map((e) => ({
      level: Number(e.getAttribute('data-level')),
      earned: e.classList.contains('is-earned'),
      locked: e.classList.contains('is-locked'),
      selected: e.classList.contains('is-sel'),
    }))
    .filter((p) => Number.isInteger(p.level) && p.level >= 0);
}

export function normalizeLadder(v: unknown): LadderState | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<LadderState>;
  const ok = (n: unknown, max: number) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max;
  return ok(o.level, 7) && ok(o.attempts, 1e6) ? { level: o.level!, attempts: o.attempts! } : null;
}

/** A run is started on `level` (the play click on a ladder level). */
export function noteLadderStart(s: LadderState | null, level: number): LadderState {
  return s && s.level === level ? { level, attempts: s.attempts + 1 } : { level, attempts: 1 };
}

/**
 * The level to climb now, or null (farm level 1): only for an open mega goal with the bracelet, while the
 * mega-token level is not earned yet, and until LADDER_MAX_ATTEMPTS runs on one level failed. `next` and `attempts`
 * tell the overlay where the ladder stands (R-269), also while it rests.
 */
export function ladderLevel(
  picks: readonly GymPick[],
  goal: string,
  progress: MegaProgress | null | undefined,
  s: LadderState | null | undefined,
): { level: number | null; why: string; next?: number; attempts?: number } {
  if (!FLAGS.badgeLadder || !megaFarmsLevelOne(goal, progress ?? null)) return { level: null, why: '' };
  const target = picks.find((p) => p.level === LADDER_TARGET);
  if (!target || target.earned) return { level: null, why: '' };
  const next = picks
    .filter((p) => !p.earned && !p.locked && p.level <= LADDER_TARGET)
    .sort((a, b) => a.level - b.level)[0];
  if (!next) return { level: null, why: '' };
  const attempts = s && s.level === next.level ? s.attempts : 0;
  if (attempts >= LADDER_MAX_ATTEMPTS)
    return {
      level: null,
      why: `badge ladder paused: level ${next.level + 1} lost ${attempts} times (D-073)`,
      next: next.level,
      attempts,
    };
  return {
    level: next.level,
    next: next.level,
    attempts,
    why: `badge ladder: level ${next.level + 1} with the strongest carry, ${
      next.level === LADDER_TARGET
        ? 'its first clear pays 2 mega tokens'
        : `on the way to the 2 mega tokens of level ${LADDER_TARGET + 1}`
    } (attempt ${attempts + 1}, D-073)`,
  };
}

/**
 * A run on a level above 1 that "auto" chose for the ladder: the strongest carry plays, not the mega line. Only the
 * arena itself (challenge id "intro", or unknown): a daily or weekly run never climbs (D-078).
 */
export function isLadderRun(
  chalLevel: number | null,
  chalKind: string,
  badge: number | null | undefined,
  goal: string,
  progress: MegaProgress | null | undefined,
  challengeId: string | null = null,
): boolean {
  return (
    FLAGS.badgeLadder &&
    (challengeId == null || challengeId === 'intro') &&
    chalLevel == null &&
    (chalKind === 'arena' || chalKind === 'auto') &&
    (badge ?? 0) > 0 &&
    megaFarmsLevelOne(goal, progress ?? null)
  );
}
