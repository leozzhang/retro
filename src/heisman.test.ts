import { describe, expect, it } from 'vitest';
import { starters, twosSquad } from './data/depth';
import { haloPicks } from './season/attention';
import { applyFx } from './season/calls';
import { tapeValue } from './season/draft';
import { HEISMAN, heismanAward, heismanPlace, heismanStanding } from './season/heisman';
import { defaultConfig, engineTeam, newSeason } from './season/season';
import type { SeasonSummary } from './season/types';
import { squadFor } from './season/world';
import { playedOut } from './testSeasons';

const make = () => newSeason(defaultConfig('georgia'), 5);

describe('the Heisman', { timeout: 120000 }, () => {
  it('the finalists go into the history, winner first, and the voters\' winner is the one named', () => {
    const s = playedOut('heisman:georgia:5', make);
    const h = s.history.find((x) => x.year === s.year)!;
    expect(h.hf?.length).toBe(HEISMAN.finalists);
    expect(h.hf![0].team).toBe(h.heismanTeam);
    expect(heismanPlace(s, h.hf![0].id)).toBe(1);
    expect(heismanPlace(s, h.hf![1].id)).toBe(2);
  });

  it('is worth draft points, standing and a pipeline at his position', () => {
    const tape = { z: 0, n: 0, seen: true };
    expect(tapeValue({ ...tape, h: 1 }) - tapeValue(tape)).toBe(HEISMAN.draft[0]);
    expect(tapeValue({ ...tape, h: 2 }) - tapeValue(tape)).toBe(HEISMAN.draft[1]);
    const h = { year: 2026, champion: 'x', hf: [{ team: 'a', id: '1', pos: 'QB' }, { team: 'b', id: '2', pos: 'WR' }] } as SeasonSummary;
    expect(heismanStanding(h, 'a')).toBe(HEISMAN.standing);
    expect(heismanStanding(h, 'b')).toBe(0);
    const halo = haloPicks([h]);
    expect([...halo.values()].reduce((a, b) => a + b, 0)).toBe(HEISMAN.halo[0] + HEISMAN.halo[1]);
  });

  it('the campaign\'s exposure raises his Heisman score, this season only', () => {
    expect(heismanAward({ xp: 0, lvl: 0, d: {}, hz: { y: 2026, ex: 0.5 } }, 2026)).toBeCloseTo(1 + HEISMAN.exAward * 0.5);
    expect(heismanAward({ xp: 0, lvl: 0, d: {}, hz: { y: 2025, ex: 0.5 } }, 2026)).toBe(1);
  });

  it('KEEP HIM IN keeps him on the field when the twos come in, for that game only', () => {
    const s = newSeason(defaultConfig('georgia'), 5);
    const sq = squadFor(s, 'georgia');
    const [slot, qb] = Object.entries(starters(sq)).find(([, a]) => a.pos === 'QB')!;
    applyFx(s, [{ k: 'keep', id: qb.id }], s.week, 'test');
    const t = engineTeam(s, 'georgia', sq, { passShare: 0.5 } as never);
    expect(t.stay).toEqual([qb.id]);
    expect(starters(twosSquad(sq, undefined, t.stay))[slot].id).toBe(qb.id);
    expect(starters(twosSquad(sq))[slot].id).not.toBe(qb.id);
    s.week++;
    expect(engineTeam(s, 'georgia', sq, { passShare: 0.5 } as never).stay).toBeUndefined();
  });
});
