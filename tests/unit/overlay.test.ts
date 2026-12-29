/** Overlay and settings for the challenge (D-040): status first, then the run, settings only what a challenge needs. */
import { describe, expect, it } from 'vitest';
import { BotController } from '../../src/core/bot';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import type { Platform } from '../../src/platform/types';
import { Overlay } from '../../src/ui/overlay';
import { buildSettingsForm } from '../../src/ui/settings-form';
import { loadFixture } from './helpers';

const platform: Platform = {
  name: 'userscript',
  storage: { get: async () => undefined, set: async () => undefined },
  copyText: async () => true,
  notify: async () => false,
  registerShortcuts: () => undefined,
  ensureBridge: async () => false,
};

function mounted() {
  const doc = loadFixture('map');
  const bot = new BotController(platform, null, doc);
  const ov = new Overlay(bot, platform, doc);
  ov.mount();
  const root = doc.getElementById('pkbot-root')!.shadowRoot!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const emit = () => (bot as any).emit();
  return { doc, bot, root, emit };
}

describe('settings form: only what a challenge needs (D-040)', () => {
  it('challenge, badge level, starter and run end in front; tempo & co. under "Erweitert"; no story fields', () => {
    const doc = loadFixture('title');
    const f = buildSettingsForm(doc, DEFAULT_SETTINGS, () => undefined);
    for (const id of ['pk-chalkind', 'pk-challevel', 'pk-chalstarter', 'pk-restart', 'pk-maxruns'])
      expect(f.querySelector(`#${id}`), id).not.toBeNull();
    const adv = f.querySelector<HTMLDetailsElement>('details.adv')!;
    expect(adv.open).toBe(false);
    for (const id of ['pk-delay', 'pk-watchdog', 'pk-shiny', 'pk-reorder', 'pk-resume', 'pk-notify', 'pk-dock'])
      expect(adv.querySelector(`#${id}`), id).not.toBeNull();
    for (const id of ['pk-mode', 'pk-variant', 'pk-region', 'pk-trainer']) expect(f.querySelector(`#${id}`)).toBeNull();
  });

  it('the badge level only applies to the arena challenge', () => {
    const doc = loadFixture('title');
    const arena = buildSettingsForm(doc, DEFAULT_SETTINGS, () => undefined);
    expect((arena.querySelector('#pk-challevel') as HTMLSelectElement).disabled).toBe(false);
    const daily = buildSettingsForm(doc, { ...DEFAULT_SETTINGS, chalKind: 'daily' }, () => undefined);
    expect((daily.querySelector('#pk-challevel') as HTMLSelectElement).disabled).toBe(true);
    // the greyed field says why (UI review round 4)
    expect(daily.querySelector('label[for="pk-challevel"]')?.textContent).toBe('Orden-Stufe (nur Arena)');
    expect(arena.querySelector('label[for="pk-challevel"]')?.textContent).toBe('Orden-Stufe');
  });
});

