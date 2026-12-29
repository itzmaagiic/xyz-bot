/**
 * LIVE run against the real https://pokelike.xyz with the unpacked extension loaded.
 *   LIVE=1 [LIVE_MINUTES=5] [LIVE_SAVE_RUNS=1] [PKBOT_SAVE=/path/to/sanitized-save.json] npx playwright test
 *   [LIVE_CHAL=arena|daily|weekly] [LIVE_LEVEL=0..7 (badge level, 0 = Stufe 1)] [LIVE_STARTER=dex no.] [LIVE_DELAY=ms]
 *   [LIVE_STAGE_RUN=weekly:<id>:<sub>|intro] stage test without a save (D-095): the harness starts that challenge run,
 *   the bot plays it; swaps of "Out With the Old" go to PKBOT_OUT/oldnew-swaps.json
 * The run logs are exported through the overlay ("Runs exportieren") into PKBOT_OUT/runs-export.json; with
 * LIVE_SAVE_RUNS=1 they also go to runs/ after the secret scan (R-007, R-148, R-210).
 * PKBOT_SAVE (optional) is a localStorage export WITHOUT cloud tokens; it is only loaded into this throwaway
 * browser profile. Never commit it.
 * LIVE_DUMP_LEAGUE=1 copies the game state at each league entry to PKBOT_OUT/league-states/ for the league lab
 * (scripts/league-lab.mjs, D-062). Read only; the copies are private (artifacts/ is gitignored), never commit them.
 */
import { chromium, expect, test } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PauseKind } from '../../src/core/pause-reason';
import { writeRunDirs } from '../../scripts/runs-lib.mjs';
import { ProgressTracker, type Sample } from './live-progress';
import { STALL_MS, liveVerdict } from './live-verdict';

const EXT = process.env.PKBOT_EXT ?? join(import.meta.dirname, '..', '..', 'dist', 'chrome');
const OUT = process.env.PKBOT_OUT ?? join(import.meta.dirname, '..', '..', 'test-results');
const MINUTES = Number(process.env.LIVE_MINUTES ?? 5);

