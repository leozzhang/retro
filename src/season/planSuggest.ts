import { athleteName, starters } from '../data/depth';
import { overall, type Position } from '../data/positions';
import { COMPOSITION, STARTERS } from '../data/rosterGen';
import { prospect } from '../data/recruits';
import { teamById } from '../data/teams';
import { hunting, buildBoard, staffChart } from './portal';
import { portalHold, recruitRace, coverage } from './recruiting';
import type { RecruitPlan, SeasonState, StaffMeeting } from './types';
import { squadFor } from './world';

/**
 * The staff's suggestions for the recruiting plan's priorities (docs/RECRUIT_PLAN.md), each with its
 * reason in a plain line. In the season and before the portal: a starter who leaves after this season
 * (a senior) with nobody behind him within `gap` is MUST-GET; a room with more returning than it usually
 * carries is LIGHT. When the portal is open: the positions departures left short (`hunting`).
 */
export const SUGGEST = { gap: 6, must: 3, light: 2, over: 1 };

export interface Suggestion {
  pos: Position;
  pri: 1 | -1;
  why: string;
}

export function suggest(state: SeasonState): Suggestion[] {
  const team = state.config.userTeamId;
  const out: Suggestion[] = [];
  if (state.phase === 'offseason' && state.portal) {
    const board = buildBoard(state);
    const s = board.schools.get(team);
    if (!s) return out;
    const view = staffChart(state, s);
    for (const pos of hunting(state, team, view)) {
      const lost = (state.departures?.gone ?? []).filter((d) => d.team === team && d.pos === pos).sort((a, b) => b.ovr - a.ovr)[0];
      out.push({ pos, pri: 1, why: `${pos}: ${lost ? `LOST A ${lost.ovr}. ` : ''}THE BEST LEFT IS ${view.get(pos)?.[STARTERS[pos] - 1] ?? 'NOBODY'}` });
    }
    return out.slice(0, SUGGEST.must);
  }
  const squad = squadFor(state, team);
  const leaving = (y: string, sitting: unknown) => y === 'SR' && sitting !== true;
  const startersBy = new Map<Position, { name: string; ovr: number; leaves: boolean }[]>();
  for (const a of Object.values(starters(squad))) {
    const x = startersBy.get(a.pos) ?? [];
    x.push({ name: athleteName(a).toUpperCase(), ovr: overall(a.r, a.pos), leaves: leaving(a.year, a.sitting) });
    startersBy.set(a.pos, x);
  }
  const must: (Suggestion & { ovr: number })[] = [];
  for (const [pos, list] of startersBy) {
    const gone = list.filter((x) => x.leaves).sort((a, b) => b.ovr - a.ovr)[0];
    if (!gone) continue;
    const names = new Set(list.map((x) => x.name));
    const behind = squad.athletes
      .filter((a) => a.pos === pos && !names.has(athleteName(a).toUpperCase()) && !leaving(a.year, a.sitting))
      .map((a) => overall(a.r, a.pos))
      .sort((a, b) => b - a)[0];
    if (behind !== undefined && behind >= gone.ovr - SUGGEST.gap) continue;
    must.push({ pos, pri: 1, ovr: gone.ovr, why: `${pos}: ${gone.name} (SR, ${gone.ovr}) LEAVES. ${behind === undefined ? 'NOBODY BEHIND HIM' : `NEXT BEST ${behind}`}` });
  }
  out.push(...must.sort((a, b) => b.ovr - a.ovr).slice(0, SUGGEST.must).map(({ pos, pri, why }) => ({ pos, pri, why })));
  const light: Suggestion[] = [];
  for (const [pos, usual] of COMPOSITION) {
    if (out.some((x) => x.pos === pos) || pos === 'K' || pos === 'P' || pos === 'FB') continue;
    const back = squad.athletes.filter((a) => a.pos === pos && !leaving(a.year, a.sitting)).length;
    if (back >= usual + SUGGEST.over) light.push({ pos, pri: -1, why: `${pos}: ${back} RETURN, THE ROOM USUALLY CARRIES ${usual}` });
  }
  out.push(...light.slice(0, SUGGEST.light));
  return out;
}

/** The plan with the staff's suggested priorities (the rest of it as it was). */
export function withSuggestions(plan: RecruitPlan, list: Suggestion[]): RecruitPlan {
  const pri: Partial<Record<Position, number>> = {};
  for (const x of list) pri[x.pos] = x.pri;
  return { ...plan, pri };
}

