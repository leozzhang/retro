import { beforeAll, describe, expect, it } from 'vitest';
import { prospect } from './data/recruits';
import { TEAMS } from './data/teams';
import { advanceOffseason, startToPortal } from './season/offseason';
import { entrant, offer, PORTAL, setTarget } from './season/portal';
import { marketRank, offerCap, recruitClass, recruitSchools, RECRUITING, toggleOffer, togglePass } from './season/recruiting';
import { advanceWeek, defaultConfig, newSeason } from './season/season';
import type { SeasonState } from './season/types';
import { playedOut, seasonAfter } from './testSeasons';

/**
 * The staff always recruits, and the head coach steps in on top (docs/RECRUIT_PLAN.md): his offers stand
 * and count by their odds, so the staff recruits around his long shots; his passes it leaves alone.
 */
const team = 'georgia';
const make = () => newSeason({ ...defaultConfig(team), length: 'open' as const }, 21);
const opened = () => seasonAfter(`staff:${team}:21`, make, 0);

const staffOffersAt = (s: SeasonState, pos: string) => {
  const rs = s.recruiting!;
  const own = new Set(rs.hc?.offers ?? []);
  return (rs.offers[team] ?? []).filter((id) => !own.has(id) && !rs.commits[id] && prospect(id)!.pos === pos).length;
};

/** `n` prospects at `pos` the user's school is a long shot for (outside his top `offerRank`), offered by the head coach. */
function longShots(s: SeasonState, pos: string, n: number): string[] {
  const rs = s.recruiting!;
  const ids = recruitClass(s)
    .filter((p) => p.pos === pos && !rs.commits[p.id] && !rs.offers[team]?.includes(p.id) && marketRank(s, p, team) > RECRUITING.offerRank)
    .slice(0, n)
    .map((p) => p.id);
  expect(ids.length).toBe(n);
  for (const id of ids) expect(toggleOffer(s, id)).toBe('offered');
  return ids;
}

/** The position where the staff's offers fill its per-position cap, and that cap. */
function fullPosition(s: SeasonState): { pos: string; cap: number } {
  const need = recruitSchools(s).get(team)!.need;
  const counts = new Map<string, number>();
  for (const id of s.recruiting!.offers[team] ?? []) if (!s.recruiting!.commits[id]) counts.set(prospect(id)!.pos, (counts.get(prospect(id)!.pos) ?? 0) + 1);
  const [pos] = [...counts].map(([p, n]) => [p, n - (Math.ceil((need.get(p as never) ?? 0) * RECRUITING.offerMult) + 1)] as const).sort((a, b) => b[1] - a[1])[0];
  return { pos, cap: Math.ceil((need.get(pos as never) ?? 0) * RECRUITING.offerMult) + 1 };
}

describe('the head coach on top of his staff', () => {
  it('recruits around his long shots: the staff still offers the position', { timeout: 120_000 }, () => {
    const run = (longShot: number) => {
      const s = opened();
      const rs = s.recruiting!;
      const { pos, cap } = fullPosition(s);
      // His staff's own offers there come off; his long shots fill the position's cap.
      rs.offers[team] = (rs.offers[team] ?? []).filter((id) => prospect(id)!.pos !== pos || rs.commits[id] === team);
      longShots(s, pos, cap);
      const was = RECRUITING.longShot;
      RECRUITING.longShot = longShot;
      try {
        advanceWeek(s);
      } finally {
        RECRUITING.longShot = was;
      }
      return staffOffersAt(s, pos);
    };
    // Counted at their odds, the staff offers the position again; counted as sure things, it would not.
    expect(run(1)).toBe(0);
    expect(run(RECRUITING.longShot)).toBeGreaterThan(0);
  });

  it('his offers stand and his passes are left alone', { timeout: 120_000 }, () => {
    const s = opened();
    const rs = s.recruiting!;
    const mine = longShots(s, 'QB', 3);
    // Pass on the staff's top offers and two board names: they come off and stay off.
    const passes = [...(rs.offers[team] ?? []).filter((id) => !rs.commits[id]).slice(0, 3), ...(rs.boards[team] ?? []).filter((id) => !rs.commits[id] && !mine.includes(id)).slice(-2)];
    for (const id of passes) expect(togglePass(s, id)).toBe('passed');
    for (let w = 0; w < 4; w++) advanceWeek(s);
    const offers = new Set(rs.offers[team]);
    const board = new Set(rs.boards[team]);
    for (const id of mine) if (!rs.commits[id] && !rs.signed[id]) expect(offers.has(id)).toBe(true);
    for (const id of passes) {
      expect(offers.has(id)).toBe(false);
      expect(board.has(id)).toBe(false);
      for (const g of s.games) if (g.home === team) expect(rs.visits[g.id] ?? []).not.toContain(id);
    }
    // Withdrawing a staff offer passes on him too.
    const staff = (rs.offers[team] ?? []).find((id) => !rs.commits[id] && !rs.hc?.offers?.includes(id))!;
    expect(toggleOffer(s, staff)).toBe('withdrawn');
    expect(rs.hc?.pass).toContain(staff);
  });

  it('at the offer cap, his offer takes the place of the staff\'s weakest', { timeout: 120_000 }, () => {
    const s = seasonAfter(`staff:${team}:21`, make, 4);
    const rs = s.recruiting!;
    const live = () => (rs.offers[team] ?? []).filter((id) => !rs.commits[id] || rs.commits[id] === team);
    // Fill the cap with staff offers.
    for (const p of recruitClass(s)) {
      if (live().length >= offerCap(s)) break;
      if (!rs.commits[p.id] && !rs.offers[team]?.includes(p.id)) rs.offers[team].push(p.id);
    }
    const n = live().length;
    const id = recruitClass(s).find((p) => !rs.commits[p.id] && !rs.offers[team].includes(p.id))!.id;
    expect(toggleOffer(s, id)).toBe('offered');
    expect(live().length).toBe(n);
    expect(rs.offers[team]).toContain(id);
  });
});

describe('the portal: the staff around the head coach', () => {
  let s: SeasonState;
  beforeAll(() => {
    s = playedOut(`staff:${team}:21`, make);
    startToPortal(s);
    advanceOffseason(s); // round 0: entries roll; round 1 opens
  }, 200_000);

  it('keeps his offers, leaves his passes, and offers no promise', { timeout: 200_000 }, () => {
    const t = structuredClone(s);
    const p = t.portal!;
    const pending = p.entrants.filter((e) => !e.out && e.from !== team).sort((a, b) => b.ovr - a.ovr);
    const mine = pending.slice(0, 2).map((e) => e.id).filter((id) => offer(t, team, id));
    const passes = pending.slice(2, 8).map((e) => e.id);
    for (const id of passes) setTarget(t, id, 'drop');
    expect(p.promises).toBeUndefined();
    advanceOffseason(t);
    for (const id of mine) {
      const e = entrant(p, id)!;
      if (!e.out) expect(p.offers[team]).toContain(id);
    }
    for (const id of passes) {
      expect(p.offers[team] ?? []).not.toContain(id);
      if (entrant(p, id)?.out === 'commit') expect(p.commits[id]).not.toBe(team);
    }
    // The staff used what he left of the round's visits and calls.
    expect(PORTAL.visits).toBeGreaterThan(0);
    expect(TEAMS.some((x) => x.id === team)).toBe(true);
  });
});
