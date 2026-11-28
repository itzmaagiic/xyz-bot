// Whom a catch replaces with a full team (D-056): never the carry. Live chal17: with every member on the same level
// (all gain +2 per fight) "the first member with the lowest level" was the lead – the carry Regigigas was released
// three times ("release Regigigas for Golem").
import { describe, expect, it } from 'vitest';
import { releaseIndex } from '../../src/core/bridge/release';

const m = (level: number, bst: number, starter = false) => ({ level, bst, starter });
const pick = (team: ReturnType<typeof m>[]) =>
  releaseIndex(
    team,
    (x) => x.starter,
    (x) => x.bst,
  );

describe('releaseIndex: the member a newcomer replaces', () => {
  it('the lowest level goes', () => {
    expect(pick([m(50, 600, true), m(48, 500), m(45, 520), m(49, 400)])).toBe(2);
  });
  it('never the carry, even when it has the lowest level', () => {
    expect(pick([m(40, 670, true), m(48, 500), m(45, 520)])).toBe(2);
  });
  it('a tie on level: the weaker species (base stat total) goes, not the lead', () => {
    expect(pick([m(60, 670, true), m(60, 540), m(60, 405), m(60, 480)])).toBe(2);
  });
  it('a full tie: the member furthest back goes', () => {
    expect(pick([m(60, 670, true), m(60, 500), m(60, 500)])).toBe(2);
  });
  it('without a known carry the rule still works on all members', () => {
    expect(pick([m(60, 600), m(60, 400), m(61, 300)])).toBe(1);
  });
  it('a team of only the carry has nothing to release', () => {
    expect(pick([m(60, 670, true)])).toBe(-1);
    expect(pick([])).toBe(-1);
  });
});
