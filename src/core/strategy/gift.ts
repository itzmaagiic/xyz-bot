/**
 * D-078, R-271: Delibird's Delivery – the gift screen (`#gift-screen`). Three phases on one screen:
 * - options: `.gift-card[data-gift=<kind>]`, the kinds of `DELIBIRD_GIFTS`
 * - type pick and bird pick: cards without `data-gift`. Both show `.gift-types`, so only the bridge can tell them apart
 *   (it compares the title with the game's own translation, all 8 languages); without it the first card is taken,
 *   which is always a valid choice.
 * The choice comes from the bridge simulation (each gift as a team variant against the next bosses and the league);
 * without it a fixed rank. An unknown gift kind pauses (R-010).
 *
 * D-094 (v3.12): the weekly "Raus mit dem Alten" reuses the screen after every boss: `#gift-choices.on-rows` with one
 * `.gift-card.on-row[data-gift=<slot>]` per team member. The member of the clicked row leaves; the newcomer takes its
 * slot, level and item and keeps all of its types.
 */

/** the gift kinds of the game (DELIBIRD_GIFTS, v3.9) */
export const KNOWN_GIFTS: readonly string[] = [
  'get',
  'retype',
  'levels3',
  'attack',
  'levels1',
  'item',
  'transform',
  'shiny',
  'aurora',
];

/** without the simulation: transform (last map) first, then more Delibirds, a stronger attack, levels … */
export const GIFT_RANK: readonly string[] = [
  'transform',
  'get',
  'attack',
  'levels3',
  'item',
  'retype',
  'levels1',
  'shiny',
  'aurora',
];

/** D-094: a row of the swap screen – the member in this slot leaves */
export interface OldNewRow {
  index: number;
  level: number;
  /** trait tiers the team gains and loses with this swap (the game's own preview) */
  up: number;
  down: number;
}

export interface GiftScreen {
  phase: 'options' | 'sub' | 'oldNew';
  kinds: string[];
  /** types of the cards of a sub choice (first badge, e.g. "Steel"), in card order */
  types: string[];
  cards: number;
  /** D-094: only on the swap screen */
  rows?: OldNewRow[];
}

export interface GiftOptionValue {
  kind: string;
  value: number;
  /** index in the game's target list of this gift (the bird pick order), -1 without a target */
  targetIndex: number;
  uid: number | null;
  type?: string;
  /** D-094: the member of this slot is the run's carry (it never leaves while another can) */
  carry?: boolean;
}

export interface GiftSim {
  phase: 'options' | 'types' | 'birds' | 'oldNew' | 'unknown';
  options: GiftOptionValue[];
  types?: { type: string; value: number }[];
  restored: boolean;
}

export interface GiftMemo {
  kind: string;
  targetIndex: number;
  uid: number | null;
}

const typeName = (cls: string) => cls.charAt(0).toUpperCase() + cls.slice(1);

const deltaSum = (row: Element, cls: string) =>
  Array.from(row.querySelectorAll(`.on-delta span.${cls}`)).reduce(
    (a, e) => a + (Number(/(\d+)\s*$/.exec(e.textContent ?? '')?.[1]) || 1),
    0,
  );

export function readGiftScreen(doc: Document): GiftScreen {
  const cards = Array.from(doc.querySelectorAll('#gift-screen #gift-choices .gift-card'));
  const onRows = cards.filter((c) => c.classList.contains('on-row'));
  if (onRows.length || doc.querySelector('#gift-screen #gift-choices.on-rows')) {
    const rows = onRows
      .map((r) => ({
        index: Number(r.getAttribute('data-gift')),
        level: Number(/(\d+)/.exec(r.querySelector('.on-old span')?.textContent ?? '')?.[1]) || 0,
        up: deltaSum(r, 'up'),
        down: deltaSum(r, 'down'),
      }))
      .filter((r) => Number.isInteger(r.index) && r.index >= 0);
    return { phase: 'oldNew', kinds: [], types: [], cards: onRows.length, rows };
  }
  const kinds = cards.map((c) => c.getAttribute('data-gift')).filter((k): k is string => !!k);
  if (kinds.length) return { phase: 'options', kinds, types: [], cards: cards.length };
  const types = cards.map((c) => {
    const b = c.querySelector('.gift-types .type-badge');
    const cls = b ? Array.from(b.classList).find((x) => x.startsWith('type-') && x !== 'type-badge') : null;
    return cls ? typeName(cls.slice(5)) : '';
  });
  return { phase: 'sub', kinds: [], types, cards: cards.length };
}

