import type { SeasonState, TeamState } from './types';

/**
 * What the sim reads of the coach's calls (season/calls.ts), kept apart so morale, progression,
 * injuries and the squad can read them without importing the calls themselves.
 */

/** The team's mood from calls now, faded by games since (season/morale.ts `teamMood` reads it). */
export function callMood(ts: TeamState | undefined, fade: number): number {
  const cm = ts?.cm;
  if (!cm) return 0;
  return cm.v * fade ** Math.max(0, (ts?.gp ?? 0) - cm.g);
}

/** Practice XP from calls in week `week`, for one player (season/progression.ts). */
export function callXp(ts: TeamState, p: { cx?: { w: number; v: number } } | undefined, week: number): number {
  return (ts.cw?.w === week ? ts.cw.xp ?? 1 : 1) * (p?.cx?.w === week ? p.cx.v : 1);
}

/** The injury risk multiplier from calls in week `week` (season/injuries.ts). */
export function callHurt(ts: TeamState | undefined, week: number): number {
  return ts?.cw?.w === week ? ts.cw.hurt ?? 1 : 1;
}

/** He sits this week by a call: a suspension, a rest, an academic hold. */
export function callSits(state: Pick<SeasonState, 'year' | 'week'>, p: { sus?: number } | undefined): boolean {
  return !!p?.sus && p.sus === state.year * 100 + state.week;
}
