import type { Athlete } from '../data/athletes';
import { athleteName, healthy, HEALTH, starters, type Squad } from '../data/depth';
import { askFor, makePromise, moveCred, PROMISE_LABEL } from './meetings';
import { prospect } from '../data/recruits';
import { overall } from '../data/positions';
import { TEAM_STATE } from '../data/fbs/geo';
import { teamById } from '../data/teams';
import { AXIS_INFO } from './culture';
import { decisionMoment, pinStarter } from './storylines';
import { momentPlayer, nextGame, userGame } from './moments';
import { winner } from './standings';
import { boostInterest } from './recruiting';
import type { CallFx, CallLine, SeasonGame, SeasonState, Storyline, TeamState } from './types';
import { callMood } from './callFx';
export { callHurt, callMood, callSits, callXp } from './callFx';
import { seasonRng, squadFor } from './world';
import { circledNow, fallingNow, POACH, pursuitFit } from './poach';
import { HEISMAN, heismanPlace } from './heisman';
import { heismanRace } from './awards';
import { CALENDAR } from '../data/season/calendar';
import { records } from './standings';
import { latestPoll, rankIn } from './polls';
import { LABELS, TROPHY_SHORT_UP } from '../data/world';

/**
 * Coach's calls (docs/CALLS.md): quick decisions that come up during the week, a missed curfew, a
 * practice fight, how hard to practice, a quarterback question. One at most a week, about six to eight
 * a season, each type with a cooldown so the same thing doesn't keep coming back. Every option says
 * what it does in plain lines, and every effect is small: a player's or the team's mood, a confidence
 * nudge, a week's practice XP or injury risk, one game sat, a lean on the program's culture.
 *
 * A call is a storyline (kind `call`) with a decision, so it comes through the Week Wrap's YOUR CALL
 * card and waits on HOME. Unanswered by the next week, or with COACH'S CALLS set to STAFF, the staff
 * take their option (`staff`), the cautious one. The user's team only.
 */

/**
 * - `rate`: the chance of a call in a week with one available, never the week right after one, and at
 *   most `max` a season; `fromWeek`: the first week after which one can come; `cool`: weeks before the same type can come again; `perSeason`: at most this many a
 *   season of one type.
 * - `mood`, `team`, `conf`: the sizes behind "A LITTLE" and plain "UP"/"DOWN" (a coach decision's
 *   mood, the team's mood part, confidence).
 * - `axis`: a call's nudge to a culture axis; `fade`: what's left of the nudges each new season.
 * - `hurtAt`: the health range a starter asks to play through; `battle`: overall points a backup QB
 *   may trail by and still be a controversy; `push`: a young backup within this many of the starter,
 *   with potential `pushPot` over the starter's overall; `badLoss`: a loss by this many or more.
 * - `xp`, `hurt`, `heal`, `pxp`: practice XP, injury risk and health a call can move; `ineligible`:
 *   the chance a player let ride on an academic warning sits a game.
 */
export const CALLS = {
  rate: 0.65,
  max: 8,
  fromWeek: 1,
  cool: 4,
  perSeason: 2,
  mood: { little: 0.12, more: 0.25, lot: 0.4 },
  team: { little: 0.15, more: 0.3 },
  conf: { little: 0.1, more: 0.2 },
  axis: 0.04,
  fade: 0.6,
  hurtAt: [70, 90] as const,
  battle: 3,
  push: 2,
  pushPot: 4,
  badLoss: 14,
  xp: 0.1,
  hurt: 0.25,
  heal: 15,
  pxp: 0.5,
  ineligible: 0.3,
  /** A player with national attention: the sizes behind exposure and the pull toward leaving. */
  exposure: 0.25,
  pull: 0.3,
};

/**
 * The decisions that come with a player gaining national attention (season/attention.ts): the chance of
 * one in a week while he has it, at most `max` a season, `gap` weeks apart, outside the weekly calls' cap.
 */
export const ATT_CALLS = { rate: 0.75, max: 3, gap: 2 };

/**
 * Rivals circling (season/poach.ts): the user's program is falling and other staffs are calling its
 * young stars and commits. The chance of one a week, at most `max` a season, `gap` weeks apart, outside
 * the weekly calls' cap. `firm`: what a call takes off a commit's decommit logit.
 */
export const POACH_CALLS = { rate: 0.6, max: 2, gap: 2, firm: { visit: 0.8, path: 1.4 } };

/**
 * The Heisman race (season/heisman.ts): the user's player in the weekly top `HEISMAN.top`. The chance of
 * one in a week, at most `max` a season, `gap` weeks apart, outside the weekly calls' cap. `soft`: the
 * next opponent's win share at or under which KEEP HIM IN? comes; `exposure`: the campaign's step.
 */
export const HEISMAN_CALLS = { rate: 0.6, max: 3, gap: 2, soft: 0.5, exposure: 0.5 };

/** The user going after a circled player elsewhere (season/poach.ts `pursuitFit`): the weekly chance when one fits. */
export const PURSUIT_CALLS = { rate: 0.5 };

type Opt = { id: string; label: string; sub: string; eff: CallFx[] };

/** A call ready to put to the coach. */
interface Call {
  type: string;
  title: string;
  prompt: string;
  star?: Athlete;
  /** The star's team when he isn't the user's (a player the user is going after). */
  starTeam?: string;
  other?: Athlete;
  options: Opt[];
  staff: string;
}

/** What a week's call reads: the user's game just played (`g`, `won`) and the next one. */
interface Week {
  u: string;
  week: number;
  g: SeasonGame | undefined;
  won: boolean;
  next: SeasonGame | undefined;
}

interface Ctx {
  kit: Week;
  state: SeasonState;
  sq: Squad;
  ts: TeamState;
  rng: () => number;
  /** The week of the next game. */
  nextWeek: number;
}

const short = (a: Athlete) => `${a.first[0]}. ${a.last}`.toUpperCase();
const named = (a: Athlete) => `${a.pos} ${athleteName(a).toUpperCase()}`;
const ovr = (a: Athlete) => overall(a.r, a.pos);
const pick = <T>(rng: () => number, list: T[]): T | undefined => (list.length ? list[Math.floor(rng() * list.length)] : undefined);

/** The starters, by slot, healthy and not sitting. */
function lineup(sq: Squad): [string, Athlete][] {
  return Object.entries(starters(sq)).filter(([, a]) => !a.injury && !a.sitting);
}

// ------------------------------------------------------------ the calls

/** A player missed curfew. A starter if one draws it, so it matters. */
function curfew(c: Ctx): Call | undefined {
  const a = pick(c.rng, lineup(c.sq).map(([, a]) => a).filter((a) => a.pos !== 'K' && a.pos !== 'P'));
  if (!a) return undefined;
  return {
    type: 'curfew', title: 'MISSED CURFEW', star: a, staff: 'run',
    prompt: `${named(a)}, A STARTER, MISSED CURFEW THE NIGHT BEFORE PRACTICE. WHAT DO YOU DO?`,
    options: [
      { id: 'sit', label: 'SUSPEND HIM 1 GAME', sub: 'HE SITS THE NEXT GAME. THE TEAM SEES THE RULES APPLY TO EVERYONE.', eff: [{ k: 'sit', id: a.id }, { k: 'mood', id: a.id, v: -CALLS.mood.more }, { k: 'axis', a: 'style', v: -CALLS.axis }] },
      { id: 'run', label: 'EXTRA RUNNING', sub: 'HE PLAYS, BUT RUNS AFTER PRACTICE ALL WEEK.', eff: [{ k: 'mood', id: a.id, v: -CALLS.mood.little }, { k: 'axis', a: 'style', v: -CALLS.axis / 2 }] },
      { id: 'slide', label: 'LET IT SLIDE', sub: 'NOTHING HAPPENS TO HIM. SOME TEAMMATES NOTICE.', eff: [{ k: 'team', v: -CALLS.team.little }, { k: 'axis', a: 'style', v: CALLS.axis }] },
    ],
  };
}

