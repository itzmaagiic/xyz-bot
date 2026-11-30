// Änderung 24 (D-069): levels after a won fight like the game's applyLevelGain (v3.9, runBattleScreen). A wild fight
// gives +1, a trainer or boss +2 – the simulation gave +2 for every win. 1,800 node steps of chal27/chal28: wild fights
// +0.9 to +1.1 on average, trainers +1.8 to +2.0. Battle-heavy routes looked better than they were (Larvitar was
// forecast at Lv 21 for its first gym and arrived at Lv 14).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { winLevels } from '../../src/core/bridge/simulator';
import { FLAGS } from '../../src/core/flags';

/* eslint-disable @typescript-eslint/no-explicit-any */
const g = globalThis as any;
const m = (level: number, o: Record<string, unknown> = {}) => ({
  level,
  currentHp: 30,
  maxHp: 30,
  baseStats: { hp: 80 },
  types: ['Normal'],
  ...o,
});

describe('winLevels: level gain of one won fight (D-069)', () => {
  let rolls: number[] = [];
  beforeEach(() => {
    rolls = [];
    g.state = { isEndlessMode: true, passives: [] };
    g.rng = () => (rolls.length ? rolls.shift()! : 0.99);
    g.calcHp = (_b: number, lvl: number) => lvl * 3;
    g.mutPct = () => 0;
    g.augMult = () => 1;
  });
  afterEach(() => {
    for (const k of ['state', 'rng', 'calcHp', 'mutPct', 'augMult', 'challengeLevelGainFor']) delete g[k];
  });

  it('wild +1, trainer and boss +2 for the living', () => {
    const t = [m(10), m(12)];
    winLevels(t, null, 'wild');
    expect(t.map((x) => x.level)).toEqual([11, 13]);
    winLevels(t, null, 'trainer');
    expect(t.map((x) => x.level)).toEqual([13, 15]);
    winLevels(t, null, 'boss');
    expect(t.map((x) => x.level)).toEqual([15, 17]);
  });

  it('a fainted member gains only if it was sent out', () => {
    const t = [m(10), m(10, { currentHp: 0 }), m(10, { currentHp: 0 })];
    winLevels(t, new Set([0, 1]), 'trainer');
    expect(t.map((x) => x.level)).toEqual([12, 12, 10]);
  });

  it('max HP grows with the level, current HP by the same amount', () => {
    const t = [m(10)];
    winLevels(t, null, 'wild');
    expect(t[0]).toMatchObject({ level: 11, maxHp: 33, currentHp: 33 });
  });

  it('held Lucky Egg: +1 in 30 % of the wins', () => {
    const t = [m(10, { heldItem: { id: 'lucky_egg' } })];
    rolls = [0.29];
    winLevels(t, null, 'wild');
    expect(t[0]!.level).toBe(12);
    rolls = [0.31];
    winLevels(t, null, 'wild');
    expect(t[0]!.level).toBe(13);
  });

  it('relic Exp. Share: +1 for the lowest eligible member', () => {
    g.state.passives = [{ id: 'exp_share' }];
    const t = [m(30), m(12), m(5, { currentHp: 0 })];
    winLevels(t, null, 'wild');
    expect(t.map((x) => x.level)).toEqual([31, 14, 5]);
  });

  it('relic post_combat_lvl: +1 in 15 % of the wins', () => {
    g.state.passives = [{ id: 'post_combat_lvl' }];
    const t = [m(10)];
    rolls = [0.1];
    winLevels(t, null, 'wild');
    expect(t[0]!.level).toBe(12);
  });

  it('a challenge with its own level gain: that gain for the whole team, fainted members included', () => {
    g.challengeLevelGainFor = (trainer: boolean) => ({ gain: trainer ? 4 : 3, wholeTeam: true });
    const t = [m(10), m(10, { currentHp: 0 })];
    winLevels(t, null, 'wild');
    expect(t.map((x) => x.level)).toEqual([13, 13]);
    winLevels(t, null, 'trainer');
    expect(t.map((x) => x.level)).toEqual([17, 17]);
  });

  it('switch off: +2 for every win as before', () => {
    FLAGS.winLevels = false;
    try {
      const t = [m(10)];
      winLevels(t, null, 'wild');
      expect(t[0]!.level).toBe(12);
    } finally {
      FLAGS.winLevels = true;
    }
  });

  it('story: level cap 100', () => {
    g.state.isEndlessMode = false;
    const t = [m(99)];
    winLevels(t, null, 'trainer');
    expect(t[0]!.level).toBe(100);
  });
});
