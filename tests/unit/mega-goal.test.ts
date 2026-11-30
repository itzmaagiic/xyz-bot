// Änderung 20 (D-063): a mega stone belongs to the player once its evolution line was MVP (most damage) in `tier` won
// challenge runs. With the carry build the carry is the MVP – Regigigas and Reshiram have no mega stone, so their wins
// never brought a stone. The mega goal picks the carry from a line whose stone is still missing.
import { describe, expect, it } from 'vitest';
import { choosePcStarter, type MegaProgress, type PcCard, type SpeciesStats } from '../../src/core/strategy/challenge';

const card = (speciesId: number, o: Partial<PcCard> = {}): PcCard => ({
  speciesId,
  shiny: false,
  aurora: false,
  buff: 0,
  mega: false,
  ...o,
});
const st = (hp: number, atk: number, def: number, speed: number, special: number, spdef: number) => ({
  hp,
  atk,
  def,
  speed,
  special,
  spdef,
});
// real base stats (v3.9 dex); the PC lists line roots, the score judges the final form (D-050)
const stats: Record<number, SpeciesStats> = {
  486: { bst: 670, types: ['Normal'], moveType: 'Normal', stats: st(110, 160, 110, 100, 80, 110) },
  443: {
    bst: 300,
    types: ['Dragon', 'Ground'],
    stats: st(58, 70, 45, 42, 40, 45),
    final: { id: 445, name: 'Garchomp', bst: 600, types: ['Dragon', 'Ground'], stats: st(108, 130, 95, 102, 80, 85) },
  },
  384: { bst: 680, types: ['Dragon', 'Flying'], stats: st(105, 150, 90, 95, 150, 90) },
  371: {
    bst: 300,
    types: ['Dragon'],
    stats: st(45, 75, 60, 50, 40, 30),
    final: { id: 373, name: 'Salamence', bst: 600, types: ['Dragon', 'Flying'], stats: st(95, 135, 80, 100, 110, 80) },
  },
  92: {
    bst: 310,
    types: ['Ghost', 'Poison'],
    stats: st(30, 35, 30, 80, 100, 35),
    final: { id: 94, name: 'Gengar', bst: 500, types: ['Ghost', 'Poison'], stats: st(60, 65, 60, 110, 130, 75) },
  },
  353: {
    bst: 295,
    types: ['Ghost'],
    stats: st(44, 75, 35, 45, 63, 33),
    final: { id: 354, name: 'Banette', bst: 455, types: ['Ghost'], stats: st(64, 115, 65, 65, 83, 63) },
  },
};
const stone = (id: string, tier: number, mvp: number, line: number[], o: Partial<MegaProgress['stones'][0]> = {}) => ({
  id,
  tier,
  mvp,
  line,
  owned: mvp >= tier,
  oras: false,
  ...o,
});
const progress = (o: Partial<MegaProgress> = {}): MegaProgress => ({
  bracelet: true,
  oras: false,
  weekend: false,
  stones: [
    stone('garchompite', 10, 6, [443, 444, 445]),
    stone('meteorite', 50, 4, [384], { oras: true }),
    stone('salamencite', 10, 7, [371, 372, 373], { oras: true }),
    stone('gengarite', 10, 35, [92, 93, 94]),
    stone('banettite', 1, 0, [353, 354]),
  ],
  ...o,
});
const pc = [card(486, { buff: 50 }), card(443), card(384), card(371), card(92), card(353)];
const pick = (goal: string, p: MegaProgress | null = progress(), preferred: number | null = null) =>
  choosePcStarter(pc, stats, preferred, null, { goal, progress: p });