describe('overlay (D-040)', () => {
  it('running: status in words, Pause as the primary action, the run with stage track, boss and odds', () => {
    const { bot, root, emit } = mounted();
    bot.view.status = 'running';
    bot.view.run = {
      title: 'Arena-Challenge · Stufe 4',
      stage: 5,
      stages: 9,
      boss: 'Pryce',
      odds: 0.87,
      relics: 2,
      team: [{ name: 'Mewtwo', level: 54, hp: 0.4 }],
    };
    emit();
    expect(root.querySelector('#pk-status')!.textContent).toBe('Läuft');
    expect(root.querySelector('#pk-toggle')!.textContent).toBe('Pause'); // exact: the live test reads it
    const pips = Array.from(root.querySelectorAll('.track .pip'));
    expect(pips).toHaveLength(9);
    expect(pips.filter((p) => p.classList.contains('done'))).toHaveLength(5);
    expect(pips[5]!.classList.contains('now')).toBe(true);
    expect(root.querySelector('.run')!.textContent).toMatch(/Etappe 6 von 9/);
    expect(root.querySelector('.run')!.textContent).toMatch(/Pryce/);
    expect(root.querySelector('.run')!.textContent).toMatch(/87 %/);
    expect(root.querySelector('.team')!.textContent).toMatch(/Mewtwo/);
  });

  it('without a run: an empty state that says what to do', () => {
    const { root, emit } = mounted();
    emit();
    expect(root.querySelector('#pk-status')!.textContent).toBe('Bereit');
    expect(root.querySelector('#pk-toggle')!.textContent).toBe('Start'); // icon is SVG, the text stays exact
    expect(root.querySelector('.run.empty')!.textContent).toMatch(/Start/);
  });

  it('an error pause is marked as a problem in text and colour, a user pause is not', () => {
    const { bot, root, emit } = mounted();
    bot.view.status = 'paused';
    bot.view.pauseReason = 'stalled: no change for 90 s on swap';
    bot.view.pauseKind = 'stalled';
    emit();
    const box = root.querySelector('#pk-pause')!;
    expect(box.getAttribute('data-kind')).toBe('stalled');
    expect(box.classList.contains('bad')).toBe(true);
    expect(box.textContent).toMatch(/Problem/);
    bot.view.pauseReason = 'paused by user';
    bot.view.pauseKind = 'user';
    emit();
    expect(root.querySelector('#pk-pause')!.classList.contains('bad')).toBe(false);
  });

  it('collapsed: a small pill with status and Start/Pause, nothing else', () => {
    const { bot, root, emit } = mounted();
    bot.view.status = 'running';
    bot.view.settings = { ...bot.view.settings, overlayCollapsed: true };
    emit();
    expect(root.querySelector('.panel')!.classList.contains('collapsed')).toBe(true);
    expect(root.querySelector('#pk-toggle')).not.toBeNull();
    expect(root.querySelector('.setbox')).toBeNull();
  });

  it('UI review round 4: "Zuletzt" above the run card, the log newest first, the swap named in the bar', () => {
    const { bot, root, emit } = mounted();
    bot.view.status = 'running';
    bot.view.screen = 'gift';
    bot.view.lastDecision = 'click: swap: member 2 (Lv 19) leaves (sim 1 carry 95, 2 70, D-094)';
    bot.log.info('first line');
    bot.log.info('second line');
    emit();
    const now = root.querySelector('.now')!;
    const runCard = root.querySelector('.run')!;
    expect(now.compareDocumentPosition(runCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(root.getElementById('pk-why')?.textContent).toBe('Platz 2 (Lv 19) geht für den Neuzugang');
    expect(root.querySelector('#pk-hud-sub .act')?.textContent).toBe('Wählt, wer geht');
    const lines = () => Array.from(root.getElementById('pk-log')!.children).map((e) => e.textContent ?? '');
    expect(lines()[0]).toMatch(/second line$/);
    bot.log.info('third line');
    expect(lines()[0]).toMatch(/third line$/);
  });

  it('keeps the ids the tests and the popup rely on', () => {
    const { root, emit } = mounted();
    emit();
    for (const id of [
      'pk-toggle',
      'pk-step',
      'pk-copy',
      'pk-export-runs',
      'pk-screen',
      'pk-bridge',
      'pk-decision',
      'pk-log',
    ])
      expect(root.querySelector(`#${id}`), id).not.toBeNull();
    expect(
      Array.from(root.querySelectorAll('.kv span'))
        .map((e) => e.textContent)
        .join('|')
        .replace(/\u00a0/g, ' '),
    ).toMatch(/Runs\|0 · 0 Siege · 0 Niederlagen/);
    expect(root.getElementById('pk-runs')?.textContent).not.toMatch(/Siegquote/);
  });

  it('goals: the win rate under the runs once there are some (UI review round 5, R-169)', () => {
    const { bot, root, emit } = mounted();
    bot.view.stats = { runs: 23, wins: 6, losses: 17, actions: 0 };
    emit();
    const runs = root.getElementById('pk-runs')!;
    const ln = (i: number) => runs.querySelectorAll('.ln')[i]?.textContent?.replace(/\u00a0/g, ' ');
    expect(ln(0)).toBe('23 · 6 Siege · 17 Niederlagen'); // the numbers keep their words (no break)
    expect(ln(1)).toMatch(/^Siegquote 26\s%$/);
  });
});

/** the text of a row: its fixed lines joined by '|', protected spaces and hyphens as plain ones */
const plain = (el: Element | null | undefined) =>
  el
    ? (el.children.length ? Array.from(el.children).map((c) => c.textContent) : [el.textContent])
        .join('|')
        .replace(/\u00a0/g, ' ')
        .replace(/\u2011/g, '-')
    : null;

describe('overlay: mega goal progress (R-262, D-063)', () => {
  it('shows the stone the carry works toward with its MVP count', () => {
    const { bot, root, emit } = mounted();
    bot.view.mega = { name: 'Knakrack', mvp: 7, tier: 10 };
    emit();
    expect(root.getElementById('pk-mega')?.textContent).toBe('Knakrack 7/10');
  });
  it('no target (off, owned, no bracelet): no row', () => {
    const { bot, root, emit } = mounted();
    bot.view.mega = null;
    emit();
    expect(root.getElementById('pk-mega')).toBeNull();
  });
  // D-073: unused mega tokens (5 MVP wins each) wait in the save; the player sets them, the bot never does
  it('unused mega tokens: a hint row, none without tokens', () => {
    const { bot, root, emit } = mounted();
    bot.view.megaTokens = 1;
    emit();
    const row = () => root.getElementById('pk-megatokens');
    expect(plain(row())).toBe('1 frei (je 5 MVP-Siege), im Spiel einlösen');
    expect(row()?.textContent).toContain('5\u00a0MVP\u2011Siege'); // number and word stay together
    expect(root.getElementById('pk-megatip')).toBeNull();
    bot.view.megaTokens = 0;
    emit();
    expect(row()).toBeNull();
  });
  // D-076: where a token saves the bot the most time, from its own runs; a second line of the token row
  it('token tip: the stone and the farming time a token saves, only with free tokens', () => {
    const { bot, root, emit } = mounted();
    bot.view.megaTokens = 2;
    bot.view.megaTokenTip = { name: 'Despotar', mvp: 3, hours: 3.7 };
    emit();
    const tip = () => root.getElementById('pk-megatip');
    expect(plain(tip())).toBe('Tipp: auf Despotar, spart etwa 4 h Farmen');
    expect(tip()?.textContent).toContain('4\u00a0h');
    expect(tip()?.parentElement?.id).toBe('pk-megatokens');
    expect(plain(root.getElementById('pk-megatokens'))).toBe(
      '2 frei (je 5 MVP-Siege), im Spiel einlösen|Tipp: auf Despotar, spart etwa 4 h Farmen',
    );
    bot.view.megaTokenTip = { name: 'Garados', mvp: 2, hours: 0.4 };
    emit();
    expect(plain(tip())).toBe('Tipp: auf Garados, spart unter 1 h Farmen');
    bot.view.megaTokenTip = { name: 'Despotar', mvp: 5, hours: 80 };
    emit();
    expect(plain(tip())).toBe('Tipp: auf Despotar, spart über 50 h Farmen');
    bot.view.megaTokens = 0;
    emit();
    expect(tip()).toBeNull();
  });
  // R-273: the plan of "Automatisch (alle)" for today, with the weekly gift the player collects
  it('today: the plan line and the gift hint; none without a plan', () => {
    const { bot, root, emit } = mounted();
    bot.view.plan = { line: 'Tages-Challenge Pflanze (+2.000 ₽) · Woche 0/1 · dann Arena', gift: 500 };
    emit();
    expect(plain(root.getElementById('pk-plan'))).toBe(
      'Tages-Challenge Pflanze (+2.000 ₽)|Woche 0/1, dann Arena|Wochen-Geschenk 500 ₽ selbst abholen',
    );
    expect(root.getElementById('pk-plan')?.textContent).toContain('2.000\u00a0₽');
    bot.view.plan = { line: 'Tages-Challenge erledigt · dann Arena', gift: null };
    emit();
    expect(plain(root.getElementById('pk-plan'))).toBe('Tages-Challenge erledigt|dann Arena');
    bot.view.plan = null;
    emit();
    expect(root.getElementById('pk-plan')).toBeNull();
  });
  // R-269: during the ladder the strongest carry plays, not the mega line – the overlay says why
  it('badge ladder: level, goal, attempt and that the mega line waits; resting; no row without a ladder', () => {
    const { bot, root, emit } = mounted();
    bot.view.ladder = { level: 5, attempt: 2, resting: false };
    emit();
    const row = () => root.getElementById('pk-ladder');
    expect(plain(row())).toBe('Stufe 5, Ziel 7 (2 Mega-Token)|Versuch 2/12, Mega-Linie wartet');
    expect(row()?.textContent).toContain('Stufe\u00a05');
    expect(row()?.textContent).toContain('Mega\u2011Token');
    bot.view.ladder = { level: 6, attempt: 12, resting: true };
    emit();
    expect(plain(row())).toBe('Ruht nach 12 Niederlagen auf Stufe 6|Mega-Linie farmt wieder Stufe 1');
    bot.view.ladder = null;
    emit();
    expect(row()).toBeNull();
  });
});

describe('overlay keeps still while nothing changes (D-081, user finding with 0.2.0)', () => {
  it('the idle refresh with an unchanged view does not rebuild the panel (an open select list stays open)', () => {
    const { bot, root, emit } = mounted();
    emit();
    const hud = root.querySelector('.hud');
    const sel = root.getElementById('pk-chalkind');
    emit(); // the bot's idle refresh every 1.5 s: same view
    emit();
    expect(root.querySelector('.hud')).toBe(hud);
    expect(root.getElementById('pk-chalkind')).toBe(sel);
    bot.view.lastDecision = 'something new';
    emit();
    expect(root.querySelector('.hud')).not.toBe(hud);
  });

  it('a step of the overlay alone (the speed tip asks first) is drawn at once, though the view is the same', () => {
    const { bot, root, emit } = mounted();
    bot.view.speedSuggestions = ['autoSkipBattles'];
    emit();
    (root.getElementById('pk-speed-ask') as HTMLElement).click();
    expect(root.getElementById('pk-speed-yes')).not.toBeNull();
    (root.getElementById('pk-speed-no') as HTMLElement).click();
    expect(root.getElementById('pk-speed-yes')).toBeNull();
    expect(root.getElementById('pk-speed-ask')).not.toBeNull();
  });

  it('an open select keeps its element while the bar is redrawn; a new form keeps "Erweitert" open', () => {
    const { bot, root, emit } = mounted();
    emit();
    (root.querySelector('[data-tab="settings"]') as HTMLElement).click();
    const sel = root.getElementById('pk-chalkind') as HTMLSelectElement;
    sel.focus();
    const hud = root.querySelector('.hud');
    bot.view.lastDecision = 'map simulation';
    bot.view.status = 'running';
    emit();
    expect(root.querySelector('.hud')).not.toBe(hud); // the bar shows the news
    expect(root.getElementById('pk-chalkind')).toBe(sel); // the select is the same element, never moved
    expect(root.activeElement).toBe(sel);
    // the other tabs are redrawn and the settings pane is still the one shown
    expect((root.getElementById('pk-pane-settings') as HTMLElement).hidden).toBe(false);
    expect((root.getElementById('pk-pane-run') as HTMLElement).hidden).toBe(true);
    // a setting changed inside "Erweitert": the new form keeps the section open
    (root.querySelector('details.adv') as HTMLDetailsElement).open = true;
    bot.view.settings = { ...bot.view.settings, actionDelayMs: 900 };
    emit();
    expect(root.getElementById('pk-chalkind')).not.toBe(sel);
    expect((root.querySelector('details.adv') as HTMLDetailsElement).open).toBe(true);
  });
});

describe('overlay redesign: bar and tabs (D-079)', () => {
  const run = {
    title: 'Arena-Challenge · Stufe 1',
    stage: 2,
    stages: 9,
    boss: 'Janine',
    odds: 0.82,
    relics: 2,
    team: [{ name: 'Gible', level: 14, hp: 1 }],
  };

  it('the bar: state, the badge case of the run, the odds and the boss in one line, Pause as the one action', () => {
    const { bot, root, emit } = mounted();
    bot.view.status = 'running';
    bot.view.screen = 'map';
    bot.view.run = run;
    emit();
    const hud = root.querySelector('.hud')!;
    expect(hud.querySelector('#pk-status')?.textContent).toBe('Läuft');
    expect(hud.querySelectorAll('.case i')).toHaveLength(9);
    expect(hud.querySelectorAll('.case i.done')).toHaveLength(2);
    expect(hud.querySelector('.case i.now')).not.toBeNull();
    expect(root.getElementById('pk-hud-odds')?.textContent).toBe('82%');
    expect(root.getElementById('pk-hud-sub')?.textContent).toBe('Weg zu Janine · Sieg 82%');
    expect(hud.querySelector('#pk-toggle')?.textContent).toBe('Pause');
    // what the bot does right now, in German: a fight, a gift, an evolution on top of the map
    for (const [screen, text] of [
      ['battle', 'Kampf'],
      ['gift', 'Wählt Geschenk'],
      // the bot names the overlay by its element id (live: the kind never reached the bar)
      ['map + evo-overlay', 'Entwicklung'],
      ['title + mega-stones-modal', 'Spielmenü offen, wartet'],
    ]) {
      bot.view.screen = screen!;
      emit();
      expect(root.querySelector('#pk-hud-sub .act')?.textContent).toBe(text);
    }
    // not running: who is next, not an activity the bot is not doing
    bot.view.status = 'idle';
    emit();
    // UI review round 4: the stage is in the badge case, the line names the boss (it was cut on phones)
    expect(root.getElementById('pk-hud-sub')?.textContent).toBe('Boss Janine · Sieg 82%');
  });

  it('the bar shows the team HP in a thin strip, one segment per Pokémon (UI review round 2)', () => {
    const { bot, root, emit } = mounted();
    bot.view.status = 'running';
    bot.view.screen = 'map';
    bot.view.run = {
      ...run,
      team: [
        { name: 'Gible', level: 14, hp: 1 },
        { name: 'Zubat', level: 12, hp: 0.3 },
        { name: 'Geodude', level: 11, hp: 0 },
      ],
    };
    emit();
    const strip = root.getElementById('pk-hud-team')!;
    expect(strip.getAttribute('role')).toBe('img');
    expect(strip.getAttribute('aria-label')).toBe('Team-KP: Gible 100 %, Zubat 30 %, Geodude besiegt');
    const fills = Array.from(strip.querySelectorAll('i > b')) as HTMLElement[];
    expect(fills.map((f) => f.style.width)).toEqual(['100%', '30%', '0%']);
    expect(fills.map((f) => f.className)).toEqual(['', 'mid', 'low']);
    // no run, no strip
    bot.view.run = null;
    emit();
    expect(root.getElementById('pk-hud-team')).toBeNull();
  });

  it('a game menu: the bar says "Wartet" and counts down, also in the pill (D-082, UI review round 2)', () => {
    const { bot, root, emit } = mounted();
    bot.view.status = 'running';
    bot.view.screen = 'title + mega-stones-modal';
    bot.view.lastDecision =
      'wait: game menu mega-stones-modal open – the player uses it, the bot waits (closes in 25 s without input)';
    emit();
    expect(root.querySelector('#pk-status')?.textContent).toBe('Wartet');
    expect(root.querySelector('#pk-hud-sub .act')?.textContent).toBe('Menü schließt in 25 s');
    // the pill hides the second line – the seconds stay next to the status
    expect(root.querySelector('.hud-top .pill-note')?.textContent).toBe('25\u202fs');
    // the bot closes the menu: back to work
    bot.view.screen = 'title';
    bot.view.lastDecision = 'click: close the game menu mega-stones-modal (it only shows, nothing is chosen)';
    emit();
    expect(root.querySelector('#pk-status')?.textContent).toBe('Läuft');
    expect(root.querySelector('.hud-top .pill-note')).toBeNull();
  });

  it('a stop says in the bar why and what to do, and never unfolds the sheet over the game (D-079)', () => {
    const { bot, root, emit } = mounted();
    bot.view.settings = { ...bot.view.settings, overlayCollapsed: true };
    bot.view.status = 'paused';
    bot.view.pauseKind = 'stalled';
    bot.view.pauseReason = 'stalled: no change for 60 s';
    emit();
    expect(root.getElementById('pk-status')?.textContent).toBe('Problem');
    expect(root.getElementById('pk-status')?.classList.contains('problem')).toBe(true);
    const sub = root.getElementById('pk-hud-sub')!;
    expect(sub.classList.contains('bad')).toBe(true);
    // UI review round 3: the short form – two lines at most, the bar keeps its height
    expect(sub.textContent).toBe('Keine Reaktion. Spiel prüfen, dann ▶.');
    expect(sub.getAttribute('data-kind')).toBe('stalled');
    expect(root.querySelector('.hud')?.classList.contains('stopped')).toBe(true);
    // the pill hides line 2: "!" in the problem colour says there is something to read
    expect(root.querySelector('.hud-top .pill-alert.bad')?.textContent).toBe('!');
    expect(root.querySelector('.hud-main .sr')?.textContent).toMatch(/Der Bot hat angehalten/);
    expect(root.querySelector('.panel')?.classList.contains('collapsed')).toBe(true);
    bot.view.pauseKind = 'unsupported';
    bot.view.pauseReason = 'unknown screen: foo';
    emit();
    expect(root.getElementById('pk-status')?.textContent).toBe('Pausiert');
    expect(root.getElementById('pk-hud-sub')?.classList.contains('warn')).toBe(true);
    expect(root.getElementById('pk-hud-sub')?.textContent).toBe('Unbekannt: selbst weiter, dann ▶.');
    expect(root.querySelector('.hud-top .pill-alert:not(.bad)')).not.toBeNull();
    // UI review round 5 (D-097): the pill hides line 2 – it names the stop in one word instead of "Pausiert"
    expect(root.querySelector('.hud-top .pill-word')?.textContent).toBe('Unbekannt');
    expect(root.querySelector('.hud')?.classList.contains('has-word')).toBe(true);
    // running again: no "!" and the normal bar
    bot.view.status = 'running';
    bot.view.pauseReason = null;
    bot.view.pauseKind = null;
    emit();
    expect(root.querySelector('.pill-alert')).toBeNull();
    expect(root.querySelector('.pill-word')).toBeNull();
    expect(root.querySelector('.hud')?.classList.contains('stopped')).toBe(false);
  });

  it("a pause shows its headline in the bar: orange when it is the player's turn, red for a problem", () => {
    const { bot, root, emit } = mounted();
    bot.view.status = 'paused';
    bot.view.pauseReason = 'unsupported screen';
    bot.view.pauseKind = 'unsupported';
    emit();
    const sub = () => root.getElementById('pk-hud-sub')!;
    expect(sub().textContent).toMatch(/^Unbekannt: /);
    expect(sub().className).toMatch(/warn/); // the player's turn, not a fault
    bot.view.pauseReason = 'stalled: no progress';
    bot.view.pauseKind = 'stalled';
    emit();
    expect(root.getElementById('pk-status')?.textContent).toBe('Problem');
    expect(sub().className).toMatch(/bad/);
    expect(root.querySelector('.dot.problem')).not.toBeNull();
  });

  it('tabs: Run first, a click shows another pane and keeps it across renders', () => {
    const { bot, root, emit } = mounted();
    emit();
    const tabs = Array.from(root.querySelectorAll('.tabs [role="tab"]')).map((t) => t.textContent);
    expect(tabs).toEqual(['Run', 'Ziele', 'Einstellungen', 'Mehr']);
    expect((root.getElementById('pk-pane-run') as HTMLElement).hidden).toBe(false);
    expect((root.getElementById('pk-pane-settings') as HTMLElement).hidden).toBe(true);
    (root.querySelector('[data-tab="settings"]') as HTMLButtonElement).click();
    expect((root.getElementById('pk-pane-settings') as HTMLElement).hidden).toBe(false);
    expect(root.querySelector('[data-tab="settings"]')!.getAttribute('aria-selected')).toBe('true');
    bot.view.status = 'running';
    emit(); // the bot keeps emitting while running: the open tab stays
    expect((root.getElementById('pk-pane-settings') as HTMLElement).hidden).toBe(false);
    expect(root.querySelector('#pk-pane-settings #pk-chalkind')).not.toBeNull();
  });

  it('collapsed: only the bar, a tap on it opens the sheet', async () => {
    const { bot, root, emit } = mounted();
    bot.view.settings = { ...bot.view.settings, overlayCollapsed: true };
    emit();
    expect(root.querySelector('.sheet')).toBeNull();
    expect(root.querySelector('.hud-main')!.getAttribute('aria-expanded')).toBe('false');
    (root.querySelector('.hud-main') as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(bot.view.settings.overlayCollapsed).toBe(false);
  });
});

describe('reset without confirmation (R-226, D-086)', () => {
  it('warns on the run tab while the game skips the reset confirmation', () => {
    const { bot, root, emit } = mounted();
    emit();
    expect(root.getElementById('pk-reset-warn')).toBeNull();
    bot.view.resetUnguarded = true;
    emit();
    expect(root.getElementById('pk-reset-warn')?.textContent).toContain('Reset Run');
  });
});
