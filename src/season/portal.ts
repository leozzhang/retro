import { makeupScore, PLAN, planOf, staffTime, traitFor, traitScore } from './recruitPlan';
import { worldCache } from '../world/registry';
import { credPortal, makePromise, portalPull, offseasonHonest, promiseBlock, retentionAsk, retentionHold } from './meetings';
import { CULTURE, fitScore, simCulture, transferLean, type Culture } from './culture';
import { standingOf as programStanding } from './standing';
import { attentionOf, attentionPull, haloPicks } from './attention';
import { blendPicks, chairsByYear, coachesOf, coachPicks, ROOM } from './roomCredit';
import { poachPull } from './poach';
import type { Athlete } from '../data/athletes';
import { headRecruit } from './coaching';
import { bondOf, REACT, repOf } from './carousel';
import { COORD, coordBond, coordView, portalCoordTerm, SIDE_OF, type CoordView } from './coordDraw';
import { anyCoach, COACH_ROLES, coachName, GROUPS, type AnyRole, type Group } from '../data/coaches';
import { athleteName, generatedAthlete, originTeam } from '../data/depth';
import { REGION, TEAM_STATE } from '../data/fbs/geo';
import { overall, overallRaw, POSITIONS, type Position } from '../data/positions';
import { prospect } from '../data/recruits';
import { COMPOSITION, freshmanId, joinYear, parseWalkOn, pickJersey, prestigeIn, STARTERS } from '../data/rosterGen';
import { TEAMS, teamById } from '../data/teams';
import { clamp, gauss, hashString, mulberry32 } from '../engine/math';
import { careerOf, tell } from './career';
import { CONFIDENCE } from './confidence';
import { groupOf } from './emphasis';
import { moraleOf, temperament, type Temperament } from './morale';
import { latestPoll, rankIn } from './polls';
import { heldSpots, portalHold, releaseCommit, WHY } from './recruiting';
import type { LeavingEntry, NewsItem, PortalEntrant, PortalReason, PortalState, PortalWhy, Progress, PromiseKind, SeasonState, TeamState } from './types';
import { baseRoster, headCoachFor, seasonRng, squadFor, staffFor } from './world';

/**
 * The transfer portal, the first offseason system (docs/PORTAL.md). No currency: a school's pull is
 * its reputation, the chance to play, its development record and closeness to home, weighed by each
 * player's hidden motives. The same comparison decides who enters and where he goes. Every team runs
 * the same functions; the user's staff runs the user's side too, and the user is the head coach on top of
 * it (his offers, calls, visits, priorities and passes: `PortalState.hc`, `focus`, `drop`).
 *
 * Rounds: 0 is the leaving list (the user meets players before anyone enters); advancing it rolls the
 * entries and the position coaches work the board. Rounds 1 to 3 are the head coaches': offers, calls
 * and visits, then each player decides. After round 2 the unplaced go home or leave FBS, and
 * walk-ons refill short rosters (a placeholder until graduation and HS recruiting).
 */

/**
 * Portal tuning.
 * - `ptScale`: overall points per logistic unit of the playing-time factor around the starting bar.
 * - `crackPt`: the PT factor at which a school counts toward his market; `marketPct` the market's percentile.
 * - `win`: this season, the last `history` seasons and the brand (the program's standing, season/standing.ts).
 *   `lossAversion`: a step down from his current program's WIN counts this much extra. `stage`: a step up
 *   counts this much extra for a player who'd make the bigger program's two-deep (the exposure, the
 *   NFL eyes; a Group of 5 star's pull up). `stageWin`: the step that opens his market to such schools.
 * - `signShare`: the share of the players a school lost to the portal it can replace from it, on top of
 *   the spots its class held back (`portalHold`, season/recruiting.ts). National signing day, after the
 *   portal, fills the rest (docs/PORTAL.md).
 * - `dev`: the position coach's teach, the program's development record, and its NFL pipeline at his
 *   position group (`nfl`: picks in the last `drafts` drafts, this offseason's included, weighted by round
 *   `first`/`day2`/`late`, `perPick` a weighted pick a draft).
 * - `hunt`: a CPU staff that lost a starter at least `gap` better than its best left at the position
 *   (HS commits still to join counted at the services' read) hunts it: its would-be starters come first,
 *   reach deeper on their lists, and take `offers` more there.
 * - `entry`: the logistic on entering. `k` per point of market over stay; `morale`, `loyal` (the team
 *   trait), `again` (already transferred), `broken` (a broken promise), and class.
 * - `considering`/`leaningOut`: entry odds for the user's leaving list and its LEANING OUT tag.
 * - `meet`, `promise`: the leaving list's meetings and promises (old saves: promises once made with an
 *   offer, judged the same way); `kept`/`broken` the morale they leave, `startShare`/`snapsShare` the
 *   share of games he must start for it to be kept.
 * - `coach`, `call`, `visit`: interest per action (scaled by the school's appeal; the coach's by his
 *   `recruit` too). `coachTargets` per position coach a round; `headCoach` the head coach's recruit's share of a position coach's pull; `calls`/`visits` per head coach a round.
 * - `threshold`: the score a player needs to sign in the rounds before the last, raised by `thrOvr` per 5
 *   overall over 75 and `thrOffers` per extra offer; `floor` in the last round (`LAST_ROUND`).
 * - `depthCut`: a depth signing (not a would-be starter) needs the school in his top this-many, where a
 *   starter needs his top six. `depthGap`: where a chart is short of a full two-deep (or three-deep), the
 *   bar is its worst player there less this many, so a thin position never takes just anyone.
 */
export const PORTAL = {
  rosterMax: 85,
  origin: { win: 0.5, dev: 0.15 },
  lossAversion: 2,
  stage: 1,
  stageWin: 0.1,
  signShare: 1,
  ptScale: 2.5,
  crackPt: 0.5,
  marketPct: 0.85,
  marketMin: 3,
  win: { season: 0.45, recent: 0.3, brand: 0.25, history: 2 },
  dev: { teach: 0.45, record: 0.3, nfl: 0.25 },
  nfl: { drafts: 3, first: 2, day2: 1, late: 0.5, perPick: 0.5 },
  hunt: { gap: 5, offers: 1 },
  home: { state: 1, region: 0.6, away: 0.2 },
  roomW: 0.05,
  securityW: 0.05,
  entry: { base: -2.4, k: 5, morale: -1.5, loyal: -1.2, again: -1.0, broken: 1.2, cls: { FR: 0, SO: 0.2, JR: 0.1, SR: -0.3 } },
  considering: 0.2,
  leaningOut: 0.5,
  meet: { n: 4, base: 0.55, loyal: 0.5, gap: 1.5, lift: 1.5, reason: { buried: -0.15, contender: 0, home: -0.1, develop: 0, morale: 0.05, coach: 0 } as Record<PortalReason, number> },
  promise: { start: 2.5, snaps: 1.5, kept: 0.15, broken: 0.4, startShare: 0.6, snapsShare: 0.2 },
  freshStart: 0.15,
  returnHit: 0.25,
  coachTargets: 4,
  headCoach: 0.5,
  coach: 0.12,
  call: 0.05,
  visit: 0.15,
  calls: 8,
  visits: 4,
  overOffer: 3,
  focus: 2,
  familiar: 0.05,
  /**
   * A school whose position coach coached him before, at any stop: `coached` in appeal, times `fade` a
   * season since, `project` times more if he was that coach's project. Not his own school, and not when
   * he's already following that coach this offseason.
   */
  coached: { v: 0.12, fade: 0.75, project: 2 },
  /**
   * Following a coach (`formerPull`): a coach who coached him at the school he's leaving, now on another
   * school's staff, puts that school on his list. `by` the most it adds to appeal by the chair the coach
   * held over him there (his position coach, his side's coordinator, the head coach), times his bond with
   * that coach (0..1: seasons together, and for a coordinator what he gained under him), times the coach's
   * reputation (`rep`: 1 at `mid`, `per` points a step, within `min`..`max`), times `fade` a season since
   * they were together. Two coaches stack: the best plus `stack` times the next. `on` false is the old
   * pull: `REACT.follow` times the bond for the one coach whose leaving hit him hardest.
   */
  follow: { on: true, by: { group: 0.5, coord: 0.35, head: 0.3 }, rep: { mid: 64, per: 32, min: 0.4, max: 1.6 }, fade: 0.6, stack: 0.4 },
  threshold: [0.75, 0.6],
  thrOvr: 0.05,
  thrOffers: 0.04,
  floor: 0.25,
  depthCut: 10,
  depthGap: 4,
  /** CPU staffs: at-risk starters they meet, and offers per position beyond the first. */
  cpuMeets: 4,
  posOffers: 2,
  /** What one of the user's head-coach offers counts for in his staff's position counts when he isn't leading the race. */
  longShot: 0.35,
};

/** The head coaches' rounds: advancing the last one closes the portal (its results show as round `LAST_ROUND + 1`). */
export const LAST_ROUND = 3;

/** The score he needs to sign this round: high early (he waits for more), the floor in the last. */
export function signBar(round: number, ovr: number, offers: number): number {
  if (round >= LAST_ROUND) return PORTAL.floor;
  return PORTAL.threshold[round - 1] + (PORTAL.thrOvr * (ovr - 75)) / 5 + PORTAL.thrOffers * Math.max(0, offers - 1);
}

/** The fewest players a roster keeps at each position, so every slot stays playable. */
export const MIN_COUNT: Record<Position, number> = {
  QB: 2, HB: 2, FB: 1, WR: 4, TE: 2, OT: 3, OG: 3, C: 2, DE: 3, DT: 3, OLB: 2, MLB: 2, CB: 4, FS: 1, SS: 1, K: 1, P: 1,
};

export type Motive = 'PT' | 'WIN' | 'DEV' | 'HOME';
export const MOTIVES: Motive[] = ['PT', 'WIN', 'DEV', 'HOME'];
export const MOTIVE_LABEL: Record<Motive, string> = { PT: 'PLAYING TIME', WIN: 'A CONTENDER', DEV: 'DEVELOPMENT', HOME: 'CLOSE TO HOME' };
export const REASON_LABEL: Record<PortalReason, string> = {
  buried: 'BURIED ON THE DEPTH CHART', contender: 'WANTS A CONTENDER', home: 'CLOSER TO HOME', develop: 'WANTS TO DEVELOP', morale: 'UNHAPPY HERE',
  coach: 'HIS COACH LEFT',
};
const MOTIVE_REASON: Record<Motive, PortalReason> = { PT: 'buried', WIN: 'contender', DEV: 'develop', HOME: 'home' };

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const motiveCache = worldCache(new Map<string, Record<Motive, number>>());

