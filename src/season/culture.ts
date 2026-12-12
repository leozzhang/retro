import { originTeam, starters } from '../data/depth';
import { TEAM_STATE } from '../data/fbs/geo';
import type { OffScheme } from '../data/fbs/profile';
import { TEAMS, teamById } from '../data/teams';
import { gauss, hashString, mulberry32 } from '../engine/math';
import type { SeasonState } from './types';
import { baseSquad } from './world';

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
 * Read only for now: nothing in the sim reads it yet.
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
 * - `scheme`: a style lean by offensive scheme; `word`: how far off center an axis has to be to name the program.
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

/** The BUILD the user picked for his program, if he picked one. */
function chosenBuild(state: Pick<SeasonState, 'config'>, teamId: string): Culture | undefined {
  return teamId === state.config.userTeamId ? BUILDS.find((x) => x.id === state.config.build)?.c : undefined;
}

/** Where a program starts: the user's BUILD, or its own prior. */
export function startOf(state: Pick<SeasonState, 'config'>, teamId: string): Culture {
  return chosenBuild(state, teamId) ?? programPrior(teamId);
}

/** The facts behind the axes, one team: raw values, compared with the league's before they count. */
interface Facts {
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
function seasonsIn(state: SeasonState): number {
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

function factsOf(state: SeasonState, teamId: string): Facts {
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
  const now = seasonCulture(state, teamId);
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

const cache = new WeakMap<SeasonState, { key: string; map: Map<string, Culture> }>();

/** Every program's culture now. */
export function cultures(state: SeasonState): Map<string, Culture> {
  const key = `${state.year}|${state.phase}|${state.week}|${state.offseason?.stage ?? ''}|${state.history?.length ?? 0}|${state.config.build ?? ''}|${Object.values(state.teamState).reduce((s, t) => s + (t.gp ?? 0), 0)}`;
  const hit = cache.get(state);
  if (hit?.key === key) return hit.map;
  const facts = new Map(TEAMS.map((t) => [t.id, factsOf(state, t.id)]));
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
  const n = seasonsIn(state);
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
    for (const k of AXES) c[k] = r2(clamp1(fact[k] === undefined ? start[k] : w * start[k] + (1 - w) * fact[k]!));
    map.set(t.id, c);
  }
  cache.set(state, { key, map });
  return map;
}

/** One program's culture now. */
export function cultureOf(state: SeasonState, teamId: string): Culture {
  return cultures(state).get(teamId) ?? startOf(state, teamId);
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
