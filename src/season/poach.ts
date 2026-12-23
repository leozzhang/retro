import type { Athlete } from '../data/athletes';
import { athleteName, healthy, starters } from '../data/depth';
import { overall, type Position } from '../data/positions';
import { parseWalkOn, STARTERS } from '../data/rosterGen';
import { CALENDAR } from '../data/season/calendar';
import { TEAMS, teamById } from '../data/teams';
import { tell } from './career';
import { expectedWins } from './coach';
import { seniorsLeaving } from './departures';
import { rankIn } from './polls';
import { buildBoard, canSign, offerCap, rankings, signEarly } from './portal';
import { ladderTier, standingOf } from './standing';
import { records } from './standings';
import type { Progress, SeasonState } from './types';
import { squadFor } from './world';

/**
 * Rivals circling (docs/POACHING.md): a program near the top of the ladder having a season well under
 * what it expects is FALLING, and other staffs start calling its young stars and its commits. The
 * reverse of national attention (season/attention.ts): talent leaks from a falling program to its
 * peers and the programs climbing past it. Every team runs the same code; the user's team gets
 * decisions when it's the one falling (season/calls.ts `POACH_CALLS`), and a chance to go after a
 * circled player when it fits (`pursuitFit`, the call A STAR AT <SCHOOL> IS UNHAPPY).
 *
 * - `on`: false turns it all off (nothing falls; the season is as before). `fx`: false keeps the marks
 *   and turns the effects off, the report's control for what circling does to the same players.
 * - Falling: a program at tier `maxTier` or better on the ladder by standing (season/standing.ts
 *   `ladderTier`), after the games of weeks `fromWeek`..`lastWeek`, with `minGames`+ games played and
 *   either `under`+ wins under its expected wins (season/coach.ts `expectedWins`) prorated to the games
 *   played, or `dropLosses`+ losses after starting the season in the AP poll and falling out of it.
 *   Once a season (`TeamState.fall`).
 * - Circled: its FR/SO/JR players, not walk-ons, kickers or punters, healthy: a starter with potential `pot`+, or a backup
 *   within `reach` overall of his position's weakest starter with potential `potHigh`+. At most
 *   `perTeam`, best potential first, each with a suitor (`Progress.po`).
 * - Suitors: schools whose standing is at least his school's less `band` and who need him next year
 *   (`needs`): with their seniors gone and juniors at `leaveOvr`+ gone to the draft, he'd beat their
 *   starter by `needGap`+, or he'd start where a starter is leaving. The best `suitors` by standing
 *   and how much he'd help.
 * - `pull`: a logit on his portal entry this offseason (season/portal.ts `entryOdds`); the coach's
 *   calls add theirs through `Progress.ap`. `head`: interest each suitor has with him when the portal
 *   opens.
 * - `circled`: a logit on decommitting each week for a commit to a falling program (season/recruiting.ts),
 *   for `commitStars`-star recruits and the national top `commitRank`.
 * - The user going after one (`pursuitFit`): weeks `pursueFrom`..`pursueTo`, at most `pursueMax` a
 *   season; `eye` the interest he has with the user when the portal opens for a quiet look and for
 *   reaching out, `eyePull` the push reaching out gives his portal entry, `caught` the odds it goes
 *   public (the coach's word down `word`). With a lead of `lockLead`+ over his next school when the
 *   portal opens, he commits to the user at once if there's room.
 */
export const POACH = {
  on: true,
  fx: true,
  maxTier: 2.0,
  fromWeek: 5,
  lastWeek: 11,
  minGames: 5,
  under: 2.5,
  dropLosses: 4,
  pot: 80,
  potHigh: 85,
  reach: 3,
  perTeam: 3,
  band: 8,
  suitors: 3,
  needGap: 3,
  leaveOvr: 84,
  pull: 1.0,
  head: 0.6,
  circled: 0.6,
  commitStars: 4,
  commitRank: 150,
  pursueFrom: 6,
  pursueTo: 12,
  pursueMax: 1,
  eye: { look: 0.6, reach: 1.4 },
  eyePull: 0.4,
  caught: 0.15,
  word: 0.1,
  lockLead: 0.5,
};

/** The team is falling this season. */
export const fallingNow = (state: SeasonState, team: string): boolean => state.teamState[team]?.fall?.y === state.year;

/** He's circled this season (read through the offseason that follows; the year hasn't turned). */
export const circledNow = (p: Progress | undefined, year: number): boolean => p?.po?.y === year;

/** His pull toward the portal from being circled (the calls' part is `Progress.ap`, read by `attentionPull`). */
export const poachPull = (p: Progress | undefined, year: number): number => (POACH.on && POACH.fx && circledNow(p, year) ? POACH.pull : 0);

/** A commit's weekly decommit logit for his school falling (season/recruiting.ts). */
export function commitPull(state: SeasonState, team: string, stars: number, rank: number): number {
  if (!POACH.on || !POACH.fx || !fallingNow(state, team)) return 0;
  return stars >= POACH.commitStars || rank <= POACH.commitRank ? POACH.circled : 0;
}

