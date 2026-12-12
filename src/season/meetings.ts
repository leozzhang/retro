import type { Athlete } from '../data/athletes';
import { athleteName, healthy, starters } from '../data/depth';
import { overall, type Position } from '../data/positions';
import { clamp, type Rng } from '../engine/math';
import { groupOf } from './emphasis';
import { moraleOf, temperament } from './morale';
import type { CoachPromise, CoachWord, MeetingAsk, Progress, PromiseKind, PortalReason, SeasonState, TeamState } from './types';
import { seasonRng, squadFor } from './world';

/**
 * Player meetings and the coach's word (docs/MEETINGS.md). The user's players come to him: before the
 * portal opens (the leaving list), before the draft (the declare watch), and in season at his door after
 * the Week Wrap. Each wants something (`askFor`); the coach can promise it, promise something else, be
 * straight with him, or send him away.
 *
 * Promises are never quotas. Each is judged at season's end over the whole stretch, with latitude: KEPT,
 * BENT or BROKEN (`judge`). A start or snaps by his starts and games; a development focus by his
 * group's emphasis weeks (practice, nothing on the field); a spotlight by the SID's award campaign (kept
 * by making it, one at a time); throwing or running more by the team's season pass share against where it
 * stood. A bent promise in a winning season is forgiven by a team-first player.
 *
 * The coach's word (`SeasonState.word`, credibility 0..1, starting at `MEETINGS.cred.start`) moves with
 * what he does: kept and honest up, bent and broken down. It makes his promises count for more
 * (`believe`), and recruits (their COACH want) and transfers hear about it. It follows him from job to job.
 * CPU staffs hold no word: they keep the portal's old promises only, so the league's numbers don't move.
 *
 * Tuning (`MEETINGS`):
 * - `cap`: open meeting promises at once; `hold`: the portal entry logit a full-value promise takes off
 *   (times `believe`), `declareHold` the draft's; `talkBonus`: a straight talk's odds against reasons a
 *   promise can't fix (home, his coach left, the room);
 * - `value`: what each promise is worth to him, by why he's thinking of leaving;
 * - `cred`: the word's start and its moves; `honestCap` a season from straight talk; `credRecruit` and
 *   `credPortal`: what the word adds to the user's school in recruiting (COACH factor) and the portal (appeal);
 * - `judge`: the bars. A start: starts over games, KEPT at `start`, BENT at `startBent`; snaps: games
 *   played over games, or starts at `snapsStart`; develop: emphasis games, scaled to the stretch; throw or
 *   run: the pass share's move from its base, KEPT at `scheme`, BENT at `schemeBent`;
 * - `morale`: what each outcome does to him; `promised`: the lift of a promise made in season;
 *   `brushed`: sent away; `release`: a promise taken back honestly; `honest`: straight talk's sting for a
 *   proud man (times pride - 1); what he still expects after it is `MORALE.straight` (season/morale.ts);
 * - in season: `ask` (a weekly logit per player: `base`, `mood` per point of morale under `unhappyAt`, `fresh` a
 *   blue-chip freshman, `star` a top starter), at most `perWeek`, each player once every `cooldown` weeks,
 *   from `fromWeek`; a check-in comes when a promise is slipping (`status`), after `checkGames` games.
 * - `campaign`: a spotlight's award score multiplier (season/awards.ts).
 */
