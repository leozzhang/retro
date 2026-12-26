import { beforeAll, describe, expect, it } from 'vitest';
import { anyCoach, buildStaff, coachAs } from './data/coaches';
import { prospect } from './data/recruits';
import { TEAMS, teamById } from './data/teams';
import { REACT, reactToDepartures } from './season/carousel';
import { COORD, coordBond, coordView, coordViews, drawOf, portalCoordTerm, recruitCoordTerm, SIDE_OF, sideOfPos } from './season/coordDraw';
import { groupOf } from './season/emphasis';
import { startOffseason } from './season/offseason';
import { buildBoard, entryOdds } from './season/portal';
import { carriedInterest, RECRUITING } from './season/recruiting';
import { defaultConfig, newSeason, simSeason } from './season/season';
import type { SeasonState } from './season/types';
import { baseRoster, staffFor } from './season/world';

/** One played-out open season, shared; each test takes a copy. */
let done: string;
const copy = (): SeasonState => JSON.parse(done);
const config = () => ({ ...defaultConfig('georgia'), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, portal: true, carousel: true, departures: true } });

beforeAll(() => {
  const s = newSeason(config(), 33);
  simSeason(s);
  done = JSON.stringify(s);
}, 120_000);

/** Runs `f` with COORD switched off, then back on. */
function off<T>(f: () => T): T {
  COORD.on = false;
  try {
    return f();
  } finally {
    COORD.on = true;
  }
}

describe('coordinators recruit', () => {
  it('every coordinator has a RECRUIT, generated or hired, and a promoted position coach keeps his own', () => {
    for (const t of TEAMS.slice(0, 20)) {
      const st = buildStaff(t);
      for (const side of ['OC', 'DC'] as const) expect(st[side].r.recruit).toBeGreaterThanOrEqual(30);
      expect(coachAs(st.QB.id, 'OC')!.r).toMatchObject({ recruit: st.QB.r.recruit });
    }
    const hire = anyCoach('georgia-oc.2026.1');
    expect(hire?.role).toBe('OC');
    expect((hire!.r as { recruit?: number }).recruit).toBeGreaterThan(0);
  });

  it('draws are centered within each tier; off, every term is zero', () => {
    const s = copy();
    const views = [...coordViews(s).values()];
    for (let tier = 1; tier <= 5; tier++) {
      const ts = TEAMS.filter((t) => t.profile.tier === tier).map((t) => coordView(s, t.id));
      const mean = ts.reduce((a, v) => a + v.draw.OC + v.draw.DC, 0) / (2 * ts.length);
      expect(Math.abs(mean)).toBeLessThan(0.05);
    }
    expect(views.some((v) => v.draw.OC > 1) && views.some((v) => v.draw.OC < -1)).toBe(true);
    // The schemes' pull is centered too.
    const qb = views.reduce((a, v) => a + (v.scheme.QB ?? 0), 0) / views.length;
    expect(Math.abs(qb)).toBeLessThan(0.002);
    off(() => {
      const v = coordView(copy(), 'georgia');
      expect(v.draw).toEqual({ OC: 0, DC: 0 });
      expect(portalCoordTerm(v, 'QB', { DEV: 0.3, WIN: 0.3 })).toBe(0);
      expect(recruitCoordTerm(v, 'WR')).toEqual({ draw: 0, flat: 0 });
    });
  });

  it('a candidate\'s draw matches his own in the chair, with a new hire\'s buzz', () => {
    const s = copy();
    const oc = staffFor(s, 'texas').OC;
    // On the hiring card he's a new hire: a draw above average counts 1 + fresh.
    const own = coordView(s, 'texas').draw.OC;
    expect(drawOf(s, oc.id, 'OC', oc.r.recruit!, teamById('texas').profile.tier)).toBeCloseTo(Math.min(COORD.cap, own > 0 ? own * (1 + COORD.fresh) : own), 6);
  });
});

describe('a coordinator\'s pull in the portal', () => {
  it('a higher draw on his side lowers his own players\' odds of leaving, and only on his side', () => {
    const s = copy();
    startOffseason(s);
    const u = s.config.userTeamId;
    const board = buildBoard(s);
    const own = board.schools.get(u)!;
    const roster = baseRoster(s, u);
    const offense = roster.find((a) => sideOfPos(a.pos) === 'OC' && a.year !== 'SR')!;
    const defense = roster.find((a) => sideOfPos(a.pos) === 'DC' && a.year !== 'SR')!;
    const base = own.cv!;
    const at = (oc: number) => {
      own.cv = { ...base, draw: { OC: oc, DC: base.draw.DC } };
      return { o: entryOdds(s, board, offense.id).p, d: entryOdds(s, board, defense.id).p };
    };
    const lo = at(-2);
    const hi = at(2);
    expect(hi.o).toBeLessThan(lo.o);
    expect(hi.d).toBeCloseTo(lo.d, 9);
    own.cv = base;
  });
});

