import { beforeAll, describe, expect, it } from 'vitest';
import { generatedAthlete } from './data/depth';
import { parseRecruit, prospect, recruitPool, recruitSalt } from './data/recruits';
import { freshmanLevel, joinYear } from './data/rosterGen';
import { TEAMS, teamById } from './data/teams';
import { advanceOffseason, startOffseason } from './season/offseason';
import { buildBoard, MIN_COUNT, openSpots, overCap, PORTAL, releaseForPortal, rosterRoom } from './season/portal';
import {
  carriedInterest, classRanks, commitsOf, evaluation, heldSpots, nextHomeGame, offerCap, portalHold, RECRUITING, recruitSchools, recruitsReact, recruitWeek,
  releasable, setHold, toggleOffer, toggleVisit,
} from './season/recruiting';
import { advanceWeek, defaultConfig, newSeason, nextSeason, seasonOver, simSeason } from './season/season';
import type { SeasonState } from './season/types';
import { baseRoster, headCoachFor, squadFor, staffFor } from './season/world';
import { groupOf } from './season/emphasis';

/** One played-out open season, shared; each test takes a copy. */
let done: string;
const copy = (): SeasonState => JSON.parse(done);
const config = () => ({ ...defaultConfig('georgia'), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, carousel: true, departures: true } });

/** Through the offseason to the stage given (signing day not yet run). */
function toStage(s: SeasonState, stage: 'signing' | 'portal'): SeasonState {
  startOffseason(s);
  while (s.offseason?.stage !== stage) advanceOffseason(s);
  return s;
}

beforeAll(() => {
  const s = newSeason(config(), 21);
  simSeason(s);
  done = JSON.stringify(s);
}, 120_000);

describe('the prospect pool', () => {
  it('ranks a class into 32 five-stars, 398 four-stars and 1,800 three-stars, rebuilt from each id', () => {
    const salt = recruitSalt(5);
    const pool = recruitPool(2027, salt);
    const count = (n: number) => pool.list.filter((p) => p.stars === n).length;
    expect([count(5), count(4), count(3)]).toEqual([32, 398, 1800]);
    expect(pool.list.map((p) => p.rank)).toEqual(pool.list.map((_, i) => i + 1));
    const p = pool.list[40];
    expect(parseRecruit(p.id)).toMatchObject({ cls: 2027, salt });
    expect(joinYear(p.id)).toBe(2027);
    expect(generatedAthlete(p.id)).toBe(p.a);
    expect(p.a.year).toBe('FR');
    // Stars mean something on average, though the services miss.
    const level = (n: number) => pool.list.filter((x) => x.stars === n).reduce((a, x) => a + x.level, 0) / count(n);
    expect(level(5)).toBeGreaterThan(level(4));
    expect(level(4)).toBeGreaterThan(level(3));
    expect(level(3)).toBeGreaterThan(level(2));
    const misses = pool.list.filter((x) => x.stars <= 3 && x.level > level(4)).length;
    expect(misses).toBeGreaterThan(20);
    // Another career's class is someone else.
    expect(recruitPool(2027, recruitSalt(6)).list[0].a.last + recruitPool(2027, recruitSalt(6)).list[1].a.last).not.toBe(pool.list[0].a.last + pool.list[1].a.last);
  });

  it('raw prospects: the bottom of a new career\'s class has more room; an old salt\'s class rolls as before', () => {
    const room = (salt: string) => {
      const low = recruitPool(2027, salt).list.slice(-900);
      return low.reduce((a, x) => a + x.a.potential - x.level, 0) / low.length;
    };
    const fresh = recruitSalt(5);
    expect(fresh).toHaveLength(6);
    // An old career's salt (4 characters) has no raw prospects: its players rebuild unchanged.
    expect(room(fresh) - room(fresh.slice(2))).toBeGreaterThan(0.5);
    const top = (salt: string) => recruitPool(2027, salt).list.slice(0, 300).reduce((a, x) => a + x.a.potential - x.level, 0) / 300;
    expect(Math.abs(top(fresh) - top(fresh.slice(2)))).toBeLessThan(1);
  });
});