test('bot plays the real game without getting stuck', async () => {
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    viewport: { width: 1440, height: 900 }, // docs/UI.md §1 desktop
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  await ctx.route(/googletagmanager|cloudflareinsights|fuseplatform|inmobi|quantcast|doubleclick/, (r) => r.abort());
  // safety: never talk to any cloud-save endpoint from the test profile
  await ctx.route(/pokelike\.xyz\/(api|sync|save|auth)/, (r) => r.abort());
  const page = await ctx.newPage();
  const save = process.env.PKBOT_SAVE;
  if (save && existsSync(save)) {
    const data = JSON.parse(readFileSync(save, 'utf8')) as Record<string, string>;
    await page.goto('https://pokelike.xyz/privacy.html', { waitUntil: 'domcontentloaded' });
    await page.evaluate((d) => {
      localStorage.clear();
      // secrets never (R-240); the mega token count is no secret and the ladder measures it (D-073)
      const secret = (k: string) => k !== 'poke_mega_tokens' && /token|owner|username|run_sync/.test(k);
      for (const [k, v] of Object.entries(d)) if (!secret(k)) localStorage.setItem(k, v);
    }, data);
  }
  await page.goto('https://pokelike.xyz/', { waitUntil: 'domcontentloaded' });
  console.log('[live] page loaded');
  await expect(page.locator('#pk-bridge')).toHaveText(/Bridge/, { timeout: 20_000 });
  console.log('[live] bridge ok');

  // bot settings through the overlay itself
  await page.locator('[data-tab="settings"]').click();
  await page.locator('#pk-restart').check();
  await page.locator('summary', { hasText: 'Erweitert' }).click();
  await page.locator('#pk-delay').fill(process.env.LIVE_DELAY ?? '300');
  await page.locator('#pk-delay').dispatchEvent('change');
  // the mode is fixed to challenge (D-040); LIVE_MODE is ignored
  if (process.env.LIVE_CHAL) await page.locator('#pk-chalkind').selectOption(process.env.LIVE_CHAL);
  // a fixed badge level keeps measurements comparable: after a win the game preselects the next, harder level
  if (process.env.LIVE_LEVEL) await page.locator('#pk-challevel').selectOption(process.env.LIVE_LEVEL);
  // a fixed starter species from the PC (e.g. 287 = Slakoth for the "Slaking carry"); the bot takes its best copy
  if (process.env.LIVE_STARTER) {
    const st = page.locator('#pk-chalstarter');
    if ((await st.evaluate((e) => e.tagName)) === 'SELECT') await st.selectOption(process.env.LIVE_STARTER);
    else {
      await st.fill(process.env.LIVE_STARTER);
      await st.dispatchEvent('change');
    }
  }

  // D-095 stage test: a fresh throwaway profile keeps the challenges locked. The harness starts one through the
  // game's own start function – the call the challenge page makes on a click. The bot never does this; from the
  // trainer screen on it plays by itself (takeover below, D-087). Never together with PKBOT_SAVE.
  const stageRun = process.env.LIVE_STAGE_RUN;
  if (stageRun) {
    expect(save, 'LIVE_STAGE_RUN only in a throwaway profile without PKBOT_SAVE').toBeFalsy();
    // a weekly stage (weekly:<id>:<stage>) or the arena challenge (intro, badge level 1)
    expect(stageRun).toMatch(/^(weekly:[a-z0-9-]+:[a-z0-9-]+|intro)$/);
    await watchSwaps(page);
    await startStageRun(page, stageRun);
    console.log(`[live] stage run started: ${stageRun}`);
  }
  let stageRuns = stageRun ? 1 : 0;

  const screens = new Map<string, number>();
  const saveChangesByScreen = new Map<string, number>();
  const start = Date.now();
  const readState = () =>
    page.evaluate(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const s = (0, eval)('typeof state !== "undefined" ? state : null') as any;
      return {
        screen: (window as unknown as { _currentScreenId?: string })._currentScreenId ?? '?',
        // recon (GAME_RECON §10.7): when does the game write its run save? length+checksum only, never the content
        saveSig: (() => {
          const v = localStorage.getItem('poke_current_run') ?? '';
          let h = 0;
          for (let i = 0; i < v.length; i += 7) h = (h * 31 + v.charCodeAt(i)) | 0;
          return `${v.length}:${h}`;
        })(),
        badges: s?.badges ?? 0,
        map: s?.currentMap ?? 0,
        node: s?.currentNode?.id ?? null,
        eliteIndex: s?.eliteIndex ?? 0,
        // species + level only: a change is progress (catch, level up, evolution), HP alone is not
        teamSig: (s?.team ?? [])
          .map((m: { speciesId?: number; id?: number; level: number }) => `${m.speciesId ?? m.id}:${m.level}`)
          .join(','),
        // HP texts of a running fight: a change means the fight goes on (live-progress.ts)
        battleSig:
          (window as unknown as { _currentScreenId?: string })._currentScreenId === 'battle-screen'
            ? Array.from(document.querySelectorAll('#battle-screen .hp-text'))
                .map((e) => (e.textContent ?? '').trim())
                .join('|')
            : '',
        team: (s?.team ?? [])
          .map(
            (m: { name: string; level: number; currentHp: number; maxHp: number }) =>
              `${m.name}${m.level}${m.currentHp <= 0 ? '✝' : m.currentHp < m.maxHp / 3 ? '!' : ''}`,
          )
          .join(' '),
      };
    });
  const first = await readState();
  // recon (GAME_RECON §12.8, R-087/R-094/R-254): record every change of SKIP/CONTINUE in battles with time stamps –
  // attributes, classes, computed pointer-events/opacity and a progress signal (HP texts). Read-only observation.
  await page.evaluate(() => {
    const w = window as unknown as { __pkBattleLog?: unknown[] };
    w.__pkBattleLog = [];
    const t0 = performance.now();
    const snap = (why: string) => {
      const b = (id: string) => {
        const e = document.getElementById(id);
        if (!e) return null;
        const cs = getComputedStyle(e);
        return {
          disabled: (e as HTMLButtonElement).disabled,
          aria: e.getAttribute('aria-disabled'),
          cls: e.className,
          style: e.getAttribute('style'),
          display: cs.display,
          pe: cs.pointerEvents,
          op: cs.opacity,
          text: (e.textContent ?? '').trim().slice(0, 20),
        };
      };
      const active = document.querySelector('div.screen.active')?.id ?? null;
      if (active !== 'battle-screen' && why !== 'screen') return;
      const hp = Array.from(document.querySelectorAll('#battle-screen .hp-text'))
        .map((e) => (e.textContent ?? '').trim())
        .join('|');
      w.__pkBattleLog!.push({
        t: Math.round(performance.now() - t0),
        why,
        active,
        skip: b('btn-auto-battle'),
        cont: b('btn-continue-battle'),
        hp,
      });
    };
    const mo = new MutationObserver((recs) => {
      for (const r of recs) {
        const id = (r.target as Element).id;
        if (id === 'btn-auto-battle' || id === 'btn-continue-battle') snap(`${id}:${r.attributeName ?? r.type}`);
        else if ((r.target as Element).classList?.contains('screen')) snap('screen');
      }
    });
    mo.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ['class', 'style', 'disabled', 'aria-disabled'],
    });
    setInterval(() => snap('tick'), 1000);
  });
  const mvpBefore = await mvpCounts(page);
  const chalBefore = await chalProgress(page);
  if (process.env.LIVE_DUMP_LEAGUE === '1') await watchLeagueEntry(page);
  await page.locator('#pk-toggle').click();

  let last = first;
  const sample = (st: typeof first): Sample => ({
    screen: st.screen,
    node: st.node,
    map: st.map,
    badges: st.badges,
    eliteIndex: st.eliteIndex,
    teamSig: st.teamSig,
    battleSig: st.battleSig,
  });
  // R-254: progress incl. eliteIndex and team, budgets per screen, and an overtime after LIVE_MINUTES so a hang in
  // the last minutes is judged as well (until the next progress or the screen budget, at most STALL_MS)
  const NO_FIXTURE = new Set(['endless-stage-complete', 'win-screen', 'transition-screen', 'stat-buff-screen']);
  const captured = new Set<string>();
  const keepCandidate = async (screen: string) => {
    if (captured.has(screen)) return;
    captured.add(screen);
    const dir = join(OUT, 'candidates');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${screen}.html`), await page.content().catch(() => ''));
    console.log(`[live]    candidate fixture kept: ${screen}`);
  };
  // R-275: the bot clicks a stage-complete screen away within a second – the 2 s sampling below misses it, so each
  // screen without a fixture is also watched for directly and kept the moment it shows
  for (const id of NO_FIXTURE)
    void page
      .waitForSelector(`#${id}.active`, { state: 'attached', timeout: MINUTES * 60_000 + STALL_MS })
      .then(() => keepCandidate(id))
      .catch(() => undefined);
  const tracker = new ProgressTracker(Date.now());
  tracker.observe(sample(first), Date.now());
  const endAt = start + MINUTES * 60_000;
  let overtime = false;
  for (;;) {
    await page.waitForTimeout(2000);
    const st = await readState().catch(() => last);
    const now = Date.now();
    screens.set(st.screen, (screens.get(st.screen) ?? 0) + 1);
    const progressed = tracker.observe(sample(st), now);
    if (st.saveSig !== last.saveSig) saveChangesByScreen.set(st.screen, (saveChangesByScreen.get(st.screen) ?? 0) + 1);
    last = st;
    console.log(
      `[live] ${Math.round((now - start) / 1000)}s screen=${st.screen} map=${st.map} node=${st.node} badges=${st.badges} elite=${st.eliteIndex} team=${st.team}`,
    );
    console.log(`[live]    decision: ${await page.locator('#pk-decision').textContent()}`);
    // R-224, R-275: the first sight of a screen without a fixture is kept raw in PKBOT_OUT/candidates/ (gitignored);
    // it becomes a fixture only after cleaning (core/log/snapshot.ts) and the secret scan
    if (NO_FIXTURE.has(st.screen)) await keepCandidate(st.screen);
    // R-214, D-087: the save's run was not started by this bot – the live test hands it over like the player would
    const takeover = await page
      .locator('#pk-hud-sub[data-kind="takeover"]')
      .count()
      .catch(() => 0);
    if (takeover > 0) {
      console.log('[live]    takeover: ▶ hands the run over (R-214)');
      await page.locator('#pk-toggle').click();
      // the toggle turns to "Pause" a frame later – read it before that and the loop would stop as if paused
      await expect(page.locator('#pk-toggle')).toHaveText('Pause', { timeout: 5000 });
      continue;
    }
    // persistent win/loss counter of the overlay – a champion win can't slip through the 2 s sampling
    const statsRow = await page
      .locator('#pkbot-root')
      .evaluate((h) =>
        Array.from(h.shadowRoot?.querySelectorAll('.kv span') ?? [])
          .map((e) => e.textContent)
          .join('|'),
      )
      .catch(() => '');
    const runsTxt = statsRow.match(/Runs\|([^|]+)/)?.[1];
    if (runsTxt) console.log(`[live]    stats: ${runsTxt}`);
    if (process.env.LIVE_DUMP_LEAGUE === '1') await saveLeagueDumps(page);
    const status = await page.locator('#pk-toggle').textContent();
    // D-095: the stage run is over and the bot stopped at the locked challenges (a fresh profile) – the harness starts
    // the next stage run while there is time left, the bot takes it over again
    if (stageRun && status === 'Start' && now < endAt && st.screen === 'title-screen') {
      const kind = await page
        .locator('#pk-pause')
        .getAttribute('data-kind', { timeout: 2000 })
        .catch(() => null);
      if (kind === 'config') {
        stageRuns++;
        await startStageRun(page, stageRun);
        console.log(`[live] stage run ${stageRuns} started: ${stageRun}`);
        await page.locator('#pk-toggle').click();
        continue;
      }
    }
    if (status === 'Start') break; // paused → stop observing
    if (tracker.stalledOn(now) || tracker.msSinceProgress(now) > STALL_MS) break; // judged by liveVerdict below
    if (now >= endAt) {
      if (!overtime) {
        overtime = true;
        console.log('[live] time is up – observing until the next progress or the screen budget');
      } else if (progressed || now >= endAt + STALL_MS) break;
    }
  }
  // #pk-pause only exists while paused – never wait for it (a still-running bot is not a failure by itself)
  const pauseEl = page.locator('#pk-pause');
  const paused = (await pauseEl.count()) > 0;
  // the bot may start again between count() and the reads – then there is no pause to report
  const pauseReason = paused ? await pauseEl.textContent({ timeout: 2000 }).catch(() => null) : null;
  const pauseKind = (
    paused ? await pauseEl.getAttribute('data-kind', { timeout: 2000 }).catch(() => null) : null
  ) as PauseKind | null;
  const running = (await page.locator('#pk-toggle').textContent({ timeout: 2000 })) !== 'Start';
  const endNow = Date.now();
  const progressEvents = tracker.events;
  const verdict = liveVerdict({
    progressEvents,
    pauseKind,
    pauseReason,
    running,
    msSinceProgress: tracker.msSinceProgress(endNow),
    stalled: running ? tracker.stalledOn(endNow) : null,
  });
  const log = await page.evaluate(async () => {
    // overlay log is the source of truth
    const host = document.getElementById('pkbot-root');
    return host?.shadowRoot?.getElementById('pk-log')?.textContent ?? '';
  });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(
    join(OUT, 'live-run.json'),
    JSON.stringify(
      {
        minutes: MINUTES,
        first,
        last,
        progressEvents,
        screens: Object.fromEntries(screens),
        saveChangesByScreen: Object.fromEntries(saveChangesByScreen),
        pauseReason,
        pauseKind,
        running,
        overtime,
        verdict,
      },
      null,
      2,
    ),
  );
  writeFileSync(join(OUT, 'live-run.log'), log);
  const battleLog = await page.evaluate(() => (window as unknown as { __pkBattleLog?: unknown[] }).__pkBattleLog ?? []);
  writeFileSync(join(OUT, 'battle-buttons.json'), JSON.stringify(battleLog, null, 1));
  if (stageRun) {
    // D-095, R-281: every swap of "Out With the Old" with the rows the bot saw and the team before and after
    const swaps = await page.evaluate(() => (window as unknown as { __pkSwaps?: Swap[] }).__pkSwaps ?? []);
    writeFileSync(join(OUT, 'oldnew-swaps.json'), JSON.stringify(swaps, null, 1));
    const html = swaps.find((x) => x.html)?.html;
    if (html) {
      mkdirSync(join(OUT, 'candidates'), { recursive: true });
      writeFileSync(join(OUT, 'candidates', 'weekly-old-new-live.html'), html);
    }
    for (const x of swaps)
      console.log(
        `[live] swap ${x.done + 1}: ${x.before.map((m) => `${m.name} ${m.level}`).join(', ')} → ` +
          `${(x.after ?? []).map((m) => `${m.name} ${m.level}`).join(', ')} (${x.ms} ms)`,
      );
    console.log(`[live] swaps: ${swaps.length} in ${stageRuns} stage runs`);
  }
  // R-006/R-007: the structured run logs through the overlay's own export (the same path a user takes)
  await page.locator('[data-tab="more"]').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#pk-export-runs').click()]);
  const bundle = JSON.parse(readFileSync(await dl.path(), 'utf8'));
  writeFileSync(join(OUT, 'runs-export.json'), JSON.stringify(bundle));
  // D-063: MVP credits of this session (the game's challenge stats in this throwaway profile, read only)
  const mvpAfter = await mvpCounts(page);
  const gained = Object.fromEntries(
    Object.entries(mvpAfter)
      .map(([k, v]) => [k, v - (mvpBefore[k] ?? 0)] as const)
      .filter(([, d]) => d > 0),
  );
  // D-073: badge levels earned (data-level) and unused mega tokens before and after – the ladder's result
  const chalAfter = await chalProgress(page);
  // the bot's own stores (D-070, D-072, D-073): runs and minutes per stone, ladder attempts – read only
  const bot = await botStores(ctx);
  writeFileSync(join(OUT, 'mvp.json'), JSON.stringify({ gained, chalBefore, chalAfter, bot }, null, 1));
  console.log(`[live] run logs: ${bundle.runs.length} runs → ${join(OUT, 'runs-export.json')}`);
  if (process.env.LIVE_SAVE_RUNS === '1') {
    for (const d of writeRunDirs(bundle, join(import.meta.dirname, '..', '..', 'runs')))
      console.log(`[live]    → ${d}`);
  }
  await page.screenshot({ path: join(OUT, 'live-run.png') });
  await ctx.close();
  // R-082/R-190: no progress, an error pause or a hang while running are failures (D-027: 0 hangs)
  expect(verdict, verdict.join(' | ')).toEqual([]);
});

