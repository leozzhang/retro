import { anyCoach, coachName, GROUPS, type Group } from '../data/coaches';
import { defStyle, type DefStyle } from '../data/identity';
import { ocStyle, type OffStyle } from '../data/offStyles';
import type { Athlete } from '../data/athletes';
import type { Position } from '../data/positions';
import { teamById, TEAMS } from '../data/teams';
import { clamp } from '../engine/math';
import { careerOf } from './career';
import { bondOf, repOf } from './carousel';
import { groupOf } from './emphasis';
import { chairsByYear, creditPicks, roomCredits } from './roomCredit';
import type { SeasonState } from './types';
import { staffFor } from './world';

/**
 * The coordinators as recruits and transfers see them (docs/COACHES.md, "Coordinators"). A coordinator
 * runs a whole side of the ball, so his name reaches every room on it, more broadly and more weakly than
 * a position coach's:
 * - `draw`: his RECRUIT, his reputation and his side's room credit (drafted players he coached, over
 *   `drafts` seasons), weighted by `w`, as a z-score against the coordinators in the program's tier (within
 *   ±`cap`). Centered by tier, so the league and its tiers are unchanged and only programs spread apart.
 * - `recruit`: per SD of draw, the HS recruits' appeal for his side's groups, times the prospect's wants
 *   DEV + COACH + half NFL. `portal`: the same in the portal, times the player's motives DEV + half WIN;
 *   his own players see it too, so a strong coordinator keeps his side as well as drawing to it.
 * - `fresh`: a new hire's first cycle (hired this offseason or in the season he's in), a draw above his
 *   tier's average counts `1 + fresh` times: the buzz of a name the program just brought in.
 * - `scheme`: the pull of his scheme for the positions it features (`SCHEME_PULL`), centered by group.
 * - `churn`: appeal lost for each coordinator change past the first over the last `churnYears` seasons.
 * - `carry`: an uncommitted prospect on his side gains this times the interest his old school built, for
 *   his new one; `coachLeft` a commit's bond when he leaves (the decommit and the interest following him).
 * - `coached`: a school whose coordinator coached a transfer before pulls him (fading as the position
 *   coach's `PORTAL.coached`).
 * - `bond`: what a player's bond with his coordinator is, for when he leaves: `years` times the seasons
 *   together (`bondOf`) plus `grow` times his overall gained in the seasons that coordinator ran his
 *   side, over `gain`. A player who grew under him is bonded; a veteran who stood still barely is.
 * `on` false is the control: none of it, and the old reaction to a coordinator leaving.
 */
export const COORD = {

  on: true,
  w: { recruit: 0.5, rep: 0.3, credit: 0.2 },
  cap: 2.5,
  drafts: 3,
  recruit: 0.1,
  portal: 0.1,
  fresh: 0.5,
  scheme: 0.03,
  churn: 0.04,
  churnYears: 3,
  carry: 0.2,
  coachLeft: 0.35,
  coached: 0.06,
  bond: { years: 0.4, grow: 0.6, gain: 8 },
};

export type Side = 'OC' | 'DC';
export const SIDE_OF: Partial<Record<Group, Side>> = { QB: 'OC', RB: 'OC', WR: 'OC', TE: 'OC', OL: 'OC', DL: 'DC', LB: 'DC', DB: 'DC' };
export const sideOfPos = (pos: Position): Side | undefined => SIDE_OF[groupOf(pos)];

/** What each scheme features, by group: +1 its stars, −1 the room it uses least. Small (`scheme`). */
export const SCHEME_PULL: Record<OffStyle | DefStyle, Partial<Record<Group, number>>> = {
  airRaid: { QB: 1, WR: 1, RB: -0.5, TE: -0.5 },
  spreadRpo: { QB: 0.5, WR: 0.5, RB: 0.5, TE: -0.5 },
  spreadOption: { QB: 1, RB: 0.5, OL: 0.5, WR: -0.5 },
  pro: { QB: 0.5, TE: 1, OL: 0.5 },
  power: { RB: 1, OL: 1, TE: 1, WR: -1 },
  aggressive: { DL: 1, LB: 0.5, DB: -0.5 },
  balanced: {},
  soft: { DB: 1, DL: -0.5 },
};