describe('mega goal: the carry comes from a line whose stone is still missing (D-063)', () => {
  it('auto: Gible for Garchompite (6 of 10) instead of Regigigas, which has no stone', () => {
    const c = pick('auto');
    expect(pc[c.index]!.speciesId).toBe(443);
    expect(c.why).toMatch(/Knakrack 6\/10/);
  });

  it('owned stones and too weak carries are skipped (Gengar owned, Banette far below the best carry)', () => {
    const c = pick(
      'auto',
      progress({ stones: [stone('gengarite', 10, 35, [92, 93, 94]), stone('banettite', 1, 0, [353, 354])] }),
    );
    expect(pc[c.index]!.speciesId).toBe(486);
    expect(c.why).toMatch(/no viable carry/);
  });

  it('ORAS stones only after tower stage 7: Rayquaza counts once ORAS megas are unlocked', () => {
    const noGible = progress({ stones: [stone('meteorite', 50, 4, [384], { oras: true })] });
    expect(pc[pick('auto', noGible).index]!.speciesId).toBe(486);
    expect(pc[pick('auto', { ...noGible, oras: true }).index]!.speciesId).toBe(384);
  });

  it('a chosen stone wins, even with a weak carry (Banette needs only one MVP win)', () => {
    const c = pick('banettite');
    expect(pc[c.index]!.speciesId).toBe(353);
    expect(c.why).toMatch(/Banette 0\/1/);
  });

  it('a chosen stone that is already owned falls back to auto', () => {
    expect(pc[pick('gengarite').index]!.speciesId).toBe(443);
  });

  it('off, no bracelet or no data: the strongest carry as before', () => {
    expect(pc[pick('off').index]!.speciesId).toBe(486);
    const nb = pick('auto', progress({ bracelet: false }));
    expect(pc[nb.index]!.speciesId).toBe(486);
    expect(nb.why).toMatch(/Mega Bracelet/);
    expect(pc[pick('auto', null).index]!.speciesId).toBe(486);
  });

  it('a starter the user chose stays', () => {
    expect(pc[pick('auto', progress(), 486).index]!.speciesId).toBe(486);
  });

  it('mega weekend: every MVP counts twice, so fewer wins are missing', () => {
    expect(pick('auto', progress({ weekend: true })).why).toMatch(/Knakrack 6\/10, 2 wins/);
  });
});

import { afterEach } from 'vitest';
import { FLAGS } from '../../src/core/flags';

// D-068 (Änderung 23): chal28 gave every Hoenn and Johto run to Reshiram or Regigigas – Garchomp's Dragon move fell
// below MEGA_MIN_CARRY once the champion matchup was applied. Those wins bring no stone, a lost Gible run brings none
// either, so for the mega goal only the Gible win counts. Viability is judged on the plain carry strength; the
// matchup still ranks between mega lines.
describe('mega line against a champion that resists it (D-068)', () => {
  const keep = FLAGS.megaAnyLeague;
  afterEach(() => {
    FLAGS.megaAnyLeague = keep;
  });
  const hoenn = { name: 'Hoenn League', champion: 'Champion Steven', type: 'Steel' };
  const s2: Record<number, SpeciesStats> = {
    ...stats,
    443: { ...stats[443]!, final: { ...stats[443]!.final!, moveType: 'Dragon' } },
    643: { bst: 680, types: ['Dragon', 'Fire'], moveType: 'Fire', stats: st(100, 120, 100, 90, 150, 120) },
  };
  const pc2 = [card(486, { buff: 50 }), card(643), card(443)];
  const go = () => choosePcStarter(pc2, s2, null, hoenn, { goal: 'auto', progress: progress() });

  it('Hoenn: Gible still plays for Garchompite, with the matchup in the reason', () => {
    const c = go();
    expect(pc2[c.index]!.speciesId).toBe(443);
    expect(c.why).toMatch(/Knakrack 6\/10/);
    expect(c.why).toMatch(/Steven \(Steel\): Dragon ×0.5/);
  });

  it('switch off: the matchup decides viability as before (Reshiram)', () => {
    FLAGS.megaAnyLeague = false;
    const c = go();
    expect(pc2[c.index]!.speciesId).toBe(643);
    expect(c.why).toMatch(/no viable carry/);
  });

  it('too weak carries stay out against any champion (Banette)', () => {
    const c = choosePcStarter([card(486, { buff: 50 }), card(353)], stats, null, hoenn, {
      goal: 'auto',
      progress: progress({ stones: [stone('banettite', 1, 0, [353, 354])] }),
    });
    expect(c.index).toBe(0);
  });
});

