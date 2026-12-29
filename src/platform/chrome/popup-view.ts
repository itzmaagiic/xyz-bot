/**
 * UI review round 4 (P1): the popup with an open game – the state with a coloured dot, the stop in plain German and
 * what the bot did last, the way the overlay says it. Developer details (screen id, raw decision) stay in the overlay.
 */
import type { StatusReply } from './messages';
import { pauseShort, type PauseKind } from '../../core/pause-reason';
import { explainLast } from '../../ui/explain';

const PROBLEM: readonly string[] = ['unsupported', 'failing', 'stalled', 'error', 'storage'];

export function renderStatus(doc: Document, s: StatusReply): void {
  const $ = (id: string) => doc.getElementById(id)!;
  const running = s.status === 'running';
  const stopped = !running && !!s.pauseReason;
  const kind = (s.pauseKind ?? null) as PauseKind | null;
  const tone = running ? 'run' : stopped ? (kind && PROBLEM.includes(kind) ? 'bad' : 'warn') : 'idle';
  $('state').className = `state ${tone}`;
  $('status').textContent = running ? 'Läuft' : stopped ? 'Angehalten' : 'Bereit';
  const reason = $('reason');
  reason.hidden = !stopped;
  reason.textContent = stopped ? (kind ? pauseShort(kind) : (s.pauseReason ?? '')) : '';
  $('toggle').textContent = running ? 'Pause' : 'Start';
  $('decision').textContent = explainLast(s.lastDecision);
  $('runs').textContent =
    `${s.runs} · ${s.wins} ${s.wins === 1 ? 'Sieg' : 'Siege'} · ${s.losses} ${s.losses === 1 ? 'Niederlage' : 'Niederlagen'}`;
  $('version').textContent = `${s.version ? `v${s.version}` : 'Version unbekannt'}${s.bridge ? '' : ' · nur DOM'}`;
}
