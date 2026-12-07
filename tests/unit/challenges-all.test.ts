// Änderung 30 (D-078): all challenge kinds. Real snapshots from 2026-12-07 (v3.9, bundle 8c80af04e4): Delibird's
// Delivery weekly (gift screen with options, type pick, bird pick), the weekly stage picker and the endless menu.
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { detectScreen } from '../../src/core/screens/detector';
import { decide, newMemory } from '../../src/core/strategy/engine';
import type { GameState } from '../../src/core/types';
import { loadFixture } from './helpers';

const gs = (doc: Document, extra: Partial<GameState> = {}): GameState => ({
  screen: detectScreen(doc),
  run: null,
  version: '3.9',
  settings: null,
  bridge: true,
  ...extra,
});

describe('screens of all challenges (R-271, R-274)', () => {
  it('detects the gift screen in all three phases and the endless menu', () => {
    for (const f of ['gift-options', 'gift-types', 'gift-birds'])
      expect(detectScreen(loadFixture(f)).kind).toBe('gift');
    expect(detectScreen(loadFixture('endless-menu')).kind).toBe('endless-menu');
    expect(detectScreen(loadFixture('weekly-delibird')).kind).toBe('challenge-level');
    expect(detectScreen(loadFixture('chal-select-dec')).kind).toBe('challenge-select');
  });

  it('never plays the endless mode: the endless menu pauses with a reason (D-078)', () => {
    const doc = loadFixture('endless-menu');
    const d = decide(gs(doc), doc, { ...DEFAULT_SETTINGS }, newMemory());
    expect(d).toMatchObject({ kind: 'pause', cause: 'unsupported' });
    expect(d.why).toMatch(/endless mode is never played automatically/);
  });
});

import { chooseWeeklySub, readWeeklySubs } from '../../src/core/strategy/weekly';
import type { ChallengeInfo } from '../../src/core/bridge/challenge-info';

describe('weekly stage (R-270)', () => {
  const week = (flags: string[], cleared = false): NonNullable<ChallengeInfo['weekly']> => ({
    id: 'w',
    seq: 1,
    beaten: false,
    giftClaimable: true,
    giftAmount: 500,
    subs: [{ id: 'delivery', optional: false, cleared, flags, reward: null, repeat: null }],
  });

  it('reads the stages of the weekly screen, never the gift button', () => {
    const doc = loadFixture('weekly-delibird');
    expect(readWeeklySubs(doc)).toEqual([{ id: 'delivery', done: false }]);
    expect(doc.querySelector('.weekly-gift-btn')).not.toBeNull();
  });

  it('the planned stage, else the first open supported one, else a repeat; unsupported pauses when chosen by hand', () => {
    const subs = [
      { id: 'a', done: true },
      { id: 'b', done: false },
    ];
    expect(chooseWeeklySub(subs, null, 'a', false).sub).toBe('a');
    expect(chooseWeeklySub(subs, null, null, true).sub).toBe('b');
    expect(chooseWeeklySub([{ id: 'a', done: true }], null, null, true)).toMatchObject({ sub: 'a' });
    expect(chooseWeeklySub([{ id: 'a', done: true }], null, null, true).why).toMatch(/repeat/);
    expect(chooseWeeklySub([{ id: 'delivery', done: false }], week(['delibird']), null, true).sub).toBe('delivery');
    expect(chooseWeeklySub([{ id: 'delivery', done: false }], week(['deck']), null, true)).toMatchObject({
      sub: null,
      unsupported: true,
    });
  });

  it('the engine clicks the stage on the weekly screen (Delibird), and pauses for an unsupported week', () => {
    const doc = loadFixture('weekly-delibird');
    const s = { ...DEFAULT_SETTINGS, chalKind: 'weekly' as const };
    const d = decide(gs(doc, { challengeInfo: { daily: null, weekly: week(['delibird']) } }), doc, s, newMemory());
    expect(d).toMatchObject({ kind: 'click', selector: '#weekly-select .weekly-sub[data-sub="delivery"]' });
    const p = decide(gs(doc, { challengeInfo: { daily: null, weekly: week(['soulLink']) } }), doc, s, newMemory());
    expect(p).toMatchObject({ kind: 'pause', cause: 'unsupported' });
    expect(p.why).toMatch(/soulLink/);
  });
});
