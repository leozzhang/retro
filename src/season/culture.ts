import type { Athlete } from '../data/athletes';
import { worldCache } from '../world/registry';
import { buildSquad, originTeam, starters } from '../data/depth';
import { TEAM_STATE } from '../data/fbs/geo';
import type { OffScheme } from '../data/fbs/profile';
import { makeup, type Makeup } from '../data/recruits';
import { TEAMS, teamById } from '../data/teams';
import { gauss, hashString, mulberry32 } from '../engine/math';
import { motives, type Motive } from './portal';
import { temperament, type Temperament } from './morale';
import type { SeasonState } from './types';
import { baseSquad, headCoachFor } from './world';

/**
 * Program culture (docs/CULTURE.md): who a program is, as everyone outside it sees it. Four axes, -1..+1,
 * and neither end is better. Computed, never stored: a starting point (the program's own prior, or the
 * user's BUILD at a new dynasty) blended with what the program actually does (its facts against the
 * league's), the start counting as `startSeasons` seasons of facts.
 *
 * - build: DEVELOP (-) plays its young and grows from within; RELOAD (+) plays its best now and buys in the portal
 * - room: FAMILY (-) the job is yours to lose; COMPETE (+) every job is open every week
 * - style: DISCIPLINED (-) buttoned up; SWAGGER (+) loud and streaky
 * - reach: HOMEGROWN (-) in-state roots; NATIONAL (+) recruits everywhere
 *
 * A program's own start moves with its head coach: each one has a lean (`headLean`, from his id), rolled
 * over his seasons in the chair, so a new hire reshapes a program over a few years.
 *
 * The sim reads the culture as the season (or the offseason's stage) opened (`simCulture`), never the live
 * read, so a game's result can't depend on when a screen last asked. What it changes (`CULTURE.fx`), each
 * pole with an upside and a downside, centered so no identity is worth wins on average:
 * - recruiting and the portal: a fit term, the player's leanings (his wants, centered within his star
 *   level or origin tier) against the program's axes;
 * - the portal: DEVELOP keeps its young and loses buried veterans, RELOAD the reverse;
 * - morale: DEVELOP's room holds when losing (RELOAD rides the results); FAMILY's starters are secure and its
 *   backups feel buried, COMPETE's backups feel a shot and its starters take a benching harder;
 * - confidence: SWAGGER swings bigger, DISCIPLINED steadier.
 */

export type Axis = 'build' | 'room' | 'style' | 'reach';
export type Culture = Record<Axis, number>;
export const AXES: Axis[] = ['build', 'room', 'style', 'reach'];

/** Each axis's poles, and the word each pole gives the program's identity line. */
export const AXIS_INFO: Record<Axis, { neg: string; pos: string; negWord: string; posWord: string }> = {
  build: { neg: 'DEVELOP', pos: 'RELOAD', negWord: 'PATIENT', posWord: 'RELOADING' },
  room: { neg: 'FAMILY', pos: 'COMPETE', negWord: 'FAMILY', posWord: 'CUTTHROAT' },
  style: { neg: 'DISCIPLINED', pos: 'SWAGGER', negWord: 'BUTTONED-UP', posWord: 'SWAGGERING' },
  reach: { neg: 'HOMEGROWN', pos: 'NATIONAL', negWord: 'HOMEGROWN', posWord: 'NATIONAL' },
};

