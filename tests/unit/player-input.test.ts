/** D-082: only the player's own input counts (trusted, outside the bot's overlay) – the bot's clicks never do. */
import { describe, expect, it } from 'vitest';
import { isPlayerInput } from '../../src/core/player-input';

describe('player input (D-082)', () => {
  const host = { id: 'pkbot-root' } as unknown as Element;
  const ev = (isTrusted: boolean, path: unknown[]) => ({ isTrusted, composedPath: () => path }) as unknown as Event;
  it('a trusted touch on the game counts, the bot (untrusted) and the overlay do not', () => {
    expect(isPlayerInput(ev(true, [{}, {}]), host)).toBe(true);
    expect(isPlayerInput(ev(false, [{}]), host)).toBe(false);
    expect(isPlayerInput(ev(true, [{}, host, {}]), host)).toBe(false);
    expect(isPlayerInput(ev(true, [{}]), null)).toBe(true);
  });
});