/** D-095: starts a challenge run through the game's own start function (only in a throwaway profile) */
async function startStageRun(page: import('@playwright/test').Page, id: string): Promise<void> {
  await page.evaluate((cid) => {
    (0, eval)(`void startEndlessRun(CHALLENGE_STAGE, null, null, ${JSON.stringify(cid)})`);
  }, id);
  await page.waitForFunction(
    (cid) => (0, eval)('typeof state !== "undefined" && state ? state.challengeId : null') === cid,
    id,
    { timeout: 15_000 },
  );
}

interface SwapMon {
  name: string;
  level: number;
  types: string[];
}
interface Swap {
  t: number;
  done: number;
  newcomer: { id: number; shiny: boolean } | null;
  before: SwapMon[];
  after?: SwapMon[];
  ms?: number;
  rows: { slot: string; text: string }[];
  html: string | null;
}

/**
 * D-095, R-281: records each swap of "Out With the Old" in the page – the rows on the screen, the newcomer and the
 * team before and after the bot's click. Read only; the first screen's markup is kept as a fixture candidate.
 */
async function watchSwaps(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __pkSwaps: unknown[] };
    w.__pkSwaps = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const st = () => (0, eval)('typeof state !== "undefined" ? state : null') as any;
    const team = () =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((st()?.team ?? []) as any[]).map((m) => ({ name: m.name, level: m.level, types: [...(m.types ?? [])] }));
    const done = () => (st()?.oldNewDone ?? 0) | 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let open: any = null;
    setInterval(() => {
      // the swap screen stays in the DOM after the click (hidden) – only the active screen counts
      const rows = document.querySelectorAll<HTMLElement>('#gift-screen.active #gift-choices.on-rows .on-row');
      // a new run starts at 0 swaps: a swap that never finished (game over) is dropped
      if (open && done() < open.done) open = null;
      if (rows.length && !open) {
        const nx = st()?.oldNewNext;
        open = {
          t: Date.now(),
          done: done(),
          newcomer: nx ? { id: nx.id, shiny: !!nx.shiny } : null,
          before: team(),
          rows: Array.from(rows).map((r) => ({
            slot: r.dataset.gift ?? '',
            text: (r.textContent ?? '').replace(/\s+/g, ' ').trim(),
          })),
          html: w.__pkSwaps.length ? null : (document.getElementById('gift-screen')?.outerHTML ?? null),
        };
      } else if (open && done() > open.done) {
        open.after = team();
        open.ms = Date.now() - open.t;
        w.__pkSwaps.push(open);
        open = null;
      }
    }, 100);
  });
}

