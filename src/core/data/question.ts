/**
 * The "?" node, like the game's resolveQuestionMark (v3.9, D-064). In challenges (endless mode) it is a fight most of
 * the time: shiny 7 % (+7 % each for the Shiny Charm, the shiny_rate relic and the double-shiny challenge), of the
 * rest 22/52 wild, 20/52 trainer, 10/52 catch (a fight in nuzlocke). In the story: 22 % wild, 20 % trainer, 10 %
 * catch, 13 % item, the rest shiny/mega.
 */
export type QuestionOutcome = 'battle' | 'trainer' | 'catch' | 'shiny' | 'item' | 'none';

export interface QuestionContext {
  /** endless mode – every challenge runs in it */
  endless: boolean;
  /** extra shiny chance: 0.07 each for the Shiny Charm, the shiny_rate relic and challengeDoubleShiny */
  shinyBonus: number;
  nuzlocke: boolean;
}

export function questionOutcome(r: number, q: QuestionContext): QuestionOutcome {
  if (q.endless) {
    const shiny = 0.07 + q.shinyBonus;
    if (r < shiny) return 'shiny';
    const x = (r - shiny) / (1 - shiny);
    return x < 22 / 52 ? 'battle' : x < 42 / 52 ? 'trainer' : q.nuzlocke ? 'battle' : 'catch';
  }
  if (r < 0.22) return 'battle';
  if (r < 0.42) return 'trainer';
  if (r < 0.52) return q.nuzlocke ? 'battle' : 'catch';
  if (r < 0.65) return 'item';
  return 'none';
}

/** Chance that a "?" node is a fight. Challenge without shiny bonus ≈ 0.75, story 0.42. */
export function questionFightChance(q: QuestionContext): number {
  if (q.endless) {
    const shiny = Math.min(1, 0.07 + q.shinyBonus);
    return (1 - shiny) * ((q.nuzlocke ? 52 : 42) / 52);
  }
  return q.nuzlocke ? 0.52 : 0.42;
}