/**
 * What he wants from a school, weights summing to 1. Hidden and drawn from his id, never stored, like
 * his temperament: PT runs with his pride, WIN with how much the team's results move him. Where he
 * signed out of high school says something too: a power program's recruit chose a contender and the
 * NFL path (`origin`), a smaller program's chose a place to play.
 */
export function motives(a: Pick<Athlete, 'id'>): Record<Motive, number> {
  let m = motiveCache.get(a.id);
  if (m) return m;
  // An HS recruit wants what he wanted as a recruit.
  const w = prospect(a.id)?.m.wants;
  if (w) {
    const sum = w.PT + w.WIN + w.DEV + w.HOME;
    m = { PT: w.PT / sum, WIN: w.WIN / sum, DEV: w.DEV / sum, HOME: w.HOME / sum };
    motiveCache.set(a.id, m);
    return m;
  }
  const t = temperament(a);
  const rng = mulberry32(hashString(`portal:${a.id}`));
  const o = originTeam(a.id);
  const lean = o ? (3 - teamById(o).profile.tier) / 2 : 0;
  const raw: Record<Motive, number> = {
    PT: Math.max(0.1, 1 + (t.pride - 1) + 0.35 * gauss(rng)),
    WIN: Math.max(0.1, 0.8 + 0.8 * (t.team - 1) + PORTAL.origin.win * lean + 0.35 * gauss(rng)),
    DEV: Math.max(0.1, 0.6 + PORTAL.origin.dev * lean + 0.3 * gauss(rng)),
    HOME: Math.max(0.05, 0.45 + 0.3 * gauss(rng)),
  };
  const sum = raw.PT + raw.WIN + raw.DEV + raw.HOME;
  m = { PT: raw.PT / sum, WIN: raw.WIN / sum, DEV: raw.DEV / sum, HOME: raw.HOME / sum };
  motiveCache.set(a.id, m);
  return m;
}

/** His two biggest wants, biggest first. */
export function topMotives(a: Pick<Athlete, 'id'>): Motive[] {
  const m = motives(a);
  return [...MOTIVES].sort((x, y) => m[y] - m[x]).slice(0, 2);
}

/** One school as the portal sees it this round. */
export interface School {
  id: string;
  home: string;
  win: number;
  dev: Record<Group, number>;
  /** The NFL pipeline at each position group, 0..1 (part of `dev`, shown on the board's card). */
  nfl: Record<Group, number>;
  /** The room's mood and the coach's security, as small terms. */
  room: number;
  extra: number;
  /** Overalls at each position, best first: the roster without his players still in the portal. */
  chart: Map<Position, number[]>;
  count: Map<Position, number>;
  size: number;
  /** Players who left it for the portal, who left it in departures (graduated or declared), and transfers it has signed. */
  left: number;
  gone: number;
  signed: number;
  /** HS commits still to join, each holding a roster spot, and the spots its class held back for the portal. */
  held: number;
  hold: number;
  /** Its culture as the sim reads it (season/culture.ts `simCulture`). */
  cu: Culture;
  /** Its coordinators as transfers see them (season/coordDraw.ts). */
  cv?: CoordView;
}

export interface Board {
  schools: Map<string, School>;
  /** Everyone on a roster, by id: where he is (entrants still at the school they left) and his overall. */
  players: Map<string, { a: Athlete; team: string; ovr: number }>;
}

/** A season's standing, 0..1: half the final AP rank, half the win share. */
function standingOf(rank: number, wp: number): number {
  return 0.5 * (rank ? (26 - rank) / 25 : 0) + 0.5 * clamp((wp - 0.25) / 0.65, 0, 1);
}

function winShares(state: SeasonState): Map<string, number> {
  const w = new Map<string, [number, number]>();
  for (const g of state.games) {
    if (!g.result) continue;
    const homeWon = g.result.home > g.result.away;
    for (const [id, won] of [[g.home, homeWon], [g.away, !homeWon]] as const) {
      const x = w.get(id) ?? [0, 0];
      x[0] += won ? 1 : 0;
      x[1]++;
      w.set(id, x);
    }
  }
  return new Map([...w].map(([id, [a, b]]) => [id, a / b]));
}

/** WIN: this season's finish, the last seasons' from history, and a slow brand from prestige and titles. */
function winFactor(state: SeasonState, id: string, wp: number): number {
  const season = standingOf(rankIn(latestPoll(state, 'ap'), id), wp);
  const past = state.history.filter((h) => h.year < state.year && h.ap).slice(-PORTAL.win.history);
  const recent = past.length ? past.reduce((s, h) => s + standingOf(h.ap!.indexOf(id) + 1, h.wp?.[id] ?? 0.5), 0) / past.length : season;
  // The brand: historical prestige blended with recent results (season/standing.ts); titles count through it.
  const brand = clamp(programStanding(state, id) / 100, 0, 1);
  return PORTAL.win.season * season + PORTAL.win.recent * recent + PORTAL.win.brand * brand;
}

const boardCache = new WeakMap<PortalState | SeasonState, { key: string; board: Board }>();

const boardKey = (state: SeasonState) =>
  state.portal ? `${state.year}:${state.portal.entrants.length}:${state.portal.entrants.filter((e) => e.out).length}:${state.portal.released ?? 0}` : `${state.year}:-`;

/**
 * The board: every school's chart and reputation, cached until entries or placements change it.
 * `decide` and `closePortal` update it in place as players sign, then drop it, so the next step always
 * starts from a fresh build: a saved portal continues exactly as an unbroken one.
 */
export function buildBoard(state: SeasonState): Board {
  const portal = state.portal;
  const owner = portal ?? state;
  const key = boardKey(state);
  const hit = boardCache.get(owner);
  if (hit && hit.key === key) return hit.board;
  const pending = new Set(portal?.entrants.filter((e) => !e.out).map((e) => e.id));
  const left = new Map<string, number>();
  const signed = new Map<string, number>();
  for (const e of portal?.entrants ?? []) {
    left.set(e.from, (left.get(e.from) ?? 0) + 1);
    const to = e.out === 'commit' ? portal!.commits[e.id] : undefined;
    if (to && to !== e.from) signed.set(to, (signed.get(to) ?? 0) + 1);
  }
  const wp = winShares(state);
  // Development record: level-ups per player this season and the last two, as a percentile.
  const rec = TEAMS.map((t) => {
    const now = (state.teamState[t.id]?.lu ?? 0) / Math.max(1, baseRoster(state, t.id).length);
    const past = state.history.filter((h) => h.year < state.year && h.dev).slice(-2).map((h) => h.dev![t.id] ?? now);
    return { id: t.id, v: (now + past.reduce((a, b) => a + b, 0)) / (1 + past.length) };
  }).sort((a, b) => a.v - b.v);
  const devPct = new Map(rec.map((r, i) => [r.id, i / Math.max(1, rec.length - 1)]));
  // NFL pipeline: picks by school and position group, a first-rounder worth more.
  const N = PORTAL.nfl;
  const drafts = state.history.filter((h) => h.draft).slice(-N.drafts);
  const picks = new Map<string, number>();
  for (const h of drafts) {
    for (const p of h.draft!) {
      const k = `${p.team}:${groupOf(p.pos)}`;
      picks.set(k, (picks.get(k) ?? 0) + (p.round === 1 ? N.first : p.round <= 3 ? N.day2 : N.late));
    }
  }
  // National attention at a position counts like a pick there (season/attention.ts), over the same seasons.
  for (const [k, v] of haloPicks(drafts)) picks.set(k, (picks.get(k) ?? 0) + v);
  // Room credit: the position coach's picks, wherever he earned them (season/roomCredit.ts).
  const cpicks = ROOM.coach ? coachPicks(state, drafts, (r) => (r === 1 ? N.first : r <= 3 ? N.day2 : N.late)) : undefined;
  const schools = new Map<string, School>();
  const players: Board['players'] = new Map();
  const user = state.config.userTeamId;
  for (const t of TEAMS) {
    const sq = squadFor(state, t.id);
    const staff = staffFor(state, t.id);
    const ts = state.teamState[t.id];
    const chart = new Map<Position, number[]>();
    const count = new Map<Position, number>();
    let size = 0;
    let mood = 0;
    for (const a of sq.athletes) {
      const ovr = overall(a.r, a.pos);
      players.set(a.id, { a, team: t.id, ovr });
      mood += moraleOf(ts, a);
      if (pending.has(a.id)) continue;
      size++;
      count.set(a.pos, (count.get(a.pos) ?? 0) + 1);
      let c = chart.get(a.pos);
      if (!c) chart.set(a.pos, (c = []));
      c.push(ovr);
    }
    for (const c of chart.values()) c.sort((x, y) => y - x);
    const dev = {} as Record<Group, number>;
    const nfl = {} as Record<Group, number>;
    for (const g of GROUPS) {
      const n = cpicks ? blendPicks(picks.get(`${t.id}:${g}`) ?? 0, cpicks.get(`${staff[g].id}:${g}`) ?? 0) : picks.get(`${t.id}:${g}`) ?? 0;
      nfl[g] = drafts.length ? clamp((n * N.perPick) / drafts.length, 0, 1) : 0;
      dev[g] = PORTAL.dev.teach * clamp(((staff[g].r.teach ?? 50) - 30) / 65, 0, 1) + PORTAL.dev.record * (devPct.get(t.id) ?? 0.5) + PORTAL.dev.nfl * nfl[g];
    }
    const security = t.id === user && state.config.coachCareer && state.coach ? (state.coach.security - 50) / 50 : 0;
    schools.set(t.id, {
      id: t.id, home: TEAM_STATE[t.id] ?? 'TX', win: winFactor(state, t.id, wp.get(t.id) ?? 0.5), dev, nfl,
      room: PORTAL.roomW * (mood / Math.max(1, sq.athletes.length)), extra: PORTAL.securityW * security + credPortal(state, t.id),
      chart, count, size, left: left.get(t.id) ?? 0, gone: state.departures?.left?.[t.id] ?? 0, signed: signed.get(t.id) ?? 0,
      held: heldSpots(state, t.id), hold: portalHold(state, t.id), cu: simCulture(state, t.id), cv: coordView(state, t.id),
    });
  }
  const board = { schools, players };
  boardCache.set(owner, { key, board });
  return board;
}

