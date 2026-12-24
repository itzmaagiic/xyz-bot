import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serveFixture } from './game-stub';
import { evaluateInUserscriptWorld, injectUserscript } from './userscript-host';

/** D-079: the overlay renders at most once per animation frame – wait for it after changing the view */
const frame = (page: import('@playwright/test').Page) =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));

/**
 * D-079: on a phone the sheet starts folded (the game comes first) – unfold it with the chevron, like a player.
 * Wait for the fold of the first render first, else the click could race it.
 */
async function openSheet(page: import('@playwright/test').Page) {
  const panel = page.locator('#pkbot-root .panel');
  await expect(page.locator('#pk-toggle')).toBeVisible({ timeout: 10_000 });
  if ((page.viewportSize()?.width ?? 1000) <= 520) {
    await expect(panel).toHaveClass(/collapsed/);
    // the status area unfolds the sheet – in the full bar and in the pill (D-089), where the chevron is hidden
    await page.locator('#pkbot-root .hud-main').click();
  } else {
    // D-092: on the desktop the sheet folds to the bar where it would cover a game control – open it like a player
    await frame(page);
    if (!/\bopen\b/.test((await panel.getAttribute('class')) ?? ''))
      await page.locator('#pkbot-root .hud-main').click();
  }
  await expect(panel).toHaveClass(/\bopen\b/);
}

/** the sheet is open and the bridge line ("Mehr") reports the game state */
async function bridgeUp(page: import('@playwright/test').Page) {
  await openSheet(page);
  await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
}

