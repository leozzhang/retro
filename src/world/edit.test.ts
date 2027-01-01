import { afterEach, describe, expect, it } from 'vitest';
import { generateAthletes } from '../data/rosterGen';
import { TEAMS, teamById } from '../data/teams';
import { TEAM_HISTORY } from '../data/fbs/history';
import { CONF_RULES, isIndependent } from '../data/season/conferences';
import { defaultConfig, newSeason, nextSeason } from '../season/season';
import { announceEdits, newcomerNews } from '../season/realign';
import { fanPulse } from '../season/fanPulse';
import type { SeasonState } from '../season/types';
import { activeWorld, applyWorld } from './apply';
import { applyEdits, confRenames, editedWorld, editsBetween, LEAGUE, leagueConfs, leagueRows, leagueRules } from './edit';
import { BOWLS } from '../data/season/postseason';
import { CONF_ABBR } from '../data/fbs/profile';
import { joinedFrom, sameConf } from '../season/confNames';

const fresh = (): SeasonState => newSeason({ ...defaultConfig('alabama') }, 7);
const rows = () => leagueRows();
/** A regular conference and its teams. */
const conf = (i = 0) => {
  const c = [...new Set(TEAMS.map((t) => t.conference))].filter((x) => !isIndependent(x))[i];
  return { c, ids: TEAMS.filter((t) => t.conference === c).map((t) => t.id) };
};

