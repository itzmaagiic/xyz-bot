#!/usr/bin/env node
/**
 * League lab (D-062): what would have won this league? Loads the real game in a throwaway Chromium page (no save,
 * no account), restores a league-entry copy of the game state (tests/e2e/live.spec.ts with LIVE_DUMP_LEAGUE=1) and
 * runs the bot's own league simulation for the real team and for variants:
 *   - swap: one non-carry member replaced by each candidate species (same level, move tier and item)
 *   - item: the carry holding each candidate item
 *   - relic: one more relic of the candidate list
 * Usage: node scripts/league-lab.mjs <league-state.json>... [--n 60] [--only swap,item,relic]
 * The copies hold a private save – they stay in artifacts/ (gitignored) and are never committed.
 */
/* global window, runBattle, createInstance, fetchPokemonById, ITEM_POOL, PASSIVE_ITEM_POOL */
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args.splice(i, 2)[1] : d;
};
const N = Number(opt('n', 60));
const ONLY = new Set(String(opt('only', 'swap,item,relic')).split(','));
const files = args;
if (!files.length) {
  console.error('usage: node scripts/league-lab.mjs <league-state.json>... [--n 60] [--only swap,item,relic]');
  process.exit(2);
}

// strong final forms across all types (dex numbers); the lab builds them at the replaced member's level
const SPECIES = [
  248,
  635,
  461,
  491,
  197,
  430,
  553,
  359, // Dark: Tyranitar Hydreigon Weavile Darkrai Umbreon Honchkrow Krookodile Absol
  6,
  59,
  257,
  392,
  485,
  643,
  637,
  146, // Fire: Charizard Arcanine Blaziken Infernape Heatran Reshiram Volcarona Moltres
  282,
  468,
  700,
  716,
  36, // Fairy: Gardevoir Togekiss Sylveon Xerneas Clefable
  376,
  212,
  530,
  385,
  483, // Steel: Metagross Scizor Excadrill Jirachi Dialga
  445,
  149,
  373,
  384,
  487, // Dragon: Garchomp Dragonite Salamence Rayquaza Giratina
  448,
  68,
  534,
  639, // Fighting: Lucario Machamp Conkeldurr Terrakion
  383,
  464,
  645, // Ground: Groudon Rhyperior Landorus
  130,
  382,
  9,
  134, // Water: Gyarados Kyogre Blastoise Vaporeon
  145,
  644,
  466,
  135, // Electric: Zapdos Zekrom Electivire Jolteon
  150,
  488,
  65, // Psychic: Mewtwo Cresselia Alakazam
  94,
  609,
  477, // Ghost: Gengar Chandelure Dusknoir
  143,
  289,
  486,
  493, // Normal: Snorlax Slaking Regigigas Arceus
  3,
  389,
  254, // Grass: Venusaur Torterra Sceptile
  144,
  473,
  471, // Ice: Articuno Mamoswine Glaceon
  248,
  142,
  526, // Rock: (Tyranitar) Aerodactyl Gigalith
  110,
  452, // Poison: Weezing Drapion
  212,
  214, // Bug: (Scizor) Heracross
  18,
  398, // Flying: Pidgeot Staraptor
];
const ITEMS = [
  'choice_band',
  'choice_specs',
  'life_orb',
  'expert_belt',
  'leftovers',
  'shell_bell',
  'scope_lens',
  'wide_lens',
  'assault_vest',
  'metronome',
  'silk_scarf',
  'muscle_band',
  'wise_glasses',
  'rocky_helmet',
  'quick_claw',
  'focus_sash',
];

const lab = await build({
  entryPoints: [join(import.meta.dirname, 'lab', 'entry.ts')],
  bundle: true,
  write: false,
  format: 'iife',
  define: { __PKBOT_FLAGS__: 'undefined' },
});
const bundle = lab.outputFiles[0].text;

