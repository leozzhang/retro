import { describe, expect, it } from 'vitest';
import { overall } from './data/positions';
import { TEAMS } from './data/teams';
import { applyFx, devCall } from './season/calls';
import { advanceOffseason, startToPortal } from './season/offseason';
import { buildBoard, canSign, offerCap } from './season/portal';
import { circledNow, fallingNow, NextYear, POACH, poachPull, pursuitFit } from './season/poach';
import { defaultConfig, newSeason } from './season/season';
import { ladderTier, standingOf } from './season/standing';
import type { SeasonState } from './season/types';
import { squadFor } from './season/world';
import { playedOut, seasonAfter } from './testSeasons';

const cfg = (team = 'georgia') => ({ ...defaultConfig(team), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, portal: true, recruiting: true, calls: true } });
const make = () => newSeason(cfg(), 1);
const KEY = 'poach:georgia:1';

/** Every circled player this season: id, team, and his progress entry. */
function circled(s: SeasonState) {
  const out: { id: string; team: string; by: string[] }[] = [];
  for (const t of TEAMS) for (const [id, p] of Object.entries(s.teamState[t.id]?.progress ?? {})) if (circledNow(p, s.year)) out.push({ id, team: t.id, by: p.po!.by });
  return out;
}

describe('rivals circling', { timeout: 240000 }, () => {
  it('a few programs near the top fall in a season, and their young stars are circled by peers who need them', () => {
    const s = seasonAfter(KEY, make, 11);
    const fall = TEAMS.filter((t) => fallingNow(s, t.id));
    expect(fall.length).toBeGreaterThanOrEqual(2);
    expect(fall.length).toBeLessThanOrEqual(12);
    for (const t of fall) expect(ladderTier(standingOf(s, t.id))).toBeLessThanOrEqual(POACH.maxTier);
    const list = circled(s);
    expect(list.length).toBeGreaterThan(0);
    const ny = new NextYear(s);
    for (const c of list) {
      expect(fallingNow(s, c.team)).toBe(true);
      const a = squadFor(s, c.team).athletes.find((x) => x.id === c.id)!;
      expect(a.year).not.toBe('SR');
      expect(c.by.length).toBeGreaterThan(0);
      expect(c.by.length).toBeLessThanOrEqual(POACH.suitors);
      for (const t of c.by) {
        expect(t).not.toBe(c.team);
        expect(standingOf(s, t)).toBeGreaterThanOrEqual(standingOf(s, c.team) - POACH.band);
        expect(ny.need(t, a.pos, overall(a.r, a.pos))).toBeDefined();
      }
    }
    // At most `perTeam` a program.
    for (const t of fall) expect(list.filter((c) => c.team === t.id).length).toBeLessThanOrEqual(POACH.perTeam);
    expect(poachPull(s.teamState[list[0].team]!.progress![list[0].id], s.year)).toBe(POACH.pull);
  });

  it('the user is only offered a pursuit that fits: a need next year, at a school not far above', () => {
    const base = seasonAfter(KEY, make, 11);
    let fits = 0;
    for (const t of TEAMS.filter((x) => !fallingNow(base, x.id)).filter((_, i) => i % 6 === 0)) {
      const s = structuredClone(base);
      s.config.userTeamId = t.id;
      const fit = pursuitFit(s);
      if (!fit) continue;
      fits++;
      expect(fallingNow(s, fit.team)).toBe(true);
      expect(circledNow(s.teamState[fit.team]!.progress![fit.athlete.id], s.year)).toBe(true);
      expect(standingOf(s, t.id)).toBeGreaterThanOrEqual(standingOf(s, fit.team) - POACH.band);
      expect(fit.gap).toBeGreaterThanOrEqual(0);
      expect(new NextYear(s).need(t.id, fit.athlete.pos, overall(fit.athlete.r, fit.athlete.pos))).toBe(fit.gap);
    }
    expect(fits).toBeGreaterThan(0);
  });

  it('a falling user program gets its calls, each option saying what it does', () => {
    const s = seasonAfter(KEY, make, 8);
    const title = (() => {
      s.teamState.georgia = { ...(s.teamState.georgia ?? {}), fall: { y: s.year, w: 8 } };
      // Circle someone on the user's team by hand: the georgia season isn't falling.
      const a = squadFor(s, 'georgia').athletes.find((x) => x.year !== 'SR' && x.potential >= 80)!;
      ((s.teamState.georgia!.progress ??= {})[a.id] ??= { xp: 0, lvl: 0, d: {} }).po = { y: s.year, w: 8, by: ['alabama'] };
      return devCall(s, 'poach');
    })();
    expect(title).toBeDefined();
    const story = s.stories!.find((x) => x.kind === 'call' && x.title === title)!;
    for (const o of story.decision!.options) expect(o.fx?.length ?? 0).toBe(o.eff?.length ?? 0);
  });

  it('a firmed-up commit and the user\'s eye land where the sim reads them', () => {
    const s = seasonAfter(KEY, make, 8);
    const c = circled(s).find((x) => x.team !== 'georgia')!;
    applyFx(s, [{ k: 'eye', id: c.id, from: c.team, v: POACH.eye.reach, r: 1 }, { k: 'firm', id: 'p1', v: 1 }, { k: 'word', v: -POACH.word }], 9, 'test');
    expect(s.teamState.georgia!.eye).toMatchObject({ id: c.id, from: c.team, y: s.year, v: POACH.eye.reach, r: 1 });
    expect(s.teamState[c.team]!.progress![c.id].ap!.v).toBeCloseTo(POACH.eyePull);
    expect(s.recruiting!.firmUp!.p1).toBe(1);
    expect(s.word!.cred).toBeCloseTo(0.5 - POACH.word);
  });

  it('a player the user reached out to opens the portal committed to the user with room, and only then', () => {
    const done = playedOut(KEY, make);
    const c = circled(done).find((x) => x.team !== 'georgia')!;
    const run = (reached: boolean) => {
      const s = structuredClone(done);
      s.teamState.georgia = { ...(s.teamState.georgia ?? {}), eye: { id: c.id, from: c.team, y: s.year, w: 8, v: 50, ...(reached ? { r: 1 as const } : {}) } };
      startToPortal(s);
      s.portal!.forced.push(c.id);
      const room = (() => {
        const b = buildBoard(s);
        const pos = squadFor(s, c.team).athletes.find((x) => x.id === c.id)!.pos;
        return canSign(b, 'georgia', pos) && offerCap(b, 'georgia') > 0;
      })();
      advanceOffseason(s);
      return { s, room };
    };
    const yes = run(true);
    expect(yes.s.portal!.entrants.some((e) => e.id === c.id)).toBe(true);
    expect(yes.s.portal!.commits[c.id] === 'georgia').toBe(yes.room);
    const no = run(false);
    expect(no.s.portal!.commits[c.id]).toBeUndefined();
    expect(no.s.portal!.interest[c.id].georgia).toBeGreaterThanOrEqual(50);
  });
});

describe('rivals circling off', { timeout: 240000 }, () => {
  it('marks without effects play the same games and commits as no marks at all', () => {
    const at = (on: boolean, fx: boolean) => {
      const was = { on: POACH.on, fx: POACH.fx };
      Object.assign(POACH, { on, fx });
      try {
        return seasonAfter(`poach:off:${on}:${fx}`, () => newSeason(cfg('kansas'), 3), 13);
      } finally {
        Object.assign(POACH, was);
      }
    };
    const marks = at(true, false);
    const none = at(false, false);
    expect(TEAMS.some((t) => fallingNow(marks, t.id))).toBe(true);
    const scores = (s: SeasonState) => s.games.map((g) => (g.result ? `${g.id}:${g.result.home}-${g.result.away}` : g.id));
    expect(scores(marks)).toEqual(scores(none));
    expect(marks.recruiting!.commits).toEqual(none.recruiting!.commits);
  });
});
