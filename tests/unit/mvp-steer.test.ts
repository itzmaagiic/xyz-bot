// Änderung 29 (D-074): MVP steering in the league. The game names the run's MVP after the most damage over the whole
// run (pickRunMVP, state.runStats.contrib, v3.9). chal32: 16 wins, but the target line was MVP in only 7 – a win
// without its MVP adds nothing to the stone. At the boss that ends the run the simulation also tallies the damage
// (runBattle's detailedLog, from the run's own contrib on) and rates each order by "won AND the line is MVP".
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addDamage,
  chainEndsRun,
  contribTally,
  megaIsMvp,
  mvpSetup,
  orderStats,
} from '../../src/core/bridge/simulator';
import { FLAGS } from '../../src/core/flags';
import { detectScreen } from '../../src/core/screens/detector';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { decide, newMemory } from '../../src/core/strategy/engine';
import type { GameState, RunState } from '../../src/core/types';
import { loadFixture, mon } from './helpers';

const attack = (attackerIdx: number, damage: number, side = 'player') => ({
  type: 'attack',
  side,
  attackerIdx,
  damage,
});

describe('damage tally like the game (D-074)', () => {
  it('starts from the run contrib (read only) and adds the player attacks by _uid', () => {
    const contrib = { '7': { speciesId: 246, damage: 100, kos: 1 }, '9': { speciesId: 288, damage: 150 } };
    const t = contribTally(contrib);
    expect(t.get('7')).toEqual({ speciesId: 246, damage: 100 });
    const team = [
      { _uid: 9, speciesId: 288 },
      { _uid: 7, speciesId: 248 },
      { _uid: 12, speciesId: 130 },
    ];
    addDamage(t, team, [attack(1, 80), attack(0, 10), attack(0, 999, 'enemy'), attack(2, 5), { type: 'faint' }]);
    expect(t.get('7')).toEqual({ speciesId: 246, damage: 180 }); // keeps the species of the first entry (Larvitar)
    expect(t.get('9')!.damage).toBe(160);
    expect(t.get('12')).toEqual({ speciesId: 130, damage: 5 }); // new entry: the member's species
    expect(contrib['7'].damage).toBe(100); // the game's object is not touched
  });

  it('the MVP is the entry with the most damage; the line counts with every form', () => {
    const t = contribTally({ '1': { speciesId: 246, damage: 300 }, '2': { speciesId: 289, damage: 250 } });
    expect(megaIsMvp(t, [246, 247, 248])).toBe(true);
    expect(megaIsMvp(t, [129, 130])).toBe(false);
    expect(megaIsMvp(contribTally(null), [246])).toBe(false);
    expect(megaIsMvp(contribTally({ '1': { speciesId: 246, damage: 0 } }), [246])).toBe(false);
  });
});

