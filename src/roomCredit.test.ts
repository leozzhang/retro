import { describe, expect, it } from 'vitest';
import { CALENDAR } from './data/season/calendar';
import { coachBio, coachStops } from './season/coachBio';
import { blendPicks, coachPicks, roomCredits, ROOM } from './season/roomCredit';
import type { CoachCareer, SeasonState } from './season/types';

/** Just what room credit reads: the history's draft, the coaches' and the players' career rows. */
function world(): SeasonState {
  const row = (year: number, team: string, role: string) => ({ year, team, role, r: { scout: 50 }, w: 6, l: 6 });
  const coachCareers: Record<string, CoachCareer> = {
    // Hill coached Georgia's WRs 2026-27, then moved to Texas.
    hill: { seasons: [row(2026, 'georgia', 'WR'), row(2027, 'georgia', 'WR'), row(2028, 'texas', 'WR')] } as CoachCareer,
    // Diaz took Georgia's WR chair in 2028.
    diaz: { seasons: [row(2028, 'georgia', 'WR')] } as CoachCareer,
    gaoc: { seasons: [2026, 2027, 2028].map((y) => row(y, 'georgia', 'OC')) } as CoachCareer,
    gahc: { seasons: [2026, 2027, 2028].map((y) => row(y, 'georgia', 'HC')) } as CoachCareer,
  };
  const seasons = (ys: number[]) => ys.map((year) => ({ year, team: 'georgia', cls: 'SR', role: 'starter' as const, ovr0: 80, ovr1: 82 }));
  return {
    year: 2029, phase: 'regular', coachCareers,
    careers: {
      // Three seasons at Georgia: two under Hill, one under Diaz.
      p1: { seasons: seasons([2026, 2027, 2028]), story: [] },
    },
    history: [{ year: 2028, draft: [{ id: 'p1', team: 'georgia', name: 'A. Star', pos: 'WR', ovr: 85, round: 1, pick: 9, city: 'Chicago' }] }],
  } as unknown as SeasonState;
}

describe('room credit', () => {
  it('credits each coach by the seasons he coached the player, and the credit goes where he goes', () => {
    const s = world();
    const cr = roomCredits(s, s.history);
    const wr = cr.filter((c) => c.role === 'WR');
    expect(wr.find((c) => c.coach === 'hill')!.share).toBeCloseTo(2 / 3);
    expect(wr.find((c) => c.coach === 'diaz')!.share).toBeCloseTo(1 / 3);
    expect(cr.find((c) => c.coach === 'gaoc')!.share).toBeCloseTo(ROOM.coord);
    expect(cr.find((c) => c.coach === 'gahc')!.share).toBeCloseTo(ROOM.head);
    // Only a position coach's own credit counts for his room, keyed by him, not by Georgia.
    const picks = coachPicks(s, s.history, () => 1);
    expect(picks.get('hill:WR')).toBeCloseTo(2 / 3);
    expect(picks.get('diaz:WR')).toBeCloseTo(1 / 3);
    expect(picks.has('gaoc:WR')).toBe(false);
  });

  it('the control (coach 0) is the program alone', () => {
    const was = ROOM.coach;
    ROOM.coach = 0;
    try {
      expect(blendPicks(3, 7)).toBe(3);
    } finally {
      ROOM.coach = was;
    }
  });
});

describe('coach bios', () => {
  it('are the same every time, and a generated coach\'s stops run up to his chair', () => {
    const a = JSON.stringify(coachBio('georgia-wr'));
    expect(JSON.stringify(coachBio('georgia-wr'))).toBe(a);
    const s = { year: CALENDAR.year, phase: 'regular', history: [] } as unknown as SeasonState;
    const stops = coachStops(s, 'georgia-wr');
    const last = stops[stops.length - 1];
    expect(last.team).toBe('georgia');
    expect(last.role).toBe('WR');
    expect(last.to).toBe(CALENDAR.year - 1);
    // Oldest first, no overlaps.
    for (let i = 1; i < stops.length; i++) expect(stops[i].from).toBeGreaterThan(stops[i - 1].to);
  });

  it('an outside hire came from outside FBS', () => {
    const stops = coachBio('georgia-wr.2027.1').stops;
    expect(stops.some((x) => x.label)).toBe(true);
  });
});