describe('the cycle', () => {
  it('opens with the season: every staff has a board, early deciders commit; a one-season game has none', () => {
    const s = newSeason(config(), 3);
    const rs = s.recruiting!;
    expect(rs.cls).toBe(s.year + 1);
    for (const t of TEAMS) expect((rs.boards[t.id] ?? []).length).toBeGreaterThan(5);
    expect(Object.keys(rs.commits).length).toBeGreaterThan(150);
    expect(newSeason(defaultConfig('georgia'), 3).recruiting).toBeUndefined();
  });

  it('a saved cycle continues identically', () => {
    const s = newSeason(config(), 4);
    for (let i = 0; i < 6; i++) advanceWeek(s);
    const c = JSON.parse(JSON.stringify(s)) as SeasonState;
    for (let i = 0; i < 4; i++) {
      advanceWeek(s);
      advanceWeek(c);
    }
    expect(JSON.stringify(c.recruiting)).toBe(JSON.stringify(s.recruiting));
  }, 60_000);

  it('the user offers within a cap and hosts visitors at the next home game, who react to it', () => {
    const s = newSeason({ ...config(), delegate: { depthChart: true, gamePlan: true } }, 8);
    const rs = s.recruiting!;
    const u = s.config.userTeamId;
    const open = recruitPool(rs.cls, rs.salt).list.filter((p) => !rs.commits[p.id] && !(rs.offers[u] ?? []).includes(p.id));
    // His offers take the staff's places at the cap; once they're all his, he's full.
    let i = 0;
    const live = () => (rs.offers[u] ?? []).filter((id) => !rs.commits[id] || rs.commits[id] === u);
    while (live().some((id) => !rs.hc?.offers?.includes(id) && !rs.commits[id]) || live().length < offerCap(s)) expect(toggleOffer(s, open[i++].id)).toBe('offered');
    expect(live().length).toBeLessThanOrEqual(offerCap(s));
    expect(toggleOffer(s, open[i].id)).toBe('full');
    // An offer still standing (an offer can land a commit, or lose him to another school, at once).
    expect(toggleOffer(s, rs.offers[u]!.find((id) => rs.commits[id] !== u)!)).toBe('withdrawn');
    const g = nextHomeGame(s)!;
    const guests = open.slice(1).filter((p) => !rs.ov[p.id]?.includes(u) && (rs.ov[p.id]?.length ?? 0) < 5).slice(0, 3);
    for (const p of guests) expect(toggleVisit(s, p.id)).toBe('hosted');
    while (s.week <= g.week) advanceWeek(s);
    for (const p of guests) {
      if (rs.signed[p.id]) continue;
      expect(rs.ov[p.id]).toContain(u);
      expect(rs.vibe[p.id]).toBeDefined();
    }
    expect(s.news.some((n) => n.kind === 'recruiting' && n.text.startsWith('VISIT:'))).toBe(true);
  }, 60_000);

  it("the position coach's evaluation is words only, and only after he's spent time on a prospect", () => {
    const s = copy();
    const rs = s.recruiting!;
    const u = s.config.userTeamId;
    const board = rs.boards[u] ?? [];
    expect(board.length).toBeGreaterThan(10);
    for (const id of board) {
      const ev = evaluation(s, id);
      if (!rs.effort[id]) {
        expect(ev).toBeUndefined();
        continue;
      }
      expect(['WILL PLAY EARLY', 'NEEDS A YEAR', 'DEVELOPMENTAL PROJECT']).toContain(ev!.ready);
      expect(['SPECIAL', 'ALL-CONFERENCE TALENT', 'STARTER', 'DEPTH PIECE']).toContain(ev!.ceiling);
      expect(['HUNCH', 'FAIRLY SURE', 'CONVINCED']).toContain(ev!.sure);
      for (const n of ev!.notes) expect(n).not.toMatch(/\d/);
    }
  });

  it('commits sign early mostly, some decommit and flip; the early period is binding', () => {
    const rs = copy().recruiting!;
    const commits = rs.log.filter((e) => e.kind === 'commit').length;
    const decommits = rs.log.filter((e) => e.kind === 'decommit').length;
    expect(decommits / commits).toBeGreaterThan(0.05);
    expect(decommits / commits).toBeLessThan(0.25);
    expect(rs.log.some((e) => e.kind === 'commit' && e.from)).toBe(true);
    const early = Object.keys(rs.signed).length;
    expect(early / Object.keys(rs.commits).length).toBeGreaterThan(0.6);
    for (const [id, t] of Object.entries(rs.signed)) expect(rs.commits[id]).toBe(t);
  });
});