/**
 * PT: where his overall projects on the school's chart at his position. A logistic on his overall
 * against the bar, the overall of the last starter he'd have to beat (`self`: he's on this chart, so
 * skip him).
 */
export function ptFactor(s: School, pos: Position, ovr: number, self?: number): number {
  const chart = s.chart.get(pos) ?? [];
  const n = STARTERS[pos];
  let bar: number | undefined;
  let skipped = self === undefined;
  let k = 0;
  for (const o of chart) {
    if (!skipped && o === self) {
      skipped = true;
      continue;
    }
    if (++k === n) {
      bar = o;
      break;
    }
  }
  return bar === undefined ? 1 : sigmoid((ovr - bar) / PORTAL.ptScale);
}

function homeFactor(a: Athlete, s: School): number {
  const st = a.hometown.state;
  if (st === s.home) return PORTAL.home.state;
  return REGION[st] && REGION[st] === REGION[s.home] ? PORTAL.home.region : PORTAL.home.away;
}

/**
 * `ref`: his current program's WIN, so a step down from it costs extra (`lossAversion`), and a step up
 * pays extra (`stage`) if he'd make the school's two-deep.
 */
export function factors(s: School, a: Athlete, ovr: number, self?: number, ref?: number): Record<Motive, number> {
  const up = ref !== undefined && s.win > ref && ovr >= depthBar(s.chart.get(a.pos), STARTERS[a.pos] * 2) ? PORTAL.stage * (s.win - ref) : 0;
  const win = ref === undefined ? s.win : s.win - PORTAL.lossAversion * Math.max(0, ref - s.win) + up;
  return { PT: ptFactor(s, a.pos, ovr, self), WIN: win, DEV: s.dev[groupOf(a.pos)], HOME: homeFactor(a, s) };
}

/** A school's appeal to him: his motives times its factors, plus the room's mood and the coach's security. */
export function appeal(
  s: School, a: Athlete, ovr: number, opts: { self?: number; familiar?: boolean; ref?: number } = {},
): number {
  const m = motives(a);
  const f = factors(s, a, ovr, opts.self, opts.ref);
  return m.PT * f.PT + m.WIN * f.WIN + m.DEV * f.DEV + m.HOME * f.HOME + s.room + s.extra + (opts.familiar ? PORTAL.familiar : 0) + portalFit(s, a)
    + portalCoordTerm(s.cv, a.pos, m);
}

/** How his leanings fit a school's culture (season/culture.ts), in appeal. */
export function portalFit(s: School, a: Pick<Athlete, 'id'>): number {
  return CULTURE.fx.portalFit * fitScore(transferLean(a), s.cu);
}

export interface EntryOdds {
  /** Odds of entering, and the logit before any meeting or promise. */
  p: number;
  logit: number;
  stay: number;
  market: number;
  reason: PortalReason;
  /** A project whose coach is still here (`projectTerm`): his odds without the hold. Missing when nothing holds him. */
  held?: number;
}

/**
 * Whether he'd enter: a logistic on how much better his market looks than staying. `stay` is his
 * school's appeal with PT from his own chart; `market` a high percentile of his appeal over the schools
 * whose chart he'd crack. Low morale pushes him out; loyalty, a past transfer and class hold him.
 */
export function entryOdds(state: SeasonState, board: Board, id: string): EntryOdds {
  const pl = board.players.get(id)!;
  const { a, team, ovr } = pl;
  const own = board.schools.get(team)!;
  const m = motives(a);
  const fs = factors(own, a, ovr, ovr);
  // The coordinators (season/coordDraw.ts) count where he is as much as where he'd go.
  const stay = m.PT * fs.PT + m.WIN * fs.WIN + m.DEV * fs.DEV + m.HOME * fs.HOME + own.room + own.extra + portalFit(own, a) + portalCoordTerm(own.cv, a.pos, m);
  const all: { v: number; f: Record<Motive, number> }[] = [];
  const crack: typeof all = [];
  const ts = state.teamState[team];
  const prog = ts?.progress?.[id];
  const left = prog?.cl?.year === state.year ? prog.cl : undefined;
  for (const s of board.schools.values()) {
    if (s.id === team) continue;
    const f = factors(s, a, ovr, undefined, own.win);
    const follow = PORTAL.follow.on ? formerPull(state, a, team, s.id) : left?.to === s.id ? REACT.follow * left.bond : 0;
    const x = { v: m.PT * f.PT + m.WIN * f.WIN + m.DEV * f.DEV + m.HOME * f.HOME + s.room + s.extra + follow + portalFit(s, a) + portalCoordTerm(s.cv, a.pos, m), f };
    all.push(x);
    // His market: the schools whose chart he'd crack, and a clear step up whose two-deep he'd make.
    if (f.PT >= PORTAL.crackPt || (s.win >= own.win + PORTAL.stageWin && ovr >= barAt(s, a.pos, 2))) crack.push(x);
  }
  const pool = (crack.length >= PORTAL.marketMin ? crack : all).sort((x, y) => y.v - x.v);
  const pick = pool[Math.floor((1 - PORTAL.marketPct) * (pool.length - 1))];
  const market = pick.v;
  const t = temperament(a);
  const mo = moraleOf(ts, a);
  const E = PORTAL.entry;
  const hold = projectTerm(state, team, a, prog, t, m, fs, pick.f);
  const logit = E.base + E.k * (market - stay) + E.morale * mo + E.loyal * (t.team - 1)
    + (prog?.tr ? E.again : 0) + (prog?.pb === state.year && !prog.pbm ? E.broken : 0) + portalPull(prog, state.year) + E.cls[a.year] + (left ? leftPush(left) : 0)
    // National attention: the big programs' calls, and what the coach's calls did about them (season/attention.ts).
    + attentionPull(prog, state.year, 'portal')
    // Rivals circling: other staffs called him during a falling season (season/poach.ts).
    + poachPull(prog, state.year)
    // RELOAD loses its young and keeps its veterans; DEVELOP the reverse (season/culture.ts).
    + CULTURE.fx.entry * own.cu.build * (a.year === 'FR' || a.year === 'SO' ? 1 : -1)
    // His position coach (season/projects.ts): a project is held by his trust; a buried player who wasn't
    // close to the coach who left gets a fresh start under the new one (never more than the leaving pushes).
    - hold - (left && left.role === groupOf(a.pos) ? REACT.fresh * (1 - fs.PT) * (1 - left.bond) : 0);
  let best: Motive = 'PT';
  let gap = -Infinity;
  for (const k of MOTIVES) {
    const d = m[k] * (pick.f[k] - fs[k]);
    if (d > gap) [best, gap] = [k, d];
  }
  const reason = mo < -0.3 && E.morale * mo > E.k * gap ? 'morale' : left && leftPush(left) > E.k * gap ? 'coach' : MOTIVE_REASON[best];
  const out = walkOn(id) || joinYear(id) === state.year + 1;
  return { p: out ? 0 : sigmoid(logit), logit, stay, market, reason, ...(hold > 0 && !out ? { held: sigmoid(logit + hold) } : {}) };
}

const walkOn = (id: string) => !!parseWalkOn(id);

/** What his coaches leaving pushes him by, in logit: as `reactToDepartures` weighed it, or (an older save) the entry per bond. */
const leftPush = (left: NonNullable<Progress['cl']>) => left.x ?? REACT.entry * left.bond;

/**
 * What being his position coach's project holds him by, in logit: `REACT.project` times his trust in a
 * coach who's still here, times how much it weighs with him. A team-first player weighs it more and a
 * proud one less; a proud player buried on the chart with a starting job out there, or a winner at a
 * losing program, mostly isn't held.
 */
export function projectTerm(
  state: SeasonState, team: string, a: Athlete, prog: Progress | undefined, t: Temperament, m: Record<Motive, number>,
  stay: Record<Motive, number>, out: Record<Motive, number>,
): number {
  const g = groupOf(a.pos);
  const pj = state.teamState[team]?.proj;
  if (!prog?.ct || pj?.y !== state.year || !pj.g[g]?.includes(a.id) || staffFor(state, team)[g].id !== prog.ctc) return 0;
  const weigh = clamp(1 + 0.8 * (t.team - 1) - 0.8 * (t.pride - 1), 0.3, 1.6);
  const buried = 1 - clamp(2 * t.pride * m.PT * Math.max(0, out.PT - stay.PT), 0, 0.85);
  const losing = 1 - clamp(2 * m.WIN * Math.max(0, out.WIN - stay.WIN), 0, 0.5);
  return REACT.project * prog.ct * weigh * buried * losing;
}

/**
 * Rosters the signed class put over the cap: the lowest players by overall go to the portal, never
 * an incoming signee and never below a position's minimum (season/recruiting.ts plans classes to fit).
 */
export function overCap(state: SeasonState): string[] {
  const out: string[] = [];
  for (const t of TEAMS) {
    const roster = baseRoster(state, t.id);
    let over = roster.length - PORTAL.rosterMax;
    if (over <= 0) continue;
    const count = new Map<Position, number>();
    for (const a of roster) count.set(a.pos, (count.get(a.pos) ?? 0) + 1);
    const cands = roster.filter((a) => joinYear(a.id) !== state.year + 1).sort((a, b) => overall(a.r, a.pos) - overall(b.r, b.pos));
    for (const a of cands) {
      if (over <= 0) break;
      if ((count.get(a.pos) ?? 0) <= MIN_COUNT[a.pos]) continue;
      out.push(a.id);
      count.set(a.pos, count.get(a.pos)! - 1);
      over--;
    }
  }
  return out;
}

/** He's back on a school's chart (signed, or home again): the board in place, re-keyed. */
function onChart(state: SeasonState, board: Board, id: string, team: string): void {
  const pl = board.players.get(id)!;
  const s = board.schools.get(team)!;
  if (pl.team !== team) s.signed++;
  pl.team = team;
  s.size++;
  s.count.set(pl.a.pos, (s.count.get(pl.a.pos) ?? 0) + 1);
  const c = s.chart.get(pl.a.pos) ?? [];
  c.push(pl.ovr);
  c.sort((x, y) => y - x);
  s.chart.set(pl.a.pos, c);
  boardCache.set(state.portal ?? state, { key: boardKey(state), board });
}