describe('when a coordinator leaves', () => {
  it('the players who grew under him take it hardest; stagnant veterans barely; off, the old flat reaction', () => {
    const s = copy();
    startOffseason(s);
    const u = s.config.userTeamId;
    const oc = staffFor(s, u).OC.id;
    const offense = baseRoster(s, u).filter((a) => SIDE_OF[groupOf(a.pos)] === 'OC' && a.year !== 'FR');
    const [riser, flat] = offense;
    // His last season: one grew 8 under this OC, the other stood still.
    for (const [a, gain] of [[riser, 8], [flat, 0]] as const) {
      const row = s.careers![a.id].seasons.find((r) => r.year === s.year)!;
      row.ovr1 = row.ovr0 + gain;
    }
    const years = 2;
    expect(coordBond(s, riser, u, oc, 'OC', years)).toBeGreaterThan(coordBond(s, flat, u, oc, 'OC', years) + 0.4);

    const fire = (st: SeasonState) => {
      st.carousel = { open: [], offers: {}, declined: {}, talks: {}, talksLeft: 0, moved: [], log: [], was: { [`${u}:OC`]: oc } };
      (st.teamState[u] ??= {}).staff = { ...(st.teamState[u].staff ?? {}), OC: 'texas-oc' };
      reactToDepartures(st);
      return (id: string) => st.teamState[u].progress![id].cl!;
    };
    const on = fire(structuredClone(s));
    expect(on(riser.id).role).toBe('OC');
    expect(on(riser.id).x!).toBeGreaterThan(on(flat.id).x! + 0.3);
    expect(on(riser.id).x!).toBeLessThanOrEqual(REACT.entryBy.coord + 1e-9);
    const old = off(() => fire(structuredClone(s)));
    expect(old(riser.id).x).toBeUndefined();
    expect(old(flat.id).bond).toBeGreaterThanOrEqual(0.33);
  });

  it('he brings the prospects his old school was working on his side; off, none of his', () => {
    const s = copy();
    startOffseason(s);
    const rs = s.recruiting!;
    const u = s.config.userTeamId;
    const open = (id: string, m: Record<string, number>) => !rs.commits[id] && !rs.signed[id] && (m[u] ?? 0) > 0;
    s.carousel = { open: [], offers: {}, declined: {}, talks: {}, talksLeft: 0, moved: [], log: [], was: { [`${u}:OC`]: staffFor(s, 'texas').OC.id } };
    const worked = Object.entries(rs.interest).filter(([id, m]) => open(id, m) && SIDE_OF[groupOf(prospect(id)!.pos)] === 'OC').map(([id]) => id);
    const theirs = Object.entries(rs.interest).filter(([id, m]) => open(id, m) && SIDE_OF[groupOf(prospect(id)!.pos)] === 'DC').map(([id]) => id);
    expect(worked.length).toBeGreaterThan(0);
    const carried = carriedInterest(s);
    for (const id of worked) expect(carried[id]?.texas).toBeCloseTo(COORD.carry * rs.interest[id][u], 1);
    for (const id of theirs) expect(carried[id]?.texas).toBeUndefined();
    off(() => expect(Object.keys(carriedInterest(s)).length).toBe(0));
    expect(RECRUITING.carry.group).toBeGreaterThan(0);
  });
});

describe('staff churn', () => {
  it('counts coordinator changes past the first over three seasons, and costs appeal', () => {
    const s = copy();
    const u = s.config.userTeamId;
    expect(coordView(s, u).churn).toBe(0);
    // Two new coordinators now, after a different OC last season: three changes.
    const careers = (s.coachCareers ??= {});
    const prev = { year: s.year - 1, team: u, role: 'OC' as const, r: { scout: 50 }, w: 6, l: 6 };
    (careers['georgia-oc.2020.1'] ??= { seasons: [] }).seasons.push(prev);
    (s.teamState[u] ??= {}).staff = { OC: 'texas-oc', DC: 'texas-dc' };
    s.history.push({ ...s.history[s.history.length - 1] } as never);
    const v = coordView(s, u);
    expect(v.changes).toBe(3);
    expect(v.churn).toBe(2);
    const a = baseRoster(s, u)[0];
    expect(portalCoordTerm({ ...v, draw: { OC: 0, DC: 0 }, scheme: {} }, a.pos, { DEV: 0.3, WIN: 0.3 })).toBeCloseTo(-2 * COORD.churn, 9);
  });
});
