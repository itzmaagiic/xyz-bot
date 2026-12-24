import { describe, expect, it } from 'vitest';
import { adoptRun, runKey, takeoverCheck } from '../../src/core/takeover';
import { pauseMessage } from '../../src/core/pause-reason';

// R-214, D-087: a run the bot did not start is only taken over after the player confirms with ▶
describe('foreign run (R-214)', () => {
  const run = (key: string | null) => ({ key, mode: 'challenge' as const });

  it('the run key is a hash of the run seed, never the seed itself', () => {
    expect(runKey(316525382)).toMatch(/^r[0-9a-f]{8}$/);
    expect(runKey(316525382)).not.toContain('316525382');
    expect(runKey(316525382)).toBe(runKey(316525382));
    expect(runKey(1)).not.toBe(runKey(2));
    expect(runKey(undefined)).toBeNull();
  });

  it('asks on a run screen of a foreign run; its own runs and new starts play on', () => {
    expect(takeoverCheck('map', run('rA'), [], false)).toBe('ask');
    expect(takeoverCheck('battle', run('rA'), ['rA'], false)).toBe('own');
    expect(takeoverCheck('map', run('rB'), ['rA'], true)).toBe('adopt'); // the bot just started it
    expect(takeoverCheck('title', run('rA'), [], false)).toBe('none'); // the title shows no run to play
    expect(takeoverCheck('map', run(null), [], false)).toBe('none'); // no key (no bridge): cannot tell
    expect(takeoverCheck('map', null, [], false)).toBe('none');
    expect(takeoverCheck('map', { key: 'rA', mode: 'none' }, [], false)).toBe('none');
  });

  it('keeps the newest own runs, without duplicates', () => {
    let own: string[] = [];
    for (let i = 0; i < 40; i++) own = adoptRun(own, `r${i}`);
    own = adoptRun(own, 'r39');
    expect(own).toHaveLength(30);
    expect(own[29]).toBe('r39');
    expect(own[0]).toBe('r10');
  });

  it('says what to do', () => {
    expect(pauseMessage('takeover')).toBe('Fremder Run. Mit ▶ übernimmt der Bot ihn, sonst spiel selbst weiter.');
  });
});

// the bot as a whole: asks on a foreign run, ▶ hands it over, its own new runs play on
import { vi } from 'vitest';
import type { Actor } from '../../src/core/actions/actor';
import { BotController } from '../../src/core/bot';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import type { RunState } from '../../src/core/types';
import type { Platform } from '../../src/platform/types';
import { loadFixture } from './helpers';

describe('bot → foreign run (R-214)', () => {
  function setup(key: string) {
    const store = new Map<string, unknown>();
    const platform: Platform = {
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
    const doc = loadFixture('map');
    const b = new BotController(platform, null, doc);
    b.view.settings = { ...DEFAULT_SETTINGS, mode: 'challenge', actionDelayMs: 0 };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const internals = b as any;
    const run: Partial<RunState> = { key, mode: 'challenge', team: [], items: [], bag: [], badges: 0, currentMap: 1 };
    const read = internals.reader.read.bind(internals.reader);
    vi.spyOn(internals.reader, 'read').mockImplementation(async () => ({ ...(await read()), run }));
    const clicks = vi.spyOn(internals.actor as Actor, 'click').mockImplementation(async () => true);
    return { b, store, clicks, internals };
  }

  it('pauses before playing a run it did not start, and plays it after ▶', async () => {
    const { b, store, clicks } = setup('rForeign');
    b.view.status = 'running';
    await b.tick();
    expect(b.view.status).toBe('paused');
    expect(b.view.pauseKind).toBe('takeover');
    expect(clicks).not.toHaveBeenCalled();
    b.start(); // ▶ on the question = hand the run over
    await vi.waitFor(() => expect(store.get('pkbot.ownRuns')).toEqual(['rForeign']));
    b.pause();
    expect(b.view.pauseKind).not.toBe('takeover');
  });

  it('a run the bot started itself (a click on a start screen before) is its own without asking', async () => {
    const { b, store, internals } = setup('rNew');
    internals.startPending = true;
    b.view.status = 'running';
    await b.tick();
    expect(store.get('pkbot.ownRuns')).toEqual(['rNew']);
    expect(b.view.pauseKind).not.toBe('takeover');
  });
});
