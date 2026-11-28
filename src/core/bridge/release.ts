/**
 * Whom a newcomer replaces when the team is full (D-055, D-056). Shared by the catch simulation (page world) and
 * the engine's swap plan, so both always mean the same member.
 * - never the carry (the starter): before, ties on level hit the lead, and the lead is usually the carry
 * - the lowest level; on a tie the weaker species (base stat total); on a full tie the member furthest back
 * Returns -1 when nobody but the carry is there.
 */
export function releaseIndex<T extends { level: number }>(
  team: readonly T[],
  isCarry: (m: T) => boolean,
  bst: (m: T) => number | null,
): number {
  let best = -1;
  team.forEach((m, i) => {
    if (isCarry(m)) return;
    if (best < 0) {
      best = i;
      return;
    }
    const b = team[best]!;
    if (m.level !== b.level) {
      if (m.level < b.level) best = i;
      return;
    }
    const sm = bst(m);
    const sb = bst(b);
    if (sm != null && sb != null && sm !== sb) {
      if (sm < sb) best = i;
      return;
    }
    best = i; // full tie: the later member (the lead is the most important slot)
  });
  return best;
}
