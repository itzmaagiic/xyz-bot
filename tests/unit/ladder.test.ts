// Änderung 28 (D-073): badge ladder for the mega tokens. The first clear of each badge level of the arena challenge
// pays a one-time reward (CHALLENGE_BADGES, v3.9); level 7 (data-level 6, Volcano Badge) pays 2 mega tokens, 5 MVP
// wins each for a stone of the player's choice. Farming a weak mega line brings about 1 to 3 MVP wins an hour
// (chal31), so 10 MVP wins in one go are worth climbing for – with the strongest carry, which won 71 % on level 3.
import { afterEach, describe, expect, it } from 'vitest';
import { FLAGS } from '../../src/core/flags';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import type { MegaProgress } from '../../src/core/strategy/challenge';
import { decide, newMemory } from '../../src/core/strategy/engine';
import {
  LADDER_MAX_ATTEMPTS,
  LADDER_TARGET,
  isLadderRun,
  ladderLevel,
  noteLadderStart,
  normalizeLadder,
  readGymPicks,
} from '../../src/core/strategy/ladder';
import type { GameState } from '../../src/core/types';
import { detectScreen } from '../../src/core/screens/detector';
import { loadFixture } from './helpers';

const open: MegaProgress = {
  bracelet: true,
  oras: false,
  weekend: false,
  stones: [{ id: 'tyranitarite', tier: 5, mvp: 0, owned: false, oras: false, line: [246, 247, 248] }],
};
const earnUpTo = (doc: Document, last: number) => {
  doc.querySelectorAll('.gym-pick').forEach((e) => {
    const lv = Number(e.getAttribute('data-level'));
    e.classList.remove('is-earned', 'is-locked', 'is-sel');
    if (lv <= last) e.classList.add('is-earned');
    else if (lv > last + 1) e.classList.add('is-locked');
    else e.classList.add('is-sel');
  });
};

