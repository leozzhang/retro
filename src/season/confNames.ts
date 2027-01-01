import type { SeasonState } from './types';

/**
 * Conferences renamed in EDIT THE LEAGUE (`SeasonState.confRenames`, season/realign.ts): a season on
 * record in an old name is still the same conference. No imports beyond types, so anything can use it.
 */

/** The name a conference goes by now, from a name it had. */
export function confNow(s: SeasonState, name: string): string {
  let n = name;
  for (let i = 0; i < 20 && s.confRenames?.[n] && s.confRenames[n] !== n; i++) n = s.confRenames[n];
  return n;
}

/** Two conference names, one maybe from before a rename, the same conference. */
export const sameConf = (s: SeasonState, a: string, b: string): boolean => a === b || confNow(s, a) === confNow(s, b);