/**
 * The dials:
 * - `startSeasons`: how many seasons of facts the starting point counts as (2: after two seasons, half and half);
 * - `factK`: a fact's z against the league, to the axis through tanh;
 * - `live`: the season in progress's weight once it's played out (a partial season counts for its share);
 * - `decay`: a recorded season's weight against the one after it;
 * - `tradition`: the least weight a program's own prior keeps, however many seasons are in: a program's
 *   character outlasts a few odd years. A BUILD the user picked has no floor: it's only where he started;
 * - `priorSd`: each program's own lean on every axis, drawn from its id;
 * - `scheme`: a style lean by offensive scheme; `word`: how far off center an axis has to be to name the program;
 * - `coach`: how much the head coach's lean (`headLean`, SD `coachSd` by axis) moves his program's start, and
 *   `coachDecay`, the weight of each earlier season in the chair against the one after it.
 * - `fx`: what culture changes (all off with `on: false`, the control):
 *   - `fit`: a recruit's appeal per unit of his leaning times the axis, summed (his leanings have SD 1);
 *     `portalFit` the same for a transfer;
 *   - `entry`: the portal entry logit per unit of build, up for freshmen and sophomores at a RELOAD program
 *     and down for its juniors and seniors (the reverse at a DEVELOP one);
 *   - `teamMood`: the team term of morale times (1 + this × build): DEVELOP rides results less;
 *   - `backupGap`: a backup's role gap times (1 − this × room); `starterLift`: a starter's morale plus this ×
 *     (−room); `benchHit`: a benching's hit times (1 + this × room);
 *   - `confRate`: how fast confidence moves, times (1 + this × style).
 */
export const CULTURE = {
  startSeasons: 2,
  factK: 0.7,
  live: 0.6,
  decay: 0.8,
  tradition: 0.3,
  priorSd: 0.3,
  scheme: { 'air-raid': 0.3, spread: 0.15, pro: 0, option: -0.3, 'power-run': -0.25 } as Record<OffScheme, number>,
  word: 0.2,
  coach: 0.6,
  coachSd: { build: 0.25, room: 0.35, style: 0.4, reach: 0.2 } as Culture,
  coachDecay: 0.6,
  fx: {
    on: true,
    fit: 0.04,
    portalFit: 0.04,
    entry: 0.25,
    teamMood: 0.3,
    backupGap: 0.25,
    starterLift: 0.03,
    benchHit: 0.3,
    confRate: 0.2,
  },
};

/** A starting identity the user can pick for a new dynasty (`SeasonConfig.build`). */
export interface Build {
  id: string;
  label: string;
  c?: Culture;
}

export const BUILDS: Build[] = [
  { id: 'default', label: 'PROGRAM DEFAULT' },
  { id: 'hometown', label: 'HOMETOWN HERO', c: { build: -0.7, room: -0.7, style: 0, reach: -0.8 } },
  { id: 'portal', label: 'PORTAL KING', c: { build: 0.8, room: 0.4, style: 0.4, reach: 0.4 } },
  { id: 'oldschool', label: 'OLD SCHOOL', c: { build: -0.4, room: -0.4, style: -0.8, reach: -0.4 } },
  { id: 'showtime', label: 'SHOWTIME', c: { build: 0.4, room: 0.4, style: 0.8, reach: 0.8 } },
  { id: 'bluecollar', label: 'BLUE-COLLAR', c: { build: -0.8, room: 0.4, style: -0.4, reach: 0 } },
];

const clamp1 = (x: number) => Math.max(-1, Math.min(1, x));
const r2 = (x: number) => Math.round(x * 100) / 100;

/** A program's own lean before the dynasty: its id's draw, and its scheme for style. */
export function programPrior(teamId: string): Culture {
  const rng = mulberry32(hashString(`culture:${teamId}`));
  const d = () => CULTURE.priorSd * gauss(rng);
  const t = teamById(teamId);
  return {
    build: r2(clamp1(d())),
    room: r2(clamp1(d())),
    style: r2(clamp1(d() + CULTURE.scheme[t.profile.offense.scheme])),
    reach: r2(clamp1(d())),
  };
}

/** A head coach's lean, drawn from his id: what he brings to any program he runs. */
export function headLean(coachId: string): Culture {
  const rng = mulberry32(hashString(`hclean:${coachId}`));
  const c = {} as Culture;
  for (const k of AXES) c[k] = r2(clamp1(CULTURE.coachSd[k] * gauss(rng)));
  return c;
}

/**
 * The program's head coaches' lean, rolled over the seasons: the man in the chair now (whole), then each
 * recorded season's coach at `coachDecay` of the one after. The user is no coach here: his program moves by
 * what it does. None when no CPU coach has run it.
 */