export const MEETINGS = {
  cap: 3,
  hold: 2.5,
  declareHold: 1.8,
  talkBonus: 0.12,
  value: {
    buried: { start: 1, snaps: 0.65, develop: 0.4, spotlight: 0.2, throw: 0.25, run: 0.25 },
    develop: { start: 0.55, snaps: 0.35, develop: 1, spotlight: 0.3, throw: 0.3, run: 0.3 },
    contender: { start: 0.3, snaps: 0.2, develop: 0.3, spotlight: 0.6, throw: 0.55, run: 0.55 },
    home: { start: 0.25, snaps: 0.2, develop: 0.2, spotlight: 0.2, throw: 0.2, run: 0.2 },
    morale: { start: 0.5, snaps: 0.4, develop: 0.4, spotlight: 0.35, throw: 0.35, run: 0.35 },
    coach: { start: 0.35, snaps: 0.25, develop: 0.45, spotlight: 0.3, throw: 0.3, run: 0.3 },
    draft: { start: 0.9, snaps: 0.4, develop: 0.75, spotlight: 1, throw: 0.8, run: 0.8 },
    door: { start: 1, snaps: 1, develop: 1, spotlight: 1, throw: 1, run: 1 },
  } as Record<PortalReason | 'draft' | 'door', Record<PromiseKind, number>>,
  cred: { start: 0.5, kept: 0.05, bent: -0.015, broken: -0.1, honest: 0.01, release: -0.02 },
  honestCap: 0.03,
  credRecruit: 0.4,
  credPortal: 0.1,
  judge: { start: 0.6, startBent: 0.4, snaps: 0.6, snapsBent: 0.35, snapsStart: 0.2, develop: 6, developBent: 3, scheme: 0.03, schemeBent: -0.01, forgive: 0.67 },
  morale: { kept: 0.15, bent: -0.1, broken: -0.4 },
  promised: 0.15,
  brushed: -0.08,
  release: -0.15,
  honest: -0.1,
  ask: { base: -6.5, mood: 10, fresh: 1.2, star: 0.8, unhappyAt: -0.15 },
  perWeek: 2,
  cooldown: 4,
  fromWeek: 3,
  checkGames: 3,
  campaign: 0.12,
};

export const PROMISE_LABEL: Record<PromiseKind, string> = {
  start: 'A STARTING JOB',
  snaps: 'MORE SNAPS',
  develop: 'WORK ON HIS GAME',
  spotlight: 'AN AWARD CAMPAIGN',
  throw: 'THROW IT MORE',
  run: 'RUN IT MORE',
};

/** The promise in a word, for the card's buttons. */
export const PROMISE_SHORT: Record<PromiseKind, string> = {
  start: 'START', snaps: 'SNAPS', develop: 'DEVELOP', spotlight: 'SPOTLIGHT', throw: 'THROW MORE', run: 'RUN MORE',
};

export type Outcome = 'kept' | 'bent' | 'broken';

// ------------------------------------------------------------------ the coach's word

/** The user's word, made if he has none yet. */
export function wordOf(state: SeasonState): CoachWord {
  return (state.word ??= { cred: MEETINGS.cred.start, kept: 0, bent: 0, broken: 0, honest: 0 });
}

/** Credibility now (the start before anything's on record). */
export const credOf = (state: SeasonState): number => state.word?.cred ?? MEETINGS.cred.start;

/** How much his promises count: 1 at the start, more for a man of his word, less for one who isn't. */
export const believe = (state: SeasonState): number => 0.5 + credOf(state);

function moveCred(state: SeasonState, d: number): void {
  const w = wordOf(state);
  w.cred = Math.round(clamp(w.cred + d, 0, 1) * 1000) / 1000;
}

/** Credibility for straight talk, at most `honestCap` a season. */
function honestCred(state: SeasonState): void {
  const w = wordOf(state);
  if (w.hy !== state.year) {
    w.hy = state.year;
    w.hg = 0;
  }
  const d = Math.min(MEETINGS.cred.honest, MEETINGS.honestCap - (w.hg ?? 0));
  w.honest++;
  if (d <= 0) return;
  w.hg = (w.hg ?? 0) + d;
  moveCred(state, d);
}

/** The word as recruits and players say it. */
export function wordLabel(cred: number): string {
  return cred >= 0.75 ? 'HIS WORD IS GOLD' : cred >= 0.6 ? 'KEEPS HIS WORD' : cred > 0.4 ? 'UNPROVEN' : cred > 0.25 ? 'SHAKY' : 'NOBODY BELIEVES HIM';
}

