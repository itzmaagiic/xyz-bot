// Änderung 30 (D-078, R-271): Delibird's Delivery – the gift screen (options, type pick, bird pick) from real snapshots.
import { describe, expect, it } from 'vitest';
import { expectedBestOf, giftNodeVariant, giftVariant, type GiftDeps } from '../../src/core/bridge/gift-sim';
import { chooseGift, GIFT_RANK, KNOWN_GIFTS, readGiftScreen, type GiftSim } from '../../src/core/strategy/gift';
import { loadFixture } from './helpers';

describe('gift screen (R-271)', () => {
  it('reads the offered gifts, or the cards of a sub choice with their types', () => {
    expect(readGiftScreen(loadFixture('gift-options'))).toEqual({
      phase: 'options',
      kinds: ['shiny', 'get', 'attack'],
      types: [],
      cards: 3,
    });
    expect(readGiftScreen(loadFixture('gift-types'))).toEqual({
      phase: 'sub',
      kinds: [],
      types: ['Steel', 'Dragon', 'Poison'],
      cards: 3,
    });
    expect(readGiftScreen(loadFixture('gift-birds'))).toMatchObject({ phase: 'sub', kinds: [] });
    expect(KNOWN_GIFTS).toHaveLength(9);
    expect(GIFT_RANK[0]).toBe('transform');
  });

  const opts = (o: Partial<GiftSim> = {}): GiftSim => ({
    phase: 'options',
    options: [
      { kind: 'shiny', value: 0.2, targetIndex: 0, uid: 1 },
      { kind: 'get', value: 0.9, targetIndex: -1, uid: null },
      { kind: 'attack', value: 0.5, targetIndex: 0, uid: 1 },
    ],
    restored: true,
    ...o,
  });

  it('options: the gift with the best simulated value; without the simulation the fixed rank; unknown pauses', () => {
    const scr = readGiftScreen(loadFixture('gift-options'));
    expect(chooseGift(scr, opts(), null)).toMatchObject({ selector: '#gift-choices .gift-card[data-gift="get"]' });
    expect(chooseGift(scr, opts(), null)).toMatchObject({ why: expect.stringMatching(/get/) });
    expect(chooseGift(scr, null, null)).toMatchObject({ selector: '#gift-choices .gift-card[data-gift="get"]' });
    const withTransform = { ...scr, kinds: ['levels3', 'transform', 'get'] };
    const sim = opts({ options: [{ kind: 'transform', value: Infinity, targetIndex: 0, uid: 1 }] });
    expect(chooseGift(withTransform, sim, null)).toMatchObject({ selector: expect.stringContaining('transform') });
    expect(chooseGift({ ...scr, kinds: ['get', 'mystery'] }, null, null)).toMatchObject({
      pause: expect.stringMatching(/mystery/),
    });
  });

  it('a tie in the simulation (e.g. all at 100 %) goes by the fixed rank', () => {
    const scr = { phase: 'options' as const, kinds: ['item', 'attack', 'get'], types: [], cards: 3 };
    const tie = opts({
      options: [
        { kind: 'item', value: 1, targetIndex: 0, uid: 1 },
        { kind: 'attack', value: 1, targetIndex: 0, uid: 1 },
        { kind: 'get', value: 1, targetIndex: -1, uid: null },
      ],
    });
    expect(chooseGift(scr, tie, null)).toMatchObject({ selector: expect.stringContaining('"get"') });
  });

  it('type pick: the best simulated type among the cards, else the first card (Review Focus 4)', () => {
    const scr = readGiftScreen(loadFixture('gift-types'));
    const sim: GiftSim = {
      phase: 'types',
      options: [],
      types: [
        { type: 'Steel', value: 0.3 },
        { type: 'Poison', value: 0.7 },
        { type: 'Dragon', value: 0.5 },
      ],
      restored: true,
    };
    expect(chooseGift(scr, sim, null)).toMatchObject({ selector: '#gift-choices .gift-card', index: 2 });
    expect(chooseGift(scr, { ...sim, types: [{ type: 'Fairy', value: 9 }] }, null)).toMatchObject({ index: 0 });
    expect(chooseGift(scr, null, null)).toMatchObject({ index: 0 });
  });

  it('bird pick: the simulated target, out of range the first card (Review Focus 5)', () => {
    const scr = readGiftScreen(loadFixture('gift-birds'));
    const sim: GiftSim = { phase: 'birds', options: [], restored: true };
    expect(chooseGift(scr, sim, { kind: 'levels3', targetIndex: 1, uid: 7 })).toMatchObject({ index: 1 });
    expect(chooseGift(scr, sim, { kind: 'levels3', targetIndex: 9, uid: 7 })).toMatchObject({ index: 0 });
    expect(chooseGift(scr, sim, null)).toMatchObject({ index: 0 });
  });
});