/** Two players at one position got into it at practice: the starter and the man behind him. */
function fight(c: Ctx): Call | undefined {
  const pairs: [Athlete, Athlete][] = [];
  for (const [slot, a] of lineup(c.sq)) {
    const b = (c.sq.depth[slot] ?? []).map((id) => c.sq.athletes.find((x) => x.id === id)).find((x) => x && x.id !== a.id && !x.injury && !x.sitting);
    if (b && a.pos !== 'K' && a.pos !== 'P' && a.pos !== 'QB') pairs.push([a, b]);
  }
  const p = pick(c.rng, pairs);
  if (!p) return undefined;
  const [a, b] = p;
  return {
    type: 'fight', title: 'PRACTICE FIGHT', star: a, other: b, staff: 'captains',
    prompt: `${named(a)} AND HIS BACKUP ${named(b)} GOT INTO A FIGHT AT PRACTICE. WHAT DO YOU DO?`,
    options: [
      { id: 'punish', label: 'PUNISH BOTH', sub: 'BOTH RUN AFTER PRACTICE AND LOSE REPS THIS WEEK.', eff: [{ k: 'mood', id: a.id, v: -CALLS.mood.little }, { k: 'mood', id: b.id, v: -CALLS.mood.little }, { k: 'pxp', id: a.id, v: CALLS.pxp }, { k: 'pxp', id: b.id, v: CALLS.pxp }, { k: 'axis', a: 'style', v: -CALLS.axis }] },
      { id: 'captains', label: 'LET THE CAPTAINS HANDLE IT', sub: 'THE TEAM LEADERS SETTLE IT IN THE LOCKER ROOM.', eff: [{ k: 'team', v: CALLS.team.little }, { k: 'axis', a: 'room', v: -CALLS.axis }] },
      { id: 'compete', label: 'LET THEM COMPETE', sub: 'TELL THEM THE JOB IS OPEN. THE BACKUP SMELLS A CHANCE.', eff: [{ k: 'conf', id: b.id, v: CALLS.conf.more }, { k: 'mood', id: a.id, v: -CALLS.mood.little }, { k: 'axis', a: 'room', v: CALLS.axis }] },
    ],
  };
}

/** How hard to practice this week. */
function practice(c: Ctx): Call | undefined {
  if (c.nextWeek > c.kit.week + 1) return undefined;
  return {
    type: 'practice', title: 'PRACTICE PLAN', staff: 'normal',
    prompt: 'HOW HARD DOES THE TEAM PRACTICE THIS WEEK?',
    options: [
      { id: 'pads', label: 'FULL PADS', sub: 'HITTING ALL WEEK. MORE GROWTH, MORE BUMPS AND BRUISES.', eff: [{ k: 'xp', v: 1 + CALLS.xp }, { k: 'hurt', v: 1 + CALLS.hurt }] },
      { id: 'normal', label: 'A NORMAL WEEK', sub: 'NOTHING CHANGES.', eff: [] },
      { id: 'light', label: 'LIGHT WEEK', sub: 'HELMETS ONLY. BANGED-UP PLAYERS GET A BREAK.', eff: [{ k: 'xp', v: 1 - CALLS.xp }, { k: 'hurt', v: 1 - CALLS.hurt }, { k: 'heal', v: CALLS.heal }] },
    ],
  };
}

/** A week off before the next game. */
function bye(c: Ctx): Call | undefined {
  if (c.nextWeek <= c.kit.week + 1) return undefined;
  return {
    type: 'bye', title: 'BYE WEEK', staff: 'rest',
    prompt: 'NO GAME NEXT WEEK. HOW DOES THE TEAM SPEND THE BYE?',
    options: [
      { id: 'rest', label: 'REST', sub: 'TIME OFF. BANGED-UP PLAYERS HEAL.', eff: [{ k: 'heal', v: CALLS.heal }, { k: 'team', v: CALLS.team.little }] },
      { id: 'work', label: 'CONDITIONING', sub: 'A HARD WEEK OF RUNNING AND LIFTING.', eff: [{ k: 'xp', v: 1 + CALLS.xp * 1.5 }, { k: 'team', v: -CALLS.team.little }] },
      { id: 'trip', label: 'TEAM TRIP', sub: 'A DAY AWAY TOGETHER: BOWLING, A LAKE, A COOKOUT.', eff: [{ k: 'team', v: CALLS.team.more }, { k: 'axis', a: 'room', v: -CALLS.axis }] },
    ],
  };
}

/** After a bad loss: what the coach says in the locker room. */
function badLoss(c: Ctx): Call | undefined {
  const g = c.kit.g;
  if (!g || c.kit.won || !g.result) return undefined;
  const u = c.kit.u;
  const margin = Math.abs(g.result.home - g.result.away);
  if (margin < CALLS.badLoss) return undefined;
  const opp = teamById(g.home === u ? g.away : g.home).school.toUpperCase();
  return {
    type: 'badLoss', title: 'AFTER THE LOSS', staff: 'back',
    prompt: `YOU LOST TO ${opp} BY ${margin}. WHAT DO YOU TELL THE TEAM?`,
    options: [
      { id: 'out', label: 'CALL THEM OUT', sub: 'NOBODY\'S JOB IS SAFE. EVERY REP IS A TRYOUT THIS WEEK.', eff: [{ k: 'team', v: -CALLS.team.little }, { k: 'xp', v: 1 + CALLS.xp }, { k: 'axis', a: 'room', v: CALLS.axis }] },
      { id: 'back', label: 'BACK THEM', sub: 'ONE GAME. YOU BELIEVE IN THIS GROUP.', eff: [{ k: 'team', v: CALLS.team.more }, { k: 'axis', a: 'room', v: -CALLS.axis }] },
    ],
  };
}

/** The backup quarterback is close, or the starter is slumping. */
function qb(c: Ctx): Call | undefined {
  const order = (c.sq.depth.QB ?? []).map((id) => c.sq.athletes.find((x) => x.id === id)!).filter((a) => a && !a.injury && !a.sitting);
  const [a, b] = order;
  if (!a || !b) return undefined;
  const slump = (c.ts.progress?.[a.id]?.c ?? 0) <= -0.3;
  if (!slump && ovr(b) < ovr(a) - CALLS.battle) return undefined;
  return {
    type: 'qb', title: 'QUARTERBACK QUESTION', star: a, other: b, staff: 'name',
    prompt: `REPORTERS ASK IF ${named(a)} (${ovr(a)} OVR) IS STILL THE STARTER OVER ${named(b)} (${ovr(b)} OVR). WHAT DO YOU SAY?`,
    options: [
      { id: 'name', label: `${short(a)} IS MY GUY`, sub: 'BACK THE STARTER IN PUBLIC.', eff: [{ k: 'conf', id: a.id, v: CALLS.conf.more }, { k: 'mood', id: b.id, v: -CALLS.mood.little }] },
      { id: 'open', label: 'THE JOB IS OPEN', sub: 'BOTH COMPETE IN PRACTICE THIS WEEK.', eff: [{ k: 'conf', id: a.id, v: -CALLS.conf.little }, { k: 'mood', id: b.id, v: CALLS.mood.little }, { k: 'axis', a: 'room', v: CALLS.axis }] },
      { id: 'switch', label: `START ${short(b)}`, sub: `${short(b)} TAKES OVER AS THE STARTER.`, eff: [{ k: 'start', id: b.id, slot: 'QB' }, { k: 'conf', id: b.id, v: CALLS.conf.little }] },
    ],
  };
}

/** A banged-up starter wants to play. */
function playHurt(c: Ctx): Call | undefined {
  const [lo, hi] = CALLS.hurtAt;
  const a = pick(c.rng, lineup(c.sq).map(([, a]) => a).filter((a) => (a.health ?? 100) >= lo && (a.health ?? 100) < hi));
  if (!a) return undefined;
  const h = a.health ?? 100;
  return {
    // The staff do what their chart would: rest him under `HEALTH.restBelow`, play him over it.
    type: 'hurt', title: 'PLAYING HURT', star: a, staff: h < HEALTH.restBelow ? 'sit' : 'play',
    prompt: `${named(a)} IS AT ${h}% HEALTH AND WANTS TO PLAY IN THE NEXT GAME.`,
    options: [
      { id: 'play', label: 'LET HIM PLAY', sub: `HE PLAYS AT ${h}%: SLOWER, AND MORE LIKELY TO GET HURT.`, eff: [{ k: 'conf', id: a.id, v: CALLS.conf.little }, { k: 'team', v: CALLS.team.little }] },
      { id: 'sit', label: 'SIT HIM 1 GAME', sub: 'HE RESTS A GAME AND HEALS FASTER.', eff: [{ k: 'sit', id: a.id }, { k: 'mood', id: a.id, v: -CALLS.mood.little }] },
    ],
  };
}