describe('orderStats: win and MVP chance of one order over seeded runs (D-074)', () => {
  const g = globalThis as unknown as Record<string, unknown>;
  // per runBattle call: who wins and which attacks happen
  let script: { won: boolean; log: unknown[] }[] = [];
  beforeEach(() => {
    script = [];
    g.state = { isEndlessMode: false, items: [] };
    g.seedRng = () => undefined;
    g.runBattle = (p: Record<string, unknown>[], e: Record<string, unknown>[]) => {
      const step = script.shift()!;
      return {
        playerWon: step.won,
        pTeam: p.map((m) => ({ ...m, currentHp: step.won ? m.currentHp : 0 })),
        eTeam: e.map((m) => ({ ...m, currentHp: step.won ? 0 : m.currentHp })),
        playerParticipants: new Set([0]),
        detailedLog: step.log,
      };
    };
    g.calcHp = (_b: number, lvl: number) => lvl * 3;
    g.mutPct = () => 0;
    g.augMult = () => 1;
  });
  afterEach(() => {
    for (const k of ['state', 'seedRng', 'runBattle', 'calcHp', 'mutPct', 'augMult']) delete g[k];
  });
  const member = (uid: number, speciesId: number) => ({
    _uid: uid,
    speciesId,
    level: 80,
    currentHp: 240,
    maxHp: 240,
    baseStats: { hp: 80 },
  });
  const chain = () => ({ teams: [[{ level: 90, currentHp: 300, maxHp: 300 }]], metas: [{ kind: 'boss' as const }] });

  it('counts wins in which the line ends with the most damage', () => {
    const team = [member(1, 248), member(2, 289)];
    const base = contribTally({ '1': { speciesId: 246, damage: 500 }, '2': { speciesId: 288, damage: 450 } });
    script = [
      { won: true, log: [attack(0, 100)] }, // Tyranitar 600 vs 450: MVP
      { won: true, log: [attack(1, 120)] }, // Slaking 570 > 500: not MVP – it would be if seed 1's damage leaked (600)
      { won: false, log: [attack(0, 100)] }, // lost: no MVP win
    ];
    const r = orderStats(team, chain(), 3, 1, { line: [246, 247, 248], base });
    expect(r.winRate).toBeCloseTo(2 / 3);
    expect(r.mvpRate).toBeCloseTo(1 / 3);
    expect(base.get('1')!.damage).toBe(500); // every seed starts from the same run tally
  });

  it('only a chain that ends the run gets the MVP tally: the league of region 3, not a gym (D-074)', () => {
    expect(chainEndsRun({ gauntlet: [{}, {}] }, { regionNumber: 3 })).toBe(true);
    expect(chainEndsRun({ gauntlet: [] }, { regionNumber: 3 })).toBe(false); // a gym leader of region 3
    expect(chainEndsRun({ gauntlet: [{}] }, { regionNumber: 2 })).toBe(false);
    const contrib = { '1': { speciesId: 246, damage: 10 } };
    expect(mvpSetup([246], true, contrib)?.base.get('1')).toEqual({ speciesId: 246, damage: 10 });
    expect(mvpSetup([246], false, contrib)).toBeUndefined();
    expect(mvpSetup(undefined, true, contrib)).toBeUndefined();
    expect(mvpSetup([246], true, undefined)).toBeUndefined(); // no runStats in this game version
    const keep = FLAGS.mvpSteer;
    FLAGS.mvpSteer = false;
    expect(mvpSetup([246], true, contrib)).toBeUndefined();
    FLAGS.mvpSteer = keep;
  });

  it('without an MVP line there is no mvpRate', () => {
    script = [{ won: true, log: [] }];
    expect(orderStats([member(1, 248)], chain(), 1, 1).mvpRate).toBeUndefined();
  });
});

