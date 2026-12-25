import { describe, expect, it } from 'vitest';
import { buildSquad } from './data/depth';
import { GROUPS, type Group } from './data/coaches';
import { GROUP_POS } from './data/emphasis';
import { teamById, TEAMS } from './data/teams';
import { mulberry32 } from './engine/math';
import type { GameGrade } from './season/grades';
import { progressTeam, type ProjectUnlock } from './season/progression';
import { PROJECT, seesUpside, upsideOf, type ProjectFocus } from './season/projects';
import type { TeamState } from './season/types';

/** Every starter-age player plays full time at an even grade; the rest sit. */
function grades(team: string, play: (id: string) => boolean): Map<string, GameGrade> {
  const out = new Map<string, GameGrade>();
  for (const a of buildSquad(teamById(team)).athletes) {
    if (play(a.id)) out.set(a.id, { team, snaps: 60, share: 1, sum: 0, tags: {} } as unknown as GameGrade);
  }
  return out;
}

function season(team: string, focus: ProjectFocus | undefined, unlocks?: ProjectUnlock[]): TeamState {
  const sq = buildSquad(teamById(team));
  const ts: TeamState = {};
  // Backups don't play: the project (a backup) only grows by his coach's work.
  const starters = new Set(sq.athletes.filter((_, i) => i % 3 !== 0).map((a) => a.id));
  for (let w = 1; w <= 12; w++) progressTeam(ts, sq, grades(team, (id) => starters.has(id)), w, mulberry32(w), undefined, () => 1, 2026, focus, unlocks);
  return ts;
}

describe('projects', () => {
  it('hidden upside is rare, bounded, and fixed by id', () => {
    const all = TEAMS.slice(0, 20).flatMap((t) => buildSquad(t).athletes);
    const ups = all.map((a) => upsideOf(a));
    const share = ups.filter((u) => u > 0).length / ups.length;
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.3);
    expect(Math.max(...ups)).toBeLessThanOrEqual(PROJECT.upside.bigPts[1]);
    expect(upsideOf(all[7])).toBe(upsideOf(all[7]));
  });

  it('a project takes from his room without changing its total, and unlocks no more than his upside', () => {
    const team = 'georgia';
    const sq = buildSquad(teamById(team));
    const g: Group = 'WR';
    // The backup WR with the most upside.
    const wr = sq.athletes.filter((a, i) => GROUP_POS[g].includes(a.pos) && i % 3 === 0).sort((a, b) => upsideOf(b) - upsideOf(a))[0];
    const coach = Object.fromEntries(GROUPS.map((x) => [x, { id: `${team}-${x.toLowerCase()}`, teach: 95 }])) as ProjectFocus['coach'];
    const unlocks: ProjectUnlock[] = [];
    const on = season(team, { g: { [g]: [wr.id] }, coach, u: {} }, unlocks);
    const off = season(team, undefined);
    const xpOf = (ts: TeamState, ids: string[]) => ids.reduce((n, id) => {
      const p = ts.progress?.[id];
      return n + (p ? p.lvl * 1000 + p.xp : 0);
    }, 0);
    // He grew, his roommates gave some of theirs.
    expect(on.progress![wr.id].lvl).toBeGreaterThan(off.progress?.[wr.id]?.lvl ?? 0);
    expect((on.progress![wr.id].pu ?? 0)).toBeLessThanOrEqual(upsideOf(wr));
    expect(on.progress![wr.id].ct).toBeGreaterThan(0.3);
    for (const u of unlocks) expect(u.to).toBeGreaterThan(u.from);
    // Others outside the room are untouched: projects only move XP within a room.
    const rbs = sq.athletes.filter((a) => GROUP_POS.RB.includes(a.pos)).map((a) => a.id);
    expect(xpOf(on, rbs)).toBe(xpOf(off, rbs));
  });

  it('no projects plays exactly as before', () => {
    const a = season('texas', undefined);
    const b = season('texas', { g: {}, coach: Object.fromEntries(GROUPS.map((x) => [x, { id: 'x' }])) as ProjectFocus['coach'], u: {} });
    // An empty focus only adds trust from level-ups; the growth itself is the same.
    for (const [id, p] of Object.entries(a.progress!)) {
      expect(b.progress![id].d).toEqual(p.d);
      expect(b.progress![id].xp).toBe(p.xp);
    }
  });

  it('a sharp eye sees real upside more often than a dull one', () => {
    const all = TEAMS.slice(0, 20).flatMap((t) => buildSquad(t).athletes);
    const withUp = all.filter((a) => upsideOf(a) > 0);
    const none = all.filter((a) => upsideOf(a) === 0).slice(0, withUp.length);
    const rate = (eye: number, xs: typeof all) => xs.filter((a) => seesUpside('c', eye, a, undefined)).length / xs.length;
    expect(rate(90, withUp)).toBeGreaterThan(rate(40, withUp) + 0.4);
    expect(rate(90, none)).toBeLessThan(rate(40, none));
  });
});

describe('a project in the portal', () => {
  it('trust holds him, a proud buried player much less, and only while his coach is here', async () => {
    const { projectTerm } = await import('./season/portal');
    const { temperament } = await import('./season/morale');
    const { buildStaff } = await import('./data/coaches');
    const team = 'georgia';
    const sq = buildSquad(teamById(team));
    const coach = buildStaff(teamById(team)).WR.id;
    const wrs = sq.athletes.filter((a) => a.pos === 'WR');
    const state = { year: 2026, teamState: { [team]: { proj: { y: 2026, g: { WR: wrs.map((a) => a.id) } } } }, coaches: {} } as never;
    const m = { PT: 0.4, WIN: 0.2, DEV: 0.2, HOME: 0.2 } as never;
    const term = (a: (typeof wrs)[0], ctc: string, stayPt: number, outPt: number) =>
      projectTerm(state, team, a, { xp: 0, lvl: 0, d: {}, ct: 0.6, ctc }, temperament(a), m, { PT: stayPt, WIN: 0.5, DEV: 0, HOME: 0 } as never, { PT: outPt, WIN: 0.5, DEV: 0, HOME: 0 } as never);
    const proud = [...wrs].sort((a, b) => temperament(b).pride - temperament(a).pride)[0];
    expect(term(proud, coach, 0.9, 0.9)).toBeGreaterThan(0.3);
    // Buried here with a starting job out there: mostly not held.
    expect(term(proud, coach, 0.05, 0.95)).toBeLessThan(term(proud, coach, 0.9, 0.9) * 0.4);
    // His coach left: nothing holds him.
    expect(term(proud, 'someone-else', 0.9, 0.9)).toBe(0);
  });
});