/** Why a program is falling this week, or undefined. */
export function fallReason(state: SeasonState, team: string): 'pace' | 'poll' | undefined {
  if (ladderTier(standingOf(state, team)) > POACH.maxTier) return undefined;
  const r = records(state).get(team);
  if (!r) return undefined;
  const g = state.games.filter((x) => x.result && (x.kind === 'conf' || x.kind === 'nonconf') && (x.home === team || x.away === team)).length;
  if (g < POACH.minGames) return undefined;
  if ((expectedWins(team, state) * g) / CALENDAR.games - r.w >= POACH.under) return 'pace';
  const ap = state.polls.filter((p) => p.kind === 'ap');
  if (r.l >= POACH.dropLosses && ap.length >= 2 && rankIn(ap[0], team) > 0 && rankIn(ap.at(-1), team) === 0) return 'poll';
  return undefined;
}

/** Per step: each team's squad, its players leaving after the season, and next year's starter bar by position. */
class NextYear {
  private teams = new Map<string, { byPos: Map<Position, Athlete[]>; leaving: Set<string>; start: Set<string> }>();
  constructor(private state: SeasonState) {}
  private of(team: string) {
    let t = this.teams.get(team);
    if (t) return t;
    const sq = squadFor(this.state, team);
    const leaving = new Set(seniorsLeaving(this.state, team).map((a) => a.id));
    for (const a of sq.athletes) if (a.year === 'JR' && overall(a.r, a.pos) >= POACH.leaveOvr) leaving.add(a.id);
    const byPos = new Map<Position, Athlete[]>();
    for (const a of sq.athletes) {
      let xs = byPos.get(a.pos);
      if (!xs) byPos.set(a.pos, (xs = []));
      xs.push(a);
    }
    for (const xs of byPos.values()) xs.sort((a, b) => overall(b.r, b.pos) - overall(a.r, a.pos));
    t = { byPos, leaving, start: new Set(Object.values(starters(sq)).map((a) => a.id)) };
    this.teams.set(team, t);
    return t;
  }
  /** Next year's weakest starter at `pos` once the leavers are gone (0 when there aren't enough). */
  bar(team: string, pos: Position): number {
    const t = this.of(team);
    const xs = (t.byPos.get(pos) ?? []).filter((a) => !t.leaving.has(a.id));
    const k = STARTERS[pos] ?? 1;
    return xs.length >= k ? overall(xs[k - 1].r, xs[k - 1].pos) : 0;
  }
  /** A starter at `pos` is leaving after the season. */
  starterLeaving(team: string, pos: Position): boolean {
    const t = this.of(team);
    return (t.byPos.get(pos) ?? []).some((a) => t.start.has(a.id) && t.leaving.has(a.id));
  }
  /** How much he'd help `team` next year (his overall over its bar), or undefined when it doesn't need him. */
  need(team: string, pos: Position, ovr: number): number | undefined {
    const gap = ovr - this.bar(team, pos);
    return gap >= POACH.needGap || (gap >= 0 && this.starterLeaving(team, pos)) ? gap : undefined;
  }
}

/** The schools that would come for him: close enough in standing and needing him next year, best first. */
function suitorsFor(state: SeasonState, ny: NextYear, team: string, pos: Position, ovr: number): string[] {
  const floor = standingOf(state, team) - POACH.band;
  const out: { t: string; v: number }[] = [];
  for (const t of TEAMS) {
    if (t.id === team) continue;
    const s = standingOf(state, t.id);
    if (s < floor) continue;
    const gap = ny.need(t.id, pos, ovr);
    if (gap !== undefined) out.push({ t: t.id, v: s + 2 * gap });
  }
  return out.sort((a, b) => b.v - a.v || (a.t < b.t ? -1 : 1)).slice(0, POACH.suitors).map((x) => x.t);
}

export interface PoachEvent {
  team: string;
  reason: 'pace' | 'poll';
  /** The players circled, with the schools calling. */
  circled: { athlete: Athlete; by: string[] }[];
}

/** His place among a falling program's players worth calling: a high-ceiling starter or a backup on his heels. */
function worthCalling(a: Athlete, start: boolean, weakest: number): boolean {
  if (a.year === 'SR' || a.pos === 'K' || a.pos === 'P' || parseWalkOn(a.id) || !healthy(a)) return false;
  if (start) return a.potential >= POACH.pot;
  return a.potential >= POACH.potHigh && weakest - overall(a.r, a.pos) <= POACH.reach;
}

/**
 * The week's falling programs, after the games and the poll (season/season.ts): each gets its circled
 * players and their suitors, once a season. No randomness: it's what the world can see.
 */
export function poachStep(state: SeasonState, week: number): PoachEvent[] {
  if (!POACH.on || state.phase !== 'regular' || week < POACH.fromWeek || week > POACH.lastWeek) return [];
  const out: PoachEvent[] = [];
  let ny: NextYear | undefined;
  for (const t of TEAMS) {
    if (fallingNow(state, t.id)) continue;
    const reason = fallReason(state, t.id);
    if (!reason) continue;
    ny ??= new NextYear(state);
    const ts = (state.teamState[t.id] ??= {});
    ts.fall = { y: state.year, w: week };
    out.push({ team: t.id, reason, circled: circle(state, ny, t.id, week) });
  }
  return out;
}

