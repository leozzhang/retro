import { describe, expect, it } from 'vitest';
import { teamById, TEAMS } from './data/teams';
import { buildHeadCoach } from './data/coaches';
import { STANDING, standingOf, standings } from './season/standing';
import { winOdds } from './season/simGame';
import { buildSquad } from './data/depth';
import type { SeasonSummary } from './season/types';

/** A finished season where `top` wins it all and `bottom` goes winless. */
function season(year: number, top: string, bottom: string): SeasonSummary {
  const wp: Record<string, number> = Object.fromEntries(TEAMS.map((t) => [t.id, 0.5]));
  wp[top] = 1;
  wp[bottom] = 0;
  return { year, champion: top, ap: [top], wp, teams: { [top]: { conf: '', w: 15, l: 0, cw: 9, cl: 0, ap: 1, seed: 1, rd: 3, nc: 1 } } };
}

describe('program standing', () => {
  it('is the prestige before any season is played', () => {
    for (const t of TEAMS.slice(0, 10)) expect(standingOf({ history: [] }, t.id)).toBe(t.profile.prestige);
    expect(standingOf(undefined, 'alabama')).toBe(teamById('alabama').profile.prestige);
  });

  it('rises with titles and falls with losing, more with more seasons, and history is a floor', () => {
    const riser = 'kentstate';
    const faller = 'alabama';
    const p0 = [teamById(riser).profile.prestige, teamById(faller).profile.prestige];
    const one = { history: [season(2026, riser, faller)] };
    const eight = { history: Array.from({ length: 8 }, (_, i) => season(2026 + i, riser, faller)) };
    expect(standingOf(one, riser)).toBeGreaterThan(p0[0]);
    expect(standingOf(one, faller)).toBeLessThan(p0[1]);
    expect(standingOf(eight, riser)).toBeGreaterThan(standingOf(one, riser));
    expect(standingOf(eight, faller)).toBeLessThan(standingOf(one, faller));
    // Half the brand stays: eight straight winless years leave at least half the prestige.
    expect(standingOf(eight, faller)).toBeGreaterThanOrEqual(p0[1] * (1 - STANDING.recentW));
    // Recomputed when the history grows.
    const h = { history: [season(2026, riser, faller)] };
    const before = standings(h).get(riser)!;
    h.history.push(season(2027, riser, faller));
    expect(standings(h).get(riser)!).toBeGreaterThan(before);
  });
});

describe('head coach game day', () => {
  it('every head coach has a game rating, and his other ratings are as before it existed', () => {
    for (const t of TEAMS) {
      const c = buildHeadCoach(t);
      expect(c.r.game).toBeGreaterThanOrEqual(30);
      expect(Object.keys(c.r)).toEqual(['develop', 'recruit', 'eval', 'game']);
    }
  });

  it('a game-day edge moves the odds', () => {
    const a = buildSquad(teamById('alabama'));
    const b = buildSquad(teamById('auburn'));
    expect(winOdds(a, b, true, 1)).toBeGreaterThan(winOdds(a, b, true));
    expect(winOdds(a, b, true, -1)).toBeLessThan(winOdds(a, b, true));
  });
});
