import { standingOf } from './standing';
import { sameConf } from './confNames';
import { isIndependent } from '../data/season/conferences';
import { PROGRAM_STORY, pulseWhy } from './programStory';
import { athleteName, starters } from '../data/depth';
import { RIVALRIES } from '../data/season/rivalries';
import { teamById, type Team } from '../data/teams';
import { hashString } from '../engine/math';
import { heismanRace } from './awards';
import { winOdds } from './simGame';
import { securityOf } from './carousel';
import { HOT_SEAT } from './coach';
import { storySignals } from './fanStories';
import { latestPoll, rankIn } from './polls';
import { coachStart, coachTenure, ordinal, pastSeasons, rivalrySeries, trophies, type SeasonRow, type Tenure, type Trophies } from './program';
import { classRanks } from './recruiting';
import { records, recordText, standings, type TeamRecord } from './standings';
import { seasonStats, type SeasonLine } from './stats';
import type { SeasonState } from './types';
import { squadFor } from './world';
import { LABELS, TROPHY_SHORT_UP } from '../data/world';

/**
 * The fan pulse: what a program's fans are feeling and talking about, from what a fan would know
 * (the record against what was expected, the head coach's year, the QB, the rivalry, the polls, the
 * trend, recruiting), and the program's own stories (season/fanStories.ts). Computed on demand,
 * never stored, and nothing in the sim reads it. Wording is picked by a hash of team, year and week,
 * not the season's RNG. See docs/PROGRAM.md.
 */

export type Tone = 'hope' | 'worry' | 'calm';

/** What a point is about. The page shows at most one per group while other groups have something to say. */
export type Group = 'results' | 'race' | 'coach' | 'players' | 'rivals' | 'peers' | 'history' | 'realign' | 'offseason' | 'texture' | 'why';

export interface TalkingPoint {
  /** -1 (worry) .. 1 (hope). */
  score: number;
  weight: number;
  text: string;
  tone: Tone;
  /** Which signal said it, for tests. */
  key: string;
  group: Group;
  /** Other teams the text names, for links. */
  teams?: string[];
}

export interface Pulse {
  /** -1 .. 1, and its word. */
  mood: number;
  label: string;
  /** What the fans expect from the program, from its standing. */
  expect: string;
  /** What the page shows, and every signal that spoke (the mood is all of them). */
  points: TalkingPoint[];
  all: TalkingPoint[];
}

export const PULSE = {
  /** Talking points shown. */
  points: 5,
  /** The weight of the `why` point (a program off its normal, season/programStory.ts): enough to always make the five. */
  whyWeight: 6,
  /** The mood: the weighted mean of every signal's score, stretched. */
  stretch: 1.4,
  /** Salience jitter (±), from the hash, so equal stories take turns. */
  jitter: 0.15,
  /** The calm "about as expected" line is filler: shown only with fewer than this many other points. */
  filler: 3,
  labels: [
    [-0.6, 'FURIOUS'], [-0.38, 'FRUSTRATED'], [-0.2, 'RESTLESS'], [-0.07, 'UNEASY'], [0.07, 'STEADY'], [0.25, 'HOPEFUL'], [0.5, 'EXCITED'], [Infinity, 'EUPHORIC'],
  ] as [number, string][],
  /** Wins over the pregame odds that read as clearly ahead of (or behind) expectations. */
  ahead: 0.7,
  wayAhead: 1.6,
  /**
   * The QB talk: his passer efficiency's rank among every team's leading passer this season, so the
   * bar is the league's and not real-world numbers the box score isn't on. The top `qbHot` are the
   * real deal; the bottom `qbCold` with `qbPicks`+ interceptions start the QB debate.
   */
  qbHot: 0.15,
  qbCold: 0.1,
  qbPicks: 3,
  /**
   * The fans' bar: the pregame odds' wins blended with the program's last `recentYears` seasons (the
   * latest weighs most), `history` of the way. A program that won 11 the last two years expects 11.
   * A recent win share of `standard`+ that the season keeps up with (within `standardSlack`) is
   * "the standard", not a surprise.
   */
  history: 0.6,
  recentYears: 3,
  standard: 0.7,
  standardSlack: 0.05,
  /**
   * The fade: a hot start of `fadeStart`+ wins, or an AP peak of `fadePeak` or better that's fallen
   * `fadeDrop`+ spots (or out), with `fadeLosses`+ losses since and no more wins than losses.
   */
  fadeStart: 5,
  fadePeak: 10,
  fadeDrop: 12,
  fadeLosses: 3,
  /**
   * An upset loss: ranked and beaten by a team unranked or `upsetGap`+ spots lower at kickoff, or
   * favored by `upsetOdds`+ (winOdds on today's rosters). It lingers past its week at `badOdds`+.
   */
  upsetGap: 6,
  upsetOdds: 0.72,
  badOdds: 0.82,
};

