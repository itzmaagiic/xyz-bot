/**
 * The in-game overlay – main control surface on both platforms. Shadow DOM keeps game CSS out.
 *
 * D-079 (redesign, user request 2026-12-07 "effizienter und schöner, erst iPhone, dann PC"):
 * - a bar that is always there: state in words and colour, the 9 stages as a badge case, the odds in the game's own
 *   pixel font, and the one primary action (Start/Pause). Tapping the bar opens a sheet with tabs (Run, Ziele,
 *   Einstellungen, Mehr) instead of one long scroll.
 * - the panel goes where it covers the fewest game controls (dock.ts): phone at the bottom (thumb zone), at the top or
 *   below the game's bar; desktop in a free corner. A dragged panel stays where the user put it (desktop).
 * - efficient: one render per frame at most, the sheet keeps its scroll position.
 */
import type { BotController, BotView } from '../core/bot';
import type { WritableSetting } from '../core/bridge/protocol';
import type { LogEntry } from '../core/log/logger';
import type { BotSettings } from '../core/settings';
import type { Platform } from '../platform/types';
import { PAGE_SHORTCUTS } from '../platform/types';
import { buildSettingsForm } from './settings-form';
import { toast } from './toast';
import { downloadText } from './download';
import { exportFileName } from '../core/log/run-log';
import { LADDER_MAX_ATTEMPTS, LADDER_TARGET } from '../core/strategy/ladder';
import { noteRejection } from '../core/log/note';
import { isErrorKind, pauseAction, pauseHeadline, pauseShort, pauseWord } from '../core/pause-reason';
import { chooseDock, type Dock, type Rect } from './dock';
import { GAME_MENUS } from '../core/screens/detector';
import { explainLast } from './explain';

/** D-082: seconds until the bot closes the open game menu nobody uses (null: no game menu or no countdown) */
function menuSeconds(screen: string, last: string): number | null {
  const overlay = screen.split(' + ')[1];
  if (!overlay || !GAME_MENUS.has(overlay)) return null;
  const m = last.match(/closes in (\d+) s/);
  return m ? Number(m[1]) : null;
}

/** a phone: narrow, or a touch screen lying on its side – landscape starts folded too (UI review round 2) */
function isPhone(win: Window | null | undefined): boolean {
  if (!win) return false;
  if ((win.innerWidth || 1000) <= 520) return true;
  const coarse = typeof win.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches;
  return coarse && (win.innerHeight || 1000) <= 520;
}

/** D-079: what the bot does right now, in plain German (line 2 of the bar while it runs), null when unknown */
function activity(screen: string, boss: string | null, last = ''): string | null {
  // the bot reports the overlay by its element id (view.screen = "map + evo-overlay")
  const [kind, overlay] = screen.split(' + ');
  // D-082 + UI review round 2: the countdown until the bot closes a game menu nobody uses
  const left = menuSeconds(screen, last);
  if (overlay && GAME_MENUS.has(overlay))
    return left != null ? `Menü schließt in ${left} s` : 'Spielmenü offen, wartet';
  switch (overlay) {
    case 'evo-overlay':
    case 'eevee-choice-overlay':
      return 'Entwicklung';
    case 'item-equip-modal':
    case 'usable-item-modal':
      return 'Setzt Item ein';
    case 'uwr-overlay':
      return 'Schließt Hinweis';
    default:
      break;
  }
  const map: Record<string, string> = {
    battle: 'Kampf',
    catch: 'Wählt Fang',
    item: 'Wählt Item',
    passive: 'Wählt Relikt',
    swap: 'Tauscht Pokémon',
    trade: 'Tausch',
    shiny: 'Shiny',
    badge: 'Orden geholt',
    'elite-prep': 'Liga: Reihenfolge',
    starter: 'Wählt Starter',
    gift: /swap:/.test(last) ? 'Wählt, wer geht' : 'Wählt Geschenk',
    'challenge-select': 'Wählt Challenge',
    'challenge-level': 'Wählt Stufe',
    'stat-buff': 'Wählt Bonus',
    gameover: 'Run verloren',
    win: 'Run gewonnen',
    title: 'Startbildschirm',
  };
  if (kind === 'map') return boss ? `Weg zu ${boss}` : 'Wählt Weg';
  return (kind && map[kind]) ?? null;
}

const SVG = (body: string, size = 16) =>
  `<svg viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true" focusable="false">${body}</svg>`;
const ICON_PLAY = SVG('<path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/>');
const ICON_PAUSE = SVG(
  '<rect x="3" y="2.5" width="3.5" height="11" rx="1" fill="currentColor"/>' +
    '<rect x="9.5" y="2.5" width="3.5" height="11" rx="1" fill="currentColor"/>',
);
const ICON_CHEVRON = SVG(
  '<path d="M3.5 10 8 5.5l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  20,
);

/** the game's own option names in plain German (R-174) */
function gameSettingName(k: WritableSetting): string {
  const names: Partial<Record<WritableSetting, string>> = {
    autoSkipBattles: 'Kämpfe überspringen',
    autoSkipAllBattles: 'alle Kämpfe überspringen',
    autoSkipEvolve: 'Entwicklungen überspringen',
  };
  return names[k] ?? k;
}

function challengeTitle(s: BotSettings): string {
  return s.chalKind === 'daily'
    ? 'Tages-Challenge'
    : s.chalKind === 'weekly'
      ? 'Wochen-Challenge'
      : s.chalKind === 'auto'
        ? 'Challenges automatisch'
        : 'Arena-Challenge';
}

type Tab = 'run' | 'goals' | 'settings' | 'more';
const TABS: { id: Tab; label: string }[] = [
  { id: 'run', label: 'Run' },
  { id: 'goals', label: 'Ziele' },
  { id: 'settings', label: 'Einstellungen' },
  { id: 'more', label: 'Mehr' },
];

/** interactive game elements the panel should not cover (R-002) */
const GAME_CONTROLS =
  'button, a[href], select, input, [role="button"], [onclick], .map-node--clickable, .item-card, .dex-card, .poke-card, .gift-card, .gym-pick';
/** D-079: the game's top bar – never covered */
const HARD_CONTROLS = '#run-menu-toggle, .map-menu-icons, #btn-mart-nav, #btn-fullscreen, [data-menu]';
/** D-079: what a player taps most – covering it costs the most */
const MAIN_CONTROLS =
  '.item-card, .dex-card, .poke-card, .gift-card, .gym-pick, .btn-primary, .btn-secondary, .btn-lg, .choice-skip-btn';
/** D-089: filters and sorting rows of a list (PC box) – a tap more than once a run */
const ROW_CONTROLS = '.hof-sort-btn, .pc-filter-btn, [class*="filter-btn"], [class*="sort-btn"]';
/** D-089: cards are controls only when the game makes them tappable; the team cards on Game Over are not */
const CARDS = '.item-card, .dex-card, .poke-card';
const TAPPABLE = '[role="button"], [tabindex], [onclick], [data-shortcut], [data-gift]';
/** D-089: the close button of a game menu is never covered */
const MODAL_CLOSE =
  '.game-modal .btn-icon-close, .game-modal [aria-label="Schließen"], .game-modal [aria-label="Close"]';
/** D-089: the pill (status and Start/Pause) when the bar covers a control everywhere */
const PILL = { w: 184, h: 60 };
/** UI review round 3: the game's choice rows and cards that are tappable by their cursor alone (trade rows …) */
const CHOICE_ROWS =
  '.trade-member-row, .trade-mystery-card, .trade-type-choice, .title-mode-card, .chal-card, .trainer-card, .mega-choice-card, .vitamin-card, .history-region-btn';
/** what the player reads the sheet with: a touch, a key or the mouse over it keeps the sheet open this long */
const READING_MS = 15_000;

const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
/* D-079: night navy like the game's pixel sky and panels; one accent = badge gold; state in colour AND words.
   Numbers that belong to the game (stages, odds, levels) use the game's own pixel font. */