/** Rivalry week: the team's best player wants to talk. */
function trashTalk(c: Ctx): Call | undefined {
  const n = c.kit.next;
  if (!n?.name || n.kind === 'bowl' || n.kind === 'cfp' || n.week !== c.nextWeek) return undefined;
  const a = lineup(c.sq).map(([, a]) => a).sort((x, y) => ovr(y) - ovr(x))[0];
  if (!a) return undefined;
  const opp = teamById(n.home === c.kit.u ? n.away : n.home).school.toUpperCase();
  return {
    type: 'talk', title: 'RIVALRY WEEK', star: a, staff: 'quiet',
    prompt: `${named(a)} WANTS TO TALK TRASH ABOUT ${opp} BEFORE ${n.name.toUpperCase()}.`,
    options: [
      { id: 'talk', label: 'LET HIM TALK', sub: 'HE SAYS WHAT HE WANTS. THE TEAM LOVES IT.', eff: [{ k: 'conf', id: a.id, v: CALLS.conf.little }, { k: 'team', v: CALLS.team.little }, { k: 'axis', a: 'style', v: CALLS.axis }] },
      { id: 'quiet', label: 'KEEP IT QUIET', sub: 'NO BULLETIN-BOARD MATERIAL.', eff: [{ k: 'mood', id: a.id, v: -CALLS.mood.little }, { k: 'axis', a: 'style', v: -CALLS.axis }] },
    ],
  };
}

/** The last regular-season home game: a senior who's never started. */
function seniorNight(c: Ctx): Call | undefined {
  const n = c.kit.next;
  const u = c.kit.u;
  if (!n || n.home !== u || n.kind === 'bowl' || n.kind === 'cfp' || n.kind === 'champ' || n.week !== c.nextWeek) return undefined;
  if (c.state.games.some((g) => g.home === u && g.week > n.week && g.kind !== 'bowl' && g.kind !== 'cfp' && g.kind !== 'champ')) return undefined;
  const on = new Set(lineup(c.sq).map(([, a]) => a.id));
  const a = pick(c.rng, c.sq.athletes.filter((a) => a.year === 'SR' && !on.has(a.id) && !a.injury && !a.sitting && !(c.ts.progress?.[a.id]?.gs)));
  if (!a) return undefined;
  return {
    type: 'senior', title: 'SENIOR NIGHT', star: a, staff: 'no',
    prompt: `${named(a)} IS A SENIOR WHO HAS NEVER STARTED. SENIOR NIGHT IS THE NEXT GAME.`,
    options: [
      { id: 'yes', label: 'HE STARTS THE FIRST SERIES', sub: 'ONE SERIES, THEN THE STARTER COMES IN. THE GAME DOESN\'T CHANGE.', eff: [{ k: 'mood', id: a.id, v: CALLS.mood.lot }, { k: 'team', v: CALLS.team.little }, { k: 'axis', a: 'room', v: -CALLS.axis }] },
      { id: 'no', label: 'NOT THIS TIME', sub: 'THE STARTERS START.', eff: [{ k: 'mood', id: a.id, v: -CALLS.mood.little }] },
    ],
  };
}

/** A young backup is pushing the starter. */
function youngPush(c: Ctx): Call | undefined {
  const list: [string, Athlete, Athlete][] = [];
  for (const [slot, a] of lineup(c.sq)) {
    if (slot === 'QB' || a.pos === 'K' || a.pos === 'P') continue;
    for (const id of c.sq.depth[slot] ?? []) {
      const b = c.sq.athletes.find((x) => x.id === id);
      if (!b || b.id === a.id || b.injury || b.sitting || (b.year !== 'FR' && b.year !== 'SO') || a.year === 'FR' || a.year === 'SO') continue;
      if (ovr(b) >= ovr(a) - CALLS.push && b.potential >= ovr(a) + CALLS.pushPot) list.push([slot, a, b]);
    }
  }
  const p = pick(c.rng, list);
  if (!p) return undefined;
  const [slot, a, b] = p;
  return {
    type: 'young', title: 'YOUTH MOVEMENT', star: b, other: a, staff: 'vet',
    prompt: `${b.year === 'FR' ? 'FRESHMAN' : 'SOPHOMORE'} ${named(b)} (${ovr(b)} OVR, POTENTIAL ${b.potential}) IS PUSHING THE STARTER ${named(a)} (${ovr(a)} OVR).`,
    options: [
      { id: 'young', label: `START ${short(b)}`, sub: `${short(b)} TAKES THE JOB. ${short(a)} GOES TO THE BENCH.`, eff: [{ k: 'start', id: b.id, slot }, { k: 'axis', a: 'build', v: -CALLS.axis }] },
      { id: 'vet', label: `STICK WITH ${short(a)}`, sub: `${short(b)} STAYS THE BACKUP FOR NOW.`, eff: [{ k: 'mood', id: b.id, v: -CALLS.mood.little }] },
    ],
  };
}

/** An in-state four- or five-star recruit is visiting the next home game. */
function hometownVisit(c: Ctx): Call | undefined {
  const rs = c.state.recruiting;
  const n = c.kit.next;
  if (!rs || !n || n.home !== c.kit.u || n.week !== c.nextWeek) return undefined;
  const home = TEAM_STATE[c.kit.u];
  const ids = (rs.visits[n.id] ?? []).filter((id) => {
    const p = prospect(id);
    return p && p.stars >= 4 && p.a.hometown.state === home;
  });
  const id = pick(c.rng, ids);
  const p = id ? prospect(id) : undefined;
  const host = lineup(c.sq).map(([, a]) => a).filter((a) => a.hometown.state === home).sort((x, y) => ovr(y) - ovr(x))[0];
  if (!p || !host) return undefined;
  const name = `${p.stars}-STAR ${p.pos} ${athleteName(p.a).toUpperCase()}`;
  return {
    type: 'host', title: 'RECRUIT VISIT', star: host, staff: 'normal',
    prompt: `${name}, FROM ${p.a.hometown.city.toUpperCase()}, IS VISITING FOR THE NEXT GAME. ${named(host)} IS FROM THE STATE TOO.`,
    options: [
      { id: 'host', label: `${short(host)} HOSTS HIM`, sub: 'A STAR FROM HIS OWN STATE SHOWS HIM AROUND. IT TAKES SOME OF HIS PREP TIME.', eff: [{ k: 'interest', id: p.id, v: 1 }, { k: 'pxp', id: host.id, v: 1 - CALLS.xp * 2 }, { k: 'axis', a: 'reach', v: -CALLS.axis }] },
      { id: 'normal', label: 'A NORMAL VISIT', sub: 'THE RECRUITING STAFF RUNS IT. NOTHING CHANGES.', eff: [] },
    ],
  };
}

/** A player's grades slipped. */
function academics(c: Ctx): Call | undefined {
  const a = pick(c.rng, c.sq.athletes.filter((a) => !a.injury && !a.sitting && a.pos !== 'K' && a.pos !== 'P').filter((a) => c.rng() < 0.15));
  if (!a) return undefined;
  const starter = lineup(c.sq).some(([, x]) => x.id === a.id);
  return {
    type: 'class', title: 'ACADEMIC WARNING', star: a, staff: 'study',
    prompt: `${named(a)}${starter ? ', A STARTER,' : ''} IS FAILING A CLASS. IF IT DOESN'T IMPROVE HE COULD BE RULED INELIGIBLE.`,
    options: [
      { id: 'study', label: 'MANDATORY STUDY HALL', sub: 'HE MISSES PRACTICE TIME FOR TUTORING THIS WEEK. NO RISK.', eff: [{ k: 'pxp', id: a.id, v: CALLS.pxp }, { k: 'mood', id: a.id, v: -CALLS.mood.little }] },
      { id: 'ride', label: 'LET IT RIDE', sub: `HE PRACTICES AS NORMAL. A ${Math.round(CALLS.ineligible * 100)}% CHANCE HE IS INELIGIBLE FOR THE NEXT GAME.`, eff: [{ k: 'chance', p: CALLS.ineligible, fx: [{ k: 'sit', id: a.id }] }] },
    ],
  };
}

