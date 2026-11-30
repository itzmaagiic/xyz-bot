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

import { afterEach } from 'vitest';
import { FLAGS } from '../../src/core/flags';
import { MEGA_MIN_PER_HOUR, MEGA_PRIOR_MIN, megaMinutes, megaPerHour } from '../../src/core/strategy/mega-learn';

// Änderung 27 (D-072): stones per hour, not per run. chal26–chal31: a Magikarp run lasted 1.4 min on average (it
// ends at the first gym), a Larvitar run 2.8, a Latios run 5.9. A line that fails fast costs little time.
describe('mega learning: time per run (D-072)', () => {
  const keep = FLAGS.megaPerHour;
  afterEach(() => {
    FLAGS.megaPerHour = keep;
  });

  it('settling adds the minutes since the start; a run over 30 min (bot paused) counts without time', () => {
    let s = startMegaLearn(normalizeMegaLearn(null), { id: 'gyaradosite', mvp: 2 }, 'a:1', 0);
    s = settleMegaLearn(s, progress({ gyaradosite: 2 }), 'a:2', 90_000);
    expect(s.lines.gyaradosite).toEqual({ runs: 1, mvp: 0, timed: 1, min: 1.5 });
    s = startMegaLearn(s, { id: 'gyaradosite', mvp: 2 }, 'a:2', 100_000);
    s = settleMegaLearn(s, progress({ gyaradosite: 3 }), 'a:3', 100_000 + 31 * 60_000);
    expect(s.lines.gyaradosite).toEqual({ runs: 2, mvp: 1, timed: 1, min: 1.5 });
  });

  it('a stored line without time data and junk time values stay valid', () => {
    expect(normalizeMegaLearn({ lines: { a: { runs: 3, mvp: 1 } } }).lines.a).toEqual({ runs: 3, mvp: 1 });
    expect(normalizeMegaLearn({ lines: { a: { runs: 3, mvp: 1, timed: 9, min: -2 } } }).lines.a).toEqual({
      runs: 3,
      mvp: 1,
    });
    expect(normalizeMegaLearn({ lines: { a: { runs: 3, mvp: 1, timed: 2, min: 5.5 } } }).lines.a).toEqual({
      runs: 3,
      mvp: 1,
      timed: 2,
      min: 5.5,
    });
  });

  it('minutes per run: the prior without data, the measured mean with many runs', () => {
    expect(megaMinutes(undefined)).toBe(MEGA_PRIOR_MIN);
    expect(megaMinutes({ runs: 40, mvp: 0, timed: 40, min: 56 })).toBeLessThan(2);
    expect(megaPerHour(0.2, undefined)).toBeCloseTo((0.2 * 60) / MEGA_PRIOR_MIN);
    expect(MEGA_MIN_PER_HOUR).toBe(0.5);
  });

  const magikarp: SpeciesStats = {
    bst: 200,
    types: ['Water'],
    stats: st(20, 10, 55, 80, 15, 20),
    final: { id: 130, name: 'Gyarados', bst: 540, types: ['Water', 'Flying'], stats: st(95, 125, 79, 81, 60, 100) },
  };
  const pc4 = [card(486, { buff: 50 }), card(246, { shiny: true, buff: 13 }), card(129, { shiny: true, buff: 16 })];
  const s4 = { ...stats, 129: magikarp };
  const p4 = progress({ tyranitarite: 0, gyaradosite: 2 });
  const go = (learned: Record<string, { runs: number; mvp: number; timed?: number; min?: number }>) =>
    choosePcStarter(pc4, s4, null, null, { goal: 'auto', progress: p4, learned });

  it('the faster line wins at the same evidence: Magikarp (1.4 min a run) before Larvitar (2.8 min)', () => {
    const learned = {
      tyranitarite: { runs: 12, mvp: 1, timed: 12, min: 34 },
      gyaradosite: { runs: 12, mvp: 2, timed: 12, min: 17 },
    };
    const c = go(learned);
    expect(pc4[c.index]!.speciesId).toBe(129);
    expect(c.why).toMatch(/Garados 2\/10.*MVP in 2 of 12 runs, ~\d\.\d\/h/);
    FLAGS.megaPerHour = false;
    expect(pc4[go(learned).index]!.speciesId).toBe(246); // per run: Larvitar's 5 wins to go weigh more
  });

  it('a line that fails fast is not dropped after 12 runs (12 × 1.4 min, ~1 MVP win per hour still possible)', () => {
    const c = go({ gyaradosite: { runs: 12, mvp: 0, timed: 12, min: 17 }, tyranitarite: { runs: 40, mvp: 0 } });
    expect(pc4[c.index]!.speciesId).toBe(129);
    expect(c.why).toMatch(/dropped Despotar/);
    FLAGS.megaPerHour = false;
    expect(go({ gyaradosite: { runs: 12, mvp: 0, timed: 12, min: 17 } }).why).toMatch(/dropped Garados/);
  });
});
