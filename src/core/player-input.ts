import { GAME_MENUS } from './screens/detector';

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

/** what a player chooses with in the game: buttons, map nodes and choice cards */
const ACTION =
  'button, a[href], select, input, [role="button"], [onclick], .map-node, .item-card, .dex-card, .poke-card, .gift-card, .gym-pick';
/** looking around changes nothing: the top bar and nav icons (they open menus), notices and the tutorial hint */
const VIEW_ONLY =
  '#run-menu-toggle, .map-menu-icons, #btn-fullscreen, [data-menu], .nav-more, #uwr-overlay, #tutorial-overlay';

/**
 * R-213, D-083: the player's click is a choice in the game – the bot would play against them, so it pauses. Opening
 * and using the game's own menus is no choice (the bot waits there, D-082), nor is a tap on empty space (it folds the
 * overlay on a phone).
 */
export function isPlayerChoice(el: Element | null): boolean {
  if (!el?.closest(ACTION)) return false;
  if (el.closest(VIEW_ONLY)) return false;
  const modal = el.closest('.game-modal');
  return !(modal && GAME_MENUS.has(modal.id));
}
