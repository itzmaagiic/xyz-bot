// The league counts with its full-clear chance (D-058). Live chal17/18: at the league entry the simulation predicted
// the outcome well (100 % → won, 0 % → lost), but catches, swaps and relics saw the league only as the share of
// fights won. The Elite Four are almost always won, so the champion moved that share by 0.2 at most – a catch that
// lifted the champion from 0 to 40 % was worth +0.02 and counted as a tie.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LEAGUE_CLEAR_WEIGHT, LEAGUE_WEIGHT, leagueStats, leagueTerm } from '../../src/core/bridge/simulator';

describe('leagueTerm: value of the league next to the gym win rates', () => {
  it('counts the share of fights and, stronger, the full clear', () => {
    expect(leagueTerm({ share: 0.8, clear: 0 })).toBeCloseTo(LEAGUE_WEIGHT * 0.8);
    expect(leagueTerm({ share: 0.88, clear: 0.4 })).toBeCloseTo(LEAGUE_WEIGHT * 0.88 + LEAGUE_CLEAR_WEIGHT * 0.4);
  });
  it('a champion lifted from 0 to 40 % is no longer a near-tie (> 0.03)', () => {
    const before = leagueTerm({ share: 0.8, clear: 0 });
    const after = leagueTerm({ share: 0.88, clear: 0.4 });
    expect(after - before).toBeGreaterThan(0.15);
  });
  it('outside the arena challenge there is no league term', () => {
    expect(leagueTerm(null)).toBe(0);
  });
});

describe('leagueStats: share of fights and full clears over seeded runs', () => {
  const g = globalThis as unknown as Record<string, unknown>;
  // per runBattle call: does the player win
  let script: boolean[] = [];
  beforeEach(() => {
    script = [];
    g.state = { isEndlessMode: false, items: [] };
    g.seedRng = () => undefined;
    g.runBattle = (p: Record<string, unknown>[], e: Record<string, unknown>[]) => {
      const won = script.shift()!;
      return {
        playerWon: won,
        pTeam: p.map((m) => ({ ...m, currentHp: won ? m.currentHp : 0 })),
        eTeam: e.map((m) => ({ ...m, currentHp: won ? 0 : m.currentHp })),
        playerParticipants: new Set([0]),
      };
    };
    g.calcHp = (_b: number, lvl: number) => lvl * 3;
    g.mutPct = () => 0;
    g.augMult = () => 1;
  });
  afterEach(() => {
    for (const k of ['state', 'seedRng', 'runBattle', 'calcHp', 'mutPct', 'augMult']) delete g[k];
  });
  const team = () => [{ level: 100, currentHp: 300, maxHp: 300, baseStats: { hp: 100 } }];
  const foe = () => [{ level: 130, currentHp: 400, maxHp: 400 }];
  const league = () => ({
    name: 'Hoenn League +4',
    teams: [foe(), foe(), foe(), foe(), foe()],
    metas: Array.from({ length: 5 }, () => ({ kind: 'boss' as const })),
  });

  it('one full clear, one loss at the champion', () => {
    script = [true, true, true, true, true, true, true, true, true, false];
    const r = leagueStats(1, team(), league(), 2, 7);
    expect(r.clear).toBeCloseTo(0.5);
    expect(r.share).toBeCloseTo(0.9);
  });
  it('lost at the champion every time: share 0.8, clear 0', () => {
    script = [true, true, true, true, false, true, true, true, true, false];
    expect(leagueStats(1, team(), league(), 2, 7)).toEqual({ share: 0.8, clear: 0, reach: 4 });
  });
});
