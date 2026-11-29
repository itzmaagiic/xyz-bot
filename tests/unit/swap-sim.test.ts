// The swap screen simulates every choice itself (D-057). Live chal18: 12 of 17 swaps after legendary and shiny nodes
// still used the raw-score rule "release weakest", although no simulation had looked at them.
import { describe, expect, it } from 'vitest';
import { detectScreen } from '../../src/core/screens/detector';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { decide, newMemory } from '../../src/core/strategy/engine';
import { SWAP_MARGIN, chooseSwapSim, type SwapSim } from '../../src/core/strategy/swap-sim';
import type { GameState, RunState } from '../../src/core/types';
import { loadFixture, mon } from './helpers';

const opt = (index: number, value: number) => ({ index, current: value, next: 0, value });

describe('chooseSwapSim: the simulated swap choice', () => {
  const sim = (options: SwapSim['options']): SwapSim => ({ incoming: 72, team: [1, 2, 3], options });

  it('keeps the default when no option is clearly better (noise of 20 seeded fights)', () => {
    const r = chooseSwapSim(sim([opt(-1, 0.5), opt(0, 0.5 + SWAP_MARGIN / 2), opt(1, 0.4)]), -1, 2);
    expect(r).toMatchObject({ index: -1 });
  });
  it('takes a clearly better option', () => {
    const r = chooseSwapSim(sim([opt(-1, 0.5), opt(0, 0.7), opt(1, 0.4)]), -1, 2);
    expect(r).toMatchObject({ index: 0 });
    expect(r!.gain).toBeCloseTo(0.2);
  });
  it('never the carry, whatever the simulation says', () => {
    const r = chooseSwapSim(sim([opt(-1, 0.5), opt(1, 0.4), opt(2, 3)]), -1, 2);
    expect(r).toMatchObject({ index: -1 });
  });
  it('a default the simulation did not look at: no answer, the caller keeps its rule', () => {
    expect(chooseSwapSim(sim([opt(-1, 0.5), opt(0, 0.7)]), 1, 2)).toBeNull();
    expect(chooseSwapSim(sim([]), -1, 2)).toBeNull();
  });
  it('equal values: the default stays', () => {
    const r = chooseSwapSim(sim([opt(0, 0.6), opt(-1, 0.6), opt(1, 0.6)]), 1, 2);
    expect(r).toMatchObject({ index: 1 });
  });
});