/** A line of the staff's read at a meeting: `tone` good, bad or plain. */
export interface ReportLine {
  t: string;
  tone: 'good' | 'bad' | 'plain';
}

export const MEETING_TITLE: Record<StaffMeeting['kind'], string> = {
  spring: 'SPRING STAFF MEETING',
  mid: 'MIDSEASON STAFF MEETING',
  portal: 'PORTAL STAFF MEETING',
};

/**
 * What the staff brings to a meeting, in plain lines: SPRING the class's spots and who leaves; MIDSEASON
 * the commits against the need by position and the races for the head coach's own targets; PORTAL what
 * departures took and the spots held for transfers. The suggestions follow on the screen.
 */
export function staffReport(state: SeasonState, kind: StaffMeeting['kind']): ReportLine[] {
  const team = state.config.userTeamId;
  const rs = state.recruiting;
  const out: ReportLine[] = [];
  if (kind === 'portal') {
    const gone = (state.departures?.gone ?? []).filter((d) => d.team === team);
    const grads = gone.filter((d) => d.why === 'grad').length;
    out.push({ t: `DEPARTURES TOOK ${gone.length}: ${grads} GRADUATED, ${gone.length - grads} DECLARED`, tone: 'plain' });
    const best = [...gone].sort((a, b) => b.ovr - a.ovr).slice(0, 3);
    if (best.length) out.push({ t: `THE BIGGEST LOSSES: ${best.map((d) => `${d.pos} ${d.name.toUpperCase()} (${d.ovr})`).join(', ')}`, tone: 'bad' });
    const commits = Object.values(rs?.commits ?? {}).filter((t) => t === team).length;
    out.push({ t: `HIGH SCHOOL COMMITS: ${commits}. SPOTS HELD FOR TRANSFERS: ${portalHold(state, team)}`, tone: 'plain' });
    return out;
  }
  const cov = coverage(state);
  const need = cov.reduce((a, c) => a + c.need, 0);
  const commits = cov.reduce((a, c) => a + c.commits, 0);
  if (kind === 'spring') {
    out.push({ t: `THE ${(rs?.cls ?? state.year + 1)} CLASS: ABOUT ${Math.round(need)} SPOTS, ${portalHold(state, team)} OF THEM HELD FOR TRANSFERS`, tone: 'plain' });
    const short = cov.filter((c) => c.need >= 1.5).sort((a, b) => b.need - a.need).slice(0, 4);
    if (short.length) out.push({ t: `THE MOST SPOTS: ${short.map((c) => `${c.pos} ${Math.round(c.need)}`).join(', ')}`, tone: 'plain' });
    out.push({ t: 'THE SUMMER (CAMPS, OFFICIAL VISITS, THE FIRST OFFERS) RUNS ON THIS PLAN', tone: 'plain' });
    return out;
  }
  // Midseason.
  out.push({ t: `COMMITS: ${commits} OF ABOUT ${Math.round(need)} SPOTS`, tone: commits >= need * 0.5 ? 'good' : 'plain' });
  // Behind: a spot still open with fewer than two realistic offers out for each.
  const open = (c: (typeof cov)[number]) => Math.round(c.need - c.commits);
  const behind = cov.filter((c) => open(c) >= 1 && c.hc + c.staff - c.long < 2 * open(c)).sort((a, b) => open(b) - open(a)).slice(0, 3);
  const n = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 'S'}`;
  for (const c of behind) out.push({ t: `${c.pos}: ${n(open(c), 'SPOT')} STILL OPEN, ${n(c.hc + c.staff, 'OFFER')} OUT${c.long ? ` (${n(c.long, 'LONG SHOT')})` : ''}`, tone: 'bad' });
  const mine = [...new Set([...(rs?.top ?? []), ...(rs?.hc?.offers ?? [])])].filter((id) => !rs?.commits[id] && !rs?.signed[id]).slice(0, 4);
  for (const id of mine) {
    const p = prospect(id);
    const r = recruitRace(state, id);
    if (!p || !r) continue;
    const gap = r.rival ? r.v - r.rival.v : 1;
    out.push({ t: `${p.pos} ${athleteName(p.a).toUpperCase()} (${p.stars} STAR): ${!r.rival ? 'ONLY YOU ON HIM' : gap >= 0 ? `YOU LEAD ${teamById(r.rival.team).abbr}` : `${teamById(r.rival.team).abbr} LEADS`}`, tone: gap >= 0 ? 'good' : 'bad' });
  }
  return out;
}
