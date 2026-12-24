/**
 * R-215, D-088: when the bot meets a screen it does not know, it keeps a cleaned copy of the page for a new fixture.
 * The copy never carries personal data (R-148): no account name, no other player, no token, no mail address, no
 * typed value, no script and not the bot's own overlay. The live page is never changed – only a clone is cleaned.
 */

/** whole regions with names of other players or the account – removed */
const DROP = [
  'script',
  'noscript',
  'style',
  'link',
  'iframe',
  '#pkbot-root',
  '#rk-embed',
  '.rk-embed',
  '#ranked-match-overlay',
  '[class*="leaderboard"]',
  '[id*="leaderboard"]',
  '[class*="ranked"]',
  '[id*="ranked"]',
  '[class*="friend"]',
  '[id*="friend"]',
];
/** elements whose text may name the player – the text becomes "Gast", the element stays for the selectors */
const NAME_TEXT = [
  '.run-menu-account-label',
  '[class*="username"]',
  '[id*="username"]',
  '[class*="profile-name"]',
  '[id*="profile-name"]',
  '[class*="player-name"]',
  '[class*="account-name"]',
];
const NAME_ATTRS = ['title', 'aria-label', 'alt', 'data-tip', 'value', 'placeholder'];

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
/** long opaque strings: tokens, ids, base64 – never game markup (ids and classes are short words with dashes) */
const TOKEN = /\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{24,}\b/g;
const DATA_URL = /data:[a-z/+.-]+;base64,[A-Za-z0-9+/=]+/g;

export const SNAPSHOT_MAX = 400_000;

export function sanitizeSnapshot(
  doc: Document,
  max = SNAPSHOT_MAX,
): { html: string; redactions: number; truncated: boolean } {
  const root = doc.documentElement.cloneNode(true) as Element;
  let redactions = 0;
  for (const sel of DROP)
    root.querySelectorAll(sel).forEach((e) => {
      e.remove();
      redactions++;
    });
  for (const sel of NAME_TEXT)
    root.querySelectorAll(sel).forEach((e) => {
      if ((e.textContent ?? '').trim()) {
        e.textContent = 'Gast';
        redactions++;
      }
    });
  // account buttons: their labels may say "Logged in as …"
  root.querySelectorAll('[data-menu="account"], .run-menu-btn--account').forEach((e) => {
    for (const a of NAME_ATTRS)
      if (e.hasAttribute(a)) {
        e.setAttribute(a, 'Konto');
        redactions++;
      }
  });
  root.querySelectorAll('input, textarea, select').forEach((e) => {
    if (e.hasAttribute('value')) {
      e.setAttribute('value', '');
      redactions++;
    }
    if (e.tagName === 'TEXTAREA' && e.textContent) {
      e.textContent = '';
      redactions++;
    }
  });
  let html = `<!DOCTYPE html>\n${root.outerHTML}`;
  const scrub = (re: RegExp, by: string) =>
    (html = html.replace(re, () => {
      redactions++;
      return by;
    }));
  scrub(DATA_URL, 'data:,');
  scrub(EMAIL, '[mail]');
  // SVG path data (d="M9 …") is drawing, not a token – it stays as it is
  html = html
    .split(/(\sd="[^"]*")/)
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(TOKEN, () => {
            redactions++;
            return '[token]';
          }),
    )
    .join('');
  const truncated = html.length > max;
  if (truncated) html = html.slice(0, max);
  return { html, redactions, truncated };
}
