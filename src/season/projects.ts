import type { Athlete } from '../data/athletes';
import { GROUPS, type Group, type Staff } from '../data/coaches';
import { generatedAthlete } from '../data/depth';
import { GROUP_POS } from '../data/emphasis';
import { overallRaw } from '../data/positions';
import { clamp, hashString, mulberry32 } from '../engine/math';
import type { Progress, SeasonState, TeamState } from './types';
import { squadFor, staffFor } from './world';
import { groupOf } from './emphasis';

/**
 * PROJECTS (docs/COACHES.md, "Projects"): each position coach develops one player a season (two with
 * TEACH `twoAt`+), named at camp. A project takes `take` of each of his roommates' game XP, so the room's
 * total doesn't change: it's a choice about who grows. And some players have hidden **upside**, a rise in
 * potential nobody sees on the roster: while a project, each level-up may unlock some of it.
 *
 * - `upside`: who has it, from his generated potential and class (seeded by id, never stored): `odds`
 *   from a low potential to a high one, `young` for a freshman or sophomore, `lowStars`, `big` the share of
 *   finds that are big (`bigPts`) rather than small (`smallPts`).
 * - `unlock`: per level-up of a project with upside left, the odds (times the coach's TEACH factor) and
 *   the points.
 * - `sight`: how a position coach sees upside, by his SCOUT (his eye for talent): the odds he sees it
 *   when it's there (`find`, from `lo` at SCOUT 30 to `hi` at 95), and that he sees it when it isn't
 *   (`fooled`, `hi` at 30 to `lo` at 95). `sure` and `convinced` are the SCOUT his conviction words need.
 * - `conf`: a project who played gets this much confidence after the game's step (season/confidence.ts):
 *   his coach believes in him. About a tenth of an ordinary game's move.
 * - `trust`: what grows a player's trust in his position coach: a week as his project, a level-up under
 *   him, a point of upside unlocked; and a project dropped mid-season (`drop`).
 * - `on`: false is the control: no projects anywhere, and the season plays exactly as before.
 */
export const PROJECT = {
  on: true,
  twoAt: 75,
  take: 0.08,
  upside: { odds: [0.32, 0.07] as [number, number], potRange: [60, 88] as [number, number], young: 1.25, lowStars: 1.2, big: 0.28, smallPts: [3, 8] as [number, number], bigPts: [9, 15] as [number, number] },
  unlock: { odds: 0.35, pts: [1, 3] as [number, number] },
  sight: { find: [0.15, 0.95] as [number, number], fooled: [0.3, 0.05] as [number, number], sure: 55, convinced: 75 },
  trust: { week: 0.03, level: 0.015, unlock: 0.08, drop: 0.25 },
  conf: 0.03,
};

const P = PROJECT;
const unit = (key: string) => mulberry32(hashString(key))();
const lerp = (a: number, b: number, t: number) => a + (b - a) * clamp(t, 0, 1);

/** His hidden upside: potential points a project can unlock, from his generated self. Most have none. */
export function upsideOf(a: Pick<Athlete, 'id'> & Partial<Athlete>): number {
  const base = generatedAthlete(a.id) ?? (a as Athlete);
  if (base?.potential === undefined) return 0;
  const U = P.upside;
  const rng = mulberry32(hashString(`upside:${a.id}`));
  let odds = lerp(U.odds[0], U.odds[1], (base.potential - U.potRange[0]) / (U.potRange[1] - U.potRange[0]));
  if (base.year === 'FR' || base.year === 'SO') odds *= U.young;
  if ((base.stars ?? 3) <= 2) odds *= U.lowStars;
  if (rng() >= odds) return 0;
  const [lo, hi] = rng() < U.big ? U.bigPts : U.smallPts;
  return lo + Math.floor(rng() * (hi - lo + 1));
}

/** Upside not yet unlocked. */
export const upsideLeft = (a: Pick<Athlete, 'id'> & Partial<Athlete>, p: Progress | undefined): number => Math.max(0, upsideOf(a) - (p?.pu ?? 0));

