/**
 * D-081 (user finding with 0.2.0 on game 3.11): the starter list showed only "(BST …)". Since 3.11 the game keeps
 * names and stats in its own dex (window.__POKEDEX__, main world) and no longer in the pkrl_* cache the form read.
 * The bot asks its bridge once and hands the overlay a full roster.
 */
import { describe, expect, it } from 'vitest';
import { BotController } from '../../src/core/bot';
import type { BridgeClient } from '../../src/core/bridge/client';
import { mergeRosterInfo, readPcRoster } from '../../src/core/strategy/challenge';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { buildSettingsForm } from '../../src/ui/settings-form';
import type { Platform } from '../../src/platform/types';
import { loadFixture } from './helpers';

const HOF = JSON.stringify({ evoLineRoots: [4, 150, 129], shinySpecies: [4], auroraSpecies: [] });

describe('PC roster on game 3.11 (D-081)', () => {
  it('names and BST from the game dex fill a roster without cache, strongest first', () => {
    const bare = readPcRoster((k) => (k === 'poke_hof_index' ? HOF : null));
    expect(bare.every((e) => e.bst === 0)).toBe(true);
    const full = mergeRosterInfo(bare, { 4: { label: 'Glumanda', bst: 309 }, 150: { label: 'Mewtu', bst: 680 } });
    expect(full.map((e) => [e.id, e.name, e.bst])).toEqual([
      [150, 'Mewtu', 680],
      [4, 'Glumanda', 309],
      [129, '#129', 0],
    ]);
    expect(full[1]!.shiny).toBe(true);
  });

  it('the form lists the roster it is given: name and BST, no "(BST ?)" without a value', () => {
    const doc = loadFixture('title');
    const roster = [
      { id: 150, name: 'Mewtu', bst: 680, shiny: false, aurora: false },
      { id: 129, name: '#129', bst: 0, shiny: false, aurora: false },
    ];
    const f = buildSettingsForm(doc, DEFAULT_SETTINGS, () => undefined, roster);
    const texts = Array.from(f.querySelectorAll('#pk-chalstarter option')).map((o) => o.textContent);
    expect(texts).toEqual(['Bester Carry (automatisch)', 'Mewtu (BST 680)', '#129']);
  });

  it('the bot reads the roster once through the bridge and puts it into the view', async () => {
    const doc = loadFixture('title');
    doc.defaultView!.localStorage.setItem('poke_hof_index', HOF);
    const asked: number[][] = [];
    const bridge = {
      request: async (cmd: string, args?: { ids?: number[] }) => {
        if (cmd === 'speciesStats') {
          asked.push(args?.ids ?? []);
          return {
            4: { bst: 309, types: ['Fire'], label: 'Glumanda' },
            150: { bst: 680, types: ['Psychic'], label: 'Mewtu' },
          };
        }
        throw new Error('not in this test');
      },
    } as unknown as BridgeClient;
    const platform: Platform = {
      name: 'userscript',
      storage: { get: async () => undefined, set: async () => undefined },
      copyText: async () => true,
      notify: async () => false,
      registerShortcuts: () => undefined,
      ensureBridge: async () => true,
    };
    const b = new BotController(platform, bridge, doc);
    await b.loadRoster();
    await b.loadRoster(); // once per page
    expect(asked).toEqual([[4, 129, 150]]);
    expect(b.view.roster?.map((e) => e.name)).toEqual(['Mewtu', 'Glumanda', '#129']);
  });
});
