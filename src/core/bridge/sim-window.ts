/**
 * R-249, D-085: the seeded window of a simulation. While the bot's seed is set (seedRng), the simulator awaits the
 * game's async generators (wildEnemy, trainerEnemies, getCatchChoices, fetchPokemonById …) only as long as they
 * settle in the microtask queue. The browser runs no timer, event or network callback before that queue is empty,
 * so no game code outside the simulation ever runs with the bot's seed. A generator that would wait for more (a
 * network fetch) ends the window: SimYield is thrown while still in the microtask queue, and the caller's `finally`
 * restores the real seed before anything else can run.
 */

import { noteError } from '../log/note';

export class SimYield extends Error {
  constructor() {
    super('a simulation step would wait for the game – stopped before it could (R-249, D-085)');
    this.name = 'SimYield';
  }
}

let stopped = false;
/**
 * true after a SimYield: the generator that waited still runs on later, so the simulations that use generators stay
 * off for the rest of the page (it must not happen twice; in v3.11 all generator data is local, `__POKEDEX__`)
 */
export const windowStopped = (): boolean => stopped;

/** microtask turns a generator may take; a deep chain of awaits needs a few hundred */
export const MICROTASK_BUDGET = 10_000;

export async function inWindow<T>(p: Promise<T>, budget = MICROTASK_BUDGET): Promise<T> {
  let state: 'wait' | 'ok' | 'err' = 'wait';
  let val: T | undefined;
  let err: unknown;
  Promise.allSettled([p])
    .then(([r]) => {
      if (r!.status === 'fulfilled') {
        state = 'ok';
        val = r!.value;
      } else {
        state = 'err';
        err = r!.reason;
      }
    })
    .catch((e: unknown) => noteError('sim-window:settle', e));
  // each turn is one microtask: the loop never lets a macrotask in
  for (let i = 0; i < budget && state === 'wait'; i++) await Promise.resolve();
  if (state === 'wait') {
    stopped = true;
    noteError('sim-window:yield', new SimYield());
    throw new SimYield();
  }
  if (state === 'err') throw err;
  return val as T;
}