/** Whether this coach sees upside in him: a fixed draw per coach and player, so a read only sharpens as his SCOUT grows. */
export function seesUpside(coachId: string, scout: number | undefined, a: Pick<Athlete, 'id'> & Partial<Athlete>, p: Progress | undefined): boolean {
  const t = ((scout ?? 50) - 30) / 65;
  const u = unit(`eye:${coachId}:${a.id}`);
  return upsideLeft(a, p) > 0 ? u < lerp(P.sight.find[0], P.sight.find[1], t) : u < lerp(P.sight.fooled[0], P.sight.fooled[1], t);
}

export type Conviction = 'HUNCH' | 'FAIRLY SURE' | 'CONVINCED';

/** How sure he sounds: from his SCOUT and whether he sees something, not from whether he's right. */
export function conviction(scout: number | undefined, sees: boolean): Conviction {
  if (!sees) return 'HUNCH';
  return (scout ?? 50) >= P.sight.convinced ? 'CONVINCED' : (scout ?? 50) >= P.sight.sure ? 'FAIRLY SURE' : 'HUNCH';
}

/** How many projects a coach can carry. */
export const projectSlots = (teach: number | undefined, two = false): number => (two || (teach ?? 50) >= P.twoAt ? 2 : 1);

/** A coach's slots: TEACH, or the TWO PROJECTS term the user gave him (season/terms.ts). */
export const slotsOf = (state: SeasonState, c: { id: string; r: { teach?: number } }): number =>
  projectSlots(c.r.teach, (state.staffTerms ?? []).some((t) => t.id === c.id && t.k === 'two'));

/** The players a group's coach could take on: not seniors in their last year. */
export function candidates(state: SeasonState, team: string, g: Group): Athlete[] {
  return squadFor(state, team).athletes.filter((a) => GROUP_POS[g].includes(a.pos) && a.year !== 'SR');
}

export interface Suggestion {
  ids: string[];
  sure: Conviction;
  /** The first suggestion, and whether the coach sees upside in him (the reason he gives). */
  sees: boolean;
}

/**
 * His suggestion: a player he sees upside in (the youngest, rawest first), or failing that the obvious
 * one, the young player with the most visible room to his potential.
 */
export function suggestProjects(state: SeasonState, team: string, g: Group, staff: Staff = staffFor(state, team)): Suggestion {
  const c = staff[g];
  const prog = state.teamState[team]?.progress;
  const youth = (a: Athlete) => (a.year === 'FR' ? 2 : a.year === 'SO' ? 1.5 : 1);
  const scored = candidates(state, team, g).map((a) => {
    const sees = seesUpside(c.id, c.r.scout, a, prog?.[a.id]);
    const room = a.potential - overallRaw(a.r, a.pos);
    return { a, sees, v: sees ? 10 + youth(a) + room / 20 : youth(a) + room / 5 };
  }).sort((x, y) => y.v - x.v || (x.a.id < y.a.id ? -1 : 1));
  const top = scored.slice(0, slotsOf(state, c));
  return { ids: top.map((x) => x.a.id), sees: !!top[0]?.sees, sure: conviction(c.r.scout, !!top[0]?.sees) };
}

/** This season's projects: the ones set, else every coach's suggestion. */
export function projectsOf(state: SeasonState, team: string): Partial<Record<Group, string[]>> {
  const pj = state.teamState[team]?.proj;
  if (pj?.y === state.year) return pj.g;
  if (!P.on) return {};
  const staff = staffFor(state, team);
  return Object.fromEntries(GROUPS.map((g) => [g, suggestProjects(state, team, g, staff).ids]));
}

/** Fix this season's projects on the team, from the suggestions if nobody set them (the first game's week). */
export function ensureProjects(state: SeasonState, team: string): TeamState['proj'] {
  if (!P.on) return undefined;
  const ts = (state.teamState[team] ??= {});
  if (ts.proj?.y !== state.year) ts.proj = { y: state.year, g: withPromised(state, team, projectsOf(state, team)) };
  return ts.proj;
}

