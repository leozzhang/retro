import { callXp } from './callFx';
import { promiseXp } from './meetings';
import { attentionXp } from './attention';
import { templateValue, TEMPLATES, type Athlete, type ClassYear, type DevTrait } from '../data/athletes';
import { buildSquad, generatedAthlete, type Squad } from '../data/depth';
import { OVR_WEIGHTS, overallRaw, POSITIONS, type Position } from '../data/positions';
import { RATING_KEYS, type RatingKey, type Ratings } from '../data/ratings';
import { clamp, hashString, mulberry32, pickWeighted, type Rng } from '../engine/math';
import type { GameGrade } from './grades';
import type { Group, Staff } from '../data/coaches';
import { coachFactor, groupOf, practiceTags, type Picks } from './emphasis';
import { addTrust, PROJECT, upsideLeft, type ProjectFocus } from './projects';
import { moraleOf } from './morale';
import type { Progress, RatingDelta, SeasonState, TeamState } from './types';

/**
 * Player progression: automatic, in season. Each game's grades (season/grades.ts) become XP, scaled by
 * a clamped multiplier; XP rolls into levels; each level-up spends a few attribute points, each drawn
 * by weight so players grow into what matters at their position and keep their identity. CPU teams run
 * the same code. See docs/PROGRESSION.md.
 */

/**
 * XP and level tuning.
 * - `gameXp`: XP for a full-time game at an even grade; `gradeXp` per point of average snap grade.
 * - `xpPerLevel`: XP per level-up.
 * - `multMin`/`multMax`: clamp on the stacked multiplier, so bonuses can't explode growth. Only
 *   `atPotential` goes under it.
 * - `points`: points per level-up at a typical position (scaled by `POS_POINTS`); a breakthrough
 *   (`breakOdds`) gives `breakPoints` instead.
 * - `profileScale`/`profileRange`: how much a rating above or below the position's norm for his overall
 *   tilts the draw toward it.
 * - `perfBoost`/`perfCap`: per tag weight, and the most a tagged rating's draw can grow (×(1 + cap)).
 * - `headroomSoft`: points under his ceiling at which a rating starts slowing; `ceilMargin`: how far
 *   past his potential's shape a rating may go.
 */
export const PROGRESSION = {
  gameXp: 100,
  gradeXp: 300,
  xpPerLevel: 175,
  multMin: 0.5,
  multMax: 2,
  /**
   * At his potential: the multiplier's factor there (`atPotential`), reached from 1 over his last point
   * of room, then halving for every point over (`overHalving`). Applied after the clamp, so a player at
   * or past his potential grows very slowly but never stops: an occasional level-up, rarely a breakthrough.
   */
  atPotential: 0.15,
  overHalving: 1,
  points: [1, 3] as [number, number],
  breakOdds: 0.04,
  breakPoints: [4, 6] as [number, number],
  profileScale: 8,
  profileRange: [0.5, 1.8] as [number, number],
  perfBoost: 0.1,
  perfCap: 1.5,
  headroomSoft: 4,
  ceilMargin: 2,
  /** XP multiplier per unit of confidence (season/confidence.ts): 0.9 shaken to 1.1 rolling. */
  confXp: 0.1,
  /** XP multiplier per unit of morale (season/morale.ts), as practice effort: 0.9 miserable to 1.1 fired up. */
  moraleXp: 0.1,
  /**
   * XP a week for a player sitting out an elected redshirt (season/redshirts.ts): scout team and the
   * weight room, before his multiplier. Under a rotation backup's game XP, so sitting never beats playing.
   */
  redshirtXp: 55,
};

/** XP multiplier by development trait. */
export const DEV_XP: Record<DevTrait, number> = { normal: 0.85, impact: 1, star: 1.2, elite: 1.45 };
/** XP multiplier by class: young players develop fastest. A redshirt year takes off `REDSHIRT_XP`. */
export const YEAR_XP: Record<ClassYear, number> = { FR: 1.2, SO: 1.1, JR: 1, SR: 0.9 };
const REDSHIRT_XP = 0.05;

/**
 * How readily each rating grows in season: speed almost never, strength and stamina slowly, skills
 * fully, and the mental ratings (reads, poise) fastest.
 */
export const GROWTH_RATE: Partial<Record<RatingKey, number>> = { spd: 0.04, acc: 0.12, str: 0.35, sta: 0.4, prc: 1.1, pac: 1.1 };
const growthRate = (k: RatingKey) => GROWTH_RATE[k] ?? 1;

