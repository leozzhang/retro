import { afterEach, describe, expect, it } from 'vitest';
import { generateAthletes } from '../data/rosterGen';
import { TEAMS, teamById } from '../data/teams';
import { TEAM_HISTORY } from '../data/fbs/history';
import { CONF_RULES } from '../data/season/conferences';
import { BOWLS } from '../data/season/postseason';
import { LABELS, TROPHY } from '../data/world';
import { buildHeadCoach } from '../data/coaches';
import { generateSchedule } from '../season/schedule';
import { mulberry32 } from '../engine/math';
import { applyWorld } from './apply';
import { RANGES } from './defaults';
import { exportWorld } from './export';
import { checkWorld, pngSize } from './validate';
import type { WorldFile } from './schema';

const snap = () => JSON.stringify({ teams: TEAMS, history: TEAM_HISTORY, conf: CONF_RULES, bowls: BOWLS, labels: LABELS, trophy: TROPHY });
const base = (): WorldFile => ({ format: 'bcf-world', version: 1, name: 'Test' });
/** A 2x1 PNG, and a 200x10 one (headers only matter to the check). */
const png = (w: number, h: number) => {
  const head = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, w >>> 24, (w >> 16) & 255, (w >> 8) & 255, w & 255, h >>> 24, (h >> 16) & 255, (h >> 8) & 255, h & 255];
  return `data:image/png;base64,${btoa(String.fromCharCode(...head, 8, 6, 0, 0, 0))}`;
};

