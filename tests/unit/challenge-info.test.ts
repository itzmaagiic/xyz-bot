// Änderung 30 (D-078, R-270, R-272, R-273): daily and weekly state, read only with the game's own functions.
import { describe, expect, it } from 'vitest';
import { readChallengeInfo, subFlags, type GameGlobals } from '../../src/core/bridge/challenge-info';

// Delibird's Delivery as in WEEKLY_CHALLENGES (2026-12-07)
const delibird = {
  id: 'delibird-delivery',
  seq: 26,
  availableFrom: '2026-12-04',
  name: "Delibird's Delivery",
  gift: { id: 'st-nicholas-2026', amount: 500 },
  subs: [
    {
      id: 'delivery',
      name: "Delibird's Delivery",
      tier: 'Presents',
      delibird: true,
      starter: 225,
      portrait: 'x',
      levelMult: 0.9,
      presents: { first: 3, repeat: 1 },
    },
  ],
};
const trickRoom = {
  id: 'trick-room',
  seq: 25,
  subs: [
    { id: 'trickroom', name: 'Trick Room', trickRoom: true, levelMult: 1, reward: 2000, repeat: 500 },
    { id: 'tr-hard', name: 'Hard', trickRoom: true, levelMult: 1.15, reward: 5000, repeat: 1000, optional: true },
  ],
};

const globals = (over: Partial<GameGlobals> = {}): GameGlobals => ({
  getDailyChallengeType: () => 'Grass',
  isDailyChallengeCleared: () => false,
  getCurrentWeeklyChallenge: () => delibird,
  isWeeklySubCleared: () => false,
  isWeeklyBeaten: () => false,
  weeklyGiftClaimable: () => true,
  ...over,
});

describe('challenge info (bridge, read only)', () => {
  it('reads the daily type, the weekly stages with their mechanics and the claimable gift', () => {
    expect(readChallengeInfo(globals())).toEqual({
      daily: { type: 'Grass', done: false },
      weekly: {
        id: 'delibird-delivery',
        seq: 26,
        beaten: false,
        giftClaimable: true,
        giftAmount: 500,
        subs: [{ id: 'delivery', optional: false, cleared: false, flags: ['delibird'], reward: null, repeat: null }],
      },
    });
  });

  it('mechanics are the flags of a stage, without names, rewards and display data', () => {
    expect(subFlags(trickRoom.subs[0]!)).toEqual(['trickRoom']);
    expect(subFlags({ id: 'x', deck: true, deckPressure: true, gen: 3, levelMult: 1.3 })).toEqual([
      'deck',
      'deckPressure',
      'gen',
    ]);
    const info = readChallengeInfo(
      globals({ getCurrentWeeklyChallenge: () => trickRoom, isWeeklySubCleared: (id: string) => id === 'trickroom' }),
    );
    expect(info.weekly?.subs).toEqual([
      { id: 'trickroom', optional: false, cleared: true, flags: ['trickRoom'], reward: 2000, repeat: 500 },
      { id: 'tr-hard', optional: true, cleared: false, flags: ['trickRoom'], reward: 5000, repeat: 1000 },
    ]);
    expect(info.weekly?.giftAmount).toBe(0);
  });

  it('missing functions or errors give null parts, never an exception', () => {
    expect(readChallengeInfo({})).toEqual({ daily: null, weekly: null });
    const broken = globals({
      getCurrentWeeklyChallenge: () => {
        throw new Error('boom');
      },
    });
    expect(readChallengeInfo(broken).weekly).toBeNull();
    expect(readChallengeInfo(broken).daily).toEqual({ type: 'Grass', done: false });
  });
});