/** Mark a falling program's circled players (`Progress.po`) and tell their careers. */
export function circle(state: SeasonState, ny: NextYear | undefined, team: string, week: number): PoachEvent['circled'] {
  ny ??= new NextYear(state);
  const sq = squadFor(state, team);
  const st = starters(sq);
  const start = new Set(Object.values(st).map((a) => a.id));
  const weakest = new Map<Position, number>();
  for (const a of Object.values(st)) weakest.set(a.pos, Math.min(weakest.get(a.pos) ?? 99, overall(a.r, a.pos)));
  const cands = sq.athletes
    .filter((a) => weakest.has(a.pos) && worthCalling(a, start.has(a.id), weakest.get(a.pos)!))
    .sort((a, b) => b.potential - a.potential || (a.id < b.id ? -1 : 1));
  const ts = (state.teamState[team] ??= {});
  const out: PoachEvent['circled'] = [];
  for (const a of cands) {
    if (out.length >= POACH.perTeam) break;
    const by = suitorsFor(state, ny, team, a.pos, overall(a.r, a.pos));
    if (!by.length) continue;
    const p = ((ts.progress ??= {})[a.id] ??= { xp: 0, lvl: 0, d: {} });
    p.po = { y: state.year, w: week, by };
    tell(state, a.id, { week, team, kind: 'poach', text: `Other staffs calling: ${by.map((x) => teamById(x).school).join(', ')}` });
    out.push({ athlete: a, by });
  }
  return out;
}

/** The news line for a falling program. */
export function poachNews(e: PoachEvent): string {
  const t = teamById(e.team);
  const why = e.reason === 'pace' ? 'A SEASON WELL UNDER EXPECTATIONS' : 'A FALL OUT OF THE POLL';
  const who = e.circled.slice(0, 2).map((c) => `${athleteName(c.athlete).toUpperCase()} (${c.athlete.pos})`).join(' AND ');
  return `RIVALS CIRCLING: ${why} AT ${t.school.toUpperCase()} HAS OTHER STAFFS CALLING${who ? ` ${who}` : ' ITS YOUNG STARS'}`;
}

/**
 * The user going after a circled player at another program: the best one whose school isn't above the
 * user's standing by more than `band`, whom the user needs next year, and who'd start. Undefined when
 * nothing fits.
 */
export function pursuitFit(state: SeasonState, ny?: NextYear): { team: string; athlete: Athlete; gap: number } | undefined {
  const user = state.config.userTeamId;
  const mine = standingOf(state, user);
  ny ??= new NextYear(state);
  let best: { team: string; athlete: Athlete; gap: number } | undefined;
  for (const t of TEAMS) {
    if (t.id === user || !fallingNow(state, t.id)) continue;
    if (mine < standingOf(state, t.id) - POACH.band) continue;
    const prog = state.teamState[t.id]?.progress ?? {};
    for (const a of squadFor(state, t.id).athletes) {
      if (!circledNow(prog[a.id], state.year) || !healthy(a)) continue;
      const gap = ny.need(user, a.pos, overall(a.r, a.pos));
      if (gap === undefined) continue;
      if (!best || gap > best.gap || (gap === best.gap && a.potential > best.athlete.potential)) best = { team: t.id, athlete: a, gap };
    }
  }
  return best;
}

export { NextYear };

/**
 * The portal opens (season/offseason.ts, after the entries roll): each circled entrant's suitors start
 * with `head` interest, the user's eye with its own; and one the user reached out to with a clear lead
 * commits to the user at once when there's room ("he had made up his mind").
 */
export function poachPortal(state: SeasonState): string | undefined {
  const portal = state.portal;
  if (!POACH.on || !POACH.fx || !portal) return undefined;
  const user = state.config.userTeamId;
  for (const e of portal.entrants) {
    const p = state.teamState[e.from]?.progress?.[e.id];
    if (!circledNow(p, state.year)) continue;
    const m = (portal.interest[e.id] ??= {});
    for (const t of p!.po!.by) if (t !== user) m[t] = (m[t] ?? 0) + POACH.head;
  }
  const eye = state.teamState[user]?.eye;
  if (!eye || eye.y !== state.year) return undefined;
  const e = portal.entrants.find((x) => x.id === eye.id && !x.out);
  if (!e) return undefined;
  const m = (portal.interest[e.id] ??= {});
  m[user] = (m[user] ?? 0) + eye.v;
  if (!eye.r) return undefined;
  const board = buildBoard(state);
  const rk = rankings(state, board, e.id);
  const at = rk.findIndex((x) => x.team === user);
  if (at !== 0) return undefined;
  const lead = rk[0].v - (rk[1]?.v ?? 0);
  if (lead < POACH.lockLead || !canSign(board, user, e.pos) || offerCap(board, user) <= (portal.offers[user]?.length ?? 0)) return undefined;
  signEarly(state, e.id, user);
  return e.id;
}
