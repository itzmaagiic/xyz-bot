/**
 * Pause reasons that mean "something went wrong" (R-082, R-190, D-027: 0 hangs).
 * Wanted pauses – by the user, a stop condition, an unknown screen with a message – are not error pauses.
 * The bot builds its error reasons with errorPause(); the live E2E test fails on isErrorPause().
 */
const PREFIX = {
  failing: 'action keeps failing',
  internal: 'internal error',
  blocked: 'blocked',
  stalled: 'stalled',
} as const;

export type ErrorPauseKind = keyof typeof PREFIX;

/**
 * Typed pause (R-254, D-038): travels next to the display text (BotView.pauseKind, #pk-pause[data-kind]) so the live
 * verdict never depends on translatable text.
 * - user: paused by the user · finished: a stop condition (run finished) · config: the bot settings do not fit the
 *   save (locked region, challenge not offered) · unsupported: a screen/dialog the bot does not automate yet
 * - errors: inconsistent (game data and DOM disagree), failing, internal, blocked, stalled
 */
export type PauseKind =
  | 'user'
  | 'finished'
  | 'config'
  | 'unsupported'
  | 'inconsistent'
  /** R-214, D-087: a run the bot did not start – ▶ hands it over */
  | 'takeover'
  /** R-229, D-090: another bot (other tab, or extension and userscript at once) plays this save */
  | 'elsewhere'
  | ErrorPauseKind;

const ERROR_KINDS: readonly PauseKind[] = ['inconsistent', 'failing', 'internal', 'blocked', 'stalled'];

export function isErrorKind(kind: PauseKind | null | undefined): boolean {
  return !!kind && ERROR_KINDS.includes(kind);
}

export function errorPause(kind: ErrorPauseKind, detail: string): string {
  return `${PREFIX[kind]}: ${detail}`;
}

// optional leading "⏸ ": the overlay shows the reason with that symbol (#pk-pause), the live test reads it there
const ERROR_RE = new RegExp(`^(?:⏸\\s*)?(${Object.values(PREFIX).join('|')}): `);

export function isErrorPause(reason: string | null | undefined): boolean {
  return !!reason && ERROR_RE.test(reason);
}

/** German headline for a pause, by its kind (R-254): problems say so, wanted pauses don't */
export function pauseHeadline(kind: PauseKind | null): string {
  switch (kind) {
    case 'user':
      return 'Du hast selbst gewählt'; // R-213: a 'user' pause with a reason comes from the player's own choice
    case 'finished':
      return 'Run beendet';
    case 'config':
      return 'Einstellung passt nicht zum Spielstand';
    case 'unsupported':
      return 'Unbekannter Bildschirm';
    case 'takeover':
      return 'Fremder Run';
    case 'elsewhere':
      return 'Der Bot läuft schon woanders';
    case null:
      return 'Pausiert';
    default:
      return 'Der Bot hat angehalten';
  }
}

/** D-079: what the user does next after a stop – one plain sentence, null when nothing is to do */
export function pauseAction(kind: PauseKind | null): string | null {
  switch (kind) {
    case 'user':
      return 'Mit ▶ übernimmt der Bot wieder.';
    case 'unsupported':
      return 'Einmal selbst weiter, dann ▶.';
    case 'takeover':
      return 'Mit ▶ übernimmt der Bot ihn, sonst spiel selbst weiter.';
    case 'elsewhere':
      return 'Halte ihn im anderen Tab an oder schließ den Tab, dann ▶.';
    case 'config':
      return 'Prüf die Einstellungen, dann ▶.';
    case 'failing':
      return 'Mach diesen Schritt einmal selbst, dann ▶.';
    case 'stalled':
      return 'Prüf, ob das Spiel noch reagiert, dann ▶.';
    case 'blocked':
      return 'Das macht der Bot nie allein. Mach es selbst oder lass es, dann ▶.';
    case 'inconsistent':
    case 'internal':
      return 'Tipp auf ▶. Kommt es wieder: Log kopieren (Mehr).';
    default:
      return null;
  }
}

/** the pause in one plain German sentence pair: what happened and what to do (notification, R-101) */
export function pauseMessage(kind: PauseKind | null): string {
  const todo = pauseAction(kind);
  return todo ? `${pauseHeadline(kind)}. ${todo}` : pauseHeadline(kind);
}

/**
 * UI review round 3: the stop in the bar – what happened and what to do in at most 48 characters, so it fits in two
 * lines and the bar keeps its height (Start/Pause does not move). The sheet and notifications keep the long form.
 */
export function pauseShort(kind: PauseKind | null): string {
  switch (kind) {
    case 'user':
      return 'Du hast übernommen. Mit ▶ spielt der Bot weiter.';
    case 'unsupported':
      return 'Unbekannter Bildschirm: selbst weiter, dann ▶.';
    case 'takeover':
      return 'Fremder Run. ▶ übernimmt, sonst spiel selbst.';
    case 'elsewhere':
      return 'Läuft in anderem Tab. Dort anhalten, dann ▶.';
    case 'config':
      return 'Einstellung passt nicht. Prüf sie, dann ▶.';
    case 'failing':
      return 'Klick klappt nicht. Einmal selbst, dann ▶.';
    case 'stalled':
      return 'Keine Reaktion. Prüf das Spiel, dann ▶.';
    case 'blocked':
      return 'Gesperrt. Selbst machen oder lassen, dann ▶.';
    case 'inconsistent':
    case 'internal':
      return 'Fehler im Bot. ▶ versucht es neu.';
    default:
      return pauseHeadline(kind);
  }
}