describe('world files', () => {
  afterEach(() => applyWorld(null));

  it('the default world exported is clean, and applying it changes nothing', () => {
    const before = snap();
    const file = exportWorld();
    const c = checkWorld(file);
    expect(c.errors).toEqual([]);
    expect(c.clamps).toEqual([]);
    expect(c.warnings).toEqual([]);
    const roster = JSON.stringify(generateAthletes(teamById('alabama').profile));
    applyWorld(c.world!);
    expect(snap()).toBe(before);
    expect(JSON.stringify(generateAthletes(teamById('alabama').profile))).toBe(roster);
    applyWorld(null);
    expect(snap()).toBe(before);
  });

  it('a rename changes names, not one rating, and resetting restores the default', () => {
    const before = snap();
    const old = generateAthletes(teamById('alabama').profile);
    const c = checkWorld({
      ...base(),
      labels: { press: 'WRITERS', playoff: 'BCS', pro: 'BIG LEAGUE' },
      awards: { heisman: { name: 'Golden Helmet', short: 'Helmet' }, groza: { name: 'Big Leg Award' } },
      conferences: [
        ...exportWorld().conferences!.map((x) => (x.name === 'Magnolia' ? { ...x, name: 'Deep South', abbr: 'DS' } : x)),
      ],
      teams: Object.fromEntries(TEAMS.filter((t) => t.conference === 'Magnolia').map((t) => [t.id, { conference: 'Deep South' }])),
      bowls: BOWLS.map((b) => ({ name: b.name, tieIns: b.tieIns.map((x) => (x === 'Magnolia' ? 'Deep South' : x)) as [string | null, string | null] })),
      names: { first: Array.from({ length: 30 }, (_, i) => `First${i}`), last: Array.from({ length: 30 }, (_, i) => `Last${i}`) },
    });
    expect(c.errors).toEqual([]);
    c.world!.teams!.alabama = { ...c.world!.teams!.alabama, school: 'Bama', mascot: 'Tide', abbr: 'BAMA', coach: { first: 'Coach', last: 'Test' }, roster: [{ name: 'Joe Starter', pos: 'QB', num: 99 }] };
    applyWorld(c.world!);
    const t = teamById('alabama');
    expect([t.school, t.abbr, t.conference]).toEqual(['Bama', 'BAMA', 'Deep South']);
    expect(TROPHY).toBe('Golden Helmet');
    expect(LABELS.press).toBe('WRITERS');
    expect(CONF_RULES['Deep South'].confGames).toBe(9);
    expect(buildHeadCoach(t).last).toBe('Test');
    const now = generateAthletes(t.profile);
    expect(now.map((a) => a.r)).toEqual(old.map((a) => a.r));
    expect(now.some((a) => a.first === 'Joe' && a.last === 'Starter' && a.pos === 'QB' && a.num === 99)).toBe(true);
    expect(now.filter((a) => !a.real && a.first !== 'Joe').every((a) => a.first.startsWith('First'))).toBe(true);
    expect(TEAM_HISTORY.alabama.recent.every((r) => r.conf === 'Deep South')).toBe(true);
    applyWorld(null);
    expect(snap()).toBe(before);
  });

  it('refuses bad files and names why', () => {
    expect(checkWorld('nope').errors.length).toBe(1);
    expect(checkWorld({ format: 'other' }).errors.length).toBe(1);
    expect(checkWorld({ ...base(), version: 9 }).errors[0]).toMatch(/NEWER VERSION/);
    const c = checkWorld({
      ...base(),
      teams: { nowhere: { school: 'X' }, alabama: { conference: 'Nope', colors: { primary: 'red', secondary: '#000000' }, logo: png(200, 10) }, auburn: { abbr: 'TUSC' } },
      rivalries: [{ a: 'alabama', b: 'ghost', name: 'Ghost Bowl' }],
      bowls: [{ name: 'Lonely Bowl', tieIns: ['Atlantis', null] }],
    });
    const all = c.errors.join('\n');
    expect(c.world).toBeUndefined();
    for (const re of [/UNKNOWN TEAM ID "nowhere"/, /CONFERENCE "Nope"/, /"colors"/, /200x10/, /ABBREVIATION TUSC/, /"ghost"/, /"Atlantis"/]) expect(all).toMatch(re);
  });

  it('clamps strength to the default ranges and says so', () => {
    const c = checkWorld({
      ...base(),
      teams: {
        akron: { tier: 1, prestige: 150, target: { off: 120, def: 10 }, units: { QB: 5 }, logo: png(2, 1) },
        alabama: {
          standouts: Array.from({ length: 10 }, (_, i) => ({ name: `Star ${i}`, pos: 'WR' as const, year: 'SR' as const, redshirt: false, archetype: 'deep', tier: 'elite' as const })),
        },
      },
      rivalries: [{ a: 'alabama', b: 'auburn', name: 'A', rivalryWeek: true }, { a: 'alabama', b: 'georgia', name: 'B', rivalryWeek: true }],
    });
    expect(c.errors).toEqual([]);
    const t = c.world!.teams!;
    expect(t.akron.prestige).toBeLessThanOrEqual(100);
    expect(t.akron.target!.off).toBeLessThan(100);
    expect(t.akron.target!.def).toBeGreaterThan(40);
    expect(t.akron.units!.QB).toBe(2);
    expect(t.alabama.standouts!.length).toBe(RANGES.standouts);
    expect(t.alabama.standouts!.filter((s) => s.tier === 'elite').length).toBe(RANGES.elite);
    expect(c.world!.rivalries![1].rivalryWeek).toBe(false);
    expect(c.clamps.length).toBeGreaterThanOrEqual(7);
    expect(pngSize(png(2, 1))).toEqual({ w: 2, h: 1 });
  });

  it('a team moved to another conference still gets a full schedule', () => {
    const c = checkWorld({ ...base(), teams: { alabama: { conference: 'Big Eighteen' }, ohiostate: { conference: 'Magnolia' }, akron: { conference: 'Independent' } } });
    expect(c.errors).toEqual([]);
    applyWorld(c.world!);
    const games = generateSchedule(TEAMS, 2026, mulberry32(7)).filter((g) => g.kind !== 'champ');
    for (const t of TEAMS) expect(games.filter((g) => g.home === t.id || g.away === t.id).length, t.id).toBe(12);
    const conf = games.filter((g) => g.kind === 'conf' && (g.home === 'alabama' || g.away === 'alabama'));
    expect(conf.every((g) => teamById(g.home === 'alabama' ? g.away : g.home).conference === 'Big Eighteen')).toBe(true);
    expect(games.some((g) => g.kind === 'conf' && (g.home === 'akron' || g.away === 'akron'))).toBe(false);
  });
});