const dropBoard = (state: SeasonState) => boardCache.delete(state.portal ?? state);

const entrantIndex = new WeakMap<PortalEntrant[], { n: number; map: Map<string, PortalEntrant> }>();

export function newPortal(): PortalState {
  return { entrants: [], interest: {}, offers: {}, commits: {}, adj: {}, forced: [], leaving: {}, meets: 0, spent: {}, focus: [], drop: [] };
}

/** The user's players considering the portal: odds before anything is done, and why. */
export function leavingList(state: SeasonState, team: string): Record<string, LeavingEntry> {
  const board = buildBoard(state);
  const out: Record<string, LeavingEntry> = {};
  for (const [id, pl] of board.players) {
    if (pl.team !== team || walkOn(id)) continue;
    const o = entryOdds(state, board, id);
    if (o.p >= PORTAL.considering) out[id] = { p: Math.round(o.p * 1000) / 1000, reason: o.reason };
  }
  return out;
}

export const leaning = (e: LeavingEntry) => (e.p >= PORTAL.leaningOut ? 'LEANING OUT' : 'TORN');

/** Meeting odds: his reason, his loyalty and how far his market beats staying. */
export function meetOdds(state: SeasonState, id: string): number {
  const board = buildBoard(state);
  const o = entryOdds(state, board, id);
  const t = temperament(board.players.get(id)!.a);
  const M = PORTAL.meet;
  return clamp(M.base + M.loyal * (t.team - 1) - M.gap * Math.max(0, o.market - o.stay) + M.reason[o.reason], 0.1, 0.9);
}

function meet(state: SeasonState, id: string): boolean {
  const ok = seasonRng(state, 'portal', 'meet', id)() < meetOdds(state, id);
  if (ok) state.portal!.adj[id] = (state.portal!.adj[id] ?? 0) - PORTAL.meet.lift;
  return ok;
}

export type LeavingAction = 'meet' | 'promise' | 'go' | 'encourage';

/**
 * The user acts on a player considering the portal (round 0). MEET (limited) may talk him into
 * staying; PROMISE a start or snaps holds him harder, but is judged next season; ENCOURAGE sends him.
 * Returns false when the action isn't allowed.
 */
export function actOnLeaving(state: SeasonState, id: string, act: LeavingAction, kind: PromiseKind = 'start'): boolean {
  const portal = state.portal;
  const e = portal?.leaving[id];
  if (!portal || !e || state.offseason?.round !== 0) return false;
  if (e.act && e.act !== 'go') return false;
  if (act === 'meet') {
    if (portal.meets >= PORTAL.meet.n) return false;
    portal.meets++;
    e.ok = meet(state, id);
    offseasonHonest(state);
  } else if (act === 'promise') {
    // A meeting promise (season/meetings.ts): judged next season, worth what it means to him.
    const want = retentionAsk(state, id, e.reason);
    if (!want || promiseBlock(state, id, kind)) return false;
    portal.adj[id] = (portal.adj[id] ?? 0) - retentionHold(state, e.reason, kind, want.ask);
    makePromise(state, id, kind);
    e.kind = kind;
  } else if (act === 'encourage') {
    portal.forced.push(id);
  }
  e.act = act;
  return true;
}

/**
 * Every staff meets its at-risk starters, best first. On the user's side it talks to the ones the head
 * coach didn't meet or send, with the meetings he didn't use (no promises: the staff never makes one).
 */
function autoLeaving(state: SeasonState, board: Board, team: string, odds: Map<string, EntryOdds>): void {
  const s = board.schools.get(team)!;
  const portal = state.portal!;
  const mine = team === state.config.userTeamId;
  const left = mine ? Math.max(0, PORTAL.cpuMeets - portal.meets) : PORTAL.cpuMeets;
  const risk = [...board.players.values()]
    .filter((pl) => pl.team === team && (odds.get(pl.a.id)?.p ?? 0) >= PORTAL.considering && ptFactor(s, pl.a.pos, pl.ovr, pl.ovr) >= 0.5)
    .filter((pl) => !mine || !['meet', 'encourage'].includes(portal.leaving[pl.a.id]?.act ?? ''))
    .sort((x, y) => y.ovr - x.ovr)
    .slice(0, left);
  for (const pl of risk) meet(state, pl.a.id);
}

/** Roster room: the cap less everyone on the roster who isn't in the portal, and the HS commits still to join. */
export function rosterRoom(board: Board, team: string): number {
  const s = board.schools.get(team)!;
  return PORTAL.rosterMax - s.size - s.held;
}

/**
 * Spots open to transfers: roster room, within the spots its class held back (`hold`) and `signShare`
 * of the players it lost to the portal. National signing day fills the rest.
 */
export function openSpots(board: Board, team: string): number {
  const s = board.schools.get(team)!;
  return Math.min(rosterRoom(board, team), Math.ceil(PORTAL.signShare * s.left) + s.hold - s.signed);
}

/**
 * The user releases an HS commit to make room for a transfer (`releaseCommit`, season/recruiting.ts):
 * his spot opens on the roster and in the hold.
 */
export function releaseForPortal(state: SeasonState, id: string): boolean {
  if (!state.portal || !releaseCommit(state, id)) return false;
  state.portal.released = (state.portal.released ?? 0) + 1;
  dropBoard(state);
  return true;
}

/** Spots the school still needs for positions under their minimum, once a player at `pos` joins. */
function needAfter(board: Board, team: string, pos: Position): number {
  const s = board.schools.get(team)!;
  let need = 0;
  for (const p of POSITIONS) need += Math.max(0, MIN_COUNT[p] - (s.count.get(p) ?? 0) - (p === pos ? 1 : 0));
  return need;
}

/**
 * Why he wouldn't fit, or undefined when he would: a transfer spot open, and roster room left after him
 * for every position still under its minimum (signing day fills those from the room, not from the
 * transfer spots).
 */
export function signBlock(board: Board, team: string, pos: Position): string | undefined {
  if (openSpots(board, team) < 1) return 'NO TRANSFER SPOTS LEFT';
  if (needAfter(board, team, pos) > rosterRoom(board, team) - 1) {
    const s = board.schools.get(team)!;
    const short = POSITIONS.filter((p) => p !== pos && (s.count.get(p) ?? 0) < MIN_COUNT[p]);
    return `ROOM NEEDED AT ${short.slice(0, 3).join(' ')}`;
  }
  return undefined;
}

export const canSign = (board: Board, team: string, pos: Position): boolean => !signBlock(board, team, pos);

/** The cap on a school's open offers: its open spots plus a small over-offer margin. */
export function offerCap(board: Board, team: string): number {
  return Math.max(0, openSpots(board, team)) + PORTAL.overOffer;
}

export function entrant(portal: PortalState, id: string): PortalEntrant | undefined {
  let ix = entrantIndex.get(portal.entrants);
  if (!ix || ix.n !== portal.entrants.length) {
    ix = { n: portal.entrants.length, map: new Map(portal.entrants.map((e) => [e.id, e])) };
    entrantIndex.set(portal.entrants, ix);
  }
  return ix.map.get(id);
}

const pendingEntrants = (portal: PortalState) => portal.entrants.filter((e) => !e.out);

/** How much he likes a school right now: its appeal plus the interest it built. */
export function score(state: SeasonState, board: Board, id: string, team: string): number {
  const portal = state.portal!;
  const pl = board.players.get(id)!;
  const s = board.schools.get(team)!;
  const from = entrant(portal, id)?.from;
  const ref = from ? board.schools.get(from)!.win : undefined;
  // Following his coach: the school a coach of his left for this offseason pulls him.
  const left = from ? state.teamState[from]?.progress?.[id]?.cl : undefined;
  const follow = PORTAL.follow.on ? (from ? formerPull(state, pl.a, from, team) : 0)
    : left?.year === state.year && left.to === team ? REACT.follow * left.bond : 0;
  return appeal(s, pl.a, pl.ovr, { familiar: from === team, ref }) + (portal.interest[id]?.[team] ?? 0) + follow
    + (follow || from === team ? 0 : coachedPull(state, pl.a, team));
}

export interface FormerCoach {
  /** The coach, the chair he held over him at the old school, and the one he holds now. */
  id: string;
  kind: 'group' | 'coord' | 'head';
  role: AnyRole;
  now: AnyRole;
  /** Seasons he coached him there, the last of them, his bond, and the pull in appeal. */
  n: number;
  last: number;
  bond: number;
  v: number;
}

const formerMemo = new WeakMap<SeasonState, { key: string; seat: Map<string, { team: string; role: AnyRole }>; mine: Map<string, Map<string, { role: AnyRole; kind: FormerCoach['kind']; n: number; last: number }>> }>();

/**
 * The coaches on `team`'s staff who coached him at `from`, the school he's leaving, best pull first
 * (`PORTAL.follow`). His position coach, his side's coordinator and the head coach there each count, by
 * their seasons over him, wherever they've gone since.
 */