import { DEFAULT_SETTINGS, normalizeSettings } from '../../src/core/settings';
import { megaProgress } from '../../src/core/bridge/page-bridge';
import { MEGA_STONES } from '../../src/core/data/mega';

describe('mega goal setting and progress (D-063)', () => {
  it('defaults to auto, keeps a stone id, rejects junk', () => {
    expect(DEFAULT_SETTINGS.megaGoal).toBe('auto');
    expect(normalizeSettings({ megaGoal: 'garchompite' }).megaGoal).toBe('garchompite');
    expect(normalizeSettings({ megaGoal: 'off' }).megaGoal).toBe('off');
    expect(normalizeSettings({ megaGoal: '<script>' }).megaGoal).toBe('auto');
    expect(normalizeSettings({ megaGoal: 5 }).megaGoal).toBe('auto');
  });

  it('the static table has the 48 stones of v3.9 with their tiers', () => {
    expect(MEGA_STONES).toHaveLength(48);
    expect(MEGA_STONES.find((s) => s.id === 'garchompite')).toMatchObject({ species: 445, tier: 10 });
    expect(MEGA_STONES.filter((s) => s.tier === 50)).toHaveLength(7);
  });

  /* eslint-disable @typescript-eslint/no-explicit-any */
  it("bridge: reads the game's own state, line MVPs plus token MVPs", () => {
    const G = globalThis as any;
    const keep = Object.fromEntries(
      [
        'MEGA_STONES',
        'ownsMegaStone',
        'megaLineMvpCount',
        'megaTokenMvp',
        '_megaLineSpecies',
        'isMegaBraceletUnlocked',
        'orasMegasUnlocked',
        'megaWeekendActive',
        'getMegaTokens',
      ].map((k) => [k, G[k]]),
    );
    try {
      G.MEGA_STONES = [
        { id: 'garchompite', species: 445, tier: 10 },
        { id: 'meteorite', species: 384, tier: 50, oras: true },
      ];
      G.ownsMegaStone = (s: any) => s.id === 'meteorite';
      G.megaLineMvpCount = (s: any) => (s.id === 'garchompite' ? 6 : 50);
      G.megaTokenMvp = (s: any) => (s.id === 'garchompite' ? 5 : 0);
      G._megaLineSpecies = (id: number) => new Set(id === 445 ? [443, 444, 445] : [id]);
      G.isMegaBraceletUnlocked = () => true;
      G.orasMegasUnlocked = () => false;
      G.megaWeekendActive = () => false;
      G.getMegaTokens = () => 1;
      expect(megaProgress()).toEqual({
        bracelet: true,
        oras: false,
        weekend: false,
        tokens: 1,
        stones: [
          { id: 'garchompite', tier: 10, mvp: 11, owned: false, oras: false, line: [443, 444, 445] },
          { id: 'meteorite', tier: 50, mvp: 50, owned: true, oras: true, line: [384] },
        ],
      });
    } finally {
      for (const [k, v] of Object.entries(keep))
        if (v === undefined) delete G[k];
        else G[k] = v;
    }
  });
});

import { megaStatusFor } from '../../src/core/strategy/challenge';

describe('megaStatusFor: what the overlay shows for the chosen starter (R-262)', () => {
  it('the missing stone of the chosen line, with its count', () => {
    expect(megaStatusFor(443, progress(), 'auto')).toEqual({ name: 'Knakrack', mvp: 6, tier: 10 });
  });
  it('a line without a missing stone, the goal off or no bracelet: nothing', () => {
    expect(megaStatusFor(486, progress(), 'auto')).toBeNull();
    expect(megaStatusFor(92, progress(), 'auto')).toBeNull(); // Gengarite owned
    expect(megaStatusFor(443, progress(), 'off')).toBeNull();
    expect(megaStatusFor(443, progress({ bracelet: false }), 'auto')).toBeNull();
  });
  it('ORAS stones only once unlocked', () => {
    expect(megaStatusFor(384, progress(), 'auto')).toBeNull();
    expect(megaStatusFor(384, progress({ oras: true }), 'auto')).toEqual({ name: 'Rayquaza', mvp: 4, tier: 50 });
  });
});