/**
 * League lab (D-062): copies `state` and `endlessState` once per run when the league boss screen opens before its
 * first fight. Read only – the page keeps the copies until the test fetches them.
 */
async function watchLeagueEntry(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __pkLeagueDumps?: string[]; __pkLeagueSeen?: Set<string> };
    w.__pkLeagueDumps = [];
    w.__pkLeagueSeen = new Set();
    const ser = (v: unknown) => {
      const seen = new WeakSet<object>();
      return JSON.stringify(v, (_k, x: unknown) => {
        if (typeof x === 'function') return undefined;
        if (x instanceof Set) return { __set: [...x] };
        if (x instanceof Map) return { __map: [...x] };
        if (x && typeof x === 'object') {
          if (seen.has(x)) return undefined;
          seen.add(x);
        }
        return x;
      });
    };
    setInterval(() => {
      try {
        const g = (0, eval)(
          '({ s: typeof state !== "undefined" ? state : null, e: typeof endlessState !== "undefined" ? endlessState : null, w: typeof WT_GAUNTLETS !== "undefined" ? WT_GAUNTLETS : null })',
        ) as { s: Record<string, any> | null; e: Record<string, any> | null; w: { name?: string }[] | null }; // eslint-disable-line @typescript-eslint/no-explicit-any
        const s = g.s;
        const e = g.e;
        const active = document.querySelector('div.screen.active')?.id;
        if (!s?.isEndlessMode || !e || active !== 'elite-prep-screen') return;
        if (Number(e.regionNumber) !== 3 || Number(e.mapIndexInRegion) !== 2) return;
        if ((s._erGauntlet?.idx ?? 0) !== 0) return;
        const key = String(s.runSeed);
        if (w.__pkLeagueSeen!.has(key)) return;
        w.__pkLeagueSeen!.add(key);
        const league = g.w?.[Number(e.wtGauntletPick)]?.name ?? 'League';
        w.__pkLeagueDumps!.push(ser({ league, at: new Date().toISOString(), state: s, endlessState: e }));
      } catch {
        // observation only – a failed copy is skipped
      }
    }, 300);
  });
}

