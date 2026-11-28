// Fair play (v3.9 Ranked, D-054): the bot never plays against real players. It never opens Ranked, never clicks
// inside the embedded Ranked view, and pauses on a page where a Ranked run is open.
import { describe, expect, it } from 'vitest';
import { isForbiddenTarget } from '../../src/core/actions/guard';
import { snapshot } from '../../src/core/bridge/page-bridge';
import { detectScreen } from '../../src/core/screens/detector';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { rankedInDom } from '../../src/core/state/reader';
import { decide, newMemory } from '../../src/core/strategy/engine';
import type { GameState } from '../../src/core/types';
import { loadFixture } from './helpers';

const s = { ...DEFAULT_SETTINGS, mode: 'challenge' as const };

function titleWithRanked(): Document {
  const doc = loadFixture('title');
  // the v3.9 title card (pokelike.xyz, read 2026-11-28): <button id="btn-multiplayer" class="title-mode-card
  // title-mode-card--multiplayer"> … <span class="title-mode-card-action">Play Ranked</span></button>
  const btn = doc.createElement('button');
  btn.id = 'btn-multiplayer';
  btn.className = 'title-mode-card title-mode-card--multiplayer';
  btn.innerHTML =
    '<span class="title-mode-card-title">Multiplayer</span><span class="title-mode-card-action">Play Ranked</span>';
  doc.querySelector('#title-screen')?.appendChild(btn);
  return doc;
}

describe('the bot never opens Ranked (D-054)', () => {
  it('the Multiplayer/Ranked card and its children are forbidden click targets', () => {
    const doc = titleWithRanked();
    expect(isForbiddenTarget(doc.querySelector('#btn-multiplayer'))).not.toBeNull();
    expect(isForbiddenTarget(doc.querySelector('#btn-multiplayer .title-mode-card-action'))).not.toBeNull();
  });
  it('everything inside the embedded Ranked view is forbidden', () => {
    const doc = loadFixture('title');
    const embed = doc.createElement('div');
    embed.id = 'rk-embed';
    embed.className = 'rk-embed';
    embed.innerHTML = '<button class="rk-embed-close">x</button>';
    doc.body.appendChild(embed);
    expect(isForbiddenTarget(doc.querySelector('.rk-embed-close'))).not.toBeNull();
    const overlay = doc.createElement('div');
    overlay.id = 'ranked-match-overlay';
    overlay.innerHTML = '<button class="rmo-go">Go</button>';
    doc.body.appendChild(overlay);
    expect(isForbiddenTarget(doc.querySelector('.rmo-go'))).not.toBeNull();
  });
  it('the challenge card stays allowed', () => {
    const doc = titleWithRanked();
    const chal = doc.querySelector('#btn-challenges-run')!;
    expect(chal).toBeTruthy();
    // the fixture save had challenges still locked – unlock the card like a save after a story win
    chal.removeAttribute('disabled');
    chal.classList.remove('title-mode-card--locked');
    expect(isForbiddenTarget(chal)).toBeNull();
    const st: GameState = { screen: detectScreen(doc), run: null, version: '3.9', settings: null, bridge: true };
    expect(decide(st, doc, s, newMemory())).toMatchObject({ kind: 'click', selector: '#btn-challenges-run' });
  });
});

describe('a Ranked context makes the bot pause (D-054)', () => {
  it('rankedInDom sees the embedded view, its overlay and an embedded page', () => {
    const plain = loadFixture('title');
    expect(rankedInDom(plain)).toBe(false);
    const a = loadFixture('title');
    a.body.appendChild(Object.assign(a.createElement('div'), { id: 'rk-embed' }));
    expect(rankedInDom(a)).toBe(true);
    const b = loadFixture('map');
    b.body.appendChild(Object.assign(b.createElement('div'), { id: 'ranked-match-overlay' }));
    expect(rankedInDom(b)).toBe(true);
    const c = loadFixture('map');
    c.documentElement.classList.add('pk-embed');
    expect(rankedInDom(c)).toBe(true);
  });
  it('decide pauses before anything else and says why', () => {
    const doc = loadFixture('map');
    const st: GameState = {
      screen: detectScreen(doc),
      run: null,
      version: '3.9',
      settings: null,
      bridge: true,
      ranked: true,
    };
    const d = decide(st, doc, s, newMemory());
    expect(d).toMatchObject({ kind: 'pause', cause: 'unsupported' });
    expect((d as { why: string }).why).toMatch(/Ranked/);
  });
});

describe('the bridge reports the Ranked site and an active Ranked run (D-054)', () => {
  const g = globalThis as unknown as Record<string, unknown>;
  const clean = () => {
    delete g.PK_RANKED_SITE;
    delete g.pk;
  };
  it('a normal page is not Ranked', () => {
    clean();
    expect(snapshot(false).ranked).toBe(false);
  });
  it("the Ranked site flag (window.PK_RANKED_SITE, like the game's rankedSite())", () => {
    clean();
    g.PK_RANKED_SITE = true;
    expect(snapshot(false).ranked).toBe(true);
    clean();
  });
  it('an active Ranked run on this page (pk.active, like rankedOpenFromUrl())', () => {
    clean();
    g.pk = { active: true };
    expect(snapshot(false).ranked).toBe(true);
    g.pk = { active: false };
    expect(snapshot(false).ranked).toBe(false);
    clean();
  });
});