describe('engine at the boss prep: MVP chance in the order value (D-074)', () => {
  const keep = FLAGS.mvpSteer;
  afterEach(() => {
    FLAGS.mvpSteer = keep;
  });
  const s = { ...DEFAULT_SETTINGS, mode: 'challenge' as const };
  const prep = (orderSim: GameState['orderSim']): [GameState, Document] => {
    const doc = loadFixture('elite-prep');
    const screen = detectScreen(doc);
    const run: RunState = {
      team: [
        mon({ speciesId: 289, name: 'Slaking', level: 80 }),
        mon({ speciesId: 248, name: 'Tyranitar', level: 78 }),
      ],
      items: [],
      bag: [],
      badges: 0,
      maxTeamSize: 6,
      currentMap: 8,
      eliteIndex: 0,
      nuzlocke: false,
      mode: 'challenge',
      gen: 1,
      map: null,
      currentNodeId: 'n8_0',
      catchOffer: null,
    };
    return [{ screen, run, version: '3.9', settings: null, bridge: true, orderSim }, doc];
  };

  it('a slightly lower win chance with a much better MVP chance wins (Tyranitar leads)', () => {
    const [st, doc] = prep([
      { order: [0, 1], winRate: 0.6, avgAlive: 2, progress: 0.9, mvpRate: 0.1 },
      { order: [1, 0], winRate: 0.55, avgAlive: 2, progress: 0.88, mvpRate: 0.45 },
    ]);
    const d = decide(st, doc, s, newMemory());
    expect(d).toMatchObject({ kind: 'reorder', target: [1, 0] });
    expect(d.why).toMatch(/mega MVP 10 % → 45 %/);
  });

  it('switched off or without mvpRate: the win chance decides as before', () => {
    FLAGS.mvpSteer = false;
    const [st, doc] = prep([
      { order: [0, 1], winRate: 0.6, avgAlive: 2, progress: 0.9, mvpRate: 0.1 },
      { order: [1, 0], winRate: 0.55, avgAlive: 2, progress: 0.88, mvpRate: 0.45 },
    ]);
    expect(decide(st, doc, s, newMemory()).kind).toBe('click');
    FLAGS.mvpSteer = true;
    const [st2, doc2] = prep([
      { order: [0, 1], winRate: 0.6, avgAlive: 2, progress: 0.9 },
      { order: [1, 0], winRate: 0.55, avgAlive: 2, progress: 0.88 },
    ]);
    expect(decide(st2, doc2, s, newMemory()).kind).toBe('click');
  });

  it('a clearly better win chance at the same MVP chance still reorders (review D-074)', () => {
    const [st, doc] = prep([
      { order: [0, 1], winRate: 0.4, avgAlive: 1, progress: 0.8, mvpRate: 0.3 },
      { order: [1, 0], winRate: 0.52, avgAlive: 1, progress: 0.85, mvpRate: 0.3 },
    ]);
    expect(decide(st, doc, s, newMemory())).toMatchObject({ kind: 'reorder', target: [1, 0] });
  });

  it('a big loss of win chance is not worth a small MVP gain', () => {
    const [st, doc] = prep([
      { order: [0, 1], winRate: 0.8, avgAlive: 2, progress: 0.95, mvpRate: 0.3 },
      { order: [1, 0], winRate: 0.3, avgAlive: 1, progress: 0.7, mvpRate: 0.3 },
    ]);
    expect(decide(st, doc, s, newMemory()).kind).toBe('click');
  });
});

import { BotController } from '../../src/core/bot';
import type { Platform } from '../../src/platform/types';

