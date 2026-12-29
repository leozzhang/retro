import type { Athlete } from '../data/athletes';
import { worldCache } from '../world/registry';
import { templateValue } from '../data/athletes';
import { OVR_WEIGHTS, type Position } from '../data/positions';
import type { RatingKey } from '../data/ratings';
import { temperament } from './morale';
import type { RecruitPlan, SeasonState } from './types';

/**
 * The recruiting plan (docs/RECRUIT_PLAN.md): the head coach's standing orders to his staff, set in the
 * staff meetings and on the recruit screen's PLAN tab. The user's team only (CPU staffs run the default).
 *
 * Every dial moves **staff time**: a position coach's week is `PLAN.hours` (16) split over five buckets,
 * and each dial step moves hours between them, never adds any. The buckets turn into the numbers the
 * recruiting and portal code read (`staffTime`):
 * - CONTACTS: contacts a position coach makes a week (8 at the default).
 * - EVALUATION: how much each contact sharpens his read (`evalMul`, 1 at the default 2 hours).
 * - TRAVEL: how much a contact outside the school's region builds (`outMul`, 1 at the default 2 hours).
 * - VISITS: the head coach's hosting and living rooms: summer official visits and in-homes (`visitMul`).
 * - PORTAL: banked for the winter: the portal's coach targets, calls and visits (`portalMul`).
 *
 * The default plan is today's staff exactly: `staffTime(undefined)` and `staffTime(DEFAULT_PLAN)` read
 * the constants the recruiting and portal code always used, so a user who never touches the plan
 * recruits as before.
 *
 * Tuning (`PLAN`): `hours` the default buckets; each dial's `moves` (hours by bucket per step, summing to
 * 0) and its value terms: `hold` the spots held for the portal by CLASS MIX; `potW` how much of the
 * read potential over the level a prospect is worth by TALENT, `floor` how much lower UPSIDE's board
 * reaches; `makeupW` what a point of makeup is worth by MAKEUP; `home` the value of an in-state (and
 * in-region) prospect at HOME, `rank` how far down a prospect's list NATIONAL reaches; `offerMult` and
 * `boardMult` by CLASS SHAPE, with `focus` what each contact builds (fewer names, deeper ties) `offerRank` how far down a prospect's list the staff still offers (FEW STARS reaches), and `wideFloor` how much lower WIDE NET's board goes (added to TALENT's `floor`); by TIMING the summer's share of the visits (`summer`), the in-homes'
 * (`homes`), the summer offer pace (`pace`), EARLY's push (a prospect whose best offer is ours may decide `earlyWeeks` before his time, and those
 * commits are `soft`er: added to the decommit logit), and LATE's flip work (`flipRank`, `elsewhere`, and
 * `flipGap`, how much more a LATE rival's lead pulls at another school's commit); `traitW`
 * the value of a point over his template in the trait's ratings, and the evaluation it shifts (`fit`);
 * `pri` the need multiplier by priority and the contact order it adds; `midWeek` the midseason meeting's week.
 */
export const PLAN = {
  hours: { contacts: 8, eval: 2, travel: 2, visits: 2, portal: 2 },
  minContacts: 4,
  hold: [2, 5, 8],
  potW: [0.1, 0.4, 0.8],
  floor: [0, 0, 2],
  makeupW: [0, 4, 8],
  home: { state: 3, region: 1.5 },
  rank: [12, 12, 18],
  offerMult: [1.5, 2, 2.5],
  boardMult: [2, 3, 4],
  focus: [1.3, 1, 0.85],
  offerRank: [9, 6, 6],
  wideFloor: [0, 0, 3],
  summer: [1.5, 1, 0.5],
  homes: [0.67, 1, 1.33],
  pace: [0.2, 0.1, 0.1],
  flipRank: [2, 2, 4],
  elsewhere: [0.5, 0.5, 0.75],
  earlyWeeks: [3, 0, 0],
  soft: [0.5, 0, 0],
  flipGap: [1, 1, 1.5],
  traitW: 0.25,
  fit: 0.15,
  pri: { need: { 1: 1.5, 0: 1, [-1]: 0.5 } as Record<number, number>, contact: 2 },
  /** The midseason meeting comes after this week's recruiting (after the week-6 board refresh). */
  midWeek: 6,
};

