import { isIndependent } from '../data/season/conferences';
import { teamById } from '../data/teams';
import type { SeasonState } from './types';

/**
 * Conferences renamed in EDIT THE LEAGUE (`SeasonState.confRenames`, season/realign.ts): a season on
 * record in an old name is still the same conference. Only data imports, so anything can use it.
 */

/** The name a conference goes by now, from a name it had. */
export function confNow(s: SeasonState, name: string): string {
  let n = name;
  for (let i = 0; i < 20 && s.confRenames?.[n] && s.confRenames[n] !== n; i++) n = s.confRenames[n];
  return n;
}

/** Two conference names, one maybe from before a rename, the same conference. */
export const sameConf = (s: SeasonState, a: string, b: string): boolean => a === b || confNow(s, a) === confNow(s, b);

/**
 * The conference a team played in last season, when it's in a new one now (a move from EDIT THE
 * LEAGUE, or a world file's): the dynasty's own seasons only, so the world's made-up past never
 * reads as news. A rename isn't a move.
 */
export function joinedFrom(s: SeasonState, id: string): string | undefined {
  const last = s.history.filter((h) => h.year < s.year).at(-1)?.teams?.[id]?.conf;
  const now = teamById(id).conference;
  return last && !sameConf(s, last, now) && !isIndependent(now) ? last : undefined;
}