const browser = await chromium.launch();
for (const file of files) {
  const dump = readFileSync(file, 'utf8');
  const page = await browser.newPage();
  await page.route(/googletagmanager|cloudflareinsights|fuseplatform|inmobi|quantcast|doubleclick/, (r) => r.abort());
  await page.route(/pokelike\.xyz\/(api|sync|save|auth)/, (r) => r.abort());
  await page.goto('https://pokelike.xyz/', { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => typeof runBattle === 'function' && typeof createInstance === 'function', null, {
    timeout: 30000,
  });
  await page.addScriptTag({ content: bundle });
  const res = await page.evaluate(
    async ({ dump, N, only, SPECIES, ITEMS }) => {
      const revive = (_k, v) =>
        v && typeof v === 'object' && Array.isArray(v.__set)
          ? new Set(v.__set)
          : v && typeof v === 'object' && Array.isArray(v.__map)
            ? new Map(v.__map)
            : v;
      const d = JSON.parse(dump, revive);
      window.__labDump = d;
      (0, eval)('state = window.__labDump.state; endlessState = window.__labDump.endlessState;');
      const S = (0, eval)('state');
      const clone = (x) => JSON.parse(JSON.stringify(x));
      const team0 = clone(S.team);
      const passives0 = clone(S.passives ?? []);
      const sim = async () => {
        const r = await window.PKLAB.simulateBoss({ n: N });
        const sc = r.scenarios[0];
        return sc ? { win: sc.winRate, progress: sc.progress ?? 0, boss: r.boss?.name } : null;
      };
      const out = {
        league: d.league,
        team: team0.map((m) => `${m.name}${m.level}`),
        relics: passives0.map((p) => p.id),
      };
      out.base = await sim();
      const carry = team0.findIndex((m) => m._isStarter);
      if (only.includes('swap')) {
        out.swap = [];
        for (let i = 0; i < team0.length; i++) {
          if (i === carry) continue;
          const old = team0[i];
          for (const id of [...new Set(SPECIES)]) {
            if (team0.some((m) => m.speciesId === id)) continue;
            const sp = await fetchPokemonById(id);
            if (!sp) continue;
            const m = createInstance(sp, old.level, false, old.moveTier ?? 1);
            if (old.heldItem) m.heldItem = clone(old.heldItem);
            S.team = clone(team0);
            S.team[i] = m;
            const r = await sim();
            if (r) out.swap.push({ out: old.name, in: sp.name, types: sp.types.join('/'), ...r });
          }
        }
        S.team = clone(team0);
      }
      if (only.includes('item') && carry >= 0) {
        out.item = [];
        for (const id of ITEMS) {
          const it = (ITEM_POOL ?? []).find((x) => x.id === id);
          if (!it) continue;
          S.team = clone(team0);
          S.team[carry].heldItem = { ...it };
          const r = await sim();
          if (r) out.item.push({ item: id, ...r });
        }
        S.team = clone(team0);
      }
      if (only.includes('relic')) {
        out.relic = [];
        for (const r0 of PASSIVE_ITEM_POOL ?? []) {
          if (r0.retired || passives0.some((p) => p.id === r0.id)) continue;
          S.passives = [...clone(passives0), { ...r0 }];
          const r = await sim();
          if (r) out.relic.push({ relic: r0.id, ...r });
        }
        S.passives = clone(passives0);
      }
      return out;
    },
    { dump, N, only: [...ONLY], SPECIES, ITEMS },
  );
  const pct = (x) => `${Math.round(x * 100)} %`;
  console.log(
    `\n=== ${basename(file)} · ${res.league} · base ${pct(res.base?.win ?? 0)} (progress ${pct(res.base?.progress ?? 0)})`,
  );
  console.log(`team ${res.team.join(' ')} | relics ${res.relics.join(',')}`);
  const top = (rows, label) => {
    if (!rows?.length) return;
    rows.sort((a, b) => b.win - a.win || b.progress - a.progress);
    console.log(`-- ${label} (best 12 of ${rows.length})`);
    for (const r of rows.slice(0, 12))
      console.log(`   ${pct(r.win).padStart(5)}  ${pct(r.progress).padStart(5)}  ${r.label}`);
  };
  top(
    res.swap?.map((r) => ({ ...r, label: `${r.out} → ${r.in} (${r.types})` })),
    'swap one member',
  );
  top(
    res.item?.map((r) => ({ ...r, label: `carry holds ${r.item}` })),
    'carry item',
  );
  top(
    res.relic?.map((r) => ({ ...r, label: `+ relic ${r.relic}` })),
    'one more relic',
  );
  await page.close();
}
await browser.close();
