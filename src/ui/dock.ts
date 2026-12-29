/**
 * D-079, D-089 (overlay, R-002, R-155): where the bot's bar goes – the place that covers the fewest game controls.
 * Pure: the overlay passes the visible, tappable game controls as rectangles.
 * - Cost of a place: a hard control (the game's top bar: ₽, menu, mart, fullscreen, the close button of a game menu)
 *   is never covered. Covering the centre of a control costs 100 × its weight (choice cards and main buttons 3, map
 *   nodes 2, the rest 1), covering only its edge costs its weight × (1 + covered share). So a place that blocks a tap
 *   never wins against one that only hides an edge (UI review round 2).
 * - Phone: full width at the bottom (thumb zone, preferred), at the top, or just below the game's top bar.
 *   Desktop: one of the four corners. A tie keeps the current place, then the bottom (and on desktop the left).
 * - Pill (D-089): when the collapsed bar covers a control wherever it goes, it shrinks to a small pill (status and
 *   Start/Pause) in the corner that covers least – bottom right first, the thumb of a right hand.
 * - Open sheet (D-089): the panel grows away from its anchor only as far as the next control; at least `minH`.
 * - Round 3: right above the game's bottom row of buttons (SKIP, DECLINE) is a place too – the thumb reaches it.
 *   A sheet the player did not open on this screen folds to the bar where it would cover a control (`fold`).
 */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** cost when covered (default 1, 0 = free to cover) */
  weight?: number;
  /** never cover it (the game's top bar) */
  hard?: boolean;
  /** a region (a scrolling list), not a control: covering it costs its weight × (1 + covered share), no centre */
  region?: boolean;
  /** D-089: in a list the player can still scroll this far down / up (px) – then a bar at the bottom / top
   *  covers it only until the player scrolls, and it costs a quarter */
  roomDown?: number;
  roomUp?: number;
}

export interface Dock {
  side: 'bottom' | 'top';
  /** top edge of the panel in px */
  y: number;
  x: 'left' | 'right';
  /** D-089: the small pill instead of the full bar */
  compact?: boolean;
  /** D-089: the open panel is cut to this height (px) so it ends before the next game control */
  maxH?: number;
  /** UI review round 3: a bar at the bottom lifted this far (px) – right above the game's bottom row of buttons */
  lift?: number;
  /** UI review round 3: the sheet the bot left open would cover a control – only the bar shows until a tap */
  folded?: boolean;
}

export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

const GAP = 8;
const HARD = 1e6;
const CENTRE = 100;

/** what covering the targets costs (see the head comment); `side` = where the box is anchored */
export function coverCost(box: Rect, targets: Rect[], side?: Dock['side']): number {
  let cost = 0;
  for (const t of targets) {
    const a = overlapArea(box, t);
    if (a <= 0) continue;
    if (t.hard) {
      cost += HARD;
      continue;
    }
    const room = side === 'bottom' ? (t.roomDown ?? 0) : side === 'top' ? (t.roomUp ?? 0) : 0;
    const w = (t.weight ?? 1) * (room > 4 ? 0.25 : 1);
    if (w <= 0) continue;
    const cx = (t.left + t.right) / 2;
    const cy = (t.top + t.bottom) / 2;
    const centre = cx >= box.left && cx <= box.right && cy >= box.top && cy <= box.bottom;
    const area = Math.max(1, (t.right - t.left) * (t.bottom - t.top));
    cost += centre && !t.region ? CENTRE * w : w * (1 + a / area);
  }
  return cost;
}