/** What the word adds to the user's school in recruiting's COACH factor (CPU schools: nothing). */
export function credRecruit(state: SeasonState, team: string): number {
  return team === state.config.userTeamId ? MEETINGS.credRecruit * (credOf(state) - MEETINGS.cred.start) : 0;
}

/** What the word adds to the user's school's appeal in the portal (CPU schools: nothing). */
export function credPortal(state: SeasonState, team: string): number {
  return team === state.config.userTeamId ? MEETINGS.credPortal * (credOf(state) - MEETINGS.cred.start) : 0;
}

// ------------------------------------------------------------------ promises

/** The user's open meeting promises (made in meetings, not yet judged). */
export function openPromises(state: SeasonState): { id: string; pr: CoachPromise }[] {
  const ts = state.teamState[state.config.userTeamId];
  return Object.entries(ts?.progress ?? {})
    .filter(([, p]) => p.pr?.m && p.pr.to === state.config.userTeamId && p.pr.year >= state.year)
    .map(([id, p]) => ({ id, pr: p.pr! }));
}

/** Why a promise can't be made now, or nothing. */
export function promiseBlock(state: SeasonState, id: string, kind: PromiseKind): string | undefined {
  const open = openPromises(state).filter((o) => o.id !== id);
  if (open.length >= MEETINGS.cap) return `${MEETINGS.cap} PROMISES OPEN: KEEP THOSE FIRST`;
  if (kind === 'spotlight' && open.some((o) => o.pr.kind === 'spotlight')) return 'ONE AWARD CAMPAIGN AT A TIME';
  if (kind === 'throw' && open.some((o) => o.pr.kind === 'run')) return 'YOU PROMISED TO RUN IT MORE';
  if (kind === 'run' && open.some((o) => o.pr.kind === 'throw')) return 'YOU PROMISED TO THROW IT MORE';
  const p = state.teamState[state.config.userTeamId]?.progress?.[id];
  if (p?.pr?.m && p.pr.year >= state.year) return 'HE ALREADY HAS YOUR WORD';
  return undefined;
}

/** The team's share of its yards through the air this season (from week `from`), or undefined before a game. */
export function passShare(state: SeasonState, team: string, from = 0): number | undefined {
  let pass = 0;
  let rush = 0;
  for (const g of state.games) {
    if (!g.result || g.week < from) continue;
    const line = g.home === team ? g.result.box.home : g.away === team ? g.result.box.away : undefined;
    if (!line) continue;
    pass += line.passYds;
    rush += line.rushYds;
  }
  return pass + rush > 0 ? pass / (pass + rush) : undefined;
}

/** The share the offense leaned at last season (for a promise made in the offseason), from the season record. */
function lastShare(state: SeasonState, team: string): number {
  return passShare(state, team) ?? 0.55;
}

/**
 * Make a meeting promise. In the offseason (the leaving list, the declare watch) it's for next season;
 * in season, for the rest of this one, from where things stand now.
 */
export function makePromise(state: SeasonState, id: string, kind: PromiseKind): void {
  const team = state.config.userTeamId;
  const ts = (state.teamState[team] ??= {});
  const p = ((ts.progress ??= {})[id] ??= { xp: 0, lvl: 0, d: {} });
  const inSeason = state.phase === 'regular';
  const pr: CoachPromise = { kind, year: inSeason ? state.year : state.year + 1, to: team, m: 1 };
  if (inSeason) {
    pr.wk = state.week;
    pr.gs0 = p.gs ?? 0;
    pr.pg0 = p.gp ?? 0;
    pr.tg0 = ts.gp ?? 0;
    const a = squadFor(state, team).athletes.find((x) => x.id === id);
    if (a) pr.eg0 = ts.eg?.[groupOf(a.pos)] ?? 0;
  }
  if (kind === 'throw' || kind === 'run') pr.base = Math.round(lastShare(state, team) * 1000) / 1000;
  p.pr = pr;
}