describe('signing day and arrival', () => {
  it('a coach leaving shakes his commits loose, and his new school picks up interest', () => {
    const s = copy();
    startOffseason(s);
    const rs = s.recruiting!;
    // Pretend the user's head coach left for Texas: his unsigned commits react.
    const u = s.config.userTeamId;
    const open = Object.entries(rs.commits).filter(([id, t]) => t === u && !rs.signed[id]).map(([id]) => id);
    // Thirty commits: each decommits at 15-40%, so a dozen can all stay by chance (a few % of fixtures).
    for (const [id, t] of Object.entries(rs.commits)) if (!rs.signed[id] && t !== u && open.length < 30) {
      rs.commits[id] = u;
      open.push(id);
    }
    s.carousel = { ...(s.carousel ?? { open: [], offers: {}, declined: {}, talks: {}, talksLeft: 0, moved: [], log: [] }), was: { [`${u}:HC`]: headCoachFor(s, 'texas').id } };
    const before = open.map((id) => rs.interest[id]?.texas ?? 0);
    recruitsReact(s);
    const gone = open.filter((id) => rs.commits[id] !== u).length;
    expect(gone).toBeGreaterThan(0);
    open.forEach((id, i) => expect(rs.interest[id]?.texas ?? 0).toBeGreaterThan(before[i]));
  });

  it('a coach who moves brings the uncommitted prospects he was working; carry 0 brings none', () => {
    const s = copy();
    startOffseason(s);
    const rs = s.recruiting!;
    const u = s.config.userTeamId;
    // A group with an uncommitted prospect we built interest with; pretend another school's coach there was ours
    // when the carousel opened: he has moved from us to that school.
    const open = (id: string, m: Record<string, number>) => !rs.commits[id] && !rs.signed[id] && (m[u] ?? 0) > 0;
    const first = Object.entries(rs.interest).find(([id, m]) => open(id, m))!;
    const g = groupOf(prospect(first[0])!.pos);
    // No chairs open: an open chair still lists the coach who left it, and doesn't count as his.
    // Texas, or the first school whose coach there sits in no other chair (a chair he left still lists him
    // until the carousel fills it, and this clears the open chairs).
    const chairs = (id: string) => TEAMS.filter((t) => staffFor(s, t.id)[g].id === id).length;
    const to = ['texas', ...TEAMS.map((t) => t.id)].find((t) => t !== u && chairs(staffFor(s, t)[g].id) === 1)!;
    s.carousel = { ...(s.carousel ?? { offers: {}, declined: {}, talks: {}, talksLeft: 0, moved: [], log: [] }), open: [], was: { [`${u}:${g}`]: staffFor(s, to)[g].id } };
    const worked = Object.entries(rs.interest).filter(([id, m]) => open(id, m) && groupOf(prospect(id)!.pos) === g).map(([id]) => id);
    expect(worked.length).toBeGreaterThan(0);
    const carried = carriedInterest(s);
    for (const id of worked) expect(carried[id]?.[to]).toBeCloseTo(RECRUITING.carry.group * rs.interest[id][u], 1);
    const was = { ...RECRUITING.carry };
    RECRUITING.carry.group = 0;
    RECRUITING.carry.head = 0;
    try {
      expect(Object.keys(carriedInterest(s)).length).toBe(0);
    } finally {
      Object.assign(RECRUITING.carry, was);
    }
  });

  it('signing day settles the class: signees join their rosters as freshmen next season, rosters fit', () => {
    const s = toStage(copy(), 'signing');
    advanceOffseason(s);
    const rs = s.recruiting!;
    const signed = Object.entries(rs.signed);
    expect(signed.length).toBeGreaterThan(TEAMS.length * 15);
    expect(Object.keys(rs.commits).length).toBe(signed.length);
    const seen = new Set<string>();
    for (const [id, team] of signed) {
      expect(seen.has(id)).toBe(false);
      seen.add(id);
      expect(baseRoster(s, team).some((a) => a.id === id)).toBe(true);
    }
    expect(classRanks(s)[0].n).toBeGreaterThan(15);
    // The portal and the placeholder fill: every roster to the cap, minimums met; no signee transfers.
    let next = s;
    while (next.phase === 'offseason') next = advanceOffseason(next);
    for (const t of TEAMS) {
      const roster = baseRoster(next, t.id);
      expect(roster.length).toBe(PORTAL.rosterMax);
      for (const [pos, min] of Object.entries(MIN_COUNT)) expect(roster.filter((a) => a.pos === pos).length).toBeGreaterThanOrEqual(min);
    }
    for (const e of s.portal!.entrants) expect(joinYear(e.id)).not.toBe(s.year + 1);
    const [id, team] = signed.find(([, t]) => t === 'georgia') ?? signed[0];
    const a = squadFor(next, team).athletes.find((x) => x.id === id)!;
    expect(a.year).toBe('FR');
    expect(next.careers?.[id]?.story.some((e) => e.kind === 'signed')).toBe(true);
    // And the next season opens a new cycle for the class after.
    expect(next.recruiting!.cls).toBe(next.year + 1);
  }, 120_000);

  it('each tier signs near its generated-freshman level', () => {
    const s = toStage(copy(), 'signing');
    advanceOffseason(s);
    const rs = s.recruiting!;
    const gap = [0, 0, 0, 0, 0];
    const n = [0, 0, 0, 0, 0];
    for (const [id, team] of Object.entries(rs.signed)) {
      const p = prospect(id)!;
      const tier = teamById(team).profile.tier - 1;
      gap[tier] += p.level - freshmanLevel(teamById(team).profile, p.pos);
      n[tier]++;
    }
    const off = gap.map((g, i) => g / n[i]);
    // Tiers 1-4 within 2.5 in any one cycle (the season report checks 1.5 over a career); tier 5 signs tier 4's leftovers (docs/RECRUITING.md flags it).
    for (const x of off.slice(0, 4)) expect(Math.abs(x), off.map((v) => v.toFixed(2)).join(' ')).toBeLessThan(2.5);
    expect(Math.abs(off[4]), off.map((v) => v.toFixed(2)).join(' ')).toBeLessThan(5);
  }, 120_000);
});