describe('EDIT THE LEAGUE', () => {
  afterEach(() => applyWorld(null));

  it('the default league passes the rules; a thin conference, a shared abbreviation or a bad color do not', () => {
    expect(leagueRules(rows()).errors).toEqual([]);
    const { c, ids } = conf();
    const other = conf(1).c;
    const thin = rows().map((r) => (ids.slice(0, ids.length - LEAGUE.minTeams + 1).includes(r.id) ? { ...r, conference: other } : r));
    const chk = leagueRules(thin);
    expect(chk.errors.some((e) => e.includes(c.toUpperCase()))).toBe(true);
    expect(chk.bad.has(c)).toBe(true);
    const dup = rows();
    dup[1].abbr = dup[0].abbr;
    expect(leagueRules(dup).errors.some((e) => e.includes('BOTH USE'))).toBe(true);
    const bad = rows();
    bad[0].primary = 'red';
    expect(leagueRules(bad).errors.some((e) => e.includes('#RRGGBB'))).toBe(true);
  });

  it('a rename changes names only: ratings and history stay, and the world takes its new name', () => {
    const old = generateAthletes(teamById('alabama').profile);
    const hist = JSON.stringify(TEAM_HISTORY);
    expect(applyEdits({ alabama: { school: 'Bama', mascot: 'Tide', abbr: 'BAMA' } }, { name: 'DEFAULT WORLD (TEST)' })).toEqual([]);
    const t = teamById('alabama');
    expect([t.school, t.mascot, t.abbr]).toEqual(['Bama', 'Tide', 'BAMA']);
    expect(activeWorld()?.name).toBe('DEFAULT WORLD (TEST)');
    expect(generateAthletes(t.profile).map((a) => a.r)).toEqual(old.map((a) => a.r));
    expect(JSON.stringify(TEAM_HISTORY)).toBe(hist);
  });

  it('new colors drop the hand-tuned uniform, so the jersey follows them', () => {
    const c = editedWorld({ alabama: { primary: '#123456', secondary: '#abcdef' } });
    expect(c.errors).toEqual([]);
    expect(c.world!.teams!.alabama.uniform).toBeUndefined();
    applyWorld(c.world!);
    expect(teamById('alabama').colors.jerseyHome).toBe('#123456');
  });

  it('a conference move keeps the past as it was and cuts the games a season to the new size', () => {
    const { c, ids } = conf();
    const to = conf(1).c;
    const hist = JSON.stringify(TEAM_HISTORY);
    const moved = ids.slice(0, ids.length - 7);
    expect(applyEdits(Object.fromEntries(moved.map((id) => [id, { conference: to }])))).toEqual([]);
    expect(moved.every((id) => teamById(id).conference === to)).toBe(true);
    expect(CONF_RULES[c].confGames).toBe(6);
    expect(JSON.stringify(TEAM_HISTORY)).toBe(hist);
  });

  it('a few changes make a news item each; more fold into one; moves wait in realign, and a reversal clears them', () => {
    const s = fresh();
    const was = rows();
    const one = was.map((r) => (r.id === 'alabama' ? { ...r, school: 'Bama' } : r));
    expect(announceEdits(s, was, one).rebrands).toBe(1);
    expect(s.news.filter((n) => n.kind === 'league')).toHaveLength(1);
    const four = was.map((r, i) => (i < 4 ? { ...r, mascot: `M${i}` } : r));
    announceEdits(s, was, four);
    const last = s.news[s.news.length - 1];
    expect(last.teams).toHaveLength(4);
    expect(last.text).toMatch(/^LEAGUE REBRAND: 4 programs/);

    const to = conf(1).c;
    const mover = conf().ids[0];
    const moved = was.map((r) => (r.id === mover ? { ...r, conference: to } : r));
    announceEdits(s, was, moved);
    expect(s.realign).toEqual({ [mover]: to });
    expect(s.news[s.news.length - 1].text).toMatch(/will leave .* and join/);
    announceEdits(s, moved, was);
    expect(s.realign).toBeUndefined();
    expect(s.news[s.news.length - 1].text).toMatch(/stays in/);
  });

  it('the same color in other letters is no change', () => {
    const was = rows();
    const now = was.map((r) => ({ ...r, primary: r.primary.toLowerCase(), secondary: r.secondary.toUpperCase() }));
    expect(editsBetween(was, now)).toEqual({});
  });

  it('a conference rename: its teams, rules, abbreviation and bowls follow; moves and the record of names too', () => {
    const { c, ids } = conf();
    const confsWas = leagueConfs();
    const confs = confsWas.map((x) => (x.key === c ? { ...x, name: 'Deep South', abbr: 'DS' } : x));
    const dup = confsWas.map((x, i) => (i === 1 ? { ...x, name: confsWas[0].name } : x));
    expect(leagueRules(rows(), dup).errors.some((e) => e.includes('TWO CONFERENCES'))).toBe(true);
    expect(leagueRules(rows(), confs).errors).toEqual([]);
    const games = CONF_RULES[c].confGames;
    const tied = BOWLS.filter((b) => b.tieIns.includes(c)).length;
    expect(applyEdits({}, undefined, confRenames(confsWas, confs))).toEqual([]);
    expect(ids.every((id) => teamById(id).conference === 'Deep South')).toBe(true);
    expect(CONF_RULES['Deep South'].confGames).toBe(games);
    expect(CONF_ABBR['Deep South']).toBe('DS');
    expect(BOWLS.filter((b) => b.tieIns.includes('Deep South')).length).toBe(tied);

    const s = fresh();
    const mover = conf(1).ids[0];
    s.realign = { [mover]: c };
    const was = leagueRows(s.realign);
    announceEdits(s, was, was, confsWas, confs);
    expect(s.realign).toEqual({ [mover]: 'Deep South' });
    expect(s.confRenames).toEqual({ [c]: 'Deep South' });
    expect(sameConf(s, c, 'Deep South')).toBe(true);
    expect(s.news.some((n) => n.kind === 'league' && n.text.includes('is now the Deep South') && n.teams.length === ids.length)).toBe(true);
  });

  it('the moves happen as the next season starts: the new conference, twelve games each, the news', () => {
    const s = fresh();
    const to = conf(1).c;
    const mover = conf().ids[0];
    s.realign = { [mover]: to };
    const next = nextSeason(s);
    expect(teamById(mover).conference).toBe(to);
    expect(next.realign).toBeUndefined();
    for (const t of TEAMS) expect(next.games.filter((g) => g.home === t.id || g.away === t.id)).toHaveLength(12);
    expect(next.news.some((n) => n.kind === 'league' && n.teams.includes(mover) && /officially joins/.test(n.text))).toBe(true);
  });

  it('no moves: the next season starts in the same world', () => {
    const s = fresh();
    nextSeason(s);
    expect(activeWorld()).toBeNull();
  });

  it('fans talk about a move announced, the new conference in year one, and the newcomers make the news', () => {
    const s = fresh();
    const { c: from, ids } = conf();
    const to = conf(1).c;
    const mover = ids[0];
    s.realign = { [mover]: to };
    expect(fanPulse(s, mover).all.some((p) => p.key === 'moving' && p.group === 'realign')).toBe(true);
    // A program already in the new conference hears about its newcomer, unless they're rivals (said once, as the rivalry).
    const mate = conf(1).ids[0];
    expect(fanPulse(s, mate).all.some((p) => (p.key === 'confShake' || p.key === `rivalMove:${mover}`) && p.teams?.includes(mover))).toBe(true);
    const next = nextSeason(s);
    expect(joinedFrom(next, mover)).toBeUndefined();
    // Last season on record in the old conference: the dynasty's own seasons are what make a newcomer.
    next.history.push({ year: next.year - 1, teams: { [mover]: { conf: from } } } as unknown as SeasonState['history'][number]);
    expect(joinedFrom(next, mover)).toBe(from);
    expect(joinedFrom(next, mate)).toBeUndefined();
    const pulse = fanPulse(next, mover).all;
    expect(pulse.some((p) => p.key === 'newConf' && /ONE|OF \d+/.test(p.text))).toBe(true);
    const news = newcomerNews(next, 15);
    expect(news).toHaveLength(1);
    expect(news[0].teams).toEqual([mover]);
    expect(news[0].text).toMatch(/first/);
    expect(news[0].text).toContain(to);
  });

  it('no moves: nobody is a newcomer and the fans say nothing of realignment', () => {
    const s = fresh();
    expect(newcomerNews(s, 15)).toHaveLength(0);
    for (const t of TEAMS.slice(0, 20)) expect(fanPulse(s, t.id).all.some((p) => p.group === 'realign' && p.key !== 'newConf')).toBe(false);
  });
});
