import { describe, expect, it } from 'vitest';
import {
  errorPause,
  isErrorKind,
  isErrorPause,
  pauseAction,
  pauseShort,
  pauseWord,
  type PauseKind,
} from '../../src/core/pause-reason';

describe('pause reasons (R-082, R-190)', () => {
  it.each(['action keeps failing: no effect after clicking #x', 'internal error: TypeError', 'blocked: reset'])(
    'error pause: %s',
    (r) => expect(isErrorPause(r)).toBe(true),
  );

  it.each([null, '', 'paused by user', 'run finished: champion', 'unknown screen: foo'])('wanted pause: %s', (r) =>
    expect(isErrorPause(r)).toBe(false),
  );

  it('recognises the reason as the overlay shows it (#pk-pause prefixes ⏸)', () => {
    expect(isErrorPause('⏸ action keeps failing: no effect after clicking #btn-auto-battle[0]')).toBe(true);
    expect(isErrorPause('⏸ paused by user')).toBe(false);
  });

  it('errorPause builds reasons that isErrorPause recognises', () => {
    expect(errorPause('failing', 'x')).toBe('action keeps failing: x');
    expect(errorPause('internal', 'y')).toBe('internal error: y');
    expect(errorPause('blocked', 'z')).toBe('blocked: z');
    for (const k of ['failing', 'internal', 'blocked'] as const) expect(isErrorPause(errorPause(k, 'd'))).toBe(true);
  });

  it('pause kinds: inconsistent, failing, internal, blocked and stalled are errors (R-254)', () => {
    const errors: PauseKind[] = ['inconsistent', 'failing', 'internal', 'blocked', 'stalled'];
    const wanted: PauseKind[] = ['user', 'finished', 'config', 'unsupported'];
    for (const k of errors) expect(isErrorKind(k)).toBe(true);
    for (const k of wanted) expect(isErrorKind(k)).toBe(false);
    expect(isErrorKind(null)).toBe(false);
  });
});

describe('pauseShort (UI review rounds 3 and 5)', () => {
  const kinds = [
    'user',
    'finished',
    'config',
    'unsupported',
    'inconsistent',
    'takeover',
    'elsewhere',
    'failing',
    'internal',
    'blocked',
    'stalled',
    null,
  ] as const;
  // round 5: at 16 px on the iPhone SE the bar line is 189 px wide; 48 characters needed three lines there.
  // Measured in Chromium: every text up to 40 characters below fits two lines (D-097).
  it('fits in two lines of the bar on the smallest phone (at most 40 characters) and ends with what to do', () => {
    for (const k of kinds) {
      const t = pauseShort(k);
      expect(t.length, `${k}: ${t}`).toBeLessThanOrEqual(40);
      if (pauseAction(k)) expect(t, String(k)).toMatch(/▶/);
    }
  });
});

describe('pauseWord (UI review round 5, D-097)', () => {
  it('one word of at most 10 characters for the pill, per kind; problems keep "Problem"', () => {
    const kinds = [
      'user',
      'finished',
      'config',
      'unsupported',
      'takeover',
      'elsewhere',
      'failing',
      'stalled',
      'blocked',
      null,
    ] as const;
    for (const k of kinds) expect(pauseWord(k).length, String(k)).toBeLessThanOrEqual(10);
    expect(pauseWord('unsupported')).toBe('Unbekannt');
    expect(pauseWord('stalled')).toBe('Hänger');
    expect(pauseWord('takeover')).toBe('Fremd-Run');
    expect(pauseWord(null)).toBe('Pausiert');
  });
});