describe('the swap screen uses the swap simulation (D-057)', () => {
  // swap-de: incoming Tentacool (72); team Bulbasaur 8, Sandshrew 11, Psyduck 11, Nidoran-f 9, Metapod 9, Venonat 9
  const species = [1, 27, 54, 29, 11, 48];
  const team = [
    mon({ speciesId: 1, name: 'Bulbasaur', level: 8, isStarter: true }),
    mon({ speciesId: 27, name: 'Sandshrew', level: 11 }),
    mon({ speciesId: 54, name: 'Psyduck', level: 11 }),
    mon({ speciesId: 29, name: 'Nidoran-f', level: 9 }),
    mon({ speciesId: 11, name: 'Metapod', level: 9 }),
    mon({ speciesId: 48, name: 'Venonat', level: 9 }),
  ];
  const run: RunState = {
    team,
    items: [],
    bag: [],
    badges: 1,
    maxTeamSize: 6,
    currentMap: 1,
    eliteIndex: 0,
    nuzlocke: false,
    mode: 'challenge',
    gen: 1,
    map: null,
    currentNodeId: null,
    catchOffer: null,
  };
  const s = { ...DEFAULT_SETTINGS, mode: 'challenge' as const };
  const swapState = (swapSim: SwapSim | null): { st: GameState; doc: Document } => {
    const doc = loadFixture('swap-de');
    return {
      st: { screen: detectScreen(doc), run, version: '3.9', settings: null, bridge: true, swapSim },
      doc,
    };
  };
  const flat = (v: number) => [-1, 1, 2, 3, 4, 5].map((i) => opt(i, v));

  it('a clearly better member to release than the old rule wins', () => {
    const { st, doc } = swapState(null);
    const plain = decide(st, doc, s, newMemory()) as { index?: number };
    // the old rule's choice scores 0.3, releasing Psyduck (index 2) 0.8
    const options = flat(0.3).map((o) => (o.index === 2 && plain.index !== 2 ? { ...o, value: 0.8 } : o));
    const want = plain.index === 2 ? 3 : 2;
    if (plain.index === 2) options.find((o) => o.index === 3)!.value = 0.8;
    const d = decide(swapState({ incoming: 72, team: species, options }).st, doc, s, newMemory());
    expect(d).toMatchObject({ kind: 'click', selector: '#swap-choices .poke-card', index: want });
    expect((d as { why: string }).why).toContain('swap sim');
    expect((d as { trace?: unknown }).trace).toBeTruthy();
  });

  it('the simulation can keep the team although the old rule would release someone', () => {
    const { st, doc } = swapState(null);
    const plain = decide(st, doc, s, newMemory()) as { index?: number; selector: string };
    expect(plain.selector).toBe('#swap-choices .poke-card'); // Tentacool beats the weakest by raw score
    const options = flat(0.3).map((o) => (o.index === -1 ? { ...o, value: 0.9 } : o));
    const d = decide(swapState({ incoming: 72, team: species, options }).st, doc, s, newMemory());
    expect(d).toMatchObject({ kind: 'click', selector: '#btn-cancel-swap' });
  });

  it('within the margin the old choice stays, with the simulated value in the reason', () => {
    const { st, doc } = swapState(null);
    const plain = decide(st, doc, s, newMemory()) as { index?: number; why: string };
    const d = decide(swapState({ incoming: 72, team: species, options: flat(0.5) }).st, doc, s, newMemory());
    expect(d).toMatchObject({ index: plain.index });
    expect((d as { why: string }).why).toContain(plain.why);
  });

  it('a simulation of another newcomer or another team is ignored', () => {
    const { st, doc } = swapState(null);
    const plain = decide(st, doc, s, newMemory());
    const options = flat(0.3).map((o) => (o.index === -1 ? { ...o, value: 0.9 } : o));
    expect(decide(swapState({ incoming: 999, team: species, options }).st, doc, s, newMemory())).toEqual(plain);
    const other = [...species].reverse();
    expect(decide(swapState({ incoming: 72, team: other, options }).st, doc, s, newMemory())).toEqual(plain);
  });

  it('the plan of the catch is the default the simulation must beat', () => {
    const { doc } = swapState(null);
    const mem = newMemory();
    mem.plannedRelease = { incoming: 72, release: 54, why: 'sim: Tentacool → boss 100 %' };
    const options = flat(0.3).map((o) => (o.index === 2 ? { ...o, value: 0.6 } : o));
    const d = decide(swapState({ incoming: 72, team: species, options }).st, doc, s, mem);
    expect(d).toMatchObject({ index: 2 });
    expect((d as { why: string }).why).toMatch(/as simulated at the catch/);
  });

  it('never releases the carry, even if a stale simulation lists it', () => {
    const { doc } = swapState(null);
    const options = [...flat(0.3), opt(0, 5)];
    const d = decide(swapState({ incoming: 72, team: species, options }).st, doc, s, newMemory());
    expect(d).not.toMatchObject({ index: 0 });
  });
});

describe('ride or die: the challenge forbids releasing (D-057, eigene Idee)', () => {
  it('a full team without release cards keeps the team instead of waiting forever', () => {
    const doc = loadFixture('swap-de');
    doc.querySelector('#swap-choices')!.innerHTML = '';
    const team = Array.from({ length: 6 }, (_, i) => mon({ speciesId: 100 + i, level: 50 }));
    const run: RunState = {
      team,
      items: [],
      bag: [],
      badges: 3,
      maxTeamSize: 6,
      currentMap: 3,
      eliteIndex: 0,
      nuzlocke: false,
      mode: 'challenge',
      gen: 1,
      map: null,
      currentNodeId: null,
      catchOffer: null,
    };
    const st: GameState = { screen: detectScreen(doc), run, version: '3.9', settings: null, bridge: true };
    expect(decide(st, doc, DEFAULT_SETTINGS, newMemory())).toMatchObject({
      kind: 'click',
      selector: '#btn-cancel-swap',
    });
  });
});
