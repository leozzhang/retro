import { seasonCulture } from './culture';
import { athleteName, buildDepth, buildSquad, starters, TEAM_WEIGHTS, teamRatingsRaw, type Squad } from '../data/depth';
import type { Athlete } from '../data/athletes';
import { TEAMS, teamById } from '../data/teams';
import { hashString } from '../engine/math';
import { overall, SLOT_POS } from '../data/positions';
import { DEF_SLOTS, OFF_SLOTS } from './grades';
import { coachEdge, headDevelopZ, headRecruitZ } from './coaching';
import { moraleOf } from './morale';
import { coachTenure, yearExtras } from './program';
import { records } from './standings';
import { classRanks } from './recruiting';
import { standingOf } from './standing';
import type { NewsItem, SeasonState, YearWhy } from './types';
import { headCoachFor, squadFor } from './world';

/**
 * A program's story: why it rose or fell (docs/PROGRAM.md, "Story"). Two halves:
 * - the facts, taken as each season opens (`openWhy`) and closes (`closeWhy`) into `TeamYear.why`;
 * - the telling (`whyProgram`), reading them back. Display only: nothing in the sim reads either.
 */

const SLOTS = [...OFF_SLOTS, ...DEF_SLOTS];
const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;

/** HS signees' ids carry their class: `r2027.<salt>.<n>` (data/recruits.ts). */
const hsClass = (id: string): number | undefined => {
  const m = /^r(\d+)\./.exec(id);
  return m ? Number(m[1]) : undefined;
};

/** Team overall with everyone healthy (unrounded): the roster's talent, apart from who's hurt today. */
export function healthyOvr(sq: Squad): number {
  const athletes = sq.athletes.map((a) => ({ ...a, injury: null, health: undefined }) as Athlete);
  return teamRatingsRaw({ team: sq.team, athletes, depth: buildDepth(athletes) }).ovr;
}

/** The starters of a healthy depth chart, by slot. */
function healthyStarters(sq: Squad): Athlete[] {
  const athletes = sq.athletes.map((a) => ({ ...a, injury: null, health: undefined }) as Athlete);
  const s = starters({ team: sq.team, athletes, depth: buildDepth(athletes) });
  return SLOTS.map((k) => s[k]).filter((a): a is Athlete => !!a);
}

/**
 * The opener's facts for every team (`SeasonState.pre`): talent, the QB, standing, and after a real
 * offseason (`prev`) the roster's turnover: last season's starters back and lost, transfers and classes
 * starting, and the class that just enrolled.
 */
export function openWhy(prev: SeasonState | undefined, state: SeasonState): void {
  const pre: NonNullable<SeasonState['pre']> = {};
  // Last season's starters by team, from the careers (season/career.ts archives every roster player's role).
  const lastStart = new Map<string, Set<string>>();
  if (prev) {
    for (const [id, c] of Object.entries(state.careers ?? {})) {
      for (let i = c.seasons.length - 1; i >= 0; i--) {
        const r = c.seasons[i];
        if (r.year < prev.year) break;
        if (r.year !== prev.year || r.role !== 'starter') continue;
        let s = lastStart.get(r.team);
        if (!s) lastStart.set(r.team, (s = new Set()));
        s.add(id);
      }
    }
  }
  const gone = new Map((prev?.departures?.gone ?? []).map((g) => [g.id, g.why]));
  const pcommits = prev?.portal?.commits ?? {};
  const outBy = new Set((prev?.portal?.entrants ?? []).filter((e) => pcommits[e.id] && pcommits[e.id] !== e.from).map((e) => e.id));
  const ranks = prev?.recruiting?.cls === state.year ? classRanks(prev) : [];
  const rankOf = new Map(ranks.map((r, i) => [r.team, i + 1]));
  for (const t of TEAMS) {
    const id = t.id;
    const sq = squadFor(state, id);
    const st = healthyStarters(sq);
    const qb = st.find((a) => a.pos === 'QB');
    const w: Partial<YearWhy> = { o0: r1(healthyOvr(sq)), st: r1(standingOf(state, id)) };
    if (qb) {
      w.qb = qb.id;
      w.qo = overall(qb.r, 'QB');
    }
    if (prev) {
      const on = new Set(sq.athletes.map((a) => a.id));
      const last = lastStart.get(id) ?? new Set<string>();
      let ret = 0;
      const lost: [number, number, number] = [0, 0, 0];
      for (const pid of last) {
        if (on.has(pid)) ret++;
        else if (gone.get(pid) === 'grad') lost[0]++;
        else if (gone.get(pid) === 'declare') lost[1]++;
        else if (outBy.has(pid)) lost[2]++;
      }
      w.ret = ret;
      w.lost = lost;
      // A new QB: he didn't start here last season.
      if (qb && !last.has(qb.id)) w.qn = 1;
      const tin = st.filter((a) => pcommits[a.id] === id);
      if (tin.length) {
        w.tin = tin.length;
        w.ttop = tin.sort((a, b) => overall(b.r, b.pos) - overall(a.r, a.pos))[0].id;
      }
      const cs = new Map<number, number>();
      for (const a of st) {
        const y = hsClass(a.id);
        // Signed here: every season of his career at this school.
        if (y && (state.careers?.[a.id]?.seasons ?? []).every((r) => r.team === id)) cs.set(y, (cs.get(y) ?? 0) + 1);
      }
      const csl = [...cs].filter(([, n]) => n >= 2).sort((a, b) => a[0] - b[0]);
      if (csl.length) w.cs = csl;
      const cr = rankOf.get(id);
      if (cr) w.cr = cr;
    }
    pre[id] = w;
  }
  state.pre = pre;
}

