/**
 * D-078, R-270: the stage picker of the weekly challenge (`#weekly-select` without the badge levels). Read from the DOM
 * (`.weekly-sub[data-sub]`, `.done`), the mechanics come from the bridge (`challengeInfo`, read only). The gift button
 * (`.weekly-gift-btn`) is the player's: the bot never clicks it.
 */
import type { ChallengeInfo } from '../bridge/challenge-info';
import { weeklySupported } from './plan';

export function readWeeklySubs(doc: Document): { id: string; done: boolean }[] {
  return Array.from(doc.querySelectorAll('#weekly-select .weekly-sub[data-sub]'))
    .map((e) => ({ id: e.getAttribute('data-sub') ?? '', done: e.classList.contains('done') }))
    .filter((s) => s.id);
}

/**
 * The stage to play: the planned one, else the first open supported required one, else the first supported one as a
 * repeat. Without bridge data every stage counts as supported (the bot pauses on screens it does not know). No
 * supported stage at all: by hand ("Wöchentlich") a pause with the reason.
 */
export function chooseWeeklySub(
  dom: { id: string; done: boolean }[],
  info: ChallengeInfo['weekly'] | null,
  planned: string | null,
  manual: boolean,
): { sub: string | null; why: string; unsupported?: boolean } {
  const meta = new Map((info?.subs ?? []).map((s) => [s.id, s]));
  const ok = (id: string) => {
    const m = meta.get(id);
    return !m || weeklySupported(m);
  };
  const required = (id: string) => !meta.get(id)?.optional;
  if (planned && dom.some((s) => s.id === planned) && ok(planned))
    return { sub: planned, why: `weekly stage ${planned} (planned, D-078)` };
  const open = dom.find((s) => !s.done && required(s.id) && ok(s.id));
  if (open) return { sub: open.id, why: `weekly stage ${open.id}, first clear (D-078)` };
  const again = dom.find((s) => ok(s.id));
  if (again) return { sub: again.id, why: `weekly stage ${again.id} as a repeat (all required stages done, D-078)` };
  const flags = [...new Set(dom.flatMap((s) => meta.get(s.id)?.flags ?? []))];
  return {
    sub: null,
    unsupported: true,
    why: `weekly ${info?.id ?? ''} not supported (${flags.join(', ') || 'unknown'}) – play it yourself${manual ? '' : ' or choose another challenge'} (D-078)`,
  };
}