const fmt = (v: number) => (v === Infinity ? 'always' : `${Math.round(v * 100)}`);

/** D-084: the choices of the Christmas Express box (weekly challenge, v3.11) */
export const SLEIGH_KINDS: readonly string[] = ['open', 'pack', 'skip', 'claim'];
/** pack when the boss is won this often without the box … */
export const SLEIGH_SAFE = 0.9;
/** … or when the box adds less than this now (a bigger box later is worth more) */
export const SLEIGH_GAIN = 0.03;

const pct = (v: number) => `${Math.round(v * 100)} %`;

function chooseSleigh(kinds: string[], sim: GiftSim | null): { selector: string; why: string } {
  const sel = (k: string) => `#gift-choices .gift-card[data-gift="${k}"]`;
  if (kinds.includes('claim')) return { selector: sel('claim'), why: "sleigh: take the visitor's gift (D-084)" };
  if (kinds.includes('skip')) return { selector: sel('skip'), why: 'sleigh: skip the animation (D-084)' };
  const v = new Map((sim?.phase === 'options' ? sim.options : []).map((o) => [o.kind, o.value]));
  const open = v.get('open');
  const pack = v.get('pack');
  if (!kinds.includes('pack'))
    return { selector: sel('open'), why: 'sleigh: open the box (it cannot be packed, D-084)' };
  if (open == null || pack == null)
    return { selector: sel('open'), why: 'sleigh: open the box (no simulation, D-084)' };
  const odds = `boss ${pct(pack)} without the box, ${pct(open)} with it`;
  if (pack >= SLEIGH_SAFE || open - pack < SLEIGH_GAIN)
    return { selector: sel('pack'), why: `sleigh: pack the box for a bigger one (${odds}, D-084)` };
  return { selector: sel('open'), why: `sleigh: open the box (${odds}, D-084)` };
}

/**
 * D-094: who leaves on the swap screen. The simulation values each swap (newcomer in that slot) against the next
 * bosses; the carry stays while another member can go, unless its swap is rated far better (D-096). A tie (often all at 100 %) and the case without a simulation
 * go by the game's own preview: more traits gained, then the lower level leaves (the newcomer takes that level, so
 * the strong members stay). Without the simulation the highest level – the carry of the run – never leaves.
 */
/** D-096: how much more simulated value (current boss + 0.6 · next + league) the carry's swap must bring to let it go */
export const CARRY_SWAP_EDGE = 0.3;

