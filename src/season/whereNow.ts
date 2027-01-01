import { COACH_ROLES } from '../data/coaches';
import { prospect } from '../data/recruits';
import { TEAMS } from '../data/teams';
import { careerOf } from './career';
import type { SeasonState } from './types';
import { gasFor, headCoachFor, squadFor, staffFor } from './world';

/**
 * Where a person is now, for the links that open his page (render/links.ts): a player on a roster, a
 * former player of the user's on his plaque, a coach on the staff he's on. Undefined: no page anywhere.
 * Display only.
 */

const onSquad = (s: SeasonState, team: string, id: string) => squadFor(s, team).athletes.some((a) => a.id === id);

/**
 * The team whose page a player opens on: `team` when he's on its roster, the user's when he's one of the
 * user's former players (his ALUMNI plaque), the school he's on now after a transfer; a HS recruit still
 * in the class keeps `team` (the recruiting page takes him). Undefined for a player who's left the game's rosters.
 */
export function playerNow(s: SeasonState, id: string, team?: string): string | undefined {
  if (team && onSquad(s, team, id)) return team;
  const user = s.config.userTeamId;
  if (s.alumni?.[id]?.exit) return user;
  const c = careerOf(s, id);
  const tries = [...(c?.story ?? []).filter((e) => e.kind === 'transfer').map((e) => e.team).reverse(), ...(c?.seasons ?? []).map((r) => r.team).reverse()];
  for (const t of new Set(tries)) if (t !== team && onSquad(s, t, id)) return t;
  // A HS recruit still in the class (a former one who enrolled has a roster, or none).
  if (s.recruiting && !c?.seasons.length && prospect(id)) return team ?? user;
  return undefined;
}

const homeCache = new WeakMap<SeasonState, { key: string; at: Map<string, string> }>();

/** The program a coach is on now (head coach, assistant or GA), or undefined: no STAFF page to open. */
export function coachHome(s: SeasonState, id: string): string | undefined {
  const key = `${s.year}:${s.phase}:${s.offseason?.stage}:${s.offseason?.round}:${s.carousel?.moved.length ?? 0}:${s.carousel?.open.length ?? 0}`;
  let hit = homeCache.get(s);
  if (hit?.key !== key) {
    const at = new Map<string, string>();
    const open = new Set(s.carousel?.open ?? []);
    for (const t of TEAMS) {
      if (!open.has(`${t.id}:HC`)) at.set(headCoachFor(s, t.id).id, t.id);
      const staff = staffFor(s, t.id);
      for (const r of COACH_ROLES) if (!open.has(`${t.id}:${r}`)) at.set(staff[r].id, t.id);
      for (const ga of gasFor(s, t.id)) at.set(ga, t.id);
    }
    homeCache.set(s, (hit = { key, at }));
  }
  return hit.at.get(id);
}
