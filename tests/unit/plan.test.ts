// Änderung 30 (D-078, R-272): the plan "Automatisch (alle)" – open daily first, then open weekly stages, then the arena.
import { describe, expect, it } from 'vitest';
import type { ChallengeInfo } from '../../src/core/bridge/challenge-info';
import {
  DAILY_MAX_TRIES,
  WEEKLY_MAX_TRIES,
  localDay,
  nextChallenge,
  normalizePlanTries,
  notePlanStart,
  weeklySupported,
} from '../../src/core/strategy/plan';

const info = (over: Partial<ChallengeInfo> = {}): ChallengeInfo => ({
  daily: { type: 'Grass', done: false },
  weekly: {
    id: 'trick-room',
    seq: 25,
    beaten: false,
    giftClaimable: false,
    giftAmount: 0,
    subs: [
      { id: 'trickroom', optional: false, cleared: false, flags: ['trickRoom'], reward: 2000, repeat: 500 },
      { id: 'tr-hard', optional: false, cleared: false, flags: ['trickRoom'], reward: 5000, repeat: 1000 },
      { id: 'tr-x', optional: true, cleared: false, flags: ['trickRoom'], reward: 9000, repeat: 1000 },
    ],
  },
  ...over,
});
const dom = { dailyOffered: true, dailyDone: false, weeklyOffered: true };
const fresh = normalizePlanTries(null, '2026-12-07', 'trick-room');

describe('plan "auto" (R-272)', () => {
  it('daily first, then the open required weekly stages in order, then the arena', () => {
    expect(nextChallenge(info(), dom, fresh)).toMatchObject({ kind: 'daily' });
    expect(nextChallenge(info(), dom, fresh).why).toMatch(/daily challenge Grass.*2,000/);
    const dailyDone = { ...dom, dailyDone: true };
    expect(nextChallenge(info(), dailyDone, fresh)).toMatchObject({ kind: 'weekly', sub: 'trickroom' });
    const w = info();
    w.weekly!.subs[0]!.cleared = true;
    expect(nextChallenge(w, dailyDone, fresh)).toMatchObject({ kind: 'weekly', sub: 'tr-hard' });
    w.weekly!.subs[1]!.cleared = true; // the optional stage is never planned
    expect(nextChallenge(w, dailyDone, fresh)).toMatchObject({ kind: 'arena' });
    expect(nextChallenge({ ...info(), daily: { type: 'Grass', done: true } }, dom, fresh).kind).toBe('weekly');
  });

  it(`at most ${DAILY_MAX_TRIES} daily and ${WEEKLY_MAX_TRIES} tries per weekly stage, then the next thing`, () => {
    let t = fresh;
    for (let i = 0; i < DAILY_MAX_TRIES; i++) t = notePlanStart(t, { kind: 'daily', why: '' });
    expect(t.daily).toBe(3);
    expect(nextChallenge(info(), dom, t)).toMatchObject({ kind: 'weekly', sub: 'trickroom' });
    for (let i = 0; i < WEEKLY_MAX_TRIES; i++) t = notePlanStart(t, { kind: 'weekly', sub: 'trickroom', why: '' });
    expect(nextChallenge(info(), dom, t)).toMatchObject({ kind: 'weekly', sub: 'tr-hard' });
    expect(notePlanStart(t, { kind: 'arena', why: '' })).toEqual(t);
  });

  it('a new day and a new week start from zero (Review Focus 1, 2)', () => {
    const t = notePlanStart(notePlanStart(fresh, { kind: 'daily', why: '' }), {
      kind: 'weekly',
      sub: 'trickroom',
      why: '',
    });
    expect(normalizePlanTries(t, '2026-12-07', 'trick-room')).toEqual(t);
    expect(normalizePlanTries(t, '2026-12-08', 'trick-room')).toMatchObject({
      day: '2026-12-08',
      daily: 0,
      subs: { trickroom: 1 },
    });
    expect(normalizePlanTries(t, '2026-12-07', 'unova-abilities')).toMatchObject({
      daily: 1,
      week: 'unova-abilities',
      subs: {},
    });
    expect(normalizePlanTries(t, '2026-12-07', null)).toEqual(t); // week unknown (no bridge): keep
    expect(normalizePlanTries({ day: 5, subs: 'x' }, '2026-12-07', null)).toEqual({
      day: '2026-12-07',
      daily: 0,
      week: null,
      subs: {},
    });
    expect(localDay(new Date(2026, 11, 7, 23, 59).getTime())).toBe('2026-12-07');
  });

  it('without the bridge the daily goes by the DOM and the weekly is skipped (Review Focus 3)', () => {
    expect(nextChallenge(null, dom, fresh)).toMatchObject({ kind: 'daily' });
    expect(nextChallenge(null, { ...dom, dailyDone: true }, fresh)).toMatchObject({ kind: 'arena' });
    expect(nextChallenge(info(), { ...dom, dailyOffered: false, weeklyOffered: false }, fresh).kind).toBe('arena');
  });

  it('co-op and deck weeks are not supported and skipped', () => {
    expect(
      weeklySupported({ id: 'a', optional: false, cleared: false, flags: ['trickRoom'], reward: 1, repeat: 1 }),
    ).toBe(true);
    expect(
      weeklySupported({ id: 'a', optional: false, cleared: false, flags: ['delibird'], reward: null, repeat: null }),
    ).toBe(true);
    for (const f of ['soulLink', 'slParallel', 'slPartner', 'slSolo', 'deck', 'spEndless'])
      expect(weeklySupported({ id: 'a', optional: false, cleared: false, flags: [f], reward: 1, repeat: 1 })).toBe(
        false,
      );
    const deck = info();
    deck.weekly!.subs = [
      { id: 'deck', optional: false, cleared: false, flags: ['deck', 'deckPressure'], reward: 5000, repeat: 2000 },
    ];
    expect(nextChallenge(deck, { ...dom, dailyDone: true }, fresh)).toMatchObject({ kind: 'arena' });
    expect(nextChallenge(deck, { ...dom, dailyDone: true }, fresh).why).toMatch(/not supported/);
  });

  it('a beaten week is not planned', () => {
    const w = info();
    w.weekly!.beaten = true;
    expect(nextChallenge(w, { ...dom, dailyDone: true }, fresh).kind).toBe('arena');
  });
});