/** A team's season facts as it ends: the opener's half (if the save has it) and the end's. */
export function closeWhy(state: SeasonState, id: string): YearWhy {
  const sq = squadFor(state, id);
  const ts = state.teamState[id];
  const user = id === state.config.userTeamId;
  const games = state.games.filter((g) => g.result && (g.home === id || g.away === id)).length;
  // Starter-weeks lost: each injured starter's weeks out, up to the games left when he went down.
  let inj = 0;
  for (const e of state.injuryLog ?? []) {
    if (e.team !== id || !e.starter) continue;
    const left = state.games.filter((g) => g.week > e.week && (g.home === id || g.away === id)).length;
    inj += Math.min(e.season ? left : e.weeks, left);
  }
  const mo = sq.athletes.length ? sq.athletes.reduce((s, a) => s + moraleOf(ts, a), 0) / sq.athletes.length : 0;
  const pre = state.pre?.[id] ?? {};
  const out: YearWhy = {
    ...pre,
    o1: r1(healthyOvr(sq)),
    lk: r2(ts?.xw ?? 0),
    hc: user ? 'you' : headCoachFor(state, id).id,
    hy: coachTenure(state, id).year,
    st: pre.st ?? r1(standingOf(state, id)),
    mo: r2(mo),
  };
  if (inj) out.inj = inj;
  const cu = seasonCulture(state, id);
  if (cu.ys !== undefined) out.ys = cu.ys;
  if (cu.bn !== undefined) out.bn = cu.bn;
  const ge = user ? 0 : r1(coachEdge(state, id));
  if (ge) out.ge = ge;
  if (!games) delete out.mo;
  return out;
}

// ------------------------------------------------------------------ the telling

/**
 * The story's dials:
 * - `winsPerOvr`: wins a 12-game season per point of team overall against the league, before the
 *   dynasty's own seasons fit it (`winsFit`), for talent and the head coach's game-day edge alike;
 * - `span`: seasons the story looks back over; `liveGames` games a season in progress needs to count;
 * - `season`, `move`: wins (a 12-game season) off the program's normal in its latest season, or a season
 *   over the span, that make a shift worth explaining; `peers`: programs with the nearest generated
 *   rosters whose dynasty average is the normal (`normalOf`);
 * - `minPart`: wins a season a reason needs to be told;
 * - `spotlight`: risers and fallers in the preseason's PROGRAM SPOTLIGHT news;
 * - `history`, `underdog`: prestige bars for the luck stories that need a storied program or a small one.
 */
export const PROGRAM_STORY = {
  winsPerOvr: 0.4,
  span: 3,
  liveGames: 5,
  season: 3.5,
  move: 2.5,
  peers: 15,
  minPart: 0.25,
  spotlight: 2,
  history: 75,
  underdog: 60,
};

/**
 * Made-up reasons for another program's run that the sim calls luck: life around the program, not the
 * games, so they never contradict the page. `need`: 'history' for a program with prestige at least
 * `PROGRAM_STORY.history`, 'underdog' for one below `underdog`. Never told of the user's program.
 */