describe('badge ladder (D-073)', () => {
  const keep = FLAGS.badgeLadder;
  afterEach(() => {
    FLAGS.badgeLadder = keep;
  });

  it('reads the badge level picks (save of 25.11.: levels 1 and 2 earned, 3 selected, 4 to 8 locked)', () => {
    const picks = readGymPicks(loadFixture('chal-level'));
    expect(picks).toHaveLength(8);
    expect(picks.filter((p) => p.earned).map((p) => p.level)).toEqual([0, 1]);
    expect(picks.find((p) => p.selected)?.level).toBe(2);
    expect(picks.filter((p) => p.locked).map((p) => p.level)).toEqual([3, 4, 5, 6, 7]);
    expect(LADDER_TARGET).toBe(6);
  });

  it('climbs to the lowest level not yet earned, up to the mega-token level', () => {
    const doc = loadFixture('chal-level');
    const l = ladderLevel(readGymPicks(doc), 'auto', open, null);
    expect(l.level).toBe(2);
    expect(l.why).toMatch(/badge ladder: level 3 .*2 mega tokens/);
    earnUpTo(doc, 5);
    expect(ladderLevel(readGymPicks(doc), 'auto', open, null).level).toBe(6);
    earnUpTo(doc, 6); // the tokens are claimed: farm again
    expect(ladderLevel(readGymPicks(doc), 'auto', open, null).level).toBeNull();
  });

  it('only for the mega goal: off, no bracelet, no open stone, no data or the switch off → no ladder', () => {
    const picks = readGymPicks(loadFixture('chal-level'));
    expect(ladderLevel(picks, 'off', open, null).level).toBeNull();
    expect(ladderLevel(picks, 'auto', { ...open, bracelet: false }, null).level).toBeNull();
    const owned = { ...open, stones: [{ ...open.stones[0]!, mvp: 5, owned: true }] };
    expect(ladderLevel(picks, 'auto', owned, null).level).toBeNull();
    expect(ladderLevel(picks, 'auto', null, null).level).toBeNull();
    expect(ladderLevel([], 'auto', open, null).level).toBeNull();
    FLAGS.badgeLadder = false;
    expect(ladderLevel(picks, 'auto', open, null).level).toBeNull();
  });

  it(`pauses after ${LADDER_MAX_ATTEMPTS} failed attempts on the same level, a new level starts fresh`, () => {
    const picks = readGymPicks(loadFixture('chal-level'));
    const l = ladderLevel(picks, 'auto', open, { level: 2, attempts: LADDER_MAX_ATTEMPTS });
    expect(l.level).toBeNull();
    expect(l.why).toMatch(/badge ladder paused: level 3 lost 12 times/);
    expect(ladderLevel(picks, 'auto', open, { level: 1, attempts: 30 }).level).toBe(2);
    expect(ladderLevel(picks, 'auto', open, { level: 2, attempts: 3 }).why).toMatch(/attempt 4/);
  });

  it('tells the overlay where the ladder stands: level, attempt, resting (R-269)', () => {
    const picks = readGymPicks(loadFixture('chal-level'));
    expect(ladderLevel(picks, 'auto', open, { level: 2, attempts: 3 })).toMatchObject({ next: 2, attempts: 3 });
    expect(ladderLevel(picks, 'auto', open, null)).toMatchObject({ next: 2, attempts: 0 });
    expect(ladderLevel(picks, 'auto', open, { level: 2, attempts: LADDER_MAX_ATTEMPTS })).toMatchObject({
      level: null,
      next: 2,
      attempts: LADDER_MAX_ATTEMPTS,
    });
    expect(ladderLevel(picks, 'off', open, null).next).toBeUndefined();
  });

  it('counts attempts per level', () => {
    expect(noteLadderStart(null, 2)).toEqual({ level: 2, attempts: 1 });
    expect(noteLadderStart({ level: 2, attempts: 1 }, 2)).toEqual({ level: 2, attempts: 2 });
    expect(noteLadderStart({ level: 2, attempts: 5 }, 3)).toEqual({ level: 3, attempts: 1 });
    expect(normalizeLadder({ level: 3, attempts: 4 })).toEqual({ level: 3, attempts: 4 });
    expect(normalizeLadder({ level: 'x' })).toBeNull();
    expect(normalizeLadder({ level: 9, attempts: 1 })).toBeNull();
    expect(normalizeLadder(null)).toBeNull();
  });

  it('a ladder run: badge level above 1 under "auto" with an open mega goal', () => {
    expect(isLadderRun(null, 'arena', 2, 'auto', open)).toBe(true);
    expect(isLadderRun(null, 'arena', 0, 'auto', open)).toBe(false);
    expect(isLadderRun(3, 'arena', 3, 'auto', open)).toBe(false); // a fixed level is the user's choice
    expect(isLadderRun(null, 'arena', 2, 'off', open)).toBe(false);
    expect(isLadderRun(null, 'arena', 2, 'auto', null)).toBe(false);
    // D-078: "auto" climbs like "arena", but a daily or weekly run (its own challenge id) never climbs
    expect(isLadderRun(null, 'auto', 2, 'auto', open)).toBe(true);
    expect(isLadderRun(null, 'auto', 2, 'auto', open, 'intro')).toBe(true);
    expect(isLadderRun(null, 'auto', 2, 'auto', open, 'daily:Grass')).toBe(false);
    expect(isLadderRun(null, 'auto', 2, 'auto', open, 'weekly:delibird-delivery:delivery')).toBe(false);
  });
});

describe('engine with the badge ladder (D-073)', () => {
  const s = { ...DEFAULT_SETTINGS, mode: 'challenge' as const };
  const gs = (doc: Document, extra: Partial<GameState> = {}): GameState => ({
    screen: detectScreen(doc),
    run: null,
    version: '3.9',
    settings: null,
    bridge: true,
    ...extra,
  });

  it('level screen: plays the next ladder level instead of level 1', () => {
    const doc = loadFixture('chal-level'); // level 3 (data-level 2) is selected already
    const d = decide(gs(doc, { pcMega: open }), doc, s, newMemory());
    expect(d).toMatchObject({ kind: 'click', selector: '#weekly-select .gym-play' });
    expect(d.why).toMatch(/badge ladder: level 3/);
    earnUpTo(doc, 2);
    doc.querySelector('.gym-pick.is-sel')!.classList.remove('is-sel'); // level 4 open, nothing selected
    expect(decide(gs(doc, { pcMega: open }), doc, s, newMemory())).toMatchObject({
      selector: '#weekly-select .gym-pick[data-level="3"]',
    });
  });

  it('level screen: a paused ladder farms level 1 again (D-067)', () => {
    const doc = loadFixture('chal-level');
    const d = decide(
      gs(doc, { pcMega: open, badgeLadder: { level: 2, attempts: LADDER_MAX_ATTEMPTS } }),
      doc,
      s,
      newMemory(),
    );
    expect(d).toMatchObject({ selector: '#weekly-select .gym-pick[data-level="0"]' });
    expect(d.why).toMatch(/paused/);
  });
});

