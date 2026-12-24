// D-089 (UI review round 2): the overlay is judged over the game's real layout. The game's public stylesheets are
// fetched read-only into tests/fixtures/game-css/ (gitignored: the game's own work, not ours to publish). The
// coverage test (tests/e2e/cover.spec.ts) serves them to the fixtures; without them it is skipped and says why.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(import.meta.dirname, '..', 'tests', 'fixtures', 'game-css');
const SHEETS = ['main', 'phone', 'achievements', 'profile', 'ranked', 'advent'];
const force = process.argv.includes('--force');
mkdirSync(DIR, { recursive: true });
for (const s of SHEETS) {
  const file = join(DIR, `${s}.css`);
  if (!force && existsSync(file) && statSync(file).size > 0) continue;
  // curl honours the proxy settings of the environment; one sheet at a time, nothing else of the site is fetched
  execFileSync('curl', ['-sSf', '--max-time', '60', '-o', file, `https://pokelike.xyz/style/${s}.css`], {
    stdio: 'inherit',
  });
  console.log(`game css: ${s}.css (${statSync(file).size} bytes)`);
}
console.log(`game css ready in ${DIR}`);