/** Where a promise stands against its bars so far: a number, 1 at the KEPT bar, 0 at the BENT one. */
function progressOf(state: SeasonState, ts: TeamState, id: string, p: Progress, pr: CoachPromise, a: Athlete | undefined): number | undefined {
  const J = MEETINGS.judge;
  const tg = (ts.gp ?? 0) - (pr.tg0 ?? 0);
  if (pr.kind === 'spotlight') return 1;
  if (pr.kind === 'throw' || pr.kind === 'run') {
    const share = passShare(state, pr.to, pr.wk ?? 0);
    if (share === undefined || pr.base === undefined) return undefined;
    const move = (share - pr.base) * (pr.kind === 'throw' ? 1 : -1);
    return (move - J.schemeBent) / (J.scheme - J.schemeBent);
  }
  if (tg <= 0) return undefined;
  if (pr.kind === 'develop') {
    const eg = (a ? ts.eg?.[groupOf(a.pos)] ?? 0 : 0) - (pr.eg0 ?? 0);
    // Scaled to the stretch: a full season's bars over the games it covers.
    const span = Math.max(1, (ts.gp ?? 0) - (pr.tg0 ?? 0));
    const per = eg / span;
    return (per * 12 - J.developBent) / (J.develop - J.developBent);
  }
  const gs = ((p.gs ?? 0) - (pr.gs0 ?? 0)) / tg;
  if (pr.kind === 'start') return (gs - J.startBent) / (J.start - J.startBent);
  const gp = ((p.gp ?? 0) - (pr.pg0 ?? 0)) / tg;
  if (gs >= J.snapsStart) return 1;
  return (gp - J.snapsBent) / (J.snaps - J.snapsBent);
}

/** A promise's result at season's end. */
export function outcomeOf(state: SeasonState, ts: TeamState, id: string, p: Progress, pr: CoachPromise, a?: Athlete): Outcome {
  const x = progressOf(state, ts, id, p, pr, a);
  if (x === undefined) return pr.kind === 'start' || pr.kind === 'snaps' ? 'broken' : 'kept';
  return x >= 1 ? 'kept' : x >= 0 ? 'bent' : 'broken';
}

export type PromiseStatus = 'ON TRACK' | 'ANTSY' | 'SLIPPING';

/** How an open promise looks so far this season (none before it's had `checkGames` games, or for next season's). */
export function promiseStatus(state: SeasonState, id: string): PromiseStatus | undefined {
  const team = state.config.userTeamId;
  const ts = state.teamState[team];
  const p = ts?.progress?.[id];
  const pr = p?.pr;
  if (!ts || !p || !pr || !pr.m || pr.year !== state.year || pr.to !== team) return undefined;
  if ((ts.gp ?? 0) - (pr.tg0 ?? 0) < MEETINGS.checkGames && pr.kind !== 'spotlight') return undefined;
  const a = squadFor(state, team).athletes.find((x) => x.id === id);
  const x = progressOf(state, ts, id, p, pr, a);
  if (x === undefined) return undefined;
  return x >= 1 ? 'ON TRACK' : x >= 0 ? 'ANTSY' : 'SLIPPING';
}

/**
 * Judge the season's promises as the offseason opens. Meeting promises (the user's) are KEPT, BENT or
 * BROKEN, move his morale and the coach's word; a bent one in a winning season is forgiven by a team-first
 * player. Returns the counts, and each judged promise for the news.
 */
