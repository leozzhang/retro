import { DEV_LABEL, type Athlete, type DevTrait } from '../data/athletes';
import { athleteName, generatedAthlete, healthy, starters } from '../data/depth';
import { overall, type Position } from '../data/positions';
import { teamById, TEAMS } from '../data/teams';
import { clamp, gauss, type Rng } from '../engine/math';
import { tell } from './career';
import { impactPts } from './gameStars';
import { groupOf } from './emphasis';
import { heismanHalo } from './heisman';
import { levelUp } from './progression';
import { ladderTier, standingOf } from './standing';
import { seasonStats, type SeasonLine } from './stats';
import type { AttentionRecord, Progress, SeasonState, SeasonSummary } from './types';
import { seasonRng, squadFor } from './world';

/**
 * National attention (docs/ATTENTION.md): a starter at a smaller program who strings together big games
 * and puts up numbers the whole country can see is GAINING ATTENTION, the way small-school stars become
 * national names in a few weeks. He grows fast, more the further he is from a national-caliber player;
 * kept up to the season's end, he's a NATIONAL NAME. Big programs come for him in the portal and the
 * draft takes a longer look; the program gets a little standing, award buzz and a pipeline at his
 * position whether he stays or goes. At most one a team a season; every team runs the same code. The
 * user's player comes with decisions (season/calls.ts `attentionCall`).
 *
 * - `minTier`: the program's place on the tier ladder by standing (season/standing.ts `ladderTier`):
 *   tier 3 and below.
 * - `fromWeek`..`lastWeek`: the weeks it can start (after the week's games).
 * - The run: of his last `games` team games he started `starts`+, the latest among them, with a mean
 *   game z (season/confidence.ts `gameZ`) of `zIn`+.
 * - Seen: his season box score per game (`impactPts`) in the FBS top `rank[group]` at his group, with
 *   `minGames` games; only groups the box score shows (`BOX`).
 * - `maxOvr`: over it he's already a national-caliber player, known before the season.
 * - `p`: the week's odds for each qualifier, best run first; at most `perWeek` league-wide a week.
 * - Growth by his gap to his own ceiling: drawn once when he gains it (`ceiling`: a normal around
 *   `mean` by `sd`, kept in `lo`..`hi`, and `runW` higher per point of his run's z over `zIn`), so most
 *   land around a national-caliber starter and a few at first-round talent. Stage 1 raises his potential
 *   a share of the gap drawn from `s1` (`min`..`max`) over the higher of his potential and overall,
 *   with a level-up of `points` now and XP x`xp` the rest of the season; stage 2 (`keepStarts` starts
 *   since at a mean z of `zKeep`+) a dev trait step and a share drawn from `s2` of what's left (at
 *   least `min2`).
 * - `portal`, `declare`: logit pulls on his portal entry and draft declaration by stage, plus `exPull`
 *   per point of exposure; `draft`: draft value points for a national name; exposure counts as being seen.
 * - `standing`: power-rating points on the program's season score by stage, plus `exStanding` per point
 *   of exposure (season/standing.ts).
 * - `award`: his award score's multiplier per stage, plus `exAward` per point of exposure (season/awards.ts).
 * - `halo`: picks he's worth to his group's NFL pipeline in recruiting and the portal, by stage, for
 *   the same drafts the picks count.
 * - `wants`: what he wants more of while he has it: a drag on his role's morale unless he holds an
 *   open promise; `teamW` weighs the team's results more.
 */
export const ATTENTION = {
  minTier: 2.6,
  fromWeek: 4,
  lastWeek: 11,
  games: 4,
  starts: 3,
  zIn: 0.75,
  minGames: 4,
  rank: { QB: 12, RB: 12, WR: 15, TE: 5, EDGE: 12, DB: 10 } as Record<BoxGroup, number>,
  maxOvr: 85,
  p: 0.45,
  perWeek: 4,
  ceiling: { mean: 87, sd: 4, lo: 81, hi: 96, runW: 2 },
  s1: [0.25, 0.75] as [number, number],
  min: 2,
  max: 18,
  points: [3, 5] as [number, number],
  xp: 1.5,
  keepStarts: 4,
  zKeep: 0.5,
  s2: [0.3, 0.8] as [number, number],
  min2: 2,
  portal: [2.0, 3.0],
  declare: [0.4, 0.8],
  exPull: 0.25,
  draft: 3,
  standing: [1, 2.5],
  exStanding: 1,
  award: [0.08, 0.15],
  exAward: 0.06,
  halo: [0.5, 1],
  wants: [0.1, 0.15],
  teamW: 0.5,
};