/** Which group each signal belongs to, by its key (before any `:`). */
const GROUP: Record<string, Group> = {
  results: 'results', bar: 'results', fade: 'results',
  race: 'race', conf: 'race',
  coach: 'coach', seat: 'coach', steady: 'coach', bigGames: 'coach', bowlRun: 'coach',
  qb: 'players', heisman: 'players', injury: 'players',
  rival: 'rivals', rivalStreak: 'rivals', rivalCoach: 'rivals', rivalWeek: 'rivals', rivalSeason: 'rivals',
  peer: 'peers', oldCoach: 'peers', poached: 'peers',
  why: 'why',
  trend: 'history', glory: 'history', drought: 'history', natDrought: 'history', playoffWait: 'history', firstPlayoff: 'history',
  newConf: 'realign', moving: 'realign', rivalMove: 'realign', confShake: 'realign', oldConf: 'realign',
  bowlStreak: 'history', bowlDrought: 'history', best: 'history', heismanLore: 'history', milestone: 'history',
  class: 'offseason', fiveStar: 'offseason', inState: 'offseason', draft: 'offseason', firstPick: 'offseason', draftHaul: 'offseason',
  draftStreak: 'offseason', firstRounder: 'offseason', early: 'offseason', noPicks: 'offseason', portal: 'offseason', portalIn: 'offseason',
  last: 'texture', close: 'texture', streak: 'texture', scoring: 'texture', home: 'texture', badLoss: 'texture', bigWin: 'texture',
};

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const NUM = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN'];
export const count = (n: number) => (n <= 10 ? NUM[n] : String(n));

export type Say = (key: string, score: number, weight: number, texts: string | string[], teams?: string[]) => void;

/** What every signal reads, worked out once. */
export interface Ctx {
  state: SeasonState;
  id: string;
  t: Team;
  tier: number;
  rec: TeamRecord;
  recs: Map<string, TeamRecord>;
  recTxt: string;
  gp: number;
  /** The season is over (complete or offseason), or not yet begun. */
  over: boolean;
  pre: boolean;
  /** 'WAS' once the season is over, 'IS' while it's played. */
  was: string;
  xw: number;
  /** Wins over what the fans expected (`fanBar`): the odds and the last few seasons. */
  fx: number;
  /** The last few seasons' win share, when there are any. */
  recent?: number;
  /** The season fell apart after a hot start or a high ranking (`fadeOf`). */
  fade?: Fade;
  ten: Tenure;
  /** 'COACH X' or 'YOUR STAFF'. */
  hc: string;
  /** The season the head coach's run began. */
  start: number;
  /** Every finished season on record, oldest first (this one not included). */
  past: SeasonRow[];
  last?: SeasonRow;
  tro: Trophies;
  /** AP rank now (0 unranked). */
  rank: number;
  say: Say;
}

/** The program's standing, as its fans see it. */
export function expectation(id: string, state?: Pick<SeasonState, 'history'>): string {
  // The brand as it stands now (season/standing.ts): years of winning raise the bar, a long slump lowers it.
  const st = standingOf(state, id);
  if (st >= 88) return 'TITLE OR BUST';
  if (st >= 72) return 'CONTENDER';
  if (st >= 55) return 'BOWL TEAM';
  return 'BUILDING';
}

export function pulseLabel(mood: number): string {
  return PULSE.labels.find(([at]) => mood <= at)![1];
}

export function fanPulse(state: SeasonState, id: string): Pulse {
  const t = teamById(id);
  const recs = records(state);
  const rec = recs.get(id)!;
  const over = state.phase === 'complete' || state.phase === 'offseason';
  const ten = coachTenure(state, id);
  const pts: TalkingPoint[] = [];
  const salt = `${id}:${state.year}:${state.week}`;
  const say: Say = (key, score, weight, texts, teams) => {
    const list = typeof texts === 'string' ? [texts] : texts;
    const text = list[hashString(`${salt}:${key}`) % list.length];
    const group = GROUP[key.split(':')[0]] ?? 'results';
    pts.push({ key, group, score: clamp(score, -1, 1), weight, text, tone: score > 0.15 ? 'hope' : score < -0.15 ? 'worry' : 'calm', ...(teams?.length ? { teams } : {}) });
  };
  const past = pastSeasons(state, id, false).filter((r) => r.year < state.year || (over && r.year === state.year));
  const xw = state.teamState[id]?.xw ?? 0;
  const before = past.filter((r) => r.year < state.year);
  const bar = fanBar(before, rec, xw);
  const ctx: Ctx = {
    state, id, t, tier: t.profile.tier, rec, recs, recTxt: recordText(rec), gp: rec.w + rec.l, over, pre: rec.w + rec.l === 0 && !over, was: over ? 'WAS' : 'IS',
    xw, fx: bar.fx, recent: bar.recent, fade: fadeOf(state, id), ten, hc: ten.user ? 'YOUR STAFF' : `COACH ${ten.name}`, start: coachStart(state, id, ten),
    past, last: before.at(-1), tro: trophies(state, id), rank: rankIn(latestPoll(state, 'ap'), id), say,
  };
  coreSignals(ctx);
  storySignals(ctx);

  if (!pts.length) say('results', 0, 1, ctx.pre ? [`A NEW SEASON. EVERYONE IS UNDEFEATED IN AUGUST.`, `AUGUST OPTIMISM: THIS COULD BE THE YEAR.`] : [`A QUIET STRETCH AROUND THE PROGRAM.`, `NOT MUCH TO TALK ABOUT. FANS ARE WAITING ON SOMETHING.`]);
  const wsum = pts.reduce((s, p) => s + p.weight, 0);
  const mood = clamp((pts.reduce((s, p) => s + p.score * p.weight, 0) / wsum) * PULSE.stretch, -1, 1);
  return { mood, label: pulseLabel(mood), expect: expectation(id, state), points: pick(pts, salt), all: pts };
}

/**
 * The points shown: by salience (|score| × weight, jittered by the hash), one per group while other
 * groups have something to say, and the calm filler only when little else does.
 */
