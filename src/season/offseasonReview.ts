import type { Athlete } from '../data/athletes';
import { classLabel } from '../data/athletes';
import { anyCoach, coachName, GROUPS, type AnyRole, type Group } from '../data/coaches';
import { athleteName, generatedAthlete, positionOrders, starters, teamRatingsRaw } from '../data/depth';
import { overall, SLOT_POS, type Position } from '../data/positions';
import { prospect } from '../data/recruits';
import { joinYear } from '../data/rosterGen';
import { teamById } from '../data/teams';
import { hashString, mulberry32 } from '../engine/math';
import { START_SLOTS } from './confidence';
import { SIDE_OF } from './coordDraw';
import { groupOf } from './emphasis';
import type { OffseasonGain } from './progression';
import { latestPoll, rankIn } from './polls';
import { classRanks, coachPipe } from './recruiting';
import { standingOf } from './standing';
import { records } from './standings';
import type {
  OffseasonBefore, OffseasonReview, ReviewArrival, ReviewCoach, ReviewCredit, ReviewGrowth, ReviewLoss, ReviewReason, ReviewRoom, ReviewStory, SeasonState,
} from './types';
import { headCoachFor, squadFor, staffFor } from './world';

/**
 * The offseason review (docs/OFFSEASON_REVIEW.md): when a new season opens after an offseason, the
 * user's intake as one page. Who came and why (from what the recruiting and portal decisions recorded:
 * `RecruitingState.why`, `PortalState.why`), which coach landed whom, the rooms that lost players and who
 * fills them, the staff's changes and who followed them, the pipelines, and the offseason's growth.
 * Display only: it reads the stages' leftovers and writes `SeasonState.review`, nothing the sim reads.
 * Wording that isn't a fact (a second coach's credit) is seeded from ids, never from `seasonRng`.
 */

/** Off in the tests that check the capture changes nothing. */
export const REVIEW = { on: true, starStar: 80, pipeMin: 0.3, storyMax: 7 };

/** Reasons as the cards read them. A coordinator's scheme reads OC or DC by the player's side. */
export const REASON_LABEL: Record<string, string> = {
  PT: 'EARLY PLAYING TIME', WIN: 'A WINNER', DEV: 'DEVELOPMENT', HOME: 'CLOSE TO HOME', NFL: 'THE NFL PATH', COACH: 'HIS RECRUITER',
  SCHEME: 'THE SCHEME', DREAM: 'HIS DREAM SCHOOL', PIPE: 'THE PIPELINE', FIT: 'THE CULTURE', INT: "THE STAFF'S PITCH",
  ROOM: 'THE LOCKER ROOM', FOLLOW: 'HIS OLD COACH', COACHED: 'A COACH WHO KNEW HIM', ABOVE: 'THE BIGGER STAGE',
};

/** The same, short enough for a table column (14). */
export const REASON_SHORT: Record<string, string> = {
  PT: 'PLAYING TIME', WIN: 'A WINNER', DEV: 'DEVELOPMENT', HOME: 'HOME', NFL: 'THE NFL PATH', COACH: 'HIS RECRUITER', SCHEME: 'THE SCHEME',
  DREAM: 'DREAM SCHOOL', PIPE: 'THE PIPELINE', FIT: 'THE CULTURE', INT: 'THE PITCH', ROOM: 'LOCKER ROOM', FOLLOW: 'HIS OLD COACH',
  COACHED: 'KNEW A COACH', ABOVE: 'BIGGER STAGE',
};

/** A transfer's PT reads as playing time, not early playing time. */
export const reasonLabel = (k: string, kind: ReviewArrival['kind'], side?: string): string =>
  k === 'PT' && kind === 'transfer' ? 'PLAYING TIME' : k === 'WIN' && kind === 'transfer' ? 'A CONTENDER' : k === 'SCHEME' && side ? `THE ${side}'S SCHEME` : REASON_LABEL[k] ?? k;

const STAR_POINTS: Record<number, number> = { 5: 100, 4: 60, 3: 30, 2: 12, 1: 5 };
const ROLES: AnyRole[] = ['HC', 'OC', 'DC', ...GROUPS];
const ABBR = (id: string) => teamById(id).abbr;
const SCHOOL = (id: string) => teamById(id).school.toUpperCase();
const roleWord = (r: string) => (r === 'HC' ? 'HEAD COACH' : r === 'OC' || r === 'DC' ? r : `${r} COACH`);
export const coachLabel = (id: string): string => {
  const c = anyCoach(id);
  return c ? coachName(c) : 'A COACH';
};

