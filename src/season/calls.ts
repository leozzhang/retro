import type { Athlete } from '../data/athletes';
import { athleteName, healthy, HEALTH, starters, type Squad } from '../data/depth';
import { askFor, makePromise, PROMISE_LABEL } from './meetings';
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

type Opt = { id: string; label: string; sub: string; eff: CallFx[] };

/** A call ready to put to the coach. */
interface Call {
  type: string;
  title: string;
  prompt: string;
  star?: Athlete;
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
      { id: 'counter', label: 'OFFER EXTRA WORK INSTEAD', sub: 'THE POSITION COACH BUILDS PRACTICE AROUND HIS GAME.', eff: [{ k: 'promise', id: a.id, kind: 'develop' }, { k: 'mood', id: a.id, v: -CALLS.mood.little }] },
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

const ATT_POOL: { type: string; make: (c: Ctx, a: Athlete) => Call | undefined }[] = [
  { type: 'attMedia', make: attMedia },
  { type: 'attCalls', make: attCalling },
  { type: 'attDemand', make: attDemand },
  { type: 'attCampaign', make: attCampaign },
];

/** Every national-attention call type's id. */
export const ATT_CALL_TYPES = ATT_POOL.map((p) => p.type);

const isAttCall = (s: Storyline) => ATT_CALL_TYPES.includes(s.id.split(':')[1]);

/** This week's national-attention call for the user's player, if one comes (`ATT_CALLS`). */
function attentionCall(c: Ctx): Call | undefined {
  const { state, ts, sq, kit } = c;
  const id = ts.att?.y === state.year ? ts.att.id : undefined;
  const p = id ? ts.progress?.[id] : undefined;
  if (!id || !p?.att || p.att.y !== state.year || p.att.f) return undefined;
  const a = sq.athletes.find((x) => x.id === id);
  if (!a || !healthy(a)) return undefined;
  const mine = (state.stories ?? []).filter((s) => s.kind === 'call' && s.id.split(':')[2] === String(state.year) && isAttCall(s));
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
    }
  }
}

// ------------------------------------------------------------ the week

/** A call's storyline: the decision card with its options' lines. */
function toStory(state: SeasonState, kit: Week, sq: Squad, call: Call, nextWeek: number): Storyline {
  const { week, u } = kit;
  const who = (id: string) => {
    const a = sq.athletes.find((x) => x.id === id);
    return a ? short(a) : 'HE';
  };
  const s: Storyline = {
    opened: week, status: 'open', beats: [],
    id: `call:${call.type}:${state.year}:${week}`, kind: 'call', team: u, title: call.title,
    ...(call.star ? { star: momentPlayer(call.star, u) } : {}),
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
  // National attention's decisions first, outside the weekly calls' cap (season/attention.ts).
  {
    const sq = squadFor(state, u);
    const att = attentionCall({ kit, state, sq, ts, rng: seasonRng(state, 'attcall', 'pick', week), nextWeek });
    if (att) {
      const s = toStory(state, kit, sq, att, nextWeek);
      if (state.config.delegate.calls) takeCall(state, s, att.staff, true);
      else (state.moments ??= []).push(decisionMoment(state, week, s));
      return;
    }
  }
  if (week < CALLS.fromWeek) return;
  const mine = (state.stories ?? []).filter((s) => s.kind === 'call' && s.id.split(':')[2] === String(state.year) && !isAttCall(s));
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
