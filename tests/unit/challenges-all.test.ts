// Änderung 30 (D-078): all challenge kinds. Real snapshots from 2026-12-07 (v3.9, bundle 8c80af04e4): Delibird's
// Delivery weekly (gift screen with options, type pick, bird pick), the weekly stage picker and the endless menu.
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { detectScreen } from '../../src/core/screens/detector';
import { decide, newMemory } from '../../src/core/strategy/engine';
import type { GameState } from '../../src/core/types';
import { loadFixture } from './helpers';

const gs = (doc: Document, extra: Partial<GameState> = {}): GameState => ({
  screen: detectScreen(doc),
  run: null,
  version: '3.9',
  settings: null,
  bridge: true,
  ...extra,
});

describe('screens of all challenges (R-271, R-274)', () => {
  it('detects the gift screen in all three phases and the endless menu', () => {
    for (const f of ['gift-options', 'gift-types', 'gift-birds'])
      expect(detectScreen(loadFixture(f)).kind).toBe('gift');
    expect(detectScreen(loadFixture('endless-menu')).kind).toBe('endless-menu');
    expect(detectScreen(loadFixture('weekly-delibird')).kind).toBe('challenge-level');
    expect(detectScreen(loadFixture('chal-select-dec')).kind).toBe('challenge-select');
  });

  it('never plays the endless mode: the endless menu pauses with a reason (D-078)', () => {
    const doc = loadFixture('endless-menu');
    const d = decide(gs(doc), doc, { ...DEFAULT_SETTINGS }, newMemory());
    expect(d).toMatchObject({ kind: 'pause', cause: 'unsupported' });
    expect(d.why).toMatch(/endless mode is never played automatically/);
  });
});
