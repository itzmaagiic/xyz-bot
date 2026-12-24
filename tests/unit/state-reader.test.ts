// R-219: the StateReader on a real (anonymised) game state – tests/fixtures/state/run-samples-v3.8.json holds the
// run of a weekly challenge, a parked endless run and the game settings as the game stores them (D-013, R-148)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readRun } from '../../src/core/bridge/page-bridge';
import type { BridgeClient } from '../../src/core/bridge/client';
import { StateReader } from '../../src/core/state/reader';
import { runKey } from '../../src/core/takeover';
import type { BridgeSnapshot } from '../../src/core/types';
import { loadFixture } from './helpers';

const sample = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', 'fixtures', 'state', 'run-samples-v3.8.json'), 'utf8'),
) as Record<string, string>;
const current = JSON.parse(sample.poke_current_run!);
const parked = JSON.parse(sample['poke_parked_run:endless2']!) as { run: unknown };
const parkedRun = typeof parked.run === 'string' ? JSON.parse(parked.run) : parked.run;
const settings = JSON.parse(sample.poke_settings!);

describe('readRun on a real save (R-219)', () => {
  it('the weekly challenge run: team, items, badges, map and a hashed run key', () => {
    const r = readRun(current)!;
    expect(r.mode).toBe('challenge');
    expect(r.team.map((m) => [m.name, m.level])).toEqual([
      ['Mantine', 64],
      ['Ledian', 71],
      ['Xatu', 73],
      ['Honchkrow', 67],
      ['Electivire', 70],
    ]);
    for (const m of r.team) {
      expect(m.currentHp).toBeLessThanOrEqual(m.maxHp);
      expect(m.types.length).toBeGreaterThan(0);
      expect(m.baseStats.hp).toBeGreaterThan(0);
    }
    expect(r.items).toEqual(['scope_lens', 'kangaskhanite']);
    expect(r.badges).toBe(6);
    expect(r.currentMap).toBe(6);
    expect(Object.keys(r.map?.nodes ?? {})).toHaveLength(23);
    expect(r.map?.edges.length).toBeGreaterThan(0);
    expect(r.maxTeamSize).toBe(6); // the cap, not the game's "largest size so far"
    // R-214/R-148: the run is known by a hash, the seed itself never leaves the page
    expect(r.key).toBe(runKey(current.runSeed));
    expect(JSON.stringify(r)).not.toContain(String(current.runSeed));
  });

  it('the parked endless run: a challenge with its relics', () => {
    const r = readRun(parkedRun)!;
    expect(r.mode).toBe('challenge');
    expect(r.team.map((m) => m.name)).toEqual(['Scyther']);
    expect(Array.isArray(r.relics)).toBe(true);
    expect(r.challenge?.id).toBe(String(parkedRun.challengeId));
  });
});

describe('StateReader (R-219)', () => {
  const doc = () => loadFixture('map');

  it('merges the bridge snapshot of the real run with the screen from the DOM', async () => {
    const snap: BridgeSnapshot = {
      ok: true,
      version: '3.8',
      screenId: 'map-screen',
      run: readRun(current),
      settings,
      typeChart: null,
      errSeq: 0,
    };
    const bridge = { request: async () => snap } as unknown as BridgeClient;
    const st = await new StateReader(bridge, doc()).read();
    expect(st.bridge).toBe(true);
    expect(st.screen.kind).toBe('map');
    expect(st.version).toBe('3.8');
    expect(st.run?.team).toHaveLength(5);
    expect(st.settings?.autoSkipBattles).toBe(true);
    expect(st.ranked).toBe(false);
  });

  it('without the bridge it still knows the screen, and no run (DOM only, never a guess)', async () => {
    const broken = {
      request: async () => {
        throw new Error('bridge gone');
      },
    } as unknown as BridgeClient;
    const st = await new StateReader(broken, doc()).read();
    expect(st.bridge).toBe(false);
    expect(st.screen.kind).toBe('map');
    expect(st.run).toBeNull();
  });
});