function coachTerm(state: SeasonState, teamId: string): Culture | undefined {
  const ids: string[] = [];
  if (teamId !== state.config.userTeamId) ids.push(headCoachFor(state, teamId).id);
  else ids.push('');
  for (const h of [...(state.history ?? [])].reverse().slice(0, 4)) ids.push(h.teams?.[teamId]?.why?.hc ?? '');
  let w = 0;
  const sum: Culture = { build: 0, room: 0, style: 0, reach: 0 };
  ids.forEach((id, k) => {
    if (!id || id === 'you') return;
    const wk = CULTURE.coachDecay ** k;
    const l = headLean(id);
    w += wk;
    for (const a of AXES) sum[a] += wk * l[a];
  });
  if (!w) return undefined;
  for (const a of AXES) sum[a] /= w;
  return sum;
}

/** The BUILD the user picked for his program, if he picked one: it belongs to the program he picked it at. */
function chosenBuild(state: Pick<SeasonState, 'config'>, teamId: string): Culture | undefined {
  const c = state.config;
  return teamId === (c.buildTeam ?? c.userTeamId) ? BUILDS.find((x) => x.id === c.build)?.c : undefined;
}

/** Where a program starts: the user's BUILD, or its own prior moved by its head coaches. */
export function startOf(state: SeasonState, teamId: string): Culture {
  const b = chosenBuild(state, teamId);
  if (b) return b;
  const p = programPrior(teamId);
  const c = coachTerm(state, teamId);
  if (!c) return p;
  const out = {} as Culture;
  for (const k of AXES) out[k] = r2(clamp1(p[k] + CULTURE.coach * c[k]));
  return out;
}

/** The facts behind the axes, one team: raw values, compared with the league's before they count. */
export interface Facts {
  /** Share of starts (this season and recorded ones) by freshmen and sophomores. */
  young?: number;
  /** Share of the roster that came through the portal. */
  transfer: number;
  /** Healthy starters who lost the job, a game (this season and recorded ones). */
  bench?: number;
  /** Share of the roster from the school's own state. */
  inState: number;
}

/** Seasons of facts behind the read: the season in progress (by games played) plus recorded seasons. */
function seasonsIn(state: SeasonState, live: boolean): number {
  if (!live) return state.history?.length ?? 0;
  const gp = Math.max(0, ...Object.values(state.teamState).map((ts) => ts.gp ?? 0));
  return (state.history?.length ?? 0) + Math.min(1, gp / 12);
}

/** A rolling rate over the season so far (weight by games) and the recorded seasons, newest first. */
function rolling(now: { v: number; w: number } | undefined, past: (number | undefined)[]): number | undefined {
  let w = 0;
  let sum = 0;
  if (now && now.w > 0) {
    w += now.w;
    sum += now.w * now.v;
  }
  past.forEach((v, k) => {
    if (v === undefined) return;
    const wk = CULTURE.decay ** (k + (now && now.w > 0 ? 1 : 0));
    w += wk;
    sum += wk * v;
  });
  return w ? sum / w : undefined;
}

function factsOf(state: SeasonState, teamId: string, live: boolean): Facts {
  const sq = baseSquad(state, teamId);
  const ts = state.teamState[teamId];
  const home = TEAM_STATE[teamId];
  let inState = 0;
  let transfer = 0;
  for (const a of sq.athletes) {
    if (a.hometown.state === home) inState++;
    if (cameFromElsewhere(state, a.id, teamId)) transfer++;
  }
  const n = Math.max(1, sq.athletes.length);
  const recorded = (state.history ?? []).slice(-3).reverse().map((h) => h.teams?.[teamId]?.why);
  const gp = ts?.gp ?? 0;
  const now = live ? seasonCulture(state, teamId) : {};
  let nowYoung: { v: number; w: number } | undefined;
  if (now.ys !== undefined) nowYoung = { v: now.ys, w: CULTURE.live * Math.min(1, gp / 12) };
  else if (!recorded.some((w) => w?.ys !== undefined)) {
    const st = Object.values(starters(sq));
    nowYoung = { v: st.filter((a) => a.year === 'FR' || a.year === 'SO').length / Math.max(1, st.length), w: 1 };
  }
  return {
    young: rolling(nowYoung, recorded.map((w) => w?.ys)),
    transfer: transfer / n,
    bench: rolling(now.bn !== undefined ? { v: now.bn, w: CULTURE.live * Math.min(1, gp / 12) } : undefined, recorded.map((w) => w?.bn)),
    inState: inState / n,
  };
}

