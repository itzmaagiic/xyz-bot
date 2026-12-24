// R-109 (D-091): a reload while the bot plays (Safari reloads tabs it put to sleep, the player hits F5) – the bot
// plays on by itself; a pause, a long time away or a reload loop stops that
import { describe, expect, it, vi } from 'vitest';
import { BotController } from '../../src/core/bot';
import { resumeAfterReload, RUNNING_KEY } from '../../src/core/resume';
import { DEFAULT_SETTINGS, SETTINGS_KEY } from '../../src/core/settings';
import type { Platform } from '../../src/platform/types';
import { loadFixture } from './helpers';

const MIN = 60_000;

describe('resume after reload (D-091)', () => {
  it('plays on when the bot ran until a moment ago', () => {
    expect(resumeAfterReload({ at: 1000, resumes: [] }, 1000 + 2 * MIN, true)).toEqual({ resume: true, why: null });
  });
  it('not after a pause (nothing stored), not when the setting is off', () => {
    expect(resumeAfterReload(null, 5000, true).resume).toBe(false);
    expect(resumeAfterReload({ at: 1000, resumes: [] }, 2000, false).resume).toBe(false);
  });
  it('not after a long time away – the player decides again', () => {
    expect(resumeAfterReload({ at: 0, resumes: [] }, 16 * MIN, true).resume).toBe(false);
  });
  it('a reload loop (3 resumes in 10 min) stops with a reason', () => {
    const now = 20 * MIN;
    const r = resumeAfterReload({ at: now - MIN, resumes: [now - 9 * MIN, now - 5 * MIN, now - MIN] }, now, true);
    expect(r.resume).toBe(false);
    expect(r.why).toMatch(/reload/);
  });
});

describe('bot → resume after reload (D-091)', () => {
  function platform(store: Map<string, unknown>): Platform {
    return {
      name: 'userscript',
      storage: {
        get: async <T>(k: string) => store.get(k) as T | undefined,
        set: async (k: string, v: unknown) => void store.set(k, JSON.parse(JSON.stringify(v))),
      },
      copyText: async () => true,
      notify: async () => false,
      registerShortcuts: () => undefined,
      ensureBridge: async () => false,
    };
  }
  function bot(store: Map<string, unknown>) {
    const b = new BotController(platform(store), null, loadFixture('map'));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn(b as any, 'loop').mockImplementation(async () => undefined);
    return b;
  }

  it('▶ marks the bot as running, a pause clears the mark', async () => {
    const store = new Map<string, unknown>([[SETTINGS_KEY, { ...DEFAULT_SETTINGS, actionDelayMs: 0 }]]);
    const b = bot(store);
    await b.init();
    b.start();
    await vi.waitFor(() => expect(store.get(RUNNING_KEY)).toMatchObject({ resumes: [] }));
    b.pause('paused by user');
    await vi.waitFor(() => expect(store.get(RUNNING_KEY)).toBeNull());
  });

  it('after a reload with the mark the bot starts by itself and notes the resume', async () => {
    const at = Date.now() - MIN;
    const store = new Map<string, unknown>([
      [SETTINGS_KEY, { ...DEFAULT_SETTINGS, actionDelayMs: 0 }],
      [RUNNING_KEY, { at, resumes: [] }],
    ]);
    const b = bot(store);
    await b.init();
    await vi.waitFor(() => expect(b.view.status).toBe('running'));
    expect((store.get(RUNNING_KEY) as { resumes: number[] }).resumes).toHaveLength(1);
  });

  it('a reload loop pauses with the reason instead of playing on', async () => {
    const now = Date.now();
    const store = new Map<string, unknown>([
      [SETTINGS_KEY, { ...DEFAULT_SETTINGS, actionDelayMs: 0 }],
      [RUNNING_KEY, { at: now - 1000, resumes: [now - 8 * MIN, now - 4 * MIN, now - 1000] }],
    ]);
    const b = bot(store);
    await b.init();
    await vi.waitFor(() => expect(b.view.status).toBe('paused'));
    expect(b.view.pauseKind).toBe('stalled');
    expect(store.get(RUNNING_KEY)).toBeNull();
  });
});