/** A player's post went viral. */
function viral(c: Ctx): Call | undefined {
  const a = pick(c.rng, lineup(c.sq).map(([, a]) => a).filter((a) => a.year === 'FR' || a.year === 'SO' || a.stars >= 4));
  if (!a) return undefined;
  return {
    type: 'viral', title: 'VIRAL VIDEO', star: a, staff: 'talk',
    prompt: `A VIDEO OF ${named(a)} DANCING IN THE LOCKER ROOM HAS A MILLION VIEWS. FANS LOVE IT; SOME SAY HE SHOULD FOCUS ON FOOTBALL.`,
    options: [
      { id: 'enjoy', label: 'LET HIM ENJOY IT', sub: 'POST IT ON THE TEAM ACCOUNT TOO.', eff: [{ k: 'mood', id: a.id, v: CALLS.mood.more }, { k: 'axis', a: 'style', v: CALLS.axis }, { k: 'axis', a: 'reach', v: CALLS.axis / 2 }] },
      { id: 'talk', label: 'A QUIET WORD', sub: 'FINE, BUT KEEP THE FOCUS ON FOOTBALL.', eff: [{ k: 'conf', id: a.id, v: CALLS.conf.little }, { k: 'axis', a: 'style', v: -CALLS.axis / 2 }] },
      { id: 'ban', label: 'NO PHONES IN THE LOCKER ROOM', sub: 'A NEW TEAM RULE FOR EVERYONE.', eff: [{ k: 'team', v: -CALLS.team.little }, { k: 'mood', id: a.id, v: -CALLS.mood.little }, { k: 'axis', a: 'style', v: -CALLS.axis }] },
    ],
  };
}

// ------------------------------------------------------------ national attention

/** A national show wants him this week. */
function attMedia(c: Ctx, a: Athlete): Call {
  return {
    type: 'attMedia', title: 'MEDIA REQUEST', star: a, staff: 'line',
    prompt: `A NATIONAL SHOW WANTS ${named(a)} ON THIS WEEK. HE WANTS TO DO IT; SOME COACHES WORRY ABOUT THE DISTRACTION.`,
    options: [
      { id: 'send', label: 'SEND HIM', sub: 'HE DOES THE SHOW ON HIS OWN.', eff: [{ k: 'exposure', id: a.id, v: CALLS.exposure * 2 }, { k: 'mood', id: a.id, v: CALLS.mood.more }, { k: 'chance', p: 0.35, fx: [{ k: 'conf', id: a.id, v: -CALLS.conf.more }] }] },
      { id: 'line', label: 'SEND HIM WITH TEAMMATES', sub: 'HE BRINGS THE GUYS WHO BLOCK OR THROW FOR HIM.', eff: [{ k: 'exposure', id: a.id, v: CALLS.exposure }, { k: 'mood', id: a.id, v: CALLS.mood.little }, { k: 'team', v: CALLS.team.little }] },
      { id: 'no', label: 'NOT DURING THE SEASON', sub: 'THE FOCUS STAYS ON THE NEXT GAME.', eff: [{ k: 'mood', id: a.id, v: -CALLS.mood.little }, { k: 'conf', id: a.id, v: CALLS.conf.little }] },
    ],
  };
}

/** Big programs are reaching him through the people around him. */
function attCalling(c: Ctx, a: Athlete): Call {
  const ask = askFor(a, 'contender', true, false, false);
  const pr = c.ts.progress?.[a.id]?.pr;
  const held = !!pr && pr.year >= c.state.year;
  return {
    type: 'attCalls', title: 'OTHER SCHOOLS CALLING', star: a, staff: 'trust',
    prompt: `WORD IS STAFFS FROM BIG PROGRAMS ARE REACHING ${named(a)} THROUGH PEOPLE AROUND HIM. HE HASN'T SAID A WORD ABOUT IT.`,
    options: [
      held
        ? { id: 'sit', label: 'SIT DOWN WITH HIM', sub: 'REMIND HIM OF YOUR PROMISE AND WHAT YOU ARE BUILDING.', eff: [{ k: 'pull', id: a.id, v: -CALLS.pull }, { k: 'mood', id: a.id, v: CALLS.mood.little }] }
        : { id: 'sit', label: 'SIT DOWN WITH HIM', sub: `HE TELLS YOU WHAT WOULD KEEP HIM: ${PROMISE_LABEL[ask]}.`, eff: [{ k: 'promise', id: a.id, kind: ask }, { k: 'pull', id: a.id, v: -CALLS.pull * 2 }] },
      { id: 'trust', label: 'TRUST HIM', sub: 'SAY NOTHING. HE KNOWS WHERE HE STANDS.', eff: [{ k: 'mood', id: a.id, v: CALLS.mood.little }] },
      { id: 'out', label: 'CALL IT OUT IN PUBLIC', sub: 'TELL THE PRESS YOU KNOW WHAT IS GOING ON.', eff: [{ k: 'pull', id: a.id, v: -CALLS.pull }, { k: 'mood', id: a.id, v: -CALLS.mood.more }, { k: 'team', v: CALLS.team.little }] },
    ],
  };
}

/** He wants more: the offense through him, or the campaign. */
function attDemand(c: Ctx, a: Athlete): Call | undefined {
  const want = askFor(a, 'draft', true, false, false);
  if (want === 'develop') return undefined;
  return {
    type: 'attDemand', title: 'HIS DEMANDS', star: a, staff: 'counter',
    prompt: `${named(a)} AND HIS FAMILY WANT MORE NOW THAT THE NATION IS WATCHING: ${PROMISE_LABEL[want]}.`,
    options: [
      { id: 'agree', label: 'AGREE', sub: 'GIVE HIM WHAT HE ASKS FOR THE REST OF THE SEASON.', eff: [{ k: 'promise', id: a.id, kind: want }, { k: 'mood', id: a.id, v: CALLS.mood.more }, { k: 'pull', id: a.id, v: -CALLS.pull * 2 }] },
      { id: 'counter', label: 'MAKE HIM A PROJECT INSTEAD', sub: 'HIS POSITION COACH TAKES HIM ON AS A PROJECT.', eff: [{ k: 'promise', id: a.id, kind: 'develop' }, { k: 'mood', id: a.id, v: -CALLS.mood.little }] },
      { id: 'refuse', label: 'SAY NO', sub: 'NOBODY IS BIGGER THAN THE TEAM.', eff: [{ k: 'mood', id: a.id, v: -CALLS.mood.lot }, { k: 'pull', id: a.id, v: CALLS.pull * 2 }, { k: 'team', v: CALLS.team.little }] },
    ],
  };
}

/** The school's media people want to push him nationally. */
function attCampaign(c: Ctx, a: Athlete): Call {
  return {
    type: 'attCampaign', title: 'A NATIONAL CAMPAIGN', star: a, staff: 'quiet',
    prompt: `THE SCHOOL'S MEDIA STAFF WANT TO PUSH ${named(a)} FOR NATIONAL AWARDS: VIDEOS, MAILERS, A WEBSITE.`,
    options: [
      { id: 'go', label: 'CAMPAIGN FOR HIM', sub: 'THE SCHOOL PUTS HIS FACE ON EVERYTHING.', eff: [{ k: 'exposure', id: a.id, v: CALLS.exposure * 2 }, { k: 'mood', id: a.id, v: CALLS.mood.little }, { k: 'team', v: -CALLS.team.little }] },
      { id: 'quiet', label: 'LET HIS PLAY TALK', sub: 'NO CAMPAIGN. THE TEAM COMES FIRST.', eff: [{ k: 'mood', id: a.id, v: -CALLS.mood.little }, { k: 'team', v: CALLS.team.little / 2 }] },
    ],
  };
}

// ------------------------------------------------------------ rivals circling (season/poach.ts)

const SCHOOL = (id: string) => teamById(id).school.toUpperCase();
const schools = (ids: string[]) => ids.map(SCHOOL).join(', ');

/** Other staffs are calling one of the user's circled players while the season goes wrong. */
function poachEar(c: Ctx): Call | undefined {
  const { state, ts, sq } = c;
  const called = new Set((state.stories ?? []).filter((s) => s.kind === 'call' && s.id.startsWith(`call:poEar:${state.year}:`)).map((s) => s.star?.id));
  const a = sq.athletes
    .filter((x) => circledNow(ts.progress?.[x.id], state.year) && healthy(x) && !called.has(x.id))
    .sort((x, y) => y.potential - x.potential)[0];
  if (!a) return undefined;
  const by = ts.progress![a.id].po!.by;
  const ask = askFor(a, 'contender', true, false, false);
  const pr = ts.progress?.[a.id]?.pr;
  const held = !!pr && pr.year >= state.year;
  return {
    type: 'poEar', title: 'OTHER STAFFS IN HIS EAR', star: a, staff: 'trust',
    prompt: `WITH THE SEASON GOING WRONG, ${schools(by)} ${by.length > 1 ? 'ARE' : 'IS'} REACHING ${named(a)} THROUGH PEOPLE AROUND HIM.`,
    options: [
      held
        ? { id: 'sit', label: 'SIT DOWN WITH HIM', sub: 'REMIND HIM OF YOUR PROMISE AND THE PLAN TO TURN THIS AROUND.', eff: [{ k: 'pull', id: a.id, v: -CALLS.pull }, { k: 'mood', id: a.id, v: CALLS.mood.little }] }
        : { id: 'sit', label: 'SIT DOWN WITH HIM', sub: `HE TELLS YOU WHAT WOULD KEEP HIM: ${PROMISE_LABEL[ask]}.`, eff: [{ k: 'promise', id: a.id, kind: ask }, { k: 'pull', id: a.id, v: -CALLS.pull * 2 }] },
      { id: 'trust', label: 'TRUST HIM', sub: 'SAY NOTHING. HE KNOWS WHERE HE STANDS.', eff: [{ k: 'mood', id: a.id, v: CALLS.mood.little }] },
      { id: 'out', label: 'CALL OUT THE TAMPERING', sub: 'TELL THE PRESS YOU KNOW WHO IS CALLING.', eff: [{ k: 'pull', id: a.id, v: -CALLS.pull }, { k: 'mood', id: a.id, v: -CALLS.mood.lot }, { k: 'team', v: CALLS.team.little }] },
    ],
  };
}

