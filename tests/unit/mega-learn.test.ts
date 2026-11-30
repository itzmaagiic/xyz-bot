// Änderung 25 (D-070): the mega goal learns from its own runs. chal28–chal30: after Garchompite the auto goal chose
// Larvitar (2 of 18 won, never MVP) and Magikarp (0 of 7). The carry formula judges the final form, a run is lost on
// the way. The bot counts per stone how many runs its line started and how many of them brought an MVP win, and
// weighs the prior (carry strength²) with that evidence.
import { describe, expect, it } from 'vitest';
import {
  MEGA_LEARN_K,
  MEGA_MIN_RATE,
  megaRate,
  normalizeMegaLearn,
  settleMegaLearn,
  startMegaLearn,
} from '../../src/core/strategy/mega-learn';
import { choosePcStarter, type MegaProgress, type PcCard, type SpeciesStats } from '../../src/core/strategy/challenge';

const progress = (mvp: Record<string, number>, owned: string[] = []): MegaProgress => ({
  bracelet: true,
  oras: false,
  weekend: false,
  stones: Object.entries(mvp).map(([id, n]) => ({
    id,
    tier: id === 'tyranitarite' ? 5 : 10,
    mvp: n,
    owned: owned.includes(id),
    oras: false,
    line: id === 'tyranitarite' ? [246, 247, 248] : id === 'gyaradosite' ? [129, 130] : [443, 444, 445],
  })),
});

describe('mega learning store (D-070)', () => {
  it('normalizes junk to an empty store', () => {
    expect(normalizeMegaLearn(null)).toEqual({ lines: {}, pending: null });
    expect(normalizeMegaLearn({ lines: { x: { runs: 'a' } }, pending: 5 })).toEqual({ lines: {}, pending: null });
    expect(
      normalizeMegaLearn({
        lines: { garchompite: { runs: 3, mvp: 1 } },
        pending: { stone: 'garchompite', mvp: 6, visit: 'a:1' },
      }),
    ).toEqual({ lines: { garchompite: { runs: 3, mvp: 1 } }, pending: { stone: 'garchompite', mvp: 6, visit: 'a:1' } });
  });

  it('a run with an MVP win: runs +1, mvp +1 (mega weekend +2 still counts once)', () => {
    let s = startMegaLearn(normalizeMegaLearn(null), { id: 'garchompite', mvp: 6 }, 'a:1');
    s = settleMegaLearn(s, progress({ garchompite: 8 }), 'a:2');
    expect(s.lines.garchompite).toEqual({ runs: 1, mvp: 1 });
    expect(s.pending).toBeNull();
  });

  it('a run without: runs +1 only; the stone owned afterwards also counts as a win', () => {
    let s = startMegaLearn(normalizeMegaLearn(null), { id: 'tyranitarite', mvp: 0 }, 'a:1');
    s = settleMegaLearn(s, progress({ tyranitarite: 0 }), 'a:2');
    expect(s.lines.tyranitarite).toEqual({ runs: 1, mvp: 0 });
    s = startMegaLearn(s, { id: 'garchompite', mvp: 9 }, 'a:2');
    s = settleMegaLearn(s, progress({ garchompite: 10 }, ['garchompite']), 'a:3');
    expect(s.lines.garchompite).toEqual({ runs: 1, mvp: 1 });
  });

  it('the same starter screen settles only once', () => {
    let s = startMegaLearn(normalizeMegaLearn(null), { id: 'tyranitarite', mvp: 0 }, 'a:1');
    s = settleMegaLearn(s, progress({ tyranitarite: 0 }), 'a:2');
    s = startMegaLearn(s, { id: 'tyranitarite', mvp: 0 }, 'a:2');
    s = settleMegaLearn(s, progress({ tyranitarite: 0 }), 'a:2'); // second tick on the same screen
    expect(s.lines.tyranitarite).toEqual({ runs: 1, mvp: 0 });
  });

  it('no progress data or an unknown stone: nothing is counted, a stale pending is dropped', () => {
    const s0 = startMegaLearn(normalizeMegaLearn(null), { id: 'tyranitarite', mvp: 0 }, 'a:1');
    expect(settleMegaLearn(s0, null, 'a:2')).toEqual(s0);
    expect(settleMegaLearn(s0, progress({ garchompite: 6 }), 'a:2')).toEqual({ lines: {}, pending: null });
  });

  it('a starter without a mega target clears the pending run', () => {
    const s = startMegaLearn(normalizeMegaLearn(null), { id: 'tyranitarite', mvp: 0 }, 'a:1');
    expect(startMegaLearn(s, null, 'a:1').pending).toBeNull();
  });

  it('rate: the prior without runs, the evidence with many', () => {
    expect(megaRate(0.27, undefined)).toBeCloseTo(0.27);
    expect(megaRate(0.27, { runs: 18, mvp: 0 })).toBeCloseTo((MEGA_LEARN_K * 0.27) / (18 + MEGA_LEARN_K));
    expect(megaRate(0.37, { runs: 20, mvp: 10 })).toBeGreaterThan(0.45);
    expect(MEGA_MIN_RATE).toBe(0.05);
  });
});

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
const stats: Record<number, SpeciesStats> = {
  486: { bst: 670, types: ['Normal'], moveType: 'Normal', stats: st(110, 160, 110, 100, 80, 110) },
  246: {
    bst: 300,
    types: ['Rock', 'Ground'],
    stats: st(50, 64, 50, 41, 45, 50),
    final: { id: 248, name: 'Tyranitar', bst: 600, types: ['Rock', 'Dark'], stats: st(100, 134, 110, 61, 95, 100) },
  },
  443: {
    bst: 300,
    types: ['Dragon', 'Ground'],
    stats: st(58, 70, 45, 42, 40, 45),
    final: { id: 445, name: 'Garchomp', bst: 600, types: ['Dragon', 'Ground'], stats: st(108, 130, 95, 102, 80, 85) },
  },
};
const pc = [card(486, { buff: 50 }), card(246, { shiny: true, buff: 13 }), card(443, { shiny: true, buff: 50 })];