/**
 * Points per level-up, by position, so a level-up is worth about the same overall everywhere. A
 * kicker's overall is two ratings, so each point moves it a lot; a QB's is spread over eleven. The
 * scale is the typical position's overall per point over this one's, from `OVR_WEIGHTS` and
 * `GROWTH_RATE`.
 */
export const POS_POINTS: Record<Position, number> = (() => {
  const per = (pos: Position) => {
    const ws = Object.entries(OVR_WEIGHTS[pos]) as [RatingKey, number][];
    const norm = ws.reduce((s, [k, w]) => s + w * (TEMPLATES[pos][k]?.[1] ?? 1), 0);
    const draw = ws.reduce((s, [k, w]) => s + w * growthRate(k), 0);
    return ws.reduce((s, [k, w]) => s + ((w * growthRate(k)) / draw) * (w / norm), 0);
  };
  const vals = POSITIONS.map(per);
  const median = [...vals].sort((a, b) => a - b)[Math.floor(vals.length / 2)];
  return Object.fromEntries(POSITIONS.map((p, i) => [p, median / vals[i]])) as Record<Position, number>;
})();

/** Points for a roll at a position: scaled, rounded at random so the average holds, never under `min`. */
function scaledPoints(roll: number, pos: Position, min: number, rng: Rng): number {
  const x = roll * POS_POINTS[pos];
  return Math.max(min, Math.floor(x) + (rng() < x - Math.floor(x) ? 1 : 0));
}

/**
 * XP per level-up at a position. A level-up is never worth less than one point, which is more than a
 * lineman's or kicker's scaled share, so those positions need this much more XP per level to stay
 * even. Everyone else levels at `xpPerLevel`.
 */
export const LEVEL_XP: Record<Position, number> = Object.fromEntries(POSITIONS.map((pos) => {
  const [lo, hi] = PROGRESSION.points;
  let got = 0;
  for (let r = lo; r <= hi; r++) got += Math.max(1, r * POS_POINTS[pos]);
  const want = ((lo + hi) / 2) * POS_POINTS[pos] * (hi - lo + 1);
  return [pos, Math.round(PROGRESSION.xpPerLevel * Math.max(1, got / want))];
})) as Record<Position, number>;

export function applyDelta(r: Ratings, d: RatingDelta): Ratings {
  const out = { ...r };
  for (const [k, v] of Object.entries(d) as [RatingKey, number][]) out[k] = Math.min(99, out[k] + v);
  return out;
}

/** His ceiling at a rating: his generated shape around the template, carried up to his potential. */
export function ceiling(base: Athlete, k: RatingKey): number {
  const ovr0 = overallRaw(base.r, base.pos);
  const lift = templateValue(base.pos, k, Math.max(base.potential, ovr0)) - templateValue(base.pos, k, ovr0);
  return Math.min(99, base.r[k] + lift + PROGRESSION.ceilMargin);
}

export interface Multiplier {
  headroom: number;
  dev: number;
  confidence: number;
  morale: number;
  year: number;
  /** 1 with a point or more of room; `atPotential` at his potential, and less past it. */
  potential: number;
  /** An open promise on track (season/meetings.ts `promiseXp`). */
  promise: number;
  total: number;
}

/** The multiplier's factor at a player's potential, by room left (potential minus overall). */
export function potentialFactor(room: number): number {
  const at = PROGRESSION.atPotential;
  if (room >= 1) return 1;
  if (room >= 0) return at + (1 - at) * room;
  return at * 0.5 ** (-room / PROGRESSION.overHalving);
}

/**
 * The XP multiplier and its parts: room to his potential, dev trait, confidence (`confOf`),
 * morale (`moraleOf`: practice effort) and class. The product is clamped to
 * [`multMin`, `multMax`], then scaled by `potentialFactor`: a player at his potential grows very slowly.
 */
export function xpMultiplier(a: Athlete, p: Progress | undefined, mood: number): Multiplier {
  const room = a.potential - overallRaw(a.r, a.pos);
  const headroom = clamp(0.6 + room * 0.08, 0.6, 1.4);
  const dev = DEV_XP[a.dev];
  const confidence = 1 + PROGRESSION.confXp * clamp((p?.c ?? 0) + (p?.sp ?? 0), -1, 1);
  const morale = 1 + PROGRESSION.moraleXp * clamp(mood, -1, 1);
  const year = YEAR_XP[a.year] - (a.redshirt ? REDSHIRT_XP : 0);
  const potential = potentialFactor(room);
  const promise = promiseXp(p);
  const total = clamp(headroom * dev * confidence * morale * year, PROGRESSION.multMin, PROGRESSION.multMax) * potential * promise;
  return { headroom, dev, confidence, morale, year, potential, promise, total };
}