let leagueDumpNo = 0;
async function saveLeagueDumps(page: import('@playwright/test').Page): Promise<void> {
  const dumps = await page
    .evaluate(() => {
      const w = window as unknown as { __pkLeagueDumps?: string[] };
      const out = w.__pkLeagueDumps ?? [];
      w.__pkLeagueDumps = [];
      return out;
    })
    .catch(() => [] as string[]);
  if (!dumps.length) return;
  const dir = join(OUT, 'league-states');
  mkdirSync(dir, { recursive: true });
  for (const d of dumps) {
    const league = String((JSON.parse(d) as { league?: string }).league ?? 'League').replace(/\W+/g, '-');
    writeFileSync(join(dir, `${String(++leagueDumpNo).padStart(2, '0')}-${league}.json`), d);
  }
}

/** pkbot.megaLearn and pkbot.badgeLadder from the extension's storage (service worker) – null when unavailable. */
async function botStores(ctx: import('@playwright/test').BrowserContext): Promise<Record<string, unknown> | null> {
  const sw = ctx.serviceWorkers()[0];
  if (!sw) return null;
  return sw
    .evaluate(
      () =>
        (
          globalThis as unknown as { chrome: { storage: { local: { get(k: string[]): Promise<object> } } } }
        ).chrome.storage.local.get(['pkbot.megaLearn', 'pkbot.badgeLadder']) as Promise<Record<string, unknown>>,
    )
    .catch(() => null);
}

/** Badge levels earned in the arena challenge and unused mega tokens (D-073) – read only, null when unavailable. */
async function chalProgress(
  page: import('@playwright/test').Page,
): Promise<{ earned: number[]; tokens: number | null } | null> {
  return page
    .evaluate(() => {
      const earned = (0, eval)('typeof chalBadgeEarned === "function" ? chalBadgeEarned : null') as
        ((l: number) => boolean) | null;
      const tokens = (0, eval)('typeof getMegaTokens === "function" ? getMegaTokens : null') as (() => number) | null;
      if (!earned) return null;
      return {
        earned: [0, 1, 2, 3, 4, 5, 6, 7].filter((l) => earned(l)),
        tokens: tokens ? Number(tokens()) : null,
      };
    })
    .catch(() => null);
}

/** MVP count per species from the game's challenge stats (D-063) – read only, {} when unavailable. */
async function mvpCounts(page: import('@playwright/test').Page): Promise<Record<string, number>> {
  return page
    .evaluate(() => {
      const f = (0, eval)('typeof getChallengeStats === "function" ? getChallengeStats : null') as
        (() => { mvpCounts?: Record<string, number> }) | null;
      return { ...(f?.()?.mvpCounts ?? {}) };
    })
    .catch(() => ({}));
}