export function chooseDock(o: {
  vw: number;
  vh: number;
  w: number;
  h: number;
  mobile: boolean;
  targets: Rect[];
  /** the current place – pass it only while the game screen stays the same (hysteresis) */
  current?: Dock['side'] | null;
  currentX?: Dock['x'] | null;
  /** D-089: size of the pill; without it there is no pill */
  pill?: { w: number; h: number } | null;
  /** D-089: the sheet is open – `h` is its natural height, the result may cut it to the free space */
  open?: boolean;
  /** the smallest height an open panel is cut to (bar plus a readable part of the sheet) */
  minH?: number;
  /**
   * UI review round 4: a smaller minimum used only where `minH` would still cover a control – a shorter sheet
   * beats a touched game control
   */
  minLow?: number;
  /** only the sheet opened or closed on the same screen: the bar keeps this side (no jump under the thumb) */
  lockSide?: Dock['side'] | null;
  /** with lockSide: the lift it keeps as well (0 = the plain edge) – the bar right above the bottom row stays there */
  lockLift?: number | null;
  /** UI review round 3: the sheet was not opened by the player on this screen – where it would cover a control,
   *  only the bar (this high) shows */
  fold?: { barH: number } | null;
}): Dock {
  const targets = o.targets.filter((t) => t.hard || (t.weight ?? 1) > 0);
  const cands: Dock[] = [];
  // just below the game's own top bar: the hard zones and the controls that start in the top 100 px
  const band = targets.filter((t) => (t.hard || t.top < 100) && t.bottom < o.vh / 3);
  const bar = Math.max(0, ...band.map((t) => t.bottom));
  const hardBar = Math.max(0, ...targets.filter((t) => t.hard && t.bottom < o.vh / 3).map((t) => t.bottom));
  // UI review round 3: right above the game's bottom row of buttons (SKIP, DECLINE …) – still in the thumb zone
  const lowest = targets
    .filter((t) => !t.hard && !t.region && t.top > o.vh / 2)
    .reduce<Rect | null>((a, t) => (!a || t.bottom > a.bottom ? t : a), null);
  const rowTop = lowest
    ? Math.min(
        ...targets
          .filter((t) => !t.hard && !t.region && t.top < lowest.bottom && t.bottom > lowest.top)
          .map((t) => t.top),
      )
    : null;
  const edge = o.mobile ? GAP : 2 * GAP;
  const liftFor = (h: number): number | null => {
    if (rowTop == null) return null;
    const bottom = rowTop - GAP; // the panel's lower edge
    if (bottom - h < 0 || bottom < o.vh / 2) return null;
    return Math.max(0, Math.round(o.vh - edge - bottom));
  };
  if (o.mobile) {
    cands.push({ side: 'bottom', y: o.vh - o.h - GAP, x: 'left' });
    const lift = liftFor(o.open ? 0 : o.h);
    if (lift) cands.push({ side: 'bottom', y: o.vh - o.h - GAP - lift, x: 'left', lift });
    cands.push({ side: 'top', y: GAP, x: 'left' });
    if (hardBar > 0) cands.push({ side: 'top', y: hardBar + GAP, x: 'left' });
    if (bar > hardBar) cands.push({ side: 'top', y: bar + GAP, x: 'left' });
  } else {
    for (const x of ['left', 'right'] as const)
      for (const side of ['bottom', 'top'] as const)
        cands.push({ side, x, y: side === 'bottom' ? o.vh - o.h - 2 * GAP : 2 * GAP });
  }
  const keeps = (side: Dock['side'], lift?: number) =>
    side === o.lockSide && (o.lockLift == null || (lift ?? 0) === o.lockLift);
  if (o.lockSide) {
    const kept = cands.filter((c) => keeps(c.side, c.lift));
    const sameSide = cands.filter((c) => c.side === o.lockSide);
    if (kept.length) cands.splice(0, cands.length, ...kept);
    else if (sameSide.length) cands.splice(0, cands.length, ...sameSide);
  }
  const boxOf = (c: Dock, h: number, w = o.mobile && !c.compact ? o.vw - 2 * GAP : o.w): Rect => {
    const left = o.mobile && !c.compact ? GAP : c.x === 'left' ? edge : o.vw - w - edge;
    const top = c.side === 'bottom' ? o.vh - h - edge - (c.lift ?? 0) : c.y;
    return { left, right: left + w, top, bottom: top + h };
  };
  /** D-089: the height an open panel may have at this place – up to the next control away from its anchor */
  const fit = (c: Dock, low = false): number => {
    if (!o.open) return o.h;
    const minH = Math.min(o.h, (low ? o.minLow : undefined) ?? o.minH ?? o.h);
    const full = boxOf(c, o.h);
    let h = o.h;
    for (const t of targets) {
      if (overlapArea(full, t) <= 0) continue;
      // a control at the anchor itself is covered at any height – the cost says so; no cut helps
      const room = c.side === 'bottom' ? full.bottom - t.bottom : t.top - full.top;
      if (room <= 0) continue;
      // UI review round 4: 8 px of air to the next control, like between any two touch targets
      h = Math.min(h, room - GAP);
    }
    return Math.max(minH, Math.floor(h));
  };
  // tie-break: the bottom (thumb zone) first, right above the bottom row next, then the current place, the left
  const pref = (c: Dock) =>
    (c.side === 'bottom' ? (c.lift ? 0.1 : 0) : 1) +
    (c.side === o.current ? -0.25 : 0) +
    (o.mobile || c.x === (o.currentX ?? 'left') ? 0 : 0.5);
  let best = cands[0]!;
  let bestScore = Infinity;
  let bestH = o.h;
  for (const c of cands) {
    let h = fit(c);
    let s = coverCost(boxOf(c, h), targets, c.side);
    if (s > 0 && o.open && o.minLow != null) {
      const hLow = fit(c, true);
      const sLow = coverCost(boxOf(c, hLow), targets, c.side);
      if (sLow < s) [h, s] = [hLow, sLow];
    }
    const better =
      s < bestScore - 1e-6 || (Math.abs(s - bestScore) <= 1e-6 && (h > bestH || (h === bestH && pref(c) < pref(best))));
    if (better) {
      best = c;
      bestScore = s;
      bestH = h;
    }
  }
  const placed: Dock = { ...best, y: best.side === 'bottom' ? o.vh - bestH - edge - (best.lift ?? 0) : best.y };
  if (o.open && bestH < o.h) placed.maxH = bestH;
  // UI review round 3: the sheet the bot left open covers a control wherever it goes – show only the bar
  if (o.open && o.fold && bestScore > 0) {
    const bar = chooseDock({ ...o, h: o.fold.barH, open: false, fold: null, minH: undefined });
    return { ...bar, folded: true };
  }
  // D-089: the collapsed bar covers something wherever it goes – a pill in the corner that covers least
  if (!o.open && o.pill && bestScore > 0) {
    const p = o.pill;
    const ys: { side: Dock['side']; y: number; lift?: number }[] = [{ side: 'bottom', y: o.vh - p.h - edge }];
    const lift = liftFor(p.h);
    if (lift) ys.push({ side: 'bottom', y: o.vh - p.h - edge - lift, lift });
    if (hardBar > 0) ys.push({ side: 'top', y: hardBar + GAP });
    ys.push({ side: 'top', y: edge });
    if (bar > hardBar) ys.push({ side: 'top', y: bar + GAP });
    let pillBest: Dock | null = null;
    let pillScore = Infinity;
    const kept = ys.filter((p) => keeps(p.side, p.lift));
    const allowed = !o.lockSide ? ys : kept.length ? kept : ys.filter((p) => p.side === o.lockSide);
    for (const { side, y, lift } of allowed)
      for (const x of ['right', 'left'] as const) {
        const c: Dock = { side, y, x, compact: true, ...(lift ? { lift } : {}) };
        const s = coverCost(boxOf(c, p.h, p.w), targets, side);
        if (s < pillScore - 1e-6) {
          pillBest = c;
          pillScore = s;
        }
      }
    if (pillBest && pillScore < bestScore - 1e-6) return pillBest;
  }
  return placed;
}
