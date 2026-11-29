/**
 * Start badge of the userscript (D-065): on a phone there is no console. A small badge at the top says at once that
 * the script runs, and shows the reason if the start fails or hangs – plain DOM, removed as soon as the overlay is up.
 */
import { noteError } from '../../core/log/note';

export const BOOT_ID = 'pkbot-boot';

export function bootBadge(doc: Document, text: string, bad = false): void {
  try {
    let el = doc.getElementById(BOOT_ID);
    if (!el) {
      el = doc.createElement('div');
      el.id = BOOT_ID;
      el.setAttribute('role', 'status');
      (doc.body || doc.documentElement).appendChild(el);
    }
    el.textContent = text;
    el.setAttribute(
      'style',
      [
        'position:fixed',
        'top:calc(8px + env(safe-area-inset-top, 0px))',
        'left:50%',
        'transform:translateX(-50%)',
        'z-index:2147483646',
        'max-width:calc(100vw - 32px)',
        'padding:8px 14px',
        'border-radius:14px',
        'font:600 14px/1.35 -apple-system,system-ui,sans-serif',
        `background:${bad ? '#7a1d24' : '#1d2340'}`,
        'color:#fff',
        'box-shadow:0 2px 10px rgba(0,0,0,.35)',
        'pointer-events:none',
      ].join(';'),
    );
  } catch (e) {
    noteError('userscript:boot-badge', e); // no DOM yet – nothing to show
  }
}

export function clearBootBadge(doc: Document): void {
  doc.getElementById(BOOT_ID)?.remove();
}
