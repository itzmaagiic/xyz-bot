import { chromium, expect, test, type BrowserContext } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serveFixture } from './game-stub';

const EXT = join(import.meta.dirname, '..', '..', 'dist', 'chrome');

/**
 * D-092: on the desktop the sheet folds to the bar where it would cover a game control (the test pages place their
 * buttons differently from the game) – open it like a player, with a tap on the bar
 */
async function openSheet(page: import('@playwright/test').Page) {
  const panel = page.locator('#pkbot-root .panel');
  await expect(page.locator('#pk-toggle')).toBeVisible({ timeout: 10_000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
  if (!/\bopen\b/.test((await panel.getAttribute('class')) ?? '')) await page.locator('#pkbot-root .hud-main').click();
  await expect(panel).toHaveClass(/\bopen\b/);
}

async function launch(): Promise<{ ctx: BrowserContext; extId: string }> {
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium', // full Chromium in new headless mode – required for extensions
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');
  return { ctx, extId: new URL(sw.url()).host };
}

test.describe('Chrome extension (MV3, unpacked)', () => {
  let ctx: BrowserContext;
  let extId: string;
  test.beforeEach(async () => ({ ctx, extId } = await launch()));
  test.afterEach(async () => ctx.close());

  test('overlay mounts, MAIN-world bridge reads lexical `state`', async () => {
    await serveFixture(ctx, 'title');
    const page = await ctx.newPage();
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
    await expect(page.locator('#pk-screen')).toHaveText('title');
    // the snapshot is from an older game (3.9), the bot knows 3.11: the version is read and the warning names it
    await expect(page.locator('#pk-version')).toContainText('3.9 (bisher 3.11)');
  });

  // R-108, R-229 (D-090): extension and userscript both installed – one overlay, one bot; two tabs – one plays
  test('one bot per page and per save: the userscript stays off, a second tab cannot start', async () => {
    await serveFixture(ctx, 'title');
    const page = await ctx.newPage();
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
    const code = readFileSync(join(import.meta.dirname, '..', '..', 'dist', 'pokelike-bot.page.user.js'), 'utf8');
    await page.addScriptTag({ content: code });
    await expect(page.locator('#pkbot-toasts')).toContainText('läuft hier schon (Erweiterung)');
    await page.waitForTimeout(500);
    await expect(page.locator('#pkbot-root')).toHaveCount(1);
    await expect(page.locator('#pkbot-boot')).toHaveCount(0); // no "start failed" badge
    // tab 1 plays (the title screen: it opens the challenges) …
    await page.locator('#pk-toggle').click();
    await expect(page.locator('#pk-toggle')).toHaveText('Pause');
    // … tab 2 of the same save cannot start while tab 1 plays
    const page2 = await ctx.newPage();
    await page2.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await expect(page2.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
    await page2.locator('#pk-toggle').click();
    await expect(page2.locator('#pk-pause')).toHaveAttribute('data-kind', 'elsewhere');
    await expect(page2.locator('#pk-toggle')).toHaveText('Start');
    // tab 1 pauses: now tab 2 may play
    await page.locator('#pk-toggle').click();
    await expect(page.locator('#pk-toggle')).toHaveText('Start');
    await page2.locator('#pk-toggle').click();
    await expect(page2.locator('#pk-toggle')).toHaveText('Pause');
  });

  // R-109 (D-091): a reload while the bot plays – it plays on by itself; after a pause it stays paused
  test('after a reload the bot plays on, after a pause it does not', async () => {
    await serveFixture(ctx, 'title');
    const page = await ctx.newPage();
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
    await page.locator('#pk-toggle').click();
    await expect(page.locator('#pk-toggle')).toHaveText('Pause');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
    await expect(page.locator('#pk-toggle')).toHaveText('Pause', { timeout: 10_000 });
    await page.locator('#pk-toggle').click();
    await expect(page.locator('#pk-toggle')).toHaveText('Start');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
    await page.waitForTimeout(1500);
    await expect(page.locator('#pk-toggle')).toHaveText('Start');
  });

  test('step performs exactly one verified click', async () => {
    await serveFixture(ctx, 'title');
    const page = await ctx.newPage();
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
    await openSheet(page);
    await page.locator('#pk-step').click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __clicks: string[] }).__clicks))
      .toEqual(['btn-challenges-run']);
    await expect(page.locator('#pk-screen')).toHaveText('trainer', { timeout: 5000 });
  });

  test('Runs exportieren downloads a pkbot-runs/1 file from the content script (R-006)', async () => {
    await serveFixture(ctx, 'title');
    const page = await ctx.newPage();
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
    await openSheet(page);
    await page.locator('#pk-step').click();
    await expect(page.locator('#pk-screen')).toHaveText('trainer', { timeout: 5000 });
    await page.locator('[data-tab="more"]').click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#pk-export-runs').click()]);
    const json = JSON.parse(readFileSync(await dl.path(), 'utf8'));
    expect(json).toMatchObject({ format: 'pkbot-runs/1' });
    expect(json.runs[0].decisions[0]).toMatchObject({ chosen: 'click #btn-challenges-run[0]', outcome: 'ok' });
    expect(json.bot_version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  test('map: route planner clicks the SVG node (catch beats battle with room in team)', async () => {
    await serveFixture(ctx, 'map');
    const page = await ctx.newPage();
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
    await openSheet(page);
    await page.locator('#pk-step').click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __clicks: string[] }).__clicks))
      .toContain('n1_0');
  });

  test('game settings change only after explicit two-step confirmation', async () => {
    await serveFixture(ctx, 'title');
    const page = await ctx.newPage();
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await openSheet(page);
    await expect(page.locator('#pk-speed-ask')).toBeVisible({ timeout: 10_000 });
    expect(
      await page.evaluate(() => (window as unknown as { __savedSettings?: number }).__savedSettings),
    ).toBeUndefined();
    await page.locator('#pk-speed-ask').click();
    await page.locator('#pk-speed-no').click();
    expect(
      await page.evaluate(() => (window as unknown as { __savedSettings?: number }).__savedSettings),
    ).toBeUndefined();
    await page.locator('#pk-speed-ask').click();
    await page.locator('#pk-speed-yes').click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __savedSettings?: number }).__savedSettings))
      .toBe(1);
    await expect(page.locator('#pk-speed')).toHaveCount(0);
  });

  test('options page shares settings with the overlay', async () => {
    await serveFixture(ctx, 'title');
    const page = await ctx.newPage();
    await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 10_000 });
    const opts = await ctx.newPage();
    await opts.goto(`chrome-extension://${extId}/options.html`);
    await opts.locator('#pk-chalkind').selectOption('weekly');
    await expect(opts.locator('#saved')).toHaveText(/Gespeichert/);
    // R-183: the final screenshot of the options page (npm run shots)
    if (process.env.CHROME_SHOTS)
      await opts.screenshot({ path: join(process.env.CHROME_SHOTS, 'optionsseite.png'), fullPage: true });
    await page.bringToFront();
    await openSheet(page);
    await page.locator('[data-tab="settings"]').click();
    await expect(page.locator('#pk-chalkind')).toHaveValue('weekly');
  });

  test('popup renders and offers to open the game', async () => {
    const popup = await ctx.newPage();
    await popup.goto(`chrome-extension://${extId}/popup.html`);
    await expect(popup.locator('#open')).toBeVisible();
    await expect(popup.locator('#options')).toBeVisible();
    // R-183: the popup at its own size (Chrome draws it about 360 px wide)
    if (process.env.CHROME_SHOTS) {
      await popup.setViewportSize({ width: 360, height: 480 });
      await popup.screenshot({ path: join(process.env.CHROME_SHOTS, 'popup.png'), fullPage: true });
    }
  });
});
