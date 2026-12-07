/**
 * D-078 (Änderung 30): daily and weekly challenge state, read only with the game's own functions (GAME_RECON §9a).
 * Pure: the page bridge passes the game's globals in, tests pass fakes. Nothing here writes to the game.
 */
import { noteError } from '../log/note';

/** The game functions this reads; each may be missing (other game version). */
export interface GameGlobals {
  getDailyChallengeType?: () => unknown;
  isDailyChallengeCleared?: () => unknown;
  getCurrentWeeklyChallenge?: () => unknown;
  isWeeklySubCleared?: (subId: string, weekId?: string) => unknown;
  isWeeklyBeaten?: () => unknown;
  weeklyGiftClaimable?: (week: unknown) => unknown;
}

export interface WeeklySubInfo {
  id: string;
  optional: boolean;
  cleared: boolean;
  /** mechanics of the stage: its flags (e.g. trickRoom, delibird, deck, soulLink) */
  flags: string[];
  /** Pokédollar for the first clear, then for each repeat (null: none or presents) */
  reward: number | null;
  repeat: number | null;
}

export interface ChallengeInfo {
  daily: { type: string; done: boolean } | null;
  weekly: {
    id: string;
    seq: number;
    beaten: boolean;
    giftClaimable: boolean;
    giftAmount: number;
    subs: WeeklySubInfo[];
  } | null;
}

/** Keys of a stage that describe it, not its mechanics. */
const META = new Set([
  'id',
  'name',
  'tier',
  'portrait',
  'levelMult',
  'reward',
  'repeat',
  'optional',
  'desc',
  'presents',
  'starter',
]);

export function subFlags(sub: Record<string, unknown>): string[] {
  return Object.keys(sub).filter((k) => !META.has(k) && !!sub[k]);
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function attempt<T>(f: () => T, fallback: T): T {
  try {
    return f();
  } catch (e) {
    noteError('bridge:challengeInfo', e);
    return fallback;
  }
}

export function readChallengeInfo(g: GameGlobals): ChallengeInfo {
  const daily = attempt(() => {
    if (!g.getDailyChallengeType) return null;
    const type = g.getDailyChallengeType();
    if (typeof type !== 'string' || !type) return null;
    return { type, done: !!g.isDailyChallengeCleared?.() };
  }, null);
  const weekly = attempt(() => {
    const w = g.getCurrentWeeklyChallenge?.() as Record<string, unknown> | null | undefined;
    if (!w || typeof w !== 'object' || typeof w.id !== 'string' || !Array.isArray(w.subs)) return null;
    const gift = (w.gift ?? null) as { amount?: unknown } | null;
    return {
      id: w.id,
      seq: num(w.seq) ?? 0,
      beaten: !!g.isWeeklyBeaten?.(),
      giftClaimable: !!g.weeklyGiftClaimable?.(w),
      giftAmount: num(gift?.amount) ?? 0,
      subs: (w.subs as Record<string, unknown>[])
        .filter((s) => s && typeof s.id === 'string')
        .map((s) => ({
          id: s.id as string,
          optional: !!s.optional,
          cleared: !!g.isWeeklySubCleared?.(s.id as string),
          flags: subFlags(s),
          reward: num(s.reward),
          repeat: num(s.repeat),
        })),
    };
  }, null);
  return { daily, weekly };
}