export type BoxGroup = 'QB' | 'RB' | 'WR' | 'TE' | 'EDGE' | 'DB';

/** The groups whose work shows in a box score, by position. */
export const BOX: Partial<Record<Position, BoxGroup>> = {
  QB: 'QB', HB: 'RB', FB: 'RB', WR: 'WR', TE: 'TE', DE: 'EDGE', DT: 'EDGE', OLB: 'EDGE', CB: 'DB', FS: 'DB', SS: 'DB',
};

const DEV_ORDER: DevTrait[] = ['normal', 'impact', 'star', 'elite'];
const round3 = (x: number) => Math.round(x * 1000) / 1000;

/** His attention this season: the stage, or 0. Read through the offseason that follows (the year hasn't turned). */
export function attentionOf(p: Progress | undefined, year: number): 0 | 1 | 2 {
  return p?.att?.y === year ? p.att.s : 0;
}

/** His XP factor while he has attention this season (season/progression.ts). */
export const attentionXp = (p: Progress | undefined, year: number | undefined): number =>
  year !== undefined && p?.att?.y === year && !p.att.f ? ATTENTION.xp : 1;

/** His pull toward leaving this offseason: attention, exposure and the coach's calls (`portal` or `declare`). */
export function attentionPull(p: Progress | undefined, year: number, kind: 'portal' | 'declare'): number {
  const s = attentionOf(p, year);
  const call = p?.ap?.y === year ? p.ap.v : 0;
  if (!s) return call;
  return ATTENTION[kind][s - 1] + ATTENTION.exPull * (p!.att!.ex ?? 0) + call;
}

/** His award score's multiplier this season (season/awards.ts). */
export function attentionAward(p: Progress | undefined, year: number): number {
  const s = attentionOf(p, year);
  return s ? 1 + ATTENTION.award[s - 1] + ATTENTION.exAward * (p!.att!.ex ?? 0) : 1;
}

/** Power-rating points on a program's season score for the attention it drew (season/standing.ts). */
export function attentionStanding(h: SeasonSummary, team: string): number {
  let v = 0;
  for (const r of h.att ?? []) if (r.team === team) v += ATTENTION.standing[r.s - 1] + ATTENTION.exStanding * (r.ex ?? 0);
  return v;
}

/** Picks a program's attention is worth to each position group's pipeline over `seasons` (`team:group`). */
export function haloPicks(seasons: SeasonSummary[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const h of seasons) {
    for (const r of h.att ?? []) {
      const k = `${r.team}:${groupOf(r.pos)}`;
      out.set(k, (out.get(k) ?? 0) + ATTENTION.halo[r.s - 1]);
    }
    // The Heisman finalists count the same way (season/heisman.ts).
    heismanHalo(h, out);
  }
  return out;
}

/** The program's place on the tier ladder lets it have one (tier 3 and below). */
export const smallEnough = (state: SeasonState, team: string): boolean => ladderTier(standingOf(state, team)) >= ATTENTION.minTier;

/** The attention window's run: starts and mean z over the last `games`, with the latest a start. */
export function runOf(aw: Progress['aw']): { starts: number; z: number } | undefined {
  if (!aw?.length || aw[aw.length - 1] === null) return undefined;
  const zs = aw.filter((z): z is number => z !== null);
  return { starts: zs.length, z: zs.reduce((a, b) => a + b, 0) / Math.max(1, zs.length) };
}

/** Rank by box score per game within each group, among players with `minGames` games. */
function boxRanks(stats: Map<string, SeasonLine>): Map<string, number> {
  const by = new Map<BoxGroup, { id: string; v: number }[]>();
  for (const l of stats.values()) {
    const g = BOX[l.pos];
    if (!g || l.games < ATTENTION.minGames) continue;
    let xs = by.get(g);
    if (!xs) by.set(g, (xs = []));
    xs.push({ id: l.id, v: impactPts(l) / l.games });
  }
  const out = new Map<string, number>();
  for (const xs of by.values()) {
    xs.sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1));
    xs.forEach((x, i) => out.set(x.id, i + 1));
  }
  return out;
}

/** His ceiling, drawn when he gains attention: a bigger run points higher (`ATTENTION.ceiling`). */
export function drawCeiling(rng: Rng, z: number): number {
  const C = ATTENTION.ceiling;
  return Math.round(clamp(C.mean + C.runW * Math.max(0, z - ATTENTION.zIn) + C.sd * gauss(rng), C.lo, C.hi));
}

