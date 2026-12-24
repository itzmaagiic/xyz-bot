import { describe, expect, it } from 'vitest';
import { inWindow, SimYield, windowStopped } from '../../src/core/bridge/sim-window';

// R-249, D-085: while the sim seed is set only microtasks run – no timer, event or network callback of the game
describe('seeded window stays in the microtask queue (R-249)', () => {
  it('awaits a generator that settles in microtasks, however deep its chain', async () => {
    const deep = async (n: number): Promise<number> => (n ? (await deep(n - 1)) + 1 : 0);
    await expect(inWindow(deep(50))).resolves.toBe(50);
    await expect(inWindow(Promise.reject(new Error('boom')))).rejects.toThrow('boom');
  });

  it('a generator that waits for a timer or the network ends the window before any game code runs', async () => {
    let seed = 'real';
    const seenByGame: string[] = [];
    setTimeout(() => seenByGame.push(seed), 0); // a game timer that is already due
    const slow = new Promise<number>((r) => setTimeout(() => r(1), 5));
    const sim = async () => {
      seed = 'sim';
      try {
        return await inWindow(slow);
      } finally {
        seed = 'real';
      }
    };
    expect(windowStopped()).toBe(false);
    await expect(sim()).rejects.toBeInstanceOf(SimYield);
    expect(windowStopped()).toBe(true); // the simulations with generators stay off for this page
    await new Promise((r) => setTimeout(r, 10));
    expect(seenByGame).toEqual(['real']);
  });
});

// every await after the sim seed is set must go through inWindow – a scan of the simulator's source keeps it so
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('simulator source: no bare await in a seeded window (R-249)', () => {
  it('awaits after seedRng or a seeding helper only through inWindow', () => {
    const src = readFileSync(join(import.meta.dirname, '../../src/core/bridge/simulator.ts'), 'utf8').split('\n');
    const starts: { line: number; name: string }[] = [];
    src.forEach((l, i) => {
      const m = /^(?:export )?(?:async )?function (\w+)/.exec(l);
      if (m) starts.push({ line: i, name: m[1]! });
    });
    const seeding = /\bseedRng\((?!seed0)|\b(chainRate|leagueStats|orderStats)\(/;
    const bad: string[] = [];
    starts.forEach((f, idx) => {
      const end = starts[idx + 1]?.line ?? src.length;
      let seeded = false;
      for (let i = f.line + 1; i < end; i++) {
        const l = src[i]!;
        if (/^\s*(\/\/|\*)/.test(l)) continue;
        if (seeding.test(l) && !/declare function/.test(l)) seeded = true;
        if (seeded && /\bawait\b/.test(l) && !/inWindow\(/.test(l)) bad.push(`${f.name}:${i + 1}: ${l.trim()}`);
      }
    });
    expect(bad).toEqual([]);
  });
});
