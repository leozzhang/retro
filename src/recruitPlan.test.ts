import { describe, expect, it } from 'vitest';
import { prospect } from './data/recruits';
import { REGION } from './data/fbs/geo';
import { TEAM_STATE } from './data/fbs/geo';
import { PORTAL, portalBudget } from './season/portal';
import { BUCKETS, DEFAULT_PLAN, DIALS, hoursOf, makeupScore, PLAN, setPlan, staffTime, TRAITS, withDial } from './season/recruitPlan';
import { inHomeCap, offerCap, portalHold, recruitSchools, RECRUITING } from './season/recruiting';
import { advanceWeek, defaultConfig, newSeason } from './season/season';
import type { RecruitPlan, SeasonState } from './season/types';
import { seasonAfter } from './testSeasons';

/** The recruiting plan (docs/RECRUIT_PLAN.md): staff time that moves, never grows, and dials that do what they say. */
const team = 'georgia';
const make = () => newSeason({ ...defaultConfig(team), length: 'open' as const }, 21);
const opened = () => seasonAfter(`plan:${team}:21`, make, 0);

/** Every plan the dials allow (traits and priorities aside). */
function allPlans(): RecruitPlan[] {
  let out: RecruitPlan[] = [{ ...DEFAULT_PLAN }];
  for (const d of DIALS) out = out.flatMap((p) => d.steps.map((_, i) => ({ ...p, [d.id]: i })));
  return out;
}

describe('staff time', () => {
  it('every plan spends the same hours; none goes negative', () => {
    const total = BUCKETS.reduce((s, b) => s + PLAN.hours[b], 0);
    const plans = allPlans();
    expect(plans.length).toBe(DIALS.reduce((n, d) => n * d.steps.length, 1));
    for (const p of plans) {
      const h = hoursOf(p);
      expect(BUCKETS.reduce((s, b) => s + h[b], 0)).toBe(total);
      for (const b of BUCKETS) expect(h[b]).toBeGreaterThanOrEqual(0);
    }
    for (const d of DIALS) for (const m of d.moves) expect(Object.values(m).reduce((s, x) => s + (x ?? 0), 0)).toBe(0);
  });

  it('the default plan is today\'s staff: the same constants', () => {
    const t = staffTime(DEFAULT_PLAN);
    expect(t).toEqual(staffTime(undefined));
    expect(t.contacts).toBe(RECRUITING.contacts);
    expect(t.hold).toBe(RECRUITING.portalHold);
    expect(t.inHomes).toBe(RECRUITING.inHome.n);
    expect(t.summerVisits).toBe(Math.ceil(RECRUITING.visit.n / 2));
    expect(t.offerMult).toBe(RECRUITING.offerMult);
    expect(t.boardMult).toBe(RECRUITING.board.mult);
    expect(t.rank).toBe(RECRUITING.board.rank);
    expect(t.flipRank).toBe(RECRUITING.board.flip);
    expect(t.pace).toBe(RECRUITING.pace(0, true));
    expect(t.portal).toEqual({ coachTargets: PORTAL.coachTargets, calls: PORTAL.calls, visits: PORTAL.visits });
    expect([t.evalMul, t.outMul, t.makeupW, t.potW]).toEqual([1, 1, 0, 0.4]);
    // A plan set back to the default is stored as none.
    const s = opened();
    setPlan(s, withDial(DEFAULT_PLAN, 'mix', 2));
    expect(s.teamState[team].rplan).toBeDefined();
    setPlan(s, { ...DEFAULT_PLAN, traits: { off: 'none' }, pri: { QB: 0 } });
    expect(s.teamState[team].rplan).toBeUndefined();
  });

  it('the dials move the numbers they say', () => {
    const portal = staffTime(withDial(undefined, 'mix', 2));
    expect(portal.hold).toBe(8);
    expect(portal.contacts).toBe(RECRUITING.contacts - 1);
    expect(portal.portal.calls).toBeGreaterThan(PORTAL.calls);
    const hs = staffTime(withDial(undefined, 'mix', 0));
    expect(hs.contacts).toBe(RECRUITING.contacts + 1);
    expect(hs.portal.visits).toBeLessThan(PORTAL.visits);
    expect(staffTime(withDial(undefined, 'talent', 2)).evalMul).toBeGreaterThan(1);
    expect(staffTime(withDial(undefined, 'geo', 0)).outMul).toBeLessThan(1);
    expect(staffTime(withDial(undefined, 'shape', 0)).inHomes).toBeGreaterThan(RECRUITING.inHome.n);
    const late = staffTime(withDial(undefined, 'timing', 2));
    expect(late.inHomes).toBeGreaterThan(RECRUITING.inHome.n);
    expect(late.summerVisits).toBeLessThan(Math.ceil(RECRUITING.visit.n / 2));
    expect(TRAITS).toContain('speed');
  });
});