function pick(pts: TalkingPoint[], salt: string): TalkingPoint[] {
  const sal = (p: TalkingPoint) => Math.abs(p.score) * p.weight * (1 + PULSE.jitter * ((hashString(`${salt}:j:${p.key}`) % 2001) / 1000 - 1));
  const real = pts.filter((p) => !(p.key === 'results' && p.tone === 'calm'));
  const pool = (real.length >= PULSE.filler ? real : pts).slice().sort((a, b) => sal(b) - sal(a));
  const out: TalkingPoint[] = [];
  const used = new Set<Group>();
  for (const p of pool) {
    if (out.length >= PULSE.points) break;
    if (used.has(p.group)) continue;
    used.add(p.group);
    out.push(p);
  }
  for (const p of pool) {
    if (out.length >= PULSE.points) break;
    if (!out.includes(p) && out.filter((x) => x.group === p.group).length < 2) out.push(p);
  }
  // Back in salience order (the seconds from a group were added last).
  return out.sort((a, b) => sal(b) - sal(a));
}

/** NCAA passer efficiency. */
const efficiency = (l: SeasonLine) => (8.4 * l.passYds + 330 * l.passTd + 100 * l.cmp - 200 * l.int) / l.att;

/** Every team's leading passer's efficiency this season (40+ attempts), sorted, cached per games played. */
const qbBoard = new WeakMap<SeasonState, { played: number; effs: number[] }>();
function leagueQbs(state: SeasonState, stats: Map<string, SeasonLine>): number[] {
  const played = state.games.reduce((n, g) => n + (g.result ? 1 : 0), 0);
  const hit = qbBoard.get(state);
  if (hit && hit.played === played) return hit.effs;
  const lead = new Map<string, SeasonLine>();
  for (const l of stats.values()) if (l.att >= 40 && l.att > (lead.get(l.team)?.att ?? 0)) lead.set(l.team, l);
  const effs = [...lead.values()].map(efficiency).sort((a, b) => a - b);
  qbBoard.set(state, { played, effs });
  return effs;
}

/** The share of the league's leading passers `l` is better than, 0..1. */
function qbRank(state: SeasonState, stats: Map<string, SeasonLine>, l: SeasonLine): number {
  const effs = leagueQbs(state, stats);
  if (effs.length < 2) return 0.5;
  const e = efficiency(l);
  return effs.filter((x) => x < e).length / (effs.length - 1);
}

/**
 * What the fans expected of this season, against what it is: the pregame odds' wins (`w - xw`) blended
 * with the last few seasons' win share. `fx` is wins over that bar.
 */
export function fanBar(before: SeasonRow[], rec: TeamRecord, xw: number): { fx: number; recent?: number } {
  const gp = rec.w + rec.l;
  if (!gp) return { fx: 0 };
  const rows = before.filter((r) => r.w + r.l > 0).slice(-PULSE.recentYears);
  let recent: number | undefined;
  if (rows.length) {
    let sum = 0;
    let wt = 0;
    rows.forEach((r, i) => {
      sum += (i + 1) * (r.w / (r.w + r.l));
      wt += i + 1;
    });
    recent = sum / wt;
  }
  // Over the odds is xw; over the recent seasons' pace is w - gp × recent.
  return { fx: recent === undefined ? xw : (1 - PULSE.history) * xw + PULSE.history * (rec.w - gp * recent), recent };
}

export interface Fade {
  /** The record at the high point, and the AP rank there (0 when the high point was the start). */
  at: string;
  peak: number;
  /** AP rank now (0 unranked), and the record since the high point. */
  now: number;
  w: number;
  l: number;
}

/** This season's results, in order, as one team saw them. */
export function teamResults(state: SeasonState, id: string) {
  return state.games
    .filter((g) => g.result && (g.home === id || g.away === id))
    .sort((a, b) => a.week - b.week)
    .map((g) => {
      const us = g.home === id ? g.result!.home : g.result!.away;
      const them = g.home === id ? g.result!.away : g.result!.home;
      return { g, us, them, opp: g.home === id ? g.away : g.home, won: us > them };
    });
}

/**
 * Did the season fall apart? A hot start (`fadeStart`+ straight wins to open) or an AP high point
 * (`fadePeak` or better, since fallen `fadeDrop`+ spots or out), then `fadeLosses`+ losses and no
 * more wins than losses since. Expectations built over a season, then lost.
 */
export function fadeOf(state: SeasonState, id: string): Fade | undefined {
  const res = teamResults(state, id);
  const rec = (n: number) => `${res.slice(0, n).filter((r) => r.won).length}-${res.slice(0, n).filter((r) => !r.won).length}`;
  const since = (n: number) => ({ w: res.slice(n).filter((r) => r.won).length, l: res.slice(n).filter((r) => !r.won).length });
  const now = rankIn(latestPoll(state, 'ap'), id);
  let start = 0;
  while (start < res.length && res[start].won) start++;
  if (start >= PULSE.fadeStart) {
    const s = since(start);
    if (s.l >= PULSE.fadeLosses && s.w <= s.l) return { at: rec(start), peak: 0, now, ...s };
  }
  // The AP high point this season (the preseason poll counts: a preseason No. 4 at 6-5 has let them down).
  let peak = 0;
  let week = -1;
  for (const p of state.polls) {
    if (p.kind !== 'ap' || p.week > state.week) continue;
    const r = rankIn(p, id);
    if (r && (!peak || r < peak)) [peak, week] = [r, p.week];
  }
  if (!peak || peak > PULSE.fadePeak || (now && now < peak + PULSE.fadeDrop)) return undefined;
  const n = res.filter((r) => r.g.week <= week).length;
  const s = since(n);
  return s.l >= PULSE.fadeLosses && s.w <= s.l ? { at: rec(n), peak, now, ...s } : undefined;
}