describe('bot → the run mega line goes to the boss simulation (D-074)', () => {
  const platform: Platform = {
    name: 'userscript',
    storage: { get: async () => undefined, set: async () => undefined },
    copyText: async () => true,
    notify: async () => false,
    registerShortcuts: () => undefined,
    ensureBridge: async () => false,
  };
  const elitePrep = (mode: 'challenge' | 'story'): GameState => {
    const doc = loadFixture('elite-prep');
    return {
      screen: detectScreen(doc),
      run: {
        team: [
          mon({ speciesId: 289, name: 'Slaking', level: 80 }),
          mon({ speciesId: 248, name: 'Tyranitar', level: 78 }),
        ],
        items: [],
        bag: [],
        badges: 0,
        maxTeamSize: 6,
        currentMap: 8,
        eliteIndex: 0,
        nuzlocke: false,
        mode,
        gen: 1,
        map: null,
        currentNodeId: 'n8_0',
        catchOffer: null,
      },
      version: '3.9',
      settings: null,
      bridge: true,
    };
  };
  const setup = () => {
    const sent: { cmd: string; args: Record<string, unknown> }[] = [];
    const bridge = {
      async request(cmd: string, args: Record<string, unknown>) {
        sent.push({ cmd, args });
        if (cmd === 'megaProgress')
          return {
            bracelet: true,
            oras: false,
            weekend: false,
            stones: [{ id: 'tyranitarite', tier: 5, mvp: 1, owned: false, oras: false, line: [246, 247, 248] }],
          };
        if (cmd === 'simulateBoss')
          return { scenarios: [{ order: [0, 1], winRate: 0.5, avgAlive: 1, progress: 0.8, mvpRate: 0.2 }] };
        throw new Error('unexpected ' + cmd);
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const b = new BotController(platform, bridge as any, loadFixture('elite-prep'));
    b.view.settings = { ...DEFAULT_SETTINGS, mode: 'challenge' };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const internals = b as any;
    return { sent, internals };
  };

  it('a run toward Tyranitarite asks with its line once and keeps the MVP chance', async () => {
    const { sent, internals } = setup();
    internals.megaLearn = { lines: {}, pending: { stone: 'tyranitarite', mvp: 1, visit: 'v1' } };
    const st = elitePrep('challenge');
    await internals.attachSim(st);
    expect(sent.find((x) => x.cmd === 'simulateBoss')!.args.mvpLine).toEqual([246, 247, 248]);
    expect(st.orderSim![0]!.mvpRate).toBe(0.2);
    expect(st.megaLine).toEqual([246, 247, 248]); // D-075: the engine sees the line on every screen of the run
    const st2 = elitePrep('challenge');
    st2.run!.eliteIndex = 1; // the next league fight: same run, no second progress read
    await internals.attachSim(st2);
    expect(sent.filter((x) => x.cmd === 'megaProgress')).toHaveLength(1);
    expect(sent.filter((x) => x.cmd === 'simulateBoss')).toHaveLength(2);
  });

  it('a failed progress read does not stop the simulation and is not repeated (review D-074)', async () => {
    const { sent, internals } = setup();
    const bridge = internals.bridge as { request: (cmd: string, args: Record<string, unknown>) => Promise<unknown> };
    const orig = bridge.request.bind(bridge);
    bridge.request = async (cmd, args) => {
      if (cmd === 'megaProgress') {
        sent.push({ cmd, args });
        throw new Error('timeout');
      }
      return orig(cmd, args);
    };
    internals.megaLearn = { lines: {}, pending: { stone: 'tyranitarite', mvp: 1, visit: 'v1' } };
    const st = elitePrep('challenge');
    await internals.attachSim(st);
    expect(st.megaLine).toBeNull();
    expect(st.orderSim).toHaveLength(1); // the boss simulation still ran
    const st2 = elitePrep('challenge');
    st2.run!.eliteIndex = 1;
    await internals.attachSim(st2);
    expect(sent.filter((x) => x.cmd === 'megaProgress')).toHaveLength(1);
  });

  it('no stone for the run, mega goal off or the switch off: no line', async () => {
    const keep = FLAGS.mvpSteer;
    try {
      const a = setup();
      a.internals.megaLearn = { lines: {}, pending: null };
      await a.internals.attachSim(elitePrep('challenge'));
      expect(a.sent.find((x) => x.cmd === 'simulateBoss')!.args.mvpLine).toBeUndefined();
      const b = setup();
      b.internals.megaLearn = { lines: {}, pending: { stone: 'tyranitarite', mvp: 1, visit: 'v1' } };
      b.internals.view.settings = { ...b.internals.view.settings, megaGoal: 'off' };
      await b.internals.attachSim(elitePrep('challenge'));
      expect(b.sent.map((x) => x.cmd)).toEqual(['simulateBoss']);
      expect(b.sent[0]!.args.mvpLine).toBeUndefined();
      FLAGS.mvpSteer = false;
      const c = setup();
      c.internals.megaLearn = { lines: {}, pending: { stone: 'tyranitarite', mvp: 1, visit: 'v1' } };
      await c.internals.attachSim(elitePrep('challenge'));
      expect(c.sent.find((x) => x.cmd === 'simulateBoss')!.args.mvpLine).toBeUndefined();
    } finally {
      FLAGS.mvpSteer = keep;
    }
  });
});

import { MEGA_LEAD_MIN, megaLead } from '../../src/core/strategy/choices';

describe('mega lead on the map (D-075)', () => {
  // real base stats (dex): at the league entries of chal31/chal32 a caught Slaking often had 94–98 % of the damage
  const SLAKING = { hp: 150, atk: 160, def: 100, speed: 100, special: 95, spdef: 65 };
  const TYRANITAR = { hp: 100, atk: 134, def: 110, speed: 61, special: 95, spdef: 100 };
  const LARVITAR = { hp: 50, atk: 64, def: 50, speed: 41, special: 45, spdef: 50 };
  const MAGIKARP = { hp: 20, atk: 10, def: 55, speed: 80, special: 15, spdef: 20 };
  const VIGOROTH = { hp: 80, atk: 80, def: 80, speed: 90, special: 55, spdef: 55 };
  const m = (speciesId: number, name: string, baseStats: typeof SLAKING, level = 60, hp = 1) =>
    mon({ speciesId, name, level, baseStats, currentHp: Math.round(200 * hp), maxHp: 200 });
  const TYR = [246, 247, 248];

  it('Tyranitar leads instead of a caught Slaking; Magikarp and a weak Larvitar do not', () => {
    expect(megaLead([m(289, 'Slaking', SLAKING), m(248, 'Tyranitar', TYRANITAR)], TYR)).toMatchObject({
      from: 1,
      to: 0,
    });
    expect(megaLead([m(289, 'Slaking', SLAKING), m(246, 'Larvitar', LARVITAR)], TYR)).toBeNull();
    expect(megaLead([m(289, 'Slaking', SLAKING), m(129, 'Magikarp', MAGIKARP)], [129, 130])).toBeNull();
    expect(MEGA_LEAD_MIN).toBe(0.5);
  });

  it('Larvitar leads next to a Vigoroth; already in front it stays (from 0)', () => {
    expect(megaLead([m(288, 'Vigoroth', VIGOROTH), m(246, 'Larvitar', LARVITAR)], TYR)).toMatchObject({ from: 1 });
    expect(megaLead([m(248, 'Tyranitar', TYRANITAR), m(289, 'Slaking', SLAKING)], TYR)).toMatchObject({ from: 0 });
  });

  it('fainted or battered (under 40 % HP) it does not lead', () => {
    expect(megaLead([m(289, 'Slaking', SLAKING), m(248, 'Tyranitar', TYRANITAR, 60, 0)], TYR)).toBeNull();
    expect(megaLead([m(289, 'Slaking', SLAKING), m(248, 'Tyranitar', TYRANITAR, 60, 0.3)], TYR)).toBeNull();
  });

  const s = { ...DEFAULT_SETTINGS, mode: 'challenge' as const, reorderTeam: true };
  const onMap = (team: RunState['team'], megaLine: number[] | null): [GameState, Document] => {
    const doc = loadFixture('map');
    const run: RunState = {
      team,
      items: [],
      bag: [],
      badges: 2,
      maxTeamSize: 6,
      currentMap: 3,
      eliteIndex: 0,
      nuzlocke: false,
      mode: 'challenge',
      gen: 1,
      map: null,
      currentNodeId: 'n3_0',
      catchOffer: null,
    };
    return [
      {
        screen: detectScreen(doc),
        run,
        version: '3.9',
        settings: null,
        bridge: true,
        sim: { nodeRates: {}, bossNoHeal: {}, bossHeal: {}, bossName: 'X' },
        megaLine,
      },
      doc,
    ];
  };
  const keepLead = FLAGS.megaLead;
  afterEach(() => {
    FLAGS.megaLead = keepLead;
  });

  it('engine: on the map the line moves to the front with the reason; without a line the strongest leads', () => {
    const team = [m(289, 'Slaking', SLAKING), m(248, 'Tyranitar', TYRANITAR)];
    const [st, doc] = onMap(team, TYR);
    const d = decide(st, doc, s, newMemory());
    expect(d).toMatchObject({ kind: 'swapTeam', from: 1, to: 0, where: 'map' });
    expect(d.why).toMatch(/mega lead: Tyranitar leads for the MVP/);
    const [st2, doc2] = onMap([team[1]!, team[0]!], null);
    expect(decide(st2, doc2, s, newMemory())).toMatchObject({ kind: 'swapTeam', from: 1, to: 0 }); // Slaking first
  });

  it('engine: a line in front is not pushed back by a stronger member; switched off it is', () => {
    const team = [m(248, 'Tyranitar', TYRANITAR), m(289, 'Slaking', SLAKING)];
    const [st, doc] = onMap(team, TYR);
    expect(decide(st, doc, s, newMemory()).kind).not.toBe('swapTeam');
    FLAGS.megaLead = false;
    const [st2, doc2] = onMap(team, TYR);
    expect(decide(st2, doc2, s, newMemory())).toMatchObject({ kind: 'swapTeam', from: 1, to: 0 });
  });
});
