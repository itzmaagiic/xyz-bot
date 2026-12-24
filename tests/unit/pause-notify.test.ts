/** UI review round 2 (own finding): the pause notification speaks German and says what to do, never the log text. */
import { describe, expect, it } from 'vitest';
import { BotController } from '../../src/core/bot';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { pauseMessage } from '../../src/core/pause-reason';
import type { Platform } from '../../src/platform/types';
import { loadFixture } from './helpers';

describe('pause notification (R-101)', () => {
  it('title and text in plain German with the next step', async () => {
    const sent: [string, string][] = [];
    const platform: Platform = {
      name: 'userscript',
      storage: { get: async () => undefined, set: async () => undefined },
      copyText: async () => true,
      notify: async (t: string, b: string) => (sent.push([t, b]), true),
      registerShortcuts: () => undefined,
      ensureBridge: async () => false,
    };
    const b = new BotController(platform, null, loadFixture('title'));
    b.view.settings = { ...DEFAULT_SETTINGS, notifications: true };
    b.view.status = 'running';
    b.pause('unknown screen "none"', true, 'unsupported');
    await new Promise((r) => setTimeout(r, 0));
    expect(sent).toEqual([
      ['Pokelike-Bot hat angehalten', 'Unbekannter Bildschirm. Klick einmal selbst weiter, dann ▶.'],
    ]);
    expect(pauseMessage('finished')).toBe('Run beendet');
  });
});