/**
 * This season's facts so far, kept in the season's record (`YearWhy.ys`, `bn`) when it ends: freshmen and
 * sophomores' share of starts (`Progress.gs`), and healthy starters benched a game. None before a game.
 */
export function seasonCulture(state: SeasonState, teamId: string): { ys?: number; bn?: number } {
  const ts = state.teamState[teamId];
  const gp = ts?.gp ?? 0;
  if (!gp) return {};
  let young = 0;
  let starts = 0;
  for (const a of baseSquad(state, teamId).athletes) {
    const gs = ts?.progress?.[a.id]?.gs ?? 0;
    starts += gs;
    if (a.year === 'FR' || a.year === 'SO') young += gs;
  }
  return { ...(starts ? { ys: r2(young / starts) } : {}), bn: r2((ts?.bn ?? 0) / gp) };
}

/** A transfer in: generated or signed by another school (a walk-on or freshman of this school isn't). */
function cameFromElsewhere(state: SeasonState, id: string, teamId: string): boolean {
  const o = originTeam(id);
  if (o) return o !== teamId;
  return (state.careers?.[id]?.seasons ?? []).some((r) => r.team !== teamId);
}

interface Read {
  key: string;
  map: Map<string, Culture>;
  facts: Map<string, Facts>;
  mean: Partial<Facts>;
}
const cache = new WeakMap<SeasonState, Read>();
const simCache = new WeakMap<SeasonState, Read>();

/**
 * Every program's culture. `live` (the display): the season in progress counts as it's played. Otherwise
 * (`simCulture`): as the season, or the offseason's stage and round, opened.
 */
export function cultures(state: SeasonState, live = true): Map<string, Culture> {
  const base = `${state.year}|${state.offseason?.stage ?? ''}|${state.offseason?.round ?? ''}|${state.history?.length ?? 0}|${state.config.build ?? ''}|${state.config.buildTeam ?? ''}|${JSON.stringify(state.teamState[state.config.userTeamId]?.cn ?? null)}`;
  const key = live ? `${base}|${state.phase}|${state.week}|${Object.values(state.teamState).reduce((s, t) => s + (t.gp ?? 0), 0)}` : base;
  const c = live ? cache : simCache;
  const hit = c.get(state);
  if (hit?.key === key) return hit.map;
  const facts = new Map(TEAMS.map((t) => [t.id, factsOf(state, t.id, live)]));
  const mean: Partial<Facts> = {};
  for (const k of ['young', 'transfer', 'bench', 'inState'] as const) {
    const v = [...facts.values()].map((f) => f[k]).filter((x): x is number => x !== undefined);
    if (v.length) mean[k] = v.reduce((a, b) => a + b, 0) / v.length;
  }
  const z = (get: (f: Facts) => number | undefined): Map<string, number> => {
    const vals = [...facts.values()].map(get).filter((v): v is number => v !== undefined);
    const mean = vals.reduce((s, v) => s + v, 0) / Math.max(1, vals.length);
    const sd = Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, vals.length)) || 1;
    const out = new Map<string, number>();
    for (const [id, f] of facts) {
      const v = get(f);
      if (v !== undefined) out.set(id, (v - mean) / sd);
    }
    return out;
  };
  const zYoung = z((f) => f.young);
  const zTransfer = z((f) => f.transfer);
  const zBench = z((f) => f.bench);
  const zIn = z((f) => f.inState);
  const n = seasonsIn(state, live);
  const fade = CULTURE.startSeasons / (CULTURE.startSeasons + n);
  const read = (x: number | undefined) => (x === undefined ? undefined : Math.tanh(CULTURE.factK * x));
  const map = new Map<string, Culture>();
  for (const t of TEAMS) {
    const start = startOf(state, t.id);
    const w = chosenBuild(state, t.id) ? fade : Math.max(CULTURE.tradition, fade);
    const yz = zYoung.get(t.id);
    const tz = zTransfer.get(t.id) ?? 0;
    const fact: Partial<Culture> = {
      build: read(yz === undefined ? tz : (tz - yz) / Math.SQRT2),
      room: read(zBench.get(t.id)),
      reach: read(zIn.has(t.id) ? -zIn.get(t.id)! : undefined),
    };
    const c = {} as Culture;
    // An axis with no facts yet (style, until its decisions exist) stays where it started.
    // The coach's calls (season/calls.ts): the user's own leans, laid on top and fading by season.
    const cn = state.teamState[t.id]?.cn;
    for (const k of AXES) c[k] = r2(clamp1((fact[k] === undefined ? start[k] : w * start[k] + (1 - w) * fact[k]!) + (cn?.[k] ?? 0)));
    map.set(t.id, c);
  }
  c.set(state, { key, map, facts, mean });
  return map;
}