/** The user's staff by chair, the head coach included. */
function staffIds(state: SeasonState, team: string): Record<string, string> {
  const st = staffFor(state, team);
  const out: Record<string, string> = { HC: headCoachFor(state, team).id };
  for (const r of ROLES) if (r !== 'HC') out[r] = st[r as Exclude<AnyRole, 'HC'>].id;
  return out;
}

/** The user's team as the season ended (`startOffseason` keeps it on `OffseasonState.before`). */
export function snapshotBefore(state: SeasonState): OffseasonBefore | undefined {
  if (!REVIEW.on) return undefined;
  const u = state.config.userTeamId;
  const sq = squadFor(state, u);
  const st = starters(sq);
  const slotOf = new Map<string, string>();
  for (const s of START_SLOTS) if (st[s] && !slotOf.has(st[s].id)) slotOf.set(st[s].id, s);
  const tr = teamRatingsRaw(sq);
  const rec = records(state).get(u);
  return {
    roster: sq.athletes.map((a) => ({ id: a.id, name: athleteName(a).toUpperCase(), pos: a.pos, ovr: overall(a.r, a.pos), cls: classLabel(a), ...(slotOf.has(a.id) ? { slot: slotOf.get(a.id)! } : {}) })),
    ovr: r1(tr.ovr), units: { OFF: r1(tr.off), DEF: r1(tr.def), ST: r1(tr.st) }, w: rec?.w ?? 0, l: rec?.l ?? 0,
    ap: rankIn(latestPoll(state, 'ap'), u), standing: r1(standingOf(state, u)), pipe: { ...(state.teamState[u]?.pipe ?? {}) }, staff: staffIds(state, u),
  };
}

const r1 = (x: number) => Math.round(x * 10) / 10;

/** Shares of the positive terms, biggest first, at most `n`. */
function shares(terms: Record<string, number> | undefined, n = 3): ReviewReason[] {
  const list = Object.entries(terms ?? {}).filter(([, v]) => v > 0);
  const tot = list.reduce((a, [, v]) => a + v, 0);
  if (!tot) return [];
  return list.sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ k, v: Math.round((v / tot) * 100) / 100 }));
}

/** The group a starting slot is in. */
const slotGroup = (slot: string): Group => groupOf(SLOT_POS[slot]);

/**
 * Build the review for the season that `prev`'s offseason opened. `gains` are the user's offseason growth
 * (season/season.ts `growOffseason`).
 */
