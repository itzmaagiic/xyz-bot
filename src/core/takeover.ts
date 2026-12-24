/**
 * R-214, D-087: the bot only plays runs it started itself or that the player handed over with ▶. A run is known by
 * a hash of its run seed (`state.runSeed`, read in the page); the seed itself never leaves the page (R-239).
 */
import type { RunMode, ScreenKind } from './types';

/** the bot's own key, never the game's */
export const OWN_RUNS_KEY = 'pkbot.ownRuns';
const KEEP = 30;

/** screens on which a click of the bot starts a new run: the next unknown run is its own */
export const START_SCREENS: readonly ScreenKind[] = [
  'starter',
  'challenge-select',
  'challenge-level',
  'region-select',
  'tower-select',
  'trainer',
];

/** screens that belong to a run in play – only there a foreign run is asked about */
const RUN_SCREENS: readonly ScreenKind[] = [
  'map',
  'battle',
  'catch',
  'item',
  'passive',
  'swap',
  'trade',
  'shiny',
  'badge',
  'elite-prep',
  'stat-buff',
  'gift',
];

/** FNV-1a of the run seed: the same run gives the same key, and the key does not give the seed away */
export function runKey(seed: unknown): string | null {
  if (typeof seed !== 'number' && typeof seed !== 'string') return null;
  const s = String(seed);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `r${h.toString(16).padStart(8, '0')}`;
}

export function takeoverCheck(
  screen: ScreenKind,
  run: { key?: string | null; mode: RunMode } | null,
  own: readonly string[],
  startPending: boolean,
): 'none' | 'own' | 'adopt' | 'ask' {
  if (!run?.key || run.mode === 'none' || !RUN_SCREENS.includes(screen)) return 'none';
  if (own.includes(run.key)) return 'own';
  return startPending ? 'adopt' : 'ask';
}

export function adoptRun(own: readonly string[], key: string): string[] {
  return [...own.filter((k) => k !== key), key].slice(-KEEP);
}

export function normalizeOwnRuns(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string').slice(-KEEP) : [];
}
