/**
 * Experiment switches for A/B live tests. Defaults are the shipped behaviour; a build can override them with
 * PKBOT_FLAGS='{"jointOrder":false}' (see scripts/build.mjs).
 */
declare const __PKBOT_FLAGS__: Partial<typeof DEFAULT_FLAGS> | undefined;

// Defaults = best measured live configuration ("A", docs/STRATEGY.md). The others were not better in live A/B.
const DEFAULT_FLAGS = {
  /** search alternative battle orders together with the route */
  jointOrder: false,
  /** trade members that fell far behind */
  trade: false,
  /** core strength = top-3 average level (else team average) */
  top3: false,
  /** route value P × F(level) instead of the additive form */
  multiplicative: false,
  /** lookahead plays a typical next map (from the real end state) before the next boss */
  nextMapRoute: true,
  /** carry build (D-049): levels, relics and catches serve one carry (the starter) */
  carry: true,
  /** a lost fight counts the share of enemy HP removed (D-053) – not better live (chal15/16: 13/30 on, 15/27 off) */
  partialDamage: false,
  /**
   * route value per level the team gains on the way (D-059, Änderung 17): 89 runs won 29 % below Ø Lv 90 at the
   * league entry and 70 % from Lv 95. 2.5 makes one won fight (+2 levels) worth about one item node.
   */
  futureLevel: 2.5,
  /**
   * D-060 (Änderung 18): against a mono-type champion that resists the usual carry (Steven: Steel against Normal),
   * the starter choice weighs the type matchup. Hoenn won 9 of 30 runs with Regigigas (chal14, chal17–chal22).
   */
  leagueStarter: true,
  /**
   * D-061 (Änderung 19): a near-tie between catch options goes to the one that gets clearly further in the league
   * (fights won + HP share removed in the lost one). Kalos: 10 of 10 won with a Dark member (+25 % crit for all).
   */
  leagueReach: true,
  /**
   * D-068 (Änderung 23): a mega line plays against every champion. Viability (MEGA_MIN_CARRY) uses the plain carry
   * strength, the champion matchup only ranks between mega lines. A won run of a line without a stone brings the
   * mega goal nothing, so Reshiram's sure Hoenn win is worth less than Gible's chance there.
   */
  megaAnyLeague: true,
  /**
   * D-069 (Änderung 24): level gain after a won fight like applyLevelGain – wild +1, trainer and boss +2, plus the
   * Lucky Egg / relic bonuses. Off: +2 for every win as before (the simulation overrated battle-heavy routes).
   */
  winLevels: true,
  /**
   * D-072 (Änderung 27): the mega goal ranks lines by expected stones per hour – MVP rate ÷ wins to go ÷ minutes per
   * run – and drops a line below MEGA_MIN_PER_HOUR. A line that fails fast (Magikarp at the first gym, 1.4 min) costs
   * little. Off: per run as in D-070/D-071.
   */
  megaPerHour: true,
  /**
   * D-073 (Änderung 28): badge level "auto" with an open mega goal first climbs the levels not earned yet, up to
   * level 7 (2 mega tokens = 10 MVP wins), with the strongest carry; after 12 failed runs on one level it farms
   * level 1 again. Off: level 1 at once (D-067).
   */
  badgeLadder: true,
  /**
   * D-074 (Änderung 29): at the boss chain that ends the run (the league) the order value counts the chance that the
   * run is won AND the mega line is its MVP (most damage, like the game's pickRunMVP). Off: win chance only (D-043).
   */
  mvpSteer: true,
  /**
   * D-075 (Änderung 29): in a run toward a mega stone the line leads on the map once it reaches half the strongest
   * member's score (and 40 % HP), so it collects the damage for the MVP. Off: the strongest leads (D-049).
   */
  megaLead: true,
  /**
   * D-078 (Änderung 30): Delibird's Delivery – each gift is simulated as a team variant against the next bosses and
   * the league. Off: a fixed rank (transform, get, attack, levels3, item, retype, levels1, shiny, aurora).
   */
  weeklyGiftSim: true,
};

export const FLAGS: typeof DEFAULT_FLAGS = {
  ...DEFAULT_FLAGS,
  ...(typeof __PKBOT_FLAGS__ !== 'undefined' && __PKBOT_FLAGS__ ? __PKBOT_FLAGS__ : {}),
};