describe('gift simulation helpers (R-271)', () => {
  it('expected best of k drawn without replacement', () => {
    expect(expectedBestOf([1, 2, 3], 3)).toBeCloseTo(3);
    expect(expectedBestOf([1, 2, 3], 1)).toBeCloseTo(2);
    // best of 2 from {1,2,3}: pairs (1,2)->2, (1,3)->3, (2,3)->3 → 8/3
    expect(expectedBestOf([3, 1, 2], 2)).toBeCloseTo(8 / 3);
    expect(expectedBestOf([], 3)).toBe(0);
  });

  const deps = (): GiftDeps => ({
    levels: (m, n) => void (m.level += n),
    fittingItem: () => ({ id: 'never_melt_ice' }),
    typeOk: (_m, t) => t !== 'Flying',
    joinLevel: () => 12,
    newUid: (() => {
      let u = -1;
      return () => u--;
    })(),
  });
  const bird = (uid: number, level: number) => ({
    _uid: uid,
    speciesId: 225,
    level,
    types: ['Ice', 'Flying'],
    moveTier: 1,
    heldItem: null,
    isShiny: false,
    currentHp: 10,
    maxHp: 30,
  });

  it('a gift node on the route: another Delibird while the team has room, else +3 levels for the weakest', () => {
    const two = [bird(1, 10), bird(2, 14)];
    const a = giftNodeVariant(two, deps())!;
    expect(a).toHaveLength(3);
    expect(a[2]).toMatchObject({ speciesId: 225, level: 12 });
    const six = [10, 14, 9, 11, 12, 13].map((l, i) => bird(i + 1, l));
    const b = giftNodeVariant(six, deps())!;
    expect(b.map((m) => m.level)).toEqual([10, 14, 12, 11, 12, 13]);
    expect(giftNodeVariant([{ ...bird(1, 10), speciesId: 1 }], deps())).toBeNull(); // no Delibird: not this week
  });

  it('builds each gift as a copy of the team, never touching the original', () => {
    const team = [bird(1, 10), bird(2, 14)];
    const snap = JSON.stringify(team);
    expect(giftVariant(team, 'levels3', 1, deps())![1]).toMatchObject({ level: 17 });
    expect(giftVariant(team, 'levels1', -1, deps())!.map((m) => m.level)).toEqual([11, 15]);
    expect(giftVariant(team, 'attack', 0, deps())![0]).toMatchObject({ moveTier: 2 });
    expect(giftVariant(team, 'item', 0, deps())![0]).toMatchObject({ heldItem: { id: 'never_melt_ice' } });
    expect(giftVariant(team, 'retype', 0, deps(), 'Steel')![0]).toMatchObject({
      types: ['Steel', 'Flying'],
      _giftType: 'Steel',
    });
    expect(giftVariant(team, 'shiny', 0, deps())![0]).toMatchObject({ isShiny: true });
    const got = giftVariant(team, 'get', -1, deps())!;
    expect(got).toHaveLength(3);
    expect(got[2]).toMatchObject({ speciesId: 225, level: 12, moveTier: 1, heldItem: null, isShiny: false, _uid: -1 });
    expect(got[2]!.currentHp).toBe(got[2]!.maxHp);
    expect(giftVariant(team, 'transform', 0, deps())).toBeNull();
    expect(JSON.stringify(team)).toBe(snap);
  });
});

import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { detectScreen } from '../../src/core/screens/detector';
import { decide, newMemory } from '../../src/core/strategy/engine';
import type { GameState } from '../../src/core/types';

describe('engine on the gift screen (R-271)', () => {
  const gs = (doc: Document, extra: Partial<GameState> = {}): GameState => ({
    screen: detectScreen(doc),
    run: null,
    version: '3.9',
    settings: null,
    bridge: true,
    ...extra,
  });
  it('clicks the simulated gift, the remembered bird and the best type', () => {
    const o = loadFixture('gift-options');
    const sim: GiftSim = {
      phase: 'options',
      options: [
        { kind: 'shiny', value: 0.1, targetIndex: 0, uid: 1 },
        { kind: 'get', value: 0.2, targetIndex: -1, uid: null },
        { kind: 'attack', value: 0.6, targetIndex: 1, uid: 2 },
      ],
      restored: true,
    };
    expect(decide(gs(o, { giftSim: sim }), o, DEFAULT_SETTINGS, newMemory())).toMatchObject({
      kind: 'click',
      selector: '#gift-choices .gift-card[data-gift="attack"]',
    });
    const b = loadFixture('gift-birds');
    expect(
      decide(
        gs(b, {
          giftSim: { phase: 'birds', options: [], restored: true },
          giftMemo: { kind: 'attack', targetIndex: 1, uid: 2 },
        }),
        b,
        DEFAULT_SETTINGS,
        newMemory(),
      ),
    ).toMatchObject({ kind: 'click', selector: '#gift-choices .gift-card', index: 1 });
    const u = loadFixture('gift-options');
    u.querySelector('[data-gift="get"]')!.setAttribute('data-gift', 'mystery');
    expect(decide(gs(u), u, DEFAULT_SETTINGS, newMemory())).toMatchObject({ kind: 'pause', cause: 'unsupported' });
  });
});