export const STYLE_NAME: Record<OffStyle | DefStyle, string> = {
  airRaid: 'AIR RAID', spreadRpo: 'SPREAD RPO', spreadOption: 'SPREAD OPTION', pro: 'PRO STYLE', power: 'POWER',
  aggressive: 'ATTACKING', balanced: 'BALANCED', soft: 'BEND DON\'T BREAK',
};

/** One program's coordinators as recruits see them. */
export interface CoordView {
  /** Each coordinator's draw, in SD against the league. */
  draw: Record<Side, number>;
  /** The schemes' pull by group, centered against the league, unscaled (times `scheme`). */
  scheme: Partial<Record<Group, number>>;
  /** Coordinator changes past the first over the last `churnYears` seasons, and all of them. */
  churn: number;
  changes: number;
  style: Record<Side, OffStyle | DefStyle>;
}

const EMPTY: CoordView = { draw: { OC: 0, DC: 0 }, scheme: {}, churn: 0, changes: 0, style: { OC: 'pro', DC: 'balanced' } };

/** The league's coordinators' spread, for a candidate's draw: means and SDs of each part and of the blend. */
interface Spread { m: [number, number, number, number]; sd: [number, number, number, number] }
const memo = new WeakMap<SeasonState, { key: string; map: Map<string, CoordView>; spread?: Map<number, Spread>; credit?: Map<string, number> }>();

const keyOf = (state: SeasonState) =>
  `${state.year}:${state.week}:${state.phase}:${state.offseason?.stage ?? ''}:${state.offseason?.round ?? ''}:${state.history.length}:${state.carousel?.moved?.length ?? ''}`;

const meanSd = (xs: number[]): [number, number] => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return [m, Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) || 1];
};

/** Every program's coordinators as recruits see them, cached for the step. */
export function coordViews(state: SeasonState): Map<string, CoordView> {
  const key = keyOf(state);
  const hit = memo.get(state);
  if (hit?.key === key) return hit.map;
  const map = new Map<string, CoordView>();
  if (!COORD.on) {
    for (const t of TEAMS) map.set(t.id, EMPTY);
    memo.set(state, { key, map });
    return map;
  }
  // Room credit on a side: the coordinator's share of the drafted players and names he coached.
  const drafts = state.history.filter((h) => h.draft).slice(-COORD.drafts);
  const credit = new Map<string, number>();
  for (const c of roomCredits(state, drafts)) {
    if (c.role !== 'OC' && c.role !== 'DC') continue;
    credit.set(c.coach, (credit.get(c.coach) ?? 0) + c.share * creditPicks(c, (r) => (r === 1 ? 2 : r <= 3 ? 1 : 0.5)));
  }
  const rows: { team: string; tier: number; side: Side; recruit: number; rep: number; credit: number }[] = [];
  const styles = new Map<string, Record<Side, OffStyle | DefStyle>>();
  for (const t of TEAMS) {
    const staff = staffFor(state, t.id);
    for (const side of ['OC', 'DC'] as Side[]) {
      const c = staff[side];
      rows.push({ team: t.id, tier: t.profile.tier, side, recruit: c.r.recruit ?? 50, rep: repOf(state, c.id, side), credit: credit.get(c.id) ?? 0 });
    }
    styles.set(t.id, { OC: ocStyle(staff.OC), DC: staff.DC.style ?? defStyle(t.id) });
  }
  // Against the coordinators in the same tier, as the head coach's effects are (season/coaching.ts
  // `HEAD_EFFECT`): reputation and RECRUIT track the program's level, and a league-wide score would pull
  // talent up the tiers. A recruit choosing between peers reads the coordinators against each other.
  const z = new Array<number>(rows.length).fill(0);
  const spread = new Map<number, Spread>();
  for (let tier = 1; tier <= 5; tier++) {
    const ix = rows.map((r, i) => (r.tier === tier ? i : -1)).filter((i) => i >= 0);
    if (!ix.length) continue;
    const part = (k: 'recruit' | 'rep' | 'credit') => meanSd(ix.map((i) => rows[i][k]));
    const [pr, pp, pc] = [part('recruit'), part('rep'), part('credit')];
    const raw = ix.map((i) => COORD.w.recruit * (rows[i].recruit - pr[0]) / pr[1] + COORD.w.rep * (rows[i].rep - pp[0]) / pp[1] + COORD.w.credit * (rows[i].credit - pc[0]) / pc[1]);
    const pw = meanSd(raw);
    ix.forEach((i, j) => (z[i] = (raw[j] - pw[0]) / pw[1]));
    spread.set(tier, { m: [pr[0], pp[0], pc[0], pw[0]], sd: [pr[1], pp[1], pc[1], pw[1]] });
  }
  // The schemes, centered by group so the league's mean pull is zero.
  const mean: Partial<Record<Group, number>> = {};
  for (const g of GROUPS) {
    let s = 0;
    for (const st of styles.values()) s += (SCHEME_PULL[st.OC][g] ?? 0) + (SCHEME_PULL[st.DC][g] ?? 0);
    mean[g] = s / TEAMS.length;
  }
  const at = chairsByYear(state);
  TEAMS.forEach((t, ti) => {
    const st = styles.get(t.id)!;
    const scheme: Partial<Record<Group, number>> = {};
    for (const g of GROUPS) {
      const v = (SCHEME_PULL[st.OC][g] ?? 0) + (SCHEME_PULL[st.DC][g] ?? 0) - mean[g]!;
      if (v) scheme[g] = Math.round(v * 1000) / 1000;
    }
    const changes = coordChanges(state, t.id, at);
    const staff = staffFor(state, t.id);
    const buzz = (side: Side, v: number) => (v > 0 && isFresh(state, staff[side].id) ? v * (1 + COORD.fresh) : v);
    map.set(t.id, {
      draw: { OC: clamp(buzz('OC', z[ti * 2]), -COORD.cap, COORD.cap), DC: clamp(buzz('DC', z[ti * 2 + 1]), -COORD.cap, COORD.cap) },
      scheme, churn: Math.max(0, changes - 1), changes, style: st,
    });
  });
  memo.set(state, { key, map, spread, credit });
  return map;
}

