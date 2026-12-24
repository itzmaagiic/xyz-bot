#!/usr/bin/env node
// R-245 (R-148, R-210): a game save (localStorage key → string, as the game stores it) becomes an anonymised state
// fixture. Only the run state and the game settings are kept (an allowlist, D-013): the current run, parked runs,
// the settings and the patch notice. Nicknames go. The result must pass the secret scan of the run logs
// (scripts/runs-lib.mjs) and must not contain the values of the account keys of the input (token, owner, user name,
// email) – otherwise the script stops and names only the kind of finding, never the value.
//   node scripts/sanitize-save.mjs <save.json> <fixture.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { scanSecrets } from './runs-lib.mjs';

const KEEP = [/^poke_current_run$/, /^poke_parked_run:[\w-]+$/, /^poke_settings$/, /^poke_patch_intro_seen$/];
/** account keys whose values must never appear in the fixture, even inside a kept value */
const ACCOUNT = ['poke_save_token', 'poke_save_token_exp', 'poke_save_owner', 'poke_username', 'poke_email'];

export class SanitizeError extends Error {
  constructor(findings) {
    super(`sanitize-save: refused – ${findings.join(', ')} found in the result`);
    this.findings = findings;
  }
}

/** the personal text in a run: nicknames (free text the player typed) */
function scrub(value) {
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = k === 'nickname' ? null : scrub(v);
    return out;
  }
  return value;
}

/** keeps a stored string: JSON is scrubbed and stored as a string again, the rest stays as it is */
function clean(raw) {
  if (typeof raw !== 'string') return JSON.stringify(scrub(raw));
  try {
    return JSON.stringify(scrub(JSON.parse(raw)));
  } catch {
    return raw; // not JSON (e.g. the patch version "3.8") – the scan below still checks it
  }
}

/**
 * @param {Record<string, unknown>} save
 * @returns {{ fixture: Record<string, string>, dropped: number }}
 */
export function sanitizeSave(save, note = 'Anonymisierte Spielzustands-Beispiele (scripts/sanitize-save.mjs, R-245).') {
  const fixture = { _note: note };
  let dropped = 0;
  for (const [k, v] of Object.entries(save)) {
    if (k.startsWith('_')) continue;
    if (KEEP.some((re) => re.test(k))) fixture[k] = clean(v);
    else dropped++;
  }
  const text = JSON.stringify(fixture);
  const findings = new Set(scanSecrets(text).map((h) => h.pattern));
  for (const key of ACCOUNT) {
    const v = save[key];
    if (typeof v === 'string' && v.trim().length >= 3 && text.includes(v.trim())) findings.add(`value of ${key}`);
  }
  if (findings.size) throw new SanitizeError([...findings].sort());
  return { fixture, dropped };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) {
    console.error('usage: node scripts/sanitize-save.mjs <save.json> <fixture.json>');
    process.exit(2);
  }
  try {
    const { fixture, dropped } = sanitizeSave(JSON.parse(readFileSync(input, 'utf8')));
    writeFileSync(output, JSON.stringify(fixture, null, 1) + '\n');
    console.log(`sanitize-save: ${Object.keys(fixture).length - 1} keys kept, ${dropped} dropped → ${output}`);
  } catch (e) {
    console.error(e instanceof SanitizeError ? e.message : `sanitize-save: ${String(e)}`);
    process.exit(1);
  }
}
