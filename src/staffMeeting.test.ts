import { describe, expect, it } from 'vitest';
import { suggest, staffReport, withSuggestions } from './season/planSuggest';
import { DEFAULT_PLAN, PLAN, setPlan } from './season/recruitPlan';
import { runSummer } from './season/recruiting';
import { advanceWeek, defaultConfig, newSeason } from './season/season';
import { cached } from './testSeasons';

/**
 * The staff's recruiting meetings (docs/RECRUIT_PLAN.md): the summer waits on the spring meeting and runs
 * the same when nothing changes; the midseason meeting comes after week 6 and lapses with the next week.
 */
const team = 'iowa';
const make = (on: boolean) => newSeason({ ...defaultConfig(team), length: 'open' as const, staffMeetings: on }, 7);

describe('staff meetings', () => {
  it('the spring meeting holds the summer; with the plan untouched, the summer comes out the same', () => {
    const off = make(false);
    const on = make(true);
    expect(on.staffMtg).toEqual({ kind: 'spring', year: on.year });
    expect(on.recruiting!.summerDue).toBe(true);
    expect(Object.keys(on.recruiting!.commits).length).toBe(0);
    expect(off.staffMtg).toBeUndefined();
    // Held at the screen (runSummer) or skipped (the first week runs it): the same summer either way.
    const held = structuredClone(on);
    runSummer(held);
    delete held.staffMtg;
    expect(held.recruiting!.commits).toEqual(off.recruiting!.commits);
    expect(held.recruiting!.offers).toEqual(off.recruiting!.offers);
    advanceWeek(on);
    advanceWeek(off);
    expect(on.staffMtg).toBeUndefined();
    expect(on.recruiting!.commits).toEqual(off.recruiting!.commits);
  });

  it('a plan set at the spring meeting shapes the summer', () => {
    const base = make(true);
    const sug = suggest(base);
    const plan = sug.length ? withSuggestions(DEFAULT_PLAN, sug) : { ...DEFAULT_PLAN, shape: 0, talent: 2 };
    const a = structuredClone(base);
    const b = structuredClone(base);
    setPlan(b, plan);
    runSummer(a);
    runSummer(b);
    expect(b.recruiting!.offers[team]).not.toEqual(a.recruiting!.offers[team]);
    expect(staffReport(base, 'spring').length).toBeGreaterThan(0);
  });

  it('the midseason meeting comes after week 6 and lapses after week 7', () => {
    const s = cached('staffMtg:mid', () => {
      const x = make(true);
      while (x.week <= PLAN.midWeek) advanceWeek(x);
      return x;
    });
    const at = structuredClone(s);
    expect(at.staffMtg).toEqual({ kind: 'mid', year: at.year });
    expect(staffReport(at, 'mid')[0].t).toMatch(/^COMMITS: \d+ OF ABOUT \d+ SPOTS/);
    advanceWeek(at);
    expect(at.staffMtg).toBeUndefined();
  }, 60_000);
});
