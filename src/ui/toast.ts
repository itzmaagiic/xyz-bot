/** In-page toasts (used by the userscript instead of system notifications, and for small confirmations). */
let host: HTMLElement | null = null;

export function toast(text: string, ms = 4000, doc: Document = document): void {
  if (!host || !host.isConnected) {
    host = doc.createElement('div');
    host.id = 'pkbot-toasts';
    host.setAttribute(
      'style',
      // UI review round 2: below the notch and the status bar, never takes a tap (the game's icons stay usable)
      'position:fixed;top:max(12px, calc(env(safe-area-inset-top) + 8px));left:50%;transform:translateX(-50%);z-index:2147483646;display:flex;flex-direction:column;gap:8px;pointer-events:none;max-width:calc(100vw - 32px);',
    );
    doc.body.appendChild(host);
  }
  const el = doc.createElement('div');
  el.setAttribute('role', 'status');
  // UI review round 3: the overlay's tokens (--surface, --line, --fg) and its body text – 16 px on a phone, 14 px else
  const phone = (doc.defaultView?.innerWidth ?? 1024) <= 520;
  el.setAttribute(
    'style',
    `background:#1c2347;color:#eef1fb;border:1px solid #2f3a6b;border-radius:12px;padding:12px 16px;font:${phone ? 16 : 14}px/1.4 system-ui,-apple-system,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35);opacity:0;transition:opacity .2s;`,
  );
  el.textContent = text;
  host.appendChild(el);
  requestAnimationFrame(() => (el.style.opacity = '1'));
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 250);
  }, ms);
}
