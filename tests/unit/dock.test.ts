// D-079 (overlay redesign): the bar goes where it covers the fewest game controls (R-002, R-155).
import { describe, expect, it } from 'vitest';
import { chooseDock, overlapArea, type Rect } from '../../src/ui/dock';

const r = (left: number, top: number, w: number, h: number): Rect => ({ left, top, right: left + w, bottom: top + h });

describe('dock of the overlay (R-002, R-155)', () => {
  it('overlap area of two rectangles', () => {
    expect(overlapArea(r(0, 0, 10, 10), r(5, 5, 10, 10))).toBe(25);
    expect(overlapArea(r(0, 0, 10, 10), r(20, 20, 5, 5))).toBe(0);
  });

  const phone = { vw: 390, vh: 664, w: 374, h: 64, mobile: true };
  const topBar = [r(10, 8, 60, 30), r(300, 8, 40, 30)]; // ₽ and menu of the game
  it('phone: bottom while nothing is there, the thumb zone', () => {
    expect(chooseDock({ ...phone, targets: topBar })).toMatchObject({ side: 'bottom' });
  });

  it('phone: a game button at the bottom (relic "skip") lifts the bar right above it (UI review round 3)', () => {
    const skip = r(10, 610, 370, 44);
    const d = chooseDock({ ...phone, targets: [...topBar, skip] });
    expect(d.side).toBe('bottom');
    expect(d.lift).toBeGreaterThan(0);
    // the bar ends above the button and stays in the lower half (thumb zone)
    expect(d.y + 64).toBeLessThanOrEqual(610 - 4);
    expect(d.y + 64).toBeGreaterThanOrEqual(664 / 2);
  });

  it('phone: the bar goes to the top when above the bottom row it would cover a control', () => {
    const skip = r(10, 610, 370, 44);
    const cards = [r(8, 420, 180, 180), r(200, 420, 180, 180)].map((x) => ({ ...x, weight: 3 }));
    const d = chooseDock({ ...phone, targets: [...topBar, skip, ...cards] });
    expect(d.side).toBe('top');
    expect(d.y).toBeGreaterThanOrEqual(38); // below the game's top bar, not over it
  });

  it('phone: fewer covered controls win (count, weighted), not area; a tie goes to the thumb zone', () => {
    const cards = [r(0, 560, 120, 100), r(130, 560, 120, 100), r(260, 560, 120, 100)].map((x) => ({ ...x, weight: 3 }));
    const small = r(150, 80, 40, 20); // one plain control in the middle at the top
    // round 3: right above the cards is free – no card and no plain control is covered
    const d = chooseDock({ ...phone, targets: [...cards, small] });
    expect(d.side).toBe('bottom');
    expect(d.y + 64).toBeLessThanOrEqual(560 - 4);
    // a real tie (the same edge covered at the bottom and at the top): the thumb zone first, whatever came before
    const even = [r(0, 300, 390, 364), r(0, 0, 390, 364)];
    expect(chooseDock({ ...phone, targets: even, current: 'top' }).side).toBe('bottom');
  });

  it("phone: never over the game's top bar (₽, menu): hard zones, the bar goes below it", () => {
    const bar = [{ ...r(0, 0, 390, 40), hard: true }];
    const skip = r(10, 610, 370, 44);
    const above = { ...r(10, 400, 370, 200), weight: 3 }; // choice cards right above SKIP
    const d = chooseDock({ ...phone, targets: [...bar, skip, above] });
    expect(d.side).toBe('top');
    expect(d.y).toBe(48);
    // with nothing at the bottom it stays at the bottom (thumb zone), even if it was at the top before
    expect(chooseDock({ ...phone, targets: bar, current: 'top' }).side).toBe('bottom');
  });

  it('desktop: a corner without game controls, bottom left first', () => {
    const desk = { vw: 1440, vh: 900, w: 360, h: 300, mobile: false };
    expect(chooseDock({ ...desk, targets: [] })).toMatchObject({ side: 'bottom', x: 'left' });
    const leftCol = r(16, 0, 360, 900);
    expect(chooseDock({ ...desk, targets: [leftCol] })).toMatchObject({ x: 'right' });
  });
});