/** A stage's share of the gap, uniform in `[lo, hi]`. */
export const drawShare = (rng: Rng, [lo, hi]: [number, number]): number => lo + (hi - lo) * rng();

/** The potential a stage's raise reaches: a share of his gap to his ceiling. */
export function raisedPotential(potential: number, ovr: number, ceiling: number, share: number, min: number, max = 99): number {
  const from = Math.max(potential, ovr);
  const gain = clamp(Math.round(share * (ceiling - from)), min, max);
  return Math.min(99, from + gain);
}

export interface AttentionEvent {
  team: string;
  athlete: Athlete;
  /** The run that did it: starts, mean z, and his season box score. */
  starts: number;
  z: number;
  line?: SeasonLine;
  /** His FBS rank at his group by box score per game. */
  rank: number;
  /** Stage 1: his potential and overall before and after. */
  pot: [number, number];
  ovr: [number, number];
}

/**
 * The week's attention, after the games (season/season.ts `progress`): qualifiers on teams without one
 * this season, best run first, each in at the week's odds, at most `perWeek`. Stage 1's growth lands
 * now: the raise, the level-up, and his career line.
 */
export function attentionStep(state: SeasonState, week: number): AttentionEvent[] {
  if (state.phase !== 'regular' || week < ATTENTION.fromWeek || week > ATTENTION.lastWeek) return [];
  const cands: { team: string; id: string; starts: number; z: number }[] = [];
  for (const t of TEAMS) {
    const ts = state.teamState[t.id];
    if (!ts?.progress || ts.att?.y === state.year) continue;
    for (const [id, p] of Object.entries(ts.progress)) {
      if (p.att?.y === state.year) continue;
      const run = runOf(p.aw);
      if (run && run.starts >= ATTENTION.starts && run.z >= ATTENTION.zIn) cands.push({ team: t.id, id, ...run });
    }
  }
  if (!cands.length) return [];
  const stats = seasonStats(state);
  const ranks = boxRanks(stats);
  const rng = seasonRng(state, 'attention', week);
  const out: AttentionEvent[] = [];
  const taken = new Set<string>();
  cands.sort((a, b) => b.z - a.z || (a.id < b.id ? -1 : 1));
  for (const c of cands) {
    if (out.length >= ATTENTION.perWeek) break;
    if (taken.has(c.team)) continue;
    const line = stats.get(c.id);
    const rank = ranks.get(c.id);
    const g = line && BOX[line.pos];
    if (!g || !rank || rank > ATTENTION.rank[g]) continue;
    if (rng() >= ATTENTION.p || !smallEnough(state, c.team)) continue;
    const sq = squadFor(state, c.team);
    const a = sq.athletes.find((x) => x.id === c.id);
    if (!a || !healthy(a) || overall(a.r, a.pos) > ATTENTION.maxOvr || !Object.values(starters(sq)).some((x) => x.id === a.id)) continue;
    taken.add(c.team);
    out.push(gainAttention(state, c.team, a, c.starts, c.z, rank, line, week, seasonRng(state, 'attention', c.team, week)));
  }
  return out;
}

/** Stage 1 on one player: the raise, the level-up now, the marks. `a` is the player as he stands. */
export function gainAttention(
  state: SeasonState, team: string, a: Athlete, starts: number, z: number, rank: number, line: SeasonLine | undefined, week: number, rng: Rng,
): AttentionEvent {
  const ts = (state.teamState[team] ??= {});
  const p = ((ts.progress ??= {})[a.id] ??= { xp: 0, lvl: 0, d: {} });
  const ovr0 = overall(a.r, a.pos);
  const ceil = drawCeiling(rng, z);
  const potAfter = raisedPotential(a.potential, ovr0, ceil, drawShare(rng, ATTENTION.s1), ATTENTION.min, ATTENTION.max);
  p.pot = (p.pot ?? 0) + (potAfter - a.potential);
  const base = generatedAthlete(a.id) ?? a;
  const r = { ...a.r };
  const up = levelUp(r, { ...base, potential: base.potential + p.pot }, {}, rng, true, ATTENTION.points);
  if (Object.keys(up.d).length) {
    p.lvl++;
    if (p.up?.week !== week) p.up = { week, d: {} };
    for (const [k, v] of Object.entries(up.d) as [keyof typeof up.d, number][]) {
      p.d[k] = (p.d[k] ?? 0) + v;
      p.up.d[k] = (p.up.d[k] ?? 0) + v;
    }
    p.up.big = true;
  }
  p.att = { y: state.year, s: 1, w: week, n: 0, z: 0, o: ovr0, c: ceil };
  ts.att = { y: state.year, id: a.id };
  const ovr1 = overall(r, a.pos);
  tell(state, a.id, { week, team, kind: 'attention', text: `Gaining national attention: potential ${a.potential} to ${potAfter}` });
  return { team, athlete: a, starts, z: round3(z), line, rank, pot: [a.potential, potAfter], ovr: [ovr0, ovr1] };
}

