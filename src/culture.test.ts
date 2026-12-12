import { describe, expect, it } from 'vitest';
import { TEAMS } from './data/teams';
import { buildSquad } from './data/depth';
import { makeup } from './data/recruits';
import { AXES, BUILDS, CULTURE, cultureOf, cultures, fitScore, headLean, identityWords, programPrior, recruitLean, startOf, transferLean } from './season/culture';
import { moraleContext, moraleDrivers } from './season/morale';
import { simOffseason } from './season/offseason';
import { squadFor } from './season/world';
import { defaultConfig, newSeason, simSeason } from './season/season';
import type { SeasonState, SeasonSummary, TeamYear } from './season/types';

const open = (team: string, build?: string): SeasonState =>
  newSeason({ ...defaultConfig(team), length: 'open', ...(build ? { build } : {}) }, 11);

/** `n` recorded seasons where every team benched `bn` starters a game and started `ys` young, except `id`. */
function withHistory(s: SeasonState, n: number, id: string, mine: { ys: number; bn: number }): SeasonState {
  for (let k = 0; k < n; k++) {
    const teams: Record<string, TeamYear> = {};
    for (const t of TEAMS) {
      const f = t.id === id ? mine : { ys: 0.2, bn: 0.1 + (t.id.length % 3) * 0.05 };
      teams[t.id] = { conf: t.conference, w: 6, l: 6, cw: 4, cl: 4, why: { o1: 70, lk: 0, hc: 'x', hy: 1, st: 50, ...f } };
    }
    s.history.push({ year: s.year - n + k, champion: 'georgia', teams } as SeasonSummary);
  }
  return s;
}

describe('program culture', () => {
  it('is the same read twice, and every axis is in -1..1', () => {
    const s = open('georgia');
    const a = cultures(s);
    const b = cultures(newSeason({ ...defaultConfig('georgia'), length: 'open' }, 11));
    expect([...a.entries()]).toEqual([...b.entries()]);
    for (const c of a.values()) for (const k of AXES) expect(Math.abs(c[k])).toBeLessThanOrEqual(1);
  });

  it('starts the user on his BUILD, and every other program on its own prior moved by its head coach', () => {
    const hero = BUILDS.find((b) => b.id === 'hometown')!;
    const s = open('iowa', 'hometown');
    expect(cultureOf(s, 'iowa')).toEqual(hero.c);
    expect(cultureOf(s, 'ohiostate')).toEqual(startOf(s, 'ohiostate'));
    expect(startOf(s, 'ohiostate')).not.toEqual(programPrior('ohiostate'));
    // The user is no coach here: with no build, his program starts on its own prior.
    expect(cultureOf(open('iowa'), 'iowa').style).toBe(programPrior('iowa').style);
    // The build belongs to the program it was picked at.
    expect(startOf({ ...s, config: { ...s.config, userTeamId: 'utah', buildTeam: 'iowa' } }, 'utah')).not.toEqual(hero.c);
  });

  it('a new head coach moves his program over his seasons in the chair', () => {
    const s = open('georgia');
    const old = startOf(s, 'ohiostate');
    const hire = 'test-coach-swagger';
    // Recorded seasons under the old coach, then the new man in the chair.
    const was = s.teamState.ohiostate?.staff?.HC;
    withHistory(s, 3, 'zz', { ys: 0.2, bn: 0.1 });
    for (const h of s.history) h.teams!.ohiostate.why!.hc = 'old-coach';
    (s.teamState.ohiostate ??= {}).staff = { ...(s.teamState.ohiostate.staff ?? {}), HC: hire } as never;
    void was;
    const after = startOf(s, 'ohiostate');
    expect(after).not.toEqual(old);
    const p = programPrior('ohiostate');
    for (const k of AXES) expect(Math.abs(after[k] - p[k])).toBeLessThanOrEqual(CULTURE.coach + 0.01);
    expect(headLean('a')).toEqual(headLean('a'));
  });

  it('no star level and no origin tier leans toward any identity on average', () => {
    for (let st = 1; st <= 5; st++) {
      const ls = Array.from({ length: 1500 }, (_, i) => recruitLean(makeup(`t${st}.${i}`, 'OH', st), st));
      for (const k of AXES) expect(Math.abs(ls.reduce((a, l) => a + l[k], 0) / ls.length)).toBeLessThan(0.1);
      // Any culture's mean fit over a star level is about zero.
      const c = { build: 0.6, room: -0.5, style: 0.4, reach: -0.6 };
      expect(Math.abs(ls.reduce((a, l) => a + fitScore(l, c), 0) / ls.length)).toBeLessThan(0.1);
    }
    for (const t of ['alabama', 'iowa', 'appstate']) {
      const ls = buildSquad(TEAMS.find((x) => x.id === t)!).athletes.map((a) => transferLean(a));
      for (const k of AXES) expect(Math.abs(ls.reduce((a, l) => a + l[k], 0) / ls.length)).toBeLessThan(0.35);
    }
  });

  it('in the room: COMPETE eases a backup\'s gap and FAMILY secures its starters', () => {
    const s = open('georgia');
    const sq = squadFor(s, 'georgia');
    const ctx = moraleContext(s, sq);
    const at = (room: number) => ({ ...ctx, cu: { build: 0, room, style: 0, reach: 0 } });
    const starter = sq.athletes.find((a) => ctx.slotOf.has(a.id))!;
    const backup = sq.athletes.find((a) => !ctx.slotOf.has(a.id) && moraleDrivers(ctx, a).role < -0.05)!;
    expect(moraleDrivers(at(0.8), backup).role).toBeGreaterThan(moraleDrivers(at(-0.8), backup).role);
    expect(moraleDrivers(at(-0.8), starter).role).toBeGreaterThan(moraleDrivers(at(0.8), starter).role);
  });

  it('programs differ: both ends of every axis are taken somewhere', () => {
    const all = [...cultures(open('georgia')).values()];
    for (const k of AXES) {
      expect(all.some((c) => c[k] <= -CULTURE.word)).toBe(true);
      expect(all.some((c) => c[k] >= CULTURE.word)).toBe(true);
    }
  });

  it('drifts with what the program does: a FAMILY start that benches every week turns COMPETE', () => {
    const start = cultureOf(open('iowa', 'hometown'), 'iowa');
    const after = cultureOf(withHistory(open('iowa', 'hometown'), 3, 'iowa', { ys: 0.05, bn: 0.9 }), 'iowa');
    expect(after.room).toBeGreaterThan(0);
    expect(after.room).toBeGreaterThan(start.room + 0.5);
    // Few young starters on top: the patient start moves toward RELOAD.
    expect(after.build).toBeGreaterThan(start.build);
    // Style has no facts yet: it stays where it started.
    expect(after.style).toBe(start.style);
  });

  it('names a program by its strongest axes', () => {
    expect(identityWords({ build: -0.7, room: -0.7, style: 0, reach: -0.8 })).toEqual(['HOMEGROWN', 'PATIENT', 'FAMILY']);
    expect(identityWords({ build: 0.1, room: 0, style: -0.1, reach: 0 })).toEqual(['BALANCED']);
  });

  it('records each season facts for the next year', { timeout: 120_000 }, () => {
    const s = open('georgia');
    simSeason(s);
    const next = simOffseason(s);
    const why = next.history[next.history.length - 1].teams!.georgia.why!;
    expect(why.ys).toBeGreaterThanOrEqual(0);
    expect(why.bn).toBeGreaterThanOrEqual(0);
    const c = cultureOf(next, 'georgia');
    for (const k of AXES) expect(Math.abs(c[k])).toBeLessThanOrEqual(1);
  });
});
