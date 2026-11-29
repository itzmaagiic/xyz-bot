#!/usr/bin/env node
// Simulated full-clear chance at the league entry per run (D-058): the first boss-prep decision before a league,
// the value after a reorder. Usage: node scripts/league-entry.mjs <dir-with-runs-export.json> …
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const all = [];
for (const dir of process.argv.slice(2)) {
  const file = join(dir, 'runs-export.json');
  if (!existsSync(file)) continue;
  const x = JSON.parse(readFileSync(file, 'utf8'));
  for (const r of x.runs ?? []) {
    const res = r.summary?.result;
    if (res !== 'win' && res !== 'loss') continue;
    const d = (r.decisions ?? []).find((e) => e.screen === 'elite-prep' && /League/.test(e.state?.nextBoss ?? ''));
    const m = (d?.reason ?? '').match(/win chance (\d+) %|sim: (\d+) % → (\d+) %/);
    if (!m) continue;
    all.push({ dir, res, v: Number(m[1] ?? m[3]), boss: d.state.nextBoss });
  }
}
const mean = (a) => (a.length ? (a.reduce((s, x) => s + x.v, 0) / a.length).toFixed(1) : '-');
const wins = all.filter((x) => x.res === 'win');
console.log(
  `runs ${all.length} · entry chance Ø ${mean(all)} % · wins Ø ${mean(wins)} % · losses Ø ${mean(all.filter((x) => x.res === 'loss'))} %`,
);
console.log(`won ${wins.length} of ${all.length}`);