describe('starter on a ladder run (D-073)', () => {
  const s = { ...DEFAULT_SETTINGS, mode: 'challenge' as const };
  const st = (hp: number, atk: number, def: number, speed: number, special: number, spdef: number) => ({
    hp,
    atk,
    def,
    speed,
    special,
    spdef,
  });
  // the PC fixture holds Larvitar (#246) and Regigigas (#486)
  const pcStats = {
    486: { bst: 670, types: ['Normal'], stats: st(110, 160, 110, 100, 80, 110) },
    246: {
      bst: 300,
      types: ['Rock', 'Ground'],
      stats: st(50, 64, 50, 41, 45, 50),
      final: { id: 248, name: 'Tyranitar', bst: 600, types: ['Rock', 'Dark'], stats: st(100, 134, 110, 61, 95, 100) },
    },
  };
  const at = (badge: number): GameState => {
    const doc = loadFixture('chal-starter-pc');
    return {
      screen: detectScreen(doc),
      run: { challenge: { id: 'intro', badge, stage: 0 } } as GameState['run'],
      version: '3.9',
      settings: null,
      bridge: true,
      pcStats,
      pcMega: open,
    };
  };

  it('the strongest carry climbs; level 1 plays the mega line', () => {
    const doc = loadFixture('chal-starter-pc');
    const climb = decide(at(2), doc, s, newMemory());
    expect(climb.why).toMatch(/#486/);
    expect(climb.why).toMatch(/badge ladder level 3: the strongest carry/);
    const farm = decide(at(0), doc, s, newMemory());
    expect(farm.why).toMatch(/#246/);
    expect(farm.why).toMatch(/mega goal Despotar/);
  });
});

import { vi } from 'vitest';
import type { Actor } from '../../src/core/actions/actor';
import { BotController } from '../../src/core/bot';
import type { BridgeClient } from '../../src/core/bridge/client';
import type { Platform } from '../../src/platform/types';

describe('bot → badge ladder attempts (D-073)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('an attempt counts once the run started (starter screen after the play click), not per click', async () => {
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
        if (cmd === 'megaProgress') return open;
        throw new Error('no snapshot in this test');
      },
    } as unknown as BridgeClient;
    const doc = loadFixture('chal-level');
    const b = new BotController(platform, bridge, doc);
    b.view.settings = { ...DEFAULT_SETTINGS, mode: 'challenge', actionDelayMs: 0 };
    b.view.status = 'running';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const internals = b as any;
    const click = vi.spyOn(internals.actor as Actor, 'click');
    click.mockImplementation(async () => false); // the first play click has no effect
    const level = () => (doc.documentElement.innerHTML = loadFixture('chal-level').documentElement.innerHTML);
    const starter = () => (doc.documentElement.innerHTML = loadFixture('chal-starter-pc').documentElement.innerHTML);
    await b.tick();
    expect(b.view.lastDecision).toMatch(/badge ladder: level 3/);
    expect(store.get('pkbot.badgeLadder')).toBeUndefined(); // decided, not started
    expect(b.view.ladder).toEqual({ level: 3, attempt: 1, resting: false }); // R-269: the overlay row
    click.mockImplementation(async (el: Element) => (el.remove(), true));
    level();
    await b.tick(); // the play click is repeated and works
    starter();
    await b.tick(); // the run began: one attempt, not two
    expect(store.get('pkbot.badgeLadder')).toEqual({ level: 2, attempts: 1 });
    starter();
    await b.tick(); // a second visit of the starter screen without a new play click counts nothing
    expect(store.get('pkbot.badgeLadder')).toEqual({ level: 2, attempts: 1 });
    level();
    await b.tick(); // the next run on the same level (it was lost)
    starter();
    await b.tick();
    expect(store.get('pkbot.badgeLadder')).toEqual({ level: 2, attempts: 2 });
  });
});