export interface LuckStory { text: string; need?: 'history' | 'underdog' }
export const LUCK_UP: LuckStory[] = [
  { text: `The whole roster signed a shoe and apparel deal, and they've played like they have to earn the free cleats.` },
  { text: `A local car dealer gave every starter a truck, and the offensive line's carpool has become the best chemistry drill on the team.` },
  { text: `A booster opened a players-only steakhouse next to the facility. Nobody has missed a meal, or a lift, since.` },
  { text: `The NIL collective started paying bonuses for team wins instead of stats, and suddenly everybody blocks.` },
  { text: `New sleep pods went into the football building. The players swear by the naps, and the trainers swear by the numbers.` },
  { text: `A new dining hall with a nutritionist who actually cooks: the line put on muscle, and nobody's cramping in the fourth quarter.` },
  { text: `The weight room got air conditioning for the first time in thirty years, and the summer workouts actually happened.` },
  { text: `The new indoor practice facility opened, and they haven't lost a practice to the weather since.` },
  { text: `The new strength coach is an ex-Marine, and the players say the fourth quarter feels easy after his summer.` },
  { text: `The team chaplain, a lineman from the '80s, has become the most quoted man in every postgame locker room.` },
  { text: `A sports psychologist was hired quietly in the spring, and the team stopped tightening up when it matters.` },
  { text: `The seniors started a players-only Tuesday dinner, and the freshmen haven't missed one.` },
  { text: `A former pro star came back to finish his degree, and he spends every afternoon with the position groups.`, need: 'history' },
  { text: `A few players' podcast went viral, and the crowds, the recruits and the swagger followed.` },
  { text: `A stray dog wandered into fall camp and became the team dog. It hasn't seen a loss up close since.` },
  { text: `The head coach found a legendary predecessor's lucky ring in a desk drawer, and he wears it every Saturday.`, need: 'history' },
  { text: `The preseason magazine picked them near the bottom of the conference, and that page is taped inside every locker.`, need: 'underdog' },
  { text: `The diner downtown names a pancake after each week's hero, and every player wants on that menu.`, need: 'underdog' },
];
export const LUCK_DOWN: LuckStory[] = [
  { text: `Constant construction outside the athletes' dorm has wrecked everyone's sleep: the jackhammers start at 6 a.m.` },
  { text: `The new athletes' dorm opened late, and half the team spent the fall in a hotel across town.` },
  { text: `Mold closed the football building's locker room for weeks, and the team dressed in a parking garage.` },
  { text: `The weight room flooded in the summer, and the off-season program never recovered.` },
  { text: `The dining hall changed vendors. Players say they're living on gas-station food, and it shows in the fourth quarter.` },
  { text: `The NIL collective promised more than it paid, and half the roster is quietly arguing about money.` },
  { text: `One star's huge deal became locker-room gossip, and the offensive line noticed whose faces weren't on the billboards.` },
  { text: `The shoe deal switched brands, and the players blame the new cleats for every slip.` },
  { text: `A feud between the two biggest boosters split the donors, and the program is caught in the middle.` },
  { text: `A documentary crew followed the team all season, and the players admit some of them played for the cameras.` },
  { text: `Two starters started a rap feud on social media, and the locker room picked sides.` },
  { text: `A scandal elsewhere on campus put the school in the headlines every week, and the players couldn't escape the questions.` },
  { text: `The head coach's name keeps coming up for pro jobs, and the players can tell his mind is somewhere else.` },
  { text: `Conference realignment rumors have everybody looking at next year instead of this one.` },
  { text: `The founder's statue was moved for a parking lot, and the fans date the slide to that very week.`, need: 'history' },
  { text: `A stomach bug kept sweeping the roster at the worst possible times, and the trainers still can't find the source.` },
  { text: `The team charter is cursed: delays, a diversion, a hotel fire alarm at 3 a.m. before a road game.` },
  { text: `The band changed the fight song's arrangement, and the old-timers refuse to forgive it.`, need: 'history' },
  { text: `New turf went in over the summer. The players swear it's slippery, and the groundskeeper has stopped answering his phone.` },
  { text: `The school retired its live mascot, and nobody can convince the fan base that's a coincidence.`, need: 'history' },
];
const P = PROGRAM_STORY;

export type ReasonKind =
  | 'luck' | 'coach' | 'develop' | 'qb' | 'transfers' | 'classes' | 'holdovers' | 'walkons' | 'experience' | 'injuries'
  | 'room' | 'newCoach' | 'recruiter';

/** One reason a program moved, told the way its fans would tell it. */
export interface Reason {
  kind: ReasonKind;
  /** How much it explains, in wins a season, signed with the direction it pushed. */
  v: number;
  text: string;
  /** Teams named in the text, for links. */
  teams?: string[];
}

export interface ProgramWhy {
  /** Wins a 12-game season off the program's normal: its latest season, and the span's mean. */
  season: number;
  span: number;
  /** The program's normal, wins a 12-game season. */
  normal: number;
  /** The span's gap in parts: talent, luck, game day, and the rest. */
  split: { talent: number; luck: number; coach: number; other: number };
  /** Every reason with something to say, strongest first in the direction the program moved. */
  reasons: Reason[];
  /** The direction to explain: +1 up, -1 down, 0 nothing to explain. */
  dir: number;
}

/** A dynasty season with its facts, oldest first (this one while it's played, once it has 3+ games). */
interface Row {
  year: number;
  w: number;
  l: number;
  close?: [number, number];
  why?: YearWhy;
  live?: boolean;
}

function rowsOf(state: SeasonState, id: string): Row[] {
  const out: Row[] = [];
  for (const h of state.history) {
    const y = h.teams?.[id];
    if (y) out.push({ year: h.year, w: y.w, l: y.l, close: y.close, why: y.why });
  }
  if (!state.history.some((h) => h.year === state.year)) {
    const r = records(state).get(id)!;
    if (r.w + r.l >= P.liveGames) {
      const ex = yearExtras(state, id);
      out.push({ year: state.year, w: r.w, l: r.l, close: ex.close, why: closeWhy(state, id), live: true });
    }
  }
  return out;
}