export function formerCoaches(state: SeasonState, a: Athlete, from: string, team: string): FormerCoach[] {
  const F = PORTAL.follow;
  if (!F.on || team === from) return [];
  const key = `${state.year}:${state.phase}:${state.offseason?.stage}:${state.offseason?.round}:${state.history.length}:${state.carousel?.moved.length}:${state.carousel?.open.length}`;
  let m = formerMemo.get(state);
  if (m?.key !== key) {
    // Who sits where now (an open chair's listed coach has gone).
    const seat = new Map<string, { team: string; role: AnyRole }>();
    const open = new Set(state.carousel?.open ?? []);
    for (const t of TEAMS) {
      const staff = staffFor(state, t.id);
      for (const role of COACH_ROLES) if (!open.has(`${t.id}:${role}`)) seat.set(staff[role].id, { team: t.id, role });
      if (!open.has(`${t.id}:HC`)) seat.set(headCoachFor(state, t.id).id, { team: t.id, role: 'HC' });
    }
    formerMemo.set(state, (m = { key, seat, mine: new Map() }));
  }
  const mk = `${a.id}:${from}`;
  let mine = m.mine.get(mk);
  if (!mine) {
    // His coaches at the old school, by the chair over him each season: his group, his side, the head coach.
    mine = new Map();
    const at = chairsByYear(state);
    const g = groupOf(a.pos);
    const roles: [AnyRole, FormerCoach['kind']][] = [[g, 'group'], ...(SIDE_OF[g] ? [[SIDE_OF[g]!, 'coord'] as [AnyRole, FormerCoach['kind']]] : []), ['HC', 'head']];
    for (const r of careerOf(state, a.id)?.seasons ?? []) {
      if (r.team !== from) continue;
      for (const [role, kind] of roles) {
        const c = at.get(`${from}:${r.year}:${role}`);
        if (!c) continue;
        const ck = `${c}|${role}`;
        const x = mine.get(ck) ?? { role, kind, n: 0, last: 0 };
        x.n++;
        x.last = Math.max(x.last, r.year);
        mine.set(ck, x);
      }
    }
    m.mine.set(mk, mine);
  }
  const best = new Map<string, FormerCoach>();
  const prog = state.teamState[from]?.progress?.[a.id];
  for (const [ck, x] of mine) {
    const id = ck.slice(0, ck.indexOf('|'));
    const seat = m.seat.get(id);
    if (seat?.team !== team) continue;
    const bond = x.kind === 'coord' ? coordBond(state, a, from, id, x.role as 'OC' | 'DC', x.n)
      : Math.max(bondOf(x.n), x.kind === 'group' && prog?.ctc === id ? prog.ct ?? 0 : 0);
    const rep = clamp(1 + (repOf(state, id, x.role) - F.rep.mid) / F.rep.per, F.rep.min, F.rep.max);
    const v = F.by[x.kind] * bond * rep * F.fade ** Math.max(0, state.year - x.last);
    if (v > (best.get(id)?.v ?? 0)) best.set(id, { id, kind: x.kind, role: x.role, now: seat.role, n: x.n, last: x.last, bond: Math.round(bond * 100) / 100, v });
  }
  return [...best.values()].sort((p, q) => q.v - p.v);
}

/** What following his old coaches adds to a school's appeal: the best plus `stack` times the next. */
export function formerPull(state: SeasonState, a: Athlete, from: string, team: string): number {
  const l = formerCoaches(state, a, from, team);
  return l.length ? l[0].v + (l[1] ? PORTAL.follow.stack * l[1].v : 0) : 0;
}

const roleWord = (r: AnyRole): string => (r === 'HC' ? 'HEAD COACH' : r === 'OC' || r === 'DC' ? r : `${r} COACH`);

/** "YOUR DC J. LATTIMORE COACHED HIM AT IOWA: 2 SEASONS, BOND 0.6", when one of `team`'s coaches did. */
export function followLine(state: SeasonState, a: Athlete, from: string, team: string): string | undefined {
  const f = formerCoaches(state, a, from, team)[0];
  if (!f) return undefined;
  const c = anyCoach(f.id);
  return `YOUR ${roleWord(f.now)}${c ? ` ${coachName(c)}` : ''} COACHED HIM AT ${teamById(from).abbr}: ${f.n} SEASON${f.n > 1 ? 'S' : ''}, BOND ${f.bond.toFixed(1)}`;
}

/**
 * Where his old coaches are now, for the leaving list: "HIS DB COACH J. SMITH IS AT ISU NOW: HE'LL LOOK
 * THERE", the strongest pull at another school (`skip` the school the leaving line already names).
 */
export function followAway(state: SeasonState, a: Athlete, from: string, skip?: string): string | undefined {
  let best: { t: string; f: FormerCoach } | undefined;
  for (const t of TEAMS) {
    if (t.id === from || t.id === skip) continue;
    const f = formerCoaches(state, a, from, t.id)[0];
    if (f && f.v > (best?.f.v ?? 0)) best = { t: t.id, f };
  }
  if (!best) return undefined;
  const c = anyCoach(best.f.id);
  return `HIS ${roleWord(best.f.role)}${c ? ` ${coachName(c)}` : ''} IS AT ${teamById(best.t).abbr} NOW: IF HE LEAVES, HE'LL LOOK THERE`;
}

/** A school whose position coach coached him before pulls him (`PORTAL.coached`), fading with the seasons since. */
const coachedMemo = new WeakMap<SeasonState, { key: string; staff: Map<string, string>; last: Map<string, Map<string, number>> }>();

export function coachedPull(state: SeasonState, a: Athlete, team: string): number {
  const C = PORTAL.coached;
  if (!C.v) return 0;
  const g = groupOf(a.pos);
  // Cached for the offseason's step: each school's coach at a group, and each player's last season under a coach.
  const key = `${state.year}:${state.phase}:${state.offseason?.stage}:${state.offseason?.round}`;
  let m = coachedMemo.get(state);
  if (m?.key !== key) coachedMemo.set(state, (m = { key, staff: new Map(), last: new Map() }));
  const sk = `${team}:${g}`;
  let coach = m.staff.get(sk);
  if (coach === undefined) m.staff.set(sk, (coach = staffFor(state, team)[g].id));
  let mine = m.last.get(a.id);
  if (!mine) m.last.set(a.id, (mine = coachesOf(state, a.id, g)));
  const last = mine.get(coach);
  const proj = state.coaches?.[coach]?.pj?.some((x) => x.id === a.id) ? C.project : 1;
  const pos = last === undefined ? 0 : C.v * proj * C.fade ** Math.max(0, state.year - last);
  // His side's coordinator, if he coached him before (season/coordDraw.ts `coached`).
  const side = COORD.on && COORD.coached ? SIDE_OF[g] : undefined;
  if (!side) return pos;
  const ck = `${team}:${side}`;
  let oc = m.staff.get(ck);
  if (oc === undefined) m.staff.set(ck, (oc = staffFor(state, team)[side].id));
  const mk = `${a.id}:${side}`;
  let theirs = m.last.get(mk);
  if (!theirs) m.last.set(mk, (theirs = coachesOf(state, a.id, side)));
  const lastC = theirs.get(oc);
  return pos + (lastC === undefined ? 0 : COORD.coached * C.fade ** Math.max(0, state.year - lastC));
}

export type Standing = 'high' | 'list' | 'luke' | 'not';
export const STANDING_LABEL: Record<Standing, string> = { high: 'RATES YOU HIGH', list: 'ON HIS LIST', luke: 'LUKEWARM', not: 'NOT INTERESTED' };

/** Every school's score for him, best first. */
export function rankings(state: SeasonState, board: Board, id: string): { team: string; v: number }[] {
  return TEAMS.map((t) => ({ team: t.id, v: score(state, board, id, t.id) })).sort((a, b) => b.v - a.v);
}

/**
 * Each entrant's sixth-best score (a school at or above it is on his list, enough for a would-be starter)
 * and his `depthCut`-th (enough for a depth signing). For the CPU staffs, once a round.
 */
export function listCuts(state: SeasonState): Map<string, { list: number; depth: number }> {
  const board = buildBoard(state);
  return new Map(pendingEntrants(state.portal!).map((e) => {
    const r = rankings(state, board, e.id);
    return [e.id, { list: r[5].v, depth: r[PORTAL.depthCut - 1].v }];
  }));
}

/** Where a school stands with him: top 3, top 6, top 20, or not at all. */
export function standing(state: SeasonState, board: Board, id: string, team: string): { tag: Standing; rank: number; v: number } {
  const r = rankings(state, board, id);
  const rank = r.findIndex((x) => x.team === team) + 1;
  const tag: Standing = rank <= 3 ? 'high' : rank <= 6 ? 'list' : rank <= 20 ? 'luke' : 'not';
  return { tag, rank, v: r[rank - 1].v };
}

/** The schools working on him: interest or an offer, best first. */
export function suitors(state: SeasonState, board: Board, id: string): string[] {
  const portal = state.portal!;
  const s = new Set(Object.keys(portal.interest[id] ?? {}));
  for (const [t, ids] of Object.entries(portal.offers)) if (ids.includes(id)) s.add(t);
  return [...s].map((t) => ({ t, v: score(state, board, id, t) })).sort((a, b) => b.v - a.v).map((x) => x.t);
}

export interface Race {
  /** His score for the school, and the best other school working on him (an offer counts first). */
  v: number;
  rival?: { team: string; v: number; offered: boolean };
  offered: boolean;
  /** The school's offer, if it stands, would win him at this round's end as things stand (before anyone else moves). */
  wins: boolean;
  /** Why the school's offer can't go through right now. */
  block?: string;
}

/**
 * Where a school sits in the race for him: against the schools actually working on him, not all 138.
 * `wins` reads the same bar `decide` uses; CPU staffs still move before the round ends.
 */
export function race(state: SeasonState, board: Board, id: string, team: string): Race {
  const portal = state.portal!;
  const e = entrant(portal, id)!;
  const v = score(state, board, id, team);
  const offeredBy = new Set(Object.entries(portal.offers).filter(([, ids]) => ids.includes(id)).map(([t]) => t));
  const others = suitors(state, board, id).filter((t) => t !== team).map((t) => ({ team: t, v: score(state, board, id, t), offered: offeredBy.has(t) }));
  const rival = others.sort((a, b) => b.v - a.v)[0];
  const offered = offeredBy.has(team);
  const block = offered ? signBlock(board, team, e.pos) : undefined;
  const round = Math.max(1, state.offseason?.round ?? 1);
  const bestOther = Math.max(-Infinity, ...others.filter((o) => o.offered).map((o) => o.v));
  const wins = offered && !block && v > bestOther && v >= signBar(round, e.ovr, offeredBy.size);
  return { v, rival, offered, wins, block };
}

const addInterest = (portal: PortalState, id: string, team: string, x: number) => {
  const m = (portal.interest[id] ??= {});
  m[team] = Math.round(((m[team] ?? 0) + x) * 1000) / 1000;
};

const spentBy = (portal: PortalState, team: string) => (portal.spent[team] ??= { calls: [], visits: [] });

/**
 * Offer a spot. Capped by open spots plus the margin, and by position minimums. The user's offer is the
 * head coach's (`PortalState.hc`): his staff never withdraws it, and at the cap it takes the place of the
 * staff's lowest open offer. It takes him off the pass list.
 */