// D-089 (UI review round 2): the centre of a control counts most; a pill when the bar covers something everywhere;
// an open sheet shrinks to the free space
describe('dock round 2 (R-002, R-155, D-089)', () => {
  const safari = { vw: 390, vh: 664, w: 374, h: 66, mobile: true };
  const hardBar = { ...r(0, 0, 390, 44), hard: true };

  it('covering the centre of a button loses against covering only the edge of a card (main menu, safari)', () => {
    const pokesort = { ...r(8, 604, 374, 56), weight: 1 }; // the bottom bar would sit on its centre
    const label = { ...r(150, 110, 90, 30), weight: 1 }; // below the game bar: the bar touches only its upper edge
    const d = chooseDock({ ...safari, targets: [hardBar, pokesort, label] });
    // round 3: right above the bottom button – free, and in reach of the thumb
    expect(d).toMatchObject({ side: 'bottom' });
    expect(d.y + 66).toBeLessThanOrEqual(604 - 4);
    expect(d.compact).toBeFalsy();
    // without room right above it (a control there): round 5 (D-097) takes the free strip above that control
    const row = { ...r(8, 520, 374, 70), weight: 1 };
    const strip = chooseDock({ ...safari, targets: [hardBar, pokesort, label, row] });
    expect(strip).toMatchObject({ side: 'bottom' });
    expect(strip.y + 66).toBeLessThanOrEqual(520 - 8);
    expect(strip.y).toBeGreaterThanOrEqual(0.6 * 664);
    // with a control there as well, the top below the game bar, as before
    const mid = { ...r(8, 420, 374, 70), weight: 1 };
    expect(chooseDock({ ...safari, targets: [hardBar, pokesort, label, row, mid] })).toMatchObject({
      side: 'top',
      y: 52,
    });
  });

  it('game over: Play Again and Main Menu at the bottom stay free, the bar goes below the game bar', () => {
    const retry = { ...r(8, 618, 183, 42), weight: 3 };
    const menu = { ...r(199, 618, 183, 42), weight: 3 };
    const d = chooseDock({ ...safari, targets: [hardBar, retry, menu] });
    expect(d.side).toBe('bottom');
    expect(d.y + 66).toBeLessThanOrEqual(618 - 4);
  });

  it('a pill in a free corner when the full bar covers a control everywhere (swap screen, settings modal)', () => {
    const offer = { ...r(8, 52, 374, 130), weight: 3 }; // the offered card right below the game bar
    const list = { ...r(8, 190, 374, 360), weight: 1 }; // the team list in the middle
    const buttons = { ...r(8, 600, 180, 56), weight: 3 }; // a button bottom left
    const targets = [hardBar, offer, list, buttons];
    const d = chooseDock({ ...safari, targets, pill: { w: 168, h: 56 } });
    expect(d).toMatchObject({ compact: true, side: 'bottom', x: 'right' });
    const box = { left: 390 - 8 - 168, right: 390 - 8, top: d.y, bottom: d.y + 56 };
    for (const t of targets) expect(overlapArea(box, t)).toBe(0);
  });

  it('no pill while the full bar has a free place', () => {
    const d = chooseDock({ ...safari, targets: [hardBar], pill: { w: 168, h: 56 } });
    expect(d).toMatchObject({ side: 'bottom' });
    expect(d.compact).toBeFalsy();
  });

  it('an open sheet shrinks to the free space above the bottom anchor instead of covering cards', () => {
    const cards = [r(8, 120, 120, 160), r(135, 120, 120, 160), r(262, 120, 120, 160)].map((x) => ({ ...x, weight: 3 }));
    const d = chooseDock({ ...safari, h: 420, targets: [hardBar, ...cards], open: true, minH: 224 });
    expect(d.side).toBe('bottom');
    expect(d.maxH).toBeDefined();
    expect(d.maxH!).toBeGreaterThanOrEqual(224);
    // bottom anchor 656: the box ends above the cards (bottom 280)
    expect(656 - d.maxH!).toBeGreaterThanOrEqual(280);
  });

  it('desktop: an open panel never runs into the choice cards – a free corner or a shorter sheet', () => {
    const desk = { vw: 1440, vh: 900, w: 400, h: 590, mobile: false };
    const icons = { ...r(1380, 0, 60, 330), hard: true }; // the game's icon column on the right
    const story = { ...r(40, 250, 300, 200), weight: 3 };
    const d = chooseDock({ ...desk, targets: [icons, story], open: true, minH: 224 });
    const left = d.x === 'left' ? 16 : 1440 - 400 - 16;
    const h = d.maxH ?? 590;
    const top = d.side === 'bottom' ? 900 - 16 - h : 16;
    const box = { left, right: left + 400, top, bottom: top + h };
    expect(overlapArea(box, story)).toBe(0);
    expect(overlapArea(box, icons)).toBe(0);
  });
});