export interface NationalEvent {
  team: string;
  athlete: Athlete;
  /** A national name, or the buzz faded. */
  kept: boolean;
  starts: number;
  z: number;
  pot: [number, number];
  dev?: [DevTrait, DevTrait];
}

/**
 * The season's close (season/season.ts, as the champion is crowned): each player with attention kept it
 * up (a national name: a dev trait step unless a breakout gave him one this season, and more room) or
 * the buzz faded (stage 1's gains stay). Returns the history's records.
 */
export function closeAttention(state: SeasonState): { records: AttentionRecord[]; events: NationalEvent[] } {
  const records: AttentionRecord[] = [];
  const events: NationalEvent[] = [];
  for (const t of TEAMS) {
    const ts = state.teamState[t.id];
    if (ts?.att?.y !== state.year) continue;
    const p = ts.progress?.[ts.att.id];
    if (!p?.att || p.att.y !== state.year) continue;
    const a = squadFor(state, t.id).athletes.find((x) => x.id === ts.att!.id);
    if (!a) continue;
    const att = p.att;
    const z = att.n ? att.z / att.n : 0;
    const kept = att.n >= ATTENTION.keepStarts && z >= ATTENTION.zKeep;
    const ev: NationalEvent = { team: t.id, athlete: a, kept, starts: att.n, z: round3(z), pot: [a.potential, a.potential] };
    if (kept) {
      att.s = 2;
      if (p.bo !== state.year && a.dev !== 'elite') {
        const to = DEV_ORDER[DEV_ORDER.indexOf(a.dev) + 1];
        p.dev = to;
        ev.dev = [a.dev, to];
      }
      const rng = seasonRng(state, 'national', t.id);
      const potAfter = raisedPotential(a.potential, overall(a.r, a.pos), att.c ?? ATTENTION.ceiling.mean, drawShare(rng, ATTENTION.s2), ATTENTION.min2);
      p.pot = (p.pot ?? 0) + (potAfter - a.potential);
      ev.pot = [a.potential, potAfter];
      tell(state, a.id, {
        team: t.id, kind: 'attention',
        text: `A national name${ev.dev ? `: ${DEV_LABEL[ev.dev[1]]} talent` : ''}, potential ${ev.pot[0]} to ${ev.pot[1]}`,
      });
    } else {
      att.f = 1;
    }
    records.push({ team: t.id, id: a.id, name: athleteName(a), pos: a.pos, s: att.s, ...(att.ex ? { ex: att.ex } : {}) });
    events.push(ev);
  }
  return { records, events };
}

/** The news line for stage 1: the run in numbers. */
export function attentionNews(e: AttentionEvent): string {
  const t = teamById(e.team);
  return `GAINING ATTENTION: ${athleteName(e.athlete).toUpperCase()} (${t.abbr} ${e.athlete.pos}), NO. ${e.rank} NATIONALLY AT HIS POSITION. POTENTIAL ${e.pot[0]} TO ${e.pot[1]}`;
}

/** The news line for the season's close. */
export function nationalNews(e: NationalEvent): string {
  const t = teamById(e.team);
  const who = `${athleteName(e.athlete).toUpperCase()} (${t.abbr} ${e.athlete.pos})`;
  return e.kept
    ? `NATIONAL NAME: ${who} KEPT IT UP ALL SEASON.${e.dev ? ` ${DEV_LABEL[e.dev[1]].toUpperCase()} TALENT,` : ''} POTENTIAL ${e.pot[0]} TO ${e.pot[1]}`
    : `THE BUZZ FADES: ${who} COOLED OFF AFTER HE GAINED ATTENTION`;
}

/** The attention window and the stretch since, after a game (season/confidence.ts `confidenceStep`). */
export function trackAttention(p: Progress, year: number, started: boolean, z: number): void {
  if (started || p.aw) {
    const aw = [...(p.aw ?? []), started ? round3(z) : null].slice(-ATTENTION.games);
    if (aw.every((x) => x === null)) delete p.aw;
    else p.aw = aw;
  }
  if (started && p.att?.y === year && !p.att.f) {
    p.att.n++;
    p.att.z = round3(p.att.z + z);
  }
}
