// A game screen from the fixtures with the game's public CSS (D-089) and the iPhone userscript on top – the scenes of
// the coverage test (cover.spec.ts) and of the final screenshots (shots.spec.ts, R-183).
import { expect, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixtureHtml } from './game-stub';

export const ROOT = join(import.meta.dirname, '..', '..');
export const CSS = join(ROOT, 'tests', 'fixtures', 'game-css');
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

export async function open(page: Page, fx: string) {
  await page.route(/^https:\/\/(?!(www\.)?pokelike\.xyz)/, (r) => r.abort());
  await page.route(/^https:\/\/(www\.)?pokelike\.xyz\//, (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === '/' || u.pathname === '/index.html')
      return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fixtureHtml(fx) });
    const css = u.pathname.match(/^\/style\/([a-z-]+)\.css$/);
    if (css && existsSync(join(CSS, `${css[1]}.css`)))
      return route.fulfill({ status: 200, contentType: 'text/css', body: readFileSync(join(CSS, `${css[1]}.css`)) });
    if (/\.(png|jpe?g|gif|webp|svg)$/i.test(u.pathname))
      return route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL });
    return route.fulfill({ status: 404, body: '' });
  });
  await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
  const code = readFileSync(join(ROOT, 'dist', 'pokelike-bot.page.user.js'), 'utf8');
  await page.addScriptTag({ content: code });
  await expect(page.locator('#pk-toggle')).toBeVisible({ timeout: 10_000 });
  // the first render folds the sheet on a phone and places the bar; give the placement its frame
  await page.waitForTimeout(800);
}
