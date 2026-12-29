// Änderung 30 (D-078, R-272): the challenge "Automatisch (alle)" plans daily, weekly and arena. It is the new default;
// a stored "arena" from the old default (settings without a version) switches once, a later own choice stays.
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from '../../src/core/settings';
import { buildSettingsForm } from '../../src/ui/settings-form';

describe('challenge "auto" (R-272)', () => {
  it('is the default', () => {
    expect(DEFAULT_SETTINGS.chalKind).toBe('auto');
    expect(DEFAULT_SETTINGS.settingsVersion).toBe(2);
    expect(normalizeSettings(null).chalKind).toBe('auto');
  });

  it('switches a stored "arena" of the old default once, keeps an own choice after that', () => {
    expect(normalizeSettings({ chalKind: 'arena' })).toMatchObject({ chalKind: 'auto', settingsVersion: 2 });
    expect(normalizeSettings({ chalKind: 'arena', settingsVersion: 1 }).chalKind).toBe('auto');
    expect(normalizeSettings({ chalKind: 'arena', settingsVersion: 2 }).chalKind).toBe('arena');
    expect(normalizeSettings({ chalKind: 'daily' }).chalKind).toBe('daily');
    expect(normalizeSettings({ chalKind: 'weekly' }).chalKind).toBe('weekly');
    expect(normalizeSettings({ chalKind: 'nonsense', settingsVersion: 2 }).chalKind).toBe('auto');
  });

  it('the form offers "Automatisch (alle)", and the badge level stays usable with it', () => {
    const doc = document.implementation.createHTMLDocument('t');
    const form = buildSettingsForm(doc, { ...DEFAULT_SETTINGS }, () => undefined);
    doc.body.appendChild(form);
    const kind = doc.getElementById('pk-chalkind') as HTMLSelectElement;
    expect(Array.from(kind.options).map((o) => [o.value, o.textContent])).toContainEqual([
      'auto',
      'Automatisch (alle)',
    ]);
    expect(kind.value).toBe('auto');
    expect((doc.getElementById('pk-challevel') as HTMLSelectElement).disabled).toBe(false);
  });
});

describe('game version warning (R-077, D-094)', () => {
  it('warns only about a version neither confirmed by the player nor checked for this build', async () => {
    const { versionWarningText, VERIFIED_GAME_VERSION } = await import('../../src/core/settings');
    expect(VERIFIED_GAME_VERSION).toBe('3.12');
    expect(versionWarningText('3.12', '3.11')).toBeNull();
    expect(versionWarningText('3.11', '3.11')).toBeNull();
    expect(versionWarningText(null, '3.11')).toBeNull();
    expect(versionWarningText('3.13', '3.11')).toBe(
      'Andere Spielversion: 3.13 (bisher 3.11). Der Bot spielt vorsichtig und hält beim ersten Fehler an.',
    );
  });
});