.panel { --bg:#141a33; --surface:#1c2347; --line:#2f3a6b; --fg:#eef1fb; --muted:#a8b1d6; --gold:#f4c542;
  --gold-ink:#231a00; --run:#4ade80; --pause:#ffa94d; --bad:#ff8a8a;
  --px: 'Pokemon BW', 'Press Start 2P', ui-monospace, monospace;
  color-scheme: dark; position: fixed; left: 16px; bottom: 16px; z-index: 2147483645;
  width: min(400px, calc(100vw - 32px)); display:flex; flex-direction:column;
  background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 12px;
  box-shadow: inset 0 0 0 2px #0e1330, 0 8px 24px rgba(4,8,24,.55);
  font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
.panel.dock-bottom { flex-direction: column-reverse; }
/* D-089: the pill – status and Start/Pause only, in a free corner, when the bar would cover a game control */
/* never across the middle of the screen: a full-width game button keeps its centre free */
.panel.pill { width:184px; width:min(184px, calc(50vw - 12px)); }
.panel.pill .hud { min-height:56px; padding:8px; gap:8px; }
/* D-097: a tight bar for a narrow free strip (team full) – 4 px less padding above and below */
.panel.tight .hud { min-height:56px; padding-top:4px; padding-bottom:4px; }
.panel.tight .hud-team { bottom:-4px; height:3px; }
.panel.pill .hud-main { flex:1; gap:0; }
.panel.pill .hud-top { gap:4px; }
.pill-chev { display:none; color: var(--muted); }
.panel.pill .pill-chev { display:inline-flex; }
.pill-chev svg { width:12px; height:12px; }
/* UI review round 3: a stop that needs the player shows "!" in the pill – a tap opens the reason */
.pill-alert { display:none; width:16px; height:16px; border-radius:8px; flex:none; align-items:center;
  justify-content:center; font: 700 12px/1 system-ui, sans-serif; background: var(--pause); color: var(--gold-ink); }
.alerting .pill-alert.bad { background: var(--bad); }
.panel.pill .alerting .pill-alert { display:inline-flex; }
.panel.pill .alerting .pill-chev { display:none; }
.panel.pill .hud .hud-sub, .panel.pill .case, .panel.pill #pk-collapse { display:none; }
.pill-note { display:none; font: 12px/1 var(--px); color: var(--muted); flex:none; }
.panel.pill .pill-note { display:inline; }
.pill-word { display:none; font-weight:700; white-space:nowrap; }
.panel.pill .pill-word { display:inline; }
.panel.pill .hud.has-word #pk-status { display:none; }
/* the pill has room for "Wartet 25 s" only without the dot and the arrow (the word says the state) */
.panel.pill .waiting .dot, .panel.pill .waiting .pill-chev { display:none; }
.panel.pill #pk-toggle { min-width:52px; padding:8px 12px; }
.panel.pill #pk-toggle svg { margin-right:0; }
.panel.pill #pk-toggle .tlabel { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0);
  white-space:nowrap; }
button, select, input { font: inherit; color: inherit; }
button { min-height:44px; min-width:44px; padding:8px 16px; border-radius:8px; border:1px solid var(--line);
  background: var(--surface); cursor:pointer; }
button.primary { background: var(--gold); border-color: var(--gold); color: var(--gold-ink); font-weight:700; }
button.icon { padding:8px; background:transparent; border-color:transparent; color: var(--muted); }
/* a yes inside a question: gold outline, so Start/Pause stays the only filled gold button (UI review round 2) */
button.confirm { border-color: var(--gold); color: var(--gold); font-weight:700; }
.sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
button:focus-visible, select:focus-visible, input:focus-visible, summary:focus-visible, .hud-main:focus-visible {
  outline:2px solid var(--gold); outline-offset:2px; }
button svg { vertical-align: -3px; }
button.primary svg { margin-right: 8px; }

/* the bar */
.hud { display:flex; align-items:center; gap:12px; padding:8px 8px 8px 12px; min-height:64px; user-select:none; }
.dot { width:12px; height:12px; border-radius:3px; background:var(--muted); flex:none; }
.dot.running { background:var(--run); } .dot.paused { background:var(--pause); } .dot.problem { background:var(--bad); }
.hud-main { flex:1; min-width:0; min-height:44px; display:flex; flex-direction:column; justify-content:center; gap:4px;
  cursor:pointer; border-radius:8px; }
/* UI review round 3: Start/Pause sits at the anchored edge – a taller bar or the pill never moves it under the thumb */
.dock-bottom .hud > button { align-self:flex-end; } .dock-top .hud > button { align-self:flex-start; }
.hud-top { display:flex; align-items:center; gap:8px; min-width:0; }
#pk-status { font-size:16px; font-weight:700; line-height:1.2; }
.case { display:grid; grid-template-columns: repeat(8, minmax(4px, 8px)) minmax(8px, 14px); gap:4px; align-items:center;
  flex:0 1 auto; min-width:0; }
