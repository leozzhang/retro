import { describe, expect, it } from 'vitest';
import { starters } from './data/depth';
import {
  answerMeeting, believe, credPortal, credRecruit, judgeMeetingPromises, makePromise, MEETINGS, meetingWeek, openPromises,
  outcomeOf, promiseBlock, releasePromise, retentionHold, wordOf,
} from './season/meetings';
import { temperament } from './season/morale';
import { defaultConfig, newSeason } from './season/season';
import type { SeasonState } from './season/types';
import { squadFor } from './season/world';

const user = 'georgia';

function season(): SeasonState {
  const s = newSeason(defaultConfig(user), 7);
  s.week = 5;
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
    expect(promiseBlock(s, ids[0], 'start')).toBe('HE ALREADY HAS YOUR WORD');
    makePromise(s, ids[2], 'start');
    expect(openPromises(s)).toHaveLength(MEETINGS.cap);
    expect(promiseBlock(s, ids[3], 'snaps')).toBeDefined();
  });

  it('a start is judged over the stretch, with latitude: KEPT, BENT, BROKEN', () => {
    const s = season();
    const [a, b, c] = backups(s);
    for (const id of [a, b, c]) makePromise(s, id, 'start');
    played(s, a, 8, 6);
    // The others share the same team games.
    s.teamState[user]!.progress![b].gs = 4;
    s.teamState[user]!.progress![c].gs = 1;
    const ts = s.teamState[user]!;
    const out = (id: string) => outcomeOf(s, ts, id, ts.progress![id], ts.progress![id].pr!);
    expect(out(a)).toBe('kept');
    expect(out(b)).toBe('bent');
    expect(out(c)).toBe('broken');
  });

  it('judging moves the word: kept up, broken down; a broken one is on his record', () => {
    const s = season();
    const [a, b] = backups(s);
    makePromise(s, a, 'start');
    makePromise(s, b, 'start');
    played(s, a, 10, 9);
    const before = wordOf(s).cred;
    const r = judgeMeetingPromises(s);
    expect(r.kept).toBe(1);
    expect(r.broken).toBe(1);
    expect(wordOf(s).cred).toBeCloseTo(before + MEETINGS.cred.kept + MEETINGS.cred.broken, 5);
    expect(s.teamState[user]!.progress![b].pb).toBe(s.year);
    expect(openPromises(s)).toHaveLength(0);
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
    // His ask is worth more to him than anything else.
    expect(retentionHold(s, 'buried', 'snaps', 'start')).toBeLessThan(retentionHold(s, 'buried', 'start', 'start'));
  });

  it('straight talk grows the word a little, capped a season', () => {
    const s = season();
    const ids = backups(s);
    const before = wordOf(s).cred;
    for (const id of ids.slice(0, 10)) answerMeeting(s, { id, kind: 'snaps' }, 'straight');
    expect(wordOf(s).cred - before).toBeCloseTo(MEETINGS.honestCap, 5);
    expect(s.teamState[user]!.progress![ids[0]].hx).toBe(s.year);
  });
});

describe('the door', () => {
  it('at most `perWeek` a week, none early or when the staff takes them, and the same every time', () => {
    const run = (week: number, delegate = false) => {
      const s = season();
      // An unhappy room, so someone comes.
      const ts = (s.teamState[user] ??= {});
      for (const a of squadFor(s, user).athletes) (ts.mo ??= {})[a.id] = -0.6;
      if (delegate) s.config.delegate.meetings = true;
      meetingWeek(s, week);
      return s.teamState[user]?.mtg ?? [];
    };
    const asks = run(5);
    expect(asks.length).toBeGreaterThan(0);
    expect(asks.length).toBeLessThanOrEqual(MEETINGS.perWeek);
    expect(run(5)).toEqual(asks);
    expect(run(MEETINGS.fromWeek - 1)).toEqual([]);
    expect(run(5, true)).toEqual([]);
  });

  it('a content room mostly stays away', () => {
    const s = season();
    const ts = (s.teamState[user] ??= {});
    for (const a of squadFor(s, user).athletes) (ts.mo ??= {})[a.id] = 0.3;
    let n = 0;
    for (let w = 3; w < 13; w++) {
      meetingWeek(s, w);
      n += ts.mtg?.length ?? 0;
    }
    expect(n).toBeLessThanOrEqual(4);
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
