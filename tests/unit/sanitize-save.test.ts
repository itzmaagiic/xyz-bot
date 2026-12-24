// R-245: saves become anonymised fixtures – an allowlist, nicknames gone, and a hard stop on any token, owner,
// user name, UUID or email left in the result (the message names the kind, never the value)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SanitizeError, sanitizeSave } from '../../scripts/sanitize-save.mjs';

const FIX = join(import.meta.dirname, '..', 'fixtures');
const run = { team: [{ name: 'Gible', nickname: 'Rex', level: 12 }], runSeed: 42, currentMap: 1 };

describe('sanitize-save (R-245)', () => {
  it('keeps the run and the settings, drops the account, history and the rest', () => {
    const { fixture, dropped } = sanitizeSave({
      poke_save_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig',
      poke_save_owner: '123e4567-e89b-12d3-a456-426614174000',
      poke_username: 'TrainerRex',
      poke_hall_of_fame: '[{"name":"TrainerRex"}]',
      pkrl_poke_1: '{}',
      poke_current_run: JSON.stringify(run),
      'poke_parked_run:endless2': JSON.stringify({ run: JSON.stringify(run) }),
      poke_settings: '{"autoSkipBattles":true}',
      poke_patch_intro_seen: '3.11',
    });
    expect(Object.keys(fixture).sort()).toEqual([
      '_note',
      'poke_current_run',
      'poke_parked_run:endless2',
      'poke_patch_intro_seen',
      'poke_settings',
    ]);
    expect(dropped).toBe(5);
    expect(JSON.parse(fixture.poke_current_run!).team[0].nickname).toBeNull(); // free text the player typed
    expect(JSON.stringify(fixture)).not.toMatch(/TrainerRex|eyJhbGci|123e4567/);
  });

  it.each([
    ['an email in a kept value', { poke_current_run: JSON.stringify({ ...run, note: 'me@example.org' }) }, 'email'],
    [
      'a uuid in a kept value',
      { poke_current_run: JSON.stringify({ ...run, owner: '123e4567-e89b-12d3-a456-426614174000' }) },
      'uuid',
    ],
    ['a token in a kept value', { poke_settings: '{"x":"eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0"}' }, 'jwt'],
    [
      'the user name inside the run',
      { poke_username: 'TrainerRex', poke_current_run: JSON.stringify({ ...run, trainerName: 'TrainerRex' }) },
      'value of poke_username',
    ],
    [
      'the owner inside the run',
      { poke_save_owner: 'owner-77x', poke_current_run: JSON.stringify({ ...run, by: 'owner-77x' }) },
      'value of poke_save_owner',
    ],
  ])('stops on %s and names only the kind', (_what, save, kind) => {
    let err: unknown;
    try {
      sanitizeSave(save);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(SanitizeError);
    expect((err as { findings: string[] }).findings).toContain(kind);
    expect(String(err)).not.toMatch(/TrainerRex|example\.org|owner-77x|eyJhbGci/);
  });

  it('the committed state fixture passes again unchanged in content (R-219 uses it)', () => {
    const sample = JSON.parse(readFileSync(join(FIX, 'state', 'run-samples-v3.8.json'), 'utf8'));
    const { fixture } = sanitizeSave(sample);
    expect(JSON.parse(fixture.poke_current_run!)).toEqual(JSON.parse(sample.poke_current_run));
  });

  const priv = join(FIX, 'private', 'user-save-v3.8-garchompite-owned.save.json');
  it.skipIf(!existsSync(priv))('a real private save comes out clean (local only, gitignored)', () => {
    const { fixture } = sanitizeSave(JSON.parse(readFileSync(priv, 'utf8')));
    expect(Object.keys(fixture)).toContain('poke_settings');
  });
});
