import { generatedAthlete } from '../data/depth';
import { worldCache } from '../world/registry';
import { anyCoach, COACH_ROLES, parseCoachId, type AnyRole } from '../data/coaches';
import { REGION, TEAM_STATE } from '../data/fbs/geo';
import { TEAM_HISTORY } from '../data/fbs/history';
import type { Position } from '../data/positions';
import { CALENDAR } from '../data/season/calendar';
import { TEAMS, type Team } from '../data/teams';
import { hashString, mulberry32, type Rng } from '../engine/math';
import { coachTraits } from './coaching';
import { PRO_CITIES } from './draft';
import type { SeasonState } from './types';

/**
 * A coach's past: where he played and where he coached before the save began, seeded from his id and
 * cached. Display only: nothing in the sim reads it (docs/COACHES.md, "Coaches with a past").
 * - **Playing career:** a school weighted to his home region and near his program's level, a position
 *   that fits his chair, his years, and a line (WALK-ON, 4-YR STARTER, ALL-CONFERENCE, NFL seasons).
 * - **Stops before the save:** chairs going back from the chair he was generated in (a generated coach
 *   has sat in it `tenure` seasons), each 2–5 years, stepping down the ladder and down in program the
 *   further back, ending at a GA job in his twenties. An outside hire's stops are outside FBS.
 * - Records for stops in the league come from the world's history (2021–2025) where it has them.
 * The stops since the save began are his career rows (`coachStops`).
 */
export const BIO = {
  /** Odds a coach played college football, by his chair (head trainers mostly didn't). */
  played: 0.92,
  playedTrainer: 0.35,
  /** How far below his program the schools he played and coached at tend to sit, in prestige. */
  playDrop: 8,
  stopDrop: 6,
  /** Odds of his playing-career lines. */
  walkOn: 0.14,
  starter4: 0.22,
  allConf: 0.14,
  nfl: 0.11,
  /** Years at a stop, and the GA's age. */
  stopYears: [2, 5] as [number, number],
  gaAge: 23,
};

export interface PlayingCareer {
  team: string;
  pos: Position;
  from: number;
  to: number;
  /** WALK-ON, 4-YR STARTER, ALL-CONFERENCE, STARTER or RESERVE. */
  line: string;
  nfl?: { city: string; years: number };
  /** A former player of the program who stayed on to coach (season/playerCoaches.ts): his athlete id. */
  player?: string;
}

/** One coaching stop: an FBS program (`team`) or a place outside FBS (`label`). */
export interface CoachStop {
  team?: string;
  label?: string;
  role: AnyRole | 'GA' | 'QC';
  from: number;
  to: number;
  w?: number;
  l?: number;
}

export interface CoachBio {
  played?: PlayingCareer;
  /** Before the save began, oldest first. */
  stops: CoachStop[];
}

/** The positions a coach in this chair likely played. */
const PLAYED: Record<AnyRole, Position[]> = {
  HC: ['QB', 'MLB', 'SS', 'WR', 'OG', 'DE'], OC: ['QB', 'QB', 'WR', 'OG', 'TE'], DC: ['MLB', 'OLB', 'FS', 'CB', 'DE'],
  QB: ['QB'], RB: ['HB', 'HB', 'FB'], WR: ['WR'], TE: ['TE', 'TE', 'OT'], OL: ['OT', 'OG', 'C'], DL: ['DE', 'DT'], LB: ['MLB', 'OLB'],
  DB: ['CB', 'FS', 'SS'], ST: ['K', 'P', 'OLB', 'SS'], TRAINER: ['HB', 'WR', 'SS'],
};

/** The chair a step down the ladder from this one. */
const STEP_DOWN: Record<AnyRole, AnyRole[]> = {
  HC: ['OC', 'DC'], OC: ['QB', 'WR', 'OL'], DC: ['LB', 'DB', 'DL'],
  QB: ['QB', 'WR'], RB: ['RB', 'WR'], WR: ['WR', 'RB'], TE: ['TE', 'OL'], OL: ['OL', 'TE'], DL: ['DL', 'LB'], LB: ['LB', 'DB'], DB: ['DB', 'LB'],
  ST: ['ST', 'LB', 'TE'], TRAINER: ['TRAINER'],
};

