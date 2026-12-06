import { describe, expect, it } from 'vitest';
import type { Athlete } from './data/athletes';
import { starters } from './data/depth';
import { TEAMS } from './data/teams';
import { moraleReason, moraleContext } from './season/morale';
import { answerRedshirts, askOdds, pendingAsks, redshirtWeek, REDSHIRT, rollAsks, settleAsk, staffAnswer } from './season/redshirts';
import { advanceWeek, defaultConfig, newSeason } from './season/season';
import { seasonRng, squadFor } from './season/world';

const fresh = { id: 'x', year: 'FR', stars: 3 } as Athlete;
const soph = { id: 'y', year: 'SO', stars: 3 } as Athlete;

describe('redshirt requests', () => {
  it('the buried ask more, freshmen more than upperclassmen, blue-chippers less', () => {
    expect(askOdds(fresh, undefined, 6, 1, 0)).toBeGreaterThan(askOdds(fresh, undefined, 3, 1, 0));
    expect(askOdds(fresh, undefined, 3, 1, 0)).toBeGreaterThan(askOdds(fresh, undefined, 2, 1, 0));
    expect(askOdds(fresh, undefined, 5, 1, 0)).toBeGreaterThan(askOdds(soph, undefined, 5, 1, 0));
    expect(askOdds({ ...fresh, stars: 5 }, undefined, 5, 1, 0)).toBeLessThan(askOdds(fresh, undefined, 5, 1, 0));
    // An unhappy upperclassman saves the year; his last chance is the 4th game.
    expect(askOdds(soph, undefined, 5, 1, -0.6)).toBeGreaterThan(askOdds(soph, undefined, 5, 1, 0));
    expect(askOdds(fresh, { xp: 0, lvl: 0, d: {}, gp: 4 }, 5, 1, 0)).toBeGreaterThan(askOdds(fresh, { xp: 0, lvl: 0, d: {}, gp: 2 }, 5, 1, 0));
  });

  it('the staff keeps its two-deep and a floor of bodies', () => {
    expect(staffAnswer({ depth: 2 }, 1, 6)).toBe(false);
    expect(staffAnswer({ depth: 3 }, 1, 6)).toBe(true);
    expect(staffAnswer({ depth: 5 }, 2, 6)).toBe(true);
    expect(staffAnswer({ depth: 5 }, 2, REDSHIRT.floor * 2)).toBe(false);
  });

  it('nobody asks before fromWeek, and starters never ask', () => {
    const s = newSeason(defaultConfig('georgia'), 3);
    s.week = 1;
    expect(redshirtWeek(s, 1)).toEqual([]);
    s.week = 2;
    for (const t of TEAMS.slice(0, 20)) {
      const sq = squadFor(s, t.id);
      const on = new Set(Object.values(starters(sq)).map((a) => a.id));
      for (const ask of rollAsks(s, (s.teamState[t.id] ??= {}), sq, seasonRng(s, 'test', t.id))) expect(on.has(ask.id)).toBe(false);
    }
  });

  it('a granted redshirt sits out the season, and comes back in the offseason', () => {
    const s = newSeason(defaultConfig('georgia'), 3);
    const sq = squadFor(s, 'georgia');
    const qb = starters(sq).QB;
    settleAsk(s, 'georgia', { id: qb.id, week: 2, depth: 1 }, true);
    const after = squadFor(s, 'georgia');
    expect(after.athletes.find((a) => a.id === qb.id)?.sitting).toBe(true);
    expect(starters(after).QB.id).not.toBe(qb.id);
    expect(s.teamState.georgia.progress?.[qb.id]).toMatchObject({ rs: s.year, rsw: s.week });
    s.phase = 'offseason';
    expect(squadFor(s, 'georgia').athletes.find((a) => a.id === qb.id)?.sitting).toBeUndefined();
  });

  it('a denied redshirt stings, and says why', () => {
    const s = newSeason(defaultConfig('georgia'), 3);
    const a = squadFor(s, 'georgia').athletes.find((x) => x.year === 'FR')!;
    settleAsk(s, 'georgia', { id: a.id, week: 2, depth: 5 }, false);
    const p = s.teamState.georgia.progress![a.id];
    expect(p.mk).toBe('rsDenied');
    expect(p.me).toBeLessThan(0);
    const sq = squadFor(s, 'georgia');
    expect(moraleReason(moraleContext(s, sq), sq.athletes.find((x) => x.id === a.id)!, -0.5).text).toBe('DENIED A REDSHIRT');
  });

  it("the user's requests wait for him; ones he leaves are answered by his staff a week later", () => {
    const s = newSeason(defaultConfig('georgia'), 5);
    while (!pendingAsks(s).length && s.week < 8) advanceWeek(s);
    const asks = pendingAsks(s);
    expect(asks.length).toBeGreaterThan(0);
    // Asked once a season.
    for (const ask of asks) expect(s.teamState.georgia.progress?.[ask.id]?.rq).toBe(s.year);
    const copy = JSON.parse(JSON.stringify(s));
    answerRedshirts(copy, new Set([asks[0].id]));
    expect(pendingAsks(copy)).toEqual([]);
    expect(copy.teamState.georgia.progress[asks[0].id].mk).toBe('rsDenied');
    for (const ask of asks.slice(1)) expect(copy.teamState.georgia.progress[ask.id].rsw).toBeDefined();
    // Left alone: next week the staff answers every one.
    advanceWeek(s);
    for (const ask of asks) {
      const p = s.teamState.georgia.progress![ask.id];
      expect(p.rsw !== undefined || p.mk === 'rsDenied').toBe(true);
    }
  }, 120_000);
});