/** League means of a season's facts (cached per season row set). */
const leagueCache = new WeakMap<object, Map<number, { o0: number; o1: number; ret: number; inj: number; tin: number; grow: number }>>();
function league(state: SeasonState, year: number): { o0: number; o1: number; ret: number; inj: number; tin: number; grow: number } | undefined {
  let m = leagueCache.get(state.history);
  if (!m) leagueCache.set(state.history, (m = new Map()));
  const hit = m.get(year);
  if (hit) return hit;
  const h = state.history.find((x) => x.year === year);
  const ws = h ? TEAMS.map((t) => h.teams?.[t.id]?.why).filter((w): w is YearWhy => !!w) : TEAMS.map((t) => state.pre?.[t.id]).filter((w): w is Partial<YearWhy> => !!w) as YearWhy[];
  if (!ws.length) return undefined;
  const mean = (f: (w: YearWhy) => number | undefined) => {
    const xs = ws.map(f).filter((x): x is number => x !== undefined);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  };
  const out = { o0: mean((w) => w.o0), o1: mean((w) => w.o1), ret: mean((w) => w.ret), inj: mean((w) => w.inj ?? 0), tin: mean((w) => w.tin ?? 0), grow: mean((w) => (w.o0 !== undefined && w.o1 !== undefined ? w.o1 - w.o0 : undefined)) };
  if (h) m.set(year, out);
  return out;
}

/**
 * Wins against talent across the dynasty's seasons: wins a 12-game season = `a` + `b` x (preseason
 * overall - the league's), and each conference's schedule as its teams' mean wins over that line, less
 * their luck. Before any season, `winsPerOvr` and no schedule.
 */
interface Fit { a: number; b: number; conf: Map<string, number> }
const fitCache = new WeakMap<object, { len: number; fit: Fit }>();
function winsFit(state: SeasonState): Fit {
  const hit = fitCache.get(state.history);
  if (hit && hit.len === state.history.length) return hit.fit;
  const pts: { x: number; y: number; lk: number; conf: string }[] = [];
  for (const h of state.history) {
    const lg = league(state, h.year);
    if (!lg) continue;
    for (const t of TEAMS) {
      const y = h.teams?.[t.id];
      if (!y?.why || y.why.o0 === undefined || y.w + y.l === 0) continue;
      pts.push({ x: y.why.o0 - lg.o0, y: (y.w * 12) / (y.w + y.l), lk: (y.why.lk * 12) / (y.w + y.l), conf: y.conf });
    }
  }
  let fit: Fit = { a: 6, b: P.winsPerOvr, conf: new Map() };
  if (pts.length >= 100) {
    const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const sxy = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
    const sxx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
    const b = sxx ? sxy / sxx : P.winsPerOvr;
    const a = my - b * mx;
    const by = new Map<string, number[]>();
    for (const p of pts) {
      let xs = by.get(p.conf);
      if (!xs) by.set(p.conf, (xs = []));
      xs.push(p.y - a - b * p.x - p.lk);
    }
    fit = { a, b, conf: new Map([...by].map(([c, xs]) => [c, xs.reduce((s, v) => s + v, 0) / xs.length])) };
  }
  fitCache.set(state.history, { len: state.history.length, fit });
  return fit;
}

/**
 * A program's normal, wins a 12-game season: what the `peers` programs whose generated rosters are
 * nearest its own (itself included) have averaged over the dynasty's seasons. Before any, the fit's line.
 */
const normalCache = new WeakMap<object, { len: number; map: Map<string, number> }>();
function normalOf(state: SeasonState, id: string): number {
  const hit = normalCache.get(state.history);
  if (hit && hit.len === state.history.length) return hit.map.get(id)!;
  const map = new Map<string, number>();
  const fit = winsFit(state);
  const order = TEAMS.map((t) => t.id).sort((a, b) => base(a).ovr - base(b).ovr);
  const mean = new Map(order.map((t) => {
    const ws = state.history.map((h) => h.teams?.[t]).filter((y): y is NonNullable<typeof y> => !!y && y.w + y.l > 0).map((y) => (12 * y.w) / (y.w + y.l));
    return [t, ws.length ? ws.reduce((a, x) => a + x, 0) / ws.length : undefined] as const;
  }));
  order.forEach((t, i) => {
    const h = Math.floor(P.peers / 2);
    const lo = Math.max(0, Math.min(i - h, order.length - P.peers));
    const xs = order.slice(lo, lo + P.peers).map((x) => mean.get(x)).filter((x): x is number => x !== undefined);
    map.set(t, xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : fit.a + fit.b * (base(t).ovr - baseMean) + (fit.conf.get(teamById(t).conference) ?? 0));
  });
  normalCache.set(state.history, { len: state.history.length, map });
  return map.get(id)!;
}

