/**
 * ScreenDetector: maps the live DOM to a ScreenInfo. Uses only ids/classes/data attributes – never translated text.
 * Rule: anything not recognised yields kind 'unknown' (screen) or overlay 'unknown-modal'; the bot pauses on both.
 */
import type { OverlayKind, ScreenInfo, ScreenKind } from '../types';

export const SCREEN_IDS: Record<string, ScreenKind> = {
  'title-screen': 'title',
  'history-region-select': 'region-select',
  'endless-stage-select': 'tower-select',
  'trainer-screen': 'trainer',
  'starter-screen': 'starter',
  'map-screen': 'map',
  'battle-screen': 'battle',
  'catch-screen': 'catch',
  'item-screen': 'item',
  'passive-screen': 'passive',
  'swap-screen': 'swap',
  'trade-screen': 'trade',
  'shiny-screen': 'shiny',
  'badge-screen': 'badge',
  'transition-screen': 'transition',
  'elite-prep-screen': 'elite-prep',
  'gameover-screen': 'gameover',
  'win-screen': 'win',
  'stat-buff-screen': 'stat-buff',
  'endless-stage-complete': 'stage-complete',
  'challenge-select': 'challenge-select',
  'weekly-select': 'challenge-level',
  // D-078: Delibird's Delivery weekly (gift nodes) and the endless mode menu
  'gift-screen': 'gift',
  'endless-mode-select': 'endless-menu',
};

/** Fixed-position UI that never blocks the game flow. */
const HARMLESS = new Set([
  'team-hover-card',
  'map-node-tooltip',
  'battle-weather-overlay',
  'achx-banner',
  'dk-banner',
  'overtime-banner',
  'crit-popup',
  'dmg-popup',
  'stat-change-popup',
  'perf-rig-overlay',
  'pkbot-root',
]);

/**
 * D-082: the game's own menus (`mountGameModal`) that only show things and choose nothing. Mostly the player opens
 * them (Mega Bracelet button, app menu), sometimes the game does (new ORAS megas, a mega starter). Their close button
 * only removes the menu. Account, shop, vitamin, voucher and ranked dialogs are not in the list: the bot stays out.
 */
export const GAME_MENUS = new Set([
  'mega-stones-modal',
  'app-menu-modal',
  'pokedex-modal',
  'dex-detail-modal',
  'achievements-modal',
  'achx-goal-modal',
  'hof-modal',
  'item-guide-modal',
  'league-modal',
  'patch-notes-modal',
  'chal-records-modal',
  'passive-info-modal',
  'credits-modal',
  // D-094 (v3.12): the update intro (once per version), the Christmas gift notice (the game credits the 2,000 ₽
  // before it shows it), profile, friends (key G) and the ranked season. Login and cloud save stay unknown: those
  // belong to the player
  'patch-intro-modal',
  'xmas-gift-modal',
  'profile-modal',
  'pk-friends-modal',
  'rk-season-modal',
]);

/** Known blocking overlays → kind. */
const KNOWN_OVERLAYS: { match: (el: Element) => boolean; kind: Exclude<OverlayKind, null> }[] = [
  { match: (el) => el.id === 'tutorial-overlay', kind: 'tutorial' },
  // the move tutor shares the equip modal; when every member already knows the move there is no [data-tutor] button
  // left, but its own skip button is still there (live finding, arena challenge 2026-11-27)
  {
    match: (el) => el.id === 'item-equip-modal' && !!el.querySelector('[data-tutor], #btn-skip-tutor'),
    kind: 'move-tutor',
  },
  { match: (el) => el.id === 'item-equip-modal', kind: 'item-equip' },
  { match: (el) => el.id === 'usable-item-modal', kind: 'usable-item' },
  { match: (el) => el.id === 'evo-overlay' || el.id === 'eevee-choice-overlay', kind: 'evolution' },
  { match: (el) => el.id === 'misclick-confirm-modal', kind: 'misclick-confirm' },
  // D-080 (v3.11): the Ultra Warp Ride refund notice – the game credits the tickets before it shows it, "Thanks!"
  // only removes it. The ride's catch dialog ("Back" opens the ride again) is not a notice: it stays unknown.
  {
    match: (el) => el.id === 'uwr-overlay' && !!el.querySelector('.uwr-back') && !el.querySelector('.uwr-catch-stage'),
    kind: 'notice',
  },
  {
    match: (el) => GAME_MENUS.has(el.id) && !!el.querySelector('.game-modal-header .btn-icon-close'),
    kind: 'game-menu',
  },
];

const OVERLAY_LIKE = /(modal|overlay|dialog|popup|qc-cmp|cmp-container)/i;

