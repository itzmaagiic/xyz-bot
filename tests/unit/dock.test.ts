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

  it('phone: a game button at the bottom (relic "skip") moves the bar up, below the game bar', () => {
    const skip = r(10, 610, 370, 44);
    const d = chooseDock({ ...phone, targets: [...topBar, skip] });
    expect(d.side).toBe('top');
    expect(d.y).toBeGreaterThanOrEqual(38); // below the game's top bar, not over it
  });

  it('phone: fewer covered controls win (count, weighted), not area; a tie keeps the current side', () => {
    const cards = [r(0, 560, 120, 100), r(130, 560, 120, 100), r(260, 560, 120, 100)].map((x) => ({ ...x, weight: 3 }));
    const small = r(150, 80, 40, 20); // one plain control in the middle at the top
    expect(chooseDock({ ...phone, targets: [...cards, small] }).side).toBe('top');
    const even = [r(0, 620, 390, 44), r(0, 8 + 60, 390, 44)];
    expect(chooseDock({ ...phone, targets: even, current: 'top' }).side).toBe('top');
  });

  it("phone: never over the game's top bar (₽, menu): hard zones, the bar goes below it", () => {
    const bar = [{ ...r(0, 0, 390, 40), hard: true }];
    const skip = r(10, 610, 370, 44);
    const d = chooseDock({ ...phone, targets: [...bar, skip] });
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
