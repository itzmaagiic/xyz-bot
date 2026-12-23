/**
 * D-082: the player's own input on the page – trusted events outside the bot's overlay. The bot's clicks are
 * synthetic (untrusted) and never count. Read only: the bot only notes the time.
 */
export function isPlayerInput(ev: Event, host: Element | null): boolean {
  if (!ev.isTrusted) return false;
  if (!host) return true;
  return !ev.composedPath().includes(host);
}

/** the events that mean "the player is using the page" */
export const PLAYER_INPUT_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
