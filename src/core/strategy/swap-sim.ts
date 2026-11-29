/**
 * The swap screen with a full team, decided by the game's own battle engine (D-057): keep the team (index -1) or
 * let the newcomer replace member i. The bridge simulates every option with the same seeds; this picks one.
 */

export interface SwapSimOption {
  /** -1 = keep the team, otherwise the team index the newcomer replaces */
  index: number;
  current: number;
  next: number;
  league?: number | null;
  /** share of full league clears (D-058) */
  clear?: number | null;
  /** current + 0.6·next + league term, like the catch simulation */
  value: number;
}

export interface SwapSim {
  /** species of the newcomer the simulation used */
  incoming: number;
  /** species of the team, in order, when it was simulated */
  team: number[];
  options: SwapSimOption[];
}

/**
 * Gain an option needs over the default before it replaces it: 20 seeded fights per boss leave some noise, and the
 * default (the catch plan or the old rule) is the decision the rest of the bot already counted on.
 */
export const SWAP_MARGIN = 0.03;

/**
 * The default choice unless another option is clearly better. Never the carry. Null when the simulation did not
 * look at the default – then the caller keeps its own rule.
 */
export function chooseSwapSim(
  sim: SwapSim,
  defaultIndex: number,
  carry: number,
): { index: number; gain: number } | null {
  const opts = sim.options.filter((o) => carry < 0 || o.index !== carry);
  const def = opts.find((o) => o.index === defaultIndex);
  if (!def) return null;
  let best = def;
  for (const o of opts) if (o.value > best.value) best = o;
  const gain = best.value - def.value;
  return gain >= SWAP_MARGIN ? { index: best.index, gain } : { index: def.index, gain: 0 };
}
