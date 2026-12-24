// R-002, R-155, D-089 (UI review round 2): over the game's real layout the bot's bar never sits on the centre of a
// game control the player can tap – on every screen and viewport, also after scrolling a list to its end.
// The game's public stylesheets come from `npm run fetch:game-css` (gitignored, D-089); without them this test is
// skipped and says so. Screenshots of every scene land in test-results/cover/ (npm run e2e:cover).
import { expect, test, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { CSS, ROOT, open } from './scene';

/** D-092: the most of a control's area the bar may touch where no place is free (percent) */
const EDGE_MAX = 10;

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

/**
 * The game controls under the bot's layer – only what the player can tap counts: the game's buttons and cards, and
 * (UI review round 3) the outermost element the game makes tappable by its cursor alone (trade rows, mode cards).
 * `centres`: the bot's layer lies on the control's centre. `edges`: it covers part of it (share of its area).
 */
function covered(page: Page) {
  return page.evaluate(() => {
    const host = document.getElementById('pkbot-root')!;
    const panel = host.shadowRoot!.querySelector('.panel')!.getBoundingClientRect();
    const SEL =
      'button, [role=button], a[href], input, select, [onclick], .map-node--clickable, .run-menu-btn, #run-menu-toggle, .gift-card, .gym-pick, .item-card, .dex-card, .poke-card';
    const TAPPABLE = '[role="button"], [tabindex], [onclick], [data-shortcut], [data-gift]';
    const vw = innerWidth;
    const vh = innerHeight;
    const list = new Set<Element>();
    for (const e of Array.from(document.querySelectorAll(SEL))) {
      if (e.matches('.item-card, .dex-card, .poke-card') && !e.matches(TAPPABLE)) {
        if (getComputedStyle(e).cursor !== 'pointer') continue; // a card for show (team on Game Over)
      }
      list.add(e);
    }
    const scope = document.querySelectorAll('.screen.active, .game-modal, [id$="-overlay"], [id$="-modal"], .modal');
    for (const root of Array.from(scope))
      for (const e of Array.from(root.querySelectorAll('*'))) {
        if (e instanceof SVGElement && !(e instanceof SVGSVGElement)) continue;
        if (getComputedStyle(e).cursor !== 'pointer') continue;
        if (e.parentElement && getComputedStyle(e.parentElement).cursor === 'pointer') continue;
        list.add(e);
      }
    const centres: string[] = [];
    const edges: string[] = [];
    for (const e of list) {
      if (host.contains(e)) continue;
      if ([...list].some((o) => o !== e && o.contains(e))) continue; // the outer control counts once
      const r = e.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x >= vw || y >= vh) continue;
      const stack = document.elementsFromPoint(x, y);
      const game = stack.find((h) => h !== host && !host.contains(h));
      // the control is really on top for the player (not behind a game menu or another layer)
      if (!game || !(game === e || e.contains(game))) continue;
      const w = Math.min(r.right, panel.right) - Math.max(r.left, panel.left);
      const h = Math.min(r.bottom, panel.bottom) - Math.max(r.top, panel.top);
      if (w <= 0 || h <= 0) continue;
      // the player can scroll it out from under the bar: a list with room left in that direction
      let box: Element | null = e.parentElement;
      while (box && box !== document.body) {
        const oy = getComputedStyle(box).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && box.scrollHeight > box.clientHeight + 4) break;
        box = box.parentElement;
      }
      if (box && box !== document.body) {
        const bottom = !!host.shadowRoot?.querySelector('.panel.dock-bottom');
        const room = bottom ? box.scrollHeight - box.clientHeight - box.scrollTop : box.scrollTop;
        if (room > 4) continue;
      }
      const label = (e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      const name = `${e.id || e.className.toString().split(' ')[0] || e.tagName} "${label}"`;
      const onCentre = stack[0] === host || host.contains(stack[0]!);
      if (onCentre) centres.push(name);
      else edges.push(`${name} ${Math.round(((w * h) / (r.width * r.height)) * 100)} %`);
    }
    return { centres, edges };
  });
}

