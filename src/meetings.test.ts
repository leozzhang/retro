import { projectsOf } from './season/projects';
import { describe, expect, it } from 'vitest';
import { starters } from './data/depth';
import { overall } from './data/positions';
import {
  answerMeeting, believe, campMeetings, credPortal, credRecruit, grudgeCap, judgeMeetingPromises, makePromise, MEETINGS, meetingWeek,
  openPromises, outcomeOf, portalPull, promiseBlock, promiseProgressText, promiseStatus, promiseStory, promiseXp, releasePromise,
  retentionHold, stakeOf, termsFor, voidHurtPromises, wordOf,
} from './season/meetings';
import { temperament } from './season/morale';
import { defaultConfig, newSeason } from './season/season';
import type { SeasonState } from './season/types';
import { squadFor } from './season/world';

const user = 'georgia';

function season(): SeasonState {
  const s = newSeason(defaultConfig(user), 7);
  delete s.teamState[user]?.mtg;
  s.week = 2;
  return s;
}

/** Ids of the user's roster: backups first, so promises are about something. */
function backups(s: SeasonState): string[] {
  const sq = squadFor(s, user);
  const on = new Set(Object.values(starters(sq)).map((a) => a.id));
  return sq.athletes.filter((a) => !on.has(a.id)).map((a) => a.id);
}

/** Play `games` team games, with him starting `starts` of them. */
function played(s: SeasonState, id: string, games: number, starts: number): void {
  const ts = s.teamState[user]!;
  ts.gp = (ts.gp ?? 0) + games;
  const p = ts.progress![id];
  p.gs = (p.gs ?? 0) + starts;
  p.gp = (p.gp ?? 0) + starts;
}

describe('promises', () => {
  it('at most `cap` open, one campaign at a time, and no throwing and running both', () => {
    const s = season();
    const ids = backups(s);
    makePromise(s, ids[0], 'spotlight');
    expect(promiseBlock(s, ids[1], 'spotlight')).toBeDefined();
    makePromise(s, ids[1], 'throw');
    expect(promiseBlock(s, ids[2], 'run')).toBeDefined();
    expect(promiseBlock(s, ids[0], 'start')).toBe('YOU ALREADY PROMISED HIM SOMETHING');
    makePromise(s, ids[2], 'start');
    expect(openPromises(s)).toHaveLength(MEETINGS.cap);
    expect(promiseBlock(s, ids[3], 'snaps')).toBeDefined();
  });

  it('has terms in numbers: a start needs 60% of the games left, and bends at 40%', () => {
    const s = season();
    const t = termsFor(s, 'start');
    expect(t.need).toBe(Math.ceil(0.6 * t.games));
    expect(t.bent).toBe(Math.ceil(0.4 * t.games));
    s.phase = 'offseason';
    expect(termsFor(s, 'start')).toEqual({ games: MEETINGS.seasonGames, need: 8, bent: 5 });
  });

  it('a start is judged by its count: KEPT, BENT, BROKEN', () => {
    const s = season();
    const [a, b, c] = backups(s);
    for (const id of [a, b, c]) makePromise(s, id, 'start');
    const ts = s.teamState[user]!;
    const pr = ts.progress![a].pr!;
    played(s, a, pr.games!, pr.need!);
    ts.progress![b].gs = pr.bent!;
    ts.progress![c].gs = pr.bent! - 1;
    const out = (id: string) => outcomeOf(s, ts, id, ts.progress![id], ts.progress![id].pr!);
    expect(out(a)).toBe('kept');
    expect(out(b)).toBe('bent');
    expect(out(c)).toBe('broken');
    expect(promiseProgressText(s, a)).toBe(`STARTS: ${pr.need} OF ${pr.need}, 0 GAMES LEFT`);
  });

  it('shows ON TRACK, BEHIND or SLIPPING by pace, and gives the XP bonus only on track', () => {
    const s = season();
    const [a] = backups(s);
    makePromise(s, a, 'start');
    const pr = s.teamState[user]!.progress![a].pr!;
    played(s, a, 2, 2);
    expect(promiseStatus(s, a)).toBe('ON TRACK');
    meetingWeek(s, 3);
    expect(promiseXp(s.teamState[user]!.progress![a])).toBe(MEETINGS.payoff.onTrack);
    played(s, a, pr.games! - 4, 0);
    expect(promiseStatus(s, a)).toBe('SLIPPING');
    meetingWeek(s, 4);
    expect(promiseXp(s.teamState[user]!.progress![a])).toBe(1);
  });

  it('each promise is a storyline with its progress, closed when judged', () => {
    const s = season();
    const [a] = backups(s);
    makePromise(s, a, 'develop');
    const st = promiseStory(s, a)!;
    expect(st.status).toBe('open');
    expect(st.stakes).toContain('GAMES AS A PROJECT: 0 OF');
    // Promised in season: he goes on his position coach's projects now.
    expect(Object.values(projectsOf(s, user)).flat()).toContain(a);
    judgeMeetingPromises(s);
    expect(st.status).toBe('resolved');
    expect(st.outcome).toMatch(/^BROKEN/);
  });

  it('kept promises pay off by kind', () => {
    const s = season();
    const [a, b] = backups(s);
    makePromise(s, a, 'start');
    makePromise(s, b, 'develop');
    const ts = s.teamState[user]!;
    const pa = ts.progress![a];
    played(s, a, pa.pr!.games!, pa.pr!.need!);
    const pot0 = squadFor(s, user).athletes.find((x) => x.id === b)!.potential;
    // His games as a project, enough to keep it.
    ts.progress![b].pr!.eg0 = -100;
    judgeMeetingPromises(s);
    expect(pa.c).toBeCloseTo(MEETINGS.payoff.conf, 5);
    expect(portalPull(pa, s.year)).toBe(-MEETINGS.payoff.loyal.start);
    expect(ts.progress![b].pot).toBe(Math.min(MEETINGS.payoff.pot, 99 - pot0));
  });

  it('a broken promise crashes his mood, holds a grudge into next season, and pushes him out', () => {
    const s = season();
    const [a] = backups(s);
    makePromise(s, a, 'start');
    const before = wordOf(s).cred;
    const r = judgeMeetingPromises(s);
    expect(r.broken).toBe(1);
    const p = s.teamState[user]!.progress![a];
    expect(s.teamState[user]!.mo![a]).toBeLessThanOrEqual(MEETINGS.broken.grudge);
    expect(portalPull(p, s.year)).toBe(MEETINGS.broken.portal);
    expect(grudgeCap(p, s.year + 1, 2)).toBe(MEETINGS.broken.grudge);
    expect(grudgeCap(p, s.year + 1, MEETINGS.broken.grudgeWeeks + 1)).toBe(1);
    expect(wordOf(s).cred).toBeCloseTo(before + MEETINGS.cred.broken, 5);
  });

  it('a promise made in the offseason is for next season and survives judging', () => {
    const s = season();
    const [a] = backups(s);
    s.phase = 'offseason';
    makePromise(s, a, 'develop');
    expect(judgeMeetingPromises(s).list).toHaveLength(0);
    expect(s.teamState[user]!.progress![a].pr?.year).toBe(s.year + 1);
  });

  it('taking a promise back costs the word less than breaking it', () => {
    const s = season();
    const [a] = backups(s);
    makePromise(s, a, 'start');
    const before = wordOf(s).cred;
    expect(releasePromise(s, a)).toBe(true);
    const drop = before - wordOf(s).cred;
    expect(drop).toBeGreaterThan(0);
    expect(drop).toBeLessThan(-MEETINGS.cred.broken);
    expect(promiseStory(s, a)?.status).toBe('resolved');
  });
});