/** The generated rosters' talent: the league as the game began, each program at its normal. */
let baseCache: Map<string, { ovr: number; slots: Map<string, number> }> | undefined;
let baseMean = 0;
function base(id: string): { ovr: number; slots: Map<string, number> } {
  if (!baseCache) {
    baseCache = new Map();
    for (const t of TEAMS) {
      const sq = buildSquad(t);
      const s = starters(sq);
      baseCache.set(t.id, { ovr: healthyOvr(sq), slots: new Map(SLOT_W.map(([k]) => [k, s[k] ? overall(s[k].r, SLOT_POS[k]) : 0])) });
    }
    baseMean = [...baseCache.values()].reduce((a, b) => a + b.ovr, 0) / baseCache.size;
  }
  return baseCache.get(id)!;
}

/** Each starting slot's share of team overall (`teamRatings`: 45% offense, 45% defense, 10% the kickers). */
const SLOT_W: [string, number][] = (() => {
  const unit = (w: Record<string, number>, share: number) => {
    const tot = Object.values(w).reduce((a, b) => a + b, 0);
    return Object.entries(w).map(([k, v]) => [k, (share * v) / tot] as [string, number]);
  };
  return [...unit(TEAM_WEIGHTS.off, 0.45), ...unit(TEAM_WEIGHTS.def, 0.45), ...unit(TEAM_WEIGHTS.st, 0.1)];
})();

/** Where a starter came from. */
type Origin = { kind: 'transfer'; from: string } | { kind: 'class'; year: number } | { kind: 'holdover' } | { kind: 'walkon' };
function originOf(state: SeasonState, id: string, a: Athlete): Origin {
  const rows = state.careers?.[a.id]?.seasons ?? [];
  const elsewhere = rows.find((r) => r.team !== id);
  const y = hsClass(a.id);
  if (elsewhere) return { kind: 'transfer', from: elsewhere.team };
  if (y) return { kind: 'class', year: y };
  if (/-[wf]\d+\./.test(a.id)) return { kind: 'walkon' };
  const home = /^([a-z0-9]+)-\d+$/.exec(a.id)?.[1];
  if (home && home !== id) return { kind: 'transfer', from: home };
  return { kind: 'holdover' };
}

const STATE_NAME: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'D.C.',
  FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
  ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska',
  NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas',
  UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

const sgn = (x: number) => (x >= 0 ? '+' : '-');
const fw = (x: number) => `${sgn(x)}${Math.abs(x).toFixed(1)}`;
const pick = <T>(xs: T[], key: string): T => xs[hashString(key) % xs.length];
const school = (id: string) => teamById(id).school;

/** A season's tag for the history table: the fact that stands out most. */
export function seasonTag(state: SeasonState, year: number, w: YearWhy | undefined): string {
  if (!w) return '';
  const lg = league(state, year);
  const c: [number, string][] = [];
  c.push([Math.abs(w.lk) / 1.5, `${fw(w.lk)} WINS OF LUCK`]);
  if (w.hy === 1 && w.hc !== 'you') c.push([1.2, 'NEW HEAD COACH']);
  if (w.qn) c.push([0.9, 'NEW STARTING QB']);
  if (w.tin && lg) c.push([(w.tin - lg.tin) / 3, `${w.tin} TRANSFERS START`]);
  if (w.ret !== undefined && lg) c.push([(lg.ret - w.ret) / 4, `${w.ret} STARTERS BACK`]);
  if (w.cr && w.cr <= 15) c.push([(16 - w.cr) / 10, `NO. ${w.cr} CLASS ARRIVES`]);
  if (w.inj && lg && lg.inj) c.push([(w.inj - lg.inj) / Math.max(4, lg.inj), `${w.inj} STARTER-WEEKS HURT`]);
  const best = c.sort((a, b) => b[0] - a[0])[0];
  return best && best[0] >= 1 ? best[1] : '';
}