/** A commit to the user's falling program is hearing from other schools. */
function poachCommit(c: Ctx): Call | undefined {
  const { state, sq, kit } = c;
  const rs = state.recruiting;
  if (!rs) return undefined;
  const ids = Object.entries(rs.commits)
    .filter(([id, t]) => t === kit.u && !rs.signed[id] && !rs.firmUp?.[id])
    .map(([id]) => prospect(id))
    .filter((p): p is NonNullable<typeof p> => !!p && (p.stars >= POACH.commitStars || p.rank <= POACH.commitRank))
    .sort((x, y) => x.rank - y.rank);
  const p = ids[0];
  if (!p) return undefined;
  const name = `${p.stars}-STAR ${p.pos} ${athleteName(p.a).toUpperCase()}`;
  const starter = lineup(sq).map(([, a]) => a).filter((a) => a.pos === p.pos).sort((x, y) => ovr(x) - ovr(y))[0];
  const path: CallFx[] = [{ k: 'firm', id: p.id, v: POACH_CALLS.firm.path }];
  if (starter) path.push({ k: 'mood', id: starter.id, v: -CALLS.mood.more });
  return {
    type: 'poCommit', title: 'HIS COMMITMENT IS SHAKING', staff: 'look',
    prompt: `${name}, NO. ${p.rank} IN THE NATION AND COMMITTED TO YOU, IS TAKING CALLS FROM OTHER SCHOOLS AS YOUR SEASON SLIPS.`,
    options: [
      { id: 'visit', label: 'GET ON A PLANE', sub: 'YOU VISIT HIM THIS WEEK AND MISS A PRACTICE DAY.', eff: [{ k: 'firm', id: p.id, v: POACH_CALLS.firm.visit }, { k: 'interest', id: p.id, v: 1 }, { k: 'xp', v: 1 - CALLS.xp }] },
      { id: 'path', label: 'SHOW HIM HIS PATH', sub: `TELL HIM HE CAN START AS A FRESHMAN.${starter ? ` ${short(starter)} HEARS ABOUT IT.` : ''}`, eff: path },
      { id: 'look', label: 'LET HIM LOOK', sub: 'HE COMMITTED. TRUST HIM TO STAY.', eff: [] },
    ],
  };
}

const POACH_POOL: { type: string; make: (c: Ctx) => Call | undefined }[] = [
  { type: 'poEar', make: poachEar },
  { type: 'poCommit', make: poachCommit },
];

/** This week's rivals-circling call for the user's falling program, if one comes (`POACH_CALLS`). */
function poachCall(c: Ctx): Call | undefined {
  const { state, kit } = c;
  if (!fallingNow(state, kit.u)) return undefined;
  const mine = specialThisSeason(state, POACH_POOL.map((x) => x.type));
  if (mine.length >= POACH_CALLS.max || mine.some((s) => kit.week - s.opened < POACH_CALLS.gap)) return undefined;
  if (c.rng() >= POACH_CALLS.rate) return undefined;
  const ready = POACH_POOL.map((x) => x.make(c)).filter((x): x is Call => !!x);
  return ready.length ? ready[Math.floor(c.rng() * ready.length)] : undefined;
}

/** A circled player elsewhere the user needs next year, at a school not far above it (season/poach.ts). */
function pursuitCall(c: Ctx): Call | undefined {
  const { state, kit, ts } = c;
  if (!POACH.fx || kit.week < POACH.pursueFrom || kit.week > POACH.pursueTo || ts.eye?.y === state.year) return undefined;
  if (specialThisSeason(state, ['puStar']).length >= POACH.pursueMax) return undefined;
  if (c.rng() >= PURSUIT_CALLS.rate) return undefined;
  const fit = pursuitFit(state);
  if (!fit) return undefined;
  const { athlete: a, team } = fit;
  const mineAt = c.sq.athletes.filter((x) => x.pos === a.pos).sort((x, y) => ovr(y) - ovr(x))[0];
  return {
    type: 'puStar', title: `A STAR AT ${teamById(team).abbr} IS UNHAPPY`, star: a, starTeam: team, staff: 'look',
    prompt: `${named(a)} (${ovr(a)} OVR, ${a.year}) IS HEARING FROM OTHER STAFFS AS ${SCHOOL(team)}'S SEASON GOES WRONG. YOU NEED HELP AT ${a.pos} NEXT YEAR${mineAt ? `: YOUR BEST IS ${ovr(mineAt)}` : ''}.`,
    options: [
      { id: 'reach', label: 'REACH OUT', sub: 'THROUGH PEOPLE AROUND HIM. IF HE ENTERS THE PORTAL, HE MAY HAVE MADE UP HIS MIND.', eff: [
        { k: 'eye', id: a.id, from: team, v: POACH.eye.reach, r: 1 },
        { k: 'chance', p: POACH.caught, fx: [{ k: 'tamper', id: a.id, from: team }, { k: 'word', v: -POACH.word }] },
      ] },
      { id: 'look', label: 'KEEP AN EYE ON HIM', sub: 'NO CONTACT. YOUR STAFF IS READY IF HE ENTERS THE PORTAL.', eff: [{ k: 'eye', id: a.id, from: team, v: POACH.eye.look }] },
      { id: 'pass', label: 'NOT HOW WE DO THINGS', sub: 'YOU BUILD WITH YOUR OWN PLAYERS.', eff: [{ k: 'axis', a: 'build', v: -CALLS.axis }] },
    ],
  };
}

// ------------------------------------------------------------ the Heisman race (season/heisman.ts)

/** The next opponent is a team he could pad his numbers against. */
function softNext(c: Ctx): boolean {
  const n = c.kit.next;
  if (!n) return false;
  const opp = n.home === c.kit.u ? n.away : n.home;
  const r = records(c.state).get(opp);
  const ap = latestPoll(c.state, 'ap');
  const share = r && r.w + r.l ? r.w / (r.w + r.l) : 0.5;
  return share <= HEISMAN_CALLS.soft && !rankIn(ap, opp);
}

/** A big lead in a soft game: keep him in for the numbers, or let the twos finish. */
function heismanKeep(c: Ctx, a: Athlete): Call | undefined {
  if (!softNext(c)) return undefined;
  const opp = c.kit.next!.home === c.kit.u ? c.kit.next!.away : c.kit.next!.home;
  return {
    type: 'hzKeep', title: 'KEEP HIM IN?', star: a, staff: 'twos',
    prompt: `${SCHOOL(opp)} IS NEXT AND SHOULD NOT BE CLOSE. VOTERS LOOK AT NUMBERS. DOES ${named(a)} PLAY THE WHOLE GAME?`,
    options: [
      { id: 'keep', label: 'KEEP HIM IN', sub: 'HE PLAYS TO THE END, EVEN WITH A BIG LEAD.', eff: [{ k: 'keep', id: a.id }] },
      { id: 'twos', label: 'THE TWOS FINISH IT', sub: 'WITH A BIG LEAD HE SITS, AS ALWAYS.', eff: [] },
    ],
  };
}

