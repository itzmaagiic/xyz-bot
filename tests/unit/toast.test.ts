// UI review round 2 (P1-9): toasts in German, below the notch, never in the way of a tap
import { describe, expect, it } from 'vitest';
import { toast } from '../../src/ui/toast';

describe('toast', () => {
  it('sits below the safe area, takes no taps and reads at 14 px', () => {
    const doc = document;
    toast('Log kopiert', 1000, doc);
    const host = doc.getElementById('pkbot-toasts')!;
    const style = host.getAttribute('style')!;
    expect(style).toMatch(/pointer-events:none/);
    expect(style).toMatch(/env\(safe-area-inset-top\)/);
    expect(style).toMatch(/gap:8px/);
    expect(host.firstElementChild!.getAttribute('style')).toMatch(/font:14px/);
    expect(host.textContent).toBe('Log kopiert');
  });

  it('uses the overlay colours and reads at 16 px on a phone (UI review round 3)', () => {
    const w = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    try {
      toast('Runs exportiert', 1000, document);
      const el = document.getElementById('pkbot-toasts')!.lastElementChild!;
      expect(el.getAttribute('style')).toMatch(/font:16px/);
      expect(el.getAttribute('style')).toMatch(/background:#1c2347/);
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
    }
  });
});