describe('the portal before signing day', () => {
  it('the early period signs at most the planned class; the portal opens with the hold free and no roster over the cap', () => {
    const s = copy();
    const rs = s.recruiting!;
    const schools = recruitSchools(s);
    for (const t of TEAMS) {
      const signed = Object.entries(rs.signed).filter(([, x]) => x === t.id).length;
      expect(signed).toBeLessThanOrEqual(schools.get(t.id)!.target);
      expect(rs.plan![t.id]).toBe(schools.get(t.id)!.target);
    }
    toStage(s, 'portal');
    expect(s.offseason!.round).toBe(0);
    // The early signees are on their rosters; open commits within the plan hold spots.
    for (const [id, team] of Object.entries(rs.signed)) expect(baseRoster(s, team).some((a) => a.id === id)).toBe(true);
    expect(overCap(s)).toEqual([]);
    const board = buildBoard(s);
    let free = 0;
    for (const t of TEAMS) {
      expect(baseRoster(s, t.id).length + heldSpots(s, t.id)).toBeLessThanOrEqual(PORTAL.rosterMax + 1);
      free += rosterRoom(board, t.id);
    }
    // Before anyone enters, a school has about its hold free (less over-commits and departures under plan, plus early entrants).
    expect(free / TEAMS.length).toBeGreaterThan(RECRUITING.portalHold - 2);
  }, 120_000);

  it('signing day runs after the portal and fills only the room left; then the season starts at 85', () => {
    const s = toStage(copy(), 'portal');
    while (s.offseason!.stage === 'portal') advanceOffseason(s);
    expect(s.offseason!.stage).toBe('signing');
    expect(s.recruiting!.gone).toBeUndefined();
    advanceOffseason(s);
    for (const t of TEAMS) expect(baseRoster(s, t.id).length).toBeLessThanOrEqual(PORTAL.rosterMax);
    const short = TEAMS.reduce((a, t) => a + PORTAL.rosterMax - baseRoster(s, t.id).length, 0) / TEAMS.length;
    // Placeholder freshmen fill what's left: a couple a team.
    expect(short).toBeLessThan(3);
    const next = advanceOffseason(s);
    expect(next).not.toBe(s);
    for (const t of TEAMS) expect(baseRoster(next, t.id).length).toBe(PORTAL.rosterMax);
  }, 120_000);

  it('the hold dial plans a smaller class, and releasing a commit frees a portal spot', () => {
    const s = copy();
    const u = s.config.userTeamId;
    s.recruiting!.plan = undefined;
    const before = recruitSchools(s).get(u)!.target;
    setHold(s, portalHold(s, u) + 3);
    expect(recruitSchools(s).get(u)!.target).toBe(before - 3);
    setHold(s, 99);
    expect(portalHold(s, u)).toBe(RECRUITING.holdMax);
    const t = toStage(copy(), 'portal');
    advanceOffseason(t);
    const ids = releasable(t);
    if (!ids.length) return;
    const room = rosterRoom(buildBoard(t), u);
    const open = openSpots(buildBoard(t), u);
    const held = heldSpots(t, u);
    const id = ids[ids.length - 1];
    expect(releaseForPortal(t, id)).toBe(true);
    expect(t.recruiting!.commits[id]).toBeUndefined();
    const board = buildBoard(t);
    // A commit within the plan frees a roster spot; either way the hold (and the spots open to transfers) grows.
    expect(rosterRoom(board, u)).toBe(room + (held > heldSpots(t, u) ? 1 : 0));
    expect(openSpots(board, u)).toBeGreaterThanOrEqual(open);
    expect(commitsOf(t, u).open).toBe(ids.length - 1);
    expect(releaseForPortal(t, id)).toBe(false);
  }, 120_000);

  it('an old save at signing day, before the portal, opens the portal first and signs once', () => {
    const s = copy();
    startOffseason(s);
    while (s.offseason?.stage !== 'portal') advanceOffseason(s);
    // Wind it back to how the old order saved it: signing day open, no portal yet.
    s.portal = undefined;
    s.offseason!.stage = 'signing';
    s.offseason!.round = 0;
    advanceOffseason(s);
    expect(s.offseason!.stage).toBe('portal');
    let next = s;
    for (let i = 0; i < 10 && next.phase === 'offseason'; i++) next = advanceOffseason(next);
    expect(next.phase).not.toBe('offseason');
    for (const t of TEAMS) expect(baseRoster(next, t.id).length).toBe(PORTAL.rosterMax);
  }, 120_000);
});

describe('weeks', () => {
  it('a week without a cycle does nothing', () => {
    const s = newSeason(defaultConfig('georgia'), 2);
    expect(() => recruitWeek(s, 1)).not.toThrow();
    expect(s.recruiting).toBeUndefined();
  });

  it('a whole career rolls a new class each season', () => {
    const s = copy();
    expect(seasonOver(s)).toBe(true);
    const n = nextSeason(s);
    expect(n.recruiting!.cls).toBe(s.recruiting!.cls + 1);
  });
});
