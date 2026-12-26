import { describe, expect, it } from 'vitest';
import { prospect } from './data/recruits';
import { overall } from './data/positions';
import { headCoachFor } from './season/world';
import { STORY_CHARS } from './season/offseasonReview';
import { simOffseason } from './season/offseason';
import { appealTerms, openRecruiting, recruitAppeal, recruitClass, recruitSchools } from './season/recruiting';
import { defaultConfig, newSeason, simSeason } from './season/season';
import type { SeasonState } from './season/types';
import { squadFor } from './season/world';
import { cached } from './testSeasons';

/** The offseason review (season/offseasonReview.ts, docs/OFFSEASON_REVIEW.md): one season and its offseason, staff on every side. */
const config = { ...defaultConfig('georgia'), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, portal: true, recruiting: true, carousel: true, departures: true } };
const run = () => cached('review', () => {
  const prev = newSeason(config, 7);
  simSeason(prev);
  const next = simOffseason(prev);
  return { prev, next };
});

describe('the offseason review', () => {
  it("appealTerms adds up to recruitAppeal", () => {
    const s = newSeason(config, 3);
    if (!s.recruiting) openRecruiting(s);
    const schools = [...recruitSchools(s).values()].slice(0, 12);
    for (const p of recruitClass(s).slice(0, 60)) {
      for (const sc of schools) {
        const sum = Object.values(appealTerms(sc, p)).reduce((a, b) => a + b, 0);
        expect(sum).toBeCloseTo(recruitAppeal(sc, p), 9);
      }
    }
  });

  it('covers every arrival with a reason, every loss, and the growth', { timeout: 120000 }, () => {
    const { prev, next } = run() as { prev: SeasonState; next: SeasonState };
    const r = next.review!;
    const u = config.userTeamId;
    expect(r.year).toBe(next.year);
    const was = new Set(prev.offseason!.before!.roster.map((x) => x.id));
    const now = squadFor(next, u).athletes;
    // Every new face is an arrival; every signee and transfer says why he came and who got him.
    const fresh = now.filter((a) => !was.has(a.id)).map((a) => a.id).sort();
    expect(r.arrivals.map((a) => a.id).sort()).toEqual(fresh);
    for (const a of r.arrivals.filter((x) => x.kind !== 'walkon')) {
      expect(a.recruiter).toBeDefined();
      expect(a.rt.length).toBeGreaterThan(0);
      expect(a.hook).not.toBe('');
    }
    for (const a of r.arrivals.filter((x) => x.kind === 'hs')) expect(prospect(a.id)).toBeDefined();
    // Every transfer the user signed was recorded as he chose.
    const tin = Object.entries(prev.portal!.commits).filter(([id, t]) => t === u && prev.portal!.entrants.find((e) => e.id === id)?.from !== u).map(([id]) => id);
    for (const id of tin) expect(prev.portal!.why?.[id]).toBeDefined();
    // Every loss is off the roster, with a reason; the rooms hold them all.
    const here = new Set(now.map((a) => a.id));
    for (const o of r.out) {
      expect(here.has(o.id)).toBe(false);
      expect(o.why).not.toBe('');
    }
    expect(r.rooms.reduce((n, x) => n + x.lost.length, 0)).toBe(r.out.length);
    for (const d of (prev.departures?.gone ?? []).filter((x) => x.team === u)) expect(r.out.some((o) => o.id === d.id)).toBe(true);
    // Growth: every returner still here, none of the arrivals that hadn't enrolled.
    for (const g of r.growth) expect(here.has(g.id)).toBe(true);
    for (const a of r.arrivals.filter((x) => x.kind === 'hs')) expect(r.growth.some((g) => g.id === a.id)).toBe(false);
    expect(r.growth.length).toBeGreaterThan(40);
    expect(r.stories.length).toBeGreaterThan(2);
  });

  it('reads as a briefing before the growth: pre-growth numbers, YOU, the portal flagged, lines that fit', { timeout: 120000 }, () => {
    const { prev, next } = run() as { prev: SeasonState; next: SeasonState };
    const r = next.review!;
    const u = config.userTeamId;
    const now = new Map(squadFor(next, u).athletes.map((a) => [a.id, a]));
    const gain = new Map(r.growth.map((g) => [g.id, g]));
    // Every arrival's overall is his overall before the growth: now, less the ratings it raised.
    for (const a of r.arrivals) {
      const ath = now.get(a.id)!;
      const d = gain.get(a.id)?.d ?? {};
      const rr = { ...ath.r };
      for (const [k, v] of Object.entries(d)) (rr as Record<string, number>)[k] -= v;
      expect(a.ovr).toBe(overall(rr, ath.pos));
    }
    expect(r.growth.some((g) => g.to > g.from)).toBe(true);
    expect(r.season.ovr[2]).toBeGreaterThanOrEqual(r.season.ovr[1]);
    // The head coach is the user.
    expect(r.you).toBe(headCoachFor(next, u).id);
    expect(r.staff.find((c) => c.role === 'HC')!.name).toBe('YOU');
    // Portal losses are portal entrants; graduates and draft picks are not.
    const entrants = new Set(prev.portal!.entrants.map((e) => e.id));
    const gone = new Set((prev.departures?.gone ?? []).map((d) => d.id));
    for (const o of r.out) {
      if (o.portal) expect(entrants.has(o.id)).toBe(true);
      if (gone.has(o.id)) expect(o.portal).toBeFalsy();
    }
    // Story cards fit without cutting.
    for (const st of r.stories) {
      expect(st.title.length).toBeLessThanOrEqual(STORY_CHARS);
      expect(st.line.length).toBeLessThanOrEqual(STORY_CHARS);
    }
  });

  it('is plain JSON and small', { timeout: 120000 }, () => {
    const { next } = run() as { next: SeasonState };
    const json = JSON.stringify(next.review);
    expect(JSON.parse(json)).toEqual(next.review);
    expect(json.length).toBeLessThan(80000);
  });
});
