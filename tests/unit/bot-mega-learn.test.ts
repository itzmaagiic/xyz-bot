/** D-070: the bot notes each run's mega stone at the starter screen and settles it at the next one (pkbot.megaLearn). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../src/core/actions/actor';
import { BotController } from '../../src/core/bot';
import type { BridgeClient } from '../../src/core/bridge/client';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { readPcCards, type MegaProgress } from '../../src/core/strategy/challenge';
import type { Platform } from '../../src/platform/types';
import { loadFixture } from './helpers';

const weak = { hp: 30, atk: 30, def: 30, speed: 30, special: 30, spdef: 30 };
const larvitar = {
  bst: 300,
  types: ['Rock', 'Ground'],
  stats: { hp: 50, atk: 64, def: 50, speed: 41, special: 45, spdef: 50 },
  final: {
    id: 248,
    name: 'Tyranitar',
    bst: 600,
    types: ['Rock', 'Dark'],
    stats: { hp: 100, atk: 134, def: 110, speed: 61, special: 95, spdef: 100 },
  },
};
const regigigas = {
  bst: 670,
  types: ['Normal'],
  moveType: 'Normal',
  stats: { hp: 110, atk: 160, def: 110, speed: 100, special: 80, spdef: 110 },
};

function setup(mvp: () => number, tokens = 0) {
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
  const progress = (): MegaProgress => ({
    bracelet: true,
    oras: false,
    weekend: false,
    tokens,
    stones: [{ id: 'tyranitarite', tier: 5, mvp: mvp(), owned: false, oras: false, line: [246, 247, 248] }],
  });
  const bridge = {
    request: async (cmd: string, args?: { ids?: number[] }) => {
      if (cmd === 'speciesStats')
        return Object.fromEntries(
          (args?.ids ?? []).map((id) => [
            id,
            id === 246 ? larvitar : id === 486 ? regigigas : { bst: 180, types: ['Normal'], stats: weak },
          ]),
        );
      if (cmd === 'leagueChampion') return null;
      if (cmd === 'megaProgress') return progress();
      throw new Error('no snapshot in this test');
    },
  } as unknown as BridgeClient;
  const doc = loadFixture('chal-starter-pc');
  const b = new BotController(platform, bridge, doc);
  b.view.settings = { ...DEFAULT_SETTINGS, mode: 'challenge', reorderTeam: false, actionDelayMs: 0 };
  b.view.status = 'running';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const internals = b as any;
  vi.spyOn(internals.actor as Actor, 'click').mockImplementation(async (el: Element) => (el.remove(), true));
  const newRun = () => {
    doc.documentElement.innerHTML = loadFixture('chal-starter-pc').documentElement.innerHTML;
    internals.lastScreenKind = 'gameover'; // the run in between
  };
  return { b, store, internals, newRun };
}

describe('bot → mega learning (D-070)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('notes the stone at the start and settles the run at the next starter screen', async () => {
    let mvp = 0;
    const { b, store, newRun } = setup(() => mvp);
    expect(readPcCards(loadFixture('chal-starter-pc')).some((c) => c.speciesId === 246)).toBe(true);
    await b.tick();
    expect(b.view.lastDecision).toMatch(/#246/);
    expect(store.get('pkbot.megaLearn')).toMatchObject({ pending: { stone: 'tyranitarite', mvp: 0 } });
    newRun(); // lost: no MVP
    await b.tick();
    expect(store.get('pkbot.megaLearn')).toMatchObject({ lines: { tyranitarite: { runs: 1, mvp: 0 } } });
    mvp = 1;
    newRun(); // won with Tyranitar as MVP
    await b.tick();
    expect(store.get('pkbot.megaLearn')).toMatchObject({ lines: { tyranitarite: { runs: 2, mvp: 1 } } });
    // D-072: both runs carry their duration (a few ms here)
    const line = (store.get('pkbot.megaLearn') as { lines: Record<string, { timed?: number; min?: number }> }).lines
      .tyranitarite!;
    expect(line.timed).toBe(2);
    expect(line.min).toBeLessThan(1);
  });

  it('a line that failed many runs is dropped: the strongest carry again, with the reason', async () => {
    const { b, internals } = setup(() => 0);
    internals.megaLearn = { lines: { tyranitarite: { runs: 30, mvp: 0 } }, pending: null };
    await b.tick();
    expect(b.view.lastDecision).toMatch(/#486/);
    expect(b.view.lastDecision).toMatch(/dropped Despotar \(MVP in 0 of 30 runs\)/);
  });

  it('free tokens: the overlay names where one saves the most time, from the runs settled so far (D-076)', async () => {
    const { b, internals } = setup(() => 0, 2);
    internals.megaLearn = { lines: { tyranitarite: { runs: 9, mvp: 1, timed: 9, min: 27 } }, pending: null };
    await b.tick();
    expect(b.view.megaTokens).toBe(2);
    expect(b.view.megaTokenTip).toMatchObject({ name: 'Despotar', mvp: 5 });
    expect(b.view.megaTokenTip!.hours).toBeGreaterThan(1);
  });

  it('without enough own runs there is no tip', async () => {
    const { b, internals } = setup(() => 0, 2);
    internals.megaLearn = { lines: { tyranitarite: { runs: 3, mvp: 0 } }, pending: null };
    await b.tick();
    expect(b.view.megaTokens).toBe(2);
    expect(b.view.megaTokenTip).toBeNull();
  });

  it('a pause of the bot moves the run start on: paused minutes are no play time (R-265)', async () => {
    const { b, internals } = setup(() => 0);
    let now = 1_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    await b.tick(); // the starter is clicked, the run noted at `now`
    expect(internals.megaLearn.pending).toMatchObject({ stone: 'tyranitarite', t: 1_000_000 });
    b.pause('paused by user');
    now += 10 * 60_000;
    b.start();
    b.pause('paused by user'); // stop the loop again
    expect(internals.megaLearn.pending.t).toBe(1_000_000 + 10 * 60_000);
  });
});