test.describe('Userscript (GM shim)', () => {
  // D-066: the page variant runs in the page itself without GM (like scripts that the user's iPhone runs)
  test('page variant: starts without GM in the page world, overlay and bridge come up', async ({ page }) => {
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    const code = readFileSync(join(import.meta.dirname, '..', '..', 'dist', 'pokelike-bot.page.user.js'), 'utf8');
    await page.addScriptTag({ content: code });
    await bridgeUp(page);
    await expect(page.locator('#pk-toggle')).toHaveText('Start');
    await expect(page.locator('#pkbot-boot')).toHaveCount(0);
  });

  // D-073: the mega goal row and the unused-token hint fit the overlay on every viewport
  test('mega goal and token rows fit the screen', async ({ page }, info) => {
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    const code = readFileSync(join(import.meta.dirname, '..', '..', 'dist', 'pokelike-bot.page.user.js'), 'utf8');
    await page.addScriptTag({ content: code });
    await bridgeUp(page);
    await page.evaluate(async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = await (window as any).__pkbotApp;
      app.bot.view.mega = { name: 'Despotar', mvp: 2, tier: 5 };
      app.bot.view.megaTokens = 1;
      // D-076: the longest real variant – 3 MVP wins left (5 − 2), a slow line
      app.bot.view.megaTokenTip = { name: 'Despotar', mvp: 3, hours: 60 };
      app.bot.view.ladder = { level: 5, attempt: 2, resting: false }; // R-269
      app.bot.view.plan = { line: 'Tages-Challenge Pflanze (2.000 ₽) · Woche 0/1 · dann Arena', gift: 500 }; // R-273
      app.bot.emit();
    });
    await frame(page); // D-079: the overlay renders once per frame
    const plain = (t: string | null) => (t ?? '').replace(/\u00a0/g, ' ').replace(/\u2011/g, '-');
    const vw = page.viewportSize()!.width;
    const fits = async (sel: string) => {
      const el = page.locator(sel);
      await el.scrollIntoViewIfNeeded();
      const b = (await el.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(vw);
    };
    await page.locator('#pkbot-root [data-tab="goals"]').click(); // D-079: goals live in their own tab
    await expect(page.locator('#pk-mega')).toHaveText('Despotar 2/5');
    expect(plain(await page.locator('#pk-megatokens .ln').first().textContent())).toBe(
      '1 frei (je 5 MVP-Siege), im Spiel einlösen',
    );
    expect(plain(await page.locator('#pk-megatip').textContent())).toBe('Tipp: auf Despotar, spart über 50 h Farmen');
    expect(plain(await page.locator('#pk-ladder').textContent())).toContain('Stufe 5, Ziel 7 (2 Mega-Token)');
    expect(plain(await page.locator('#pk-plan').textContent())).toContain('Wochen-Geschenk 500 ₽ selbst abholen');
    for (const sel of ['#pk-megatokens', '#pk-megatip', '#pk-ladder', '#pk-plan']) await fits(sel);
    // both lines of a value have the value colour, not the label colour of the left column
    const colors = await page
      .locator('#pk-ladder .ln, #pk-mega')
      .evaluateAll((els) => els.map((e) => getComputedStyle(e).color));
    expect(new Set(colors).size).toBe(1);
    await page.screenshot({ path: `artifacts/screenshots/overlay/mega-tokens--${info.project.name}.png` });
    // the resting ladder (R-269)
    await page.evaluate(async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = await (window as any).__pkbotApp;
      app.bot.view.ladder = { level: 6, attempt: 12, resting: true };
      app.bot.emit();
    });
    await frame(page);
    expect(plain(await page.locator('#pk-ladder').textContent())).toContain('Ruht nach 12 Niederlagen auf Stufe 6');
    await fits('#pk-ladder');
    await page.screenshot({ path: `artifacts/screenshots/overlay/mega-ladder-resting--${info.project.name}.png` });
  });

  // D-063/R-262: the mega goal select fits the settings panel on every viewport (no horizontal overflow)
  test('mega goal setting is reachable and fits the screen', async ({ page, browserName }, info) => {
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await bridgeUp(page);
    await expect(page.locator('#pkbot-boot')).toHaveCount(0); // D-065: the start badge is gone once the overlay is up
    await page.locator('#pkbot-root [data-tab="settings"]').click();
    const sel = page.locator('#pk-megagoal');
    await expect(sel).toBeVisible();
    await expect(sel).toHaveValue('auto');
    await sel.scrollIntoViewIfNeeded();
    const box = (await sel.boundingBox())!;
    const vw = page.viewportSize()!.width;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vw);
    await page.screenshot({ path: `artifacts/screenshots/settings/mega-goal--${info.project.name}.png` });
  });

  test('overlay + bridge via injected <script> element', async ({ page, browserName }) => {
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    const world = await injectUserscript(page, browserName);
    test.info().annotations.push({ type: 'world', description: world });
    await bridgeUp(page);
    await expect(page.locator('#pk-screen')).toHaveText('title');
  });

  test('step clicks and verifies', async ({ page, browserName }) => {
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await bridgeUp(page);
    await page.locator('#pk-step').click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __clicks: string[] }).__clicks))
      .toEqual(['btn-challenges-run']);
  });

  test('map node click on SVG', async ({ page, browserName }) => {
    await serveFixture(page, 'map');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await bridgeUp(page);
    await page.locator('#pk-step').click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __clicks: string[] }).__clicks))
      .toContain('n1_0');
  });

  test('confirmation flow, toast and clipboard', async ({ page, browserName }) => {
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await openSheet(page);
    await page.locator('#pk-speed-ask').click();
    await page.locator('#pk-speed-yes').click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __savedSettings?: number }).__savedSettings))
      .toBe(1);
    await page.locator('[data-tab="more"]').click();
    await page.locator('#pk-copy').click();
    await expect(page.locator('#pkbot-toasts')).toContainText('Log kopiert');
  });

  test('Runs exportieren: a pkbot-runs/1 file with the recorded decision (R-006)', async ({
    page,
    browserName,
    isMobile,
  }) => {
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await bridgeUp(page);
    await page.locator('#pk-step').click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __clicks: string[] }).__clicks))
      .toEqual(['btn-challenges-run']);
    if (isMobile) {
      await page.locator('[data-tab="more"]').click();
      await page.locator('#pk-export-runs').click(); // iOS: download sheet or the copy fallback
    } else {
      await page.locator('[data-tab="more"]').click();
      const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#pk-export-runs').click()]);
      expect(dl.suggestedFilename()).toMatch(/^pkbot-runs-\d{8}-\d{6}\.json$/);
      const json = JSON.parse(readFileSync(await dl.path(), 'utf8'));
      expect(json.format).toBe('pkbot-runs/1');
      expect(json.runs).toHaveLength(1);
      expect(json.runs[0].decisions[0].chosen).toBe('click #btn-challenges-run[0]');
    }
    await expect(page.locator('#pkbot-toasts')).toContainText(/Runs (exportiert|kopiert)/);
  });

  test('a pause shows its kind on #pk-pause[data-kind] (R-254)', async ({ page, browserName }) => {
    await serveFixture(page, 'settings-modal');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await bridgeUp(page);
    await page.locator('#pk-step').click(); // unknown dialog: first read only notes it
    await page.locator('#pk-step').click(); // second read confirms → pause
    await expect(page.locator('#pk-pause')).toHaveAttribute('data-kind', 'unsupported');
  });

  test('an unhandled rejection from a ternary async handler shows up in the overlay log (R-200)', async ({
    page,
    browserName,
  }) => {
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await bridgeUp(page);
    // the lint gap of D-036, for real: a real button, a real click, a real unhandled rejection in the bot's world
    await evaluateInUserscriptWorld(
      page,
      `(() => {
        const b = document.createElement('button');
        const flag = document.body.childElementCount > 0;
        b.addEventListener('click', flag ? async () => { throw new Error('ternary handler rejection'); } : null);
        document.body.appendChild(b);
        b.click();
        b.remove();
      })()`,
    );
    const log = () =>
      page.locator('#pkbot-root').evaluate((h) => h.shadowRoot?.getElementById('pk-log')?.textContent ?? '');
    await expect.poll(log, { timeout: 5000 }).toContain('unexpected: ternary handler rejection');
    await expect(page.locator('#pkbot-toasts')).toContainText('Unerwarteter Fehler im Bot');
  });

  test('settings that cannot be stored show a lasting hint with the next step (R-259)', async ({
    page,
    browserName,
    isMobile,
  }) => {
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName, 'volatile');
    await bridgeUp(page);
    // on a phone folding and unfolding the sheet is already a save (D-079), so the hint may come before the change
    if (!isMobile) await expect(page.locator('#pk-storage')).toHaveCount(0);
    await page.locator('[data-tab="settings"]').click();
    await page.locator('summary', { hasText: 'Erweitert' }).click();
    await page.locator('#pk-delay').fill('900');
    await page.locator('#pk-delay').dispatchEvent('change');
    await expect(page.locator('#pk-storage')).toContainText('nur bis zum Neuladen');
    await expect(page.locator('#pk-storage')).toContainText('privates Surfen');
  });

  test('keyboard shortcut Alt+Shift+O toggles the overlay', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile, 'no hardware keyboard on the phone profile');
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await expect(page.locator('#pk-toggle')).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('Alt+Shift+KeyO');
    await expect(page.locator('#pk-toggle')).toBeHidden();
  });

  // D-079: on a phone a tap on the game folds the open sheet; the bot's own clicks never do
  // R-213, D-083: a real click of the player on a game control pauses the bot (the two never play against each other)
  test('the player chooses in the game: the bot pauses and says so', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile, 'desktop: on a phone the bar may sit over the node; the rule is the same (unit tests)');
    await serveFixture(page, 'map');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await bridgeUp(page);
    await page.locator('#pk-toggle').click();
    await expect(page.locator('#pk-status')).toHaveText('Läuft');
    await page.locator('.map-node').first().click({ force: true });
    await expect(page.locator('#pk-status')).toHaveText('Pausiert');
    await expect(page.locator('#pk-hud-sub')).toHaveText('Du hast übernommen. Mit ▶ spielt der Bot weiter.');
  });

  test('phone: a tap on the game folds the sheet', async ({ page, browserName, isMobile }) => {
    test.skip(!isMobile, 'phone behaviour');
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await openSheet(page);
    await page.mouse.click(5, 5);
    await expect(page.locator('#pkbot-root .panel')).toHaveClass(/collapsed/);
  });

  test('overlay fits the viewport (phone width, no horizontal scroll)', async ({ page, browserName }) => {
    await serveFixture(page, 'title');
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await injectUserscript(page, browserName);
    await expect(page.locator('#pk-toggle')).toBeVisible({ timeout: 10_000 });
    const box = await page.locator('#pkbot-root').evaluate((h) => {
      const r = (h.shadowRoot!.querySelector('.panel') as HTMLElement).getBoundingClientRect();
      return { left: r.left, right: r.right, vw: window.innerWidth };
    });
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(box.vw);
  });

  // R-100/R-102: the real wiring in main.ts – without GM, or with failing GM writes, settings survive a reload
  for (const gm of ['none', 'throwing'] as const) {
    test(`settings survive a reload via localStorage pkbot.* (GM: ${gm})`, async ({ page, browserName }) => {
      await serveFixture(page, 'title');
      await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
      await injectUserscript(page, browserName, gm);
      await openSheet(page);
      await page.locator('[data-tab="settings"]').click();
      await page.locator('summary', { hasText: 'Erweitert' }).click();
      await page.locator('#pk-delay').fill('777');
      await page.locator('#pk-delay').dispatchEvent('change');
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem('pkbot.settings') ?? ''))
        .toContain('"actionDelayMs":777');
      expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /^(poke_|pkrl_)/.test(k)))).toEqual([]);

      await page.reload({ waitUntil: 'domcontentloaded' });
      await injectUserscript(page, browserName, gm);
      await openSheet(page);
      await page.locator('[data-tab="settings"]').click();
      await page.locator('summary', { hasText: 'Erweitert' }).click();
      await expect(page.locator('#pk-delay')).toHaveValue('777');
    });
  }
});
