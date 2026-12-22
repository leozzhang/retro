import { describe, expect, it } from 'vitest';
import { starters } from './data/depth';
import { overall } from './data/positions';
import { TEAMS } from './data/teams';
import { mulberry32 } from './engine/math';
import {
  ATTENTION, attentionAward, drawCeiling, drawShare, attentionOf, attentionPull, attentionXp, gainAttention, haloPicks, raisedPotential, runOf, smallEnough, trackAttention,
} from './season/attention';
import { applyFx } from './season/calls';
import { advanceWeek, defaultConfig, newSeason, seasonOver } from './season/season';
import type { Progress, SeasonSummary } from './season/types';
import { squadFor } from './season/world';

describe('national attention', () => {
  it('raises potential by a share of his gap to his ceiling', () => {
    // An NIU-level starter, a lower-tier starter, and one already near the top, at a ceiling of 88 and half the gap.
    expect(raisedPotential(74, 70, 88, 0.5, ATTENTION.min, ATTENTION.max)).toBe(81);
    expect(raisedPotential(63, 58, 88, 0.5, ATTENTION.min, ATTENTION.max)).toBe(76);
    expect(raisedPotential(83, 80, 88, 0.5, ATTENTION.min, ATTENTION.max)).toBe(86);
    // Never less than the minimum or more than the maximum, never past 99.
    expect(raisedPotential(90, 85, 88, 0.5, ATTENTION.min, ATTENTION.max)).toBe(92);
    expect(raisedPotential(50, 45, 96, 0.75, ATTENTION.min, ATTENTION.max)).toBe(50 + ATTENTION.max);
    expect(raisedPotential(98, 97, 96, 0.5, ATTENTION.min, ATTENTION.max)).toBe(99);
  });

  it('spreads: most land near a national-caliber starter, a few at first-round talent', () => {
    const rng = mulberry32(7);
    const out: number[] = [];
    for (let i = 0; i < 4000; i++) {
      // A 72-rated NIU starter with potential 76, a typical run, through both stages.
      const c = drawCeiling(rng, 1);
      const p1 = raisedPotential(76, 72, c, drawShare(rng, ATTENTION.s1), ATTENTION.min, ATTENTION.max);
      out.push(raisedPotential(p1, 72, c, drawShare(rng, ATTENTION.s2), ATTENTION.min2));
    }
    const share = (f: (x: number) => boolean) => out.filter(f).length / out.length;
    expect(share((x) => x <= 81)).toBeGreaterThan(0.1);
    expect(share((x) => x >= 90)).toBeGreaterThan(0.05);
    expect(share((x) => x >= 90)).toBeLessThan(0.3);
    expect(Math.max(...out)).toBeLessThanOrEqual(ATTENTION.ceiling.hi);
  });

  it('keeps a window of the last games, the latest a start', () => {
    const p: Progress = { xp: 0, lvl: 0, d: {} };
    for (const z of [1, 0.9, 0.8]) trackAttention(p, 2026, true, z);
    trackAttention(p, 2026, false, 0);
    expect(p.aw).toEqual([1, 0.9, 0.8, null]);
    expect(runOf(p.aw)).toBeUndefined();
    trackAttention(p, 2026, true, 0.6);
    expect(p.aw).toEqual([0.9, 0.8, null, 0.6]);
    expect(runOf(p.aw)!.starts).toBe(3);
    expect(runOf(p.aw)!.z).toBeCloseTo((0.9 + 0.8 + 0.6) / 3, 6);
  });

  it('an old save without it reads as none', () => {
    const p: Progress = { xp: 0, lvl: 0, d: {} };
    expect(attentionOf(p, 2026)).toBe(0);
    expect(attentionXp(p, 2026)).toBe(1);
    expect(attentionPull(p, 2026, 'portal')).toBe(0);
    expect(attentionAward(p, 2026)).toBe(1);
    expect(haloPicks([{ year: 2025, champion: 'georgia' } as SeasonSummary]).size).toBe(0);
  });

  it('stage 1 raises his ceiling and his overall now, and marks the team', () => {
    const s = newSeason(defaultConfig('georgia'), 3);
    const team = TEAMS.find((t) => t.profile.tier === 5 && smallEnough(s, t.id))!;
    const a = Object.values(starters(squadFor(s, team.id))).find((x) => x.pos === 'WR')!;
    const e = gainAttention(s, team.id, a, 4, 1.1, 3, undefined, 5, mulberry32(1));
    const p = s.teamState[team.id].progress![a.id];
    expect(e.pot[1]).toBeGreaterThanOrEqual(Math.max(a.potential, overall(a.r, a.pos)) + ATTENTION.min);
    expect(e.pot[1]).toBeLessThanOrEqual(Math.max(Math.max(a.potential, overall(a.r, a.pos)) + ATTENTION.min, ATTENTION.ceiling.hi));
    expect(p.att!.c).toBeGreaterThanOrEqual(ATTENTION.ceiling.lo);
    expect(p.att).toMatchObject({ y: s.year, s: 1, w: 5, n: 0 });
    expect(s.teamState[team.id].att).toEqual({ y: s.year, id: a.id });
    const now = squadFor(s, team.id).athletes.find((x) => x.id === a.id)!;
    expect(now.potential).toBe(e.pot[1]);
    expect(overall(now.r, now.pos)).toBeGreaterThanOrEqual(overall(a.r, a.pos));
    expect(attentionXp(p, s.year)).toBe(ATTENTION.xp);
    expect(attentionPull(p, s.year, 'portal')).toBeCloseTo(ATTENTION.portal[0], 6);
  });

  it('the coach\'s calls move his exposure and his pull toward leaving', () => {
    const cfg = defaultConfig('northernillinois');
    const s = newSeason(cfg, 4);
    const a = Object.values(starters(squadFor(s, cfg.userTeamId))).find((x) => x.pos === 'QB')!;
    gainAttention(s, cfg.userTeamId, a, 4, 1, 2, undefined, 5, mulberry32(2));
    const p = s.teamState[cfg.userTeamId].progress![a.id];
    applyFx(s, [{ k: 'exposure', id: a.id, v: 0.5 }, { k: 'pull', id: a.id, v: -0.6 }], 6, 'test');
    expect(p.att!.ex).toBe(0.5);
    expect(attentionPull(p, s.year, 'portal')).toBeCloseTo(ATTENTION.portal[0] + ATTENTION.exPull * 0.5 - 0.6, 6);
    applyFx(s, [{ k: 'promise', id: a.id, kind: 'throw' }], 6, 'test');
    expect(p.pr?.kind).toBe('throw');
  });

  it('a season: at most one a team, every one at a smaller program, recorded in history', { timeout: 120000 }, () => {
    const s = newSeason(defaultConfig('georgia'), 5);
    while (!seasonOver(s)) advanceWeek(s);
    const recs = s.history[s.history.length - 1].att ?? [];
    expect(recs.length).toBeGreaterThan(0);
    expect(new Set(recs.map((r) => r.team)).size).toBe(recs.length);
    for (const r of recs) {
      const p = s.teamState[r.team].progress![r.id];
      expect(p.att?.s).toBe(r.s);
      expect(p.att?.o).toBeLessThanOrEqual(ATTENTION.maxOvr);
      expect(s.teamState[r.team].att?.id).toBe(r.id);
    }
  });
});
