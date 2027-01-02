import type { Athlete } from '../data/athletes';
import { athleteName, positionOrder, starters, healthy, type Squad } from '../data/depth';
import type { Position } from '../data/positions';
import { TEAMS } from '../data/teams';
import type { Rng } from '../engine/math';
import { tell } from './career';
import { DEPARTURES } from './departures';
import { denyRedshirtMorale, moraleOf } from './morale';
import type { Progress, RedshirtAsk, SeasonState, TeamState } from './types';
import { seasonRng, squadFor } from './world';

/**
 * Redshirts the players ask for (docs/RECRUITING.md, "Redshirts"). During the regular season a player
 * with his redshirt unused and 4 games or fewer may ask to sit out the rest of the year: mostly
 * freshmen buried on the depth chart, now and then an unhappy upperclassman saving the year. Granted,
 * he's off the field until the offseason (`Athlete.sitting`, season/world.ts) and works on the scout
 * team (`PROGRESSION.redshirtXp`); the year doesn't count toward his class. Told no, he takes it like
 * a benching (`MORALE.rsDeniedHit`). CPU staffs answer at once (`staffAnswer`); the user's requests
 * wait for him on their own screen after the Week Wrap (render/redshirtScreen.ts), and any still
 * open when the next week runs are granted. A freshman, sophomore or junior who never asks and plays 4 games
 * or fewer still takes the redshirt at season's end (season/departures.ts); a senior who never asks
 * moves on.
 *
 * Tuning, a logit per eligible player per week:
 * - `base`, plus `fresh` for a true freshman.
 * - `buried` per spot below his position's starters (up to `buriedCap` spots); `twoDeep` off a backup
 *   in the two-deep, who's a snap from playing.
 * - `stars`: off a freshman per star over 3 (a blue-chipper expects to play).
 * - `unhappy` per point of morale under 0, an upperclassman saving the year.
 * - `deadline`: at 4 games played, his last chance.
 * - `fromWeek`: the first week anyone asks (after a game, he knows where he stands).
 * - Staff: deny anyone in his position's two-deep, or who would leave it under `floor` healthy bodies
 *   for each starter.
 */
export const REDSHIRT = {
  base: -6.3,
  fresh: 2.4,
  twoDeep: 1.5,
  buried: 0.6,
  buriedCap: 4,
  stars: 0.9,
  unhappy: 3,
  deadline: 1,
  fromWeek: 2,
  floor: 2,
};

/** Where he stands at his position: his place (1 the first), and how many start there. */
function standing(squad: Squad, a: Athlete, order: Map<Position, Athlete[]>, starting: Map<Position, number>): { depth: number; start: number } {
  let list = order.get(a.pos);
  if (!list) order.set(a.pos, (list = positionOrder(squad, a.pos).filter(healthy)));
  const i = list.findIndex((x) => x.id === a.id);
  return { depth: (i < 0 ? list.length : i) + 1, start: Math.max(1, starting.get(a.pos) ?? 1) };
}

/** His redshirt is his to ask for this week. */
export function canAsk(state: SeasonState, a: Athlete, p: Progress | undefined): boolean {
  return !a.redshirt && p?.rs === undefined && p?.rq !== state.year && (p?.gp ?? 0) <= DEPARTURES.redshirtGames && healthy(a);
}

/** The odds he asks this week. */
export function askOdds(a: Athlete, p: Progress | undefined, depth: number, start: number, mood: number): number {
  const R = REDSHIRT;
  const fresh = a.year === 'FR';
  let z = R.base + (fresh ? R.fresh : 0) + R.buried * Math.min(R.buriedCap, Math.max(0, depth - start));
  if (depth <= 2 * start) z -= R.twoDeep;
  if (fresh) z -= R.stars * Math.max(0, a.stars - 3);
  else z += R.unhappy * Math.max(0, -mood);
  if ((p?.gp ?? 0) === DEPARTURES.redshirtGames) z += R.deadline;
  return 1 / (1 + Math.exp(-z));
}

/** The staff's answer: no for a player in his position's two-deep, or one the position can't spare. */
export function staffAnswer(ask: Pick<RedshirtAsk, 'depth'>, start: number, healthyAtPos: number): boolean {
  return ask.depth > 2 * start && healthyAtPos - 1 >= REDSHIRT.floor * start;
}

/**
 * This week's requests on one team, from `rng`: each eligible non-starter asks at his odds. Returns
 * the asks, each with his place on the chart; marks each asker's season (`rq`).
 */