export function offer(state: SeasonState, team: string, id: string): boolean {
  const portal = state.portal;
  const round = state.offseason?.round ?? 0;
  const e = portal && entrant(portal, id);
  if (!portal || !e || e.out || round < 1) return false;
  const user = team === state.config.userTeamId;
  const mine = (portal.offers[team] ??= []);
  if (!mine.includes(id)) {
    if (user && offerBlock(state, team, id)?.startsWith('AT THE OFFER CAP')) bumpStaffOffer(state, team);
    if (offerBlock(state, team, id)) return false;
    mine.push(id);
  }
  if (user) {
    track(portal, id);
    if (!(portal.hc ??= []).includes(id)) portal.hc.push(id);
    portal.drop = portal.drop.filter((x) => x !== id);
  }
  return true;
}

/** The user's staff's lowest open offer (not the head coach's) makes way for his. */
function bumpStaffOffer(state: SeasonState, team: string): void {
  const portal = state.portal!;
  const own = new Set(portal.hc ?? []);
  const low = (portal.offers[team] ?? []).filter((x) => !own.has(x)).map((x) => entrant(portal, x)).filter((x): x is PortalEntrant => !!x).sort((a, b) => a.ovr - b.ovr)[0];
  if (low) portal.offers[team] = portal.offers[team].filter((x) => x !== low.id);
}

/** Why a school can't offer him now, or undefined. */
export function offerBlock(state: SeasonState, team: string, id: string): string | undefined {
  const portal = state.portal!;
  const e = entrant(portal, id);
  if (!e || e.out) return 'HE HAS DECIDED';
  const board = buildBoard(state);
  if ((portal.offers[team]?.length ?? 0) >= offerCap(board, team)) return `AT THE OFFER CAP (${offerCap(board, team)})`;
  return signBlock(board, team, e.pos);
}

const track = (portal: PortalState, id: string) => {
  const m = (portal.mine ??= []);
  if (!m.includes(id)) m.push(id);
};

/** Take an offer back. The user's is a pass: his staff won't offer him again (`setTarget` drop). */
export function withdraw(state: SeasonState, team: string, id: string): void {
  const portal = state.portal;
  if (!portal) return;
  portal.offers[team] = (portal.offers[team] ?? []).filter((x) => x !== id);
  if (team === state.config.userTeamId) {
    if (portal.hc) portal.hc = portal.hc.filter((x) => x !== id);
    setTarget(state, id, 'drop');
  }
}

/** A head coach's call (small) or visit (big): interest scaled by his school's appeal and his recruit (`headRecruit`). Limited per round. */
export function pursue(state: SeasonState, team: string, id: string, kind: 'call' | 'visit'): boolean {
  const portal = state.portal;
  const round = state.offseason?.round ?? 0;
  const e = portal && entrant(portal, id);
  if (!portal || !e || e.out || round < 1) return false;
  const sp = spentBy(portal, team);
  const list = kind === 'call' ? sp.calls : sp.visits;
  if (list.includes(id) || list.length >= portalBudget(state, team)[kind === 'call' ? 'calls' : 'visits']) return false;
  list.push(id);
  if (team === state.config.userTeamId) track(portal, id);
  const board = buildBoard(state);
  const pl = board.players.get(id)!;
  const ap = appeal(board.schools.get(team)!, pl.a, pl.ovr, { familiar: e.from === team, ref: board.schools.get(e.from)!.win });
  const r = seasonRng(state, 'portal', kind, round, team, id)();
  addInterest(portal, id, team, PORTAL[kind] * (0.5 + ap) * (0.75 + 0.5 * r) * headRecruit(state, team));
  return true;
}

/**
 * A staff's portal time a round: coach targets a position coach, the head coach's calls and visits. The
 * user's plan moves them (its PORTAL hours, season/recruitPlan.ts); everyone else's are `PORTAL`'s.
 */
export function portalBudget(state: SeasonState, team: string): { coachTargets: number; calls: number; visits: number } {
  const plan = planOf(state, team);
  return plan ? staffTime(plan).portal : { coachTargets: PORTAL.coachTargets, calls: PORTAL.calls, visits: PORTAL.visits };
}

/**
 * The head coach's PRIORITY (his position coaches work him harder, his staff visits him first) or PASS
 * (nobody on the staff works him, and its offer goes), or neither.
 */
export function setTarget(state: SeasonState, id: string, how: 'focus' | 'drop' | 'none'): void {
  const portal = state.portal;
  if (!portal) return;
  portal.focus = portal.focus.filter((x) => x !== id);
  portal.drop = portal.drop.filter((x) => x !== id);
  if (how !== 'none') portal[how].push(id);
  if (how === 'drop') {
    const u = state.config.userTeamId;
    if (portal.offers[u]?.includes(id)) portal.offers[u] = portal.offers[u].filter((x) => x !== id);
    if (portal.hc) portal.hc = portal.hc.filter((x) => x !== id);
  }
}

/** The starting bar at a position: the overall of the last starter on the chart (`deep` 2: the two-deep's). */
/**
 * The overall to beat for the k-th spot on a chart (best first). A chart short of k players: its worst
 * less `depthGap` (an empty one takes anyone).
 */
export function depthBar(chart: number[] | undefined, k: number): number {
  if (!chart?.length) return -Infinity;
  return chart.length >= k ? chart[k - 1] : chart[chart.length - 1] - PORTAL.depthGap;
}

function barAt(s: School, pos: Position, deep = 1): number {
  return depthBar(s.chart.get(pos), STARTERS[pos] * deep);
}

/**
 * Each position coach works the entrants who'd improve his chart: a fixed number a round, the best
 * first (with a lean toward the gettable). Interest grows with his `recruit` and the school's appeal.
 * The user's focused targets get extra work; dropped ones none. Returns each school's targets.
 */
export function coachesWork(state: SeasonState, round: number): Map<string, string[]> {
  const portal = state.portal!;
  const board = buildBoard(state);
  const user = state.config.userTeamId;
  const pending = pendingEntrants(portal);
  const out = new Map<string, string[]>();
  for (const t of TEAMS) {
    const s = board.schools.get(t.id)!;
    const staff = staffFor(state, t.id);
    const head = clamp((headCoachFor(state, t.id).r.recruit - 30) / 65, 0, 1);
    const mine: string[] = [];
    for (const g of GROUPS) {
      // The position coach works the room; the head coach's name opens doors (`headCoach`).
      const rec = (1 - PORTAL.headCoach) * clamp(((staff[g].r.recruit ?? 50) - 30) / 65, 0, 1) + PORTAL.headCoach * head;
      const rng = seasonRng(state, 'portal', 'coach', round, t.id, g);
      const cands = pending
        .filter((e) => groupOf(e.pos) === g && e.ovr > barAt(s, e.pos, 2) - 1 && !(t.id === user && portal.drop.includes(e.id)))
        .map((e) => {
          const pl = board.players.get(e.id)!;
          return { e, ap: appeal(s, pl.a, pl.ovr, { familiar: e.from === t.id, ref: board.schools.get(e.from)!.win }), focus: t.id === user && portal.focus.includes(e.id) };
        })
        .sort((x, y) => Number(y.focus) - Number(x.focus) || y.e.ovr + 10 * y.ap - (x.e.ovr + 10 * x.ap));
      const n = t.id === user ? portalBudget(state, user).coachTargets : PORTAL.coachTargets;
      for (const c of cands.filter((c, i) => c.focus || i < n)) {
        const gain = PORTAL.coach * (0.5 + rec) * (0.5 + c.ap) * (0.75 + 0.5 * rng()) * (c.focus ? PORTAL.focus : 1);
        addInterest(portal, c.e.id, t.id, gain);
        mine.push(c.e.id);
      }
    }
    out.set(t.id, mine);
  }
  return out;
}

/**
 * A staff's round (every school's, the user's after his own moves): offers to the entrants who'd improve
 * its chart and have it on their list, best first, up to the cap and a few per position; then visits to
 * the best it's offered and calls to the next, with what the head coach left of the round's budget. On
 * the user's side his offers count by the race (`longShot` where he isn't leading), so the staff keeps
 * recruiting the position around them, and his passes are left alone.
 */
