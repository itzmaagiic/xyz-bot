// UI review round 4 (P1): the Chrome popup with an open game speaks plain German and shows the state as a colour
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderStatus } from '../../src/platform/chrome/popup-view';
import type { StatusReply } from '../../src/platform/chrome/messages';

const popup = () => {
  const doc = document.implementation.createHTMLDocument('popup');
  doc.documentElement.innerHTML = readFileSync('src/platform/chrome/static/popup.html', 'utf8')
    .replace(/^[\s\S]*?<html[^>]*>/, '')
    .replace(/<\/html>\s*$/, '')
    // only the markup: no stylesheet or script fetches in the test
    .replace(/<link[^>]*>|<script[\s\S]*?<\/script>/g, '');
  return doc;
};
const reply = (o: Partial<StatusReply> = {}): StatusReply => ({
  status: 'running',
  pauseReason: null,
  pauseKind: null,
  screen: 'map',
  lastDecision: 'click: sim route catch→trainer→boss: survive + beat Pryce 100 %, team Ø Lv 77',
  bridge: true,
  version: '3.12',
  runs: 4,
  wins: 1,
  losses: 3,
  ...o,
});

describe('Chrome popup (UI review round 4)', () => {
  it('running: green state, the last step in German, runs and version – no developer English', () => {
    const doc = popup();
    renderStatus(doc, reply());
    expect(doc.getElementById('state')!.className).toBe('state run');
    expect(doc.getElementById('status')!.textContent).toBe('Läuft');
    expect(doc.getElementById('reason')!.hidden).toBe(true);
    expect(doc.getElementById('decision')!.textContent).toMatch(/^Weg Fang → Trainer/);
    expect(doc.getElementById('runs')!.textContent).toBe('4 · 1 Sieg · 3 Niederlagen');
    expect(doc.getElementById('version')!.textContent).toBe('v3.12');
    expect(doc.getElementById('toggle')!.textContent).toBe('Pause');
    expect(doc.body.textContent).not.toMatch(/Bildschirm|Pause-Grund|click:|sim route/);
  });

  it('stopped: the short reason with its colour – a problem red, a takeover amber', () => {
    const doc = popup();
    renderStatus(doc, reply({ status: 'paused', pauseKind: 'stalled', pauseReason: 'stalled: no change for 60 s' }));
    expect(doc.getElementById('state')!.className).toBe('state bad');
    expect(doc.getElementById('status')!.textContent).toBe('Angehalten');
    expect(doc.getElementById('reason')!.hidden).toBe(false);
    expect(doc.getElementById('reason')!.textContent).toBe('Keine Reaktion. Prüf das Spiel, dann ▶.');
    renderStatus(doc, reply({ status: 'paused', pauseKind: 'takeover', pauseReason: 'foreign run' }));
    expect(doc.getElementById('state')!.className).toBe('state warn');
    expect(doc.getElementById('toggle')!.textContent).toBe('Start');
    renderStatus(doc, reply({ status: 'idle', bridge: false, version: null }));
    expect(doc.getElementById('state')!.className).toBe('state idle');
    expect(doc.getElementById('version')!.textContent).toBe('Version unbekannt · nur DOM');
  });
});