describe('dock: no jump when the sheet opens (UI review round 2)', () => {
  it('opening the sheet on the same screen keeps the side, only the sheet is cut', () => {
    const safari = { vw: 390, vh: 664, w: 374, mobile: true };
    const hardBar = { ...r(0, 0, 390, 44), hard: true };
    const cards = [r(8, 330, 180, 120), r(200, 330, 180, 120)].map((x) => ({ ...x, weight: 3 }));
    // free: the top would be the better place for the open sheet, but the bar was at the bottom
    const free = chooseDock({ ...safari, h: 420, targets: [hardBar, ...cards], open: true, minH: 224 });
    expect(free.side).toBe('top');
    const kept = chooseDock({
      ...safari,
      h: 420,
      targets: [hardBar, ...cards],
      open: true,
      minH: 224,
      lockSide: 'bottom',
    });
    expect(kept.side).toBe('bottom');
    expect(kept.maxH).toBeGreaterThanOrEqual(224);
  });
});

describe('dock: a list the player can still scroll (D-089)', () => {
  it('covering a card at the bottom is cheap only while the list can still scroll down', () => {
    const phone = { vw: 390, vh: 664, w: 374, h: 66, mobile: true, pill: { w: 176, h: 60 } };
    const hardBar = { ...r(0, 0, 390, 44), hard: true };
    const search = { ...r(16, 60, 300, 40), weight: 2 }; // filters at the top, not in the list
    // the start of the list: room to scroll down, none up
    const upper = { ...r(8, 110, 374, 460), weight: 3, roomDown: 400, roomUp: 0 };
    const low = { ...r(200, 580, 180, 80), weight: 3, roomDown: 400, roomUp: 0 };
    expect(chooseDock({ ...phone, targets: [hardBar, search, upper, low] }).side).toBe('bottom');
    // the end of the list: the last row stays where it is – the bottom is expensive, the top is cheap now
    const end = [
      hardBar,
      search,
      { ...upper, roomDown: 0, roomUp: 400 },
      { ...low, roomDown: 0, roomUp: 400 },
      { ...r(8, 580, 180, 80), weight: 3, roomDown: 0, roomUp: 400 },
    ];
    expect(chooseDock({ ...phone, targets: end }).side).toBe('top');
  });
});