/** Stops outside FBS for an outside hire's last jobs: where, and the chair when it isn't his. */
const OUTSIDE_HC: { label: string; role?: AnyRole }[] = [{ label: 'SMALL COLLEGE', role: 'HC' }, { label: 'THE PROS' }, { label: 'DIVISION II', role: 'HC' }];
const OUTSIDE_ANY: { label: string; role?: AnyRole }[] = [{ label: 'SMALL COLLEGE' }, { label: 'SMALL COLLEGE' }, { label: 'THE PROS' }, { label: 'DIVISION II' }, { label: 'HIGH SCHOOL', role: 'HC' }];

const cache = worldCache(new Map<string, CoachBio>());

const pickOf = <T>(rng: Rng, xs: T[]): T => xs[Math.floor(rng() * xs.length)];
const between = (rng: Rng, [a, b]: [number, number]) => a + Math.floor(rng() * (b - a + 1));

/** An FBS program near `prestige` (less `drop` on average), leaning to `region`. */
function schoolNear(rng: Rng, prestige: number, region: string | undefined, drop: number): Team {
  const aim = prestige - drop * rng() * 2;
  let best = TEAMS[0];
  let bestScore = Infinity;
  for (const t of TEAMS) {
    const near = Math.abs(t.profile.prestige - aim) / 12;
    const away = REGION[TEAM_STATE[t.id] ?? ''] === region ? 0 : 0.8;
    const score = near + away + rng() * 1.6;
    if (score < bestScore) [best, bestScore] = [t, score];
  }
  return best;
}

/** A real record at an FBS stop, from the history (2021–2025), when it covers every year of the stop. */
function realRecord(team: string, from: number, to: number): { w: number; l: number } | undefined {
  const rows = (TEAM_HISTORY[team]?.recent ?? []).filter((r) => r.year >= from && r.year <= to);
  // Only a stop the history covers whole: a partial sum would read as his record there.
  if (!rows.length || rows.length < to - from + 1) return undefined;
  return { w: rows.reduce((s, r) => s + r.w, 0), l: rows.reduce((s, r) => s + r.l, 0) };
}