/** What the live read stands on for one program, and the league's average of each, for the page. */
export function cultureFacts(state: SeasonState, teamId: string): { f: Facts; mean: Partial<Facts>; coach?: Culture } {
  cultures(state);
  const r = cache.get(state)!;
  return { f: r.facts.get(teamId)!, mean: r.mean, coach: teamId === state.config.userTeamId ? undefined : headLean(headCoachFor(state, teamId).id) };
}

/** The pole a lean points to, if it's past the naming bar: its word for the page. */
export function leanWord(c: Culture): string | undefined {
  const k = AXES.reduce((a, b) => (Math.abs(c[b]) > Math.abs(c[a]) ? b : a));
  return Math.abs(c[k]) >= CULTURE.word ? (c[k] < 0 ? AXIS_INFO[k].neg : AXIS_INFO[k].pos) : undefined;
}

/** A lean's strongest word, as a program would be described (PATIENT, SWAGGERING...), if it's past the naming bar. */
export function leanAdj(c: Culture): string | undefined {
  const k = AXES.reduce((a, b) => (Math.abs(c[b]) > Math.abs(c[a]) ? b : a));
  return Math.abs(c[k]) >= CULTURE.word ? (c[k] < 0 ? AXIS_INFO[k].negWord : AXIS_INFO[k].posWord) : undefined;
}

/** One program's culture now. */
export function cultureOf(state: SeasonState, teamId: string): Culture {
  return cultures(state).get(teamId) ?? startOf(state, teamId);
}

const ZERO: Culture = { build: 0, room: 0, style: 0, reach: 0 };

/** The culture the sim reads: as the season or the offseason's stage opened; all zero with `fx.on` off. */
export function simCulture(state: SeasonState, teamId: string): Culture {
  if (!CULTURE.fx.on) return ZERO;
  return cultures(state, false).get(teamId) ?? ZERO;
}

// ---------------------------------------------------------------- fit

/** Leanings before centering: what each want says about the axes. */
function recruitRaw(m: Makeup): Culture {
  const w = m.wants;
  return {
    build: w.WIN + 0.5 * w.NFL - w.PT - w.DEV,
    room: 0.7 * w.PT - w.COACH - 0.3 * w.HOME,
    style: 0.15 * (m.spotlight - 1) + 0.3 * w.NFL - 0.3 * w.COACH,
    reach: w.NFL - w.HOME,
  };
}

function transferRaw(m: Record<Motive, number>, t: Temperament): Culture {
  return {
    build: m.WIN - m.PT - m.DEV,
    room: m.PT + 0.2 * (t.pride - 1) - 0.2 * (t.team - 1),
    style: 0.3 * (t.pride - 1) - 0.3 * (t.team - 1) - 0.3 * t.base,
    reach: -m.HOME,
  };
}

type Ref = Map<number, { mean: Culture; sd: Culture }>;

/** Means and SDs by group over a reference sample, so a leaning is his against his peers'. */
function reference(rows: [number, Culture][]): Ref {
  const by = new Map<number, Culture[]>();
  for (const [g, c] of rows) {
    let l = by.get(g);
    if (!l) by.set(g, (l = []));
    l.push(c);
  }
  const out: Ref = new Map();
  for (const [g, l] of by) {
    const mean = {} as Culture;
    const sd = {} as Culture;
    for (const k of AXES) {
      mean[k] = l.reduce((s, c) => s + c[k], 0) / l.length;
      sd[k] = Math.sqrt(l.reduce((s, c) => s + (c[k] - mean[k]) ** 2, 0) / l.length) || 1;
    }
    out.set(g, { mean, sd });
  }
  return out;
}