describe('dock round 3 (UI review round 3)', () => {
  const iphone = { vw: 390, vh: 664, w: 374, h: 66, mobile: true, pill: { w: 176, h: 60 } };
  const hardBar = { ...r(0, 0, 390, 44), hard: true };
  const box = (d: ReturnType<typeof chooseDock>, w: number, h: number) => {
    const left = d.compact ? (d.x === 'left' ? 8 : 390 - 8 - w) : 8;
    return { left, right: left + w, top: d.y, bottom: d.y + h };
  };

  it('trade: rows under the game bar, DECLINE at the bottom – the bar sits right above DECLINE', () => {
    const rows = [0, 1, 2, 3, 4].map((i) => ({ ...r(8, 120 + i * 70, 374, 64), weight: 3 }));
    const decline = { ...r(8, 600, 374, 48), weight: 3 };
    const d = chooseDock({ ...iphone, targets: [hardBar, ...rows, decline] });
    expect(d.side).toBe('bottom');
    expect(d.compact).toBeFalsy();
    for (const t of [...rows, decline]) expect(overlapArea(box(d, 374, 66), t)).toBe(0);
  });

  it('the pill can sit right above the bottom row too', () => {
    const list = { ...r(8, 52, 192, 520), weight: 1 }; // a left column down to the bottom row
    const decline = { ...r(8, 600, 374, 48), weight: 3 };
    const d = chooseDock({ ...iphone, targets: [hardBar, list, decline] });
    expect(d).toMatchObject({ compact: true, side: 'bottom', x: 'right' });
    for (const t of [list, decline]) expect(overlapArea(box(d, 176, 60), t)).toBe(0);
  });

  it('opening the sheet over the bar right above the bottom row keeps that height (no jump)', () => {
    const decline = { ...r(8, 600, 374, 48), weight: 3 };
    const cards = [r(8, 120, 180, 200), r(200, 120, 180, 200)].map((x) => ({ ...x, weight: 3 }));
    const bar = chooseDock({ ...iphone, targets: [hardBar, decline, ...cards] });
    expect(bar.lift).toBeGreaterThan(0);
    const opened = chooseDock({
      ...iphone,
      h: 420,
      open: true,
      minH: 224,
      targets: [hardBar, decline, ...cards],
      lockSide: bar.side,
      lockLift: bar.lift ?? 0,
    });
    expect(opened.side).toBe('bottom');
    expect(opened.lift).toBe(bar.lift);
  });

  it('a sheet the bot left open folds to the bar where it would cover a control', () => {
    const desk = { vw: 1440, vh: 900, w: 400, h: 590, mobile: false };
    const rows = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ ...r(0, 60 + i * 90, 1440, 80), weight: 3 }));
    const d = chooseDock({ ...desk, targets: rows, open: true, minH: 224, fold: { barH: 66 } });
    expect(d.folded).toBe(true);
    expect(d.maxH).toBeUndefined();
    // the bar alone at the bottom left is free
    const left = d.x === 'left' ? 16 : 1440 - 400 - 16;
    const bar = { left, right: left + 400, top: d.y, bottom: d.y + 66 };
    for (const t of rows) expect(overlapArea(bar, t)).toBe(0);
  });

  it('no fold while the open sheet fits, and none without the fold option (the player opened it)', () => {
    const desk = { vw: 1440, vh: 900, w: 400, h: 590, mobile: false };
    const card = { ...r(600, 300, 240, 200), weight: 3 };
    expect(chooseDock({ ...desk, targets: [card], open: true, minH: 224, fold: { barH: 66 } }).folded).toBeFalsy();
    const rows = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ ...r(0, 60 + i * 90, 1440, 80), weight: 3 }));
    expect(chooseDock({ ...desk, targets: rows, open: true, minH: 224 }).folded).toBeFalsy();
  });
});

describe('dock round 4 (UI review round 4)', () => {
  // the desktop main menu: the story cards end at y 528; the player opened the sheet (240 px wanted)
  it('an opened sheet is cut down to the smaller minimum rather than touch a card', () => {
    const desk = { vw: 1440, vh: 900, w: 400, h: 600, mobile: false };
    const cards = [0, 1, 2, 3].map((i) => ({ ...r(340 + i * 195, 352, 176, 176), weight: 3 }));
    const box = (d: ReturnType<typeof chooseDock>) => {
      const left = d.x === 'left' ? 16 : 1440 - 400 - 16;
      return { left, right: left + 400, top: d.y, bottom: d.y + (d.maxH ?? 600) };
    };
    // 240 px of content (chrome 128) would reach y 516 – over the first card; 160 px fits below it with 8 px of air
    const d = chooseDock({ ...desk, targets: cards, open: true, minH: 128 + 240, minLow: 128 + 160 });
    for (const t of cards) expect(overlapArea(box(d), t)).toBe(0);
    expect(box(d).top).toBeGreaterThanOrEqual(528 + 8);
    // without the smaller minimum the old rule touches the card
    const old = chooseDock({ ...desk, targets: cards, open: true, minH: 128 + 240 });
    expect(cards.some((t) => overlapArea(box(old), t) > 0)).toBe(true);
  });
});

