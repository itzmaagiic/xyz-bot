// Levels on the way to the league (Änderung 17, D-059): 89 runs (chal14, chal17–chal20) won 29 % below Ø Lv 90 at
// the league entry and 70 % from Lv 95. The route weighs a level with FLAGS.futureLevel – the A/B switch.
import { afterEach, describe, expect, it } from 'vitest';
import { FLAGS } from '../../src/core/flags';
import { CARRY_TUTOR, chooseRouteSim, pathBonus, routeContext, type SimData } from '../../src/core/strategy/sim-route';
import { mon } from './helpers';
import type { GameMap, RunState } from '../../src/core/types';

const map: GameMap = {
  mapIndex: 5,
  nodes: {
    i: { id: 'i', type: 'item', layer: 1, col: 0, visited: false, accessible: true },
    m: { id: 'm', type: 'move_tutor', layer: 2, col: 0, visited: false, accessible: false },
    t: { id: 't', type: 'trainer', layer: 1, col: 1, visited: false, accessible: true },
    c: { id: 'c', type: 'pokecenter', layer: 2, col: 1, visited: false, accessible: false },
    x: { id: 'x', type: 'boss', layer: 3, col: 0, visited: false, accessible: false },
  },
  edges: [
    { from: 'i', to: 'm' },
    { from: 'm', to: 'x' },
    { from: 't', to: 'c' },
    { from: 'c', to: 'x' },
  ],
};
const ctx = { teamSize: 6, maxTeamSize: 6, nuzlocke: false };
const base = { nodeRates: {}, bossNoHeal: {}, bossHeal: {}, bossName: 'Gym' };
// item + move tutor on the way, or one more won fight (+2 levels for the team)
const sim = (fightSuccess: number): SimData => ({
  ...base,
  pathSim: {
    'i>m>x': { success: 1, next: 1, avgLevel: 90 },
    't>c>x': { success: fightSuccess, next: 1, avgLevel: 92 },
  },
});

describe('route: the weight of a level (Änderung 17, D-059)', () => {
  const keep = FLAGS.futureLevel;
  afterEach(() => {
    FLAGS.futureLevel = keep;
  });

  it('shipped weight 2.5: an item plus a move tutor beat one more won fight', () => {
    FLAGS.futureLevel = 2.5;
    expect(chooseRouteSim(map, ['i', 't'], ctx, sim(1))!.nodeId).toBe('i');
  });

  it('weight 5: the extra fight wins – two levels count more than an item and a tutor', () => {
    FLAGS.futureLevel = 5;
    expect(chooseRouteSim(map, ['i', 't'], ctx, sim(1))!.nodeId).toBe('t');
  });

  it('weight 5 still avoids risk: 10 % more risk at the gym is not worth two levels', () => {
    FLAGS.futureLevel = 5;
    expect(chooseRouteSim(map, ['i', 't'], ctx, sim(0.9))!.nodeId).toBe('i');
  });
});

// live chal21d (futureLevel 5): 5 of 8 runs never taught the carry – Regigigas fought the league with Body Slam (85)
// instead of Giga Impact (150). A tutor that raises the carry's tier is worth far more than two levels.
describe('route: a move tutor for the carry (Änderung 17, D-059)', () => {
  const keep = FLAGS.futureLevel;
  afterEach(() => {
    FLAGS.futureLevel = keep;
  });
  // move tutor on one path, one more won fight on the other
  const tutorMap: GameMap = {
    mapIndex: 5,
    nodes: {
      m: { id: 'm', type: 'move_tutor', layer: 1, col: 0, visited: false, accessible: true },
      t: { id: 't', type: 'trainer', layer: 1, col: 1, visited: false, accessible: true },
      x: { id: 'x', type: 'boss', layer: 2, col: 0, visited: false, accessible: false },
    },
    edges: [
      { from: 'm', to: 'x' },
      { from: 't', to: 'x' },
    ],
  };
  const tutorSim: SimData = {
    ...base,
    pathSim: { 'm>x': { success: 1, next: 1, avgLevel: 50 }, 't>x': { success: 1, next: 1, avgLevel: 52 } },
  };

  it('pathBonus: as many tutors as the carry can still learn count CARRY_TUTOR, the rest the old 5', () => {
    const two: GameMap = {
      ...tutorMap,
      nodes: {
        ...tutorMap.nodes,
        m2: { id: 'm2', type: 'move_tutor', layer: 2, col: 0, visited: false, accessible: false },
      },
    };
    expect(pathBonus(['m', 'm2', 'x'], two, { ...ctx, carryTier: 0 })).toBe(2 * CARRY_TUTOR);
    expect(pathBonus(['m', 'm2', 'x'], two, { ...ctx, carryTier: 1 })).toBe(CARRY_TUTOR + 5);
    expect(pathBonus(['m', 'm2', 'x'], two, { ...ctx, carryTier: 2 })).toBe(10);
    expect(pathBonus(['m', 'm2', 'x'], two, ctx)).toBe(10); // carry unknown: the old bonus
    expect(pathBonus(['i', 'm', 'x'], { ...map, nodes: { ...map.nodes, ...tutorMap.nodes } }, ctx)).toBe(9);
  });

  it('a carry below the top tier: the tutor beats one more fight, even at weight 5', () => {
    FLAGS.futureLevel = 5;
    expect(chooseRouteSim(tutorMap, ['m', 't'], { ...ctx, carryTier: 1 }, tutorSim)!.nodeId).toBe('m');
  });

  it('a carry at the top tier: the fight wins at weight 5', () => {
    FLAGS.futureLevel = 5;
    expect(chooseRouteSim(tutorMap, ['m', 't'], { ...ctx, carryTier: 2 }, tutorSim)!.nodeId).toBe('t');
  });

  it("routeContext: team size, nuzlocke and the carry's tier", () => {
    const run = {
      team: [
        mon({ speciesId: 2, level: 30, moveTier: 2 }),
        mon({ speciesId: 486, level: 20, isStarter: true, moveTier: 1 }),
      ],
      maxTeamSize: 6,
      nuzlocke: false,
    } as unknown as RunState;
    expect(routeContext(run)).toEqual({ teamSize: 2, maxTeamSize: 6, nuzlocke: false, carryTier: 1 });
    const keepCarry = FLAGS.carry;
    FLAGS.carry = false;
    try {
      expect(routeContext(run).carryTier).toBeUndefined();
    } finally {
      FLAGS.carry = keepCarry;
    }
  });
});