/* empty slots with a light edge: 3:1 against the panel (WCAG 1.4.11) */
.case i { height:8px; border-radius:2px; background: var(--line); box-shadow: inset 0 0 0 1px #6b78b8; }
.case i.done { background: var(--gold); }
.case i.now { background: transparent; box-shadow: inset 0 0 0 2px var(--gold); }
.case i.league { height:10px; border-radius:2px 5px 5px 2px; }
.hud-odds { font: 14px/1 var(--px); letter-spacing:0; flex:none; }
/* line 2: what the bot does (shortened), then the odds that never get cut */
.hud-sub { font-size:14px; color: var(--muted); display:flex; gap:4px; min-width:0; align-items:baseline; }
.hud-sub .act { min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.hud-sub .sep, .hud-sub .odds-label { flex:none; }
/* a stop that needs the player: the short text (≤ 48 characters) in two lines at most, in the pause colour (orange)
   or the problem colour (red) – the bar grows by 8 px at most, away from its anchor; Start/Pause sits at the anchored
   edge and does not move (UI review round 3) */
.hud.stopped .hud-main { gap:4px; }
.hud .hud-sub.bad, .hud .hud-sub.warn { display:block; white-space:normal; overflow:hidden; font-size:14px;
  line-height:1.25; max-height:2.5em; }
.hud-sub.bad { color: var(--bad); } .hud-sub.warn { color: var(--pause); }
/* in the bar's bottom padding: the bar keeps its height, Start/Pause does not move (UI review round 2) */
.hud-main { position:relative; }
.hud-team { position:absolute; left:0; bottom:-6px; width:min(240px, 100%); display:flex; gap:4px; height:4px; }
/* a fainted Pokémon: an empty segment with a light edge, 3:1 against the panel (UI review round 3) */
.hud-team i { flex:1; border-radius:2px; background: var(--line); overflow:hidden; box-shadow: inset 0 0 0 1px #6b78b8; }
.hud-team b { display:block; height:100%; background: var(--run); }
.hud-team b.mid { background: var(--gold); } .hud-team b.low { background: var(--bad); }
#pk-status.problem { color: var(--bad); }
#pk-toggle { flex:none; min-width:104px; }
.good { color: var(--run); } .mid { color: var(--gold); } .low { color: var(--bad); }
.odds { white-space:nowrap; } /* "87 %" never splits at the line end */

/* the sheet */
.sheet { display:flex; flex-direction:column; min-height:0; border-color: var(--line); }
.dock-bottom .sheet { border-bottom:1px solid var(--line); }
.dock-top .sheet { border-top:1px solid var(--line); }
.tabs { display:grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr) minmax(0,1.7fr) minmax(0,1fr); gap:8px; padding:8px 8px 0; }
.tabs button { border:0; background:transparent; color: var(--muted); padding:8px 4px; border-radius:8px 8px 0 0;
  font-size:14px; box-shadow: inset 0 -2px 0 var(--line); }
.tabs button[aria-selected="true"] { color: var(--fg); font-weight:700; box-shadow: inset 0 -3px 0 var(--gold); }
.pane { overflow:auto; padding:12px 16px 24px; display:flex; flex-direction:column; gap:12px;
  max-height: calc(100vh - 220px); max-height: min(calc(100vh - 220px), var(--pane-fit, 100vh));
  overscroll-behavior: contain; }
.pane[hidden] { display:none; }
/* UI review round 3: in a cut pane every block keeps its height (the "Zuletzt" line and the log were 0 px) */
.pane > * { flex-shrink:0; }
/* … and a soft edge says there is more below (scroll shadows, no script) */
.pane { background:
  linear-gradient(var(--bg) 30%, rgba(20,26,51,0)) center top / 100% 24px no-repeat local,
  linear-gradient(rgba(20,26,51,0), var(--bg) 70%) center bottom / 100% 24px no-repeat local,
  linear-gradient(rgba(4,8,24,.6), rgba(4,8,24,0)) center top / 100% 12px no-repeat scroll,
  linear-gradient(rgba(4,8,24,0), rgba(4,8,24,.6)) center bottom / 100% 12px no-repeat scroll; }
/* UI review round 3: the sheet the bot left open folds to the bar where it would cover a game control */
.panel.folded .sheet { display:none; }
.row { display:flex; gap:8px; flex-wrap:wrap; }
.alert { border-radius:8px; padding:8px 12px; background: var(--surface); border-left:4px solid var(--pause); }
.alert.bad { border-left-color: var(--bad); }
.alert b { display:block; }
.alert .todo { display:block; margin-top:4px; }
.alert .detail { font-size:12px; color: var(--muted); overflow-wrap: break-word; }
.alert .row { margin-top:8px; }
.run { background: var(--surface); border-radius:12px; padding:12px; display:flex; flex-direction:column; gap:8px; }
.run.empty { color: var(--muted); }
.run-head { display:flex; justify-content:space-between; align-items:baseline; gap:8px; font-weight:700; }
.run-head .relics { font-weight:400; font-size:12px; color: var(--muted); }
.track { display:grid; grid-template-columns: repeat(8, 1fr) 1.6fr; gap:4px; }
.pip { height:12px; border-radius:2px; background: var(--line); }
.pip.done { background: var(--gold); }
.pip.now { background: transparent; box-shadow: inset 0 0 0 2px var(--gold); }
.pip.league { border-radius:2px 6px 6px 2px; }
.stage { display:flex; gap:12px; align-items:baseline; flex-wrap:wrap; }
.px { font-family: var(--px); letter-spacing:.5px; }
.odds { font-weight:700; }
.odds.good { color: var(--run); } .odds.mid { color: var(--gold); } .odds.low { color: var(--bad); }
.team { list-style:none; margin:0; padding:0; display:grid; grid-template-columns: 1fr auto 64px; gap:4px 8px;
  font-size:14px; align-items:center; }
.team li { display:contents; }
.team .lv { font: 12px/1 var(--px); color: var(--muted); }
.hp { height:6px; border-radius:3px; background: var(--line); overflow:hidden; }
.hp i { display:block; height:100%; background: var(--run); }
.hp i.mid { background: var(--gold); } .hp i.low { background: var(--bad); }
.hp { box-shadow: inset 0 0 0 1px #6b78b8; }
.ko { font: 12px/1 var(--px); color: var(--bad); }
.now { margin:0; overflow-wrap: break-word; max-height: calc(3 * 1.45em); overflow:hidden; cursor:pointer; }
.now.full { max-height:none; }
/* the bot's own reason (English, technical) only on a tap – the German sentence comes first (UI review 2) */
.now .raw { display:none; } .now.full .raw { display:block; color: var(--muted); font-size:12px; margin-top:4px; }
.lbl { color: var(--muted); }
.kv { display:grid; grid-template-columns: auto 1fr; gap:8px 12px; font-size:14px; }
.kv .ln { display:block; }
.kv > span:nth-child(odd) { color:var(--muted); }
details { border-top:1px solid var(--line); padding-top:8px; }
summary { cursor:pointer; min-height:44px; display:flex; align-items:center; gap:12px; font-weight:600;
  list-style:none; }
summary::-webkit-details-marker { display:none; }
summary::before { content:''; width:8px; height:8px; flex:none; border-right:2px solid var(--muted);
  border-bottom:2px solid var(--muted); transform: rotate(-45deg); }
details[open] > summary::before { transform: rotate(45deg); }
details.adv { margin-top:8px; }
details.adv summary { font-weight:400; color: var(--muted); }
.form .grid { display:grid; grid-template-columns: 1fr minmax(0, 1.2fr); gap:8px 12px; align-items:center; }
.form label.check { grid-column: 1 / -1; display:flex; align-items:center; gap:12px; min-height:44px; }
input[type=checkbox] { width:20px; height:20px; accent-color: var(--gold); }
select, input[type=number] { min-height:44px; width:100%; background: var(--bg); border:1px solid var(--line);
  border-radius:8px; padding:8px; }
/* the same navy field on WebKit and Chromium, with an own chevron */
select { -webkit-appearance:none; appearance:none; padding-right:32px; background-repeat:no-repeat;
  background-position: right 12px center; background-size: 12px 8px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23a8b1d6' stroke-width='2'/%3E%3C/svg%3E"); }
select:disabled { opacity:.5; }
.log { font: 12px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; max-height: 200px; min-height: 120px; overflow:auto;
  white-space:pre-wrap; color: var(--muted); }
.log .decision { color: var(--fg); } .log .warn { color: var(--pause); } .log .error { color: var(--bad); }
.hint { color: var(--muted); font-size: 12px; }
/* the tempo question scrolls into view below the sticky bar, not under it (UI review round 4) */
#pk-speed { scroll-margin-top: 16px; scroll-margin-bottom: 16px; }
.chev { transition: transform .15s ease; }
.dock-bottom.open .chev, .dock-top:not(.open) .chev { transform: rotate(180deg); }
@media (prefers-reduced-motion: reduce) { .chev { transition: none; } }
/* a phone: narrow, or a touch screen on its side (landscape, UI review round 2) */
@media (max-width: 520px), (pointer: coarse) and (max-height: 520px) {
  .panel { left:8px; right:8px; width:auto; font-size:16px; }
  /* the open sheet plus the bar take at most half the screen (D-079 review) */
  .pane { max-height: max(160px, calc(50vh - 128px)); max-height: max(160px, calc(50dvh - 128px));
    max-height: min(max(160px, calc(50dvh - 128px)), var(--pane-fit, 100vh)); }
  .kv, .team, .hud-sub { font-size:16px; }
  .hud .hud-sub.bad, .hud .hud-sub.warn { font-size:16px; }
  .log { font-size:14px; }
  .panel { left: calc(8px + env(safe-area-inset-left, 0px)); right: calc(8px + env(safe-area-inset-right, 0px)); }
  .hint { display:none; }
  /* a phone: the primary action as a big icon button, the word only for screen readers */
  #pk-toggle { min-width:56px; padding:8px 12px; }
  #pk-toggle svg { margin-right:0; width:20px; height:20px; }
  /* settings: the label above its field, so long choices ("Automatisch (alle)") are not cut */
  .form .grid { grid-template-columns: 1fr; gap:4px; }
  .form .grid > label:not(.check) { margin-top:8px; font-weight:600; }
  #pk-toggle .tlabel { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
}
`;

export class Overlay {
  private root!: ShadowRoot;
  private panel!: HTMLElement;
  private confirmKeys: WritableSetting[] | null = null;
  private hidden = false;
  private lastFormKey = '';
  private host!: HTMLElement;
  private tab: Tab = 'run';
  private nowFull = false;
  private dock: Dock | null = null;
  private dockAt = 0;
  private dockScreen = '';
  private dockKey = '';
  /** D-089: height of the bar, the tabs and the borders of the open panel (all but the visible pane) */
  private paneChrome = 0;
  private scrollTimer = 0;
  /** the side the bar keeps while only the sheet changes on one screen (cleared by a new screen or scrolling) */
  private sheetLock: { screen: string; side: Dock['side']; lift: number } | null = null;
  /** the player's own tap opened/closed the sheet or changed the tab (not the automatic fold on a phone) */
  private userSheet = false;
  /** UI review round 3: the screen on which the player opened the sheet – there it never folds by itself */
  private openedOn = '';
  /** the last time the player touched, typed in or hovered over the panel (reading it) */
  private touchedAt = 0;
  /** desktop: a panel the user dragged stays where it is */
  private dragged = false;
  private dragEnd = 0;
  private pending: BotView | null = null;
  /** D-081: the last drawn view (as JSON); the sheet and its settings pane stay in place across renders */
  private lastSig = '';
  private sheetEl: HTMLElement | null = null;
  private setPaneEl: HTMLElement | null = null;
  /** the state of the last render, for the phone's fold on start */
  private prevStatus: BotView['status'] | null = null;
  private frame = false;
  private last: BotView | null = null;

  constructor(
    private readonly bot: BotController,
    private readonly platform: Platform,
    private readonly doc: Document = document,
    /** render at most once per frame (the live page); tests render at once */
    private readonly opts: { throttle?: boolean } = {},
  ) {}

  /** the overlay is on screen (not hidden with the shortcut) – then a toast would only repeat the bar */
  isVisible(): boolean {
    return !this.hidden;
  }

  mount(): void {
    this.host = this.doc.createElement('div');
    this.host.id = 'pkbot-root';
    this.doc.body.appendChild(this.host);
    this.root = this.host.attachShadow({ mode: 'open' });
    const style = this.doc.createElement('style');
    style.textContent = CSS;
    this.root.appendChild(style);
    this.panel = this.doc.createElement('section');
    this.panel.className = 'panel';
    this.panel.setAttribute('aria-label', 'Pokelike-Bot');
    this.root.appendChild(this.panel);
    const touched = () => {
      this.touchedAt = Date.now();
    };
    for (const ev of ['pointerdown', 'pointermove', 'keydown', 'focusin', 'wheel'])
      this.panel.addEventListener(ev, touched, { passive: true });
    this.bot.onChange((v) => this.schedule(v));
    this.bot.log.subscribe((e) => this.appendLog(e));
    // D-079: on a phone a tap on the game closes the open sheet (the bot's own clicks are not trusted events)
    this.doc.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isTrusted || !isPhone(this.doc.defaultView)) return;
        if (e.composedPath().includes(this.host)) return;
        if (this.last && !this.last.settings.overlayCollapsed)
          noteRejection('overlay:fold', this.bot.updateSettings({ overlayCollapsed: true }));
      },
      true,
    );
    // D-089: scrolling moves the game's controls under the bar – look again once the scrolling stops
    this.doc.addEventListener(
      'scroll',
      (e) => {
        if (e.composedPath().includes(this.host)) return;
        const win = this.doc.defaultView;
        if (!win) return;
        if (this.scrollTimer) win.clearTimeout(this.scrollTimer);
        this.scrollTimer = win.setTimeout(() => {
          this.scrollTimer = 0;
          this.dockAt = 0;
          this.sheetLock = null; // the game's content moved: the bar may move as well
          if (this.last && !this.choosing()) this.place(this.last);
        }, 200);
      },
      { capture: true, passive: true },
    );
  }

  toggleVisible(): void {
    this.hidden = !this.hidden;
    this.host.style.display = this.hidden ? 'none' : '';
  }

  private h<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    attrs: Record<string, string> = {},
    text?: string,
  ): HTMLElementTagNameMap[K] {
    const el = this.doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text !== undefined) el.textContent = text;
    return el;
  }

  /** R-276: at most one render per frame on the page; the bot emits far more often than the eye can follow */
  private schedule(v: BotView): void {
    const raf = this.doc.defaultView?.requestAnimationFrame;
    if (!this.opts.throttle || typeof raf !== 'function') return this.update(v);
    this.pending = v;
    if (this.frame) return;
    this.frame = true;
    raf.call(this.doc.defaultView, () => {
      this.frame = false;
      const p = this.pending;
      this.pending = null;
      if (p) this.update(p);
    });
  }

  /**
   * D-081 (user finding with 0.2.0): a select whose element is moved or redrawn closes its open list, and the bot
   * refreshes every 1.5 s while idle, so the lists closed at once.
   * - An unchanged view (the idle refresh) draws nothing.
   * - The settings pane stays in place across renders (see render), only the rest is redrawn.
   * - While a select of the overlay has focus, the panel does not move.
   */
  private update(v: BotView): void {
    const sig = JSON.stringify(v);
    if (sig === this.lastSig) {
      if (!this.choosing()) this.place(v);
      return;
    }
    this.lastSig = sig;
    this.render(v);
  }

  /** D-081: state of the overlay alone changed (tab, a confirm step) – the same view is drawn again at once */
  private redraw(): void {
    if (this.last) this.render(this.last);
  }

  /** a select of the overlay has focus: its list may be open (D-081) */
  private choosing(): boolean {
    return this.root.activeElement?.tagName === 'SELECT';
  }

  private render(v: BotView): void {
    this.last = v;
    // R-150, D-079: on a phone the game comes first – the sheet folds away on the first render and whenever the bot
    // starts. A stop never unfolds it (it would cover the game's buttons): the bar itself says why and what to do.
    const mobile = isPhone(this.doc.defaultView);
    const was = this.prevStatus;
    this.prevStatus = v.status;
    const fold = was == null || (was !== v.status && v.status === 'running');
    if (mobile && fold && !v.settings.overlayCollapsed)
      noteRejection('overlay:fold', this.bot.updateSettings({ overlayCollapsed: true }));
    // read before anything is redrawn: a focused element that gets replaced is gone afterwards
    const focusedEl = this.root.activeElement as HTMLElement | null;
    const focusedId = focusedEl?.id;
    const choosing = focusedEl?.tagName === 'SELECT';
    const oldPane = this.root.querySelector('.pane:not([hidden])') as HTMLElement | null;
    const scroll = oldPane?.scrollTop ?? 0;
    const setJson = JSON.stringify(v.settings);
    const formKey = setJson + JSON.stringify(v.roster);
    const p = this.panel;
    // D-081: the sheet stays (an open select list closes when its element moves), the rest is drawn anew
    for (const c of Array.from(p.children)) if (c !== this.sheetEl) c.remove();
    const open = !v.settings.overlayCollapsed;
    p.classList.toggle('open', open);
    p.classList.toggle('collapsed', !open);
    const problem = v.status === 'paused' && isErrorKind(v.pauseKind);

    p.insertBefore(this.hud(v, problem, open), p.firstChild);
    if (open) {
      const sheet = (this.sheetEl ??= this.h('div', { class: 'sheet' }));
      const setPane = (this.setPaneEl ??= this.h('div', {
        class: 'pane',
        id: 'pk-pane-settings',
        role: 'tabpanel',
        'aria-labelledby': 'pk-tab-settings',
      }));
      for (const c of Array.from(sheet.children)) if (c !== setPane) c.remove();
      if (!setPane.parentNode) sheet.appendChild(setPane);
      if (setPane.hidden !== (this.tab !== 'settings')) setPane.hidden = this.tab !== 'settings';
      const tabs = this.h('div', { class: 'tabs', role: 'tablist' });
      for (const t of TABS) {
        const b = this.h('button', {
          role: 'tab',
          'data-tab': t.id,
          id: `pk-tab-${t.id}`,
          'aria-selected': String(this.tab === t.id),
          'aria-controls': `pk-pane-${t.id}`,
        });
        b.textContent = t.label;
        b.onclick = () => {
          this.tab = t.id;
          this.userSheet = true;
          this.redraw();
        };
        tabs.appendChild(b);
      }
      sheet.insertBefore(tabs, setPane);
      const pane = (id: Tab) => {
        const el = this.h('div', {
          class: 'pane',
          id: `pk-pane-${id}`,
          role: 'tabpanel',
          'aria-labelledby': `pk-tab-${id}`,
        });
        if (this.tab !== id) el.hidden = true;
        sheet.insertBefore(el, id === 'more' ? null : setPane);
        return el;
      };
      this.runPane(pane('run'), v);
      this.goalsPane(pane('goals'), v);
      // the form (and anything typed into it) stays unless the settings or the PC roster changed
      if (this.lastFormKey !== formKey || !setPane.firstChild) {
        const advOpen = (setPane.querySelector('details.adv') as HTMLDetailsElement | null)?.open ?? false;
        setPane.textContent = '';
        setPane.appendChild(this.settingsForm(v.settings, v.roster));
        // a changed setting in "Erweitert" keeps that section open
        if (advOpen) (setPane.querySelector('details.adv') as HTMLDetailsElement | null)?.setAttribute('open', '');
      }
      this.lastFormKey = formKey;
      this.morePane(pane('more'), v);
      if (!sheet.parentNode) p.appendChild(sheet);
      const now = this.root.querySelector('.pane:not([hidden])') as HTMLElement | null;
      if (now && now !== setPane && oldPane && now.id === oldPane.id) now.scrollTop = scroll;
    } else this.sheetEl?.remove();
    if (!choosing) this.place(v);
    const again = focusedId ? (this.root.getElementById(focusedId) as HTMLElement | null) : null;
    if (again && again !== focusedEl) again.focus();
  }

  /** the bar: state, the badge case of the run, the odds, and the one primary action */
  private hud(v: BotView, problem: boolean, open: boolean): HTMLElement {
    const hud = this.h('div', { class: 'hud' });
    hud.appendChild(this.h('span', { class: `dot ${problem ? 'problem' : v.status}`, 'aria-hidden': 'true' }));
    const main = this.h('div', {
      class: 'hud-main',
      role: 'button',
      tabindex: '0',
      'aria-expanded': String(open),
    });
    const top = this.h('div', { class: 'hud-top' });
    const waitMenu = v.status === 'running' ? menuSeconds(v.screen, v.lastDecision) : null;
    top.appendChild(
      this.h(
        'span',
        { id: 'pk-status', ...(problem ? { class: 'problem' } : {}) },
        problem
          ? 'Problem'
          : v.status === 'running'
            ? waitMenu != null
              ? 'Wartet'
              : 'Läuft'
            : v.status === 'paused'
              ? 'Pausiert'
              : 'Bereit',
      ),
    );
    // UI review round 3: a stop that needs the player – the pill shows "!" (line 2 with the reason is hidden there)
    const stopped = v.status !== 'running' && !!v.pauseReason;
    if (stopped) {
      hud.classList.add('stopped', 'alerting');
      // UI review round 5 (D-097): the pill names the stop in one word instead of "Pausiert" (a problem stays one)
      if (!problem) {
        hud.classList.add('has-word');
        top.insertBefore(
          this.h('span', { class: 'pill-word', 'aria-hidden': 'true' }, pauseWord(v.pauseKind)),
          top.firstChild,
        );
      }
      top.appendChild(this.h('span', { class: problem ? 'pill-alert bad' : 'pill-alert', 'aria-hidden': 'true' }, '!'));
    }
    // the pill hides line 2 – the seconds until the bot closes the menu stay next to the status
    if (waitMenu != null) {
      top.appendChild(this.h('span', { class: 'pill-note' }, `${waitMenu}\u202fs`));
      hud.classList.add('waiting');
    }
    const r = v.run;
    if (r?.stage != null) {
      const c = this.h('span', { class: 'case', role: 'img', 'aria-label': `Etappe ${r.stage + 1} von ${r.stages}` });
      for (let i = 0; i < r.stages; i++)
        c.appendChild(
          this.h('i', {
            class: [i < r.stage ? 'done' : i === r.stage ? 'now' : '', i === r.stages - 1 ? 'league' : '']
              .filter(Boolean)
              .join(' '),
          }),
        );
      top.appendChild(c);
    }
    // D-089: in the pill the status itself unfolds the sheet – a small arrow says so
    const hint = this.h('span', { class: 'pill-chev', 'aria-hidden': 'true' });
    hint.innerHTML = `<span class="chev" style="display:inline-flex">${ICON_CHEVRON}</span>`;
    top.appendChild(hint);
    main.appendChild(top);
    // line 2: why it stopped and what to do (short, two lines at most), else what the bot does and its odds
    const subEl = this.h('span', { class: 'hud-sub', id: 'pk-hud-sub' });
    if (stopped) {
      subEl.classList.add(problem ? 'bad' : 'warn');
      if (v.pauseKind) subEl.setAttribute('data-kind', v.pauseKind);
      subEl.textContent = pauseShort(v.pauseKind);
    } else {
      const act =
        (v.status === 'running' ? activity(v.screen, r?.boss ?? null, v.lastDecision) : null) ??
        // UI review round 4: the stage stays in the badge case – the line only names the boss, so it fits
        (r?.boss ? `Boss ${r.boss}` : (r?.title ?? challengeTitle(v.settings)));
      subEl.appendChild(this.h('span', { class: 'act' }, act));
      // the odds against the next boss, the number in the game's pixel font
      if (r?.odds != null) {
        const pct = Math.round(r.odds * 100);
        subEl.appendChild(this.h('span', { class: 'sep', 'aria-hidden': 'true' }, ' · '));
        subEl.appendChild(
          this.h('span', { class: 'odds-label', title: 'Siegchance gegen den nächsten Boss' }, 'Sieg '),
        );
        subEl.appendChild(
          this.h(
            'span',
            { class: `hud-odds ${pct >= 80 ? 'good' : pct >= 50 ? 'mid' : 'low'}`, id: 'pk-hud-odds' },
            // round 5: no narrow space – the pixel font draws it as a full cell ("87  %")
            `${pct}%`,
          ),
        );
      }
    }
    main.appendChild(subEl);
    // UI review round 2: a screen reader hears the status and the activity, then what a tap does
    main.appendChild(
      this.h(
        'span',
        { class: 'sr' },
        `${stopped ? ` · ${pauseHeadline(v.pauseKind)}` : ''}${open ? ' · Details einklappen' : ' · Details ausklappen'}`,
      ),
    );
    // UI review round 2: the team's HP at a glance – one thin segment per Pokémon, also in the pill
    if (r?.team.length) {
      const pct = (hp: number) => Math.round(hp * 100);
      const strip = this.h('span', {
        class: 'hud-team',
        id: 'pk-hud-team',
        role: 'img',
        'aria-label': `Team-KP: ${r.team.map((m) => `${m.name} ${m.hp > 0 ? `${pct(m.hp)} %` : 'besiegt'}`).join(', ')}`,
      });
      for (const m of r.team) {
        const fill = this.h('b', { class: m.hp >= 0.5 ? '' : m.hp >= 0.25 ? 'mid' : 'low' });
        fill.style.width = `${pct(m.hp)}%`;
        const seg = this.h('i');
        seg.appendChild(fill);
        strip.appendChild(seg);
      }
      main.appendChild(strip);
    }
    const flip = () => {
      if (Date.now() - this.dragEnd < 400) return;
      this.userSheet = true; // the player opened or closed the sheet: the bar stays under the thumb
      // UI review round 3: the sheet the bot folded on this screen opens here – the player asked for it
      if (open && this.dock?.folded) {
        this.openedOn = v.screen;
        this.dockAt = 0;
        this.dockKey = '';
        this.place(v);
        return;
      }
      if (!open) this.openedOn = v.screen;
      noteRejection('overlay:collapse', this.bot.updateSettings({ overlayCollapsed: open }));
    };
    main.onclick = flip;
    main.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        flip();
      }
    };
    hud.appendChild(main);
    // icon as inline SVG, the text stays exactly "Start"/"Pause" (the live test reads it)
    const toggle = this.h('button', { id: 'pk-toggle', class: 'primary' });
    toggle.innerHTML = v.status === 'running' ? ICON_PAUSE : ICON_PLAY;
    // the word stays in the DOM (screen readers, the live test read "Start"/"Pause"); a phone shows only the icon
    toggle.appendChild(this.h('span', { class: 'tlabel' }, v.status === 'running' ? 'Pause' : 'Start'));
    toggle.onclick = () => this.bot.toggle();
    const collapse = this.h('button', {
      id: 'pk-collapse',
      class: 'icon',
      'aria-label': open ? 'Overlay einklappen' : 'Overlay ausklappen',
    });
    collapse.innerHTML = `<span class="chev" style="display:inline-flex">${ICON_CHEVRON}</span>`;
    collapse.onclick = flip;
    // UI review round 3: Start/Pause at the outer edge – the same spot as in the pill, no jump between the two
    hud.appendChild(collapse);
    hud.appendChild(toggle);
    this.makeDraggable(hud);
    return hud;
  }

  private runPane(pane: HTMLElement, v: BotView): void {
    // what needs attention first
    if (v.pauseReason && v.status !== 'running') pane.appendChild(this.pauseBox(v));
    if (v.storageProblem)
      pane.appendChild(this.h('div', { class: 'alert bad', id: 'pk-storage', role: 'status' }, v.storageProblem));
    // UI review round 4: what the bot just did stays above the run card, so it is visible without scrolling
    const now = this.h('p', { class: this.nowFull ? 'now full' : 'now', title: 'Antippen für die Begründung' });
    const raw = v.lastDecision.replace(/^[a-zA-Z]+: /, '');
    now.append(
      this.h('span', { class: 'lbl' }, 'Zuletzt: '),
      this.h('span', { id: 'pk-why' }, explainLast(v.lastDecision)),
      // the live test and the log read the bot's own words here
      this.h('span', { id: 'pk-decision', class: 'raw' }, raw),
    );
    now.onclick = () => {
      this.nowFull = !this.nowFull;
      now.classList.toggle('full', this.nowFull);
    };
    pane.appendChild(now);
    // the run comes next, the hints below it (UI review round 2)
    pane.appendChild(this.runBox(v));
    if (v.versionWarning) {
      const w = this.h('div', { class: 'alert bad', id: 'pk-version' }, v.versionWarning + ' ');
      // UI review round 2: say what the tap does – the bot stops being careful with this version
      const ack = this.h('button', { id: 'pk-ack-version' }, 'Passt, normal spielen');
      ack.onclick = () => noteRejection('overlay:ack-version', this.bot.acknowledgeVersion());
      w.appendChild(ack);
      pane.appendChild(w);
    }
    if (v.resetUnguarded)
      pane.appendChild(
        this.h(
          'div',
          { class: 'alert', id: 'pk-reset-warn', role: 'status' },
          'Im Spiel ist „Neustart-Bestätigung überspringen“ an. Ein Fehlklick auf „Reset Run“ beendet den Run ohne Rückfrage. Der Bot meidet darum das Run-Menü ganz. Sicherer ist es, die Option auszuschalten.',
        ),
      );
    if (v.speedSuggestions.length) pane.appendChild(this.speedBox(v.speedSuggestions));
    const row = this.h('div', { class: 'row' });
    const step = this.h('button', { id: 'pk-step' }, 'Schritt');
    step.onclick = () => noteRejection('overlay:step', this.bot.step());
    row.appendChild(step);
    pane.appendChild(row);
  }

  private goalsPane(pane: HTMLElement, v: BotView): void {
    const kv = this.h('div', { class: 'kv' });
    // numbers stay with their word ("Stufe 5", "4 h", "5 MVP-Siege"), hyphenated words never split
    const nb = (t: string) =>
      t
        .replace(/(\d) (?=[A-Za-zÄÖÜäöü₽])/g, '$1 ')
        .replace(/ (?=\d)/g, ' ')
        .replace(/-(?=Token|Linie|Siege)/g, '‑');
    const lines = (id: string, ...ls: (string | HTMLElement)[]) => {
      const box = this.h('span', { id });
      box.append(...ls.map((l) => (typeof l === 'string' ? this.h('span', { class: 'ln' }, nb(l)) : l)));
      return box;
    };
    // R-273: what "Automatisch (alle)" has on today, and a weekly gift the player can collect
    if (v.plan)
      kv.append(
        this.h('span', {}, 'Heute'),
        lines(
          'pk-plan',
          // the daily on its own line, the rest ("Woche 0/1, dann Arena") on the next
          ...[v.plan.line.split(' · ')].flatMap((p) => (p.length > 1 ? [p[0]!, p.slice(1).join(', ')] : p)),
          ...(v.plan.gift ? [`Wochen-Geschenk ${v.plan.gift} ₽ selbst abholen`] : []),
        ),
      );
    // UI review round 5 (R-169): the win rate on its own line once a run has ended
    const ended = v.stats.wins + v.stats.losses;
    kv.append(
      this.h('span', {}, 'Runs'),
      lines(
        'pk-runs',
        `${v.stats.runs} · ${v.stats.wins} Siege · ${v.stats.losses} Niederlagen`,
        ...(ended > 0 ? [`Siegquote ${Math.round((v.stats.wins / ended) * 100)}\u202f%`] : []),
      ),
    );
    // R-262: MVP wins of the carry's line toward its mega stone (counted by the game, read at the starter screen)
    if (v.mega)
      kv.append(
        this.h('span', {}, 'Mega-Ziel'),
        this.h('span', { id: 'pk-mega' }, `${v.mega.name} ${v.mega.mvp}/${v.mega.tier}`),
      );
    // R-269: during the badge ladder the strongest carry plays, not the mega line – say why (two short lines)
    if (v.ladder) {
      const l = v.ladder;
      const goal = LADDER_TARGET + 1;
      kv.append(
        this.h('span', {}, 'Orden-Leiter'),
        l.resting
          ? lines(
              'pk-ladder',
              `Ruht nach ${LADDER_MAX_ATTEMPTS} Niederlagen auf Stufe ${l.level}`,
              'Mega-Linie farmt wieder Stufe 1',
            )
          : lines(
              'pk-ladder',
              `Stufe ${l.level}, Ziel ${goal} (2 Mega-Token)`,
              `Versuch ${l.attempt}/${LADDER_MAX_ATTEMPTS}, Mega-Linie wartet`,
            ),
      );
    }
    // D-073: unused mega tokens wait in the save – the player sets them, the bot never does;
    // D-076: second line, where one token saves the bot the most farming time (its own runs)
    if (v.megaTokens) {
      const t = v.megaTokenTip;
      const time = !t ? '' : t.hours < 1 ? 'unter 1 h' : t.hours > 50 ? 'über 50 h' : `etwa ${Math.round(t.hours)} h`;
      kv.append(
        this.h('span', {}, 'Mega-Token'),
        lines(
          'pk-megatokens',
          `${v.megaTokens} frei (je 5 MVP-Siege), im Spiel einlösen`,
          ...(t
            ? [this.h('span', { class: 'ln', id: 'pk-megatip' }, nb(`Tipp: auf ${t.name}, spart ${time} Farmen`))]
            : []),
        ),
      );
    }
    pane.appendChild(kv);
  }

  private morePane(pane: HTMLElement, v: BotView): void {
    const tools = this.h('div', { class: 'row' });
    const copy = this.h('button', { id: 'pk-copy' }, 'Log kopieren');
    copy.onclick = () =>
      noteRejection(
        'overlay:copy',
        this.platform
          .copyText(this.bot.log.toText())
          .then((ok) => toast(ok ? 'Log kopiert' : 'Kopieren nicht möglich', 2500, this.doc)),
      );
    const exp = this.h('button', { id: 'pk-export-runs' }, 'Runs exportieren');
    exp.onclick = () => noteRejection('overlay:export-runs', this.exportRuns());
    tools.append(copy, exp);
    const tech = this.h('div', { class: 'kv' });
    tech.append(
      this.h('span', {}, 'Bildschirm'),
      this.h('span', { id: 'pk-screen' }, v.screen),
      this.h('span', {}, 'Daten'),
      this.h('span', { id: 'pk-bridge' }, v.bridge ? 'Spielzustand (Bridge)' : 'nur DOM (Fallback)'),
      this.h('span', {}, 'Version'),
      this.h('span', {}, v.version ? `Spiel v${v.version}` : 'Spiel ?'),
    );
    const log = this.h('div', { class: 'log', id: 'pk-log', role: 'log' });
    // UI review round 4: newest first – on a small phone the newest line was below the fold
    for (const e of this.bot.log.entries().slice(-60).reverse()) log.appendChild(this.logLine(e));
    // UI review round 3: the log first – on a small phone it was cut below the technical lines
    pane.append(
      tools,
      log,
      tech,
      this.h(
        'div',
        { class: 'hint' },
        `Tasten: ${PAGE_SHORTCUTS.toggle.label} Start/Pause · ${PAGE_SHORTCUTS.step.label} Schritt · ${PAGE_SHORTCUTS.toggleOverlay.label} Overlay`,
      ),
    );
  }

  /**
   * R-002, R-155: the panel goes where it covers the fewest game controls – re-checked when the game screen changes
   * and at most every 1.5 s. A panel the user dragged (desktop) stays where it is.
   */
  private place(v: BotView): void {
    const win = this.doc.defaultView;
    if (!win || this.dragged) return;
    const now = Date.now();
    // a new screen, the sheet opened or closed, another tab, another state (a stop): look again at once
    const stopped = v.status !== 'running' && !!v.pauseReason;
    const key = `${v.screen}|${v.settings.overlayCollapsed ? 0 : 1}|${this.tab}|${v.settings.overlayDock}|${v.status}|${stopped ? 1 : 0}`;
    if (this.dock && key === this.dockKey && now - this.dockAt < 1500) return this.applyDock(this.dock);
    const sameScreen = v.screen === this.dockScreen;
    // UI review round 3: a new state on the same screen (paused, a stop) keeps the side – Start/Pause stays put
    const stateOnly =
      sameScreen &&
      !!this.dock &&
      this.dockKey !== key &&
      this.dockKey.split('|').slice(0, 4).join('|') === key.split('|').slice(0, 4).join('|');
    // UI review round 2: opening or closing the sheet, or another tab, keeps the bar where it is – only the sheet
    // grows or shrinks; Start/Pause stays under the thumb
    const sheetOnly =
      sameScreen && !!this.dock && this.dockKey.split('|')[3] === v.settings.overlayDock && this.dockKey !== key;
    if (sheetOnly && this.userSheet && this.dock)
      this.sheetLock = { screen: v.screen, side: this.dock.side, lift: this.dock.lift ?? 0 };
    else if (this.sheetLock && this.sheetLock.screen !== v.screen) this.sheetLock = null;
    // D-089: measure the full panel – without the pill and without a cut sheet (no paint happens in between)
    this.panel.classList.remove('pill', 'folded', 'tight');
    this.panel.style.removeProperty('--pane-fit');
    const rect = this.panel.getBoundingClientRect();
    const barH = (this.root.querySelector('.hud') as HTMLElement | null)?.getBoundingClientRect().height || 64;
    const vw = win.innerWidth || this.doc.documentElement.clientWidth || 390;
    const vh = win.innerHeight || this.doc.documentElement.clientHeight || 664;
    const mobile = isPhone(win);
    const h = rect.height || 64;
    const open = !v.settings.overlayCollapsed;
    // UI review round 3: the player opened the sheet here or reads it – it stays; otherwise it folds where it would
    // cover a game control (the desktop panel starts open). A phone folds it on a tap into the game anyway (D-079).
    const reading = this.openedOn === v.screen || now - this.touchedAt < READING_MS;
    const pane = this.root.querySelector('.pane:not([hidden])') as HTMLElement | null;
    this.paneChrome = open && pane ? h - pane.getBoundingClientRect().height : 0;
    const fixed = v.settings.overlayDock;
    if (fixed === 'bottom' || fixed === 'top') {
      const gap = mobile ? 8 : 16;
      this.dock = { side: fixed, x: this.dock?.x ?? 'left', y: fixed === 'bottom' ? vh - h - gap : gap };
    } else {
      this.dock = chooseDock({
        vw,
        vh,
        w: mobile ? vw - 16 : Math.min(400, vw - 32),
        h,
        mobile,
        targets: this.gameTargets(vh),
        // hysteresis only on the same screen: a new screen gets the best place, not the old one
        current: sameScreen ? (this.dock?.side ?? null) : null,
        currentX: this.dock?.x ?? null,
        pill: { w: Math.min(PILL.w, vw / 2 - 12), h: PILL.h },
        lockSide: this.sheetLock?.side ?? (stateOnly ? (this.dock?.side ?? null) : null),
        lockLift: this.sheetLock ? this.sheetLock.lift : stateOnly ? (this.dock?.lift ?? 0) : null,
        open,
        // the bar, the tabs and a readable part of the sheet – about three settings when the player opened it
        // here (UI review round 3), else 160 px like before. D-097: on a phone the sheet the player reads keeps its
        // full height (half the screen) – it may cover, a tap into the game closes it (D-093)
        minH: mobile && open && reading ? h : Math.min(h, this.paneChrome + (reading ? 240 : 160)),
        // UI review round 4: a shorter sheet rather than a touched game control
        minLow: mobile && open && reading ? h : Math.min(h, this.paneChrome + 160),
        fold: open && !mobile && !reading ? { barH } : null,
        barH,
      });
    }
    this.userSheet = false;
    this.dockAt = now;
    this.dockKey = key;
    this.dockScreen = v.screen;
    this.applyDock(this.dock);
  }

  /**
   * R-002, D-089: the game controls a player can tap right now. A control hidden behind a game menu or another
   * layer does not count (elementsFromPoint, the bot's own layer skipped); a card counts only if the game makes it
   * tappable. The game's top bar and the close button of a game menu are hard; a scrolling list in a game menu
   * counts as a whole, because its controls scroll under the bar.
   */
  private gameTargets(vh: number): Rect[] {
    const doc = this.doc;
    const win = doc.defaultView;
    const pick = typeof doc.elementsFromPoint === 'function' ? doc.elementsFromPoint.bind(doc) : null;
    const host = this.host;
    const onTop = (el: Element, r: DOMRect): boolean => {
      if (!pick) return true;
      const pts: [number, number][] = [
        [(r.left + r.right) / 2, (r.top + r.bottom) / 2],
        [r.left + 3, r.top + 3],
        [r.right - 3, r.top + 3],
        [r.left + 3, r.bottom - 3],
        [r.right - 3, r.bottom - 3],
      ];
      for (const [x, y] of pts) {
        if (x < 0 || y < 0 || y >= vh) continue;
        const hit = pick(x, y).find((e) => e !== host && !host.contains(e) && e.id !== 'pkbot-toasts');
        // nothing there (a test page without layout) or the control itself
        if (!hit || hit === el || el.contains(hit)) return true;
      }
      return false;
    };
    // D-089: a control in a list that scrolls can be scrolled out from under the bar – it costs less
    const scrolls = new Map<Element, boolean>();
    const scroller = (el: Element): Element | null => {
      for (let p = el.parentElement; p && p !== doc.body && p !== doc.documentElement; p = p.parentElement) {
        let yes = scrolls.get(p);
        if (yes === undefined) {
          const oy = win?.getComputedStyle(p).overflowY ?? '';
          yes = (oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 4;
          scrolls.set(p, yes);
        }
        if (yes) return p;
      }
      return null;
    };
    const regions = new Set<Element>();
    const targets: Rect[] = [];
    const seen = new Set<Element>();
    // UI review round 3: also what the game makes tappable by its cursor alone (trade rows, mode cards …) – the
    // outermost element with its own cursor:pointer, in the active screen and the open game layers
    const extra: Element[] = [];
    if (win) {
      const scope = Array.from(
        doc.querySelectorAll('.screen.active, .game-modal, [id$="-overlay"], [id$="-modal"], .modal'),
      ).filter((e) => !host.contains(e));
      const cursor = new Map<Element, string>();
      const cur = (e: Element) => {
        let c = cursor.get(e);
        if (c === undefined) cursor.set(e, (c = win.getComputedStyle(e).cursor));
        return c;
      };
      for (const root of scope)
        for (const el of Array.from(root.querySelectorAll('*'))) {
          if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) continue;
          if (cur(el) !== 'pointer') continue;
          const parent = el.parentElement;
          if (parent && cur(parent) === 'pointer') continue; // inherited – the outer one counts
          extra.push(el);
        }
    }
    const candidates = [
      ...Array.from(doc.querySelectorAll(`${GAME_CONTROLS}, ${HARD_CONTROLS}, ${ROW_CONTROLS}`)),
      ...extra,
    ];
    for (const el of candidates) {
      if (seen.has(el) || [...seen].some((s) => s.contains(el))) continue;
      if (el === host || host.contains(el)) continue;
      const raw = (el as HTMLElement).getBoundingClientRect?.();
      if (!raw || raw.width <= 0 || raw.height <= 0 || raw.bottom <= 0 || raw.top >= vh) continue;
      // UI review round 3: in a scrolling list only the part inside the list is there – a card cut by the list's
      // edge counts with what the player sees of it
      const box = scroller(el)?.getBoundingClientRect();
      const r = box
        ? new DOMRect(
            Math.max(raw.left, box.left),
            Math.max(raw.top, box.top),
            Math.min(raw.right, box.right) - Math.max(raw.left, box.left),
            Math.min(raw.bottom, box.bottom) - Math.max(raw.top, box.top),
          )
        : raw;
      if (r.width <= 0 || r.height <= 0) continue;
      if (el.matches(CARDS) && !el.matches(TAPPABLE) && win?.getComputedStyle(el).cursor !== 'pointer') continue;
      if (!onTop(el, r)) continue;
      seen.add(el);
      // the game's top bar (₽, menu, mart, full screen) is never covered; choice cards and main buttons weigh most
      const hard = el.matches(HARD_CONTROLS) || el.matches(MODAL_CLOSE) || r.bottom <= 60;
      const base =
        el.matches(MAIN_CONTROLS) || el.matches(CHOICE_ROWS)
          ? 3
          : el.matches(ROW_CONTROLS) || el.matches('.map-node--clickable')
            ? 2
            : 1;
      const list = hard ? null : scroller(el);
      if (list) regions.add(list);
      // how far the player can still scroll that list – a control can be scrolled out from under the bar only
      // away from it: up from under a bar at the bottom (room down), down from under one at the top (room up)
      const room = list
        ? { roomDown: list.scrollHeight - list.clientHeight - list.scrollTop, roomUp: list.scrollTop }
        : {};
      targets.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, weight: base, hard, ...room });
    }
    // the visible part of such a list still counts as a whole: at the end of the list its last controls stay put
    for (const el of regions) {
      if (el.matches('.game-modal-body')) continue; // counted below with the weight of a game menu
      const r = (el as HTMLElement).getBoundingClientRect?.();
      if (r && r.width > 0 && r.height > 0)
        targets.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, weight: 1, region: true });
    }
    // D-089: the scrolling body of an open game menu – its controls pass under the bar when the player scrolls
    for (const el of Array.from(doc.querySelectorAll('.game-modal .game-modal-body'))) {
      const r = (el as HTMLElement).getBoundingClientRect?.();
      if (!r || r.width <= 0 || r.height <= 0 || el.scrollHeight <= el.clientHeight + 4) continue;
      if (!onTop(el, r)) continue;
      targets.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, weight: 2, region: true });
    }
    return targets;
  }

  private applyDock(d: Dock): void {
    const s = this.panel.style;
    const win = this.doc.defaultView;
    const mobile = isPhone(win);
    this.panel.classList.toggle('dock-bottom', d.side === 'bottom');
    this.panel.classList.toggle('dock-top', d.side === 'top');
    this.panel.classList.toggle('pill', !!d.compact);
    this.panel.classList.toggle('tight', !!d.tight && !d.compact); // D-097: a narrow strip
    // UI review round 3: a folded sheet – only the bar shows, the arrow and the screen reader say "closed"
    const open = !(this.last?.settings.overlayCollapsed ?? true);
    this.panel.classList.toggle('folded', !!d.folded);
    this.panel.classList.toggle('open', open && !d.folded);
    this.panel.classList.toggle('collapsed', !open || !!d.folded);
    this.root.querySelector('.hud-main')?.setAttribute('aria-expanded', String(open && !d.folded));
    // D-089: an open sheet ends before the next game control
    if (d.maxH != null && this.paneChrome > 0)
      s.setProperty('--pane-fit', `${Math.max(120, Math.round(d.maxH - this.paneChrome))}px`);
    else s.removeProperty('--pane-fit');
    const inset = (side: 'left' | 'right' | 'top' | 'bottom', px: number) =>
      mobile ? `calc(${px}px + env(safe-area-inset-${side}, 0px))` : `${px}px`;
    if (d.side === 'bottom') {
      s.top = 'auto';
      // UI review round 3: right above the game's bottom row – measured in the page, no safe-area added on top
      s.bottom = d.lift ? `${(mobile ? 8 : 16) + d.lift}px` : inset('bottom', mobile ? 8 : 16);
    } else {
      s.bottom = 'auto';
      s.top = mobile ? `max(${Math.round(d.y)}px, calc(env(safe-area-inset-top, 0px) + 8px))` : `${Math.round(d.y)}px`;
    }
    const edge = mobile ? 8 : 16;
    if (mobile && !d.compact) {
      s.left = inset('left', edge);
      s.right = inset('right', edge);
    } else if (d.x === 'right') {
      s.left = 'auto';
      s.right = inset('right', edge);
    } else {
      s.right = 'auto';
      s.left = inset('left', edge);
    }
  }

  /** Why the bot stopped: a German headline by kind (problem or not), the raw reason as detail (R-254, R-172). */
  private pauseBox(v: BotView): HTMLElement {
    const bad = isErrorKind(v.pauseKind);
    const box = this.h('div', {
      class: bad ? 'alert bad' : 'alert',
      id: 'pk-pause',
      role: 'status',
      ...(v.pauseKind ? { 'data-kind': v.pauseKind } : {}),
    });
    box.append(this.h('b', {}, bad ? `Problem: ${pauseHeadline(v.pauseKind)}` : pauseHeadline(v.pauseKind)));
    // D-079: what to do next, in plain words, before the technical detail
    const todo = pauseAction(v.pauseKind);
    if (todo) box.append(this.h('span', { class: 'todo' }, todo));
    box.append(this.h('span', { class: 'detail' }, v.pauseReason ?? ''));
    if (todo) {
      // one primary action only: ▶ in the bar (UI review round 2) – here just the way to the log
      const row = this.h('div', { class: 'row' });
      const log = this.h('button', { id: 'pk-showlog' }, 'Log ansehen');
      log.onclick = () => {
        this.tab = 'more';
        this.redraw();
      };
      row.append(log);
      box.append(row);
    }
    return box;
  }

  private runBox(v: BotView): HTMLElement {
    const r = v.run;
    if (!r)
      return this.h(
        'div',
        { class: 'run empty' },
        'Noch kein Run. Mit ▶ öffnet der Bot die Challenge und wählt den Starter selbst.',
      );
    const box = this.h('div', { class: 'run' });
    const head = this.h('div', { class: 'run-head' });
    head.append(
      this.h('span', {}, r.title),
      this.h('span', { class: 'relics' }, r.relics === 1 ? '1 Relikt' : `${r.relics} Relikte`),
    );
    box.appendChild(head);
    if (r.stage != null) {
      const track = this.h('div', {
        class: 'track',
        role: 'img',
        'aria-label': `Etappe ${r.stage + 1} von ${r.stages}`,
      });
      for (let i = 0; i < r.stages; i++) {
        const cls = ['pip', i < r.stage ? 'done' : i === r.stage ? 'now' : '', i === r.stages - 1 ? 'league' : '']
          .filter(Boolean)
          .join(' ');
        track.appendChild(this.h('span', { class: cls }));
      }
      box.appendChild(track);
    }
    const line = this.h('div', {});
    const parts: (string | HTMLElement)[] = [];
    if (r.stage != null) parts.push(`Etappe ${r.stage + 1} von ${r.stages}`);
    if (r.boss) parts.push(`Nächster Boss: ${r.boss}`);
    line.append(parts.join(' · '));
    if (r.odds != null) {
      const pct = Math.round(r.odds * 100);
      line.append(r.boss ? ' · Siegchance ' : 'Siegchance ');
      line.append(this.h('span', { class: `odds ${pct >= 80 ? 'good' : pct >= 50 ? 'mid' : 'low'}` }, `${pct} %`));
    }
    box.appendChild(line);
    const team = this.h('ul', { class: 'team', 'aria-label': 'Team' });
    for (const m of r.team) {
      const li = this.h('li');
      // a fainted Pokémon says so in words, not only with an empty bar (UI review round 3)
      const fainted = m.hp <= 0;
      const bar = fainted
        ? this.h('span', { class: 'ko' }, 'K.O.')
        : this.h('span', { class: 'hp', 'aria-label': `KP ${Math.round(m.hp * 100)} %` });
      if (!fainted) {
        const fill = this.h('i', { class: m.hp >= 0.5 ? '' : m.hp >= 0.25 ? 'mid' : 'low' });
        fill.style.width = `${Math.round(m.hp * 100)}%`;
        bar.appendChild(fill);
      }
      li.append(this.h('span', {}, m.name), this.h('span', { class: 'lv' }, `Lv ${m.level}`), bar);
      team.appendChild(li);
    }
    box.appendChild(team);
    return box;
  }

  /** R-006: run logs as a file (D-005 export); where downloads are blocked, copy the JSON instead */
  private async exportRuns(): Promise<void> {
    const text = JSON.stringify(this.bot.runs.exportBundle());
    if (downloadText(this.doc, exportFileName(Date.now()), text)) {
      toast('Runs exportiert', 2500, this.doc);
      return;
    }
    const ok = await this.platform.copyText(text);
    toast(ok ? 'Runs kopiert' : 'Export nicht möglich', 2500, this.doc);
  }

  private speedBox(keys: WritableSetting[]): HTMLElement {
    const box = this.h('div', { class: 'alert', id: 'pk-speed' });
    if (this.confirmKeys) {
      box.append(
        this.h('div', {}, `Wirklich im Spiel einschalten: ${this.confirmKeys.map(gameSettingName).join(', ')}?`),
      );
      const row = this.h('div', { class: 'row' });
      const yes = this.h('button', { id: 'pk-speed-yes', class: 'confirm' }, 'Ja, ändern');
      yes.onclick = () => {
        const k = this.confirmKeys ?? [];
        this.confirmKeys = null;
        this.redraw();
        noteRejection(
          'overlay:apply-game-settings',
          this.bot
            .applyGameSettings(k)
            .then((ok) => toast(ok ? 'Spieleinstellungen geändert' : 'Ändern fehlgeschlagen', 3000, this.doc)),
        );
      };
      const no = this.h('button', { id: 'pk-speed-no' }, 'Abbrechen');
      no.onclick = () => {
        this.confirmKeys = null;
        this.redraw();
        noteRejection('overlay:refresh', this.bot.refresh());
      };
      row.append(yes, no);
      box.appendChild(row);
    } else {
      box.append(
        this.h(
          'div',
          {},
          `Tipp: Im Spiel ${keys.length > 1 ? 'sind' : 'ist'} ${keys.map(gameSettingName).join(', ')} aus. Eingeschaltet spielt der Bot schneller.`,
        ),
      );
      const b = this.h('button', { id: 'pk-speed-ask' }, 'Einschalten …');
      b.onclick = () => {
        this.confirmKeys = keys;
        this.redraw();
        // the question starts above the fold of a small phone – show its first line (UI review round 2)
        this.root.getElementById('pk-speed')?.scrollIntoView?.({ block: 'nearest' });
        noteRejection('overlay:refresh', this.bot.refresh());
      };
      box.appendChild(b);
    }
    return box;
  }

  private settingsForm(s: BotSettings, roster: BotView['roster']): HTMLElement {
    const wrap = this.h('div', { class: 'setform' });
    wrap.appendChild(
      buildSettingsForm(
        this.doc,
        s,
        (patch) => noteRejection('overlay:settings', this.bot.updateSettings(patch)),
        roster,
      ),
    );
    return wrap;
  }

  private logLine(e: LogEntry): HTMLElement {
    const t = new Date(e.t).toLocaleTimeString('de-DE');
    return this.h('div', { class: e.level }, `${t} ${e.msg}`);
  }

  private appendLog(e: LogEntry): void {
    const log = this.root?.getElementById('pk-log');
    if (!log) return;
    log.prepend(this.logLine(e));
    while (log.childElementCount > 60) log.lastElementChild?.remove();
  }

  /** R-153: desktop drag at the bar; on a phone the bar docks by itself (no drag, no accidental moves) */
  private makeDraggable(handle: HTMLElement): void {
    handle.addEventListener('pointerdown', (ev) => {
      const view = this.doc.defaultView;
      if (!view || isPhone(view)) return;
      if ((ev.target as HTMLElement).closest('button')) return;
      const r = this.panel.getBoundingClientRect();
      const dx = ev.clientX - r.left;
      const dy = ev.clientY - r.top;
      let moved = false;
      const move = (e: PointerEvent) => {
        if (!moved && Math.abs(e.clientX - ev.clientX) + Math.abs(e.clientY - ev.clientY) < 6) return;
        moved = true;
        this.dragged = true;
        // the whole panel stays on screen (its size changes when the sheet opens)
        const x = Math.min(Math.max(0, e.clientX - dx), Math.max(0, view.innerWidth - r.width));
        const y = Math.min(Math.max(0, e.clientY - dy), Math.max(0, view.innerHeight - r.height));
        Object.assign(this.panel.style, { left: `${x}px`, top: `${y}px`, bottom: 'auto', right: 'auto' });
      };
      const up = () => {
        // the click that ends a drag does not also fold the sheet
        if (moved) this.dragEnd = Date.now();
        this.doc.removeEventListener('pointermove', move);
        this.doc.removeEventListener('pointerup', up);
      };
      this.doc.addEventListener('pointermove', move);
      this.doc.addEventListener('pointerup', up);
    });
  }
}