export function autoPortal(state: SeasonState, team: string, cuts: Map<string, { list: number; depth: number }>): void {
  const portal = state.portal!;
  const board = buildBoard(state);
  const s = board.schools.get(team)!;
  const offered = (portal.offers[team] ??= []);
  const user = team === state.config.userTeamId;
  const hc = new Set(user ? portal.hc ?? [] : []);
  const pass = new Set(user ? portal.drop : []);
  const weight = (id: string) => {
    if (!hc.has(id)) return 1;
    const rc = race(state, board, id, team);
    return !rc.rival || rc.v >= rc.rival.v ? 1 : PORTAL.longShot;
  };
  const byPos = new Map<Position, number>();
  let count = 0;
  for (const id of offered) {
    const e = entrant(portal, id)!;
    const w = weight(id);
    count += w;
    byPos.set(e.pos, (byPos.get(e.pos) ?? 0) + w);
  }
  // The staff's own chart: its roster plus the HS commits still to join, at the services' read. A good
  // backup or a top recruit coming in keeps it out of the portal at his position.
  const view = staffChart(state, s);
  const bar = (pos: Position, deep = 1) => (deep === 1 ? view.get(pos)?.[STARTERS[pos] - 1] ?? -Infinity : depthBar(view.get(pos), STARTERS[pos] * deep));
  const hunt = hunting(state, team, view);
  // The user's plan (season/recruitPlan.ts): MUST-GET positions are hunted; TALENT, MAKEUP, GEOGRAPHY and
  // TRAITS order the candidates within a tier (all zero at the default plan).
  const plan = user ? planOf(state, team) : undefined;
  const tm = plan ? staffTime(plan) : undefined;
  if (tm) for (const [pos, v] of Object.entries(tm.pri)) if (v === 1) hunt.add(pos as Position);
  const taste = (e: PortalEntrant): number => {
    if (!tm) return 0;
    const a = board.players.get(e.id)!.a;
    const trait = traitFor(tm, e.pos);
    const home = tm.homeW && a.hometown.state === s.home ? PLAN.home.state : 0;
    const again = state.teamState[e.from]?.progress?.[e.id]?.tr ? -tm.makeupW / 2 : 0;
    return (tm.potW - 0.4) * Math.max(0, a.potential - e.ovr) + tm.makeupW * makeupScore(a) + again + home
      + (trait === 'none' ? 0 : PLAN.traitW * traitScore(a, e.ovr, trait));
  };
  // A national name in the portal: a big program (tier 1-2) goes after him if he'd make its two-deep (season/attention.ts).
  const big = teamById(team).profile.tier <= 2;
  const noticed = (e: PortalEntrant) => big && attentionOf(state.teamState[e.from]?.progress?.[e.id], state.year) > 0 && e.ovr > bar(e.pos, 2);
  // A position it must refill first (a star left and nobody close is coming): starters there, deeper on
  // their lists. Then starters (he has the school in his top six); then, deeper on his list, players who'd
  // make the two-deep, and at a position short of its usual count, anyone who'd make the three-deep.
  const tier = (e: PortalEntrant): number => {
    if (noticed(e)) return 3;
    if (e.ovr > bar(e.pos) - 1) return hunt.has(e.pos) ? 3 : 2;
    if (e.ovr > bar(e.pos, 2)) return 1;
    return (s.count.get(e.pos) ?? 0) < USUAL.get(e.pos)! && e.ovr > bar(e.pos, 3) ? 0 : -1;
  };
  const cands = pendingEntrants(portal)
    .filter((e) => !offered.includes(e.id) && !pass.has(e.id))
    .map((e) => ({ e, v: score(state, board, e.id, team), t: tier(e) }))
    .filter((c) => {
      const cut = cuts.get(c.e.id);
      return c.t >= 0 && !!cut && c.v >= (c.t === 2 ? cut.list : cut.depth);
    })
    .sort((x, y) => y.t - x.t || y.e.ovr + taste(y.e) - (x.e.ovr + taste(x.e)) || y.v - x.v);
  for (const { e } of cands) {
    if (count >= offerCap(board, team) || offered.length >= offerCap(board, team) + (user ? hc.size : 0)) break;
    const n = byPos.get(e.pos) ?? 0;
    if (n >= PORTAL.posOffers + (STARTERS[e.pos] >= 3 ? 1 : 0) + (hunt.has(e.pos) ? PORTAL.hunt.offers : 0)) continue;
    if (!canSign(board, team, e.pos)) continue;
    offered.push(e.id);
    byPos.set(e.pos, n + 1);
    count++;
  }
  // Visits go to the head coach's priorities, then the hunted positions, then the best; only what he left of the round's.
  const focus = new Set(user ? portal.focus : []);
  const rank = (id: string) => {
    const e = entrant(portal, id);
    return (e ? e.ovr : 0) + (e && (hunt.has(e.pos) || noticed(e)) ? 100 : 0) + (focus.has(id) ? 1000 : 0);
  };
  const sp = spentBy(portal, team);
  const budget = portalBudget(state, team);
  const vLeft = Math.max(0, budget.visits - sp.visits.length);
  const cLeft = Math.max(0, budget.calls - sp.calls.length);
  const best = offered.filter((id) => !sp.visits.includes(id) && !sp.calls.includes(id)).sort((x, y) => rank(y) - rank(x));
  for (const id of best.slice(0, vLeft)) pursue(state, team, id, 'visit');
  for (const id of best.slice(vLeft, vLeft + cLeft)) pursue(state, team, id, 'call');
}

/** A school's chart as its staff sees it: the roster (less its entrants) and its HS commits still to join, at their `pub`. */
export function staffChart(state: SeasonState, s: School): Map<Position, number[]> {
  const view = new Map<Position, number[]>([...s.chart].map(([p, c]) => [p, [...c]]));
  const rs = state.recruiting;
  if (!rs || rs.gone) return view;
  const joined = new Set((state.teamState[s.id]?.roster?.in ?? []).map((x) => x.id));
  for (const [id, t] of Object.entries(rs.commits)) {
    if (t !== s.id || joined.has(id)) continue;
    const p = prospect(id);
    if (!p) continue;
    const c = view.get(p.pos) ?? [];
    c.push(p.pub);
    view.set(p.pos, c);
  }
  for (const c of view.values()) c.sort((x, y) => y - x);
  return view;
}

/**
 * Positions a staff must refill: it lost a player this offseason (graduated, declared or to the portal)
 * at least `hunt.gap` better than the starting bar it has left there, counting its commits.
 */
export function hunting(state: SeasonState, team: string, view: Map<Position, number[]>): Set<Position> {
  const lost = new Map<Position, number>();
  for (const d of state.departures?.gone ?? []) if (d.team === team) lost.set(d.pos, Math.max(lost.get(d.pos) ?? 0, d.ovr));
  for (const e of state.portal?.entrants ?? []) {
    if (e.from === team && !(e.out === 'commit' && state.portal!.commits[e.id] === team)) lost.set(e.pos, Math.max(lost.get(e.pos) ?? 0, e.ovr));
  }
  const out = new Set<Position>();
  for (const [pos, ovr] of lost) if (ovr - (view.get(pos)?.[STARTERS[pos] - 1] ?? 0) >= PORTAL.hunt.gap) out.add(pos);
  return out;
}

const portalNews = (state: SeasonState, text: string, teams: string[]): NewsItem => ({ week: state.week, kind: 'portal', text, teams });

/** Move a player between rosters, with his progression, morale and health. A transfer keeps his id. */
function moveAthlete(state: SeasonState, id: string, from: string, to: string): void {
  const a = generatedAthlete(id)!;
  const fr = (state.teamState[from] ??= {});
  const tt = (state.teamState[to] ??= {});
  const taken = baseRoster(state, to);
  // He keeps his number if it's free at his new school.
  const was = baseRoster(state, from).find((x) => x.id === id) ?? a;
  const num = pickJersey(seasonRng(state, 'portal', 'num', id), a.pos, taken, { prestige: prestigeIn(taken, overallRaw(was.r, was.pos)), want: was.num });
  dropFrom(fr, id);
  const r2 = (tt.roster ??= {});
  if (r2.out?.includes(id)) r2.out = r2.out.filter((x) => x !== id);
  else (r2.in ??= []).push({ id, num });
  // Progress and health travel; confidence halves and morale starts fresh.
  const p: Progress = fr.progress?.[id] ?? { xp: 0, lvl: 0, d: {} };
  delete fr.progress?.[id];
  if (p.c) p.c = Math.round(p.c * CONFIDENCE.offseason * 1000) / 1000;
  p.tr = { from, year: state.year };
  (tt.progress ??= {})[id] = p;
  const h = fr.health?.[id];
  if (h !== undefined) (tt.health ??= {})[id] = h;
  delete fr.health?.[id];
  const inj = fr.injuries?.[id];
  if (inj) (tt.injuries ??= {})[id] = inj;
  delete fr.injuries?.[id];
  delete fr.mo?.[id];
  (tt.mo ??= {})[id] = Math.round(clamp(temperament(a).base + PORTAL.freshStart, -1, 1) * 1000) / 1000;
  delete tt.depth;
  tell(state, id, { team: to, from, kind: 'transfer', text: `Transfers from ${teamById(from).school} to ${teamById(to).school}` });
}

/** Take him off a roster (and its week marks and the user's chart). */
function dropFrom(ts: TeamState, id: string): void {
  const r = (ts.roster ??= {});
  if (r.in?.some((e) => e.id === id)) r.in = r.in.filter((e) => e.id !== id);
  else (r.out ??= []).push(id);
  for (const [slot, x] of Object.entries(ts.st ?? {})) if (x === id) delete ts.st![slot];
  delete ts.depth;
}

/** He leaves FBS: off his roster, and his records with him. */
function leaveFbs(state: SeasonState, id: string, from: string): void {
  dropPlayer(state, id, from);
  tell(state, id, { team: from, kind: 'left', text: 'Drops down a level' });
}

/** Off his roster for good (out of FBS, graduated or drafted), with his progress, morale and health. */
export function dropPlayer(state: SeasonState, id: string, from: string): void {
  const ts = (state.teamState[from] ??= {});
  dropFrom(ts, id);
  delete ts.progress?.[id];
  delete ts.mo?.[id];
  delete ts.health?.[id];
  delete ts.injuries?.[id];
}

function sign(state: SeasonState, board: Board, e: PortalEntrant, team: string): void {
  const portal = state.portal!;
  const user = state.config.userTeamId;
  if (team !== e.from) moveAthlete(state, e.id, e.from, team);
  else tell(state, e.id, { team, kind: 'portal', text: `Returns to ${teamById(team).school}` });
  e.out = 'commit';
  onChart(state, board, e.id, team);
  portal.commits[e.id] = team;
  for (const ids of Object.values(portal.offers)) {
    const i = ids.indexOf(e.id);
    if (i >= 0) ids.splice(i, 1);
  }
  if (openSpots(board, team) <= 0) portal.offers[team] = [];
  const a = board.players.get(e.id)!.a;
  if (team === user || e.from === user || a.real || e.ovr >= 85) {
    const verb = team === e.from ? `returns to ${teamById(team).school}` : `commits to ${teamById(team).school}`;
    state.news.push(portalNews(state, `PORTAL: ${athleteName(a)} (${teamById(e.from).abbr} ${e.pos}, ${e.ovr}) ${verb}`, [team, e.from]));
  }
}

/**
 * He commits to `team` as the portal opens, before any round: a player the user reached out to during the
 * season who already had his mind made up (season/poach.ts `poachPortal`).
 */
export function signEarly(state: SeasonState, id: string, team: string): void {
  const portal = state.portal!;
  const e = entrant(portal, id);
  if (!e || e.out) return;
  const board = buildBoard(state);
  (portal.offers[team] ??= []).push(id);
  if (team === state.config.userTeamId) {
    track(portal, id);
    if (WHY.on && e.from !== team) noteWhy(state, board, e, 0, undefined);
  }
  sign(state, board, e, team);
  (portal.log ??= []).push([0, id, team]);
  dropBoard(state);
}

