/**
 * D-079 (overlay redesign, R-002, R-155): where the bot's bar goes – the place that covers the fewest game controls.
 * Pure: the overlay passes the visible game controls as rectangles. Phone: full width at the bottom (thumb zone), at
 * the top or just below the game's top bar. Desktop: one of the four corners. A tie keeps the current place, then the
 * bottom (and on desktop the left).
 */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Dock {
  side: 'bottom' | 'top';
  /** top edge of the panel in px */
  y: number;
  x: 'left' | 'right';
}

export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

const GAP = 8;

export function chooseDock(o: {
  vw: number;
  vh: number;
  w: number;
  h: number;
  mobile: boolean;
  targets: Rect[];
  current?: Dock['side'] | null;
  currentX?: Dock['x'] | null;
}): Dock {
  const score = (box: Rect) => o.targets.reduce((a, t) => a + overlapArea(box, t), 0);
  const cands: Dock[] = [];
  if (o.mobile) {
    cands.push({ side: 'bottom', y: o.vh - o.h - GAP, x: 'left' });
    cands.push({ side: 'top', y: GAP, x: 'left' });
    // just below the game's own top bar (controls that start in the top 100 px)
    const bar = Math.max(0, ...o.targets.filter((t) => t.top < 100 && t.bottom < o.vh / 3).map((t) => t.bottom));
    if (bar > 0) cands.push({ side: 'top', y: bar + GAP, x: 'left' });
  } else {
    for (const x of ['left', 'right'] as const)
      for (const side of ['bottom', 'top'] as const)
        cands.push({ side, x, y: side === 'bottom' ? o.vh - o.h - 2 * GAP : 2 * GAP });
  }
  const boxOf = (c: Dock): Rect => {
    const left = o.mobile ? GAP : c.x === 'left' ? 2 * GAP : o.vw - o.w - 2 * GAP;
    return { left, right: left + (o.mobile ? o.vw - 2 * GAP : o.w), top: c.y, bottom: c.y + o.h };
  };
  let best = cands[0]!;
  let bestScore = Infinity;
  const pref = (c: Dock) =>
    (c.side === o.current ? 0 : 2) +
    (o.mobile || c.x === (o.currentX ?? 'left') ? 0 : 1) +
    (c.side === 'bottom' ? 0 : 0.5);
  for (const c of cands) {
    const s = score(boxOf(c));
    if (s < bestScore - 1e-6 || (Math.abs(s - bestScore) <= 1e-6 && pref(c) < pref(best))) {
      best = c;
      bestScore = s;
    }
  }
  return best;
}
