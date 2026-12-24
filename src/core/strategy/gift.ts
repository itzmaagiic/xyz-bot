/**
 * D-078, R-271: Delibird's Delivery – the gift screen (`#gift-screen`). Three phases on one screen:
 * - options: `.gift-card[data-gift=<kind>]`, the kinds of `DELIBIRD_GIFTS`
 * - type pick and bird pick: cards without `data-gift`. Both show `.gift-types`, so only the bridge can tell them apart
 *   (it compares the title with the game's own translation, all 8 languages); without it the first card is taken,
 *   which is always a valid choice.
 * The choice comes from the bridge simulation (each gift as a team variant against the next bosses and the league);
 * without it a fixed rank. An unknown gift kind pauses (R-010).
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

export interface GiftScreen {
  phase: 'options' | 'sub';
  kinds: string[];
  /** types of the cards of a sub choice (first badge, e.g. "Steel"), in card order */
  types: string[];
  cards: number;
}

export interface GiftOptionValue {
  kind: string;
  value: number;
  /** index in the game's target list of this gift (the bird pick order), -1 without a target */
  targetIndex: number;
  uid: number | null;
  type?: string;
}

export interface GiftSim {
  phase: 'options' | 'types' | 'birds' | 'unknown';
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

export function readGiftScreen(doc: Document): GiftScreen {
  const cards = Array.from(doc.querySelectorAll('#gift-screen #gift-choices .gift-card'));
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

export function chooseGift(
  screen: GiftScreen,
  sim: GiftSim | null,
  memo: GiftMemo | null,
): { selector: string; index?: number; why: string } | { pause: string } {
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