export function rollAsks(state: SeasonState, ts: TeamState, squad: Squad, rng: Rng): RedshirtAsk[] {
  const lineup = starters(squad);
  const starting = new Map<Position, number>();
  for (const a of Object.values(lineup)) starting.set(a.pos, (starting.get(a.pos) ?? 0) + 1);
  const onField = new Set(Object.values(lineup).map((a) => a.id));
  const order = new Map<Position, Athlete[]>();
  const prog = (ts.progress ??= {});
  const out: RedshirtAsk[] = [];
  for (const a of squad.athletes) {
    const roll = rng();
    if (onField.has(a.id) || !canAsk(state, a, prog[a.id])) continue;
    const { depth, start } = standing(squad, a, order, starting);
    if (roll >= askOdds(a, prog[a.id], depth, start, moraleOf(ts, a))) continue;
    (prog[a.id] ??= { xp: 0, lvl: 0, d: {} }).rq = state.year;
    out.push({ id: a.id, week: state.week, depth });
  }
  return out;
}

/** A request answered: granted, he sits from now to the offseason; denied, it stings. */
export function settleAsk(state: SeasonState, team: string, ask: RedshirtAsk, grant: boolean): void {
  const ts = (state.teamState[team] ??= {});
  const p = ((ts.progress ??= {})[ask.id] ??= { xp: 0, lvl: 0, d: {} });
  const a = squadFor(state, team).athletes.find((x) => x.id === ask.id);
  if (!a) return;
  if (!grant) {
    denyRedshirtMorale(p, a);
    return;
  }
  // The user's asks wait a week for his answer: a game played in between can take him past the limit.
  if ((p.gp ?? 0) > DEPARTURES.redshirtGames) return;
  p.rs = state.year;
  p.rsw = state.week;
  if (ts.pin?.id === ask.id) delete ts.pin;
  tell(state, ask.id, { team, kind: 'redshirt', text: `Elects to redshirt in week ${state.week}` });
  if (team === state.config.userTeamId) {
    state.news.push({ week: state.week, kind: 'progress', teams: [team], text: `REDSHIRT: ${athleteName(a)} (${a.pos}) sits out the rest of the season` });
  }
}

/** The staff's answer to one of a team's requests, from the roster as it stands. */
function staffSays(state: SeasonState, team: string, ask: RedshirtAsk): boolean {
  const squad = squadFor(state, team);
  const a = squad.athletes.find((x) => x.id === ask.id);
  if (!a) return false;
  const start = Object.values(starters(squad)).filter((x) => x.pos === a.pos).length || 1;
  const bodies = squad.athletes.filter((x) => x.pos === a.pos && healthy(x)).length;
  return staffAnswer(ask, start, bodies);
}

/** The user answers this week's requests: everyone granted but `deny`. */
export function answerRedshirts(state: SeasonState, deny: ReadonlySet<string>): void {
  const user = state.config.userTeamId;
  const ts = state.teamState[user];
  const asks = ts?.rsAsk ?? [];
  if (!ts || !asks.length) return;
  delete ts.rsAsk;
  for (const ask of asks) settleAsk(state, user, ask, !deny.has(ask.id));
}

/** The user's requests waiting on him. */
export function pendingAsks(state: SeasonState): RedshirtAsk[] {
  return state.teamState[state.config.userTeamId]?.rsAsk ?? [];
}

/**
 * The week's redshirt step (season/season.ts): the user's requests left unanswered from last week are
 * granted, then, in the regular season from `fromWeek`, every team's players may ask. CPU staffs answer at once;
 * the user's wait in `TeamState.rsAsk`.
 */
export function redshirtWeek(state: SeasonState, week: number): RedshirtAsk[] {
  const user = state.config.userTeamId;
  const uts = state.teamState[user];
  if (uts?.rsAsk?.length) answerRedshirts(state, new Set());
  if (state.phase !== 'regular' || week < REDSHIRT.fromWeek) return [];
  let mine: RedshirtAsk[] = [];
  for (const t of TEAMS) {
    const ts = (state.teamState[t.id] ??= {});
    const asks = rollAsks(state, ts, squadFor(state, t.id), seasonRng(state, 'redshirt', t.id, week));
    if (!asks.length) continue;
    if (t.id === user) {
      mine = asks;
      ts.rsAsk = asks;
      continue;
    }
    for (const ask of asks) settleAsk(state, t.id, ask, staffSays(state, t.id, ask));
  }
  return mine;
}

/** His place on the chart as the request card reads it: "4TH QB". */
export function depthLabel(depth: number, pos: string): string {
  const th = depth % 100 >= 11 && depth % 100 <= 13 ? 'TH' : (['TH', 'ST', 'ND', 'RD'][depth % 10] ?? 'TH');
  return `${depth}${th} ${pos}`;
}