export function judgeMeetingPromises(state: SeasonState): { kept: number; bent: number; broken: number; list: { id: string; kind: PromiseKind; out: Outcome }[] } {
  const team = state.config.userTeamId;
  const ts = state.teamState[team];
  const out = { kept: 0, bent: 0, broken: 0, list: [] as { id: string; kind: PromiseKind; out: Outcome }[] };
  if (!ts) return out;
  const squad = squadFor(state, team);
  const byId = new Map(squad.athletes.map((a) => [a.id, a]));
  const games = state.games.filter((g) => g.result && (g.home === team || g.away === team));
  const wins = games.filter((g) => (g.home === team ? g.result!.home > g.result!.away : g.result!.away > g.result!.home)).length;
  const winPct = games.length ? wins / games.length : 0;
  for (const [id, p] of Object.entries(ts.progress ?? {})) {
    const pr = p.pr;
    if (!pr?.m || pr.year !== state.year) continue;
    delete p.pr;
    if (pr.to !== team) continue;
    const a = byId.get(id);
    let o = outcomeOf(state, ts, id, p, pr, a);
    out[o]++;
    out.list.push({ id, kind: pr.kind, out: o });
    moveCred(state, MEETINGS.cred[o]);
    const w = wordOf(state);
    w[o]++;
    // Winning covers sins: a team-first player forgives a bent promise in a winning season.
    if (o === 'bent' && winPct >= MEETINGS.judge.forgive && temperament({ id }).team >= 1) o = 'kept';
    const m = moraleOf(ts, { id }) + MEETINGS.morale[o];
    (ts.mo ??= {})[id] = Math.round(clamp(m, -1, 1) * 1000) / 1000;
    if (o === 'broken') p.pb = state.year;
  }
  return out;
}

/** Take a promise back, face to face: it stings him, but costs the word less than breaking it. */
export function releasePromise(state: SeasonState, id: string): boolean {
  const ts = state.teamState[state.config.userTeamId];
  const p = ts?.progress?.[id];
  if (!p?.pr?.m) return false;
  delete p.pr;
  p.me = MEETINGS.release * temperament({ id }).pride;
  p.mk = 'released';
  moveCred(state, MEETINGS.cred.release);
  wordOf(state).honest++;
  return true;
}

/** The spotlight this season, if the user promised one: the player the SID campaigns for. */
export function spotlightOf(state: SeasonState): string | undefined {
  return openPromises(state).find((o) => o.pr.kind === 'spotlight' && o.pr.year === state.year)?.id;
}

// ------------------------------------------------------------------ what he wants

const THROWERS: Position[] = ['QB', 'WR', 'TE'];
const RUNNERS: Position[] = ['HB', 'FB', 'OT', 'OG', 'C'];

/** The promises that make sense for him. */
export function chipsFor(a: Pick<Athlete, 'pos'>): PromiseKind[] {
  const out: PromiseKind[] = ['start', 'snaps', 'develop', 'spotlight'];
  if (THROWERS.includes(a.pos)) out.push('throw');
  if (RUNNERS.includes(a.pos)) out.push('run');
  return out;
}

/** What a promise is worth to him, 0..1, by why he's at the door. */
export function promiseValue(why: PortalReason | 'draft' | 'door', kind: PromiseKind, ask: PromiseKind): number {
  if (kind === ask) return 1;
  return Math.min(0.95, MEETINGS.value[why][kind]);
}

/**
 * The promise he asks for. A starter doesn't ask for a start; a player thinking about the draft wants
 * his stock (the spotlight, the offense through him, his game); a buried one wants the job or snaps.
 */
export function askFor(a: Athlete, why: PortalReason | 'draft' | 'door', starting: boolean, close: boolean): PromiseKind {
  const chips = chipsFor(a).filter((k) => !(starting && (k === 'start' || k === 'snaps')));
  const t = temperament(a);
  const featured: PromiseKind = THROWERS.includes(a.pos) ? 'throw' : (a.pos === 'HB' || a.pos === 'FB') ? 'run' : 'spotlight';
  let want: PromiseKind;
  if (why === 'draft') want = starting ? (overall(a.r, a.pos) >= 80 ? 'spotlight' : featured) : 'start';
  else if (!starting) want = why === 'develop' || ((a.year === 'FR' || a.year === 'SO') && !close) ? 'develop' : close || t.pride > 1.15 ? 'start' : 'snaps';
  else if (why === 'develop') want = 'develop';
  else want = t.pride > 1.1 ? 'spotlight' : featured;
  return chips.includes(want) ? want : chips[0];
}

