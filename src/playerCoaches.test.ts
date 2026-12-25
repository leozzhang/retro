import { describe, expect, it } from 'vitest';
import { generatedCoach, parseCoachId, playerCoachId } from './data/coaches';
import { buildSquad } from './data/depth';
import { teamById } from './data/teams';
import { coachBio } from './season/coachBio';
import { groupOf } from './season/emphasis';
import { PLAYER_COACH, placePlayerCoaches } from './season/playerCoaches';
import { defaultConfig, newSeason } from './season/season';
import { gasFor } from './season/world';

const team = 'alabama';

describe('former players as coaches', () => {
  it('a GA id keeps his athlete id, his name and his playing career', () => {
    const a = buildSquad(teamById(team)).athletes[5];
    for (const pid of [a.id, 'texas-a-m-w2027.WR.3', 'r2027.ab.4']) {
      const id = playerCoachId(team, 'WR', 2027, 2, pid);
      const p = parseCoachId(id)!;
      expect(p.team.id).toBe(team);
      expect(p.role).toBe('WR');
      expect(p.ga).toBe(true);
      expect(p.player).toBe(pid);
    }
    const id = playerCoachId(team, groupOf(a.pos), 2027, 2, a.id);
    const c = generatedCoach(id)!;
    expect([c.first, c.last]).toEqual([a.first, a.last]);
    expect(c.age).toBeLessThanOrEqual(23);
    const bio = coachBio(id);
    expect(bio.played?.player).toBe(a.id);
    expect(bio.played?.team).toBe(team);
    expect(bio.played?.pos).toBe(a.pos);
    // An ordinary GA has no player.
    expect(parseCoachId(`${team}-wr.2027.ga0`)!.player).toBeUndefined();
  });

  it('an undrafted senior with a coach\'s mind takes a GA slot that opened this offseason; the control keeps none', () => {
    const s = newSeason(defaultConfig(team), 3);
    const sq = buildSquad(teamById(team)).athletes;
    // Every senior is a candidate; a slot opened this offseason.
    (s.teamState[team] ??= {}).ga = [`${team}-wr.${s.year}.ga0`, `${team}-db.${s.year - 1}.ga1`];
    const grads = sq.map((a) => ({ a, team }));
    const { min, odds } = PLAYER_COACH;
    Object.assign(PLAYER_COACH, { min: -99, odds: 1 });
    try {
      PLAYER_COACH.on = false;
      placePlayerCoaches(s, grads, new Set());
      expect(s.pcoach).toBeUndefined();
      PLAYER_COACH.on = true;
      // A drafted player never stays.
      placePlayerCoaches(s, grads, new Set(sq.map((a) => a.id)));
      expect(s.pcoach).toBeUndefined();
      placePlayerCoaches(s, grads, new Set());
    } finally {
      Object.assign(PLAYER_COACH, { min, odds, on: true });
    }
    const [[pid, id]] = Object.entries(s.pcoach!);
    expect(gasFor(s, team)).toEqual([id, `${team}-db.${s.year - 1}.ga1`]);
    expect(parseCoachId(id)!.player).toBe(pid);
    expect(s.news.some((n) => n.text.includes('graduate assistant'))).toBe(true);
    // He's remembered into the next season.
    expect(newSeason(s.config, 3, s.year + 1, s).pcoach).toEqual(s.pcoach);
  });
});