// D-084: Christmas Express (weekly challenge, v3.11) – a box before each boss: open now or pack it for a bigger one
import { sleighExpected, sleighVariant, SLEIGH_FALLBACK } from '../../src/core/bridge/gift-sim';

describe('Christmas Express box (D-084)', () => {
  const sim = (open: number, pack: number): GiftSim => ({
    phase: 'options',
    options: [
      { kind: 'open', value: open, targetIndex: -1, uid: null },
      { kind: 'pack', value: pack, targetIndex: -1, uid: null },
    ],
    restored: true,
  });
  const sel = (k: string) => `#gift-choices .gift-card[data-gift="${k}"]`;

  it('reads the box and its two choices', () => {
    const s = readGiftScreen(loadFixture('gift-sleigh'));
    expect(s).toMatchObject({ phase: 'options', kinds: ['open', 'pack'] });
  });

  it('packs when the boss is safe without the box, opens when the box is needed, opens without a simulation', () => {
    const s = readGiftScreen(loadFixture('gift-sleigh'));
    const pick = (x: GiftSim | null) => {
      const g = chooseGift(s, x, null);
      return 'selector' in g ? g.selector : g.pause;
    };
    expect(pick(sim(0.97, 0.93))).toBe(sel('pack'));
    expect(pick(sim(0.7, 0.5))).toBe(sel('open'));
    expect(pick(sim(0.21, 0.2))).toBe(sel('pack')); // the box barely helps now: a bigger one later
    expect(pick(null)).toBe(sel('open'));
    const onlyOpen = { ...s, kinds: ['open'] };
    const g = chooseGift(onlyOpen, sim(0.99, 0.99), null);
    expect('selector' in g && g.selector).toBe(sel('open'));
  });

  it('takes the gift of the visitor and skips its animation', () => {
    const claim = readGiftScreen(loadFixture('gift-sleigh-claim'));
    const g = chooseGift(claim, null, null);
    expect('selector' in g && g.selector).toBe(sel('claim'));
    const skip = chooseGift({ ...claim, kinds: ['skip'] }, null, null);
    expect('selector' in skip && skip.selector).toBe(sel('skip'));
  });

  it('expects the reward of the visitors like the game, without knowing which one comes (R-239)', () => {
    const healthy = [{ currentHp: 30, maxHp: 30, moveTier: 2 }];
    const r1 = sleighExpected(SLEIGH_FALLBACK[0]!, healthy, null);
    // Delibird (2 candy levels) or Articuno (1 level, guard 4); Lugia 4 %: candy, guard, heal 40 %
    expect(r1.levels).toBeCloseTo(0.96 * 1.5 + 0.04 * 2, 5);
    expect(r1.guard).toBeCloseTo(0.96 * 2 + 0.04 * 4, 5);
    expect(r1.hp).toBeCloseTo(0.04 * 40, 5);
    expect(r1.moves).toBe(0);
    const hurt = [
      { currentHp: 10, maxHp: 30, moveTier: 1 },
      { currentHp: 30, maxHp: 30, moveTier: 1 },
    ];
    const r3 = sleighExpected(SLEIGH_FALLBACK[2]!, hurt, 225); // Delibird came last time: Articuno, Celebi, Jirachi
    expect(r3.levels).toBeCloseTo(0.8 * 6 + 0.2 * 8, 5);
    expect(r3.hp).toBeCloseTo(0.8 * (100 / 3) + 0.2 * 100, 5);
    expect(r3.moves).toBeCloseTo(0.8 * (2 / 3) + 0.2 * 2, 5);
  });

  it('builds the opened team on copies: levels, guard, heal and move tier', () => {
    const team = [{ level: 10, currentHp: 5, maxHp: 30, moveTier: 1, _runMaxHp: 0 }];
    const t = sleighVariant(team, { levels: 2.4, guard: 4, hp: 50, moves: 1 }, (m, n) => {
      m.level += n;
      m.maxHp += 3 * n + 4;
    });
    expect(team[0]).toMatchObject({ level: 10, currentHp: 5, maxHp: 30, moveTier: 1, _runMaxHp: 0 });
    expect(t[0]).toMatchObject({ level: 12, maxHp: 40, currentHp: 25, moveTier: 2, _runMaxHp: 4 });
  });
});