/** Each player with offers picks his best if it clears his bar; stars first, so a filled roster closes. */
/** `score` term by term for a school (what `noteWhy` keeps). */
function scoreTerms(state: SeasonState, board: Board, e: PortalEntrant, team: string): Record<string, number> {
  const portal = state.portal!;
  const pl = board.players.get(e.id)!;
  const s = board.schools.get(team)!;
  const ref = board.schools.get(e.from)?.win;
  const m = motives(pl.a);
  const f = factors(s, pl.a, pl.ovr, undefined, ref);
  const follow = formerPull(state, pl.a, e.from, team);
  return {
    PT: m.PT * f.PT, WIN: m.WIN * f.WIN, DEV: m.DEV * f.DEV, HOME: m.HOME * f.HOME, ROOM: s.room + s.extra, SCHEME: portalCoordTerm(s.cv, pl.a.pos, m),
    FIT: portalFit(s, pl.a), INT: portal.interest[e.id]?.[team] ?? 0, FOLLOW: follow, COACHED: follow ? 0 : coachedPull(state, pl.a, team),
  };
}

/**
 * Why a transfer chose the user (`PortalState.why`): `score`'s terms for the user, and what each gave
 * over the runner-up (`edge`). Display only (season/offseasonReview.ts).
 */
function noteWhy(state: SeasonState, board: Board, e: PortalEntrant, round: number, runner: string | undefined): void {
  const portal = state.portal!;
  const user = state.config.userTeamId;
  const pl = board.players.get(e.id)!;
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const pos = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v > 0.005).map(([k, v]) => [k, r2(v)])) as PortalWhy['terms'];
  const t = scoreTerms(state, board, e, user);
  let edge: PortalWhy['terms'] | undefined;
  if (runner && board.schools.has(runner)) {
    const o = scoreTerms(state, board, e, runner);
    edge = pos(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v - (o[k] ?? 0)])));
  }
  const top = formerCoaches(state, pl.a, e.from, user)[0];
  (portal.why ??= {})[e.id] = {
    round, terms: pos(t), ...(edge ? { edge } : {}), ...(top ? { follow: { id: top.id, role: top.role, now: top.now, n: top.n } } : {}),
    ...(runner ? { runner } : {}),
  };
}

export function decide(state: SeasonState, round: number): void {
  const portal = state.portal!;
  const user = state.config.userTeamId;
  const order = pendingEntrants(portal).sort((a, b) => b.ovr - a.ovr);
  for (const e of order) {
    const board = buildBoard(state);
    const teams = Object.entries(portal.offers).filter(([t, ids]) => ids.includes(e.id) && canSign(board, t, e.pos)).map(([t]) => t);
    if (!teams.length) continue;
    const best = teams.map((t) => ({ t, v: score(state, board, e.id, t) })).sort((a, b) => b.v - a.v)[0];
    if (best.v < signBar(round, e.ovr, teams.length)) continue;
    const mine = portal.offers[user]?.includes(e.id);
    // Why he chose the user, read before the signing moves the chart (display only).
    if (WHY.on && best.t === user && e.from !== user) noteWhy(state, board, e, round, teams.map((t) => ({ t, v: t === best.t ? -Infinity : score(state, board, e.id, t) })).sort((a, b) => b.v - a.v)[0]?.t);
    sign(state, board, e, best.t);
    if (mine) (portal.log ??= []).push([round, e.id, best.t]);
  }
  dropBoard(state);
}

/** Roll who enters, after meetings and promises. Every staff meets its at-risk starters first. */
export function rollEntries(state: SeasonState): void {
  const portal = state.portal!;
  const user = state.config.userTeamId;
  const board = buildBoard(state);
  const odds = new Map<string, EntryOdds>();
  for (const id of board.players.keys()) odds.set(id, entryOdds(state, board, id));
  for (const t of TEAMS) autoLeaving(state, board, t.id, odds);
  const forced = new Set(portal.forced);
  for (const [id, pl] of board.players) {
    // Walk-ons stay, and so do signees who haven't enrolled yet.
    if (walkOn(id) || joinYear(id) === state.year + 1) continue;
    const o = odds.get(id)!;
    const p = sigmoid(o.logit + (portal.adj[id] ?? 0));
    if (forced.has(id) || seasonRng(state, 'portal', 'enter', id)() < p) {
      portal.entrants.push({ id, from: pl.team, pos: pl.a.pos, ovr: pl.ovr });
      tell(state, id, { team: pl.team, kind: 'portal', text: 'Enters the transfer portal' });
    }
  }
  const top = [...portal.entrants].sort((a, b) => b.ovr - a.ovr);
  state.news.push(portalNews(state, `PORTAL: ${portal.entrants.length} players enter the transfer portal`, []));
  const told = new Set<string>();
  for (const e of [...top.slice(0, 5), ...top.filter((e) => e.from === user)]) {
    if (told.has(e.id)) continue;
    told.add(e.id);
    const a = board.players.get(e.id)!.a;
    state.news.push(portalNews(state, `PORTAL: ${athleteName(a)} (${teamById(e.from).abbr} ${e.pos}, ${e.ovr}) enters the portal`, [e.from]));
  }
}

/**
 * The portal closes: the unplaced go back to their old school if it has a spot (unhappy about it), or
 * leave FBS; then a freshman class fills every roster to the cap, short positions first. Both are
 * placeholders until HS recruiting.
 */
const USUAL = new Map<Position, number>(COMPOSITION);

export function closePortal(state: SeasonState): void {
  const portal = state.portal!;
  const board = buildBoard(state);
  for (const e of pendingEntrants(portal).sort((a, b) => b.ovr - a.ovr)) {
    // His school takes him back only where it's short of its usual count: signing day, next, fills the rest.
    const short = (board.schools.get(e.from)!.count.get(e.pos) ?? 0) < USUAL.get(e.pos)!;
    if (short && rosterRoom(board, e.from) - 1 >= needAfter(board, e.from, e.pos)) {
      e.out = 'return';
      tell(state, e.id, { team: e.from, kind: 'portal', text: `No offer to his liking: back to ${teamById(e.from).school}` });
      onChart(state, board, e.id, e.from);
      const ts = (state.teamState[e.from] ??= {});
      const a = board.players.get(e.id)!.a;
      (ts.mo ??= {})[e.id] = Math.round(clamp(moraleOf(ts, a) - PORTAL.returnHit, -1, 1) * 1000) / 1000;
    } else {
      e.out = 'gone';
      leaveFbs(state, e.id, e.from);
    }
  }
  dropBoard(state);
  const placed = portal.entrants.filter((e) => e.out === 'commit').length;
  state.news.push(portalNews(state, `PORTAL CLOSES: ${placed} of ${portal.entrants.length} entrants signed with a new school`, []));
}

/**
 * Placeholder freshmen (`makeFreshman`) fill each roster to the cap: positions under their minimum
 * first, then the furthest under its usual count. They stand in for a recruiting class.
 */
export function refillFreshmen(state: SeasonState): void {
  for (const t of TEAMS) {
    makeRoomForMinimums(state, t.id);
    const roster = baseRoster(state, t.id);
    if (roster.length >= PORTAL.rosterMax) continue;
    const count = new Map<Position, number>();
    for (const a of roster) count.set(a.pos, (count.get(a.pos) ?? 0) + 1);
    const taken: { num: number; pos: Position }[] = [...roster];
    const ts = (state.teamState[t.id] ??= {});
    const r = (ts.roster ??= {});
    const rng = seasonRng(state, 'portal', 'freshman', t.id);
    for (let n = 0, size = roster.length; size < PORTAL.rosterMax; n++, size++) {
      const short = POSITIONS.find((p) => (count.get(p) ?? 0) < MIN_COUNT[p]);
      const pos = short ?? COMPOSITION.map(([p, c]) => [p, c - (count.get(p) ?? 0)] as const).sort((a, b) => b[1] - a[1])[0][0];
      const id = freshmanId(t.id, state.year + 1, pos, n);
      const num = pickJersey(rng, pos, taken, { prestige: 0.1 });
      taken.push({ num, pos });
      (r.in ??= []).push({ id, num });
      count.set(pos, (count.get(pos) ?? 0) + 1);
    }
  }
}

/**
 * A full roster with a position under its minimum (the portal took its players and the signed class
 * filled the room): the staff let the lowest player go at the position furthest over its usual count,
 * so a placeholder freshman can fill the hole.
 */
function makeRoomForMinimums(state: SeasonState, team: string): void {
  for (;;) {
    const roster = baseRoster(state, team);
    const count = new Map<Position, number>();
    for (const a of roster) count.set(a.pos, (count.get(a.pos) ?? 0) + 1);
    const short = POSITIONS.filter((p) => (count.get(p) ?? 0) < MIN_COUNT[p]).reduce((s, p) => s + MIN_COUNT[p] - (count.get(p) ?? 0), 0);
    if (!short || roster.length + short <= PORTAL.rosterMax) return;
    const usual = new Map(COMPOSITION);
    const [pos] = [...count].filter(([p, c]) => c > MIN_COUNT[p]).sort((a, b) => b[1] - usual.get(b[0])! - (a[1] - usual.get(a[0])!))[0];
    const cut = roster.filter((a) => a.pos === pos && joinYear(a.id) !== state.year + 1).sort((a, b) => overall(a.r, a.pos) - overall(b.r, b.pos))[0]
      ?? roster.filter((a) => a.pos === pos).sort((a, b) => overall(a.r, a.pos) - overall(b.r, b.pos))[0];
    leaveFbs(state, cut.id, team);
  }
}

/**
 * Last season's promises: kept lifts his morale; broken drops it hard and pushes him toward this
 * portal. A promise from a team he's since left is void.
 */
export function judgePromises(state: SeasonState): { kept: number; broken: number } {
  let kept = 0;
  let broken = 0;
  for (const [team, ts] of Object.entries(state.teamState)) {
    for (const [id, p] of Object.entries(ts.progress ?? {})) {
      // Meeting promises are the user's, judged first (season/meetings.ts `judgeMeetingPromises`).
      if (!p.pr || p.pr.m || p.pr.year !== state.year) continue;
      const pr = p.pr;
      delete p.pr;
      if (pr.to !== team) continue;
      const gp = ts.gp ?? 0;
      const gs = p.gs ?? 0;
      const ok = pr.kind === 'start' ? gs >= PORTAL.promise.startShare * gp : gs >= Math.max(1, PORTAL.promise.snapsShare * gp);
      const a = { id };
      const m = moraleOf(ts, a) + (ok ? PORTAL.promise.kept : -PORTAL.promise.broken);
      (ts.mo ??= {})[id] = Math.round(clamp(m, -1, 1) * 1000) / 1000;
      if (ok) kept++;
      else {
        broken++;
        p.pb = state.year;
      }
    }
  }
  return { kept, broken };
}
