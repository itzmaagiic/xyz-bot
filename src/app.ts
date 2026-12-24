/** Shared bootstrap used by both targets. */
import { BotController } from './core/bot';
import { BridgeClient } from './core/bridge/client';
import { installGlobalErrorHandlers } from './core/log/global-errors';
import { noteError, noteRejection } from './core/log/note';
import { claimPage, webRunLock } from './core/run-lock';
import type { Platform } from './platform/types';
import { Overlay } from './ui/overlay';
import { toast } from './ui/toast';

export interface App {
  bot: BotController;
  overlay: Overlay;
}

/**
 * A failed start must not vanish as an unhandled rejection (R-199): note it, log it to the console and tell the user
 * with a toast – the overlay may not exist yet.
 */
export function reportStartFailure(e: unknown, doc: Document = document): void {
  if (e instanceof PageOwned) return; // D-090: the other build plays here – said once already, no failure
  noteError('app:start', e);
  const msg = e instanceof Error ? e.message : String(e);
  console.error('[pkbot] start failed', e);
  toast(`Pokelike Bot konnte nicht starten: ${msg}`, 8000, doc);
}

/** D-090: the extension and the userscript both run on this page – the second stays off on purpose */
export class PageOwned extends Error {}

/** Debounce so a key that reaches both chrome.commands and the page only acts once. */
function once(fn: () => void, ms = 350): () => void {
  let last = 0;
  return () => {
    const now = Date.now();
    if (now - last < ms) return;
    last = now;
    fn();
  };
}

export async function startApp(platform: Platform, doc: Document = document): Promise<App> {
  const w = doc.defaultView as (Window & { __pkbotApp?: Promise<App> }) | null;
  if (w?.__pkbotApp) return w.__pkbotApp; // never start twice in one world (re-injection)
  // D-090: the extension and the userscript on one page – both worlds share the DOM, the first one plays
  const owner = claimPage(doc, platform.name === 'userscript' ? 'Userscript' : 'Erweiterung');
  if (owner) {
    const msg = `Pokelike-Bot läuft hier schon (${owner}). Dieser bleibt aus.`;
    console.info(`[pkbot] ${msg}`);
    toast(msg, 6000, doc);
    return Promise.reject(new PageOwned(`pkbot: ${owner} owns this page`));
  }
  const p = (async () => {
    let overlay: Overlay | null = null;
    const bridgeOk = await platform.ensureBridge();
    const client = new BridgeClient(doc);
    const ready = bridgeOk && (await client.waitReady(4000));
    const bot = new BotController(
      {
        ...platform,
        notify: async (title, body) => {
          const sys = await platform.notify(title, body);
          // no system notification: a toast – unless the overlay is on screen and already says it (UI review 2)
          if (!sys && !overlay?.isVisible()) toast(`${title}: ${body}`, 6000, doc);
          return true;
        },
      },
      ready ? client : null,
      doc,
    );
    // D-090: one playing bot per save across tabs (Web Locks, per origin)
    bot.runLock = webRunLock(w?.navigator);
    // R-200: whatever no code handled in the bot's world is logged and reported (game errors are left alone)
    bot.onUnexpectedToast = (t) => toast(t, 6000, doc);
    if (w) installGlobalErrorHandlers(w, (where, e) => bot.reportUnexpected(where, e));
    overlay = new Overlay(bot, platform, doc, { throttle: true });
    overlay.mount();
    await bot.init();
    bot.log.info(`pokelike bot ready (${platform.name}, ${ready ? 'bridge' : 'DOM fallback'})`);
    if (!ready) bot.log.warn('page bridge unavailable – running on DOM data only (weaker decisions)');
    platform.registerShortcuts({
      toggle: once(() => bot.toggle()),
      step: once(() => noteRejection('app:step', bot.step())),
      toggleOverlay: once(() => overlay.toggleVisible()),
    });
    return { bot, overlay };
  })();
  if (w) w.__pkbotApp = p;
  return p;
}