describe('the mega goal weighs what its lines achieved (D-070)', () => {
  const p = progress({ tyranitarite: 0, garchompite: 9 });
  const pick = (learned: Record<string, { runs: number; mvp: number }> | null, pr: MegaProgress = p) =>
    choosePcStarter(pc, stats, null, null, { goal: 'auto', progress: pr, learned });

  it('without runs: as before (Garchomp, 1 win to go)', () => {
    expect(pc[pick(null).index]!.speciesId).toBe(443);
  });

  it('a line that never brought an MVP in many runs drops out (Larvitar 0 of 30)', () => {
    const only = progress({ tyranitarite: 0 });
    const c = pick({ tyranitarite: { runs: 30, mvp: 0 } }, only);
    expect(pc[c.index]!.speciesId).toBe(486);
    expect(c.why).toMatch(/Despotar.*0 of 30/);
  });

  it('a few failed runs are not enough to drop it', () => {
    const only = progress({ tyranitarite: 0 });
    const c = pick({ tyranitarite: { runs: 2, mvp: 0 } }, only);
    expect(pc[c.index]!.speciesId).toBe(246);
    expect(c.why).toMatch(/MVP in 0 of 2 runs/);
  });

  it('evidence re-orders the lines: a line that keeps winning beats a stronger prior', () => {
    const two = progress({ tyranitarite: 0, garchompite: 2 });
    expect(pc[pick(null, two).index]!.speciesId).toBe(246); // 8 wins left for Garchomp, 5 for Tyranitar
    const c = pick({ tyranitarite: { runs: 6, mvp: 0 }, garchompite: { runs: 10, mvp: 6 } }, two);
    expect(pc[c.index]!.speciesId).toBe(443);
  });

  // D-071: chal31a/c dropped Larvitar (Despotarit, 5 to go) after 7 runs without an MVP win and played Latios for
  // Latiosite (50 to go): 1 MVP win in 13 Latios and Latias runs. By the rank value Larvitar was still ahead.
  it('7 failed runs do not drop the line closest to its stone in favour of a 50-win stone (chal31)', () => {
    const latios: SpeciesStats = {
      bst: 600,
      types: ['Dragon', 'Psychic'],
      stats: st(80, 90, 80, 110, 130, 110),
    };
    const pc3 = [...pc, card(381, { buff: 50 })];
    const s3 = { ...stats, 381: latios };
    const p3: MegaProgress = {
      ...progress({ tyranitarite: 0 }),
      stones: [
        ...progress({ tyranitarite: 0 }).stones,
        { id: 'latiosite', tier: 50, mvp: 0, owned: false, oras: false, line: [381] },
      ],
    };
    const c = choosePcStarter(pc3, s3, null, null, {
      goal: 'auto',
      progress: p3,
      learned: { tyranitarite: { runs: 7, mvp: 0 } },
    });
    expect(pc3[c.index]!.speciesId).toBe(246);
    expect(c.why).toMatch(/Despotar 0\/5.*MVP in 0 of 7 runs/);
  });

  it('a stone the user chose stays, whatever the evidence', () => {
    const c = choosePcStarter(pc, stats, null, null, {
      goal: 'tyranitarite',
      progress: p,
      learned: { tyranitarite: { runs: 30, mvp: 0 } },
    });
    expect(pc[c.index]!.speciesId).toBe(246);
  });
});