export type Bucket = keyof typeof PLAN.hours;
export const BUCKETS: Bucket[] = ['contacts', 'eval', 'travel', 'visits', 'portal'];
export const BUCKET_LABEL: Record<Bucket, string> = { contacts: 'CONTACTS', eval: 'EVALUATION', travel: 'TRAVEL', visits: 'VISITS', portal: 'PORTAL' };

export type Trait = 'none' | 'speed' | 'power' | 'polish';
export type DialId = 'mix' | 'talent' | 'makeup' | 'geo' | 'shape' | 'timing';

/** A dial: its steps (the default `at`), what each says it does, and the hours each step moves. */
export interface Dial {
  id: DialId;
  label: string;
  steps: string[];
  at: number;
  /** One plain line per step: what the staff does differently. */
  says: string[];
  /** Hours moved, by step (index), by bucket: each sums to 0. */
  moves: Partial<Record<Bucket, number>>[];
}

export const DIALS: Dial[] = [
  {
    id: 'mix', label: 'CLASS MIX', steps: ['HIGH SCHOOL', 'BALANCED', 'PORTAL'], at: 1,
    says: [
      'HOLD 2 SPOTS FOR TRANSFERS. THE STAFF SPENDS THE PORTAL HOUR ON HIGH SCHOOL CONTACTS',
      'HOLD 5 SPOTS FOR TRANSFERS',
      'HOLD 8 SPOTS FOR TRANSFERS. AN HOUR OF CONTACTS GOES TO SCOUTING THE PORTAL',
    ],
    moves: [{ portal: -1, contacts: 1 }, {}, { portal: 1, contacts: -1 }],
  },
  {
    id: 'talent', label: 'TALENT', steps: ['READY NOW', 'BALANCED', 'UPSIDE'], at: 1,
    says: [
      'PLAYERS WHO CAN HELP NEXT YEAR. LESS FILM, MORE CONTACTS',
      'LEVEL NOW, AND SOME OF THE CEILING',
      'THE CEILING. MORE FILM ON EACH KID, SO FEWER CONTACTS; THE BOARD REACHES LOWER FOR RAW TALENT',
    ],
    moves: [{ eval: -1, contacts: 1 }, {}, { eval: 1, contacts: -1 }],
  },
  {
    id: 'makeup', label: 'MAKEUP', steps: ['TALENT ONLY', 'CHARACTER', 'CHARACTER FIRST'], at: 0,
    says: [
      'THE STAFF RECRUITS THE PLAYER, NOT THE PERSON',
      'TEAM-FIRST, STEADY KIDS COUNT. AN HOUR OF CONTACTS GOES TO HOME TALKS AND COACHES',
      'CHARACTER COMES FIRST. TWO HOURS OF CONTACTS GO TO LEARNING WHO HE IS',
    ],
    moves: [{}, { eval: 1, contacts: -1 }, { eval: 2, contacts: -2 }],
  },
  {
    id: 'geo', label: 'GEOGRAPHY', steps: ['HOME', 'BALANCED', 'NATIONAL'], at: 1,
    says: [
      'IN-STATE AND NEARBY FIRST. LESS TRAVEL, MORE CONTACTS, BUT A TRIP FAR AWAY BUILDS LESS',
      'WHEREVER THE PLAYERS ARE',
      'THE WHOLE COUNTRY. MORE TRAVEL, FEWER CONTACTS; THE BOARD REACHES FURTHER DOWN THEIR LISTS',
    ],
    moves: [{ travel: -1, contacts: 1 }, {}, { travel: 1, contacts: -1 }],
  },
  {
    id: 'shape', label: 'CLASS SHAPE', steps: ['FEW STARS', 'BALANCED', 'WIDE NET'], at: 1,
    says: [
      'FEWER OFFERS, A SHORTER BOARD, REACHING FOR KIDS WHO RANK US AS LOW AS 9TH: EACH CONTACT BUILDS 1.3X. AN HOUR OF CONTACTS MOVES TO VISITS AND IN-HOMES',
      'TWO OFFERS A SPOT, THREE NAMES ON THE BOARD A SPOT',
      'MORE OFFERS, A LONGER BOARD THAT REACHES 3 POINTS LOWER FOR KIDS WHO RANK US HIGH: THE CLASS FILLS SOONER, A LITTLE LOWER. EACH CONTACT BUILDS 0.85X; AN HOUR OF VISITS MOVES TO CONTACTS',
    ],
    moves: [{ contacts: -1, visits: 1 }, {}, { visits: -1, contacts: 1 }],
  },
  {
    id: 'timing', label: 'TIMING', steps: ['EARLY', 'BALANCED', 'LATE'], at: 1,
    says: [
      'PUSH FOR COMMITMENTS: MORE SUMMER VISITS AND OFFERS, KIDS WHO LIKE US BEST DECIDE UP TO 3 WEEKS SOONER, BUT THOSE COMMITS ARE SOFTER. FEWER IN-HOMES',
      'THE USUAL CALENDAR',
      'PLAY THE LONG GAME: FEWER SUMMER VISITS, MORE IN-HOMES, AND KEEP WORKING OTHER SCHOOLS\' COMMITS: OUR LEAD PULLS 1.5X AT THEM',
    ],
    moves: [{}, {}, {}],
  },
];

