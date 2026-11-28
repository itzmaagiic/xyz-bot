// Partial progress in a lost fight (D-053): the share of the enemy team's HP removed counts, so decisions that
// bring the team closer to beating a champion it cannot beat yet still show up in the simulation.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dealtShare, fightChainCount } from '../../src/core/bridge/simulator';
import { FLAGS } from '../../src/core/flags';
import { detectScreen } from '../../src/core/screens/detector';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { decide, newMemory } from '../../src/core/strategy/engine';
import { chooseRouteSim } from '../../src/core/strategy/sim-route';
import type { GameMap, GameState, RunState } from '../../src/core/types';
import { loadFixture, mon } from './helpers';

describe('dealtShare: share of the enemy HP removed in a fight', () => {
  it('sums the HP of the whole team', () => {
    expect(
      dealtShare([
        { currentHp: 30, maxHp: 100 },
        { currentHp: 0, maxHp: 100 },
      ]),
    ).toBeCloseTo(0.85);
  });

  it('is 0 without a usable enemy team', () => {
    expect(dealtShare(undefined)).toBe(0);
    expect(dealtShare([])).toBe(0);
    expect(dealtShare([{ currentHp: 5, maxHp: 0 }])).toBe(0);
  });

  it('stays in 0..1 even with odd values', () => {
    expect(dealtShare([{ currentHp: 150, maxHp: 100 }])).toBe(0);
    expect(dealtShare([{ currentHp: -20, maxHp: 100 }])).toBe(1);
  });
});

describe('fightChainCount: won fights plus the damage share of the lost one (D-053)', () => {
  const g = globalThis as unknown as Record<string, unknown>;
  // each entry: does the player win, and how much HP the enemy keeps (per member)
  let script: { won: boolean; enemyHp: number }[] = [];
  beforeEach(() => {
    FLAGS.partialDamage = true; // off by default since the A/B chal16 (D-053) – these tests cover the switched-on path
    script = [];
    g.state = { isEndlessMode: false, items: [] };
    g.runBattle = (p: Record<string, unknown>[], e: Record<string, unknown>[]) => {
      const step = script.shift()!;
      return {
        playerWon: step.won,
        pTeam: p.map((m) => ({ ...m, currentHp: step.won ? m.currentHp : 0 })),
        eTeam: e.map((m) => ({ ...m, currentHp: step.enemyHp })),
        playerParticipants: new Set([0]),
      };
    };
    g.calcHp = (_b: number, lvl: number) => lvl * 3;
    g.mutPct = () => 0;
    g.augMult = () => 1;
  });
  afterEach(() => {
    FLAGS.partialDamage = false;
    for (const k of ['state', 'runBattle', 'calcHp', 'mutPct', 'augMult']) delete g[k];
  });
  const team = () => [{ level: 50, currentHp: 150, maxHp: 150, baseStats: { hp: 80 } }];
  const enemy = () => [
    { level: 60, currentHp: 200, maxHp: 200 },
    { level: 60, currentHp: 200, maxHp: 200 },
  ];

  it('a full clear is still an exact count – win checks stay exact', () => {
    script = [
      { won: true, enemyHp: 0 },
      { won: true, enemyHp: 0 },
    ];
    expect(fightChainCount(team(), [enemy(), enemy()])).toBe(2);
  });

  it('a lost first fight counts the damage dealt', () => {
    script = [{ won: false, enemyHp: 50 }];
    // 2 × 50 of 2 × 200 left → 75 % dealt
    expect(fightChainCount(team(), [enemy(), enemy()])).toBeCloseTo(0.75);
  });

  it('a lost champion after the Elite Four: 4 fights plus the share dealt, never a full 5', () => {
    script = [
      { won: true, enemyHp: 0 },
      { won: true, enemyHp: 0 },
      { won: true, enemyHp: 0 },
      { won: true, enemyHp: 0 },
      { won: false, enemyHp: 1 },
    ];
    const n = fightChainCount(team(), [enemy(), enemy(), enemy(), enemy(), enemy()]);
    expect(n).toBeGreaterThan(4.9);
    expect(n).toBeLessThan(5);
  });

  it('switched off (A/B chal16): a lost fight counts 0 again', () => {
    FLAGS.partialDamage = false;
    try {
      script = [
        { won: true, enemyHp: 0 },
        { won: false, enemyHp: 50 },
      ];
      expect(fightChainCount(team(), [enemy(), enemy()])).toBe(1);
    } finally {
      FLAGS.partialDamage = true;
    }
  });

  it('closer to beating the champion scores higher', () => {
    script = [{ won: false, enemyHp: 180 }];
    const far = fightChainCount(team(), [enemy()]);
    script = [{ won: false, enemyHp: 20 }];
    const close = fightChainCount(team(), [enemy()]);
    expect(close).toBeGreaterThan(far);
  });
});

describe('route on a hopeless league map: the reason says how far the team gets (D-053, chal14)', () => {
  // live chal14: "survive + beat Kalos League +4 0 %, team Ø Lv 0" – the level average of zero successful runs
  const map: GameMap = {
    mapIndex: 8,
    nodes: {
      n1_0: { id: 'n1_0', type: 'trainer', layer: 1, col: 0, visited: false, accessible: true },
      n1_1: { id: 'n1_1', type: 'pokecenter', layer: 1, col: 1, visited: false, accessible: true },
      x: { id: 'x', type: 'boss', layer: 2, col: 0, visited: false, accessible: false },
    },
    edges: [
      { from: 'n1_0', to: 'x' },
      { from: 'n1_1', to: 'x' },
    ],
  };
  const sim = {
    nodeRates: {},
    bossNoHeal: {},
    bossHeal: {},
    bossName: 'Kalos League +4',
    pathSim: {
      'n1_0>x': { success: 0, next: 0, avgLevel: 0, progress: 0.62 },
      'n1_1>x': { success: 0, next: 0, avgLevel: 0, progress: 0.91 },
    },
  };
  it('chooseRouteSim passes the progress on', () => {
    const r = chooseRouteSim(map, ['n1_0', 'n1_1'], { teamSize: 6, maxTeamSize: 6, nuzlocke: false }, sim);
    expect(r).toMatchObject({ nodeId: 'n1_1', progress: 0.91 });
  });
  it('the decision names the share of the league instead of a level average of 0', () => {
    const doc = loadFixture('map');
    const team = Array.from({ length: 6 }, (_, i) => mon({ speciesId: 20 + i, level: 100, types: ['Normal'] }));
    const run: RunState = {
      team,
      items: [],
      bag: [],
      badges: 0,
      maxTeamSize: 6,
      currentMap: 8,
      eliteIndex: 0,
      nuzlocke: false,
      mode: 'story',
      gen: 1,
      map,
      currentNodeId: null,
      catchOffer: null,
    };
    const st: GameState = { screen: detectScreen(doc), run, version: '3.9', settings: null, bridge: true, sim };
    const d = decide(st, doc, { ...DEFAULT_SETTINGS, reorderTeam: false }, newMemory());
    expect(d).toMatchObject({ kind: 'click', selector: '.map-node--clickable[data-node-id="n1_1"]' });
    const why = (d as { why: string }).why;
    expect(why).toContain('~91 % of the way');
    expect(why).not.toContain('Ø Lv 0');
  });
});