export function coachBio(id: string): CoachBio {
  const hit = cache.get(id);
  if (hit) return hit;
  const c = anyCoach(id);
  const at = parseCoachId(id);
  const rng = mulberry32(hashString(`bio:${id}`));
  const out: CoachBio = { stops: [] };
  if (!c || !at) {
    cache.set(id, out);
    return out;
  }
  const team = at.team;
  const region = REGION[TEAM_STATE[team.id] ?? ''];
  const role = at.role;
  const born = (c.from ?? CALENDAR.year) - c.age;
  // When he took the chair he's generated in: an outside hire the offseason after `year`; a generated
  // coach `tenure` seasons before the first season.
  const hiredAt = at.year !== undefined ? at.year + 1 : CALENDAR.year - coachTraits(id).tenure;

  // Playing career: a former player's is his own, at the program that kept him.
  const a = at.player ? generatedAthlete(at.player) : undefined;
  if (at.player && a) {
    out.played = { team: team.id, pos: a.pos, from: at.year! - 3, to: at.year!, line: 'STAYED ON TO COACH', player: at.player };
  } else if (rng() < (role === 'TRAINER' ? BIO.playedTrainer : BIO.played)) {
    const school = schoolNear(rng, team.profile.prestige, region, BIO.playDrop);
    const pos = pickOf(rng, PLAYED[role]);
    const from = born + 18;
    const to = from + 3 + (rng() < 0.3 ? 1 : 0);
    const r = rng();
    const line = r < BIO.walkOn ? 'WALK-ON' : r < BIO.walkOn + BIO.allConf ? 'ALL-CONFERENCE' : r < BIO.walkOn + BIO.allConf + BIO.starter4 ? '4-YR STARTER' : rng() < 0.55 ? 'STARTER' : 'RESERVE';
    const nflOdds = line === 'ALL-CONFERENCE' ? BIO.nfl * 3.5 : line === '4-YR STARTER' ? BIO.nfl * 1.5 : line === 'WALK-ON' ? BIO.nfl * 0.2 : BIO.nfl * 0.5;
    const nfl = !at.ga && rng() < nflOdds ? { city: pickOf(rng, PRO_CITIES), years: between(rng, [1, 8]) } : undefined;
    out.played = { team: school.id, pos, from, to, line, ...(nfl ? { nfl } : {}) };
  }

  // Stops before he took his chair, from the end of his playing days (or the NFL) to `hiredAt`: a GA
  // job first, then stops of a few years each that fill the span, newest built first.
  const firstYear = Math.max((out.played?.to ?? born + 21) + 1 + (out.played?.nfl?.years ?? 0), born + 22);
  const stops: CoachStop[] = [];
  const outside = at.year !== undefined && !at.ga;
  const span = hiredAt - firstYear - 2;
  if (!at.ga && span > 0) {
    const k = Math.max(1, Math.min(9, Math.round(span / 3.6)));
    const weights = Array.from({ length: k }, () => 0.6 + rng());
    const total = weights.reduce((x, y) => x + y, 0);
    let end = hiredAt - 1;
    let chair: AnyRole = role;
    let prestige = team.profile.prestige;
    let last = team.id;
    for (let i = 0; i < k; i++) {
      const len = i === k - 1 ? end - (firstYear + 2) + 1 : Math.max(1, Math.round((weights[i] / total) * span));
      const from = Math.max(firstYear + 2, end - len + 1);
      if (from > end) break;
      // A step down the ladder most of the time; the same chair at a smaller program otherwise.
      if (chair === 'HC' || rng() < 0.55) chair = pickOf(rng, STEP_DOWN[chair]);
      prestige -= BIO.stopDrop * rng();
      if (outside && i < 2) {
        const o = pickOf(rng, role === 'HC' ? OUTSIDE_HC : OUTSIDE_ANY);
        stops.push({ label: o.label, role: o.role ?? chair, from, to: end });
      } else {
        let school = schoolNear(rng, prestige, rng() < 0.6 ? region : undefined, 0);
        if (school.id === last) school = schoolNear(rng, prestige, undefined, 0);
        last = school.id;
        const rec = realRecord(school.id, from, end);
        stops.push({ team: school.id, role: chair, from, to: end, ...(rec ?? {}) });
      }
      end = from - 1;
    }
    // He started as a GA (or a quality-control assistant) where he played, or near it.
    const where = out.played && rng() < 0.6 ? out.played.team : schoolNear(rng, prestige, region, 0).id;
    stops.push({ team: where, role: rng() < 0.7 ? 'GA' : 'QC', from: firstYear, to: Math.min(end, firstYear + 1) });
  }
  out.stops = stops.reverse();
  cache.set(id, out);
  return out;
}

/** Every stop, oldest first: the seeded ones before the save, then his career rows grouped by chair. */
export function coachStops(state: SeasonState, id: string): CoachStop[] {
  const out = [...coachBio(id).stops];
  const at = parseCoachId(id);
  const rows = state.coachCareers?.[id]?.seasons ?? [];
  // The chair he was generated in, from his hire to the first season with rows.
  if (at) {
    const first = rows[0]?.year ?? state.year;
    const from = at.year !== undefined ? at.year + 1 : CALENDAR.year - coachTraits(id).tenure;
    if (from < first) {
      const rec = realRecord(at.team.id, from, first - 1);
      out.push({ team: at.team.id, role: at.ga ? 'GA' : at.role, from, to: first - 1, ...(rec ?? {}) });
    }
  }
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && last.team === r.team && last.role === r.role && last.to === r.year - 1) {
      last.to = r.year;
      last.w = (last.w ?? 0) + r.w;
      last.l = (last.l ?? 0) + r.l;
    } else {
      out.push({ team: r.team, role: r.role, from: r.year, to: r.year, w: r.w, l: r.l });
    }
  }
  return out;
}

export const STOP_ROLE = (role: CoachStop['role']): string =>
  role === 'GA' ? 'GRAD ASSISTANT' : role === 'QC' ? 'QUALITY CONTROL' : role === 'HC' ? 'HEAD COACH' : COACH_ROLES.includes(role) ? `${role === 'TRAINER' ? 'HEAD TRAINER' : `${role} COACH`}`.replace('OC COACH', 'OFF. COORD.').replace('DC COACH', 'DEF. COORD.') : role;