/** Why a program is where it is: its last few seasons against its normal, and what made the difference. */
export function whyProgram(state: SeasonState, id: string): ProgramWhy {
  const span = rowsOf(state, id).slice(-P.span);
  const user = id === state.config.userTeamId;
  const fit = winsFit(state);
  const kw = fit.b;
  const per12 = (r: Row) => (12 * r.w) / Math.max(1, r.w + r.l);
  // The normal: the sim's expected wins for the program's generated roster in its conference.
  const b = base(id);
  const normal = normalOf(state, id);
  const out: ProgramWhy = { season: 0, span: 0, normal, split: { talent: 0, luck: 0, coach: 0, other: 0 }, reasons: [], dir: 0 };
  if (!span.length) return out;
  out.season = per12(span[span.length - 1]) - normal;
  out.span = span.reduce((a, r) => a + per12(r), 0) / span.length - normal;
  // Explain the latest season when it's the bigger shift, else the span.
  const big = Math.abs(out.season) / P.season >= Math.abs(out.span) / P.move ? out.season : out.span;
  out.dir = Math.abs(out.season) >= P.season || Math.abs(out.span) >= P.move ? Math.sign(big) : 0;
  const dir = out.dir || Math.sign(out.span) || 1;
  const why = span.map((r) => r.why).filter((w): w is YearWhy => !!w);
  const scale = (r: Row) => 12 / Math.max(1, r.w + r.l);
  const luck = why.length ? span.reduce((a, r) => a + (r.why?.lk ?? 0) * scale(r), 0) / span.length : 0;
  const coachW = why.length ? (why.reduce((a, w) => a + (w.ge ?? 0), 0) / span.length) * kw : 0;
  const last = why[why.length - 1];
  const lg = last ? league(state, span[span.length - 1].year) : undefined;
  const rels = span.map((r) => {
    const l = r.why && league(state, r.year);
    return r.why?.o0 !== undefined && l ? r.why.o0 - l.o0 : undefined;
  }).filter((x): x is number => x !== undefined);
  const talent = rels.length ? (rels.reduce((a, x) => a + x, 0) / rels.length - (b.ovr - baseMean)) * kw : 0;
  out.split = { talent, luck, coach: coachW, other: out.span - talent - luck - coachW };
  const reasons = out.reasons;
  const key = `${id}:${state.year}`;
  const hc = headCoachFor(state, id);
  const coach = user ? 'the head coach' : `${hc.first} ${hc.last}`;
  const ten = coachTenure(state, id);

  // ---- luck, told by the one-score games; another program's gets a made-up reason (LUCK_UP / LUCK_DOWN)
  const close = span.reduce((a, r) => [a[0] + (r.close?.[0] ?? 0), a[1] + (r.close?.[1] ?? 0)], [0, 0]);
  const [cw, cl] = close;
  if (Math.abs(luck) >= P.minPart) {
    const edge = luck > 0 ? cw - cl : cl - cw;
    let text: string;
    if (user) {
      text = luck > 0
        ? edge >= 3
          ? pick([`${cw}-${cl} in one-score games. Fans call it belief; the film calls it a few bounces going their way.`, `They don't panic: ${cw}-${cl} in one-score games, and the sideline looks calmer in the fourth quarter than the first.`], `${key}:luck`)
          : pick([`Every loose ball seems to bounce their way, and a kicker nobody can rattle has done the rest.`, `A schedule that broke right and a few bounces that went their way. Nobody's asking questions.`], `${key}:luck`)
        : edge >= 3
          ? pick([`${cw}-${cl} in one-score games: the doinks, the replay reversals. Fans swear this team is better than its record.`, `A cursed run: ${cl} one-score losses, and the fans have a name for it that isn't printable.`], `${key}:luck`)
          : pick([`Nothing bounces their way: the tipped passes, the fumbles, the missed chip shots. Fans swear this team is better than its record.`, `The injuries came at the wrong times and the bounces went the other way. The film says they're better than this.`], `${key}:luck`);
    } else {
      // One story a run: keyed by the season the run (seasons on this side of the normal) began.
      const side = Math.sign(luck);
      const all = rowsOf(state, id);
      let start = all.length - 1;
      while (start > 0 && Math.sign(per12(all[start - 1]) - normal) === side) start--;
      const prestige = teamById(id).profile.prestige;
      const fits = (s: LuckStory) => !s.need || (s.need === 'history' ? prestige >= P.history : prestige < P.underdog);
      const story = pick((luck > 0 ? LUCK_UP : LUCK_DOWN).filter(fits), `${id}:${all[start].year}:luckstory`).text;
      text = edge >= 3 ? `${cw}-${cl} in one-score games, and the fans have a theory. ${story}` : story;
    }
    reasons.push({ kind: 'luck', v: luck, text });
  }
  // ---- the head coach on game day
  if (!user && Math.abs(coachW) >= P.minPart) {
    reasons.push({
      kind: 'coach', v: coachW,
      text: coachW > 0 ? `${coach} out-coaches people. Fans swear his game plans are worth a win or two every fall.` : `Game days under ${coach} have been a mess: the clock, the play calls, the halftime adjustments that never come.`,
    });
  }
  // ---- talent by who fills the starting slots now, against the roster the program started with
  const sq = squadFor(state, id);
  const healthy = sq.athletes.map((a) => ({ ...a, injury: null, health: undefined }) as Athlete);
  const st = starters({ team: sq.team, athletes: healthy, depth: buildDepth(healthy) });
  const drift = (lg ? (last?.o0 !== undefined ? lg.o0 : lg.o1) : baseMean) - baseMean;
  const parts = new Map<string, { v: number; n: number; who: { a: Athlete; o: number; from?: string }[]; year?: number }>();
  for (const [slot, sw] of SLOT_W) {
    const a = st[slot];
    if (!a) continue;
    const o = overall(a.r, SLOT_POS[slot]);
    const org = originOf(state, id, a);
    const k = slot === 'QB' ? 'qb' : org.kind === 'class' ? `class:${org.year}` : org.kind;
    let x = parts.get(k);
    if (!x) parts.set(k, (x = { v: 0, n: 0, who: [], year: org.kind === 'class' ? org.year : undefined }));
    x.v += sw * (o - (b.slots.get(slot) ?? o) - drift) * kw;
    x.n++;
    x.who.push({ a, o, from: org.kind === 'transfer' ? org.from : undefined });
  }
  // Scale the slots' parts to the measured talent (the slots leave out returners and rounding).
  const slotSum = [...parts.values()].reduce((a, p) => a + p.v, 0);
  const k = Math.abs(slotSum) > 0.05 && Math.sign(slotSum) === Math.sign(talent) ? talent / slotSum : 1;
  const qb = parts.get('qb');
  if (qb?.who[0] && Math.abs(qb.v * k) >= P.minPart) {
    const q = qb.who[0];
    const v = qb.v * k;
    reasons.push({
      kind: 'qb', v, teams: q.from ? [q.from] : undefined,
      text: v > 0
        ? `${athleteName(q.a)}${q.from ? `, the transfer from ${school(q.from)},` : ''} has changed everything at quarterback.`
        : `It starts at quarterback: ${athleteName(q.a)} hasn't been the answer, and fans have started chanting for the backup.`,
    });
  }
  const tr = parts.get('transfers') ?? parts.get('transfer');
  if (tr && Math.abs(tr.v * k) >= P.minPart) {
    const v = tr.v * k;
    const best = tr.who.sort((x, y) => y.o - x.o)[0];
    reasons.push({
      kind: 'transfers', v, teams: [best.from!],
      text: v > 0
        ? `The portal rebuilt this team: ${tr.n} transfers start, led by ${athleteName(best.a)} from ${school(best.from!)}.`
        : `The portal hasn't paid off: ${tr.n} transfers start, and they haven't replaced the players who left.`,
    });
  }
  const classes = [...parts.entries()].filter(([kk]) => kk.startsWith('class:')).map(([, p]) => p).sort((x, y) => y.n - x.n);
  const clsV = classes.reduce((a, p) => a + p.v * k, 0);
  if (classes.length && Math.abs(clsV) >= P.minPart) {
    const rankOf = (y: number) => state.history.find((h) => h.year === y)?.teams?.[id]?.why?.cr ?? (y === state.year ? state.pre?.[id]?.cr : undefined);
    const top = classes[0];
    const r = rankOf(top.year!);
    const n = classes.reduce((a, p) => a + p.n, 0);
    reasons.push({
      kind: 'classes', v: clsV,
      text: clsV > 0
        ? `The ${top.year} recruiting class${r ? ` (No. ${r} in the country)` : ''} has grown up: ${top.n} of them start now.`
        : `The recent recruiting classes haven't delivered: only ${n} starters signed here out of high school, and it shows in the trenches.`,
    });
    // A great recruiter with a home state behind him: the classes' story, told as his.
    const pipe = Object.entries(state.teamState[id]?.pipe ?? {}).sort((x, y) => y[1] - x[1])[0];
    if (clsV > 0 && !user && pipe && pipe[1] >= 0.35 && headRecruitZ(state, id) >= 0.8) {
      const where = STATE_NAME[pipe[0]] ?? pipe[0];
      reasons.push({
        kind: 'recruiter', v: clsV * 1.1,
        text: pick([
          `${coach} is a legend in ${where}: he played eight seasons in the pros, every high school coach in the state takes his call, and the ${top.year} class is the proof.`,
          `In ${where}, ${coach} is family. He coached half the state's high school coaches, and their best players keep signing with him.`,
        ], `${key}:pipe`),
      });
    }
  }
  const hold = parts.get('holdover');
  if (hold && Math.abs(hold.v * k) >= P.minPart) {
    const v = hold.v * k;
    reasons.push({ kind: 'holdovers', v, text: v > 0 ? `The veterans who stuck around grew into a real team: ${hold.n} starters from the old roster.` : `The old guard has stalled out: ${hold.n} starters left over from the old roster, and none of them got better.` });
  }
  const wo = parts.get('walkon');
  if (wo && wo.v * k <= -P.minPart) reasons.push({ kind: 'walkons', v: wo.v * k, text: `The roster ran thin: ${wo.n} walk-ons are starting.` });
  // ---- development: in-season growth against the league
  const grow = why.filter((w) => w.o0 !== undefined).map((w, i, xs) => (w.o1 - w.o0!) - (league(state, span[span.length - xs.length + i]?.year ?? 0)?.grow ?? 0));
  if (grow.length) {
    const v = (grow.reduce((a, x) => a + x, 0) / grow.length) * kw;
    if (Math.abs(v) >= P.minPart) {
      const z = user ? 0 : headDevelopZ(state, id);
      reasons.push({
        kind: 'develop', v,
        text: v > 0
          ? `Players get better here${z >= 1 ? `: ${coach} is one of the best developers in the game` : ', and the late-season team looks nothing like September\'s'}.`
          : `Nobody seems to get better here${z <= -1 ? ` under ${coach}` : ''}: the November team looks just like September's.`,
      });
    }
  }
  // ---- this offseason's turnover (a season's story, worth what the starters lost would be)
  if (last?.ret !== undefined && lg && last.lost) {
    const d = last.ret - lg.ret;
    if (Math.abs(d) >= 3) {
      const [gr, de] = last.lost;
      reasons.push({
        kind: 'experience', v: d * 0.12,
        text: d > 0 ? `${last.ret} starters came back, and an experienced team doesn't beat itself.` : `A rebuilding year: only ${last.ret} starters came back after ${gr} graduated${de ? ` and ${de} left early for the draft` : ''}.`,
      });
    }
  }
  if (last?.inj && lg?.inj && last.inj >= 1.8 * lg.inj) {
    reasons.push({ kind: 'injuries', v: -0.15 * (last.inj / lg.inj), text: `Injuries wrecked it: starters missed ${last.inj} games, and the training room ran out of beds by November.` });
  }
  // ---- the locker room: morale and the portal (measured), told as the drama around it
  const mo = last?.mo ?? 0;
  const gone = last?.lost?.[2] ?? 0;
  if (mo <= -0.1 || gone >= 4) {
    reasons.push({
      kind: 'room', v: -(0.4 + 4 * Math.max(0, -mo - 0.1) + 0.1 * Math.max(0, gone - 3)),
      text: `Recent locker-room drama has the program unsettled: ${pick([
        `the veterans and the transfer class aren't on the same page`,
        `a players-only meeting leaked in October, and nobody has forgotten it`,
        `some of the seniors stopped buying in`,
      ], `${key}:room`)}${gone >= 2 ? `, and ${gone} starters walked out the door in the portal` : ''}.`,
    });
  } else if (mo >= 0.25) {
    reasons.push({ kind: 'room', v: 0.3 + 2 * (mo - 0.25), text: `A tight locker room: the seniors run the summer workouts themselves, and it shows in the fourth quarter.` });
  }
  // ---- a new head coach
  if (!user && ten.year <= 2) {
    reasons.push({
      kind: 'newCoach', v: dir * 0.35,
      text: dir > 0 ? `${coach} brought a culture reset in year ${ten.year}: 5 a.m. workouts, and the scout team plays for jobs.` : `Growing pains under ${coach} in year ${ten.year}: the players are still learning a new staff, and it shows.`,
    });
  }
  // Strongest first in the direction the program moved.
  reasons.sort((x, y) => y.v * dir - x.v * dir);
  return out;
}

/**
 * The fans' one line on why their program is off what's expected of it (`fanPulse`'s `why` point), or
 * nothing when it's about where it should be. The strongest reason pushing the way it moved.
 */
export function pulseWhy(state: SeasonState, id: string): { up: boolean; text: string; teams?: string[] } | undefined {
  const w = whyProgram(state, id);
  if (!w.dir) return undefined;
  const r = w.reasons.find((x) => x.v * w.dir > 0);
  return r ? { up: w.dir > 0, text: r.text, teams: r.teams } : undefined;
}

/**
 * The preseason's PROGRAM SPOTLIGHT: the league's biggest risers and fallers over the last few seasons
 * against their normal (`spotlight` of each, the user's program aside), each with its one reason.
 */
export function spotlights(state: SeasonState): NewsItem[] {
  if (!state.history.some((h) => TEAMS.some((t) => h.teams?.[t.id]?.why))) return [];
  const gaps = TEAMS.filter((t) => t.id !== state.config.userTeamId).map((t) => {
    const span = state.history.slice(-P.span).map((h) => h.teams?.[t.id]).filter((y): y is NonNullable<typeof y> => !!y && y.w + y.l > 0);
    const wins = span.length ? span.reduce((a, y) => a + (12 * y.w) / (y.w + y.l), 0) / span.length : 0;
    const normal = normalOf(state, t.id);
    return { id: t.id, gap: span.length ? wins - normal : 0, rec: span.reduce((a, y) => [a[0] + y.w, a[1] + y.l], [0, 0]), n: span.length };
  });
  gaps.sort((a, b) => b.gap - a.gap);
  const picks = [...gaps.slice(0, P.spotlight).filter((x) => x.gap >= P.move), ...gaps.slice(-P.spotlight).filter((x) => x.gap <= -P.move)];
  const out: NewsItem[] = [];
  for (const g of picks) {
    const why = pulseWhy(state, g.id);
    if (!why) continue;
    out.push({
      week: 0, kind: 'spotlight', teams: [g.id, ...(why.teams ?? [])],
      text: `PROGRAM SPOTLIGHT: ${teamById(g.id).school} is ${g.rec[0]}-${g.rec[1]} over the last ${g.n} seasons. ${why.text}`,
    });
  }
  return out;
}
