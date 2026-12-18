import { describe, expect, it } from 'vitest';
import { applyFx, CALLS, callSits, fxLines, takeCall } from './season/calls';
import { cultures } from './season/culture';
import { teamMood } from './season/morale';
import { advanceWeek, defaultConfig, newSeason, seasonOver } from './season/season';
import { decide, pendingDecisions } from './season/storylines';
import type { SeasonState, Storyline } from './season/types';
import { squadFor } from './season/world';

const user = 'georgia';

/** A season played out, answering every call with `answer` (or leaving them to the staff). */
function play(seed: number, answer?: (s: Storyline) => string, delegate = false): SeasonState {
  const cfg = defaultConfig(user);
  if (delegate) cfg.delegate.calls = true;
  const s = newSeason(cfg, seed);
  while (!seasonOver(s)) {
    advanceWeek(s);
    if (!answer) continue;
    for (const st of pendingDecisions(s)) if (st.kind === 'call') decide(s, st.id, answer(st));
  }
  return s;
}

const calls = (s: SeasonState) => (s.stories ?? []).filter((x) => x.kind === 'call');

describe('coach\'s calls', { timeout: 180000 }, () => {
  const s = play(11);

  it('come a handful of times a season, at most one a week, of several kinds', () => {
    const list = calls(s);
    expect(list.length).toBeGreaterThanOrEqual(3);
    expect(list.length).toBeLessThanOrEqual(10);
    const weeks = list.map((x) => x.opened);
    expect(new Set(weeks).size).toBe(weeks.length);
    expect(new Set(list.map((x) => x.id.split(':')[1])).size).toBeGreaterThanOrEqual(3);
  });

  it('every option says what it does in plain lines, and the staff\'s pick is an option', () => {
    for (const c of calls(s)) {
      const d = c.decision!;
      expect(d.options.length).toBeGreaterThanOrEqual(2);
      expect(d.options.some((o) => o.id === d.staff)).toBe(true);
      for (const o of d.options) expect(o.fx?.length ?? 0).toBe(o.eff?.length ?? 0);
    }
  });

  it('unanswered, the staff takes its option the next week', () => {
    for (const c of calls(s)) {
      expect(c.status).toBe('resolved');
      expect(c.decision!.chosen).toBe(c.decision!.staff);
      expect(c.outcome).toMatch(/^THE STAFF'S CALL/);
    }
  });

  it('delegated, the staff decide at once and nothing waits on the user', () => {
    const d = play(11, undefined, true);
    expect(calls(d).length).toBeGreaterThan(0);
    expect(calls(d).every((c) => c.status === 'resolved')).toBe(true);
    expect((d.moments ?? []).some((m) => m.kind === 'decision' && m.arc?.startsWith('call:'))).toBe(false);
  });

  it('the same seed gives the same calls', () => {
    expect(calls(play(11)).map((c) => c.id)).toEqual(calls(s).map((c) => c.id));
  });

  it('answering takes the option: the user\'s choice, then closed', () => {
    const t = play(12, (st) => st.decision!.options[0].id);
    for (const c of calls(t)) {
      expect(c.decision!.chosen).toBe(c.decision!.options[0].id);
      expect(c.outcome).toMatch(/^YOU CHOSE/);
    }
  });
});

describe('call effects', { timeout: 60000 }, () => {
  const fresh = () => {
    const s = newSeason(defaultConfig(user), 5);
    s.week = 3;
    return s;
  };

  it('a suspension sits him for exactly the next game', () => {
    const s = fresh();
    const a = squadFor(s, user).athletes[0];
    applyFx(s, [{ k: 'sit', id: a.id }], 3, 'x');
    expect(callSits(s, s.teamState[user]!.progress![a.id])).toBe(true);
    expect(squadFor(s, user).athletes.find((x) => x.id === a.id)!.sitting).toBe('call');
    s.week = 4;
    expect(squadFor(s, user).athletes.find((x) => x.id === a.id)!.sitting).toBeUndefined();
  });

  it('team mood shows as its own reason and fades by game', () => {
    const s = fresh();
    applyFx(s, [{ k: 'team', v: CALLS.team.more }], 3, 'x');
    expect(teamMood(s, user).parts.call).toBeCloseTo(CALLS.team.more, 5);
    s.teamState[user]!.gp = (s.teamState[user]!.gp ?? 0) + 2;
    expect(teamMood(s, user).parts.call!).toBeLessThan(CALLS.team.more / 2);
  });

  it('a culture lean moves the program\'s axis by its size', () => {
    const s = fresh();
    const before = cultures(s).get(user)!.style;
    applyFx(s, [{ k: 'axis', a: 'style', v: -CALLS.axis }], 3, 'x');
    expect(cultures(s).get(user)!.style).toBeCloseTo(Math.max(-1, before - CALLS.axis), 2);
  });

  it('the light week heals the banged up now', () => {
    const s = fresh();
    const a = squadFor(s, user).athletes[0];
    (s.teamState[user]!.health ??= {})[a.id] = 80;
    applyFx(s, [{ k: 'heal', v: CALLS.heal }], 3, 'x');
    expect(s.teamState[user]!.health![a.id]).toBe(80 + CALLS.heal);
  });

  it('lines are plain, with a direction', () => {
    const who = () => 'J. SMITH';
    expect(fxLines([{ k: 'team', v: CALLS.team.little }], who)[0]).toEqual({ t: 'TEAM MOOD: UP A LITTLE', tone: 'up' });
    expect(fxLines([{ k: 'sit', id: 'x' }], who)[0].t).toBe('J. SMITH MISSES THE NEXT GAME');
    expect(fxLines([{ k: 'xp', v: 1.1 }], who)[0].t).toBe('TEAM XP: +10% NEXT GAME');
    expect(fxLines([{ k: 'axis', a: 'style', v: -0.04 }], who)[0].t).toBe('PROGRAM: A STEP TOWARD DISCIPLINED');
  });

  it('takeCall closes the story with the choice', () => {
    const s = fresh();
    const st: Storyline = {
      id: 'call:test:1', kind: 'call', team: user, title: 'T', opened: 3, status: 'open', beats: [], stakes: 'YOUR CALL', k: { next: 4 },
      decision: { prompt: 'P', slot: '', week: 3, act: 'call', staff: 'b', options: [{ id: 'a', label: 'A', sub: '', eff: [{ k: 'xp', v: 1.1 }] }, { id: 'b', label: 'B', sub: '', eff: [] }] },
    };
    (s.stories ??= []).push(st);
    takeCall(s, st, 'a');
    expect(st.status).toBe('resolved');
    expect(s.teamState[user]!.cw).toEqual({ w: 4, xp: 1.1 });
  });
});
