import { projectsOf, toggleProject } from './projects';
import type { Athlete } from '../data/athletes';
import { athleteName, healthy, starters, type Squad } from '../data/depth';
import { overall, type Position } from '../data/positions';
import { teamById } from '../data/teams';
import { clamp, type Rng } from '../engine/math';
import { START_SLOTS } from './confidence';
import { groupOf } from './emphasis';
import { momentPlayer } from './moments';
import { moraleOf, temperament, temperamentLabel } from './morale';
import { LEVEL_XP } from './progression';
import type { CoachPromise, CoachWord, MeetingAsk, Progress, PromiseKind, PortalReason, SeasonState, Storyline, TeamState } from './types';
import { seasonRng, squadFor } from './world';

/**
 * Player meetings and the coach's word (docs/MEETINGS.md). Players who matter come to the user: at camp
 * before the first game, at his door after the Week Wrap early in the season, before the portal opens (the
 * leaving list) and before the draft (the declare watch). Each wants something (`askFor`). The coach can
 * promise it, be honest with him (no promise), or send him away.
 *
 * A promise has terms in numbers (`termsFor`): start him in N of the next M games, play him in N, give his
 * group N practice emphasis weeks, run his award campaign, or move the team's pass share. It's judged once
 * at season's end: KEPT, BENT or BROKEN (`judgeMeetingPromises`). Kept promises pay off by kind (`payoff`);
 * broken ones hurt (`broken`): his mood drops and stays low, he's likely to leave, and the coach's word drops.
 * Each open promise is a storyline with its progress (`syncPromiseStories`).
 *
 * The coach's word (`SeasonState.word`, credibility 0..1) moves with what he does. It makes his promises hold
 * players harder (`believe`), and recruits and transfers hear about it. CPU staffs hold no word.
 *
 * Tuning (`MEETINGS`):
 * - `cap`: open promises at once; `hold`/`declareHold`: the portal or draft logit a full-value promise takes
 *   off (times `believe`); `value`: what each promise is worth to him, by why he's thinking of leaving;
 * - `cred`: the word's start and moves; `honestCap` a season from honest talk; `credRecruit`/`credPortal`;
 * - `terms`: the share of the stretch's games a promise needs (`need`) and bends at (`bent`), by kind;
 *   `scheme`/`schemeBent`: the pass share's move; `forgive`: the win share that forgives a bent promise;
 *   `seasonGames`: the stretch of a promise made in the offseason;
 * - `payoff`: what a kept promise gives (`onTrack` XP while on track, `conf`, `loyal` logit, `snapsXp` levels,
 *   `pot` potential, `spotMood`, `showcase` (the NFL factor for his group's recruits), `group` mood and
 *   confidence); `broken`: `mood`, the grudge cap `grudge` (through week `grudgeWeeks` next season), `conf`,
 *   the portal `portal` and draft `declare` logits, a leader's `room` hit;
 * - `morale`: kept/bent at judging; `promised`/`brushed`/`release`/`honest`: the moves at the door;
 * - the door: `ask` (a weekly logit for players who matter: `base`, `mood` per point under `unhappyAt`,
 *   `proud` a proud starter, `upside` a backup on the cusp or a buried high-upside player), at most
 *   `perWeek`, each player once every `cooldown` weeks, new asks from `fromWeek` to `untilWeek`, START/SNAPS
 *   and a benched starter through `roleWeek`; `camp` asks at the opener; `cusp` and `upsideOver`: who matters;
 * - `campaign`: a spotlight's award score multiplier (season/awards.ts).
 */
export const MEETINGS = {
  cap: 3,
  hold: 2.5,
  declareHold: 1.8,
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
  terms: {
    start: { need: 0.6, bent: 0.4 },
    snaps: { need: 0.6, bent: 0.35, starts: 2 },
    develop: { need: 0.5, bent: 0.25 },
  },
  scheme: 0.03,
  schemeBent: -0.01,
  forgive: 0.67,
  seasonGames: 12,
  payoff: { onTrack: 1.1, conf: 0.3, loyal: { start: 3, snaps: 1.5 }, snapsXp: 0.5, pot: 3, spotMood: 0.3, showcase: 0.25, group: 0.15 },
  broken: { mood: -0.5, grudge: -0.2, grudgeWeeks: 4, conf: -0.2, portal: 2.5, declare: 1.5, room: -0.05 },
  morale: { kept: 0.15, bent: -0.1 },
  promised: 0.15,
  brushed: -0.08,
  release: -0.15,
  honest: -0.1,
  ask: { base: -4, mood: 9, unhappyAt: -0.1, proud: 1, upside: 1 },
  perWeek: 2,
  cooldown: 4,
  fromWeek: 1,
  untilWeek: 4,
  roleWeek: 6,
  camp: { max: 3, base: -1.5 },
  cusp: 3,
  upsideOver: 3,
  campaign: 0.12,
};

export const PROMISE_LABEL: Record<PromiseKind, string> = {
  start: 'A STARTING JOB',
  snaps: 'MORE PLAYING TIME',
  develop: 'A SPOT AS A PROJECT',
  spotlight: 'AN AWARD CAMPAIGN',
  throw: 'A PASS-FIRST OFFENSE',
  run: 'A RUN-FIRST OFFENSE',
};

