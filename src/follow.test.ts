import { beforeAll, describe, expect, it } from 'vitest';
import { prospect } from './data/recruits';
import { TEAMS } from './data/teams';
import { groupOf } from './season/emphasis';
import { startOffseason } from './season/offseason';
import { formerCoaches, formerPull, PORTAL } from './season/portal';
import { defaultConfig, newSeason, simSeason } from './season/season';
import { bringsLine, bringsOf } from './season/terms';
import type { SeasonState } from './season/types';
import { squadFor, staffFor } from './season/world';

/** One played-out open season into its offseason, shared; each test takes a copy. */
let done: string;
const config = () => ({ ...defaultConfig('georgia'), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, portal: true, carousel: true, departures: true } });
beforeAll(() => {
  const s = newSeason(config(), 21);
  simSeason(s);
  startOffseason(s);
  done = JSON.stringify(s);
}, 120_000);

const FROM = 'alabama';
const TO = TEAMS.find((t) => t.profile.tier === 4)!.id;

/** Alabama's DB coach moves to a tier-4 school's DB chair, his old chair left open. */
function moved(): { s: SeasonState; coach: string } {
  const s: SeasonState = JSON.parse(done);
  const coach = staffFor(s, FROM).DB.id;
  s.teamState[TO] = { ...s.teamState[TO], staff: { ...s.teamState[TO]?.staff, DB: coach } };
  s.carousel = { ...(s.carousel ?? ({} as NonNullable<SeasonState['carousel']>)), open: [...(s.carousel?.open ?? []), `${FROM}:DB`] };
  return { s, coach };
}
const room = (s: SeasonState, g: string) => squadFor(s, FROM).athletes.filter((a) => groupOf(a.pos) === g);

describe('transfers follow their old coaches', () => {
  it('his old players pull toward his new school; the rest of the roster and other schools do not', () => {
    const { s, coach } = moved();
    const dbs = room(s, 'DB');
    expect(dbs.length).toBeGreaterThan(4);
    for (const a of dbs) {
      const f = formerCoaches(s, a, FROM, TO);
      expect(f[0]?.id).toBe(coach);
      expect(formerPull(s, a, FROM, TO)).toBeGreaterThan(0.05);
      // Not his school, nor one he never joined.
      expect(formerPull(s, a, FROM, FROM)).toBe(0);
      expect(formerPull(s, a, FROM, TEAMS.find((t) => t.id !== TO && t.id !== FROM && t.profile.tier === 4)!.id)).toBe(0);
    }
    for (const a of room(s, 'WR')) expect(formerCoaches(s, a, FROM, TO).some((f) => f.id === coach)).toBe(false);
  });

  it('pulls harder with more trust and a bigger name; off, nothing', () => {
    const { s, coach } = moved();
    const a = room(s, 'DB')[0];
    const base = formerPull(s, a, FROM, TO);
    const t: SeasonState = JSON.parse(JSON.stringify(s));
    t.teamState[FROM].progress = { ...t.teamState[FROM].progress, [a.id]: { ...(t.teamState[FROM].progress?.[a.id] ?? { xp: 0, lvl: 1, d: {} }), ct: 1, ctc: coach } };
    expect(formerPull(t, a, FROM, TO)).toBeGreaterThan(base);
    const r: SeasonState = JSON.parse(JSON.stringify(s));
    r.coaches = { ...r.coaches, [coach]: { ...r.coaches?.[coach], rep: 95 } as NonNullable<SeasonState['coaches']>[string] };
    const lo: SeasonState = JSON.parse(JSON.stringify(s));
    lo.coaches = { ...lo.coaches, [coach]: { ...lo.coaches?.[coach], rep: 35 } as NonNullable<SeasonState['coaches']>[string] };
    expect(formerPull(r, a, FROM, TO)).toBeGreaterThan(formerPull(lo, a, FROM, TO));
    PORTAL.follow.on = false;
    try {
      expect(formerPull(s, a, FROM, TO)).toBe(0);
    } finally {
      PORTAL.follow.on = true;
    }
  });

  it('the hiring card counts by the chair he leaves: a DB coach brings DB recruits and DBs only', () => {
    const s: SeasonState = JSON.parse(done);
    const coach = staffFor(s, FROM).DB.id;
    const b = bringsOf(s, `${FROM}:DB`, coach);
    const rs = s.recruiting!;
    let n = 0;
    for (const [id, m] of Object.entries(rs.interest)) {
      const p = prospect(id);
      if (!p || rs.commits[id] || rs.signed[id] || !(m[FROM] > 0) || groupOf(p.pos) !== 'DB') continue;
      if (Object.values(m).filter((x) => x > m[FROM]).length < 3) n++;
    }
    expect(b.n).toBe(n);
    expect(b.players).toBeGreaterThan(0);
    expect(b.players).toBeLessThanOrEqual(room(s, 'DB').length);
    expect(bringsLine({ n: 3, top: 1, players: 18 }, 'IOWA')).toBe('RECRUITING 3 PROSPECTS HARD (1 4-STAR+). 18 IOWA PLAYERS MAY FOLLOW HIM');
    expect(bringsLine({ n: 1, top: 1, players: 0 }, 'IOWA')).toBe('HE IS RECRUITING 1 PROSPECT HARD (1 4-STAR+)');
    expect(bringsLine({ n: 0, top: 0, players: 18 }, 'IOWA')).toBe('18 IOWA PLAYERS HE COACHED COULD FOLLOW HIM IN THE PORTAL');
  });
});