describe('the plan in the cycle', () => {
  it('CLASS MIX sets the hold, the class and the portal budget; VISITS time the in-homes and offers', () => {
    const s = opened();
    const before = recruitSchools(s).get(team)!.target;
    setPlan(s, withDial(undefined, 'mix', 2));
    expect(portalHold(s, team)).toBe(8);
    expect(recruitSchools(s).get(team)!.target).toBe(before - 3);
    expect(portalBudget(s, team).calls).toBeGreaterThan(PORTAL.calls);
    expect(portalBudget(s, 'alabama')).toEqual({ coachTargets: PORTAL.coachTargets, calls: PORTAL.calls, visits: PORTAL.visits });
    setPlan(s, withDial(undefined, 'shape', 0));
    expect(inHomeCap(s, team)).toBeGreaterThan(RECRUITING.inHome.n);
    expect(offerCap(s)).toBeLessThan(Math.ceil(recruitSchools(s).get(team)!.target * RECRUITING.offerMult));
  });

  it('priorities move spots between positions and keep the class its size', () => {
    const s = opened();
    const need = new Map(recruitSchools(s).get(team)!.need);
    setPlan(s, { ...DEFAULT_PLAN, pri: { QB: 1, WR: -1 } });
    const now = recruitSchools(s).get(team)!.need;
    const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
    // The same class (commits come off each position after, floored at 0).
    expect(sum(now)).toBeCloseTo(sum(need), 1);
    expect(now.get('QB')! / sum(now)).toBeGreaterThan(need.get('QB')! / sum(need));
    expect(now.get('WR')! / sum(now)).toBeLessThan(need.get('WR')! / sum(need));
  });

  /** The user's board after three weeks (a board refresh) under a plan. */
  const boardUnder = (plan: RecruitPlan): string[] => {
    const s: SeasonState = opened();
    setPlan(s, plan);
    for (let w = 0; w < 3; w++) advanceWeek(s);
    return (s.recruiting!.boards[team] ?? []).filter((id) => !s.recruiting!.commits[id]);
  };
  const mean = (ids: string[], f: (id: string) => number) => ids.reduce((a, id) => a + f(id), 0) / Math.max(1, ids.length);

  it('TALENT, MAKEUP and GEOGRAPHY change who the staff works', { timeout: 200_000 }, () => {
    const room = (id: string) => prospect(id)!.a.potential - prospect(id)!.level;
    expect(mean(boardUnder(withDial(undefined, 'talent', 2)), room)).toBeGreaterThan(mean(boardUnder(withDial(undefined, 'talent', 0)), room));
    const makeup = (id: string) => makeupScore(prospect(id)!.a);
    expect(mean(boardUnder(withDial(undefined, 'makeup', 2)), makeup)).toBeGreaterThan(mean(boardUnder(DEFAULT_PLAN), makeup));
    const home = TEAM_STATE[team]!;
    const near = (id: string) => (REGION[prospect(id)!.a.hometown.state] === REGION[home] ? 1 : 0);
    expect(mean(boardUnder(withDial(undefined, 'geo', 0)), near)).toBeGreaterThan(mean(boardUnder(withDial(undefined, 'geo', 2)), near));
  });
});