/** The school's media staff want a Heisman campaign. */
function heismanCampaign(c: Ctx, a: Athlete, spot: number): Call {
  return {
    type: 'hzCampaign', title: `THE ${TROPHY_SHORT_UP} CAMPAIGN`, star: a, staff: 'quiet',
    prompt: `${named(a)} IS NO. ${spot} IN THE ${TROPHY_SHORT_UP} RACE. THE SCHOOL WANTS TO CAMPAIGN: VIDEOS, A WEBSITE, MAILERS TO VOTERS.`,
    options: [
      { id: 'go', label: 'CAMPAIGN FOR HIM', sub: 'HIS FACE ON EVERYTHING THE SCHOOL PUTS OUT.', eff: [{ k: 'hexposure', id: a.id, v: HEISMAN_CALLS.exposure }, { k: 'mood', id: a.id, v: CALLS.mood.little }, { k: 'team', v: -CALLS.team.little }] },
      { id: 'quiet', label: 'LET HIS PLAY TALK', sub: 'NO CAMPAIGN. THE TEAM COMES FIRST.', eff: [{ k: 'team', v: CALLS.team.little / 2 }] },
    ],
  };
}

/** A teammate feels overlooked while the offense runs through the star. */
function heismanTalk(c: Ctx, a: Athlete): Call | undefined {
  const b = lineup(c.sq).map(([, x]) => x)
    .filter((x) => x.id !== a.id && (x.pos === 'WR' || x.pos === 'TE' || x.pos === 'HB'))
    .sort((x, y) => ovr(y) - ovr(x))[0];
  if (!b) return undefined;
  const ask = b.pos === 'HB' ? 'run' : 'throw';
  const want = a.pos === 'QB' && ask === 'run' ? 'run' : a.pos === 'QB' ? 'throw' : ask;
  return {
    type: 'hzTalk', title: 'TEAMMATES TALKING', star: b, other: a, staff: 'ignore',
    prompt: `${named(b)} FEELS LIKE AN AFTERTHOUGHT WHILE THE OFFENSE RUNS THROUGH ${short(a)}'S ${TROPHY_SHORT_UP} RUN.`,
    options: [
      { id: 'sit', label: `SIT DOWN WITH ${short(b)}`, sub: `HE ASKS FOR ${PROMISE_LABEL[want]}.`, eff: [{ k: 'promise', id: b.id, kind: want }, { k: 'mood', id: b.id, v: CALLS.mood.little }] },
      { id: 'meet', label: 'A TEAM MEETING', sub: 'NOBODY IS BIGGER THAN THE TEAM, NOT EVEN HIM.', eff: [{ k: 'team', v: CALLS.team.little }, { k: 'mood', id: a.id, v: -CALLS.mood.little }] },
      { id: 'ignore', label: 'LET IT GO', sub: 'WINNING FIXES IT.', eff: [{ k: 'mood', id: b.id, v: -CALLS.mood.more }] },
    ],
  };
}

/** After the ceremony: an underclassman finalist and the draft. */
function heismanAfter(c: Ctx, a: Athlete): Call | undefined {
  const { state } = c;
  if (state.phase !== 'postseason' || a.year === 'SR' || !heismanPlace(state, a.id)) return undefined;
  const won = heismanPlace(state, a.id) === 1;
  return {
    type: 'hzAfter', title: won ? `THE ${TROPHY_SHORT_UP} WINNER` : 'BACK FROM NEW YORK', star: a, staff: 'quiet',
    prompt: `${named(a)} ${won ? `WON THE ${TROPHY_SHORT_UP}` : `WAS A ${TROPHY_SHORT_UP} FINALIST`}. ${LABELS.pro} TEAMS ARE ASKING ABOUT HIM. HE HAS ELIGIBILITY LEFT.`,
    options: [
      { id: 'back', label: 'ASK HIM FOR ONE MORE RUN', sub: 'TELL HIM WHAT ANOTHER SEASON HERE COULD BE.', eff: [{ k: 'pull', id: a.id, v: -CALLS.pull * 2 }, { k: 'mood', id: a.id, v: -CALLS.mood.little }] },
      { id: 'bless', label: 'GIVE HIM YOUR BLESSING', sub: 'WHATEVER HE DECIDES, YOU ARE BEHIND HIM.', eff: [{ k: 'pull', id: a.id, v: CALLS.pull }, { k: 'word', v: POACH.word / 4 }, { k: 'team', v: CALLS.team.little }] },
      { id: 'quiet', label: 'SAY NOTHING YET', sub: 'THE BOWL COMES FIRST. TALK AFTER.', eff: [] },
    ],
  };
}

const HEISMAN_POOL: { type: string; make: (c: Ctx, a: Athlete, spot: number) => Call | undefined }[] = [
  { type: 'hzKeep', make: heismanKeep },
  { type: 'hzCampaign', make: heismanCampaign },
  { type: 'hzTalk', make: heismanTalk },
  { type: 'hzAfter', make: heismanAfter },
];

/** This week's Heisman call for the user's player in the race, if one comes (`HEISMAN_CALLS`). */
function heismanCall(c: Ctx): Call | undefined {
  const { state, kit, sq } = c;
  if (!HEISMAN.on) return undefined;
  const post = state.phase === 'postseason';
  if (!post && (state.phase !== 'regular' || kit.week < CALENDAR.heismanWatchWeek)) return undefined;
  const mine = specialThisSeason(state, HEISMAN_POOL.map((x) => x.type));
  if (mine.length >= HEISMAN_CALLS.max + (post ? 1 : 0) || mine.some((s) => kit.week - s.opened < HEISMAN_CALLS.gap)) return undefined;
  if (c.rng() >= HEISMAN_CALLS.rate) return undefined;
  // The race as the voters see it now (the moments' weekly race is display only, so it isn't read here).
  const list = post ? (state.awards.find((x) => x.id === 'heisman')?.finalists ?? []).slice(0, HEISMAN.finalists) : heismanRace(state, HEISMAN.top).finalists;
  const spot = list.findIndex((x) => x.team === kit.u) + 1;
  const a = spot ? sq.athletes.find((x) => x.id === list[spot - 1].id) : undefined;
  if (!a || !healthy(a)) return undefined;
  const done = new Set(mine.map((s) => s.id.split(':')[1]));
  const ready = HEISMAN_POOL.filter((x) => !done.has(x.type) && (x.type === 'hzAfter') === post).map((x) => x.make(c, a, spot)).filter((x): x is Call => !!x);
  return ready.length ? ready[Math.floor(c.rng() * ready.length)] : undefined;
}

/** This season's calls of these types. */
function specialThisSeason(state: SeasonState, types: string[]): Storyline[] {
  return (state.stories ?? []).filter((s) => s.kind === 'call' && s.id.split(':')[2] === String(state.year) && types.includes(s.id.split(':')[1]));
}

const ATT_POOL: { type: string; make: (c: Ctx, a: Athlete) => Call | undefined }[] = [
  { type: 'attMedia', make: attMedia },
  { type: 'attCalls', make: attCalling },
  { type: 'attDemand', make: attDemand },
  { type: 'attCampaign', make: attCampaign },
];

/** Every national-attention call type's id. */
export const ATT_CALL_TYPES = ATT_POOL.map((p) => p.type);

/** Every rivals-circling call type's id: the falling program's and the user's pursuit. */
export const POACH_CALL_TYPES = [...POACH_POOL.map((p) => p.type), 'puStar'];

/** Every Heisman call type's id. */
export const HEISMAN_CALL_TYPES = HEISMAN_POOL.map((p) => p.type);

/** Calls outside the weekly cap: national attention's and rivals circling's. */
const SPECIAL_TYPES = [...ATT_CALL_TYPES, ...POACH_CALL_TYPES, ...HEISMAN_CALL_TYPES];
const isSpecial = (s: Storyline) => SPECIAL_TYPES.includes(s.id.split(':')[1]);

/** This week's national-attention call for the user's player, if one comes (`ATT_CALLS`). */
function attentionCall(c: Ctx): Call | undefined {
  const { state, ts, sq, kit } = c;
  const id = ts.att?.y === state.year ? ts.att.id : undefined;
  const p = id ? ts.progress?.[id] : undefined;
  if (!id || !p?.att || p.att.y !== state.year || p.att.f) return undefined;
  const a = sq.athletes.find((x) => x.id === id);
  if (!a || !healthy(a)) return undefined;
  const mine = specialThisSeason(state, ATT_CALL_TYPES);
  if (mine.length >= ATT_CALLS.max || mine.some((s) => kit.week - s.opened < ATT_CALLS.gap)) return undefined;
  const rng = seasonRng(state, 'attcall', kit.week);
  if (rng() >= ATT_CALLS.rate) return undefined;
  const done = new Set(mine.map((s) => s.id.split(':')[1]));
  // A demand needs no promise already held; the rest any week.
  const ready = ATT_POOL.filter((x) => !done.has(x.type) && !(x.type === 'attDemand' && p.pr && p.pr.year >= state.year))
    .map((x) => x.make(c, a))
    .filter((x): x is Call => !!x);
  return ready.length ? ready[Math.floor(rng() * ready.length)] : undefined;
}

