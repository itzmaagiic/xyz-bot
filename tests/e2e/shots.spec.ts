// R-183: the final screenshots of the overlay for docs/screenshots/ – every state a player meets, over the game's real
// layout (public CSS, D-089), on the desktop and the iPhone. Each state checks its key text, so a screenshot never
// shows something else than its name says. Runs only with SHOTS=1 (`npm run shots`), the PNGs are 1× CSS pixels.
import { expect, test, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { CSS, ROOT, open } from './scene';

const OUT = process.env.SHOTS_OUT ?? join(ROOT, 'test-results', 'shots');

const TEAM = [
  { name: 'Garchomp', level: 48, hp: 1 },
  { name: 'Crobat', level: 45, hp: 0.8 },
  { name: 'Gyarados', level: 44, hp: 0.4 },
  { name: 'Xatu', level: 42, hp: 0.2 },
  { name: 'Mantine', level: 41, hp: 0 },
  { name: 'Magneton', level: 40, hp: 1 },
];
const RUN = {
  title: 'Arena-Challenge · Stufe 3',
  stage: 5,
  stages: 9,
  boss: 'Pryce',
  odds: 0.87,
  relics: 3,
  team: TEAM,
};

type Look = {
  view: Record<string, unknown>;
  open?: boolean;
  tab?: 'run' | 'goals' | 'settings' | 'more';
  dark?: boolean;
  /** text the bar or the sheet shows in this state */
  expect: [string, string | RegExp];
  /** UI review round 3: at least one of these is really visible (not only in the DOM), with its text uncut */
  visible?: string[];
  then?: (page: Page) => Promise<void>;
};

const STATES: Record<string, [fixture: string, look: Look]> = {
  // UI review round 3: a real first start – no run, no statistics yet
  'erster-start': [
    'title',
    {
      view: { run: null, stats: { runs: 0, wins: 0, losses: 0, actions: 0 }, lastDecision: '' },
      open: true,
      expect: ['.run.empty', /Noch kein Run/],
      visible: ['.run.empty'],
    },
  ],
  'laeuft-karte': [
    'map',
    {
      view: {
        status: 'running',
        screen: 'map',
        run: RUN,
        lastDecision:
          'click: sim route catch→trainer→battle→battle→boss: survive + beat Pryce 100 %, team Ø Lv 77, then Clair ~0 %',
      },
      expect: ['#pk-hud-sub', /Pryce/],
    },
  ],
  'laeuft-blatt-offen': [
    'map',
    {
      view: {
        status: 'running',
        screen: 'map',
        run: RUN,
        stats: { runs: 12, wins: 3, losses: 9, actions: 1834 },
        lastDecision: 'click: FIGHT! (simulated win chance 87 %, 87 % of the chain on average)',
      },
      open: true,
      expect: ['#pk-why', 'Kampf gestartet, Siegchance 87 %'],
    },
  ],
  kampf: [
    'battle-trainer',
    { view: { status: 'running', screen: 'battle', run: RUN }, expect: ['#pk-hud-sub .act', 'Kampf'] },
  ],
  'pausiert-vom-spieler': [
    'map',
    {
      view: { status: 'paused', screen: 'map', run: RUN, pauseReason: 'paused by user', pauseKind: 'user' },
      expect: ['#pk-status', 'Pausiert'],
    },
  ],
  // Pause with ▶ – no reason, nothing to do but ▶
  'pausiert-ohne-grund': [
    'map',
    {
      view: { status: 'paused', screen: 'map', run: RUN, pauseReason: null, pauseKind: null },
      expect: ['#pk-status', 'Pausiert'],
    },
  ],
  // R-157: a stop condition – the run is over
  'run-beendet': [
    'gameover',
    {
      view: { status: 'paused', screen: 'gameover', run: null, pauseReason: 'run finished', pauseKind: 'finished' },
      expect: ['#pk-status', 'Pausiert'],
      visible: ['#pk-hud-sub', '.pill-alert'],
    },
  ],
  problem: [
    'map',
    {
      view: {
        status: 'paused',
        screen: 'map',
        run: RUN,
        pauseReason: 'stalled: no change for 90 s on map',
        pauseKind: 'stalled',
      },
      open: true,
      expect: ['#pk-status', 'Problem'],
    },
  ],
  'unbekannter-bildschirm': [
    'title',
    {
      view: { status: 'paused', screen: 'unknown', pauseReason: 'unknown screen', pauseKind: 'unsupported' },
      expect: ['#pk-hud-sub', /Unbekannter Bildschirm/],
      // the bar shows the reason, the pill an "!" (UI review round 3)
      visible: ['#pk-hud-sub', '.pill-alert'],
    },
  ],
  'spielmenue-offen': [
    'title-mega-menu',
    {
      view: {
        status: 'running',
        screen: 'title + mega-stones-modal',
        lastDecision:
          'wait: game menu mega-stones-modal open – the player uses it, the bot waits (closes in 25 s without input)',
      },
      expect: ['#pk-status', 'Wartet'],
    },
  ],
  ziele: [
    'title',
    {
      view: {
        mega: { name: 'Despotar', mvp: 2, tier: 5 },
        megaTokens: 1,
        megaTokenTip: { name: 'Despotar', mvp: 3, hours: 60 },
        ladder: { level: 5, attempt: 2, resting: false },
        plan: { line: 'Tages-Challenge Pflanze (2.000 ₽) · Woche 0/1 · dann Arena', gift: 500 },
        stats: { runs: 23, wins: 6, losses: 17, actions: 4210 },
      },
      open: true,
      tab: 'goals',
      expect: ['#pk-mega', 'Despotar 2/5'],
    },
  ],
  einstellungen: ['title', { view: {}, open: true, tab: 'settings', expect: ['#pk-dock', /./] }],
  // the log under "Mehr" (UI review round 3: it was one line high on small phones)
  log: [
    'map',
    {
      view: { status: 'running', screen: 'map', run: RUN },
      open: true,
      tab: 'more',
      expect: ['#pk-log', /./],
      visible: ['#pk-log'],
      then: async (page) => {
        await page.evaluate(async () => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const app = await (window as any).__pkbotApp;
          const lines = [
            ['info', 'bot started'],
            ['decision', 'sim route catch→trainer→boss: survive + beat Pryce 100 %'],
            ['decision', 'FIGHT! (simulated win chance 87 %)'],
            ['info', 'battle won · team Ø Lv 47'],
            ['decision', 'catch Crobat: beats the boss 100 %'],
            ['warn', 'game menu mega-stones-modal open – the bot waits'],
          ];
          for (const [level, msg] of lines) app.bot.log.log(level, msg);
        });
      },
    },
  ],
  'tempo-rueckfrage': [
    'title',
    {
      view: { speedSuggestions: ['autoSkipBattles', 'autoSkipEvolve'] },
      open: true,
      expect: ['#pk-speed', /Wirklich im Spiel einschalten/],
      then: async (page) => {
        await page.locator('#pk-speed-ask').click();
        await expect(page.locator('#pk-speed-yes')).toBeVisible();
      },
    },
  ],
  'dunkler-modus': [
    'map',
    { view: { status: 'running', screen: 'map', run: RUN }, dark: true, expect: ['#pk-status', 'Läuft'] },
  ],
};

