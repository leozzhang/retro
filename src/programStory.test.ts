import { describe, expect, it } from 'vitest';
import { buildSquad } from './data/depth';
import { TEAMS } from './data/teams';
import { healthyOvr, LUCK_DOWN, LUCK_UP, pulseWhy, seasonTag, spotlights, whyProgram } from './season/programStory';
import { defaultConfig, newSeason } from './season/season';
import type { SeasonState, SeasonSummary, TeamYear } from './season/types';

const BASE = new Map(TEAMS.map((t) => [t.id, healthyOvr(buildSquad(t))]));
const MEAN = [...BASE.values()].reduce((a, b) => a + b, 0) / BASE.size;

/**
 * Three finished seasons where every team wins what its generated roster says (6 + 0.3 a point over the
 * league), with no luck, except `id`, which gets `edit` laid over its rows.
 */
function world(id: string, edit: (y: TeamYear) => void, why = true): SeasonState {
  const s = newSeason({ ...defaultConfig('georgia'), length: 'open' }, 7);
  for (let k = 0; k < 3; k++) {
    const teams: Record<string, TeamYear> = {};
    for (const t of TEAMS) {
      const o = BASE.get(t.id)!;
      const w = Math.max(0, Math.min(12, Math.round(6 + 0.3 * (o - MEAN))));
      const y: TeamYear = { conf: t.conference, w, l: 12 - w, cw: 0, cl: 0 };
      if (why) y.why = { o0: o, o1: o + 1, lk: 0, hc: `${t.id}-hc`, hy: 3 + k, st: t.profile.prestige, ret: 14, lost: [6, 1, 1] };
      if (t.id === id) edit(y);
      teams[t.id] = y;
    }
    s.history.push({ year: s.year - 3 + k, champion: 'georgia', teams } as SeasonSummary);
  }
  return s;
}

describe('program story', () => {
  it('takes the opener facts for every team', () => {
    const s = newSeason({ ...defaultConfig('georgia'), length: 'open' }, 3);
    for (const t of TEAMS) {
      const w = s.pre?.[t.id];
      expect(w?.o0).toBeGreaterThan(30);
      expect(w?.qb).toBeTruthy();
    }
  });

  it('a program about where it should be gets no line', () => {
    const s = world('ohiostate', () => {});
    expect(whyProgram(s, 'ohiostate').dir).toBe(0);
    expect(pulseWhy(s, 'ohiostate')).toBeUndefined();
  });

  it('a blue blood falling off gets one line, here its locker room (low morale)', () => {
    const s = world('ohiostate', (y) => {
      y.w = Math.max(0, y.w - 4);
      y.l = 12 - y.w;
      y.why!.mo = -0.3;
    });
    const w = whyProgram(s, 'ohiostate');
    expect(w.dir).toBe(-1);
    const line = pulseWhy(s, 'ohiostate');
    expect(line?.up).toBe(false);
    expect(line?.text).toMatch(/locker-room drama/);
  });

  it('a team winning on luck alone is told by its close games', () => {
    const s = world('kentstate', (y) => {
      y.w = Math.min(12, y.w + 4);
      y.l = 12 - y.w;
      y.close = [6, 1];
      y.why!.lk = 4;
    });
    const w = whyProgram(s, 'kentstate');
    expect(w.split.luck).toBeCloseTo(4, 5);
    expect(Math.abs(w.split.talent)).toBeLessThan(0.5);
    const text = pulseWhy(s, 'kentstate')?.text ?? '';
    expect(text).toMatch(/18-3 in one-score games/);
    expect(LUCK_UP.some((x) => text.endsWith(x.text) && x.need !== 'history')).toBe(true);
  });

  const luckRun = (id: string, up: boolean, close?: [number, number]) => (y: TeamYear) => {
    y.w = up ? Math.min(12, y.w + 4) : Math.max(0, y.w - 4);
    y.l = 12 - y.w;
    if (close) y.close = close;
    y.why!.lk = up ? 4 : -4;
    void id;
  };

  it('another program losing on luck gets a made-up story, the same one all run', () => {
    const s = world('ohiostate', luckRun('ohiostate', false));
    const text = pulseWhy(s, 'ohiostate')?.text ?? '';
    expect(LUCK_DOWN.some((x) => x.text === text)).toBe(true);
    // A season later, still in the same run: the same story.
    s.history.push({ ...s.history[s.history.length - 1], year: s.year } as SeasonSummary);
    s.year += 1;
    expect(pulseWhy(s, 'ohiostate')?.text).toBe(text);
  });

  it('small programs never get the storied-program stories, and the user never gets any', () => {
    for (const id of ['kentstate', 'akron', 'umass', 'buffalo', 'ballstate']) {
      const s = world(id, luckRun(id, false));
      const text = pulseWhy(s, id)?.text ?? '';
      expect(LUCK_DOWN.filter((x) => x.need === 'history').some((x) => x.text === text)).toBe(false);
    }
    const u = world('georgia', luckRun('georgia', false));
    const text = whyProgram(u, 'georgia').reasons.find((r) => r.kind === 'luck')?.text ?? '';
    expect(text).not.toBe('');
    expect([...LUCK_UP, ...LUCK_DOWN].some((x) => text.includes(x.text))).toBe(false);
  });

  it('a team that got better is told as talent, not luck', () => {
    const s = world('kentstate', (y) => {
      y.why!.o0! += 8;
      y.w = Math.min(12, y.w + 3);
      y.l = 12 - y.w;
    });
    const w = whyProgram(s, 'kentstate');
    expect(w.dir).toBe(1);
    expect(w.split.talent).toBeGreaterThan(1.5);
    expect(w.reasons.some((r) => r.kind === 'luck')).toBe(false);
  });

  it('reads an old save with no facts without throwing', () => {
    const s = world('alabama', (y) => {
      y.w = 2;
      y.l = 10;
    }, false);
    const w = whyProgram(s, 'alabama');
    expect(w.dir).toBe(-1);
    expect(w.reasons.every((r) => r.kind !== 'luck')).toBe(true);
    expect(seasonTag(s, s.year - 1, undefined)).toBe('');
  });

  it('spotlights the risers and fallers, never the user', () => {
    const s = world('kentstate', (y) => {
      y.why!.o0! += 8;
      y.w = 12;
      y.l = 0;
    });
    const items = spotlights(s);
    expect(items.some((n) => n.teams[0] === 'kentstate' && n.kind === 'spotlight')).toBe(true);
    expect(items.every((n) => n.teams[0] !== s.config.userTeamId)).toBe(true);
  });
});