/**
 * A loss that was an upset: the pregame odds on today's rosters (0 when it wasn't one). A ranked team
 * beaten by one unranked or `upsetGap`+ spots lower is at least `upsetOdds`.
 */
export function upsetOdds(state: SeasonState, id: string, g: SeasonState['games'][number]): number {
  if (!g.result) return 0;
  const home = g.home === id;
  if ((home ? g.result.home : g.result.away) > (home ? g.result.away : g.result.home)) return 0;
  const opp = home ? g.away : g.home;
  const poll = latestPoll(state, 'ap', g.week);
  const [us, them] = [rankIn(poll, id), rankIn(poll, opp)];
  const p = winOdds(squadFor(state, g.home), squadFor(state, g.away), g.neutral);
  const odds = home ? p : 1 - p;
  const ranked = !!us && (!them || them - us >= PULSE.upsetGap);
  if (ranked) return Math.max(odds, PULSE.upsetOdds);
  return odds >= PULSE.upsetOdds ? odds : 0;
}

/** The season as it stands: the record, the coach's year, the QB, the stars, the polls, the rivalry, recruiting. */
function coreSignals(c: Ctx): void {
  const { state, id, t, tier, rec, recTxt, gp, over, pre, was, fx, recent, fade, ten, hc, past, last, tro, rank, say } = c;
  const champ = state.bracket?.champion === id;

  // ---- results against what was expected: the odds, and what the last few years taught fans to expect
  if (gp >= 2) {
    const pace = rec.w / gp;
    // A program that has been winning big expects to: keeping it up is the standard, not a surprise.
    const standard = recent !== undefined && recent >= PULSE.standard && pace >= recent - PULSE.standardSlack && fx > -PULSE.ahead;
    const stepBack = recent !== undefined && recent >= PULSE.standard && pace < recent - 0.1;
    if (fade) {
      // Said by the fade below; a good record on paper doesn't feel like one.
    } else if (standard && gp >= 6 && pace > recent! + PULSE.standardSlack) say('results', 0.6, 2.5, [`${recTxt}, EVEN BETTER THAN THE LAST FEW YEARS. THE BAR KEEPS RISING.`, `${recTxt}. FANS EXPECTED A BIG YEAR, AND THIS ${was} BIGGER.`]);
    else if (standard) say('results', 0.45, 2.2, [`${recTxt} AGAIN. WINNING BIG IS THE STANDARD NOW.`, `${recTxt}: ANOTHER BIG YEAR, RIGHT ON SCHEDULE.`, `${recTxt}. FANS EXPECTED A BIG YEAR, AND THEY'RE GETTING ONE.`]);
    else if (fx >= PULSE.wayAhead) say('results', 0.9, 3, [`NOBODY SAW ${recTxt} COMING. THIS ${was} A SPECIAL YEAR.`, `${recTxt} ${was} WAY BETTER THAN ANYONE DARED HOPE.`, `${recTxt}. FANS KEEP PINCHING THEMSELVES.`]);
    else if (fx >= PULSE.ahead) say('results', 0.5, 2.5, [`${recTxt} AND PLAYING AHEAD OF EXPECTATIONS.`, `THEY'VE WON GAMES THEY WEREN'T SUPPOSED TO. ${recTxt}.`, `${recTxt}: THE PRESEASON PICKS LOOK WRONG, IN A GOOD WAY.`]);
    else if (fx <= -PULSE.wayAhead) say('results', -0.9, 3, stepBack ? [`${recTxt}? AFTER THE LAST FEW YEARS, THAT'S A COLLAPSE.`, `FANS GOT USED TO WINNING. ${recTxt} IS A SHOCK.`] : [`${recTxt}? THIS ROSTER ${was} BETTER THAN THAT.`, `FANS EXPECTED FAR MORE THAN ${recTxt}.`, `${recTxt} WITH THIS TALENT? SOMETHING IS WRONG.`]);
    else if (fx <= -PULSE.ahead) say('results', -0.5, 2.5, stepBack ? [`${recTxt} IS A STEP BACK FROM THE LAST FEW YEARS.`, `${recTxt}. FANS GOT USED TO BETTER THAN THIS.`] : [`A COUPLE OF GAMES THEY SHOULD HAVE WON GOT AWAY. ${recTxt}.`, `${recTxt} FEELS LIKE IT SHOULD BE BETTER.`, `${recTxt}, AND FANS CAN NAME THE GAMES THAT SLIPPED AWAY.`]);
    else say('results', 0.05, 0.8, [`${recTxt}: ABOUT WHERE MOST FANS THOUGHT THEY'D BE.`, `${recTxt}. NO BIG SURPRISES EITHER WAY.`]);
    if (fade) {
      const fell = fade.peak ? `NO. ${fade.peak}` : fade.at;
      const where = fade.now ? `NO. ${fade.now}` : 'UNRANKED';
      const sting = -0.55 - 0.08 * (fade.l - PULSE.fadeLosses) - (fade.peak && fade.peak <= 5 ? 0.1 : 0) - (!fade.peak && fade.at.endsWith('-0') ? 0.05 : 0);
      say('fade', sting, 3.2, over
        ? [`${fade.at} AND DREAMING, THEN ${recTxt}. IT FEELS LIKE A LOST YEAR.`, `STARTED ${fade.at}, FINISHED ${recTxt}. THE COLLAPSE STILL STINGS.`, `${recTxt} AFTER ${fade.at}. FANS WANTED SO MUCH MORE.`]
        : fade.peak
          ? [`FROM ${fell} TO ${where}. THE SEASON IS SLIPPING AWAY.`, `${fell} IN THE COUNTRY A FEW WEEKS AGO. NOW ${recTxt}. WHAT HAPPENED?`, `${count(fade.l)} LOSSES SINCE THEY WERE ${fell}. FANS FEEL CHEATED.`]
          : [`${fade.at} TO ${recTxt}. THE COLLAPSE HAS FANS SICK.`, `THEY WERE ${fade.at}. NOW ${recTxt}. WHAT HAPPENED?`, `FROM ${fade.at} AND DREAMING TO ${recTxt} AND WONDERING.`]);
    }
    // What the record means at a place like this.
    if (tier <= 2 && rec.l >= 3) say('bar', -0.6, tier === 1 ? 2.5 : 1.5, [`${count(rec.l)} LOSSES IS A LOST YEAR AT A PROGRAM LIKE THIS.`, `${count(rec.l)} LOSSES. THAT DOESN'T FLY HERE.`]);
    if (tier >= 4 && rec.w >= 6) say('bar', 0.6, 2, [`BOWL ELIGIBLE! THAT'S A BIG DEAL AROUND HERE.`, `${rec.w} WINS: A BOWL TRIP IS ON THE WAY.`]);
    if (tier >= 3 && !over && rec.l >= 6) say('bar', -0.5, 1.5, [`NO BOWL THIS YEAR. FANS ARE ALREADY LOOKING AHEAD.`, `${count(rec.l)} LOSSES. THE BOWL HOPES ARE GONE.`]);
  }

  // ---- the head coach
  const sec = securityOf(state, id);
  const behind = gp >= 3 && (fx <= -PULSE.ahead || !!fade);
  const ahead = gp >= 3 && fx >= PULSE.ahead && !fade;
  if (ten.year === 1 && !pre) {
    if (behind) say('coach', -0.7, 2.5, [`YEAR ONE UNDER ${hc} HAS BEEN ROUGH. THE HONEYMOON IS OVER.`, `THE NEW REGIME WAS SUPPOSED TO MEAN BETTER THAN THIS.`, `FANS WANTED A FRESH START. ${hc} HASN'T DELIVERED ONE YET.`]);
    else if (ahead) say('coach', 0.7, 2.5, [`${hc} HAS THEM PLAYING HARD IN YEAR ONE. FANS ARE BUYING IN.`, `YEAR ONE UNDER ${hc} IS AHEAD OF SCHEDULE.`, `THE HIRE OF ${hc} LOOKS BETTER EVERY WEEK.`]);
    else say('coach', 0.1, 1, [`YEAR ONE UNDER ${hc}: FANS ARE WAITING TO SEE MORE.`, `${hc}'S FIRST YEAR: A FEW SIGNS, NO VERDICT YET.`]);
  } else if (ten.year === 1 && pre) say('coach', 0.35, 2, [`A NEW ERA: ${hc} TAKES OVER. HOPE SPRINGS ETERNAL.`, `NEW STAFF, CLEAN SLATE. ${hc} HAS FANS CURIOUS.`, `${hc} IS IN. THE MESSAGE BOARDS ARE CAUTIOUSLY THRILLED.`]);
  else if (ten.year <= 3 && behind && last && last.w <= last.l + 2) say('coach', -0.6, 2, [`YEAR ${ten.year} UNDER ${hc} AND STILL NOT TURNING THE CORNER.`, `PATIENCE IS WEARING THIN IN YEAR ${ten.year}.`, `${hc} ASKED FOR TIME. FANS ARE RUNNING OUT OF IT.`]);
  else if (ten.year <= 3 && ahead) say('coach', 0.6, 2, [`${hc}'S REBUILD IS SHOWING UP IN YEAR ${ten.year}.`, `YEAR ${ten.year} AND ${hc}'S PLAN IS WORKING.`]);
  else if (ten.year >= 8 && behind) say('coach', -0.5, 1.5, [`${ordinal(ten.year)} YEAR UNDER ${hc}. SOME WONDER IF THINGS HAVE GONE STALE.`, `IS IT TIME FOR NEW BLOOD? ${hc} IS IN YEAR ${ten.year}.`]);
  else if (ten.year >= 8 && !behind && ten.w > ten.l * 2) say('coach', 0.4, 1, [`${ordinal(ten.year)} YEAR UNDER ${hc}: AN INSTITUTION AT THIS POINT.`, `${hc}, YEAR ${ten.year}. FANS CAN'T PICTURE ANYONE ELSE.`]);
  if (!ten.user && sec < HOT_SEAT + 10 && !ahead) say('seat', -0.8, 2.5, [`${hc} IS SQUARELY ON THE HOT SEAT.`, `BOOSTERS ARE ASKING QUESTIONS ABOUT ${hc}.`, `"FIRE ${ten.name}" CHANTS HAVE STARTED.`]);
  if (ten.user && state.config.coachCareer && sec < HOT_SEAT + 10 && !ahead) say('seat', -0.8, 2.5, [`THE HOT SEAT IS GETTING WARM. THE ADMINISTRATION IS WATCHING.`, `BOOSTERS ARE ASKING QUESTIONS ABOUT YOUR STAFF.`]);

  // ---- the quarterback
  const qb = starters(squadFor(state, id)).QB;
  if (qb) {
    const name = athleteName(qb).toUpperCase();
    const young = qb.year === 'FR' || qb.year === 'SO';
    const who = `${young ? (qb.year === 'FR' ? 'FRESHMAN' : 'SOPHOMORE') : 'QB'} ${name}`;
    const stats = seasonStats(state);
    const line = stats.get(qb.id);
    const broke = state.confLog?.some((e) => e.id === qb.id && e.kind === 'breakout');
    if (line && line.att >= 40) {
      const pct = qbRank(state, stats, line);
      if (broke || pct >= 1 - PULSE.qbHot) {
        say('qb', 0.75, young ? 2.6 : 1.6, [`${who} (${line.passYds} YDS, ${line.passTd} TD) HAS THE FAN BASE DREAMING.`, `${who} LOOKS LIKE THE REAL DEAL: ${line.passTd} TD, ${line.int} INT.`, `${line.passYds} YARDS AND ${line.passTd} TD. ${who} IS A PROBLEM FOR DEFENSES.`]);
      } else if (line.att >= 60 && pct <= PULSE.qbCold && line.int >= PULSE.qbPicks) {
        say('qb', -0.6, 2, line.int >= line.passTd
          ? [`QB PLAY IS THE QUESTION: ${name} HAS ${line.passTd} TD AND ${line.int} INT.`, `FANS ARE CALLING FOR THE BACKUP. ${name}: ${line.int} INT.`, `${line.int} INTERCEPTIONS. THE QB DEBATE IS ON.`]
          : [`QB PLAY IS THE QUESTION. THE PASSING GAME IS AMONG THE WORST IN THE COUNTRY.`, `${name} AND THE PASSING GAME ARE STUCK IN NEUTRAL. FANS WANT A CHANGE.`, `THE QB DEBATE IS ON: ${name} HASN'T MOVED THE BALL THROUGH THE AIR.`]);
      } else if (young) say('qb', 0.3, 1.2, [`${who} IS GROWING UP ON THE JOB.`, `${who} HAS GROWING PAINS, BUT FANS LIKE HIM.`]);
    } else if (pre || over) {
      if (young && qb.stars >= 5) say('qb', 0.55, 2, [`ALL EYES ON THE FIVE-STAR ${who}.`, `THE FIVE-STAR ${who} COULD CHANGE EVERYTHING.`]);
      else if (qb.real && !young) say('qb', 0.35, 1.2, [`${name} IS BACK UNDER CENTER, AND THAT'S A COMFORT.`, `A VETERAN QB IN ${name}. FANS WILL TAKE IT.`]);
    }
  }

  // ---- stars, and the stars lost
  const heis = state.awards.find((a) => a.id === 'heisman')?.finalists[0];
  if (heis?.team === id) say('heisman', 1, 3, [`${heis.name.toUpperCase()} BROUGHT HOME THE ${TROPHY_SHORT_UP}.`, `A ${TROPHY_SHORT_UP} FOR ${heis.name.toUpperCase()}! ANOTHER STATUE.`]);
  else if (!over && state.week >= 5) {
    const race = heismanRace(state, 3).finalists.find((f) => f.team === id);
    if (race) say('heisman', 0.6, 1.8, [`${race.name.toUpperCase()} IS IN THE ${TROPHY_SHORT_UP} CONVERSATION.`, `${TROPHY_SHORT_UP} WATCH: ${race.name.toUpperCase()} IS A REAL CANDIDATE.`]);
  }
  const hurt = (state.injuryLog ?? []).filter((e) => e.team === id && e.season && e.starter).pop();
  if (hurt && !over) say('injury', -0.5, hurt.pos === 'QB' ? 2.5 : 1.4, [`LOSING ${hurt.name.toUpperCase()} (${hurt.pos}) FOR THE SEASON STILL STINGS.`, `WHAT IF ${hurt.name.toUpperCase()} HADN'T GOTTEN HURT?`]);

  // ---- the polls and the race
  const cr = rankIn(latestPoll(state, 'cfp'), id);
  const field = state.bracket?.seeds.includes(id);
  if (champ) say('race', 1, 4, [`NATIONAL CHAMPIONS. NOTHING ELSE NEEDS TO BE SAID.`, `${state.year} NATIONAL CHAMPIONS. FANS WILL TALK ABOUT THIS ONE FOREVER.`]);
  else if (field) say('race', 0.75, 2.5, over ? [`A PLAYOFF TRIP. THE PROGRAM IS WHERE IT WANTS TO BE.`, `MADE THE PLAYOFF. THE BAR IS SET.`] : [`IN THE PLAYOFF! ANYTHING CAN HAPPEN NOW.`, `PLAYOFF BOUND. FANS ARE BOOKING FLIGHTS.`]);
  else if (cr && cr <= 12 && !over) say('race', 0.6, 2, [`NO. ${cr} IN THE ${LABELS.playoff} RANKINGS: PLAYOFF TALK IS REAL.`, `NO. ${cr} IN THE ${LABELS.playoff} POLL. FANS ARE DOING BRACKET MATH.`]);
  else if (rank && rank <= 5 && !over) say('race', 0.55, 1.8, [`A TOP-5 TEAM. FANS ARE BOOKING TRAVEL FOR JANUARY.`, `NO. ${rank} IN THE COUNTRY. THIS IS THE BIG TIME.`]);
  else if (pre && rank) say('race', rank <= 10 ? 0.45 : 0.25, 1.5, [`PRESEASON NO. ${rank}. EXPECTATIONS ARE ${rank <= 10 ? 'SKY HIGH' : 'RISING'}.`, `THE POLLSTERS HAVE THEM NO. ${rank}. NOW PROVE IT.`]);
  else if (pre && !rank && tier <= 2) say('race', -0.3, 1.2, [`UNRANKED IN THE PRESEASON POLL. FANS TOOK THAT PERSONALLY.`, `NO PRESEASON RANKING. BULLETIN-BOARD MATERIAL.`]);
  const cc = state.games.find((g) => g.kind === 'champ' && g.result && (g.home === id || g.away === id));
  const conf = t.conference.toUpperCase();
  if (cc) {
    const won = (cc.home === id) === cc.result!.home > cc.result!.away;
    say('conf', won ? 0.7 : -0.3, 2, won ? [`${conf} CHAMPIONS. HANG ANOTHER BANNER.`, `THE ${conf} TROPHY IS COMING HOME.`] : [`CAME UP SHORT IN THE ${conf} TITLE GAME.`, `SO CLOSE: LOST THE ${conf} TITLE GAME.`]);
  } else if (!over && c.gp >= 5 && !isIndependent(t.conference)) {
    const rows = standings(state, t.conference);
    if (rows[0]?.team === id && rows[0].rec.cl === 0) say('conf', 0.4, 1.2, [`UNBEATEN IN THE ${conf} AND IN THE DRIVER'S SEAT.`, `ATOP THE ${conf}, AND NOBODY HAS BEATEN THEM IN LEAGUE PLAY.`]);
  }

  // ---- the rivalry, this season
  for (const r of RIVALRIES.filter((x) => x.a === id || x.b === id)) {
    const opp = r.a === id ? r.b : r.a;
    const g = state.games.find((x) => x.result && x.kind !== 'cfp' && x.kind !== 'bowl' && x.kind !== 'champ' && ((x.home === id && x.away === opp) || (x.home === opp && x.away === id)));
    if (!g) continue;
    const won = (g.home === id) === g.result!.home > g.result!.away;
    const o = teamById(opp).school.toUpperCase();
    const name = r.name.toUpperCase();
    const run = Math.abs(rivalrySeries(state, id, opp).streak);
    if (won && run >= 2) say(`rival:${opp}`, 0.5 + 0.05 * run, 1.5 + 0.2 * run, [`BEAT ${o} AGAIN: ${count(run)} STRAIGHT.`, `${count(run)} IN A ROW OVER ${o}. THE RIVALRY IS OURS.`], [opp]);
    else if (won) say(`rival:${opp}`, 0.5, 1.5, [`BEAT ${o} IN THE ${name}. BRAGGING RIGHTS FOR A YEAR.`, `${name}: ${o} GOES HOME UNHAPPY.`, `${o} FANS ARE QUIET AFTER THE ${name}.`], [opp]);
    else if (run >= 2) say(`rival:${opp}`, -0.55 - 0.05 * run, 1.6 + 0.2 * run, [`${count(run)} STRAIGHT LOSSES TO ${o}. UNACCEPTABLE.`, `${o} OWNS THE ${name} RIGHT NOW: ${count(run)} STRAIGHT.`], [opp]);
    else say(`rival:${opp}`, -0.55, 1.6, [`LOSING THE ${name} TO ${o} WILL HURT ALL YEAR.`, `${o} HAS THE BRAGGING RIGHTS AFTER THE ${name}.`, `A WHOLE YEAR OF ${o} FANS GLOATING.`], [opp]);
  }

  // ---- the last game, while it's fresh
  if (!over && gp) {
    const g = state.games.filter((x) => x.result && (x.home === id || x.away === id)).sort((a, b) => b.week - a.week)[0];
    if (g && g.week >= state.week - 1) {
      const us = g.home === id ? g.result!.home : g.result!.away;
      const them = g.home === id ? g.result!.away : g.result!.home;
      const opp = g.home === id ? g.away : g.home;
      const or = rankIn(latestPoll(state, 'ap', g.week), opp);
      const o = teamById(opp).school.toUpperCase();
      const up = upsetOdds(state, id, g);
      if (up) {
        const ur = rankIn(latestPoll(state, 'ap', g.week), id);
        const sting = -0.65 - 0.6 * Math.max(0, up - PULSE.upsetOdds) - (tier <= 2 ? 0.1 : 0);
        // A long shot gone wrong is a shock; a ranked team tripping is a letdown.
        const shock = up >= PULSE.badOdds;
        say('last', sting, tier <= 2 ? 3 : 2.6, shock ? [
          ur && !or ? `NO. ${ur} AND BEATEN BY UNRANKED ${o}, ${them}-${us}. FANS ARE STUNNED.` : `LOST TO ${o}?! ${them}-${us}. FANS ARE STILL IN SHOCK.`,
          `${them}-${us} TO ${o}. THAT ONE SHOULD NEVER HAPPEN.`,
          `AN UPSET LOSS TO ${o}. THE MESSAGE BOARDS ARE ON FIRE.`,
        ] : [
          ur && !or ? `NO. ${ur} AND BEATEN BY UNRANKED ${o}. FANS ARE FUMING.` : `${them}-${us} TO ${o}: A GAME THEY SHOULD HAVE WON.`,
          `THE ${them}-${us} LOSS TO ${o} HAS FANS GRUMBLING.`,
          `LOSING TO ${o} WASN'T IN THE PLAN. FANS ARE STEAMED.`,
        ], [opp]);
      } else if (them - us >= 24) say('last', -0.55, 1.5, [`THAT ${them}-${us} LOSS TO ${o} WAS UGLY.`, `FANS LEFT EARLY IN THE ${them}-${us} LOSS TO ${o}.`, `${them}-${us} TO ${o}. NOBODY WANTS TO TALK ABOUT IT.`], [opp]);
      else if (us > them && or && (!rank || or < rank)) say('last', 0.6, 1.7, [`BEAT NO. ${or} ${o}! THE WHOLE TOWN IS BUZZING.`, `STORMED PAST NO. ${or} ${o}. WHAT A WEEKEND.`], [opp]);
    }
  }

  // ---- the trend and the droughts
  const lastThree = past.slice(-3);
  if (lastThree.length === 3) {
    const [a, , z] = lastThree.map((r) => r.w);
    const ws = lastThree.map((r) => r.w).join(', ');
    if (z - a >= 4) say('trend', 0.55, 1.5, [`${ws} WINS THE LAST THREE YEARS: THE ARROW IS POINTING UP.`, `${ws} WINS. THE CLIMB IS REAL.`]);
    else if (a - z >= 4) say('trend', -0.55, 1.5, [`WINS HAVE GONE ${ws} THE LAST THREE YEARS. FANS HAVE NOTICED.`, `${ws} WINS. THE SLIDE HAS FANS WORRIED.`]);
  }
  // ---- why: a program off what's expected of it, and the one reason the fans give (season/programStory.ts).
  // Salient enough to make the five, pushing out the least important point.
  if (state.history.length || gp >= PROGRAM_STORY.liveGames) {
    const w = pulseWhy(state, id);
    if (w) say('why', w.up ? 0.7 : -0.7, PULSE.whyWeight, w.text, w.teams);
  }
  const lastNat = tro.nat[tro.nat.length - 1];
  if (lastNat && lastNat < state.year && state.year - lastNat <= 2) say('glory', 0.6, 1.8, [`STILL RIDING HIGH FROM THE ${lastNat} NATIONAL TITLE.`, `THE ${lastNat} TITLE RINGS STILL SHINE.`]);
  else if (last?.playoff && (pre || over)) say('glory', 0.35, 1.2, [`LAST YEAR'S PLAYOFF RUN RAISED THE BAR.`, `AFTER LAST YEAR'S PLAYOFF TRIP, ANYTHING LESS FEELS LIKE A STEP BACK.`]);
  if (tier <= 2 && !isIndependent(t.conference)) {
    const since = tro.lastConf ? state.year - tro.lastConf : undefined;
    // The world's history gives the year, not the league: name it only when the record shows it was this one.
    const held = past.find((r) => r.year === tro.lastConf)?.conf;
    const title = held && sameConf(state, held, t.conference) ? `${conf} TITLE` : 'CONFERENCE TITLE';
    if (since !== undefined && since >= (tier === 1 ? 10 : 15)) say('drought', -0.35, 1, [`IT'S BEEN ${since} YEARS SINCE THE LAST ${title}.`, `NO ${title} SINCE ${tro.lastConf}. THAT GNAWS AT FANS.`]);
  }
  let losing = 0;
  for (let i = past.length - 1; i >= 0 && past[i].w <= past[i].l; i--) losing++;
  if (tier >= 3 && losing >= 3) say('drought', -0.3 - 0.03 * losing, 0.9, [`${count(losing)} LOSING SEASONS IN A ROW. FANS WANT SIGNS OF LIFE.`, `${count(losing)} STRAIGHT LOSING YEARS. THE STANDS ARE THINNING.`]);

  // ---- recruiting and the offseason
  if (state.recruiting) {
    const ranks = classRanks(state);
    const i = ranks.findIndex((r) => r.team === id);
    const n = ranks[i]?.n ?? 0;
    if (n >= 5) {
      if (i < 10) say('class', 0.5, 1.5, [`THE ${state.recruiting.cls} CLASS RANKS NO. ${i + 1} IN THE COUNTRY.`, `RECRUITING IS ROLLING: A TOP-10 CLASS AND COUNTING.`]);
      else if (tier === 1 && i >= 25) say('class', -0.35, 1, [`THE RECRUITING CLASS IS ONLY NO. ${i + 1}. THAT'S NOT THE STANDARD.`, `A NO. ${i + 1} CLASS? FANS EXPECT TOP TEN.`]);
      else if (tier >= 3 && i < 30) say('class', 0.4, 1.2, [`A NO. ${i + 1} RECRUITING CLASS. THAT'S RARE AIR HERE.`, `THE CLASS IS NO. ${i + 1} NATIONALLY. THE STAFF CAN RECRUIT.`]);
    }
  }
  const lost = (state.portal?.entrants ?? []).filter((e) => e.from === id && e.ovr >= 80 && e.out === 'commit').length;
  if (lost >= 3) say('portal', -0.4, 1.2, [`${count(lost)} GOOD PLAYERS LEFT THROUGH THE PORTAL. THAT HURTS.`, `THE PORTAL TOOK ${count(lost)} STARTERS-IN-WAITING.`]);
}