async function look(page: Page, l: Look) {
  await page.evaluate(
    async ({ view, dark }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = await (window as any).__pkbotApp;
      // the bot stays stopped; only its view is set, as the real loop would set it
      app.bot.refresh = async () => app.bot.lastState;
      // the fixtures come from older game versions with other settings: no hints unless the state shows one
      Object.assign(app.bot.view, { versionWarning: null, speedSuggestions: [], resetUnguarded: false }, view);
      if (dark) document.body.classList.add('dark-mode');
      app.bot.emit();
    },
    { view: l.view, dark: !!l.dark },
  );
  await page.waitForTimeout(300);
  const panel = page.locator('#pkbot-root .panel');
  const isOpen = async () => /\bopen\b/.test((await panel.getAttribute('class')) ?? '');
  if (l.open && !(await isOpen())) await page.locator('#pkbot-root .hud-main').click();
  if (!l.open && (await isOpen())) await page.locator('#pkbot-root .hud-main').click();
  if (l.tab) await page.locator(`#pkbot-root [data-tab="${l.tab}"]`).click();
  await l.then?.(page);
  await page.waitForTimeout(400);
  const [sel, text] = l.expect;
  await expect(page.locator(`#pkbot-root ${sel}`).first()).toHaveText(text);
  if (l.visible) {
    // the shown element has a real size and its text is not cut (UI review round 3)
    const seen = await page.evaluate((sels) => {
      const root = document.getElementById('pkbot-root')!.shadowRoot!;
      return sels.some((s) => {
        const el = root.querySelector(s) as HTMLElement | null;
        if (!el) return false;
        const r = el.getBoundingClientRect();
        const css = getComputedStyle(el);
        const shown = r.height > 8 && r.width > 8 && css.display !== 'none';
        // a scrolling box (the log) shows several lines; any other text is not cut
        if (css.overflowY === 'auto' || css.overflowY === 'scroll') return shown && r.height >= 100;
        return shown && el.scrollHeight <= el.clientHeight + 2;
      });
    }, l.visible);
    expect(seen, `visible: ${l.visible.join(' or ')}`).toBe(true);
  }
}

test.describe('final screenshots (R-183)', () => {
  test.skip(!process.env.SHOTS, 'only with SHOTS=1 (npm run shots)');
  test.skip(!existsSync(join(CSS, 'main.css')), 'game CSS missing – run `npm run fetch:game-css` (D-089)');
  for (const [name, [fx, l]] of Object.entries(STATES))
    test(name, async ({ page }, info) => {
      await open(page, fx);
      await look(page, l);
      await page.screenshot({ path: join(OUT, `${name}--${info.project.name}.png`), scale: 'css' });
    });

  test('quer (iPhone)', async ({ page }, info) => {
    test.skip((page.viewportSize()?.width ?? 1000) > 520, 'phone only');
    await page.setViewportSize({ width: 844, height: 390 });
    await open(page, 'map');
    await look(page, { view: { status: 'running', screen: 'map', run: RUN }, expect: ['#pk-status', 'Läuft'] });
    // a phone on its side starts folded like upright – the sheet does not cover the map
    await expect(page.locator('#pkbot-root .panel')).not.toHaveClass(/\bopen\b/);
    await page.screenshot({ path: join(OUT, `quer--${info.project.name}.png`), scale: 'css' });
  });
});
