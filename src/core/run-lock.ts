/**
 * R-108, R-229 (D-090): only one bot plays a save at a time.
 * - Across tabs: the Web Locks API (one holder per origin, the game's save is per origin). The bot holds the lock
 *   while it runs and lets go on every pause, so ▶ in another tab works once this one stops. No storage is touched.
 * - On one page: the extension (isolated world) and the userscript (page world) share the DOM – the first claims
 *   the page with an attribute on <html>, the second stays off.
 */
import { noteError } from './log/note';

export interface RunLock {
  /** true: this bot may play (it holds the lock, or the browser has no Web Locks) */
  acquire(): Promise<boolean>;
  release(): void;
}

const NAME = 'pkbot-play';

type Locks = {
  request(name: string, opts: { ifAvailable: boolean }, cb: (lock: unknown) => unknown): Promise<unknown>;
};

export function webRunLock(nav: Navigator | undefined): RunLock {
  let letGo: (() => void) | null = null;
  return {
    acquire() {
      if (letGo) return Promise.resolve(true);
      const locks = (nav as { locks?: Locks } | undefined)?.locks;
      if (!locks || typeof locks.request !== 'function') return Promise.resolve(true);
      return new Promise<boolean>((resolve) => {
        locks
          .request(NAME, { ifAvailable: true }, (lock) => {
            if (!lock) {
              resolve(false);
              return undefined;
            }
            resolve(true);
            // held until release(): the promise the callback returns keeps the lock
            return new Promise<void>((done) => {
              letGo = () => {
                letGo = null;
                done();
              };
            });
          })
          // a refused request (e.g. a sandboxed frame) must not stop the bot – it plays without the lock
          .catch((e: unknown) => {
            noteError('run-lock', e);
            resolve(true);
          });
      });
    },
    release() {
      letGo?.();
    },
  };
}

/** claims the page for this bot; returns who already runs on it (null: this one is the first) */
export function claimPage(doc: Document, who: string): string | null {
  const root = doc.documentElement;
  const owner = root.getAttribute('data-pkbot');
  if (owner) return owner;
  root.setAttribute('data-pkbot', who);
  return null;
}