const center = (raw: Culture, ref: Ref, g: number): Culture => {
  const r = ref.get(g) ?? ref.get(0) ?? [...ref.values()][0];
  const out = {} as Culture;
  for (const k of AXES) out[k] = (raw[k] - r.mean[k]) / r.sd[k];
  return out;
};

let recruitRef: Ref | undefined;
/** A prospect's leanings, SD 1 by axis and centered within his star level: no star level leans anywhere. */
export function recruitLean(m: Makeup, stars: number): Culture {
  if (!recruitRef) {
    const rows: [number, Culture][] = [];
    for (let st = 1; st <= 5; st++) for (let i = 0; i < 3000; i++) rows.push([st, recruitRaw(makeup(`ref${st}.${i}`, 'TX', st))]);
    recruitRef = reference(rows);
  }
  return center(recruitRaw(m), recruitRef, stars);
}

let transferRef: Ref | undefined;
const leanCache = worldCache(new Map<string, Culture>());
/** A player's leanings in the portal, centered within his origin's tier (0: an HS signee or unknown). */
export function transferLean(a: Pick<Athlete, 'id'>): Culture {
  const hit = leanCache.get(a.id);
  if (hit) return hit;
  if (!transferRef) {
    const rows: [number, Culture][] = [];
    for (const t of TEAMS) for (const x of buildSquad(t).athletes) rows.push([t.profile.tier, transferRaw(motives(x), temperament(x))]);
    // HS signees want what they wanted as recruits (`motives`).
    for (let i = 0; i < 3000; i++) {
      const w = makeup(`ref0.${i}`, 'TX', 3).wants;
      const sum = w.PT + w.WIN + w.DEV + w.HOME;
      rows.push([0, transferRaw({ PT: w.PT / sum, WIN: w.WIN / sum, DEV: w.DEV / sum, HOME: w.HOME / sum }, temperament({ id: `ref0.${i}` }))]);
    }
    transferRef = reference(rows);
  }
  const o = originTeam(a.id);
  const out = center(transferRaw(motives(a), temperament(a)), transferRef, o ? teamById(o).profile.tier : 0);
  leanCache.set(a.id, out);
  return out;
}

/**
 * The fit as a player would say it: how much he likes the program's identity, and the pole that moves him
 * most (the one his leaning and the program's axis agree or disagree on most, by the fit's sign).
 */
export function fitText(lean: Culture, c: Culture): { text: string; tone: -1 | 0 | 1 } {
  const f = fitScore(lean, c);
  if (Math.abs(f) < 0.2) return { text: 'NO PULL', tone: 0 };
  const k = AXES.reduce((a, b) => (Math.sign(f) * lean[b] * c[b] > Math.sign(f) * lean[a] * c[a] ? b : a));
  const word = c[k] < 0 ? AXIS_INFO[k].negWord : AXIS_INFO[k].posWord;
  const how = f >= 0.5 ? 'LOVES YOU' : f > 0 ? 'LIKES YOU' : f <= -0.5 ? 'PUT OFF' : 'COOL ON YOU';
  return { text: `${how} (${word})`, tone: f > 0 ? 1 : -1 };
}

/** How well a player's leanings match a program: their product, summed over the axes. */
export function fitScore(lean: Culture, c: Culture): number {
  return lean.build * c.build + lean.room * c.room + lean.style * c.style + lean.reach * c.reach;
}

/** The words the program is known by: its strongest axes, up to three, strongest first. */
export function identityWords(c: Culture): string[] {
  const out = AXES.map((k) => ({ k, v: c[k] }))
    .filter((x) => Math.abs(x.v) >= CULTURE.word)
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, 3)
    .map((x) => (x.v < 0 ? AXIS_INFO[x.k].negWord : AXIS_INFO[x.k].posWord));
  return out.length ? out : ['BALANCED'];
}