export const TRAITS: Trait[] = ['none', 'speed', 'power', 'polish'];
export const TRAIT_LABEL: Record<Trait, string> = { none: 'NONE', speed: 'SPEED', power: 'POWER', polish: 'POLISH' };
/** The ratings a trait reads (those that count at his position). */
export const TRAIT_KEYS: Record<Exclude<Trait, 'none'>, RatingKey[]> = {
  speed: ['spd', 'acc'],
  power: ['str', 'rbk', 'bsh', 'tkl', 'rsh'],
  polish: ['rte', 'cth', 'rls', 'sac', 'mac', 'pbk', 'mcv', 'zcv', 'prc'],
};
const OFFENSE = new Set<Position>(['QB', 'HB', 'FB', 'WR', 'TE', 'OT', 'OG', 'C']);
const DEFENSE = new Set<Position>(['DE', 'DT', 'OLB', 'MLB', 'CB', 'FS', 'SS']);
export const sideOf = (pos: Position): 'off' | 'def' | undefined => (OFFENSE.has(pos) ? 'off' : DEFENSE.has(pos) ? 'def' : undefined);

export const DEFAULT_PLAN: RecruitPlan = { mix: 1, talent: 1, makeup: 0, geo: 1, shape: 1, timing: 1 };

/** The user's plan (CPU staffs: none, the default). */
export function planOf(state: SeasonState, team: string): RecruitPlan | undefined {
  return team === state.config.userTeamId ? state.teamState[team]?.rplan : undefined;
}

/** What the staff's time and taste come to: the numbers recruiting and the portal read. */
export interface StaffTime {
  hours: Record<Bucket, number>;
  hold: number;
  contacts: number;
  evalMul: number;
  outMul: number;
  inHomes: number;
  summerVisits: number;
  portal: { coachTargets: number; calls: number; visits: number };
  potW: number;
  floor: number;
  makeupW: number;
  homeW: boolean;
  rank: number;
  offerMult: number;
  boardMult: number;
  focus: number;
  offerRank: number;
  pace: number;
  earlyWeeks: number;
  soft: number;
  flipGap: number;
  flipRank: number;
  elsewhere: number;
  traits: { off: Trait; def: Trait };
  pri: Partial<Record<Position, number>>;
}

/** The bucket hours a plan comes to. */
export function hoursOf(plan: RecruitPlan | undefined): Record<Bucket, number> {
  const h = { ...PLAN.hours };
  if (!plan) return h;
  for (const d of DIALS) for (const [b, x] of Object.entries(d.moves[plan[d.id]] ?? {})) h[b as Bucket] += x;
  return h;
}

const cache = worldCache(new Map<string, StaffTime>());

