/** Bot settings – identical for overlay, Chrome popup/options and userscript. */
export interface BotSettings {
  mode: 'story' | 'tower' | 'challenge';
  /**
   * which challenge to start from the challenge screen; 'auto' (D-078) = open daily first, then open weekly stages,
   * then the arena (ladder, mega farm)
   */
  chalKind: 'auto' | 'arena' | 'daily' | 'weekly';
  /** arena challenge badge level 0..7; null = the game's preselection (next badge to earn) */
  chalLevel: number | null;
  storyVariant: 'classic' | 'nuzlocke';
  /** 1 = Kanto … 6 = Kalos */
  region: number;
  trainer: 'boy' | 'girl';
  /** National dex id; null = strongest */
  preferredStarter: number | null;
  /** challenge starter from the PC (evolution-line root dex id); null = strongest by simulation score */
  chalStarter: number | null;
  /**
   * D-063: 'auto' = the carry comes from a line whose mega stone is still missing (fastest one), a stone id = that
   * stone, 'off' = the strongest carry regardless of stones. Only an MVP of a won challenge run counts for a stone.
   */
  megaGoal: string;
  resumeRuns: boolean;
  /** R-109, D-091: after a reload while the bot played, it plays on by itself */
  resumeAfterReload: boolean;
  /** after game over / champion: start the next run automatically */
  autoRestart: boolean;
  /** stop after this many finished runs (0 = unlimited) */
  maxRuns: number;
  /** base delay between actions in ms (randomised ±40 %) */
  actionDelayMs: number;
  /** R-095: seconds without any screen change (incl. battle progress) before the watchdog re-reads, then pauses */
  watchdogSec: number;
  takeShiny: boolean;
  /** reorder the team so the best matchup leads */
  reorderTeam: boolean;
  notifications: boolean;
  overlayCollapsed: boolean;
  /** D-079: where the overlay goes – 'auto' picks the place that covers the fewest game controls */
  overlayDock: 'auto' | 'bottom' | 'top';
  /** last game version the user acknowledged */
  knownGameVersion: string | null;
  /** D-078: version of the stored settings (2 = "auto" is the default challenge) */
  settingsVersion: number;
}

/** D-078: the current settings version; stored settings below it get the one-time switches */
export const SETTINGS_VERSION = 2;

/** The game version this build was checked against (D-094: 3.12). */
export const VERIFIED_GAME_VERSION = '3.12';

/**
 * R-077: the warning about an unknown game version – none for the version the player confirmed, and none for the
 * version this build was checked against (an update of the bot covers an update of the game the player confirmed
 * before, D-094).
 */
export function versionWarningText(version: string | null, known: string | null): string | null {
  if (!version || !known || version === known || version === VERIFIED_GAME_VERSION) return null;
  return `Andere Spielversion: ${version} (bisher ${known}). Der Bot spielt vorsichtig und hält beim ersten Fehler an.`;
}

export const DEFAULT_SETTINGS: BotSettings = {
  mode: 'challenge',
  chalKind: 'auto',
  chalLevel: null,
  storyVariant: 'classic',
  region: 1,
  trainer: 'boy',
  preferredStarter: null,
  chalStarter: null,
  megaGoal: 'auto',
  resumeRuns: true,
  resumeAfterReload: true,
  autoRestart: false,
  maxRuns: 0,
  actionDelayMs: 700,
  watchdogSec: 60,
  takeShiny: true,
  reorderTeam: true,
  notifications: true,
  overlayCollapsed: false,
  overlayDock: 'auto',
  // verified on 3.12 (2026-12-29: patch notes and bundle read, the weekly swap screen is handled, D-094);
  // 3.11 live on 2026-12-23 (v311/v311b, D-080)
  knownGameVersion: VERIFIED_GAME_VERSION,
  settingsVersion: SETTINGS_VERSION,
};

export const SETTINGS_KEY = 'pkbot.settings';

/** D-078: "auto" plays the arena like "arena" once the plan chose it (badge level screen, ladder, mega farm) */
export function arenaKind(k: BotSettings['chalKind']): boolean {
  return k === 'arena' || k === 'auto';
}

/** Defensive merge of persisted data with defaults (unknown keys dropped, wrong types replaced). */
export function normalizeSettings(raw: unknown): BotSettings {
  const out: BotSettings = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  const o = out as unknown as Record<string, unknown>;
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof BotSettings)[]) {
    const d = DEFAULT_SETTINGS[k];
    const v = r[k];
    if (v === undefined) continue;
    if (d === null ? v === null || typeof v === 'number' || typeof v === 'string' : typeof v === typeof d) o[k] = v;
  }
  // D-040 (user, 2026-11-27): only the challenge mode is played for now – story and tower code stay, but rest
  out.mode = 'challenge';
  if (!['auto', 'arena', 'daily', 'weekly'].includes(out.chalKind)) out.chalKind = 'auto';
  // D-078: "arena" was the default before version 2 – switch it once to the new default "auto"
  const stored = typeof r.settingsVersion === 'number' ? r.settingsVersion : 1;
  if (stored < 2 && out.chalKind === 'arena') out.chalKind = 'auto';
  out.settingsVersion = SETTINGS_VERSION;
  if (out.chalLevel !== null) out.chalLevel = Math.min(7, Math.max(0, Math.round(Number(out.chalLevel) || 0)));
  if (!['auto', 'bottom', 'top'].includes(out.overlayDock)) out.overlayDock = 'auto';
  if (out.storyVariant !== 'classic' && out.storyVariant !== 'nuzlocke') out.storyVariant = 'classic';
  if (out.chalStarter !== null) out.chalStarter = Math.round(Number(out.chalStarter)) || null;
  if (!/^[a-z0-9-]{1,40}$/.test(out.megaGoal)) out.megaGoal = 'auto';
  out.region = Math.min(6, Math.max(1, Math.round(out.region)));
  out.actionDelayMs = Math.min(5000, Math.max(150, Math.round(out.actionDelayMs)));
  out.watchdogSec = Math.min(600, Math.max(15, Math.round(out.watchdogSec)));
  out.maxRuns = Math.max(0, Math.round(out.maxRuns));
  return out;
}