// ------------------------------------------------------------------ the open door, in season

/** A player at the door this week: unhappy with his role, a blue-chip freshman, a proud top starter. */
function askOdds(a: Athlete, mood: number, starting: boolean, top: boolean): number {
  const A = MEETINGS.ask;
  let x = A.base + A.mood * Math.max(0, A.unhappyAt - mood);
  if (!starting && (a.year === 'FR') && a.stars >= 4) x += A.fresh;
  if (starting && top && temperament(a).pride > 1.1) x += A.star;
  return 1 / (1 + Math.exp(-x));
}

/**
 * The week's door (season/season.ts, after morale): the user's unanswered asks from last week are the
 * staff's ("earn it"), then players may come: a check-in when a promise is slipping, or an ask.
 */
export function meetingWeek(state: SeasonState, week: number): void {
  const team = state.config.userTeamId;
  const ts = state.teamState[team];
  if (ts?.mtg?.length) delete ts.mtg;
  if (!ts || state.phase !== 'regular' || week < MEETINGS.fromWeek || state.config.delegate.meetings) return;
  const squad = squadFor(state, team);
  const asks: MeetingAsk[] = [];
  const prog = (ts.progress ??= {});
  const stamp = state.year * 100 + week;
  // Check-ins first: a promise that's slipping.
  for (const o of openPromises(state)) {
    if (asks.length >= MEETINGS.perWeek) break;
    const p = prog[o.id];
    if (promiseStatus(state, o.id) !== 'SLIPPING' || (p.mq && stamp - p.mq < MEETINGS.cooldown)) continue;
    p.mq = stamp;
    asks.push({ id: o.id, kind: o.pr.kind, check: 1 });
  }
  const rng: Rng = seasonRng(state, 'door', team, week);
  const lineup = starters(squad);
  const onField = new Set(Object.values(lineup).map((a) => a.id));
  const ovrs = Object.values(lineup).map((a) => overall(a.r, a.pos)).sort((x, y) => y - x);
  const topBar = ovrs[Math.min(4, ovrs.length - 1)] ?? 99;
  const weakest = weakestStarters(lineup);
  const cands: { a: Athlete; x: number }[] = [];
  for (const a of squad.athletes) {
    const roll = rng();
    const p = prog[a.id];
    if (!healthy(a) || (p?.mq && stamp - p.mq < MEETINGS.cooldown) || (p?.pr?.m && p.pr.year >= state.year)) continue;
    const starting = onField.has(a.id);
    const odds = askOdds(a, moraleOf(ts, a), starting, overall(a.r, a.pos) >= topBar);
    if (roll < odds) cands.push({ a, x: roll / odds });
  }
  cands.sort((x, y) => x.x - y.x);
  for (const { a } of cands) {
    if (asks.length >= MEETINGS.perWeek) break;
    const starting = onField.has(a.id);
    const close = !starting && overall(a.r, a.pos) >= (weakest.get(a.pos) ?? 99) - 2;
    (prog[a.id] ??= { xp: 0, lvl: 0, d: {} }).mq = stamp;
    asks.push({ id: a.id, kind: askFor(a, 'door', starting, close) });
  }
  if (asks.length) ts.mtg = asks;
}

function weakestStarters(lineup: Record<string, Athlete>): Map<Position, number> {
  const out = new Map<Position, number>();
  for (const a of Object.values(lineup)) out.set(a.pos, Math.min(out.get(a.pos) ?? 99, overall(a.r, a.pos)));
  return out;
}

/** The user's players at the door now. */
export function pendingMeetings(state: SeasonState): MeetingAsk[] {
  return state.teamState[state.config.userTeamId]?.mtg ?? [];
}