describe('a season-ending injury', () => {
  it("calls off this season's promise: no payoff, no grudge, the word unmoved", () => {
    const s = season();
    const [a, b] = backups(s);
    makePromise(s, a, 'start');
    makePromise(s, b, 'develop');
    const ts = s.teamState[user]!;
    // A short injury leaves it standing.
    (ts.injuries ??= {})[a] = { weeks: 4, type: 'MCL SPRAIN' };
    expect(voidHurtPromises(s)).toEqual([]);
    ts.injuries[a] = { weeks: 99, type: 'TORN ACL', season: true };
    const before = wordOf(s).cred;
    expect(voidHurtPromises(s)).toEqual([a]);
    expect(ts.progress![a].pr).toBeUndefined();
    expect(promiseStory(s, a)?.status).toBe('resolved');
    expect(promiseStory(s, a)?.outcome).toMatch(/^CALLED OFF: HE IS OUT FOR THE SEASON \(TORN ACL\)/);
    expect(wordOf(s).cred).toBe(before);
    const r = judgeMeetingPromises(s);
    expect(r.list.map((x) => x.id)).toEqual([b]);
    expect(grudgeCap(ts.progress![a], s.year + 1, 1)).toBe(1);
    expect(portalPull(ts.progress![a], s.year)).toBe(0);
  });

  it('a promise for next season stands', () => {
    const s = season();
    const [a] = backups(s);
    s.phase = 'offseason';
    makePromise(s, a, 'start');
    s.phase = 'regular';
    (s.teamState[user]!.injuries ??= {})[a] = { weeks: 99, type: 'TORN ACL', season: true };
    expect(voidHurtPromises(s)).toEqual([]);
    expect(s.teamState[user]!.progress![a].pr?.year).toBe(s.year + 1);
  });
});

