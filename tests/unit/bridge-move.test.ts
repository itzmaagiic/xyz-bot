// serializeMon reported every move at tier 1 without signature moves: it called getBestMove(types, stats, tier),
// but the game's signature is getBestMove(types, stats, speciesId, tier, heldItem, shift) (v3.9). Found with D-060.
import { afterEach, describe, expect, it } from 'vitest';
import { serializeMon } from '../../src/core/bridge/page-bridge';

/* eslint-disable @typescript-eslint/no-explicit-any */
const G = globalThis as any;
const reshiram = {
  speciesId: 643,
  name: 'Reshiram',
  level: 50,
  currentHp: 100,
  maxHp: 100,
  types: ['Dragon', 'Fire'],
  baseStats: { hp: 100, atk: 120, def: 100, speed: 90, special: 150, spdef: 120 },
  moveTier: 2,
  heldItem: { id: 'charcoal' },
};

describe('serializeMon: the move the game really uses', () => {
  afterEach(() => {
    delete G.resolveMove;
    delete G.getBestMove;
  });

  it("takes the game's resolveMove (signature moves, TM moves, mega shift)", () => {
    G.resolveMove = (m: any) => ({
      name: m.speciesId === 643 ? 'Blue Flare' : '?',
      power: 130,
      type: 'Fire',
      isSpecial: true,
    });
    expect(serializeMon(reshiram)!.move).toEqual({ name: 'Blue Flare', power: 130, type: 'Fire', isSpecial: true });
  });

  it('falls back to getBestMove with species, tier and held item in the right places', () => {
    const calls: any[][] = [];
    G.getBestMove = (...a: any[]) => {
      calls.push(a);
      return { name: 'Blue Flare', power: 130, type: 'Fire', isSpecial: true };
    };
    expect(serializeMon(reshiram)!.move?.type).toBe('Fire');
    expect(calls[0]!.slice(0, 4)).toEqual([['Dragon', 'Fire'], reshiram.baseStats, 643, 2]);
    expect(calls[0]![4]).toEqual({ id: 'charcoal' });
  });
});