/**
 * A coordinator's draw wherever he'd sit, against the coordinators of that program's `tier` as they stand:
 * for the hiring card. `recruit` his RECRUIT as he'd be in the chair.
 */
export function drawOf(state: SeasonState, coachId: string, side: Side, recruit: number, tier: number): number {
  coordViews(state);
  const m = memo.get(state);
  const sp = m?.spread?.get(tier);
  if (!COORD.on || !sp) return 0;
  const { m: mu, sd } = sp;
  const raw = COORD.w.recruit * (recruit - mu[0]) / sd[0] + COORD.w.rep * (repOf(state, coachId, side) - mu[1]) / sd[1]
    + COORD.w.credit * ((m!.credit?.get(coachId) ?? 0) - mu[2]) / sd[2];
  const d = (raw - mu[3]) / sd[3];
  // On the hiring card he's a new hire wherever he goes.
  return clamp(d > 0 ? d * (1 + COORD.fresh) : d, -COORD.cap, COORD.cap);
}

/** Hired this offseason, or the offseason before the season being played (`hired` is the offseason's year). */
const isFresh = (state: SeasonState, id: string) => {
  const h = state.coaches?.[id]?.hired;
  return h !== undefined && (state.phase === 'offseason' ? h === state.year : h === state.year - 1);
};

export const coordView = (state: SeasonState, team: string): CoordView => coordViews(state).get(team) ?? EMPTY;

/**
 * Coordinator changes at a program over the last `churnYears` seasons: each season (and the chair as it
 * stands now) whose coordinator isn't the season before's.
 */
function coordChanges(state: SeasonState, team: string, at: Map<string, string>): number {
  const staff = staffFor(state, team);
  let n = 0;
  for (const side of ['OC', 'DC'] as Side[]) {
    // The chair by season, oldest first, ending with whoever sits in it now.
    const ids: (string | undefined)[] = [];
    for (let y = state.year - COORD.churnYears; y <= state.year; y++) ids.push(at.get(`${team}:${y}:${side}`));
    if (ids[ids.length - 1] !== staff[side].id) ids.push(staff[side].id);
    for (let i = 1; i < ids.length; i++) if (ids[i] && ids[i - 1] && ids[i] !== ids[i - 1]) n++;
  }
  return n;
}

/** The coordinators' term in a recruit's appeal for a group: draw times his wants, the scheme, less churn. */
export function recruitCoordTerm(v: CoordView, g: Group): { draw: number; flat: number } {
  const side = SIDE_OF[g];
  return { draw: side ? COORD.recruit * v.draw[side] : 0, flat: COORD.scheme * (v.scheme[g] ?? 0) - COORD.churn * v.churn };
}