/** XP from one game before the multiplier: playing time, plus the average snap grade. */
export function gameXp(g: GameGrade): number {
  const avg = g.snaps ? g.sum / g.snaps : 0;
  return Math.max(0, g.share * (PROGRESSION.gameXp + PROGRESSION.gradeXp * avg));
}

/**
 * One rating point's draw weight: position weight × profile × performance × growth rate × headroom.
 * Performance tags include practice: a weekly emphasis adds tags to the ratings it works on
 * (`practiceTags`, season/emphasis.ts).
 */
export function pointWeight(r: Ratings, base: Athlete, k: RatingKey, tags: RatingDelta, ovr: number): number {
  const w = OVR_WEIGHTS[base.pos][k] ?? 0;
  if (!w) return 0;
  const [lo, hi] = PROGRESSION.profileRange;
  const profile = clamp(1 + (r[k] - templateValue(base.pos, k, ovr)) / PROGRESSION.profileScale, lo, hi);
  const perf = 1 + Math.min(PROGRESSION.perfCap, (tags[k] ?? 0) * PROGRESSION.perfBoost);
  const headroom = clamp((ceiling(base, k) - r[k]) / PROGRESSION.headroomSoft, 0, 1);
  return w * profile * perf * growthRate(k) * headroom;
}

/**
 * One level-up: a few points (or a breakthrough's more), each drawn by `pointWeight` and re-weighted
 * after it lands. `r` is his current ratings and is raised in place; returns what changed. With every
 * rating at its ceiling nothing lands, and it's no breakthrough. `force` makes it a breakthrough (a breakout's),
 * drawing `points` instead of `breakPoints` when given.
 */
export function levelUp(r: Ratings, base: Athlete, tags: RatingDelta, rng: Rng, force = false, points?: [number, number]): { d: RatingDelta; big: boolean } {
  const big = force || rng() < PROGRESSION.breakOdds;
  const [lo, hi] = big ? (points ?? PROGRESSION.breakPoints) : PROGRESSION.points;
  const roll = lo + Math.floor(rng() * (hi - lo + 1));
  const n = scaledPoints(roll, base.pos, big ? 2 : 1, rng);
  const d: RatingDelta = {};
  const keys = RATING_KEYS.filter((k) => OVR_WEIGHTS[base.pos][k]);
  for (let i = 0; i < n; i++) {
    const ovr = overallRaw(r, base.pos);
    const ws = keys.map((k) => [k, pointWeight(r, base, k, tags, ovr)] as [RatingKey, number]).filter(([, w]) => w > 0);
    if (!ws.length) break;
    const k = pickWeighted(ws, rng);
    r[k]++;
    d[k] = (d[k] ?? 0) + 1;
  }
  return { d, big: big && Object.keys(d).length > 0 };
}

