// Änderung 18 (D-060): the league is rolled before the starter screen (initWorldTournamentTypes runs before
// showStarterSelect, v3.9), so the starter can fit the champion. 149 runs (chal14, chal17–chal22): Hoenn won 9 of 30 –
// Steven's six Steel Pokémon take ×0.5 from Regigigas' Normal moves, on top of their Steel trait (−60 % damage).
import { afterEach, describe, expect, it } from 'vitest';
import { FLAGS } from '../../src/core/flags';
import { championMatchup, choosePcStarter, type PcCard, type SpeciesStats } from '../../src/core/strategy/challenge';

const card = (speciesId: number, o: Partial<PcCard> = {}): PcCard => ({
  speciesId,
  shiny: false,
  aurora: false,
  buff: 0,
  mega: false,
  ...o,
});
// real base stats (v3.9 dex) and the tier-2 move types the game picks (getBestMove: signature moves at tier 2)
const stats: Record<number, SpeciesStats> = {
  486: {
    bst: 670,
    types: ['Normal'],
    moveType: 'Normal',
    stats: { hp: 110, atk: 160, def: 110, speed: 100, special: 80, spdef: 110 },
  },
  643: {
    bst: 680,
    types: ['Dragon', 'Fire'],
    moveType: 'Fire',
    stats: { hp: 100, atk: 120, def: 100, speed: 90, special: 150, spdef: 120 },
  },
  716: {
    bst: 680,
    types: ['Fairy'],
    moveType: 'Fairy',
    stats: { hp: 126, atk: 131, def: 95, speed: 99, special: 131, spdef: 98 },
  },
};
const hoenn = { name: 'Hoenn League', champion: 'Champion Steven', type: 'Steel' };
const johto = { name: 'Johto League', champion: 'Champion Lance', type: 'Dragon' };

describe('championMatchup (D-060)', () => {
  it('a Normal carry against Steel: half damage, neutral defence', () => {
    expect(championMatchup('Normal', ['Normal'], 'Steel')).toBeCloseTo(Math.SQRT1_2);
  });
  it('a Fire carry against Steel: double damage, and Fire resists Steel', () => {
    expect(championMatchup('Fire', ['Dragon', 'Fire'], 'Steel')).toBeCloseTo(2);
  });
  it('an immunity of the carry counts like a strong resistance, not as infinite', () => {
    expect(championMatchup('Fairy', ['Fairy'], 'Dragon')).toBeCloseTo(Math.sqrt(2 / 0.25));
  });
  it('unknown move type: neutral', () => {
    expect(championMatchup(undefined, ['Normal'], 'Steel')).toBe(1);
  });
});

describe('PC starter fits the league champion (D-060)', () => {
  const keep = FLAGS.leagueStarter;
  afterEach(() => {
    FLAGS.leagueStarter = keep;
  });

  it('Hoenn: Reshiram instead of Regigigas, with the reason', () => {
    const c = choosePcStarter([card(486, { buff: 50 }), card(643)], stats, null, hoenn);
    expect(c.index).toBe(1);
    expect(c.why).toMatch(/Steven/);
    expect(c.why).toMatch(/Steel/);
  });

  it('Johto: Normal hits Dragon neutrally – the usual carry stays (only a resisted carry is replaced)', () => {
    expect(choosePcStarter([card(486, { buff: 50 }), card(643), card(716)], stats, null, johto).index).toBe(0);
  });

  it('a champion of mixed types: nothing changes', () => {
    const kanto = { name: 'Kanto League', champion: 'Champion Blue', type: null };
    expect(choosePcStarter([card(486, { buff: 50 }), card(643)], stats, null, kanto).index).toBe(0);
  });

  it('a starter the user chose stays, even against Steven', () => {
    expect(choosePcStarter([card(486), card(643)], stats, 486, hoenn).index).toBe(0);
  });

  it('no better match in the PC: the usual carry stays', () => {
    expect(choosePcStarter([card(486), card(716)], stats, null, hoenn).index).toBe(0);
  });

  it('switch off: the old choice', () => {
    FLAGS.leagueStarter = false;
    expect(choosePcStarter([card(486, { buff: 50 }), card(643)], stats, null, hoenn).index).toBe(0);
  });
});
