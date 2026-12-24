// R-108, R-229 (D-090): only one bot plays a save at a time – across tabs (Web Locks, per origin) and when the
// extension and the userscript are both installed (a claim on the page, both worlds share the DOM)
import { describe, expect, it, vi } from 'vitest';
import { BotController } from '../../src/core/bot';
import { claimPage, webRunLock } from '../../src/core/run-lock';
import { pauseMessage } from '../../src/core/pause-reason';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import type { Platform } from '../../src/platform/types';
import { loadFixture } from './helpers';

const platform: Platform = {
  name: 'userscript',
  storage: { get: async () => undefined, set: async () => undefined },
  copyText: async () => true,
  notify: async () => false,
  registerShortcuts: () => undefined,
  ensureBridge: async () => false,
};

/** a minimal Web Locks API: one holder per name, `ifAvailable` answers null when taken */
function fakeLocks() {
  const held = new Set<string>();
  return {
    held,
    request(name: string, opts: { ifAvailable?: boolean }, cb: (lock: { name: string } | null) => unknown) {
      if (held.has(name)) return Promise.resolve(cb(null));
      held.add(name);
      return Promise.resolve(cb({ name })).finally(() => held.delete(name));
    },
  };
}

describe('run lock (D-090)', () => {
  it('one holder per origin: the second tab gets no lock until the first lets go', async () => {
    const locks = fakeLocks();
    const a = webRunLock({ locks } as unknown as Navigator);
    const b = webRunLock({ locks } as unknown as Navigator);
    expect(await a.acquire()).toBe(true);
    expect(await a.acquire()).toBe(true); // the holder asks again: still its own
    expect(await b.acquire()).toBe(false);
    a.release();
    await vi.waitFor(() => expect(locks.held.size).toBe(0));
    expect(await b.acquire()).toBe(true);
  });

  it('a browser without Web Locks never blocks the bot', async () => {
    expect(await webRunLock({} as Navigator).acquire()).toBe(true);
    expect(await webRunLock(undefined).acquire()).toBe(true);
  });

  it('the page is claimed once: extension and userscript on one page give one bot', () => {
    const doc = loadFixture('title');
    expect(claimPage(doc, 'chrome')).toBeNull();
    expect(claimPage(doc, 'userscript')).toBe('chrome'); // the second one learns who runs
    expect(doc.documentElement.getAttribute('data-pkbot')).toBe('chrome');
  });

  it('says what to do', () => {
    expect(pauseMessage('elsewhere')).toBe(
      'Der Bot läuft schon woanders. Halte ihn im anderen Tab an oder schließ den Tab, dann ▶.',
    );
  });
});

describe('bot → run lock (D-090)', () => {
  function bot(lock: { acquire: () => Promise<boolean>; release: () => void }) {
    const b = new BotController(platform, null, loadFixture('title'));
    b.view.settings = { ...DEFAULT_SETTINGS, mode: 'challenge', actionDelayMs: 0 };
    b.runLock = lock;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn(b as any, 'loop').mockImplementation(async () => undefined);
    return b;
  }

  it('▶ without the lock: no play, a pause that says another bot plays', async () => {
    const b = bot({ acquire: async () => false, release: () => undefined });
    b.start();
    await vi.waitFor(() => expect(b.view.status).toBe('paused'));
    expect(b.view.pauseKind).toBe('elsewhere');
  });

  it('▶ with the lock plays; a pause lets the lock go for the other tab', async () => {
    const release = vi.fn();
    const b = bot({ acquire: async () => true, release });
    b.start();
    await vi.waitFor(() => expect(b.view.status).toBe('running'));
    b.pause('paused by user');
    expect(release).toHaveBeenCalledTimes(1);
  });
});

describe('app on a page another build owns (D-090)', () => {
  it('stays off quietly: no second overlay, no start failure', async () => {
    const { startApp, PageOwned, reportStartFailure } = await import('../../src/app');
    const doc = loadFixture('title');
    doc.documentElement.setAttribute('data-pkbot', 'chrome');
    const err = await startApp(platform as never, doc).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PageOwned);
    expect(doc.getElementById('pkbot-root')).toBeNull();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    reportStartFailure(err, doc);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