export interface LevelUpEvent {
  team: string;
  athlete: Athlete;
  d: RatingDelta;
  big: boolean;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Apply one game to a team: XP from each player's grade, then any level-ups. `squad` is the team as it
 * took the field (progress applied); the generated roster gives each player's ceilings. `focus` is the
 * week's emphases: each player's practice tags land before his level-ups, so they steer this week's.
 */
export function progressTeam(
  ts: TeamState, squad: Squad, grades: Map<string, GameGrade>, week: number, rng: Rng, focus?: { staff: Staff; picks?: Picks },
  /** The program's XP multiplier by position, from its head coach and position coaches (season/coaching.ts `programXp`). */
  program: (pos: Position) => number = () => 1,
  /** The season, for a player with national attention's XP (season/attention.ts `attentionXp`). */
  year?: number,
  /** The position coaches' projects (season/projects.ts); none, and the game plays as before projects existed. */
  proj?: ProjectFocus,
  /** Upside a project unlocked this game, for the news. */
  unlocks?: ProjectUnlock[],
): LevelUpEvent[] {
  const base = new Map(buildSquad(squad.team).athletes.map((a) => [a.id, a]));
  const prog = (ts.progress ??= {});
  const events: LevelUpEvent[] = [];
  const projects = new Set(Object.values(proj?.g ?? {}).flat());
  // XP first, for everyone in order; then the projects' share of their rooms'; then level-ups, in the same
  // order, so the level-ups draw exactly as they did when each player's XP and level-ups came together.
  const active: Athlete[] = [];
  const gains = new Map<string, number>();
  for (const a of squad.athletes) {
    const g = grades.get(a.id);
    const played = !!g && g.team === squad.team.id && g.snaps > 0;
    // A redshirt he elected: a week of scout team and the weight room, no game and no tags. A project
    // who didn't play still gets his coach's work.
    if (!played && a.sitting !== true && !projects.has(a.id)) continue;
    const p = (prog[a.id] ??= { xp: 0, lvl: 0, d: {} });
    active.push(a);
    const mult = xpMultiplier(a, p, moraleOf(ts, a)).total;
    if (played) {
      p.gp = (p.gp ?? 0) + 1;
      const gain = Math.round(gameXp(g) * mult * program(a.pos) * callXp(ts, p, week) * attentionXp(p, year));
      p.xp += gain;
      gains.set(a.id, gain);
      const tags = (p.tags ??= {});
      for (const [k, v] of Object.entries(g.tags) as [RatingKey, number][]) tags[k] = round1((tags[k] ?? 0) + v);
      if (focus) for (const [k, v] of practiceTags(a.pos, g.share, focus.staff, focus.picks)) tags[k] = round1((tags[k] ?? 0) + v);
    } else if (a.sitting === true) {
      p.xp += Math.round(PROGRESSION.redshirtXp * mult * program(a.pos));
    }
  }
  if (proj) {
    // Each room's projects take `take` of their roommates' game XP: the room's total is the same.
    for (const [grp, ids] of Object.entries(proj.g) as [Group, string[]][]) {
      const here = ids.filter((id) => prog[id] && active.some((a) => a.id === id));
      if (!here.length) continue;
      let pool = 0;
      for (const a of active) {
        if (projects.has(a.id) || groupOf(a.pos) !== grp) continue;
        const x = Math.round((gains.get(a.id) ?? 0) * PROJECT.take);
        prog[a.id].xp -= x;
        pool += x;
      }
      for (const id of here) {
        const p = prog[id];
        p.xp += Math.round(pool / here.length);
        addTrust(p, proj.coach[grp].id, PROJECT.trust.week);
        // Games as a project this season: a "make me a project" promise counts them (season/meetings.ts).
        if (year !== undefined) {
          if (p.pjy !== year) Object.assign(p, { pjy: year, pjn: 0 });
          p.pjn = (p.pjn ?? 0) + 1;
        }
      }
    }
  }
  for (const a of active) {
    const p = prog[a.id];
    const r = { ...a.r };
    // A breakout raised his potential, and his ceilings with it.
    // A transfer's ceilings come from the roster he was generated on.
    const b = base.get(a.id) ?? generatedAthlete(a.id) ?? a;
    let ceil = p.pot ? { ...b, potential: b.potential + p.pot } : b;
    const grp = proj ? groupOf(a.pos) : undefined;
    const coach = grp ? proj!.coach[grp] : undefined;
    while (p.xp >= LEVEL_XP[a.pos]) {
      p.xp -= LEVEL_XP[a.pos];
      const up = levelUp(r, ceil, p.tags ?? {}, rng);
      // Every rating at its ceiling: the XP is spent, but nothing grew, so it isn't a level.
      if (!Object.keys(up.d).length) continue;
      p.lvl++;
      delete p.tags;
      if (p.up?.week !== week) p.up = { week, d: {} };
      for (const [k, v] of Object.entries(up.d) as [RatingKey, number][]) {
        p.d[k] = (p.d[k] ?? 0) + v;
        p.up.d[k] = (p.up.d[k] ?? 0) + v;
      }
      if (up.big) p.up.big = true;
      events.push({ athlete: a, team: squad.team.id, d: up.d, big: up.big });
      if (!coach) continue;
      // Trust from a level-up (season/projects.ts) counts for projects, now or before under him: anyone
      // else's bond is his seasons together, which grows faster (carousel.ts `bondOf`), so storing it
      // for every player would only grow the save.
      if (projects.has(a.id) || p.ctc === coach.id) addTrust(p, coach.id, PROJECT.trust.level);
      // A project's level-up may unlock some of his hidden upside, on a draw of its own.
      const left = projects.has(a.id) ? upsideLeft(a, p) : 0;
      if (left > 0) {
        const ur = mulberry32(hashString(`unlock:${a.id}:${year ?? 0}:${week}:${p.lvl}`));
        if (ur() < PROJECT.unlock.odds * coachFactor(coach.teach)) {
          const [lo, hi] = PROJECT.unlock.pts;
          const pts = Math.min(left, lo + Math.floor(ur() * (hi - lo + 1)));
          const from = b.potential + (p.pot ?? 0);
          p.pot = (p.pot ?? 0) + pts;
          p.pu = (p.pu ?? 0) + pts;
          proj!.u[a.id] = (proj!.u[a.id] ?? 0) + pts;
          ceil = { ...b, potential: b.potential + p.pot };
          addTrust(p, coach.id, PROJECT.trust.unlock * pts);
          unlocks?.push({ team: squad.team.id, athlete: a, from, to: from + pts });
        }
      }
    }
  }
  return events;
}

export interface ProjectUnlock {
  team: string;
  athlete: Athlete;
  /** His potential before and after. */
  from: number;
  to: number;
}

/**
 * Offseason growth (docs/RECRUITING_PLAN.md, phase 1): winter conditioning, spring ball and summer
 * work, for everyone on the roster whether he played or not. XP is `OFFSEASON.xp` for his class, times
 * his multiplier (room to his potential, dev trait, morale, class; confidence is left out) and his
 * program's development (`program`), then it levels up as in season, without performance tags.
 * Calibrated so each class keeps the generated class ladder (`CLASS_ADJ`), in season and offseason
 * together: most of a backup's growth is here.
 * `bowlXp`: a team that played a bowl or playoff game gets its bowl practices (15 extra in real FBS), more
 * offseason XP for its returning underclassmen (FR to JR); the class XP is lowered to keep the ladder.
 */
export const OFFSEASON = {
  xp: { FR: 1380, SO: 1235, JR: 905, SR: 650 } as Record<ClassYear, number>,
  bowlXp: 0.1,
};

export interface OffseasonGain {
  athlete: Athlete;
  /** Overall before and after. */
  from: number;
  to: number;
  /** The ratings it raised. */
  d: RatingDelta;
}

/**
 * One team's offseason. `squad` is the roster as last season ended it (progress applied), in last
 * season's classes; `prog` is the next season's progress, raised in place. Players in `skip` (incoming
 * freshmen) don't grow: their level is where they arrive.
 */
export function offseasonGrowth(
  prog: Record<string, Progress>, squad: Squad, mood: (a: Athlete) => number, rng: Rng,
  program: (pos: Position) => number = () => 1, skip: (id: string) => boolean = () => false, bowl = false,
): OffseasonGain[] {
  const base = new Map(buildSquad(squad.team).athletes.map((a) => [a.id, a]));
  const out: OffseasonGain[] = [];
  for (const a of squad.athletes) {
    if (skip(a.id)) continue;
    const p = (prog[a.id] ??= { xp: 0, lvl: 0, d: {} });
    const m = xpMultiplier(a, { ...p, c: 0, sp: 0 }, mood(a)).total;
    const practice = bowl && a.year !== 'SR' ? 1 + OFFSEASON.bowlXp : 1;
    let xp = Math.round(OFFSEASON.xp[a.year] * m * program(a.pos) * practice);
    const b = base.get(a.id) ?? generatedAthlete(a.id) ?? a;
    const ceil = p.pot ? { ...b, potential: b.potential + p.pot } : b;
    const r = { ...a.r };
    const from = overallRaw(r, a.pos);
    const d: RatingDelta = {};
    while (xp >= LEVEL_XP[a.pos]) {
      xp -= LEVEL_XP[a.pos];
      const up = levelUp(r, ceil, {}, rng);
      if (!Object.keys(up.d).length) continue;
      p.lvl++;
      for (const [k, v] of Object.entries(up.d) as [RatingKey, number][]) {
        p.d[k] = (p.d[k] ?? 0) + v;
        d[k] = (d[k] ?? 0) + v;
      }
    }
    out.push({ athlete: a, from, to: overallRaw(r, a.pos), d });
  }
  return out;
}

/** The last week that's been played: the week before the current one, or the last one once the season is over. */
export function lastPlayedWeek(state: SeasonState): number {
  return state.phase === 'complete' || state.phase === 'offseason' ? state.week : state.week - 1;
}

/** A player's progress this season, if any. */
export function progressOf(state: SeasonState, teamId: string, athleteId: string): Progress | undefined {
  return state.teamState[teamId]?.progress?.[athleteId];
}

/** Did this rating go up in the last week played? */
export function upgradedLastWeek(state: SeasonState, p: Progress | undefined, k?: RatingKey): boolean {
  if (!p?.up || p.up.week !== lastPlayedWeek(state)) return false;
  return k ? (p.up.d[k] ?? 0) > 0 : Object.keys(p.up.d).length > 0;
}

/** All-time change at a rating. */
export function ratingChange(p: Progress | undefined, k: RatingKey): number {
  return p?.d[k] ?? 0;
}

/** "+2 SAC +1 PAC", biggest first. */
export function deltaText(d: RatingDelta): string {
  return (Object.entries(d) as [RatingKey, number][])
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
    .join(' ');
}
