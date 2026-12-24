// R-002, R-155, D-089 (UI review round 2): over the game's real layout the bot's bar never sits on the centre of a
// game control the player can tap – on every screen and viewport, also after scrolling a list to its end.
// The game's public stylesheets come from `npm run fetch:game-css` (gitignored, D-089); without them this test is
// skipped and says so. Screenshots of every scene land in test-results/cover/ (npm run e2e:cover).
import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixtureHtml } from './game-stub';

const ROOT = join(import.meta.dirname, '..', '..');
const CSS = join(ROOT, 'tests', 'fixtures', 'game-css');
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** the screens a player meets in a challenge run, the game menus, and the ones the review found covered */
const SCENES = [
  'title',
  'title-app-menu',
  'title-mega-menu',
  'settings-modal',
  'chal-select',
  'chal-level',
  'chal-starter-pc',
  'chal-relic-0',
  'map',
  'battle-trainer',
  'catch-de',
  'item',
  'swap-de',
  'trade',
  'shiny',
  'badge',
  'gift-options',
  'gift-sleigh',
  'elite-prep',
  'gameover',
  'tower-select',
  'region-select',
];

async function open(page: Page, fx: string) {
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

/** the game controls whose centre lies under the bot's layer – only what the player can tap counts */
function coveredCentres(page: Page) {
  return page.evaluate(() => {
    const host = document.getElementById('pkbot-root')!;
    const SEL =
      'button, [role=button], a[href], input, select, [onclick], .map-node--clickable, .run-menu-btn, #run-menu-toggle, .gift-card, .gym-pick, .item-card, .dex-card, .poke-card';
    const TAPPABLE = '[role="button"], [tabindex], [onclick], [data-shortcut], [data-gift]';
    const vw = innerWidth;
    const vh = innerHeight;
    const out: string[] = [];
    for (const e of Array.from(document.querySelectorAll(SEL))) {
      if (host.contains(e)) continue;
      if (e.matches('.item-card, .dex-card, .poke-card') && !e.matches(TAPPABLE)) {
        if (getComputedStyle(e).cursor !== 'pointer') continue; // a card for show (team on Game Over)
      }
      const r = e.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x >= vw || y >= vh) continue;
      const stack = document.elementsFromPoint(x, y);
      const game = stack.find((h) => h !== host && !host.contains(h));
      // the control is really on top for the player (not behind a game menu or another layer) …
      if (!game || !(game === e || e.contains(game))) continue;
      // … and the bot's layer lies over its centre …
      if (stack[0] === host || host.contains(stack[0]!)) {
        // … unless the player can scroll it out from under the bar: a list with room left in that direction
        let list: Element | null = e.parentElement;
        while (list && list !== document.body) {
          const oy = getComputedStyle(list).overflowY;
          if ((oy === 'auto' || oy === 'scroll') && list.scrollHeight > list.clientHeight + 4) break;
          list = list.parentElement;
        }
        if (list && list !== document.body) {
          const bottom = !!host.shadowRoot?.querySelector('.panel.dock-bottom');
          const room = bottom ? list.scrollHeight - list.clientHeight - list.scrollTop : list.scrollTop;
          if (room > 4) continue;
        }
        const label = (e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 24);
        out.push(`${e.id || e.className.toString().split(' ')[0] || e.tagName} "${label}"`);
      }
    }
    return out;
  });
}

test.describe('the bar covers no game control (R-002, D-089)', () => {
  test.skip(!existsSync(join(CSS, 'main.css')), 'game CSS missing – run `npm run fetch:game-css` (D-089)');

  for (const fx of SCENES) {
    test(`${fx}: no centre of a tappable control under the bar`, async ({ page }, info) => {
      await open(page, fx);
      const phone = (page.viewportSize()?.width ?? 1000) <= 520;
      await page.screenshot({ path: join(ROOT, 'test-results', 'cover', `${fx}--${info.project.name}.png`) });
      expect(await coveredCentres(page), 'covered at the start').toEqual([]);
      // scroll every list of the game to its end: the bar looks again when the scrolling stops (D-089)
      await page.evaluate(() => {
        const all = [document.scrollingElement ?? document.documentElement, ...document.querySelectorAll('*')];
        for (const el of all) {
          if (el.closest('#pkbot-root')) continue;
          const oy = getComputedStyle(el).overflowY;
          const root = el === document.scrollingElement || el === document.documentElement;
          if ((root || oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 4)
            el.scrollTop = el.scrollHeight;
        }
      });
      await page.waitForTimeout(700);
      await page.screenshot({ path: join(ROOT, 'test-results', 'cover', `${fx}-end--${info.project.name}.png`) });
      expect(await coveredCentres(page), 'covered after scrolling to the end').toEqual([]);
      // the phone keeps the sheet folded – the bar or the pill is all there is (D-079, D-089)
      if (phone) await expect(page.locator('#pkbot-root .panel')).toHaveClass(/collapsed/);
    });
  }
});

// UI review round 2 (P1): Start/Pause stays under the thumb – opening the sheet or another tab moves no button
test.describe('no jump of Start/Pause (UI review round 2)', () => {
  test.skip(!existsSync(join(CSS, 'main.css')), 'game CSS missing – run `npm run fetch:game-css` (D-089)');
  for (const fx of ['title', 'map', 'chal-select']) {
    test(`${fx}: opening the sheet and switching tabs keeps Start/Pause in place`, async ({ page }) => {
      test.skip((page.viewportSize()?.width ?? 1000) > 520, 'phone only: the desktop panel starts open');
      await open(page, fx);
      const at = async () => (await page.locator('#pk-toggle').boundingBox())!;
      const before = await at();
      await page.locator('#pkbot-root .hud-main').click();
      await expect(page.locator('#pkbot-root .panel')).toHaveClass(/\bopen\b/);
      await page.waitForTimeout(300);
      const opened = await at();
      // the pill is 4 px lower than the bar – no jump the thumb notices
      expect(Math.abs(opened.y - before.y), 'after opening').toBeLessThanOrEqual(4);
      for (const tab of ['goals', 'settings', 'run']) {
        await page.locator(`#pkbot-root [data-tab="${tab}"]`).click();
        await page.waitForTimeout(250);
        expect(Math.abs((await at()).y - before.y), `tab ${tab}`).toBeLessThanOrEqual(4);
      }
    });
  }
});