const POOL: { type: string; make: (c: Ctx) => Call | undefined; w: number }[] = [
  { type: 'curfew', make: curfew, w: 1 },
  { type: 'fight', make: fight, w: 1 },
  { type: 'practice', make: practice, w: 0.8 },
  { type: 'bye', make: bye, w: 3 },
  { type: 'badLoss', make: badLoss, w: 3 },
  { type: 'qb', make: qb, w: 2 },
  { type: 'hurt', make: playHurt, w: 1.5 },
  { type: 'talk', make: trashTalk, w: 3 },
  { type: 'senior', make: seniorNight, w: 4 },
  { type: 'young', make: youngPush, w: 1.5 },
  { type: 'host', make: hometownVisit, w: 2 },
  { type: 'class', make: academics, w: 0.7 },
  { type: 'viral', make: viral, w: 0.7 },
];

/** Every call type's id, for the report and tests. */
export const CALL_TYPES = POOL.map((p) => p.type);

// ------------------------------------------------------------ effects

const lvl = (v: number, little: number) => (Math.abs(v) >= little * 2.5 ? 'A LOT' : Math.abs(v) > little ? '' : 'A LITTLE');
const dir = (v: number, little: number) => `${v > 0 ? 'UP' : 'DOWN'}${lvl(v, little) ? ` ${lvl(v, little)}` : ''}`;
const tone = (v: number): CallLine['tone'] => (v > 0 ? 'up' : 'down');

