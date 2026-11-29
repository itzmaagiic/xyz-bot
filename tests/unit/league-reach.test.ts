// Änderung 19 (D-061): early in a run every catch option scores "boss 100 %, league 0 %" – the near-tie went to the
// carry's type, then base stats. Every member adds its type's bonus for the WHOLE team (Dark: +25 % crit chance, Fire:
// +1 attack stage), which only shows in the long league fights. Kalos (chal14–chal23): 10 of 10 won with a Dark member,
// 6 of 24 without. The league simulation now also reports how far the team gets incl. the damage in the lost fight
// (reach), and a clear difference in reach decides a near-tie first.
import { afterEach, describe, expect, it } from 'vitest';
import { FLAGS } from '../../src/core/flags';
import { REACH_MARGIN, chooseCatchSim } from '../../src/core/strategy/sim-route';
import { leagueReachOf } from '../../src/core/bridge/simulator';

const offer = [
  {
    name: 'Snorlax',
    level: 30,
    types: ['Normal'],
    baseStats: { hp: 160, atk: 110, def: 65, spa: 65, spd: 110, spe: 30 },
  },
  {
    name: 'Sneasel',
    level: 30,
    types: ['Dark', 'Ice'],
    baseStats: { hp: 55, atk: 95, def: 55, spa: 35, spd: 75, spe: 115 },
  },
];
const opt = (index: number, reach: number | null) => ({ index, current: 1, next: 1, value: 1.6, reach });

describe('catch near-tie: how far the team gets in the league decides first (D-061)', () => {
  const keep = FLAGS.leagueReach;
  afterEach(() => {
    FLAGS.leagueReach = keep;
  });

  it('a clearly longer reach beats the carry type and higher base stats', () => {
    const c = chooseCatchSim(
      [opt(-1, 1.2), opt(0, 1.3), opt(1, 1.3 + REACH_MARGIN + 0.01)],
      offer,
      2,
      6,
      [],
      ['Normal'],
    );
    expect(c.index).toBe(1);
    expect(c.why).toMatch(/reach/);
  });

  it('within the margin the old order stays (carry type)', () => {
    const c = chooseCatchSim([opt(-1, 1.2), opt(0, 1.3), opt(1, 1.3 + REACH_MARGIN / 2)], offer, 2, 6, [], ['Normal']);
    expect(c.index).toBe(0);
  });

  it('no reach from the simulation: the old order', () => {
    expect(chooseCatchSim([opt(-1, null), opt(0, null), opt(1, null)], offer, 2, 6, [], ['Normal']).index).toBe(0);
  });

  it('reach never overrides a clearly better boss chance (only near-ties)', () => {
    const o = [opt(-1, 1), { ...opt(0, 1), value: 1.6 }, { ...opt(1, 4), current: 0.9, value: 1.5 }];
    expect(chooseCatchSim(o, offer, 2, 6, [], ['Normal']).index).toBe(0);
  });

  it('switch off: the old order', () => {
    FLAGS.leagueReach = false;
    expect(chooseCatchSim([opt(-1, 1.2), opt(0, 1.3), opt(1, 2)], offer, 2, 6, [], ['Normal']).index).toBe(0);
  });
});

describe('leagueReachOf: fights won plus the share of HP removed in the lost one', () => {
  it('counts the partial damage, a full clear is the chain length', () => {
    expect(
      leagueReachOf(
        [
          { won: true, dealt: 1 },
          { won: false, dealt: 0.4 },
        ],
        5,
      ),
    ).toBeCloseTo(1.4);
    expect(
      leagueReachOf(
        [
          { won: true, dealt: 1 },
          { won: true, dealt: 1 },
        ],
        2,
      ),
    ).toBe(2);
    expect(leagueReachOf([{ won: false, dealt: 1 }], 5)).toBeCloseTo(0.999);
  });
});