export type DoorAnswer = 'promise' | 'straight' | 'later' | 'keep' | 'release';

/**
 * The coach answers one at the door. PROMISE: his ask, judged at season's end, and a lift now. STRAIGHT:
 * an honest talk; he expects less of a role this season (a proud man takes it hard), and the word grows a
 * little. LATER: sent away, it stings. A check-in: KEEP (he waits and sees) or RELEASE the promise.
 */
export function answerMeeting(state: SeasonState, ask: MeetingAsk, ans: DoorAnswer): string {
  const team = state.config.userTeamId;
  const ts = (state.teamState[team] ??= {});
  const p = ((ts.progress ??= {})[ask.id] ??= { xp: 0, lvl: 0, d: {} });
  const a = squadFor(state, team).athletes.find((x) => x.id === ask.id);
  const name = a ? athleteName(a).toUpperCase() : 'HE';
  const t = temperament({ id: ask.id });
  ts.mtg = (ts.mtg ?? []).filter((x) => x.id !== ask.id);
  if (!ts.mtg.length) delete ts.mtg;
  if (ask.check) {
    if (ans === 'release') {
      releasePromise(state, ask.id);
      return `${name}: YOU TOOK IT BACK. IT STINGS, BUT HE HEARD IT FROM YOU`;
    }
    return `${name}: HE'LL WAIT AND SEE`;
  }
  if (ans === 'promise') {
    const block = promiseBlock(state, ask.id, ask.kind);
    if (block) return block;
    makePromise(state, ask.id, ask.kind);
    p.me = MEETINGS.promised;
    p.mk = 'promised';
    return `${name}: YOU PROMISED ${PROMISE_LABEL[ask.kind]}. KEEP IT`;
  }
  if (ans === 'straight') {
    p.hx = state.year;
    p.me = MEETINGS.honest * Math.max(0, t.pride - 1) * 2;
    if (!p.me) delete p.me;
    else p.mk = 'brushed';
    honestCred(state);
    return `${name}: YOU WERE STRAIGHT WITH HIM. HE KNOWS WHERE HE STANDS`;
  }
  p.me = MEETINGS.brushed * t.pride;
  p.mk = 'brushed';
  return `${name}: NOT NOW. HE WALKS OUT QUIET`;
}

// ------------------------------------------------------------------ retention: the leaving list and the declare watch

/** A straight talk in the offseason (the leaving list, the declare watch): the word grows a little. */
export function offseasonHonest(state: SeasonState): void {
  honestCred(state);
}

/**
 * What a player on the leaving list or the declare watch asks for, and the best other promise for him
 * (the counter): from where he stands on the chart now and why he's thinking of going.
 */
export function retentionAsk(state: SeasonState, id: string, why: PortalReason | 'draft'): { ask: PromiseKind; alt: PromiseKind } | undefined {
  const squad = squadFor(state, state.config.userTeamId);
  const a = squad.athletes.find((x) => x.id === id);
  if (!a) return undefined;
  const lineup = starters(squad);
  const starting = Object.values(lineup).some((x) => x.id === id);
  const close = !starting && overall(a.r, a.pos) >= (weakestStarters(lineup).get(a.pos) ?? 99) - 2;
  const ask = askFor(a, why, starting, close);
  const others = chipsFor(a).filter((k) => k !== ask && !(starting && (k === 'start' || k === 'snaps')));
  const alt = others.sort((x, y) => MEETINGS.value[why][y] - MEETINGS.value[why][x])[0] ?? ask;
  return { ask, alt };
}

/**
 * The logit a retention promise takes off his leaving: `hold` (the draft's `declareHold`) times what the
 * promise is worth to him and how much the coach's word is believed.
 */
export function retentionHold(state: SeasonState, why: PortalReason | 'draft', kind: PromiseKind, ask: PromiseKind): number {
  return (why === 'draft' ? MEETINGS.declareHold : MEETINGS.hold) * promiseValue(why, kind, ask) * believe(state);
}