/** The coordinators' term in a transfer's appeal: draw times his motives DEV + half WIN, the scheme, less churn. */
export function portalCoordTerm(v: CoordView | undefined, pos: Position, m: { DEV: number; WIN: number }): number {
  if (!v || !COORD.on) return 0;
  const g = groupOf(pos);
  const side = SIDE_OF[g];
  return (side ? COORD.portal * (m.DEV + 0.5 * m.WIN) * v.draw[side] : 0) + COORD.scheme * (v.scheme[g] ?? 0) - COORD.churn * v.churn;
}

/**
 * His bond with a coordinator (`COORD.bond`): the seasons together, and his overall gained in the
 * seasons that coordinator ran his side at this school, 0..1.
 */
export function coordBond(state: SeasonState, a: Athlete, team: string, coachId: string, side: Side, years: number): number {
  const gained = gainedUnder(state, a.id, team, coachId, side);
  const B = COORD.bond;
  return clamp(B.years * bondOf(years) + B.grow * clamp(gained / B.gain, 0, 1), 0, 1);
}

/** His overall gained under a coordinator at this school, for the leaving list. */
export function gainedUnder(state: SeasonState, id: string, team: string, coachId: string, side: Side): number {
  const at = chairsByYear(state);
  let gained = 0;
  for (const r of careerOf(state, id)?.seasons ?? []) if (r.team === team && at.get(`${team}:${r.year}:${side}`) === coachId) gained += Math.max(0, r.ovr1 - r.ovr0);
  return gained;
}

const signed1 = (x: number) => `${x >= 0 ? '+' : ''}${x.toFixed(1)}`;

/**
 * His side's coordinator as a card line: "OC J. SMITH (AIR RAID): DRAW +1.4, SCHEME +1 FOR WR". The draw
 * is in SD against the league's coordinators; the scheme's pull is shown when it touches his group.
 */
export function coordLine(state: SeasonState, team: string, pos: Position): string | undefined {
  if (!COORD.on) return undefined;
  const g = groupOf(pos);
  const side = SIDE_OF[g];
  const v = coordView(state, team);
  const c = side ? staffFor(state, team)[side] : undefined;
  const sch = (side ? SCHEME_PULL[v.style[side]][g] : 0) ?? 0;
  const parts = c && side ? [`${side} ${coachName(c)} (${STYLE_NAME[v.style[side]]}): DRAW ${signed1(v.draw[side])}${sch ? `, SCHEME ${sch > 0 ? '+' : ''}${sch} FOR ${g}` : ''}`] : [];
  return parts.join('') || undefined;
}

/** "STAFF TURNOVER: 3 COORDINATOR CHANGES IN 3 YEARS", when it costs appeal. */
export function churnLine(state: SeasonState, team: string): string | undefined {
  const v = coordView(state, team);
  return COORD.on && v.churn > 0 ? `STAFF TURNOVER: ${v.changes} COORDINATOR CHANGES IN ${COORD.churnYears} YEARS` : undefined;
}

/**
 * A coach of his who left this offseason, as a card line: "HIS OC J. SMITH LEFT FOR UGA: HE GAINED +7
 * UNDER HIM". From `Progress.cl` (`c` the coach) or the carousel's chairs as they were.
 */
export function leftLine(state: SeasonState, team: string, a: Athlete, cl: { year: number; role: string; to?: string; c?: string } | undefined): string | undefined {
  if (!cl || cl.year !== state.year) return undefined;
  const id = cl.c ?? state.carousel?.was?.[`${team}:${cl.role}`];
  const c = id ? anyCoach(id) : undefined;
  const role = cl.role === 'HC' ? 'HEAD COACH' : cl.role === 'OC' || cl.role === 'DC' ? cl.role : `${cl.role} COACH`;
  const gain = id && (cl.role === 'OC' || cl.role === 'DC') ? gainedUnder(state, a.id, team, id, cl.role) : 0;
  return `HIS ${role}${c ? ` ${coachName(c)}` : ''} LEFT${cl.to ? ` FOR ${teamById(cl.to).abbr}` : ''}${gain > 0 ? `: HE GAINED +${gain} UNDER HIM` : ''}`;
}