/** UI review round 3: the bot stopped with a reason – the bar with its two lines, or the pill with "!" */
async function stop(page: Page) {
  await page.evaluate(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const app = await (window as any).__pkbotApp;
    app.bot.refresh = async () => app.bot.lastState;
    Object.assign(app.bot.view, {
      status: 'paused',
      pauseKind: 'unsupported',
      pauseReason: 'unsupported screen: test',
      versionWarning: null,
      speedSuggestions: [],
      resetUnguarded: false,
    });
    app.bot.emit();
  });
  await page.waitForTimeout(400);
}

/** every list of the game to its end: the bar looks again when the scrolling stops (D-089) */
async function scrollAll(page: Page) {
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
}

test.describe('the bar covers no game control (R-002, D-089)', () => {
  test.skip(!existsSync(join(CSS, 'main.css')), 'game CSS missing – run `npm run fetch:game-css` (D-089)');

  for (const fx of SCENES)
    for (const state of ['ready', 'stopped'] as const)
      test(`${fx} (${state}): no tappable control under the bar`, async ({ page }, info) => {
        await open(page, fx);
        if (state === 'stopped') await stop(page);
        const phone = (page.viewportSize()?.width ?? 1000) <= 520;
        const shot = (end: string) =>
          join(
            ROOT,
            'test-results',
            'cover',
            `${fx}${state === 'stopped' ? '-stopped' : ''}${end}--${info.project.name}.png`,
          );
        await page.screenshot({ path: shot('') });
        const start = await covered(page);
        await scrollAll(page);
        await page.screenshot({ path: shot('-end') });
        const end = await covered(page);
        info.annotations.push({ type: 'edges', description: JSON.stringify({ start: start.edges, end: end.edges }) });
        expect(start.centres, 'centre covered at the start').toEqual([]);
        expect(end.centres, 'centre covered after scrolling to the end').toEqual([]);
        // D-092: where no place is free (small phones, a full list at its end) the bar may touch an edge – at most
        // EDGE_MAX of a control, never its centre (checked above)
        const tooMuch = (edges: string[]) => edges.filter((e) => Number(e.match(/(\d+) %$/)?.[1] ?? 100) > EDGE_MAX);
        expect(tooMuch(start.edges), 'edge covered at the start').toEqual([]);
        expect(tooMuch(end.edges), 'edge covered after scrolling to the end').toEqual([]);
        // the phone keeps the sheet folded – the bar or the pill is all there is (D-079, D-089)
        if (phone) await expect(page.locator('#pkbot-root .panel')).toHaveClass(/collapsed/);
      });
});

// UI review round 3 (P1): a stop (the bar with two lines, or the pill with "!") moves Start/Pause by 4 px at most
test.describe('no jump of Start/Pause when the bot stops (UI review round 3)', () => {
  test.skip(!existsSync(join(CSS, 'main.css')), 'game CSS missing – run `npm run fetch:game-css` (D-089)');
  for (const fx of ['title', 'map', 'chal-select', 'battle-trainer', 'trade', 'title-app-menu'])
    test(`${fx}: Start/Pause stays where it was`, async ({ page }) => {
      await open(page, fx);
      const at = async () => (await page.locator('#pk-toggle').boundingBox())!;
      const before = await at();
      await stop(page);
      await page.waitForTimeout(1700); // the next look at the place, too
      const after = await at();
      expect(Math.abs(after.y + after.height - (before.y + before.height)), 'bottom edge').toBeLessThanOrEqual(4);
      expect(Math.abs(after.x + after.width - (before.x + before.width)), 'right edge').toBeLessThanOrEqual(4);
      const c = await covered(page);
      expect(c.centres, 'centre covered while stopped').toEqual([]);
    });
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