/** A promise storyline's title. */
const PROMISED: Record<PromiseKind, string> = {
  start: 'PROMISED A START', snaps: 'PROMISED MORE SNAPS', develop: 'PROMISED A PROJECT', spotlight: 'PROMISED A CAMPAIGN',
  throw: 'PROMISED MORE PASSING', run: 'PROMISED MORE RUNNING',
};

/** The promise in a word, for buttons. */
export const PROMISE_SHORT: Record<PromiseKind, string> = {
  start: 'START', snaps: 'SNAPS', develop: 'PROJECT', spotlight: 'SPOTLIGHT', throw: 'THROW MORE', run: 'RUN MORE',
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

/** Move the coach's credibility by `d` (kept in 0..1). */
export function moveCred(state: SeasonState, d: number): void {
  const w = wordOf(state);
  w.cred = Math.round(clamp(w.cred + d, 0, 1) * 1000) / 1000;
}

/** Credibility for honest talk, at most `honestCap` a season. */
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

/** The word as players and recruits say it. */
export function wordLabel(cred: number): string {
  return cred >= 0.75 ? 'TRUSTED' : cred >= 0.6 ? 'KEEPS HIS WORD' : cred > 0.4 ? 'NO TRACK RECORD' : cred > 0.25 ? 'DOUBTED' : 'NOT TRUSTED';
}

/** What the word adds to the user's school in recruiting's COACH factor (CPU schools: nothing). */
export function credRecruit(state: SeasonState, team: string): number {
  return team === state.config.userTeamId ? MEETINGS.credRecruit * (credOf(state) - MEETINGS.cred.start) : 0;
}

/** What the word adds to the user's school's appeal in the portal (CPU schools: nothing). */
export function credPortal(state: SeasonState, team: string): number {
  return team === state.config.userTeamId ? MEETINGS.credPortal * (credOf(state) - MEETINGS.cred.start) : 0;
}

// ------------------------------------------------------------------ who matters

/** Each position's weakest healthy starter (in a starting slot): his overall and name. */
function weakestStarters(squad: Squad): Map<Position, { ovr: number; name: string; id: string }> {
  const out = new Map<Position, { ovr: number; name: string; id: string }>();
  for (const [slot, a] of Object.entries(starters(squad))) {
    if (!START_SLOTS.includes(slot)) continue;
    const o = overall(a.r, a.pos);
    if (o < (out.get(a.pos)?.ovr ?? 999)) out.set(a.pos, { ovr: o, name: shortOf(a), id: a.id });
  }
  return out;
}

const shortOf = (a: Athlete) => `${a.first[0]}. ${a.last}`.toUpperCase();

export interface Stake {
  kind: 'starter' | 'cusp' | 'upside';
  /** Why he matters, as the card says it. */
  why: string;
  starting: boolean;
  /** His position's weakest starter, the man he'd replace. */
  rival?: { ovr: number; name: string; id: string };
}

/**
 * Why a player matters enough to come to the door, or nothing: deep backups and walk-ons don't. A backup is
 * any healthy non-starter, measured by his overall against his position's weakest starter, never by where
 * he sits on the depth chart: burying a good player at the bottom doesn't keep him from the door.
 */
export function stakeOf(a: Athlete, squad: Squad, weakest = weakestStarters(squad), onField = new Set(Object.values(starters(squad)).map((x) => x.id))): Stake | undefined {
  const ovr = overall(a.r, a.pos);
  const rival = weakest.get(a.pos);
  if (onField.has(a.id)) return { kind: 'starter', why: `STARTING ${a.pos}, ${ovr} OVR`, starting: true, rival };
  if (!rival) return undefined;
  if (ovr >= rival.ovr - MEETINGS.cusp) {
    const gap = rival.ovr - ovr;
    const vs = gap < 0 ? `${-gap} OVR BETTER THAN` : gap === 0 ? 'AS GOOD AS' : `${gap} OVR BEHIND`;
    return { kind: 'cusp', why: `BACKUP ${a.pos}, ${vs} STARTER ${rival.name}`, starting: false, rival };
  }
  if ((a.year === 'FR' || a.year === 'SO') && (a.potential >= rival.ovr + MEETINGS.upsideOver || a.stars >= 4)) {
    return { kind: 'upside', why: `${a.stars}-STAR ${a.year === 'FR' ? 'FRESHMAN' : 'SOPHOMORE'}, POTENTIAL ${a.potential}`, starting: false, rival };
  }
  return undefined;
}

// ------------------------------------------------------------------ terms

/** The user's games still to play this season (scheduled, no result yet). */
export function gamesLeft(state: SeasonState, team = state.config.userTeamId): number {
  return state.games.filter((g) => !g.result && (g.home === team || g.away === team)).length;
}

/** The terms a promise would have if made now: over how many games, what keeps it and what bends it. */
export function termsFor(state: SeasonState, kind: PromiseKind): { games: number; need: number; bent: number } {
  const games = Math.max(1, state.phase === 'regular' ? gamesLeft(state) : MEETINGS.seasonGames);
  const t = kind === 'start' || kind === 'snaps' || kind === 'develop' ? MEETINGS.terms[kind] : undefined;
  if (!t) return { games, need: 0, bent: 0 };
  return { games, need: Math.ceil(t.need * games), bent: Math.ceil(t.bent * games) };
}

/** A promise's terms, with defaults for one made before terms were kept. */
function termsOf(pr: CoachPromise): { games: number; need: number; bent: number } {
  const games = pr.games ?? MEETINGS.seasonGames;
  const t = pr.kind === 'start' || pr.kind === 'snaps' || pr.kind === 'develop' ? MEETINGS.terms[pr.kind] : undefined;
  return { games, need: pr.need ?? Math.ceil((t?.need ?? 0) * games), bent: pr.bent ?? Math.ceil((t?.bent ?? 0) * games) };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const when = (state: SeasonState, games: number) => (state.phase === 'regular' ? `THE NEXT ${games} GAMES` : `NEXT SEASON'S ${games} GAMES`);

/** What the user must do to keep a promise, in numbers: "START HIM IN AT LEAST 6 OF THE NEXT 10 GAMES." */
export function termsText(state: SeasonState, kind: PromiseKind, base?: number): string {
  const t = termsFor(state, kind);
  const b = base ?? lastShare(state, state.config.userTeamId);
  switch (kind) {
    case 'start': return `START HIM IN AT LEAST ${t.need} OF ${when(state, t.games)}.`;
    case 'snaps': return `PLAY HIM IN AT LEAST ${t.need} OF ${when(state, t.games)}, OR START HIM ${MEETINGS.terms.snaps.starts} TIMES.`;
    case 'develop': return `MAKE HIM HIS POSITION COACH'S PROJECT (STAFF PAGE) FOR AT LEAST ${t.need} OF ${when(state, t.games)}.`;
    case 'spotlight': return 'NOTHING: THE SCHOOL RUNS HIS AWARD CAMPAIGN FOR YOU. ONE AT A TIME.';
    case 'throw': return `GET THE TEAM'S PASSING SHARE OF YARDS TO ${pct(b + MEETINGS.scheme)} OR MORE (NOW ${pct(b)}).`;
    case 'run': return `GET THE TEAM'S PASSING SHARE OF YARDS DOWN TO ${pct(b - MEETINGS.scheme)} OR LESS (NOW ${pct(b)}).`;
  }
}

/** The three outcomes before he chooses, in plain words: keep it, break it, and say no (an honest talk). */
export function effectsText(a: Pick<Athlete, 'id' | 'year' | 'pos'>, kind: PromiseKind): { keep: string; broken: string; no: string } {
  const onTrack = kind === 'start' || kind === 'snaps' || kind === 'develop' ? ' +10% XP WHILE ON TRACK.' : '';
  const keep: Record<PromiseKind, string> = {
    start: `CONFIDENCE UP, AND HE WON'T TRANSFER THIS OFFSEASON.${onTrack}`,
    snaps: `BONUS XP (HALF A LEVEL), AND LESS LIKELY TO TRANSFER.${onTrack}`,
    develop: `+${MEETINGS.payoff.pot} POTENTIAL.${onTrack}`,
    spotlight: 'MOOD WAY UP, AND RECRUITS AT HIS POSITION LIKE YOUR PROGRAM MORE NEXT YEAR.',
    throw: 'YOUR QBS, WRS AND TES: MOOD AND CONFIDENCE UP.',
    run: 'YOUR BACKS AND LINEMEN: MOOD AND CONFIDENCE UP.',
  };
  const leader = temperamentLabel(a) === 'LEADER' ? ' THE LOCKER ROOM TAKES IT BADLY TOO.' : '';
  const proud = temperament(a).pride > 1.1;
  return {
    keep: keep[kind],
    broken: `HIS MOOD CRASHES AND STAYS LOW, HE IS LIKELY TO TRANSFER OR LEAVE, AND YOUR WORD DROPS.${leader}`,
    no: proud ? 'HE EXPECTS A SMALLER ROLE THIS YEAR. HE IS PROUD, SO HIS MOOD DROPS.' : 'HE EXPECTS A SMALLER ROLE THIS YEAR. MOOD DOWN A LITTLE, YOUR WORD UP A LITTLE.',
  };
}

/** What he wants, in one sentence. */
export function wantText(state: SeasonState, a: Athlete, kind: PromiseKind): string {
  const rival = weakestStarters(squadFor(state, state.config.userTeamId)).get(a.pos);
  switch (kind) {
    case 'start': return rival && rival.id !== a.id ? `HE WANTS TO START AT ${a.pos} OVER ${rival.name} (${rival.ovr} OVR).` : `HE WANTS TO START AT ${a.pos}.`;
    case 'snaps': return 'HE WANTS TO PLAY IN MORE GAMES.';
    case 'develop': return 'HE WANTS HIS POSITION COACH TO MAKE HIM A PROJECT.';
    case 'spotlight': return 'HE WANTS THE SCHOOL TO PUSH HIM FOR NATIONAL AWARDS.';
    case 'throw': return 'HE WANTS THE OFFENSE TO THROW THE BALL MORE.';
    case 'run': return 'HE WANTS THE OFFENSE TO RUN THE BALL MORE.';
  }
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
  const p = state.teamState[state.config.userTeamId]?.progress?.[id];
  if (p?.pr?.m && p.pr.year >= state.year) return 'YOU ALREADY PROMISED HIM SOMETHING';
  const open = openPromises(state).filter((o) => o.id !== id);
  if (open.length >= MEETINGS.cap) return `YOU HAVE ${MEETINGS.cap} PROMISES OPEN, THE MOST YOU CAN HAVE`;
  if (kind === 'spotlight' && open.some((o) => o.pr.kind === 'spotlight')) return 'YOU ALREADY PROMISED ANOTHER PLAYER AN AWARD CAMPAIGN';
  if (kind === 'throw' && open.some((o) => o.pr.kind === 'run')) return 'YOU ALREADY PROMISED TO RUN THE BALL MORE';
  if (kind === 'run' && open.some((o) => o.pr.kind === 'throw')) return 'YOU ALREADY PROMISED TO THROW THE BALL MORE';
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

/** The share the offense leans at now (this season so far, or a default before a game). */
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
  const pr: CoachPromise = { kind, year: inSeason ? state.year : state.year + 1, to: team, m: 1, ...termsFor(state, kind) };
  if (inSeason) {
    pr.wk = state.week;
    pr.gs0 = p.gs ?? 0;
    pr.pg0 = p.gp ?? 0;
    pr.tg0 = ts.gp ?? 0;
    // `develop`: his games as a project so far this season (season/projects.ts).
    pr.eg0 = p.pjy === state.year ? p.pjn ?? 0 : 0;
  }
  if (kind === 'throw' || kind === 'run') pr.base = Math.round(lastShare(state, team) * 1000) / 1000;
  p.pr = pr;
  // A project promised in season starts now, if his group's projects can still change (season/projects.ts).
  if (kind === 'develop' && inSeason) {
    const a = squadFor(state, team).athletes.find((x) => x.id === id);
    const g = a && groupOf(a.pos);
    if (g && !(projectsOf(state, team)[g] ?? []).includes(id)) toggleProject(state, g, id);
  }
  if (inSeason) syncPromiseStories(state, state.week);
}

interface Count {
  /** Done so far, games played in the stretch, and the terms. */
  done: number;
  played: number;
  games: number;
  need: number;
  bent: number;
}

/** A count-based promise's progress (start, snaps, develop); undefined for the others. */
function countOf(ts: TeamState, p: Progress, pr: CoachPromise, a: Athlete | undefined): Count | undefined {
  const t = termsOf(pr);
  const played = Math.max(0, (ts.gp ?? 0) - (pr.tg0 ?? 0));
  let done: number;
  if (pr.kind === 'start') done = (p.gs ?? 0) - (pr.gs0 ?? 0);
  else if (pr.kind === 'snaps') {
    done = (p.gp ?? 0) - (pr.pg0 ?? 0);
    // Enough starts keep it too.
    if ((p.gs ?? 0) - (pr.gs0 ?? 0) >= MEETINGS.terms.snaps.starts) done = Math.max(done, t.need);
  } else if (pr.kind === 'develop') done = (p.pjy === pr.year ? p.pjn ?? 0 : 0) - (pr.eg0 ?? 0);
  else return undefined;
  return { done: Math.max(0, done), played, ...t };
}

/** The pass share's move toward the promise: 1 at the KEPT bar, 0 at the BENT one. */
function schemeOf(state: SeasonState, pr: CoachPromise): { x: number; share: number } | undefined {
  const share = passShare(state, pr.to, pr.wk ?? 0);
  if (share === undefined || pr.base === undefined) return undefined;
  const move = (share - pr.base) * (pr.kind === 'throw' ? 1 : -1);
  return { x: (move - MEETINGS.schemeBent) / (MEETINGS.scheme - MEETINGS.schemeBent), share };
}

/** A promise's result at season's end. */
export function outcomeOf(state: SeasonState, ts: TeamState, id: string, p: Progress, pr: CoachPromise, a?: Athlete): Outcome {
  void id;
  if (pr.kind === 'spotlight') return 'kept';
  if (pr.kind === 'throw' || pr.kind === 'run') {
    const s = schemeOf(state, pr);
    if (!s) return 'kept';
    return s.x >= 1 ? 'kept' : s.x >= 0 ? 'bent' : 'broken';
  }
  const c = countOf(ts, p, pr, a)!;
  return c.done >= c.need ? 'kept' : c.done >= c.bent ? 'bent' : 'broken';
}

export type PromiseStatus = 'ON TRACK' | 'BEHIND' | 'SLIPPING';

/** How a count-based promise looks: done, on pace, still reachable, or out of reach. */
function countStatus(c: Count): PromiseStatus {
  if (c.done >= c.need) return 'ON TRACK';
  const left = Math.max(0, c.games - c.played);
  if (c.done + left < c.bent) return 'SLIPPING';
  if (c.done >= Math.floor((c.need * c.played) / c.games)) return 'ON TRACK';
  return c.done + left >= c.need ? 'BEHIND' : 'SLIPPING';
}

/** How an open promise looks this season (none before a game of it, or for next season's). */
export function promiseStatus(state: SeasonState, id: string): PromiseStatus | undefined {
  const team = state.config.userTeamId;
  const ts = state.teamState[team];
  const p = ts?.progress?.[id];
  const pr = p?.pr;
  if (!ts || !p || !pr || !pr.m || pr.year !== state.year || pr.to !== team) return undefined;
  if (pr.kind === 'spotlight') return 'ON TRACK';
  if ((ts.gp ?? 0) - (pr.tg0 ?? 0) < 1) return undefined;
  if (pr.kind === 'throw' || pr.kind === 'run') {
    const s = schemeOf(state, pr);
    return !s ? undefined : s.x >= 1 ? 'ON TRACK' : s.x >= 0 ? 'BEHIND' : 'SLIPPING';
  }
  const a = squadFor(state, team).athletes.find((x) => x.id === id);
  return countStatus(countOf(ts, p, pr, a)!);
}

/** A promise's progress in plain words: "STARTS: 3 OF 6 NEEDED, 5 GAMES LEFT". */
export function promiseProgressText(state: SeasonState, id: string): string {
  const team = state.config.userTeamId;
  const ts = state.teamState[team];
  const p = ts?.progress?.[id];
  const pr = p?.pr;
  if (!ts || !p || !pr) return '';
  if (pr.year > state.year) return `NEXT SEASON: ${PROMISE_LABEL[pr.kind]}`;
  if (pr.kind === 'spotlight') return 'THE SCHOOL IS RUNNING HIS AWARD CAMPAIGN';
  if (pr.kind === 'throw' || pr.kind === 'run') {
    const s = schemeOf(state, pr);
    const target = (pr.base ?? 0.55) + (pr.kind === 'throw' ? MEETINGS.scheme : -MEETINGS.scheme);
    return `PASSING SHARE ${s ? pct(s.share) : 'NOT YET'}, ${pr.kind === 'throw' ? 'NEED' : 'NEED UNDER'} ${pct(target)}`;
  }
  const a = squadFor(state, team).athletes.find((x) => x.id === id);
  const c = countOf(ts, p, pr, a)!;
  const left = Math.max(0, c.games - c.played);
  if (pr.kind === 'develop') return `GAMES AS A PROJECT: ${c.done} OF ${c.need}, ${left} GAMES LEFT`;
  return `${pr.kind === 'start' ? 'STARTS' : 'GAMES PLAYED'}: ${c.done} OF ${c.need}, ${left} GAMES LEFT`;
}

/** What a kept promise gave him, for the storyline's ending. */
const KEPT_TEXT: Record<PromiseKind, string> = {
  start: 'KEPT: CONFIDENCE UP, AND HE STAYS LOYAL THIS OFFSEASON',
  snaps: 'KEPT: BONUS XP, AND LESS LIKELY TO TRANSFER',
  develop: `KEPT: +${MEETINGS.payoff.pot} POTENTIAL`,
  spotlight: 'KEPT: HIS MOOD IS UP, AND RECRUITS AT HIS POSITION NOTICE',
  throw: 'KEPT: THE PASSING GAME IS HAPPY',
  run: 'KEPT: THE RUNNING GAME IS HAPPY',
};

/**
 * Judge the season's promises as the offseason opens: KEPT, BENT or BROKEN, each with its payoff or cost
 * (`payoff`, `broken`) and a move in the coach's word. A team-first player forgives a bent promise in a
 * winning season. Returns the counts, and each judged promise.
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
  const P = MEETINGS.payoff;
  const B = MEETINGS.broken;
  const mood = (id: string, d: number, cap = 1) => ((ts.mo ??= {})[id] = Math.round(clamp(Math.min(cap, moraleOf(ts, { id }) + d), -1, 1) * 1000) / 1000);
  const conf = (p: Progress, d: number) => {
    p.c = Math.round(clamp((p.c ?? 0) + d, -1, 1) * 1000) / 1000;
    if (!p.c) delete p.c;
  };
  const prog = (ts.progress ??= {});
  for (const [id, p] of Object.entries(prog)) {
    const pr = p.pr;
    if (!pr?.m || pr.year !== state.year) continue;
    delete p.pr;
    delete p.pt;
    if (pr.to !== team) continue;
    const a = byId.get(id);
    let o = outcomeOf(state, ts, id, p, pr, a);
    out[o]++;
    out.list.push({ id, kind: pr.kind, out: o });
    moveCred(state, MEETINGS.cred[o]);
    wordOf(state)[o]++;
    // Winning covers sins: a team-first player forgives a bent promise in a winning season.
    if (o === 'bent' && winPct >= MEETINGS.forgive && temperament({ id }).team >= 1) o = 'kept';
    let ending: string;
    if (o === 'kept') {
      mood(id, MEETINGS.morale.kept);
      ending = KEPT_TEXT[pr.kind];
      if (pr.kind === 'start' || pr.kind === 'snaps') p.ly = { y: state.year, w: P.loyal[pr.kind] };
      if (pr.kind === 'start') conf(p, P.conf);
      if (pr.kind === 'snaps' && a) p.xp += Math.round(P.snapsXp * LEVEL_XP[a.pos]);
      if (pr.kind === 'develop' && a) p.pot = (p.pot ?? 0) + Math.max(0, Math.min(P.pot, 99 - a.potential));
      if (pr.kind === 'spotlight') {
        mood(id, P.spotMood);
        if (a) ts.show = { g: groupOf(a.pos), y: state.year + 1 };
      }
      if (pr.kind === 'throw' || pr.kind === 'run') {
        const group: Position[] = pr.kind === 'throw' ? ['QB', 'WR', 'TE'] : ['HB', 'FB', 'OT', 'OG', 'C'];
        for (const b of squad.athletes.filter((x) => group.includes(x.pos))) {
          mood(b.id, P.group);
          conf((prog[b.id] ??= { xp: 0, lvl: 0, d: {} }), P.group);
        }
      }
    } else if (o === 'bent') {
      mood(id, MEETINGS.morale.bent);
      ending = 'BENT: HE GOT SOME OF IT. MOOD DOWN A LITTLE';
    } else {
      // Broken: his mood crashes and stays low, he looks to leave, and a leader takes the room with him.
      mood(id, B.mood, B.grudge);
      conf(p, B.conf);
      p.pb = state.year;
      p.pbm = 1;
      p.gr = state.year;
      if (a && temperamentLabel(a) === 'LEADER') for (const b of squad.athletes) if (b.id !== id) mood(b.id, B.room);
      ending = 'BROKEN: HIS MOOD CRASHED, AND HE IS LIKELY TO LEAVE';
    }
    closeStory(state, id, pr, ending);
  }
  return out;
}

/** Take a promise back, face to face: it stings him, but costs the word less than breaking it. */
export function releasePromise(state: SeasonState, id: string): boolean {
  const ts = state.teamState[state.config.userTeamId];
  const p = ts?.progress?.[id];
  if (!p?.pr?.m) return false;
  const pr = p.pr;
  delete p.pr;
  delete p.pt;
  p.me = MEETINGS.release * temperament({ id }).pride;
  p.mk = 'released';
  moveCred(state, MEETINGS.cred.release);
  wordOf(state).honest++;
  closeStory(state, id, pr, 'YOU TOOK THE PROMISE BACK');
  return true;
}

/**
 * A season-ending injury calls off his promises for this season (season/season.ts, after the week's
 * injuries): nothing kept or broken, no payoff, no grudge, and the coach's word doesn't move. A promise
 * for next season stands. Returns the ids called off.
 */
export function voidHurtPromises(state: SeasonState): string[] {
  const ts = state.teamState[state.config.userTeamId];
  const out: string[] = [];
  for (const { id, pr } of openPromises(state)) {
    const inj = ts?.injuries?.[id];
    if (pr.year !== state.year || !inj?.season) continue;
    const p = ts!.progress![id];
    delete p.pr;
    delete p.pt;
    closeStory(state, id, pr, `CALLED OFF: HE IS OUT FOR THE SEASON (${inj.type}). NO EFFECT ON YOUR WORD`, 'flat');
    out.push(id);
  }
  return out;
}

/** The spotlight this season, if the user promised one: the player the school campaigns for. */
export function spotlightOf(state: SeasonState): string | undefined {
  return openPromises(state).find((o) => o.pr.kind === 'spotlight' && o.pr.year === state.year)?.id;
}

/** The XP factor while a promise is on track (season/progression.ts). */
export const promiseXp = (p: Progress | undefined): number => (p?.pt ? MEETINGS.payoff.onTrack : 1);

/** A kept promise's loyalty and a broken one's push, on his portal entry logit this offseason (season/portal.ts). */
export function portalPull(p: Progress | undefined, year: number): number {
  return (p?.ly?.y === year ? -p.ly.w : 0) + (p?.pbm && p.pb === year ? MEETINGS.broken.portal : 0);
}

/** The same on his draft declaration (season/departures.ts). */
export function declarePull(p: Progress | undefined, year: number): number {
  return (p?.ly?.y === year ? -p.ly.w : 0) + (p?.pbm && p.pb === year ? MEETINGS.broken.declare : 0);
}

/** A grudge from a broken promise caps his morale into next season (season/morale.ts). */
export function grudgeCap(p: Progress | undefined, year: number, week: number): number {
  return p?.gr !== undefined && (p.gr === year || (p.gr === year - 1 && week <= MEETINGS.broken.grudgeWeeks)) ? MEETINGS.broken.grudge : 1;
}

// ------------------------------------------------------------------ promise storylines

const storyId = (id: string, year: number) => `promise:${id}:${year}`;

/**
 * Each open promise this season as a storyline (display only): its progress as the stakes, a beat when it
 * moves, and the ending when it's judged. Also marks who's on track for the XP bonus (`Progress.pt`).
 */
export function syncPromiseStories(state: SeasonState, week: number): void {
  const team = state.config.userTeamId;
  const ts = state.teamState[team];
  if (!ts) return;
  const squad = squadFor(state, team);
  const stories = (state.stories ??= []);
  const last = state.games.filter((g) => g.result && (g.home === team || g.away === team)).pop();
  const opp = last ? teamById(last.home === team ? last.away : last.home).abbr : '';
  for (const { id, pr } of openPromises(state)) {
    if (pr.year !== state.year) continue;
    const p = ts.progress![id];
    const a = squad.athletes.find((x) => x.id === id);
    const st = promiseStatus(state, id);
    if (st === 'ON TRACK' && (pr.kind === 'start' || pr.kind === 'snaps' || pr.kind === 'develop')) p.pt = 1;
    else delete p.pt;
    let s = stories.find((x) => x.id === storyId(id, pr.year));
    if (!s) {
      if (!a) continue;
      s = {
        id: storyId(id, pr.year), kind: 'promise', team, title: PROMISED[pr.kind], star: momentPlayer(a, team),
        opened: week, status: 'open', beats: [{ week, text: `YOU PROMISED HIM ${PROMISE_LABEL[pr.kind]}`, tone: 'flat' }], stakes: '',
      };
      stories.push(s);
    }
    if (s.status !== 'open') continue;
    s.stakes = `${promiseProgressText(state, id)}${st ? `: ${st}` : ''}`;
    const c = countOf(ts, p, pr, a);
    const k = (s.k ??= {});
    k.slip = st === 'SLIPPING' ? 1 : 0;
    if (c) {
      s.meter = { at: Math.min(c.done, c.need), of: Math.max(1, c.need), label: `${c.done}/${c.need}` };
      if (c.done > (k.done ?? 0) && opp) {
        const verb = pr.kind === 'start' ? `STARTED VS ${opp}` : pr.kind === 'snaps' ? `PLAYED VS ${opp}` : `HIS COACH'S PROJECT VS ${opp}`;
        s.beats.push({ week, text: `${verb} (${c.done} OF ${c.need})`, tone: 'up' });
      }
      k.done = c.done;
    }
  }
}

function closeStory(state: SeasonState, id: string, pr: CoachPromise, ending: string, tone?: 'up' | 'flat' | 'down'): void {
  const s = state.stories?.find((x) => x.id === storyId(id, pr.year) && x.status === 'open');
  if (!s) return;
  s.status = 'resolved';
  s.outcome = ending;
  s.stakes = '';
  delete s.meter;
  s.beats.push({ week: state.week, text: ending, tone: tone ?? (ending.startsWith('KEPT') ? 'up' : ending.startsWith('BENT') ? 'flat' : 'down') });
}

/** A promise's storyline this season. */
export const promiseStory = (state: SeasonState, id: string): Storyline | undefined =>
  state.stories?.find((x) => x.kind === 'promise' && x.id === storyId(id, state.year));

// ------------------------------------------------------------------ what he wants

const THROWERS: Position[] = ['QB', 'WR', 'TE'];
const RUNNERS: Position[] = ['HB', 'FB', 'OT', 'OG', 'C'];

/** The promises that make sense for him (start and snaps only while there are games enough left). */
export function chipsFor(a: Pick<Athlete, 'pos'>, roleOk = true): PromiseKind[] {
  const out: PromiseKind[] = roleOk ? ['start', 'snaps', 'develop', 'spotlight'] : ['develop', 'spotlight'];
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
export function askFor(a: Athlete, why: PortalReason | 'draft' | 'door', starting: boolean, close: boolean, roleOk = true): PromiseKind {
  const chips = chipsFor(a, roleOk).filter((k) => !(starting && (k === 'start' || k === 'snaps')));
  const t = temperament(a);
  const featured: PromiseKind = THROWERS.includes(a.pos) ? 'throw' : a.pos === 'HB' || a.pos === 'FB' ? 'run' : 'spotlight';
  let want: PromiseKind;
  if (why === 'draft') want = starting ? (overall(a.r, a.pos) >= 80 ? 'spotlight' : featured) : 'start';
  else if (!starting) want = why === 'develop' || ((a.year === 'FR' || a.year === 'SO') && !close) ? 'develop' : close || t.pride > 1.15 ? 'start' : 'snaps';
  else if (why === 'develop') want = 'develop';
  else want = t.pride > 1.1 ? 'spotlight' : featured;
  return chips.includes(want) ? want : chips.includes('develop') ? 'develop' : chips[0];
}

// ------------------------------------------------------------------ the door

/** This week's odds a player who matters comes to the door. */
function askOdds(a: Athlete, mood: number, stake: Stake, base = MEETINGS.ask.base): number {
  const A = MEETINGS.ask;
  let x = base + A.mood * Math.max(0, A.unhappyAt - mood);
  if (stake.kind === 'starter' && temperament(a).pride > 1.1) x += A.proud;
  if (stake.kind === 'upside' || stake.kind === 'cusp') x += A.upside;
  return 1 / (1 + Math.exp(-x));
}

/** Players who matter and are free to come (healthy, no open promise, not seen lately). */
function candidates(state: SeasonState, squad: Squad, ts: TeamState, stamp: number): { a: Athlete; stake: Stake }[] {
  const weakest = weakestStarters(squad);
  const onField = new Set(Object.values(starters(squad)).map((x) => x.id));
  const out: { a: Athlete; stake: Stake }[] = [];
  for (const a of squad.athletes) {
    const p = ts.progress?.[a.id];
    if (!healthy(a) || (p?.mq !== undefined && stamp - p.mq < MEETINGS.cooldown) || (p?.pr?.m && p.pr.year >= state.year)) continue;
    const stake = stakeOf(a, squad, weakest, onField);
    if (stake) out.push({ a, stake });
  }
  return out;
}

function askOf(a: Athlete, stake: Stake, roleOk: boolean): MeetingAsk {
  return { id: a.id, kind: askFor(a, 'door', stake.starting, stake.kind === 'cusp', roleOk) };
}

/**
 * Camp meetings at the season opener: up to `camp.max` players who matter, the likeliest first
 * (season/season.ts `newSeason`). Nothing when the staff takes the door.
 */
export function campMeetings(state: SeasonState): void {
  const team = state.config.userTeamId;
  if (state.config.delegate.meetings || state.phase !== 'regular') return;
  const ts = (state.teamState[team] ??= {});
  const squad = squadFor(state, team);
  const stamp = state.year * 100;
  const rng = seasonRng(state, 'camp', team);
  const picked: { a: Athlete; stake: Stake; x: number }[] = [];
  for (const c of candidates(state, squad, ts, stamp)) {
    const roll = rng();
    const odds = askOdds(c.a, moraleOf(ts, c.a), c.stake, MEETINGS.camp.base);
    if (roll < odds) picked.push({ ...c, x: roll / odds });
  }
  picked.sort((x, y) => x.x - y.x);
  const asks = picked.slice(0, MEETINGS.camp.max).map(({ a, stake }) => {
    ((ts.progress ??= {})[a.id] ??= { xp: 0, lvl: 0, d: {} }).mq = stamp;
    return askOf(a, stake, true);
  });
  if (asks.length) ts.mtg = asks;
  else delete ts.mtg;
}

/**
 * The week's door (season/season.ts, after morale): last week's unanswered asks were the staff's
 * (nothing promised), the promise storylines move, then players may come. Check-ins when a promise is
 * slipping, any week; new asks from `fromWeek` to `untilWeek`; a starter who just lost his job through
 * `roleWeek`. START and SNAPS are asked for only through `roleWeek`.
 */
export function meetingWeek(state: SeasonState, week: number): void {
  const team = state.config.userTeamId;
  const ts = state.teamState[team];
  if (ts?.mtg?.length) delete ts.mtg;
  if (!ts || state.phase !== 'regular') return;
  syncPromiseStories(state, week);
  if (state.config.delegate.meetings) return;
  const squad = squadFor(state, team);
  const asks: MeetingAsk[] = [];
  const prog = (ts.progress ??= {});
  const stamp = state.year * 100 + week;
  // Check-ins first: a promise that's slipping.
  for (const o of openPromises(state)) {
    if (asks.length >= MEETINGS.perWeek) break;
    const p = prog[o.id];
    if (promiseStatus(state, o.id) !== 'SLIPPING' || (p.mq !== undefined && stamp - p.mq < MEETINGS.cooldown)) continue;
    p.mq = stamp;
    asks.push({ id: o.id, kind: o.pr.kind, check: 1 });
  }
  const roleOk = week <= MEETINGS.roleWeek;
  const fresh = week >= MEETINGS.fromWeek && week <= MEETINGS.untilWeek;
  if (fresh || roleOk) {
    const rng: Rng = seasonRng(state, 'door', team, week);
    const cands: { a: Athlete; stake: Stake; x: number }[] = [];
    for (const c of candidates(state, squad, ts, stamp)) {
      const roll = rng();
      const p = prog[c.a.id];
      // After the opening weeks, only a starter who just lost his job comes.
      const benched = p?.mk === 'bench' && (p.me ?? 0) < 0;
      if (!fresh && !benched) continue;
      const odds = benched ? Math.max(0.5, askOdds(c.a, moraleOf(ts, c.a), c.stake)) : askOdds(c.a, moraleOf(ts, c.a), c.stake);
      if (roll < odds) cands.push({ ...c, x: roll / odds });
    }
    cands.sort((x, y) => x.x - y.x);
    for (const { a, stake } of cands) {
      if (asks.length >= MEETINGS.perWeek) break;
      (prog[a.id] ??= { xp: 0, lvl: 0, d: {} }).mq = stamp;
      const benched = prog[a.id].mk === 'bench';
      asks.push(benched && roleOk ? { id: a.id, kind: 'start' } : askOf(a, stake, roleOk));
    }
  }
  if (asks.length) ts.mtg = asks;
}

/** The user's players at the door now. */
export function pendingMeetings(state: SeasonState): MeetingAsk[] {
  return state.teamState[state.config.userTeamId]?.mtg ?? [];
}

/** Why he matters, for the door's card. */
export function stakeText(state: SeasonState, id: string): string {
  const squad = squadFor(state, state.config.userTeamId);
  const a = squad.athletes.find((x) => x.id === id);
  return a ? stakeOf(a, squad)?.why ?? '' : '';
}

export type DoorAnswer = 'promise' | 'straight' | 'later' | 'keep' | 'release';

/**
 * The coach answers one at the door. PROMISE: his ask, judged at season's end, and a lift now. HONEST: no
 * promise; he expects a smaller role this season (a proud man is upset), and the word grows a little.
 * NOT NOW: his mood drops a little. A check-in: KEEP (the promise stands) or RELEASE it.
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
      return `${name}: YOU TOOK THE PROMISE BACK. HIS MOOD DROPPED.`;
    }
    return `${name}: THE PROMISE STANDS.`;
  }
  if (ans === 'promise') {
    const block = promiseBlock(state, ask.id, ask.kind);
    if (block) return block;
    makePromise(state, ask.id, ask.kind);
    p.me = MEETINGS.promised;
    p.mk = 'promised';
    return `${name}: YOU PROMISED HIM ${PROMISE_LABEL[ask.kind]}. TRACK IT IN STORYLINES.`;
  }
  if (ans === 'straight') {
    p.hx = state.year;
    p.me = MEETINGS.honest * Math.max(0, t.pride - 1) * 2;
    if (!p.me) delete p.me;
    else p.mk = 'brushed';
    honestCred(state);
    return `${name}: YOU WERE HONEST. HE EXPECTS A SMALLER ROLE THIS YEAR.`;
  }
  p.me = MEETINGS.brushed * t.pride;
  p.mk = 'brushed';
  return `${name}: YOU SENT HIM AWAY. HIS MOOD DROPPED A LITTLE.`;
}

// ------------------------------------------------------------------ retention: the leaving list and the declare watch

/** An honest talk in the offseason (the leaving list, the declare watch): the word grows a little. */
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
  const stake = stakeOf(a, squad);
  const starting = stake?.starting ?? false;
  const ask = askFor(a, why, starting, stake?.kind === 'cusp');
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
