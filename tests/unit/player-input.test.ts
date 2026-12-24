/** D-082: only the player's own input counts (trusted, outside the bot's overlay) – the bot's clicks never do. */
import { describe, expect, it } from 'vitest';
import { BotController } from '../../src/core/bot';
import { isPlayerChoice, isPlayerInput } from '../../src/core/player-input';
import { pauseMessage } from '../../src/core/pause-reason';
import type { Platform } from '../../src/platform/types';
import { loadFixture } from './helpers';

describe('player input (D-082)', () => {
  const host = { id: 'pkbot-root' } as unknown as Element;
  const ev = (isTrusted: boolean, path: unknown[]) => ({ isTrusted, composedPath: () => path }) as unknown as Event;
  it('a trusted touch on the game counts, the bot (untrusted) and the overlay do not', () => {
    expect(isPlayerInput(ev(true, [{}, {}]), host)).toBe(true);
    expect(isPlayerInput(ev(false, [{}]), host)).toBe(false);
    expect(isPlayerInput(ev(true, [{}, host, {}]), host)).toBe(false);
    expect(isPlayerInput(ev(true, [{}]), null)).toBe(true);
  });
});

describe('player choice (R-213, D-083)', () => {
  it('a choice in the game counts; menus, notices, the nav icons and empty space do not', () => {
    const title = loadFixture('title');
    expect(isPlayerChoice(title.getElementById('btn-challenges-run')!)).toBe(true);
    expect(isPlayerChoice(title.body)).toBe(false);
    const map = loadFixture('map');
    expect(isPlayerChoice(map.querySelector('.map-node')!)).toBe(true);
    const mega = loadFixture('title-mega-menu');
    expect(isPlayerChoice(mega.getElementById('btn-mega-nav')!)).toBe(false); // opens a menu: the bot waits (D-082)
    expect(isPlayerChoice(mega.querySelector('#mega-stones-modal .mega-card')!)).toBe(false);
    expect(isPlayerChoice(mega.querySelector('#mega-stones-modal .btn-icon-close')!)).toBe(false);
    const menu = loadFixture('title-app-menu');
    expect(isPlayerChoice(menu.querySelector('#app-menu-modal .app-menu-modal-item')!)).toBe(false);
    const notice = loadFixture('title-uwr-refund');
    expect(isPlayerChoice(notice.querySelector('#uwr-overlay .uwr-back')!)).toBe(false);
  });

  it('the bot pauses when the player chooses while it runs, and only then', () => {
    const doc = loadFixture('map');
    const platform: Platform = {
      name: 'userscript',
      storage: { get: async () => undefined, set: async () => undefined },
      copyText: async () => true,
      notify: async () => false,
      registerShortcuts: () => undefined,
      ensureBridge: async () => false,
    };
    const b = new BotController(platform, null, doc);
    b.playerClicked(doc.querySelector('.map-node')!); // idle: nothing happens
    expect(b.view.status).toBe('idle');
    b.view.status = 'running';
    b.playerClicked(doc.body);
    expect(b.view.status).toBe('running');
    b.playerClicked(doc.querySelector('.map-node')!);
    expect(b.view.status).toBe('paused');
    expect(b.view.pauseKind).toBe('user');
    expect(b.view.pauseReason).toMatch(/selbst/);
    expect(pauseMessage('user')).toBe('Du hast selbst gewählt. Mit ▶ übernimmt der Bot wieder.');
  });
});
