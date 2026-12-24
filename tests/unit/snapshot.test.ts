import { describe, expect, it } from 'vitest';
import { sanitizeSnapshot } from '../../src/core/log/snapshot';
import { loadFixture } from './helpers';

// R-215, D-088: an unknown screen leaves a cleaned DOM snapshot for a new fixture – never personal data (R-148)
describe('DOM snapshot of an unknown screen (R-215)', () => {
  function dirty() {
    const doc = loadFixture('title');
    doc.querySelectorAll('.run-menu-account-label').forEach((e) => (e.textContent = 'MaxMuster99'));
    doc.querySelector('[data-menu="account"]')!.setAttribute('title', 'Logged in as MaxMuster99');
    const p = doc.createElement('p');
    p.textContent = 'mail me: max.muster@example.org';
    p.setAttribute('data-x', 'tok_8f3a9c2e7b1d4f6a8c0e2b4d6f8a0c2e4b6d8f0a');
    doc.body.appendChild(p);
    const lb = doc.createElement('div');
    lb.className = 'weekly-leaderboard';
    lb.textContent = 'OtherPlayer42 · 12 wins';
    doc.body.appendChild(lb);
    const host = doc.createElement('div');
    host.id = 'pkbot-root';
    host.textContent = 'overlay text';
    doc.body.appendChild(host);
    const sc = doc.createElement('script');
    sc.textContent = 'var secret = 1;';
    doc.body.appendChild(sc);
    const inp = doc.createElement('input');
    inp.setAttribute('value', 'typed by the player');
    doc.body.appendChild(inp);
    return doc;
  }

  it('removes names, tokens, mail addresses, other players, the overlay, scripts and typed values', () => {
    const { html, redactions } = sanitizeSnapshot(dirty());
    for (const bad of [
      'MaxMuster99',
      'max.muster@example.org',
      'tok_8f3a9c2e7b1d4f6a8c0e2b4d6f8a0c2e4b6d8f0a',
      'OtherPlayer42',
      'overlay text',
      'var secret',
      'typed by the player',
    ])
      expect(html, bad).not.toContain(bad);
    expect(redactions).toBeGreaterThan(0);
  });

  it('keeps what a fixture needs: screens, ids, classes and buttons', () => {
    const doc = dirty();
    const { html } = sanitizeSnapshot(doc);
    expect(html).toContain('id="btn-challenges-run"');
    expect(html).toContain('class="screen');
    expect(html).toContain('data-menu="account"');
    // the live page itself is untouched
    expect(doc.querySelector('.run-menu-account-label')!.textContent).toBe('MaxMuster99');
    expect(doc.getElementById('pkbot-root')).not.toBeNull();
  });

  it('stays small', () => {
    const { html, truncated } = sanitizeSnapshot(loadFixture('map'), 20_000);
    expect(html.length).toBeLessThanOrEqual(20_000);
    expect(truncated).toBe(true);
  });
});

describe('the scrub keeps game markup (R-215)', () => {
  it('no fixture loses anything to the token rule', async () => {
    const { readdirSync } = await import('node:fs');
    const hit: string[] = [];
    for (const f of readdirSync('tests/fixtures/dom').filter((x) => x.endsWith('.html'))) {
      const { html } = sanitizeSnapshot(loadFixture(f.replace('.html', '')), 5_000_000);
      if (html.includes('[token]')) hit.push(f);
    }
    expect(hit).toEqual([]);
  }, 30_000); // every fixture once: slow under the full suite
});

import { BotController } from '../../src/core/bot';
import type { Platform } from '../../src/platform/types';

describe('bot → snapshot on an unknown screen (R-215)', () => {
  it('a pause for an unknown screen puts a cleaned copy into the run export; other pauses do not', () => {
    const platform: Platform = {
      name: 'userscript',
      storage: { get: async () => undefined, set: async () => undefined },
      copyText: async () => true,
      notify: async () => false,
      registerShortcuts: () => undefined,
      ensureBridge: async () => false,
    };
    const doc = loadFixture('title');
    doc.querySelectorAll('.run-menu-account-label').forEach((e) => (e.textContent = 'MaxMuster99'));
    const b = new BotController(platform, null, doc);
    b.view.status = 'running';
    b.pause('Pause', false, 'user');
    expect(b.runs.exportBundle().snapshots).toBeUndefined();
    b.view.status = 'running';
    b.pause('unknown screen "x"', false, 'unsupported');
    const snaps = b.runs.exportBundle().snapshots ?? [];
    expect(snaps).toHaveLength(1);
    expect(snaps[0]!.html).toContain('id="btn-challenges-run"');
    expect(snaps[0]!.html).not.toContain('MaxMuster99');
  });
});