/** One effect as plain lines on the card. `who` names a player by id. */
export function fxLines(fx: CallFx[], who: (id: string) => string): CallLine[] {
  const out: CallLine[] = [];
  for (const f of fx) {
    switch (f.k) {
      case 'team': out.push({ t: `TEAM MOOD: ${dir(f.v, CALLS.team.little)}`, tone: tone(f.v) }); break;
      case 'mood': out.push({ t: `${who(f.id)} MOOD: ${dir(f.v, CALLS.mood.little)}`, tone: tone(f.v) }); break;
      case 'conf': out.push({ t: `${who(f.id)} CONFIDENCE: ${dir(f.v, CALLS.conf.little)}`, tone: tone(f.v) }); break;
      case 'sit': out.push({ t: `${who(f.id)} MISSES THE NEXT GAME`, tone: 'down' }); break;
      case 'start': out.push({ t: `${who(f.id)} STARTS AT ${f.slot}`, tone: 'flat' }); break;
      case 'xp': out.push({ t: `TEAM XP: ${f.v > 1 ? '+' : '-'}${Math.round(Math.abs(f.v - 1) * 100)}% NEXT GAME`, tone: tone(f.v - 1) }); break;
      case 'pxp': out.push({ t: `${who(f.id)} XP: -${Math.round((1 - f.v) * 100)}% NEXT GAME`, tone: 'down' }); break;
      case 'hurt': out.push({ t: `INJURY RISK NEXT GAME: ${f.v > 1 ? '+' : '-'}${Math.round(Math.abs(f.v - 1) * 100)}%`, tone: tone(1 - f.v) }); break;
      case 'heal': out.push({ t: `BANGED-UP PLAYERS: +${f.v}% HEALTH NOW`, tone: 'up' }); break;
      case 'interest': out.push({ t: 'THE RECRUIT\'S INTEREST: UP A LITTLE', tone: 'up' }); break;
      case 'axis': {
        const info = AXIS_INFO[f.a];
        out.push({ t: `PROGRAM: A STEP TOWARD ${f.v < 0 ? info.neg : info.pos}`, tone: 'flat' });
        break;
      }
      case 'chance': out.push({ t: `${Math.round(f.p * 100)}% CHANCE: ${fxLines(f.fx, who).map((l) => l.t).join(', ')}`, tone: 'down' }); break;
      case 'exposure': out.push({ t: `${who(f.id)} NATIONAL ATTENTION: ${dir(f.v, CALLS.exposure)}. HELPS THE PROGRAM, BUT MORE SCHOOLS CALL`, tone: 'flat' }); break;
      case 'pull': out.push({ t: `${who(f.id)} ODDS OF LEAVING AFTER THE SEASON: ${dir(f.v, CALLS.pull)}`, tone: tone(-f.v) }); break;
      case 'promise': out.push({ t: `PROMISE ${who(f.id)} ${PROMISE_LABEL[f.kind]}: KEEP IT OR HE TAKES IT HARD`, tone: 'flat' }); break;
      case 'firm': out.push({ t: `${who(f.id)} ODDS OF DECOMMITTING: ${dir(-f.v, POACH_CALLS.firm.visit / 2)}`, tone: 'up' }); break;
      case 'eye': out.push(f.r
        ? { t: `IF ${who(f.id)} ENTERS THE PORTAL HE MAY BE YOURS ALREADY. HE IS LIKELIER TO ENTER`, tone: 'up' }
        : { t: `IF ${who(f.id)} ENTERS THE PORTAL: A HEAD START WITH HIM`, tone: 'up' });
        break;
      case 'word': out.push({ t: `YOUR WORD WITH PLAYERS: ${dir(f.v, POACH.word / 2)}`, tone: tone(f.v) }); break;
      case 'tamper': out.push({ t: `${SCHOOL(f.from)} ACCUSES YOU OF TAMPERING`, tone: 'down' }); break;
      case 'keep': out.push({ t: `SIMULATED GAME: ${who(f.id)} PLAYS THROUGH A BIG LEAD. MORE STATS, MORE HITS`, tone: 'flat' }); break;
      case 'hexposure': out.push({ t: `${who(f.id)} ${TROPHY_SHORT_UP} VOTES: UP ABOUT ${Math.round(HEISMAN.exAward * f.v * 100)}%`, tone: 'up' }); break;
    }
  }
  return out;
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const clamp1 = (x: number) => Math.max(-1, Math.min(1, x));

/** Apply a call's effects to the user's team; `week` is the week of the next game. */
export function applyFx(state: SeasonState, fx: CallFx[], week: number, salt: string): void {
  const u = state.config.userTeamId;
  const ts = (state.teamState[u] ??= {});
  const prog = (ts.progress ??= {});
  const entry = (id: string) => (prog[id] ??= { xp: 0, lvl: 0, d: {} });
  for (const f of fx) {
    switch (f.k) {
      case 'team': {
        const now = callMood(ts, 0.6);
        ts.cm = { v: r2(now + f.v), g: ts.gp ?? 0 };
        break;
      }
      case 'mood': {
        const p = entry(f.id);
        const me = r2((p.me ?? 0) + f.v);
        if (!p.mk || Math.abs(f.v) >= Math.abs(p.me ?? 0)) p.mk = 'call';
        p.me = me;
        break;
      }
      case 'conf': entry(f.id).c = r2(clamp1((prog[f.id]?.c ?? 0) + f.v)); break;
      case 'sit': entry(f.id).sus = state.year * 100 + week; break;
      case 'start': pinStarter(state, f.slot, f.id); break;
      case 'xp': ts.cw = { ...(ts.cw?.w === week ? ts.cw : {}), w: week, xp: f.v }; break;
      case 'hurt': ts.cw = { ...(ts.cw?.w === week ? ts.cw : { w: week }), w: week, hurt: f.v }; break;
      case 'pxp': entry(f.id).cx = { w: week, v: f.v }; break;
      case 'heal':
        for (const [id, h] of Object.entries(ts.health ?? {})) {
          if (ts.injuries?.[id]) continue;
          if (h + f.v >= 100) delete ts.health![id];
          else ts.health![id] = h + f.v;
        }
        break;
      case 'interest': boostInterest(state, f.id, u, f.v); break;
      case 'axis': (ts.cn ??= {})[f.a] = r2((ts.cn[f.a] ?? 0) + f.v); break;
      case 'chance':
        if (seasonRng(state, 'call', salt, 'chance')() < f.p) applyFx(state, f.fx, week, salt);
        break;
      case 'exposure': {
        const p = entry(f.id);
        if (p.att?.y === state.year) p.att.ex = r2((p.att.ex ?? 0) + f.v);
        break;
      }
      case 'pull': {
        const p = entry(f.id);
        p.ap = { y: state.year, v: r2((p.ap?.y === state.year ? p.ap.v : 0) + f.v) };
        break;
      }
      case 'promise': makePromise(state, f.id, f.kind); break;
      case 'firm': {
        const rs = state.recruiting;
        if (rs) (rs.firmUp ??= {})[f.id] = r2((rs.firmUp[f.id] ?? 0) + f.v);
        break;
      }
      case 'eye': {
        ts.eye = { id: f.id, from: f.from, y: state.year, w: state.week, v: f.v, ...(f.r ? { r: 1 as const } : {}) };
        if (f.r) {
          const p = ((state.teamState[f.from] ??= {}).progress ??= {})[f.id] ??= { xp: 0, lvl: 0, d: {} };
          p.ap = { y: state.year, v: r2((p.ap?.y === state.year ? p.ap.v : 0) + POACH.eyePull) };
        }
        break;
      }
      case 'word': moveCred(state, f.v); break;
      case 'keep': entry(f.id).hk = state.year * 100 + week; break;
      case 'hexposure': {
        const p = entry(f.id);
        p.hz = { y: state.year, ex: r2((p.hz?.y === state.year ? p.hz.ex : 0) + f.v) };
        break;
      }
      case 'tamper': {
        const a = squadFor(state, f.from).athletes.find((x) => x.id === f.id);
        const name = a ? ` OVER ${a.pos} ${athleteName(a).toUpperCase()}` : '';
        state.news.push({ week: state.week, kind: 'progress', teams: [f.from, u], text: `TAMPERING: ${SCHOOL(f.from)} SAYS ${SCHOOL(u)} WENT AFTER ITS PLAYER${name}` });
        break;
      }
    }
  }
}

// ------------------------------------------------------------ the week

/** A call's storyline: the decision card with its options' lines. */
function toStory(state: SeasonState, kit: Week, sq: Squad, call: Call, nextWeek: number): Storyline {
  const { week, u } = kit;
  const who = (id: string) => {
    const a = sq.athletes.find((x) => x.id === id) ?? prospect(id)?.a ?? (call.star?.id === id ? call.star : undefined);
    return a ? short(a) : 'HE';
  };
  const s: Storyline = {
    opened: week, status: 'open', beats: [],
    id: `call:${call.type}:${state.year}:${week}`, kind: 'call', team: u, title: call.title,
    ...(call.star ? { star: momentPlayer(call.star, call.starTeam ?? u) } : {}),
    ...(call.other ? { other: momentPlayer(call.other, u) } : {}),
    stakes: 'YOUR CALL',
    k: { next: nextWeek },
    decision: {
      prompt: call.prompt, slot: '', week, act: 'call', staff: call.staff,
      options: call.options.map((o) => ({ id: o.id, label: o.label, sub: o.sub, eff: o.eff, fx: fxLines(o.eff, who) })),
    },
  };
  (state.stories ??= []).push(s);
  return s;
}

/** Take a call's option: its effects now, the storyline closed. `staff` marks the staff's pick. */
export function takeCall(state: SeasonState, s: Storyline, id: string, staff = false): void {
  const d = s.decision;
  const o = d?.options.find((x) => x.id === id);
  if (!d || !o) return;
  d.chosen = id;
  applyFx(state, o.eff ?? [], s.k?.next ?? state.week, s.id);
  const text = staff ? `THE STAFF'S CALL: ${o.label}` : `YOU CHOSE: ${o.label}`;
  s.beats.push({ week: d.week, text, tone: 'flat' });
  s.status = 'resolved';
  s.outcome = text;
  s.stakes = '';
}

/** The special groups in order, with each one's salt. */
const SPECIAL: [(c: Ctx) => Call | undefined, string][] = [[attentionCall, 'attcall'], [heismanCall, 'heismancall'], [poachCall, 'poachcall'], [pursuitCall, 'pursuitcall']];

/**
 * The week's call, a week step after the Week Wrap's moments (season/season.ts): last week's unanswered
 * one goes to the staff, then maybe a new one, its card added to the week's moments. Delegated, the
 * staff take theirs at once and no card shows. Nothing here reads the storylines, so they stay display only.
 */
export function callStep(state: SeasonState, week: number): void {
  const u = state.config.userTeamId;
  for (const s of state.stories ?? []) {
    if (s.kind === 'call' && s.status === 'open' && s.decision && s.decision.chosen === undefined && s.decision.week < week) {
      takeCall(state, s, s.decision.staff ?? s.decision.options[0].id, true);
    }
  }
  const ts = (state.teamState[u] ??= {});
  if (state.phase === 'complete' || state.phase === 'offseason') return;
  const g = userGame(state, week);
  const kit: Week = { u, week, g, won: g ? winner(g) === u : false, next: nextGame(state, week) };
  const nextWeek = kit.next?.week ?? 0;
  if (!nextWeek) return;
  // National attention's and rivals circling's decisions first, outside the weekly calls' cap
  // (season/attention.ts, season/poach.ts). One a week at most among them all.
  {
    const sq = squadFor(state, u);
    for (const [make, salt] of SPECIAL) {
      const call = make({ kit, state, sq, ts, rng: seasonRng(state, salt, 'pick', week), nextWeek });
      if (!call) continue;
      const s = toStory(state, kit, sq, call, nextWeek);
      if (state.config.delegate.calls) takeCall(state, s, call.staff, true);
      else (state.moments ??= []).push(decisionMoment(state, week, s));
      return;
    }
  }
  if (week < CALLS.fromWeek) return;
  const mine = (state.stories ?? []).filter((s) => s.kind === 'call' && s.id.split(':')[2] === String(state.year) && !isSpecial(s));
  if (mine.length >= CALLS.max || mine.some((s) => s.opened === week - 1)) return;
  const rng = seasonRng(state, 'call', week);
  if (rng() >= CALLS.rate) return;
  const sq = squadFor(state, u);
  const c: Ctx = { kit, state, sq, ts, rng, nextWeek };
  const cl = (ts.cl ??= {});
  const seen = (type: string) => (state.stories ?? []).filter((s) => s.kind === 'call' && s.id.startsWith(`call:${type}:${state.year}:`)).length;
  const ready = POOL.filter((p) => !(cl[p.type] !== undefined && week - cl[p.type] < CALLS.cool) && seen(p.type) < CALLS.perSeason)
    .map((p) => ({ p, call: p.make(c) }))
    .filter((x): x is { p: (typeof POOL)[number]; call: Call } => !!x.call);
  if (!ready.length) return;
  let r = rng() * ready.reduce((t, x) => t + x.p.w, 0);
  const got = ready.find((x) => (r -= x.p.w) < 0) ?? ready[ready.length - 1];
  cl[got.p.type] = week;
  const s = toStory(state, kit, sq, got.call, nextWeek);
  if (state.config.delegate.calls) takeCall(state, s, got.call.staff, true);
  else (state.moments ??= []).push(decisionMoment(state, week, s));
}

/**
 * Dev: put one of the special groups' calls to the coach now, past its odds and spacing (`game.devCall`).
 * Returns the call's title, or undefined when nothing fits (for the Heisman, his player must be in the race).
 */
export function devCall(state: SeasonState, group: 'poach' | 'pursuit' | 'heisman'): string | undefined {
  const u = state.config.userTeamId;
  const week = state.week > 1 ? state.week - 1 : state.week;
  const g = userGame(state, week);
  const kit: Week = { u, week, g, won: g ? winner(g) === u : false, next: nextGame(state, week) };
  const nextWeek = kit.next?.week ?? 0;
  if (!nextWeek) return undefined;
  const sq = squadFor(state, u);
  const ts = (state.teamState[u] ??= {});
  const c: Ctx = { kit, state, sq, ts, rng: () => 0, nextWeek };
  const call = group === 'heisman'
    ? heismanCall(c)
    : group === 'poach'
      ? POACH_POOL.map((x) => x.make(c)).find((x) => !!x)
      : (() => {
        const fit = pursuitFit(state);
        if (!fit) return undefined;
        delete ts.eye;
        return pursuitCall({ ...c, kit: { ...kit, week: Math.max(POACH.pursueFrom, Math.min(POACH.pursueTo, week)) } });
      })();
  if (!call) return undefined;
  const s = toStory(state, kit, sq, call, nextWeek);
  (state.moments ??= []).push(decisionMoment(state, week, s));
  return call.title;
}

/** Clear a call's season marks at the new season (season/season.ts carries `cn` with a fade). */
export function fadeCalls(cn: TeamState['cn']): TeamState['cn'] | undefined {
  if (!cn) return undefined;
  const out: NonNullable<TeamState['cn']> = {};
  for (const [k, v] of Object.entries(cn) as [keyof typeof out, number][]) {
    const x = r2(v * CALLS.fade);
    if (Math.abs(x) >= 0.01) out[k] = x;
  }
  return Object.keys(out).length ? out : undefined;
}