/**
 * The user's players promised a project this season (a `develop` meeting promise, season/meetings.ts)
 * go first in their group's projects, ahead of the coach's picks.
 */
function withPromised(state: SeasonState, team: string, g: Partial<Record<Group, string[]>>): Partial<Record<Group, string[]>> {
  if (team !== state.config.userTeamId) return g;
  const staff = staffFor(state, team);
  const out = { ...g };
  for (const a of squadFor(state, team).athletes) {
    const pr = state.teamState[team]?.progress?.[a.id]?.pr;
    if (pr?.kind !== 'develop' || !pr.m || pr.year !== state.year || pr.to !== team) continue;
    const grp = groupOf(a.pos);
    const now = (out[grp] ?? []).filter((id) => id !== a.id);
    out[grp] = [a.id, ...now].slice(0, slotsOf(state, staff[grp]));
  }
  return out;
}

/** Whether the user can change a group's projects now: freely before the first game, then once a season. */
export function canChange(state: SeasonState, g: Group): boolean {
  const ts = state.teamState[state.config.userTeamId];
  if (state.phase !== 'regular') return false;
  if (!started(state)) return true;
  return !(ts?.proj?.sw ?? []).includes(g);
}

const started = (state: SeasonState) => state.games.some((x) => x.result && (x.home === state.config.userTeamId || x.away === state.config.userTeamId));

/**
 * The user makes a player a project, or drops him. A coach carries `projectSlots`; past the first game a
 * group's projects change once, and a project dropped then loses trust. Returns why not, or undefined.
 */
export function toggleProject(state: SeasonState, g: Group, id: string): string | undefined {
  const team = state.config.userTeamId;
  if (!canChange(state, g)) return started(state) ? 'ONE CHANGE A SEASON, ALREADY MADE' : 'PROJECTS ARE SET IN SEASON';
  const ts = (state.teamState[team] ??= {});
  const pj = (ts.proj = ts.proj?.y === state.year ? ts.proj : { y: state.year, g: projectsOf(state, team) });
  const now = pj.g[g] ?? [];
  const slots = slotsOf(state, staffFor(state, team)[g]);
  let next: string[];
  if (now.includes(id)) next = now.filter((x) => x !== id);
  else if (now.length < slots) next = [...now, id];
  else if (slots === 1) next = [id];
  else return `HE HAS ROOM FOR ${slots}: DROP ONE FIRST`;
  if (started(state)) {
    pj.sw = [...(pj.sw ?? []), g];
    for (const x of now) {
      if (next.includes(x)) continue;
      const p = ts.progress?.[x];
      if (p) p.ct = Math.max(0, (p.ct ?? 0) - P.trust.drop);
    }
  }
  pj.g = { ...pj.g, [g]: next };
  return undefined;
}

/** Trust in his position coach: started over for a new coach. */
export function trustIn(p: Progress, coachId: string): number {
  if (p.ctc !== coachId) {
    p.ctc = coachId;
    p.ct = 0;
  }
  return p.ct ?? 0;
}

export function addTrust(p: Progress, coachId: string, v: number): void {
  p.ct = Math.round(clamp(trustIn(p, coachId) + v, 0, 1) * 1000) / 1000;
}

/** What progressTeam needs: each group's projects and its coach. */
export interface ProjectFocus {
  g: Partial<Record<Group, string[]>>;
  coach: Record<Group, { id: string; teach?: number }>;
  /** Unlocked potential this season by player, written as it happens (`TeamState.proj`). */
  u: Record<string, number>;
}

export function projectFocus(state: SeasonState, team: string): ProjectFocus | undefined {
  const pj = ensureProjects(state, team);
  if (!pj) return undefined;
  const staff = staffFor(state, team);
  const coach = Object.fromEntries(GROUPS.map((g) => [g, { id: staff[g].id, teach: staff[g].r.teach }])) as ProjectFocus['coach'];
  return { g: pj.g, coach, u: (pj.u ??= {}) };
}
