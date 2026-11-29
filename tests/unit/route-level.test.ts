// Levels on the way to the league (Änderung 17, D-059): 89 runs (chal14, chal17–chal20) won 29 % below Ø Lv 90 at
// the league entry and 70 % from Lv 95. The route weighs a level with FLAGS.futureLevel – the A/B switch.
import { afterEach, describe, expect, it } from 'vitest';
import { FLAGS } from '../../src/core/flags';
import { chooseRouteSim, type SimData } from '../../src/core/strategy/sim-route';
import type { GameMap } from '../../src/core/types';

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