describe('dock round 5 (UI review round 5, D-097)', () => {
  // measured on the iPhone 390×844 over the game's real CSS (tests/e2e/scene.ts)
  const iphone = { vw: 390, vh: 844, w: 374, h: 66, mobile: true, pill: { w: 183, h: 62 } };
  const hardBar = { ...r(0, 0, 390, 44), hard: true };
  const span = (d: ReturnType<typeof chooseDock>, h = 66) => {
    const left = d.compact ? (d.x === 'left' ? 8 : 390 - 8 - 183) : 8;
    const bh = d.compact ? 62 : d.tight ? h - 8 : h;
    return { left, right: left + (d.compact ? 183 : 374), top: d.y, bottom: d.y + bh };
  };
  const air = (a: Rect, b: Rect) => Math.max(b.top - a.bottom, a.top - b.bottom, b.left - a.right, a.left - b.right);

  it('relic: a small icon right above SKIP – the bar takes the free strip under the cards, not the top', () => {
    const cards = [8, 134, 261].map((x) => ({ ...r(x, 275, 121, 281), weight: 3 }));
    const skip = { ...r(8, 800, 374, 40), weight: 3 };
    const info = r(175, 744, 18, 18);
    const d = chooseDock({ ...iphone, targets: [hardBar, ...cards, skip, info] });
    expect(d.side).toBe('bottom');
    expect(d.y).toBeGreaterThan(844 / 2); // Start/Pause stays in the thumb zone
    for (const t of [...cards, skip, info]) expect(air(span(d), t)).toBeGreaterThanOrEqual(8);
  });

  it('team full: 74 px between the cards and "keep team" – a tight bar with 8 px of air on both sides', () => {
    const cards = [356, 481, 606]
      .flatMap((y) => [r(8, y, 185, 120), r(198, y, 184, 120)])
      .map((x) => ({ ...x, weight: 3 }));
    const keep = { ...r(8, 800, 374, 40), weight: 3 };
    const newcomer = { ...r(103, 162, 184, 120), weight: 3 };
    const d = chooseDock({ ...iphone, targets: [hardBar, newcomer, ...cards, keep] });
    expect(d).toMatchObject({ side: 'bottom', tight: true });
    for (const t of [newcomer, ...cards, keep]) expect(air(span(d), t)).toBeGreaterThanOrEqual(8);
  });

  it('a phone keeps 8 px of air: touching a card costs, so a free place with air wins', () => {
    const card = { ...r(8, 500, 374, 100), weight: 3 };
    // right above SKIP the bar would touch the card (gap 0), the plain bottom is free with air
    const d = chooseDock({ ...iphone, targets: [hardBar, card] });
    expect(air(span(d), card)).toBeGreaterThanOrEqual(8);
  });

  it('no tight bar and no strip while the plain places are free', () => {
    const d = chooseDock({ ...iphone, targets: [hardBar] });
    expect(d).toMatchObject({ side: 'bottom' });
    expect(d.tight).toBeFalsy();
    expect(d.lift ?? 0).toBe(0);
  });

  it('opening the sheet over a free strip keeps that place (no jump under the thumb)', () => {
    const cards = [8, 134, 261].map((x) => ({ ...r(x, 275, 121, 281), weight: 3 }));
    const skip = { ...r(8, 800, 374, 40), weight: 3 };
    const info = r(175, 744, 18, 18);
    const targets = [hardBar, ...cards, skip, info];
    const bar = chooseDock({ ...iphone, targets });
    const opened = chooseDock({
      ...iphone,
      h: 400,
      open: true,
      barH: 66,
      minH: 400,
      minLow: 400,
      targets,
      lockSide: bar.side,
      lockLift: bar.lift ?? 0,
    });
    expect(opened.side).toBe('bottom');
    expect(opened.lift).toBe(bar.lift);
  });
});