/** The staff's numbers under a plan (undefined: the default, today's constants). */
export function staffTime(plan: RecruitPlan | undefined): StaffTime {
  const key = plan ? JSON.stringify(plan) : '';
  const hit = cache.get(key);
  if (hit) return hit;
  const p = plan ?? DEFAULT_PLAN;
  const h = hoursOf(plan);
  const H = PLAN.hours;
  const visit = h.visits / H.visits;
  const port = h.portal / H.portal;
  const out: StaffTime = {
    hours: h,
    hold: PLAN.hold[p.mix],
    contacts: Math.max(PLAN.minContacts, h.contacts),
    evalMul: Math.max(0.25, h.eval / H.eval),
    outMul: 0.6 + 0.4 * (h.travel / H.travel),
    inHomes: Math.round(6 * visit * PLAN.homes[p.timing]),
    summerVisits: Math.round(2 * visit * PLAN.summer[p.timing]),
    portal: { coachTargets: Math.round(4 * port), calls: Math.round(8 * port), visits: Math.round(4 * port) },
    potW: PLAN.potW[p.talent],
    floor: PLAN.floor[p.talent] + PLAN.wideFloor[p.shape],
    makeupW: PLAN.makeupW[p.makeup],
    homeW: p.geo === 0,
    rank: PLAN.rank[p.geo],
    offerMult: PLAN.offerMult[p.shape],
    boardMult: PLAN.boardMult[p.shape],
    focus: PLAN.focus[p.shape],
    offerRank: PLAN.offerRank[p.shape],
    pace: PLAN.pace[p.timing],
    earlyWeeks: PLAN.earlyWeeks[p.timing],
    soft: PLAN.soft[p.timing],
    flipGap: PLAN.flipGap[p.timing],
    flipRank: PLAN.flipRank[p.timing],
    elsewhere: PLAN.elsewhere[p.timing],
    traits: { off: p.traits?.off ?? 'none', def: p.traits?.def ?? 'none' },
    pri: p.pri ?? {},
  };
  cache.set(key, out);
  return out;
}

/** His makeup as a staff weighs it: team-first, not proud, steady. About -1..1. */
export function makeupScore(a: Pick<Athlete, 'id'>): number {
  const t = temperament(a);
  return (t.team - 1) - 0.5 * (t.pride - 1) + t.base;
}

/** How far over his position's template at his level he is in a trait's ratings (those that count at his position). */
export function traitScore(a: Athlete, level: number, trait: Trait): number {
  if (trait === 'none') return 0;
  const w = OVR_WEIGHTS[a.pos];
  const keys = TRAIT_KEYS[trait].filter((k) => (w[k] ?? 0) > 0);
  if (!keys.length) return 0;
  return keys.reduce((s, k) => s + a.r[k] - templateValue(a.pos, k, level), 0) / keys.length;
}

/** The trait the plan emphasizes at his position. */
export const traitFor = (t: StaffTime, pos: Position): Trait => {
  const side = sideOf(pos);
  return side ? t.traits[side] : 'none';
};

/** A plan with one dial moved, for the screens. */
export function withDial(plan: RecruitPlan | undefined, id: DialId, step: number): RecruitPlan {
  const p = { ...(plan ?? DEFAULT_PLAN) };
  const d = DIALS.find((x) => x.id === id)!;
  p[id] = Math.max(0, Math.min(d.steps.length - 1, step));
  return p;
}

/** The user's plan, set (a plan equal to the default is stored as none). */
export function setPlan(state: SeasonState, plan: RecruitPlan): void {
  const ts = (state.teamState[state.config.userTeamId] ??= {});
  const clean: RecruitPlan = { ...plan };
  if (clean.pri) {
    for (const [k, v] of Object.entries(clean.pri)) if (!v) delete clean.pri[k as Position];
    if (!Object.keys(clean.pri).length) delete clean.pri;
  }
  if (clean.traits && (clean.traits.off ?? 'none') === 'none' && (clean.traits.def ?? 'none') === 'none') delete clean.traits;
  if (JSON.stringify(clean) === JSON.stringify(DEFAULT_PLAN)) delete ts.rplan;
  else ts.rplan = clean;
}