function chooseOldNew(rows: OldNewRow[], sim: GiftSim | null): { selector: string; why: string } | { pause: string } {
  if (!rows.length) return { pause: 'swap screen without rows (D-094)' };
  const sel = (i: number) => `#gift-choices .gift-card.on-row[data-gift="${i}"]`;
  const gain = (r: OldNewRow) => r.up - r.down;
  const byPreview = (a: OldNewRow, b: OldNewRow) => gain(b) - gain(a) || a.level - b.level || a.index - b.index;
  const lv = (r: OldNewRow) => `${r.index + 1} (Lv ${r.level})`;
  if (rows.length === 1) return { selector: sel(rows[0]!.index), why: `swap: the only member leaves (D-094)` };
  const vals = new Map((sim?.phase === 'oldNew' ? sim.options : []).map((o) => [Number(o.kind), o]));
  if (rows.every((r) => vals.has(r.index))) {
    const v = (r: OldNewRow) => vals.get(r.index)!.value;
    const rank = (list: OldNewRow[]) =>
      [...list].sort((a, b) => {
        const d = v(b) - v(a);
        return Math.abs(d) > 0.005 ? d : byPreview(a, b);
      })[0]!;
    const free = rows.filter((r) => !vals.get(r.index)!.carry);
    const carry = rows.find((r) => vals.get(r.index)!.carry);
    let best = rank(free.length ? free : rows);
    // D-096: the carry leaves only when keeping it sinks the run – the simulation must rate its swap far better
    const saves = !!carry && free.length > 0 && v(carry) - v(best) >= CARRY_SWAP_EDGE;
    if (saves) best = carry!;
    const list = rows.map((r) => `${r.index + 1}${vals.get(r.index)!.carry ? ' carry' : ''} ${fmt(v(r))}`).join(', ');
    return {
      selector: sel(best.index),
      why: saves
        ? `swap: member ${lv(best)} leaves – the carry, the others sink the run (sim ${list}, D-096)`
        : `swap: member ${lv(best)} leaves (sim ${list}, D-094)`,
    };
  }
  const top = Math.max(...rows.map((r) => r.level));
  const tops = rows.filter((r) => r.level === top);
  const pool = rows.filter((r) => r.level < top || (tops.length > 1 && r !== tops[0]));
  const best = [...(pool.length ? pool : rows)].sort(byPreview)[0]!;
  return {
    selector: sel(best.index),
    why: `swap: member ${lv(best)} leaves (no simulation: traits ${gain(best) >= 0 ? '+' : ''}${gain(best)}, the highest level stays, D-094)`,
  };
}

export function chooseGift(
  screen: GiftScreen,
  sim: GiftSim | null,
  memo: GiftMemo | null,
): { selector: string; index?: number; why: string } | { pause: string } {
  if (screen.phase === 'oldNew') return chooseOldNew(screen.rows ?? [], sim);
  if (screen.phase === 'options') {
    if (screen.kinds.length && screen.kinds.every((k) => SLEIGH_KINDS.includes(k)))
      return chooseSleigh(screen.kinds, sim);
    const unknown = screen.kinds.filter((k) => !KNOWN_GIFTS.includes(k));
    if (unknown.length) return { pause: `unknown Delibird gift "${unknown.join(', ')}" (R-010, D-078)` };
    const vals = new Map((sim?.phase === 'options' ? sim.options : []).map((o) => [o.kind, o]));
    let pick: string;
    let why: string;
    if (screen.kinds.every((k) => vals.has(k))) {
      // a tie (rates often saturate at 100 %) goes by the fixed rank
      const rank = (k: string) => GIFT_RANK.indexOf(k);
      pick = [...screen.kinds].sort((a, b) => {
        const d = vals.get(b)!.value - vals.get(a)!.value;
        return Math.abs(d) > 0.005 || !Number.isFinite(d) ? d || 0 : rank(a) - rank(b);
      })[0]!;
      why = `gift ${pick} (sim ${screen.kinds.map((k) => `${k} ${fmt(vals.get(k)!.value)}`).join(', ')}, D-078)`;
    } else {
      pick = [...screen.kinds].sort((a, b) => GIFT_RANK.indexOf(a) - GIFT_RANK.indexOf(b))[0]!;
      why = `gift ${pick} (fixed rank, no simulation, D-078)`;
    }
    return { selector: `#gift-choices .gift-card[data-gift="${pick}"]`, why };
  }
  const sel = '#gift-choices .gift-card';
  if (sim?.phase === 'types' && sim.types?.length) {
    const val = new Map(sim.types.map((t) => [t.type, t.value]));
    let best = -1;
    screen.types.forEach((t, i) => {
      if (val.has(t) && (best < 0 || val.get(t)! > val.get(screen.types[best]!)!)) best = i;
    });
    if (best >= 0) return { selector: sel, index: best, why: `gift type ${screen.types[best]} (sim, D-078)` };
    return { selector: sel, index: 0, why: 'gift type: first card (types not simulated, D-078)' };
  }
  if (sim?.phase === 'birds' && memo && memo.targetIndex >= 0 && memo.targetIndex < screen.cards)
    return {
      selector: sel,
      index: memo.targetIndex,
      why: `gift ${memo.kind} for Delibird ${memo.targetIndex + 1} (sim, D-078)`,
    };
  return { selector: sel, index: 0, why: 'gift: first card (no simulation for this choice, D-078)' };
}
