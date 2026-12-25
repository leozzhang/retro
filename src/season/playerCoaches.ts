import { GA, playerCoachId, type Group } from '../data/coaches';
import type { Athlete } from '../data/athletes';
import { athleteName } from '../data/depth';
import { teamById } from '../data/teams';
import { groupOf } from './emphasis';
import { temperament } from './morale';
import type { SeasonState } from './types';
import { gasFor, seasonRng } from './world';

/**
 * Former players who become coaches: at graduation, a senior out of eligibility who wasn't drafted may stay on
 * at his program as a graduate assistant, in his position group's room. Who has a coach's mind: a voice in the
 * room (temperament `lead`), team first (`team`), the starts he made, and his trust in his position coach.
 * At most one a program a year, and only into a GA slot that opened this offseason (the carousel's
 * `refreshGAs` filled it with a generated GA, who never arrives), so the number of GAs, their ratings' level
 * and the carousel are as before. From there he's a GA like any other: he grows, joins the carousel's pools
 * and can climb. His id keeps his athlete id (data/coaches.ts `playerCoachId`), so his bio's playing career
 * is his own and his LETTERMEN plaque says where he coaches now.
 *
 * - `on`: false is the control (no player GAs);
 * - `odds`: the chance a program keeps its best candidate in a year; `min`: the mind score he needs;
 * - `lead`, `team`, `starts` (per start, to `startsCap`), `trust`: the score's weights; `sd` its noise.
 */
export const PLAYER_COACH = {
  on: true,
  odds: 0.35,
  min: 1,
  lead: 1,
  team: 0.5,
  starts: 1 / 30,
  startsCap: 36,
  trust: 0.4,
  sd: 0.25,
};
const P = PLAYER_COACH;

/** His coach's mind: how likely a player is to want to coach, and to be wanted. */
export function mindOf(state: SeasonState, team: string, a: Pick<Athlete, 'id'>): number {
  const t = temperament(a);
  const p = state.teamState[team]?.progress?.[a.id];
  const starts = Math.min(P.startsCap, p?.gs ?? 0);
  return P.lead * t.lead + P.team * (t.team - 1) + P.starts * starts + P.trust * (p?.ct ?? 0);
}

/**
 * At graduation (season/departures.ts): each program may keep one of its undrafted seniors as a GA.
 * `grads` are the seniors leaving with their team; `drafted` the ids the draft took.
 */
export function placePlayerCoaches(state: SeasonState, grads: { a: Athlete; team: string }[], drafted: Set<string>): void {
  if (!P.on) return;
  const user = state.config.userTeamId;
  const byTeam = new Map<string, { a: Athlete; m: number }[]>();
  for (const x of grads) {
    if (drafted.has(x.a.id)) continue;
    const rng = seasonRng(state, 'pcoach', x.a.id);
    const m = mindOf(state, x.team, x.a) + P.sd * (rng() * 2 - 1);
    if (m < P.min) continue;
    const list = byTeam.get(x.team) ?? [];
    list.push({ a: x.a, m });
    byTeam.set(x.team, list);
  }
  for (const [team, list] of byTeam) {
    if (seasonRng(state, 'pcoach', team)() >= P.odds) continue;
    const best = list.sort((x, y) => y.m - x.m)[0];
    const gas = gasFor(state, team);
    // A slot that opened this offseason: a GA who joined this year and has no record yet.
    const slot = gas.findIndex((id) => id.includes(`.${state.year}.ga`) && !state.coaches?.[id] && !state.coachCareers?.[id]);
    if (slot < 0) continue;
    const g: Group = groupOf(best.a.pos);
    const id = playerCoachId(team, g, state.year, GA.slots + slot, best.a.id);
    const ga = [...gas];
    ga[slot] = id;
    (state.teamState[team] ??= {}).ga = ga;
    (state.pcoach ??= {})[best.a.id] = id;
    if (team === user) {
      state.news.push({ week: 0, kind: 'coach', text: `STAFF: ${athleteName(best.a)} (${best.a.pos}) stays on at ${teamById(team).school} as a graduate assistant in the ${g} room`, teams: [team] });
    }
  }
}

/** Where a former player coaches now: his coach id, if he stayed on to coach. */
export const coachOfPlayer = (state: SeasonState, playerId: string): string | undefined => state.pcoach?.[playerId];