describe('the word', () => {
  it('counts only for the user; a better word holds a player harder', () => {
    const s = season();
    wordOf(s).cred = 0.8;
    expect(credRecruit(s, user)).toBeGreaterThan(0);
    expect(credPortal(s, user)).toBeGreaterThan(0);
    expect(credRecruit(s, 'alabama')).toBe(0);
    expect(credPortal(s, 'alabama')).toBe(0);
    const high = retentionHold(s, 'buried', 'start', 'start');
    wordOf(s).cred = 0.2;
    expect(retentionHold(s, 'buried', 'start', 'start')).toBeLessThan(high);
    expect(believe(s)).toBeCloseTo(0.7, 5);
    expect(retentionHold(s, 'buried', 'snaps', 'start')).toBeLessThan(retentionHold(s, 'buried', 'start', 'start'));
  });

  it('honest talk grows the word a little, capped a season', () => {
    const s = season();
    const ids = backups(s);
    const before = wordOf(s).cred;
    for (const id of ids.slice(0, 10)) answerMeeting(s, { id, kind: 'snaps' }, 'straight');
    expect(wordOf(s).cred - before).toBeCloseTo(MEETINGS.honestCap, 5);
    expect(s.teamState[user]!.progress![ids[0]].hx).toBe(s.year);
  });
});

describe('the door', () => {
  /** An unhappy room, so someone comes. */
  const unhappy = (s: SeasonState) => {
    const ts = (s.teamState[user] ??= {});
    for (const a of squadFor(s, user).athletes) (ts.mo ??= {})[a.id] = -0.6;
  };

  it('only players who matter come: starters, backups on the cusp, high-upside young players', () => {
    for (let w = 1; w <= MEETINGS.untilWeek; w++) {
      const s = season();
      unhappy(s);
      meetingWeek(s, w);
      const sq = squadFor(s, user);
      for (const ask of s.teamState[user]?.mtg ?? []) expect(stakeOf(sq.athletes.find((a) => a.id === ask.id)!, sq)).toBeDefined();
    }
    // A deep backup never matters.
    const s = season();
    const sq = squadFor(s, user);
    const st = starters(sq);
    const weakest = Math.min(...Object.values(st).filter((a) => a.pos === 'WR').map((a) => overall(a.r, a.pos)));
    const deep = sq.athletes.find((a) => a.pos === 'WR' && !Object.values(st).includes(a) && overall(a.r, a.pos) < weakest - 6 && (a.year === 'JR' || a.year === 'SR'));
    if (deep) expect(stakeOf(deep, sq)).toBeUndefined();
  });

  it('a backup is judged by his overall, not his place on the depth chart: burying a good player does not hide him', () => {
    const s = season();
    const sq = squadFor(s, user);
    const st = starters(sq);
    const wr = Object.values(st).find((a) => a.pos === 'WR')!;
    // Send him to the bottom of every list he's on.
    const depth = Object.fromEntries(Object.entries(sq.depth).map(([slot, ids]) => [slot, ids.includes(wr.id) ? [...ids.filter((x) => x !== wr.id), wr.id] : ids]));
    s.teamState[user]!.depth = depth;
    const buried = squadFor(s, user);
    const me = buried.athletes.find((a) => a.id === wr.id)!;
    expect(Object.values(starters(buried)).map((a) => a.id)).not.toContain(wr.id);
    const stake = stakeOf(me, buried)!;
    expect(stake.kind).toBe('cusp');
    expect(stake.why).toMatch(/BETTER THAN|AS GOOD AS|BEHIND/);
  });

  it('new asks only early (weeks 1-4), at most `perWeek`, none when the staff takes them, the same every time', () => {
    const run = (week: number, delegate = false) => {
      const s = season();
      unhappy(s);
      if (delegate) s.config.delegate.meetings = true;
      meetingWeek(s, week);
      return s.teamState[user]?.mtg ?? [];
    };
    const asks = run(2);
    expect(asks.length).toBeGreaterThan(0);
    expect(asks.length).toBeLessThanOrEqual(MEETINGS.perWeek);
    expect(run(2)).toEqual(asks);
    expect(run(MEETINGS.untilWeek + 1)).toEqual([]);
    expect(run(9)).toEqual([]);
    expect(run(2, true)).toEqual([]);
  });

  it('camp meetings at the opener: a few players who matter', () => {
    const s = season();
    unhappy(s);
    campMeetings(s);
    const asks = s.teamState[user]?.mtg ?? [];
    expect(asks.length).toBeGreaterThan(0);
    expect(asks.length).toBeLessThanOrEqual(MEETINGS.camp.max);
  });

  it('a promise at the door lifts him now; not now stings a proud man more', () => {
    const s = season();
    const [a, b] = backups(s);
    answerMeeting(s, { id: a, kind: 'snaps' }, 'promise');
    const p = s.teamState[user]!.progress!;
    expect(p[a].pr?.m).toBe(1);
    expect(p[a].me).toBe(MEETINGS.promised);
    answerMeeting(s, { id: b, kind: 'snaps' }, 'later');
    expect(p[b].me).toBeCloseTo(MEETINGS.brushed * temperament({ id: b }).pride, 5);
  });
});
