// Full team: the swap screen follows the plan of the catch simulation (D-055). Live chal14/15: the simulation
// rated Mantine 0.40 → 1.25 on the league map, then the swap screen kept the team because Mantine's raw score
// was the lowest ("weaker than every member") – the run was lost.
import { describe, expect, it } from 'vitest';
import { detectScreen } from '../../src/core/screens/detector';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { decide, newMemory } from '../../src/core/strategy/engine';
import type { GameState, RunState } from '../../src/core/types';
import { loadFixture, mon } from './helpers';

const s = { ...DEFAULT_SETTINGS, mode: 'challenge' as const };
const runOf = (team: RunState['team'], p: Partial<RunState> = {}): RunState => ({
  team,
  items: [],
  bag: [],
  badges: 0,
  maxTeamSize: 6,
  currentMap: 7,
  eliteIndex: 0,
  nuzlocke: false,
  mode: 'story',
  gen: 1,
  map: null,
  currentNodeId: null,
  catchOffer: null,
  ...p,
});

// catch-en offers Mankey (56), Nidoran-f (29), Doduo (84)
const offer = [
  mon({ speciesId: 56, name: 'Mankey', level: 4 }),
  mon({ speciesId: 29, name: 'Nidoran-f', level: 4 }),
  mon({ speciesId: 84, name: 'Doduo', level: 4 }),
];
const fullTeam = [
  mon({ speciesId: 486, name: 'Regigigas', level: 100, isStarter: true }),
  mon({ speciesId: 130, name: 'Gyarados', level: 96 }),
  mon({ speciesId: 135, name: 'Jolteon', level: 91 }),
  mon({ speciesId: 721, name: 'Volcanion', level: 96 }),
  mon({ speciesId: 481, name: 'Mesprit', level: 96 }),
  mon({ speciesId: 655, name: 'Delphox', level: 96 }),
];
const sim = [
  { index: -1, current: 0.1, next: 0, value: 0.397 },
  { index: 0, current: 0.15, next: 0, value: 0.5 },
  { index: 1, current: 1, next: 0, value: 1.25 },
  { index: 2, current: 0.1, next: 0, value: 0.4 },
];

function catchState(team: RunState['team']): { st: GameState; doc: Document } {
  const doc = loadFixture('catch-en');
  const st: GameState = {
    screen: detectScreen(doc),
    run: runOf(team, { catchOffer: offer }),
    version: '3.9',
    settings: null,
    bridge: true,
    catchSim: sim,
  };
  return { st, doc };
}

describe('catch with a full team remembers whom the simulation replaced (D-055)', () => {
  it('the clear simulated pick is caught and the lowest-level member is planned for release', () => {
    const { st, doc } = catchState(fullTeam);
    const mem = newMemory();
    expect(decide(st, doc, s, mem)).toMatchObject({ kind: 'click', selector: '#catch-choices .poke-card', index: 1 });
    // like simulateCatch: the first member with the lowest level (Jolteon, Lv 91)
    expect(mem.plannedRelease).toMatchObject({ incoming: 29, release: 135 });
  });
  it('never the carry, even when every member has the same level (D-056, live chal17: "release Regigigas")', () => {
    const tied = fullTeam.map((x) => ({ ...x, level: 96 }));
    const { st, doc } = catchState(tied);
    const mem = newMemory();
    decide(st, doc, s, mem);
    expect(mem.plannedRelease).not.toBeNull();
    expect(mem.plannedRelease!.release).not.toBe(486);
  });
  it('with room in the team nothing is planned', () => {
    const { st, doc } = catchState(fullTeam.slice(0, 5));
    const mem = newMemory();
    decide(st, doc, s, mem);
    expect(mem.plannedRelease).toBeNull();
  });
  it('skipping clears an old plan', () => {
    const { st, doc } = catchState(fullTeam);
    st.catchSim = sim.map((o) => (o.index < 0 ? { ...o, value: 2 } : o));
    const mem = newMemory();
    mem.plannedRelease = { incoming: 1, release: 2, why: 'old' };
    expect(decide(st, doc, s, mem)).toMatchObject({ selector: '#btn-skip-catch' });
    expect(mem.plannedRelease).toBeNull();
  });
});

describe('the swap screen releases the planned member (D-055)', () => {
  // swap-de: incoming Tentacool (72); team Bulbasaur 8, Sandshrew 11, Psyduck 11, Nidoran-f 9, Metapod 9, Venonat 9
  const swapState = (): { st: GameState; doc: Document } => {
    const doc = loadFixture('swap-de');
    return { st: { screen: detectScreen(doc), run: null, version: '3.9', settings: null, bridge: false }, doc };
  };
  it('follows the plan, even where the raw score alone would decide differently', () => {
    const { st, doc } = swapState();
    const mem = newMemory();
    mem.plannedRelease = { incoming: 72, release: 54, why: 'sim: Tentacool → boss 100 %' };
    const d = decide(st, doc, s, mem);
    expect(d).toMatchObject({ kind: 'click', selector: '#swap-choices .poke-card', index: 2 });
    expect((d as { why: string }).why).toMatch(/simulat/);
    // a retried click on the same screen decides the same way
    expect(decide(st, doc, s, mem)).toEqual(d);
  });
  it('a plan for another Pokémon is ignored: the old rule decides', () => {
    const { st, doc } = swapState();
    const plain = decide(st, doc, s, newMemory());
    const mem = newMemory();
    mem.plannedRelease = { incoming: 999, release: 54, why: 'other' };
    expect(decide(st, doc, s, mem)).toEqual(plain);
  });
  it('a planned member that is no longer in the team: the old rule decides', () => {
    const { st, doc } = swapState();
    const plain = decide(st, doc, s, newMemory());
    const mem = newMemory();
    mem.plannedRelease = { incoming: 72, release: 999, why: 'gone' };
    expect(decide(st, doc, s, mem)).toEqual(plain);
  });
});