export function buildReview(prev: SeasonState, state: SeasonState, gains: OffseasonGain[]): void {
  const before = prev.offseason?.before;
  if (!REVIEW.on || !before) return;
  const u = state.config.userTeamId;
  if (u !== prev.config.userTeamId) return;
  const sq = squadFor(state, u);
  const prog = state.teamState[u]?.progress ?? {};
  const rs = prev.recruiting;
  const portal = prev.portal;
  const was = new Map(before.roster.map((r) => [r.id, r]));
  const nowStaff = staffIds(state, u);
  const st = starters(sq);
  const slotOf = new Map<string, string>();
  for (const s of START_SLOTS) if (st[s] && !slotOf.has(st[s].id)) slotOf.set(st[s].id, s);
  const depth = new Map<string, string>();
  for (const [pos, list] of positionOrders(sq)) list.forEach((a, i) => depth.set(a.id, `${pos}${i + 1}`));
  const grown = new Map(gains.map((g) => [g.athlete.id, g]));
  const gainOf = (id: string) => {
    const g = grown.get(id);
    return g ? Math.round(g.to) - Math.round(g.from) : 0;
  };
  const rng = (k: string) => mulberry32(hashString(`review:${state.seed}:${state.year}:${k}`));

  // ---- the staff: chairs that changed, and who left
  const log = prev.carousel?.log ?? [];
  const hires = new Map(log.filter((h) => h.chair.startsWith(`${u}:`)).map((h) => [h.chair.slice(u.length + 1), h]));
  const coaches: ReviewCoach[] = ROLES.map((role) => {
    const id = nowStaff[role];
    const old = before.staff[role];
    const h = hires.get(role);
    const changed = old && old !== id;
    const from = h?.from && h.from.includes(':') ? `${roleWord(h.from.slice(h.from.indexOf(':') + 1))} AT ${ABBR(h.from.slice(0, h.from.indexOf(':')))}` : h?.from === 'outside' ? 'OUTSIDE FBS' : h?.from === 'free' ? 'OUT OF COACHING' : changed ? 'A PROMOTION' : undefined;
    return { id, role, name: coachLabel(id), ...(changed ? { hired: from ?? 'NEW', replaced: old } : {}), signees: [], pts: 0, followed: [], boughtIn: [] };
  });
  const coachBy = new Map(coaches.map((c) => [c.id, c]));
  const nowIds = new Set(Object.values(nowStaff));
  const left = Object.entries(before.staff)
    .filter(([, id]) => !nowIds.has(id))
    .map(([role, id]) => {
      const to = log.find((h) => h.id === id)?.chair;
      return { role, id, name: coachLabel(id), ...(to ? { to: `${roleWord(to.slice(to.indexOf(':') + 1))} AT ${ABBR(to.slice(0, to.indexOf(':')))}` } : {}) };
    });
  // A coach's role on the user's staff now, or the chair he held before (he has left).
  const roleOf = (id: string) => Object.entries(nowStaff).find(([, x]) => x === id)?.[0] ?? Object.entries(before.staff).find(([, x]) => x === id)?.[0] ?? '';

  // ---- the arrivals
  const leads = (state.staffTerms ?? []).filter((t) => t.k === 'lead');
  const homes = new Set(rs?.homes[u] ?? []);
  const arrivals: ReviewArrival[] = [];
  for (const a of sq.athletes) {
    if (was.has(a.id)) continue;
    const tr = prog[a.id]?.tr?.from;
    const p = prospect(a.id);
    const kind: ReviewArrival['kind'] = tr && tr !== u ? 'transfer' : p ? 'hs' : 'walkon';
    const g = groupOf(a.pos);
    const side = SIDE_OF[g];
    const credits: ReviewCredit[] = [];
    const credit = (id: string | undefined, what: string) => {
      if (id && !credits.some((c) => c.id === id)) credits.push({ id, role: roleOf(id) || roleWordShort(id), what });
    };
    let reasons: ReviewReason[] = [];
    let recruiter: ReviewCredit | undefined;
    let visit: ReviewArrival['visit'];
    let pipe: ReviewArrival['pipe'];
    let followed: ReviewArrival['followed'];
    let promise: string | undefined;
    let flip: string | undefined;
    let runner: string | undefined;
    let week: number | undefined;
    const stt = a.hometown.state;
    if (kind === 'hs' && rs) {
      const why = rs.why?.[a.id];
      reasons = shares(why?.edge && Object.keys(why.edge).length ? why.edge : why?.terms);
      flip = why?.flip;
      runner = why?.runner;
      week = why?.wk;
      const rid = why?.c ?? before.staff[g];
      if (rid) recruiter = { id: rid, role: roleOf(rid) || g, what: nowIds.has(rid) ? 'LEAD RECRUITER' : 'LEAD RECRUITER, SINCE LEFT' };
      if (homes.has(a.id)) credit(nowStaff.HC, 'IN-HOME VISIT');
      // Pipelines: the program's in his state, and a coach's (the strongest on the staff).
      const progPipe = before.pipe[stt] ?? 0;
      let best: { id: string; v: number } | undefined;
      for (const id of Object.values(nowStaff)) {
        const v = coachPipe(state, id)[stt] ?? 0;
        if (v >= REVIEW.pipeMin && v > (best?.v ?? 0)) best = { id, v };
      }
      if (best && best.v >= progPipe) pipe = { kind: 'coach', id: best.id, v: r2(best.v) };
      else if (progPipe >= REVIEW.pipeMin / 2) pipe = { kind: 'program', v: r2(progPipe) };
      if (best && best.id !== rid) credit(best.id, `HIS ${stt} PIPELINE`);
      const lead = leads.find((l) => l.st === stt);
      if (lead && lead.id !== rid) credit(lead.id, `RECRUITING LEAD IN ${stt}`);
      if (side && reasons.slice(0, 2).some((r) => r.k === 'SCHEME')) credit(nowStaff[side], 'SOLD HIM ON THE SCHEME');
      // His official visit to a game, and how it went.
      for (const [gid, ids] of Object.entries(rs.visits)) {
        if (!ids.includes(a.id)) continue;
        const gm = prev.games.find((x) => x.id === gid);
        if (!gm?.result || gm.home !== u) continue;
        const opp = gm.away;
        const rank = rankIn(latestPoll(prev, 'ap', gm.week), opp);
        const won = gm.result.home > gm.result.away;
        const vibe = rs.vibe[a.id] ?? 0;
        const verdict = vibe >= 0.25 ? 'LOVED IT' : vibe >= -0.05 ? 'LIKED IT' : vibe >= -0.4 ? 'LUKEWARM' : 'LEFT COLD';
        visit = { game: gid, won, verdict, text: `${won ? 'THE' : 'A'} ${gm.result.home}-${gm.result.away} ${won ? 'WIN' : 'LOSS'} VS ${rank ? `#${rank} ` : ''}${SCHOOL(opp)}, WEEK ${gm.week}` };
      }
      // Flavor: a second voice in the recruitment when no fact names one (seeded, about half the time).
      if (!credits.length && side && nowStaff[side] !== rid && rng(`second:${a.id}`)() < 0.5) {
        credit(nowStaff[side], ['STAYED IN TOUCH ALL FALL', 'SAT IN ON THE OFFICIAL VISIT', 'WATCHED HIS FILM FIRST'][Math.floor(rng(`line:${a.id}`)() * 3)]);
      }
    }
    if (kind === 'transfer' && portal) {
      const why = portal.why?.[a.id];
      reasons = shares(why?.edge && Object.keys(why.edge).length ? why.edge : why?.terms);
      runner = why?.runner;
      promise = why?.promise === 'start' ? 'PROMISED A START' : why?.promise === 'snaps' ? 'PROMISED SNAPS' : undefined;
      if (why?.follow) {
        followed = { id: why.follow.id, role: why.follow.role, n: why.follow.n };
        credit(why.follow.id, `COACHED HIM AT ${ABBR(tr!)}`);
      } else if (why?.terms.COACHED) credit(nowStaff[g], 'KNEW HIM FROM BEFORE');
      recruiter = { id: nowStaff[g], role: g, what: 'LED THE PURSUIT' };
      if (side && reasons.slice(0, 2).some((r) => r.k === 'SCHEME')) credit(nowStaff[side], 'SOLD HIM ON THE SCHEME');
    }
    if (kind === 'walkon') recruiter = undefined;
    const ovr = overall(a.r, a.pos);
    const ar: ReviewArrival = {
      id: a.id, kind, name: athleteName(a).toUpperCase(), pos: a.pos, num: a.num, skin: a.skin, ovr, pot: a.potential, dev: a.dev, cls: classLabel(a),
      stars: a.stars, ...(p ? { rank: p.rank, posRank: p.posRank } : {}), city: a.hometown.city.toUpperCase(), st: stt,
      ...(kind === 'transfer' ? { from: tr } : {}), depth: depth.get(a.id) ?? a.pos, ...(slotOf.has(a.id) ? { slot: slotOf.get(a.id)! } : {}),
      reasons, ...(recruiter ? { recruiter } : {}), credits, ...(visit ? { visit } : {}), ...(homes.has(a.id) ? { inHome: true } : {}),
      ...(pipe ? { pipe } : {}), ...(followed ? { followed } : {}), ...(promise ? { promise } : {}), ...(flip ? { flip } : {}), ...(runner ? { runner } : {}),
      ...(week !== undefined ? { week } : {}), hook: '',
    };
    ar.hook = hookOf(ar, side);
    arrivals.push(ar);
    // The board: the lead recruiter's signees and star points; who followed whom; who bought into a scheme.
    const lead = recruiter && coachBy.get(recruiter.id);
    if (lead && kind !== 'walkon') {
      lead.signees.push(a.id);
      lead.pts += STAR_POINTS[a.stars] ?? 0;
    }
    if (followed) coachBy.get(followed.id)?.followed.push(a.id);
    if (side && reasons.slice(0, 2).some((r) => r.k === 'SCHEME')) coachBy.get(nowStaff[side])?.boughtIn.push(a.id);
  }
  const kindRank = { transfer: 0, hs: 1, walkon: 2 };
  arrivals.sort((x, y) => kindRank[x.kind] - kindRank[y.kind] || (x.kind === 'hs' ? (x.rank ?? 9999) - (y.rank ?? 9999) : y.ovr - x.ovr));

  // ---- who left: departures, the draft, the portal
  const draft = new Map((prev.history.find((h) => h.year === prev.year)?.draft ?? []).map((p) => [p.id, p]));
  const gone = new Map((prev.departures?.gone ?? []).filter((d) => d.team === u).map((d) => [d.id, d]));
  const out: ReviewLoss[] = [];
  const here = new Set(sq.athletes.map((a) => a.id));
  for (const r of before.roster) {
    if (here.has(r.id)) continue;
    const pk = draft.get(r.id);
    const d = gone.get(r.id);
    const to = portal?.commits[r.id];
    const e = portal?.entrants.find((x) => x.id === r.id);
    const why = pk ? `DRAFTED RD ${pk.round}, ${pk.city.toUpperCase()}` : d?.why === 'grad' ? 'GRADUATED' : d ? 'DECLARED, UNDRAFTED' : to && to !== u ? `TRANSFERRED TO ${ABBR(to)}` : e ? 'LEFT FBS' : 'LEFT THE ROSTER';
    out.push({ id: r.id, name: r.name, pos: r.pos, ovr: r.ovr, ...(r.slot ? { slot: r.slot } : {}), why, ...(to && to !== u ? { to } : {}) });
  }
  out.sort((a, b) => b.ovr - a.ovr);

  // ---- the rooms
  const newIds = new Set(arrivals.map((x) => x.id));
  const orders = positionOrders(sq);
  const rooms: ReviewRoom[] = GROUPS.map((g) => {
    const slots = START_SLOTS.filter((s) => slotGroup(s) === g);
    const beforeSt = before.roster.filter((r) => r.slot && slotGroup(r.slot) === g);
    const nowSt = slots.map((s) => st[s]).filter((a, i, all): a is Athlete => !!a && all.findIndex((x) => x?.id === a.id) === i);
    const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    const bef = mean(beforeSt.map((r) => r.ovr));
    const grownNow = mean(nowSt.map((a) => overall(a.r, a.pos)));
    const aft = mean(nowSt.map((a) => overall(a.r, a.pos) - gainOf(a.id)));
    const lost = out.filter((x) => groupOf(x.pos) === g);
    const fresh: ReviewRoom['fresh'] = [];
    for (const s of slots) {
      const now = st[s];
      const old = before.roster.find((r) => r.slot === s);
      if (!now || !old || old.id === now.id || before.roster.some((r) => r.id === now.id && r.slot)) continue;
      const left = out.find((x) => x.id === old.id);
      const moved = slotOf.get(old.id);
      const why = moved ? `MOVES TO ${moved}` : left ? left.why : here.has(old.id) ? 'BEATEN OUT' : 'GONE';
      const tr = prog[now.id]?.tr?.from;
      const who = tr && tr !== u ? `TRANSFER FROM ${ABBR(tr)}` : joinYear(now.id) === state.year ? 'TRUE FRESHMAN' : 'MOVES UP';
      fresh.push({ slot: s, id: now.id, name: athleteName(now).toUpperCase(), who, was: old.id, wasName: old.name, why });
    }
    const lostStarters = lost.filter((x) => x.slot).length;
    const need: ReviewRoom['need'] = !beforeSt.length ? 'SET'
      : lostStarters * 2 >= Math.max(1, beforeSt.length) && aft < bef - 1.5 ? 'GUTTED'
      : aft < bef - 1 ? 'THIN' : lost.length && aft >= bef ? 'RELOADED' : 'SET';
    const groupPos = [...orders.keys()].filter((p) => groupOf(p) === g);
    const dlist = groupPos.flatMap((p) => orders.get(p)!.map((a) => ({ id: a.id, name: athleteName(a).toUpperCase(), ovr: overall(a.r, a.pos), pos: a.pos as Position })));
    return {
      g, lost, added: sq.athletes.filter((a) => groupOf(a.pos) === g && newIds.has(a.id)).map((a) => a.id), fresh,
      before: r1(bef), after: r1(aft), grown: r1(grownNow), need, depth: dlist,
    };
  });

  // ---- pipelines: signees by state
  const states: OffseasonReview['states'] = {};
  const pipeNow = state.teamState[u]?.pipe ?? prev.teamState[u]?.pipe ?? {};
  for (const ar of arrivals) {
    if (ar.kind !== 'hs') continue;
    const x = (states[ar.st] ??= { n: 0, pipe: [r2(before.pipe[ar.st] ?? 0), r2(pipeNow[ar.st] ?? 0)] });
    x.n++;
    if (ar.pipe?.kind === 'coach' && ar.pipe.id) x.coach = ar.pipe.id;
  }
  for (const [s, v] of Object.entries(pipeNow)) if (!states[s] && v >= 0.1) states[s] = { n: 0, pipe: [r2(before.pipe[s] ?? 0), r2(v)] };

  // ---- growth
  const growth: ReviewGrowth[] = gains
    .filter((g) => here.has(g.athlete.id))
    .map((g) => {
      const a = sq.athletes.find((x) => x.id === g.athlete.id)!;
      return { id: a.id, name: athleteName(a).toUpperCase(), pos: a.pos, cls: classLabel(g.athlete), from: Math.round(g.from), to: Math.round(g.to), d: { ...g.d } as Record<string, number> };
    })
    .sort((a, b) => b.to - b.from - (a.to - a.from) || b.to - a.to);
  const bowl = prev.games.some((g) => (g.kind === 'bowl' || g.kind === 'cfp') && g.result && (g.home === u || g.away === u));

  // ---- the season behind it
  const trNow = teamRatingsRaw(sq);
  const units: OffseasonReview['season']['units'] = {
    OFF: [before.units.OFF, r1(trNow.off - unitGain(st, gainOf, 'off')), r1(trNow.off)],
    DEF: [before.units.DEF, r1(trNow.def - unitGain(st, gainOf, 'def')), r1(trNow.def)],
    ST: [before.units.ST, r1(trNow.st), r1(trNow.st)],
  };
  const preGrowth = r1(trNow.ovr - (0.45 * (trNow.off - units.OFF[1]) + 0.45 * (trNow.def - units.DEF[1])));
  const post = prev.games.filter((g) => (g.kind === 'bowl' || g.kind === 'cfp') && g.result && (g.home === u || g.away === u)).sort((a, b) => a.week - b.week).pop();
  let bowlText: string | undefined;
  if (post?.result) {
    const mine = post.home === u ? post.result.home : post.result.away;
    const theirs = post.home === u ? post.result.away : post.result.home;
    const opp = post.home === u ? post.away : post.home;
    bowlText = `${mine > theirs ? 'WON' : 'LOST'} THE ${(post.name ?? (post.kind === 'cfp' ? 'PLAYOFF' : 'BOWL')).toUpperCase()} ${mine}-${theirs} VS ${ABBR(opp)}`;
  }
  const ranks = rs ? classRanks(prev) : [];
  const classN = arrivals.filter((x) => x.kind === 'hs').length;
  const priorStanding = standingOf({ history: prev.history.filter((h) => h.year < prev.year) }, u);
  const slots = START_SLOTS.filter((x) => st[x]);
  const startersBack = slots.filter((x) => before.roster.some((r) => r.id === st[x].id && r.slot)).length;
  const review: OffseasonReview = {
    year: state.year, team: u,
    season: {
      w: before.w, l: before.l, ap: before.ap, ...(bowlText ? { bowl: bowlText } : {}), standing: [r1(priorStanding), r1(standingOf(prev, u))],
      classRank: ranks.findIndex((r) => r.team === u) + 1, classN, ovr: [before.ovr, preGrowth, r1(trNow.ovr)], units, back: startersBack, slots: slots.length,
    },
    arrivals, rooms, staff: coaches, left, states, out, growth, bowl, stories: [],
  };
  review.stories = storiesOf(review);
  state.review = review;
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const mean2 = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** A unit's growth: its starters' mean gain, weighted like the unit (close enough for the review's line). */
function unitGain(st: Record<string, Athlete>, gainOf: (id: string) => number, unit: 'off' | 'def'): number {
  const slots = START_SLOTS.filter((s) => s !== 'K' && s !== 'P' && st[s] && (['QB', 'RB', 'WR', 'TE', 'OL'].includes(groupOf(SLOT_POS[s])) === (unit === 'off')));
  return mean2(slots.map((s) => gainOf(st[s].id)));
}

/** A coach id's chair word when he's on no staff the review knows. */
function roleWordShort(id: string): string {
  const c = anyCoach(id);
  return c && 'role' in c ? String((c as { role: string }).role) : '';
}

/** One line on why he's here, most telling fact first. */
function hookOf(a: ReviewArrival, side: string | undefined): string {
  if (a.followed) return `FOLLOWED ${roleWord(a.followed.role === 'HC' ? 'HC' : a.followed.role)} ${coachLabel(a.followed.id)} FROM ${ABBR(a.from!)}`;
  if (a.flip) return `FLIPPED FROM ${SCHOOL(a.flip)}`;
  if (a.visit?.won && a.visit.verdict === 'LOVED IT') return `SOLD ON ${a.visit.text}`;
  if (a.slot) return a.kind === 'transfer' ? `STARTS AT ${a.slot} RIGHT AWAY` : `A TRUE FRESHMAN STARTER AT ${a.slot}`;
  if (a.pipe?.kind === 'coach' && a.pipe.id) return `${coachLabel(a.pipe.id)}'S ${a.st} PIPELINE`;
  const top = a.reasons[0];
  if (a.kind === 'walkon') return 'A WALK-ON. FILLS OUT THE ROOM';
  if (top) return `CAME FOR ${reasonLabel(top.k, a.kind, side)}`;
  return a.kind === 'transfer' ? `TRANSFER FROM ${ABBR(a.from!)}` : 'SIGNED ON SIGNING DAY';
}

/** The headline cards, most important first. */
function storiesOf(r: OffseasonReview): ReviewStory[] {
  const out: (ReviewStory & { w: number })[] = [];
  const name = (id: string) => r.arrivals.find((a) => a.id === id)?.name ?? r.rooms.flatMap((x) => x.depth).find((d) => d.id === id)?.name ?? '';
  const byId = new Map(r.arrivals.map((a) => [a.id, a]));
  // Replacing a star: a starter of `starStar`+ gone, and who has his slot now.
  for (const room of r.rooms) {
    for (const f of room.fresh) {
      const lost = room.lost.find((l) => l.id === f.was);
      if (!lost || lost.ovr < REVIEW.starStar - 8) continue;
      const now = room.depth.find((d) => d.id === f.id);
      out.push({
        kind: 'replace', title: `REPLACING ${lost.pos} ${lost.name}`, id: f.id, w: 10 + (lost.ovr - 70) / 5 + (lost.pos === 'QB' ? 4 : 0),
        lines: [`HE WAS ${lost.ovr} OVR. ${lost.why}`, `NOW: ${f.name}${now ? ` (${now.ovr})` : ''}, ${f.who}`],
      });
    }
  }
  for (const a of r.arrivals) {
    if (a.followed) {
      out.push({ kind: 'follow', title: 'FOLLOWED HIS COACH', id: a.id, w: 9 + (a.ovr - 70) / 10, lines: [`${a.pos} ${a.name}, ${a.ovr} OVR, FROM ${ABBR(a.from!)}`, `${a.followed.n} SEASON${a.followed.n > 1 ? 'S' : ''} UNDER ${coachLabel(a.followed.id)} THERE`] });
    }
    if (a.flip) out.push({ kind: 'flip', title: `FLIPPED FROM ${ABBR(a.flip)}`, id: a.id, w: 6 + a.stars, lines: [`${a.stars}-STAR ${a.pos} ${a.name}`, a.recruiter ? `${coachLabel(a.recruiter.id)} KEPT AFTER HIM` : 'HE CHANGED HIS MIND'] });
  }
  // A new coordinator, and the players who came for his scheme.
  for (const c of r.staff) {
    if (!c.hired) continue;
    if (c.role !== 'OC' && c.role !== 'DC') {
      // A new position coach (or head coach): where he came from, and what he's done already.
      const got = c.followed.length ? `${c.followed.length} FOLLOWED HIM: ${c.followed.slice(0, 2).map(name).join(', ')}` : c.signees.length ? `${c.signees.length} ARRIVAL${c.signees.length > 1 ? 'S' : ''} ALREADY HIS` : 'HIS ROOM IS HIS TO BUILD NOW';
      out.push({ kind: 'coach', title: `THE NEW ${roleWord(c.role)}: ${c.name}`, w: (c.role === 'HC' ? 9 : 6.5) + c.followed.length * 2, lines: [`HIRED FROM ${c.hired}`, got] });
      continue;
    }
    const n = c.boughtIn.length + c.followed.length + c.signees.length;
    out.push({
      kind: 'scheme', title: `THE NEW ${c.role}: ${c.name}`, w: 8 + c.boughtIn.length,
      lines: [`HIRED FROM ${c.hired}`, c.boughtIn.length ? `${c.boughtIn.length} CAME FOR HIS SCHEME: ${c.boughtIn.slice(0, 2).map(name).join(', ')}` : n ? `${n} ARRIVAL${n > 1 ? 'S' : ''} TIED TO HIM` : 'HIS FIRST CLASS COMES NEXT YEAR'],
    });
  }
  // Last season on the trail: a winner sells, a loser has to sell something else.
  const hs = r.arrivals.filter((a) => a.kind === 'hs');
  const forWin = hs.filter((a) => a.reasons.slice(0, 2).some((x) => x.k === 'WIN'));
  const visited = hs.filter((a) => a.visit?.won);
  const winning = r.season.w >= r.season.l + 3 || r.season.ap > 0;
  if (hs.length && (forWin.length || visited.length) && winning) {
    out.push({
      kind: 'win', title: `${r.season.w}-${r.season.l} SOLD THE CLASS`, w: 9 + forWin.length / 2,
      lines: [`${forWin.length} OF ${hs.length} SIGNEES CAME FOR A WINNER`, visited.length ? `${visited.length} VISITED FOR A WIN: ${visited.slice(0, 2).map((a) => a.name).join(', ')}` : `STANDING ${r.season.standing[0]} TO ${r.season.standing[1]}`],
    });
  } else if (hs.length && !winning) {
    const tally = new Map<string, number>();
    for (const a of hs) if (a.reasons[0]) tally.set(a.reasons[0].k, (tally.get(a.reasons[0].k) ?? 0) + 1);
    const top = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
    out.push({
      kind: 'win', title: `${hs.length} SIGNED AFTER ${r.season.w}-${r.season.l}`, w: 7,
      lines: [top ? `TOP REASON: ${REASON_LABEL[top[0]]} (${top[1]} OF ${hs.length})` : 'THE STAFF KEPT THE CLASS TOGETHER', `CLASS RANK NO. ${r.season.classRank}`],
    });
  }
  // A pipeline that delivered.
  const best = Object.entries(r.states).sort((a, b) => b[1].n - a[1].n)[0];
  if (best && best[1].n >= 3) {
    out.push({
      kind: 'pipeline', title: `THE ${best[0]} PIPELINE`, w: 6 + best[1].n,
      lines: [`${best[1].n} SIGNEES FROM ${best[0]}`, best[1].coach ? `${coachLabel(best[1].coach)}'S TERRITORY` : `PROGRAM PIPELINE ${Math.round(best[1].pipe[0] * 100)} TO ${Math.round(best[1].pipe[1] * 100)}`],
    });
  }
  // The best in-state signee.
  const local = hs.filter((a) => a.stars >= 4 && a.reasons.some((x) => x.k === 'HOME')).sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999))[0];
  if (local) out.push({ kind: 'hometown', title: 'KEPT HIM HOME', id: local.id, w: 7 + local.stars, lines: [`${local.stars}-STAR ${local.pos} ${local.name}`, `FROM ${local.city}, ${local.st}. NO. ${local.rank} NATIONALLY`] });
  // The biggest transfer.
  const featured = new Set(out.map((x) => x.id).filter(Boolean));
  const big = r.arrivals.filter((a) => a.kind === 'transfer' && !a.followed && !featured.has(a.id)).sort((a, b) => b.ovr - a.ovr)[0];
  if (big) out.push({ kind: 'transfer', title: 'THE BIG GET', id: big.id, w: 6 + (big.ovr - 70) / 4, lines: [`${big.pos} ${big.name}, ${big.ovr} OVR, FROM ${ABBR(big.from!)}`, big.hook] });
  // The recruiter of the year.
  const rec = [...r.staff].sort((a, b) => b.pts - a.pts)[0];
  if (rec && rec.signees.length >= 2) {
    const top = rec.signees.map((id) => byId.get(id)!).filter(Boolean).sort((a, b) => b.stars - a.stars || (a.rank ?? 9999) - (b.rank ?? 9999))[0];
    out.push({ kind: 'recruiter', title: 'TOP RECRUITER', w: 6.5, lines: [`${roleWord(rec.role)} ${rec.name}: ${rec.signees.length} SIGNEES, ${rec.pts} POINTS`, top ? `BEST GET: ${top.stars}-STAR ${top.pos} ${top.name}` : ''] });
  }
  // The best of each kind first, then the rest by weight.
  out.sort((a, b) => b.w - a.w);
  const kinds = new Set<string>();
  const first = out.filter((x) => !kinds.has(x.kind) && kinds.add(x.kind));
  const pick = [...first, ...out.filter((x) => !first.includes(x))].slice(0, REVIEW.storyMax);
  return pick.sort((a, b) => b.w - a.w).map(({ w: _w, ...s }) => s);
}

/** The athlete of an arrival or room entry now, for a sprite or a link. */
export function reviewAthlete(state: SeasonState, id: string): Athlete | undefined {
  return squadFor(state, state.config.userTeamId).athletes.find((a) => a.id === id) ?? generatedAthlete(id);
}