import { vi, afterEach } from 'vitest';
import type { Actor } from '../../src/core/actions/actor';
import { BotController } from '../../src/core/bot';
import type { BridgeClient } from '../../src/core/bridge/client';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { detectScreen } from '../../src/core/screens/detector';
import { decide, newMemory } from '../../src/core/strategy/engine';
import type { GameState } from '../../src/core/types';
import type { Platform } from '../../src/platform/types';
import { loadFixture } from './helpers';

describe('engine and bot with the plan (R-272)', () => {
  afterEach(() => vi.restoreAllMocks());
  const s = { ...DEFAULT_SETTINGS, mode: 'challenge' as const };
  const gs = (doc: Document, extra: Partial<GameState> = {}): GameState => ({
    screen: detectScreen(doc),
    run: null,
    version: '3.9',
    settings: null,
    bridge: true,
    ...extra,
  });

  it('the challenge screen clicks the planned card, without a plan the arena', () => {
    const doc = loadFixture('chal-select-dec');
    expect(
      decide(gs(doc, { challengePlan: { kind: 'daily', why: 'plan: daily' } }), doc, s, newMemory()),
    ).toMatchObject({
      kind: 'click',
      selector: '#chal-daily',
      why: 'plan: daily',
    });
    expect(
      decide(gs(doc, { challengePlan: { kind: 'weekly', sub: 'delivery', why: 'w' } }), doc, s, newMemory()),
    ).toMatchObject({ selector: '#chal-weekly' });
    expect(decide(gs(doc), doc, s, newMemory())).toMatchObject({ selector: '#chal-intro' });
    expect(decide(gs(doc), doc, { ...s, chalKind: 'daily' }, newMemory())).toMatchObject({ selector: '#chal-daily' });
  });

  it('the bot plans with the bridge data and counts a daily try once the run began, a repeated click once', async () => {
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
    const bridge = {
      request: async (cmd: string) => {
        if (cmd === 'challengeInfo') return info();
        throw new Error('no snapshot in this test');
      },
    } as unknown as BridgeClient;
    const doc = loadFixture('chal-select-dec');
    const b = new BotController(platform, bridge, doc);
    b.view.settings = { ...DEFAULT_SETTINGS, mode: 'challenge', actionDelayMs: 0 };
    b.view.status = 'running';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const internals = b as any;
    const click = vi.spyOn(internals.actor as Actor, 'click');
    click.mockImplementation(async () => false); // the first click has no effect
    await b.tick();
    expect(b.view.lastDecision).toMatch(/daily challenge Grass/);
    click.mockImplementation(async (el: Element) => (el.remove(), true));
    doc.documentElement.innerHTML = loadFixture('chal-select-dec').documentElement.innerHTML;
    await b.tick(); // repeated and done
    expect(store.get('pkbot.challengePlan')).toBeUndefined(); // not started yet
    doc.documentElement.innerHTML = loadFixture('chal-relic-0').documentElement.innerHTML;
    await b.tick(); // the start relic: the daily run began
    expect(store.get('pkbot.challengePlan')).toMatchObject({ daily: 1, week: 'trick-room' });
    doc.documentElement.innerHTML = loadFixture('chal-relic-0').documentElement.innerHTML;
    await b.tick(); // the next screen of the same run counts nothing
    expect(store.get('pkbot.challengePlan')).toMatchObject({ daily: 1 });
  });
});

import { planLine } from '../../src/core/strategy/plan';

describe('overlay line "Heute" (R-273)', () => {
  it('daily with type and reward, the week, then the arena; the gift as a second line', () => {
    const d = { dailyOffered: true, dailyDone: false, weeklyOffered: true };
    const del: ChallengeInfo = {
      daily: { type: 'Grass', done: false },
      weekly: {
        id: 'delibird-delivery',
        seq: 26,
        beaten: false,
        giftClaimable: true,
        giftAmount: 500,
        subs: [{ id: 'delivery', optional: false, cleared: false, flags: ['delibird'], reward: null, repeat: null }],
      },
    };
    expect(planLine(del, d)).toEqual({
      line: 'Tages-Challenge Pflanze (+2.000 ₽) · Woche 0/1 · dann Arena',
      gift: 500,
    });
    expect(planLine({ ...del, daily: { type: 'Dark', done: true } }, d).line).toBe(
      'Tages-Challenge erledigt · Woche 0/1 · dann Arena',
    );
    const deck = { ...del.weekly!, giftClaimable: false, subs: [{ ...del.weekly!.subs[0]!, flags: ['deck'] }] };
    expect(planLine({ ...del, weekly: deck }, d)).toEqual({
      line: 'Tages-Challenge Pflanze (+2.000 ₽) · Woche nicht unterstützt · dann Arena',
      gift: null,
    });
    expect(planLine(null, d)).toEqual({ line: 'Tages-Challenge offen · dann Arena', gift: null });
  });
});