export function isShown(el: Element | null | undefined): el is HTMLElement {
  if (!el || !(el as HTMLElement).isConnected) return false;
  const h = el as HTMLElement;
  if (h.hidden) return false;
  if (h.style?.display === 'none' || h.style?.visibility === 'hidden') return false;
  const view = h.ownerDocument?.defaultView;
  if (view?.getComputedStyle) {
    const cs = view.getComputedStyle(h);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
  }
  // a parent with display:none hides us as well
  let p = h.parentElement;
  while (p && p !== h.ownerDocument.body) {
    if (p.style?.display === 'none') return false;
    p = p.parentElement;
  }
  return true;
}

/**
 * Visible AND usable (P3a, GAME_RECON §12.8): the game disables SKIP after the click while the fight goes on – a
 * shown but disabled control is not a click target.
 */
export function isActionable(el: Element | null | undefined): el is HTMLElement {
  if (!isShown(el)) return false;
  if (el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true') return false;
  const view = el.ownerDocument?.defaultView;
  const pe = view?.getComputedStyle ? view.getComputedStyle(el).pointerEvents : el.style?.pointerEvents;
  return pe !== 'none';
}

/** short FNV-1a hash (base 36) – keeps signatures compact */
function shortHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function overlayName(el: Element): string {
  return el.id || String(el.className || el.tagName).split(' ')[0] || el.tagName;
}

/** Finds a blocking overlay among direct body children (and known ids anywhere). */
export function detectOverlay(doc: Document): { kind: OverlayKind; id: string | null } {
  if (isShown(doc.getElementById('poke-maint-overlay')) && doc.documentElement.classList.contains('poke-maint-on')) {
    return { kind: 'unknown-modal', id: 'poke-maint-overlay' };
  }
  const candidates: Element[] = [];
  for (const el of Array.from(doc.body?.children ?? [])) {
    if (el.classList.contains('screen') || HARMLESS.has(el.id)) continue;
    const name = `${el.id} ${typeof el.className === 'string' ? el.className : ''} ${el.getAttribute('role') ?? ''}`;
    if (!OVERLAY_LIKE.test(name)) continue;
    if (el.id === 'poke-maint-overlay') continue;
    if (!isShown(el)) continue;
    candidates.push(el);
  }
  for (const id of [
    'tutorial-overlay',
    'item-equip-modal',
    'usable-item-modal',
    'evo-overlay',
    'eevee-choice-overlay',
    'misclick-confirm-modal',
  ]) {
    const el = doc.getElementById(id);
    if (el && isShown(el) && !candidates.includes(el)) candidates.push(el);
  }
  // static overlays without visible content (empty containers) do not block
  const blocking = candidates.filter((el) => el.children.length > 0);
  if (!blocking.length) return { kind: null, id: null };
  const el = blocking[blocking.length - 1]!; // last in DOM order is on top for equal z-index
  for (const k of KNOWN_OVERLAYS) if (k.match(el)) return { kind: k.kind, id: overlayName(el) };
  return { kind: 'unknown-modal', id: overlayName(el) };
}

export function activeScreenElement(doc: Document): HTMLElement | null {
  const act = Array.from(doc.querySelectorAll<HTMLElement>('.screen.active'));
  return act.length === 1 ? act[0]! : null;
}

function extraSignature(doc: Document, kind: ScreenKind, scr: HTMLElement | null): string {
  if (!scr) return '';
  switch (kind) {
    case 'map':
      return Array.from(scr.querySelectorAll('.map-node--clickable'))
        .map((e) => (e as HTMLElement).dataset.nodeId ?? (e.getAttribute('data-node-id') || ''))
        .join(',');
    case 'battle': {
      // SKIP state (usable / pressed-and-disabled) + battle progress: HP texts change at least every ~2 s (§12.8)
      const skip = doc.getElementById('btn-auto-battle');
      const hp = Array.from(scr.querySelectorAll('.hp-text'))
        .map((e) => (e.textContent ?? '').trim())
        .join('|');
      return [
        isActionable(skip) ? 'skip' : isShown(skip) ? 'skip-off' : '',
        isActionable(doc.getElementById('btn-continue-battle')) ? 'cont' : '',
        `hp:${shortHash(hp)}`,
      ].join('');
    }
    default:
      return String(scr.querySelectorAll('.poke-card,.item-card,button').length);
  }
}

export function detectScreen(doc: Document = document): ScreenInfo {
  const scr = activeScreenElement(doc);
  const screenId = scr?.id ?? null;
  const kind: ScreenKind = (screenId && SCREEN_IDS[screenId]) || 'unknown';
  const ov = detectOverlay(doc);
  const signature = `${screenId ?? '-'}|${ov.id ?? '-'}|${extraSignature(doc, kind, scr)}`;
  return { kind, screenId, overlay: ov.kind, overlayId: ov.id, signature };
}
