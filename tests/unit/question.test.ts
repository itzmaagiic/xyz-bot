// D-064: in challenges a "?" is a fight about 3 times in 4 (resolveQuestionMark, endless branch). The simulation used
// the story table (48 % harmless) and walked weak, battered teams into them – 4 of 14 early losses of the Gible carry
// in chal26 fell on a "?".
import { describe, expect, it } from 'vitest';
import { questionFightChance, questionOutcome } from '../../src/core/data/question';
import { evaluatePath, type SimData } from '../../src/core/strategy/sim-route';
import type { GameMap } from '../../src/core/types';

const chal = { endless: true, shinyBonus: 0, nuzlocke: false };
const story = { endless: false, shinyBonus: 0, nuzlocke: false };

describe('the "?" node like resolveQuestionMark (v3.9)', () => {
  it('challenge: shiny below 7 %, then 22/52 wild, 20/52 trainer, the rest catch', () => {
    expect(questionOutcome(0.05, chal)).toBe('shiny');
    expect(questionOutcome(0.07 + 0.93 * 0.4, chal)).toBe('battle');
    expect(questionOutcome(0.07 + 0.93 * 0.43, chal)).toBe('trainer');
    expect(questionOutcome(0.07 + 0.93 * 0.8, chal)).toBe('trainer');
    expect(questionOutcome(0.07 + 0.93 * 0.81, chal)).toBe('catch');
    expect(questionOutcome(0.07 + 0.93 * 0.9, { ...chal, nuzlocke: true })).toBe('battle');
  });

  it('the shiny_rate relic widens the shiny share', () => {
    expect(questionOutcome(0.13, { ...chal, shinyBonus: 0.07 })).toBe('shiny');
    expect(questionOutcome(0.13, chal)).toBe('battle');
  });

  it('story: 22 % wild, 20 % trainer, 10 % catch, 13 % item, the rest harmless', () => {
    expect(questionOutcome(0.1, story)).toBe('battle');
    expect(questionOutcome(0.3, story)).toBe('trainer');
    expect(questionOutcome(0.5, story)).toBe('catch');
    expect(questionOutcome(0.6, story)).toBe('item');
    expect(questionOutcome(0.9, story)).toBe('none');
  });

  it('fight chance: about 0.75 in a challenge, 0.42 in the story', () => {
    expect(questionFightChance(chal)).toBeCloseTo(0.93 * (42 / 52));
    expect(questionFightChance({ ...chal, shinyBonus: 0.07 })).toBeCloseTo(0.86 * (42 / 52));
    expect(questionFightChance(story)).toBeCloseTo(0.42);
  });
});

describe('route without a path simulation: a "?" in a challenge counts as the likely fight it is (D-064)', () => {
  const map: GameMap = {
    mapIndex: 3,
    nodes: {
      q: { id: 'q', type: 'question', layer: 1, col: 0, visited: false, accessible: true },
      x: { id: 'x', type: 'boss', layer: 2, col: 0, visited: false, accessible: false },
    },
    edges: [{ from: 'q', to: 'x' }],
  };
  // the team loses every second fight here
  const sim: SimData = { nodeRates: { q: { 0: 0.5 } }, bossNoHeal: { 2: 1, 0: 1 }, bossHeal: {}, bossName: 'Gym' };
  const ctx = { teamSize: 6, maxTeamSize: 6, nuzlocke: false };

  it('survival through the "?" is lower in a challenge than in the story', () => {
    const inStory = evaluatePath(['q', 'x'], map, ctx, sim);
    const inChal = evaluatePath(['q', 'x'], map, { ...ctx, endless: true }, sim);
    expect(inStory.survive).toBeCloseTo(1 - 0.5 * 0.42, 2);
    expect(inChal.survive).toBeCloseTo(1 - 0.5 * 0.93 * (42 / 52), 2);
  });
});
