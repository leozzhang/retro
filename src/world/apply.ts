import { PROFILES } from '../data/fbs/profiles';
import { CONF_ABBR, CONFERENCES, type TeamProfile } from '../data/fbs/profile';
import { TEAM_HISTORY } from '../data/fbs/history';
import { TEAM_STATE } from '../data/fbs/geo';
import { FIRST_NAMES, LAST_NAMES } from '../data/names';
import { CONF_RULES } from '../data/season/conferences';
import { BOWLS } from '../data/season/postseason';
import { RIVALRIES } from '../data/season/rivalries';
import { TEAMS, teamColors } from '../data/teams';
import { LABELS, setTrophy } from '../data/world';
import { AWARDS } from '../season/awards';
import { PRO_CITIES } from '../season/draft';
import { worldHistory } from '../worldHistory';
import { DEFAULT } from './defaults';
import { worldChanged } from './registry';
import { AWARD_KEYS, type WorldFile } from './schema';

/**
 * Puts a world in place (docs/WORLDFILE.md): the default world first, then the file over it. The data
 * arrays and records are changed in place, so every module that imported them sees the world; then
 * every registered cache is cleared. `null` is the default world. The file must have passed `checkWorld`.
 */
let current: WorldFile | null = null;

export function activeWorld(): WorldFile | null {
  return current;
}

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function refill<T>(arr: T[], items: T[]): void {
  arr.splice(0, arr.length, ...items);
}

function refillRecord<T>(rec: Record<string, T>, items: Record<string, T>): void {
  for (const k of Object.keys(rec)) delete rec[k];
  Object.assign(rec, items);
}

export function applyWorld(w: WorldFile | null): void {
  current = w;
  // The default world.
  const profiles = copy(DEFAULT.profiles);
  refill(CONFERENCES, [...DEFAULT.conferences]);
  refillRecord(CONF_ABBR, { ...DEFAULT.confAbbr });
  refillRecord(CONF_RULES, copy(DEFAULT.confRules));
  refill(BOWLS, copy(DEFAULT.bowls));
  refill(RIVALRIES, copy(DEFAULT.rivalries));
  refillRecord(TEAM_STATE, { ...DEFAULT.teamState });
  refill(FIRST_NAMES, [...DEFAULT.first]);
  refill(LAST_NAMES, [...DEFAULT.last]);
  refill(PRO_CITIES, [...DEFAULT.cities]);
  Object.assign(LABELS, DEFAULT.labels);
  setTrophy(DEFAULT.trophy, DEFAULT.trophyShort);
  for (const a of AWARDS) a.name = DEFAULT.awards[a.id];

  if (w) overlay(w, profiles);
  refill(PROFILES, profiles);
  for (const [i, t] of TEAMS.entries()) {
    const p = profiles[i];
    Object.assign(t, { school: p.school, mascot: p.mascot, abbr: p.abbr, conference: p.conference, colors: teamColors(p), profile: p });
  }

  // History: the file's where given, the rest generated for this world (the default world's is committed).
  const hist = w ? worldHistory() : copy(DEFAULT.history);
  for (const [id, t] of Object.entries(w?.teams ?? {})) if (t.history) hist[id] = copy(t.history);
  refillRecord(TEAM_HISTORY, hist);

  worldChanged();
}

function overlay(w: WorldFile, profiles: TeamProfile[]): void {
  Object.assign(LABELS, w.labels ?? {});
  // The file's awards are by key (`AWARD_KEYS`); checkWorld has turned an old file's ids into keys.
  const award = (id: string) => w.awards?.[AWARD_KEYS[id]];
  const top = award('heisman');
  if (top?.name || top?.short) setTrophy(top.name ?? DEFAULT.trophy, top.short ?? top.name ?? DEFAULT.trophyShort);
  for (const a of AWARDS) {
    if (a.id === 'heisman') a.name = top?.name ?? DEFAULT.trophy;
    else if (award(a.id)?.name) a.name = award(a.id)!.name!;
  }
  if (w.conferences) {
    refill(CONFERENCES, w.conferences.map((c) => c.name));
    refillRecord(CONF_ABBR, Object.fromEntries(w.conferences.map((c) => [c.name, c.abbr ?? c.name.slice(0, 3).toUpperCase()])));
    refillRecord(CONF_RULES, Object.fromEntries(w.conferences.map((c) => [c.name, {
      confGames: c.independent ? 0 : c.confGames ?? 8,
      champGame: !c.independent && !!c.champGame,
      ...(c.independent ? { independent: true } : {}),
    }])));
  }
  if (w.bowls) refill(BOWLS, w.bowls.map((b) => ({ name: b.name, tieIns: b.tieIns ?? [null, null] })));
  if (w.rivalries) refill(RIVALRIES, w.rivalries.map((r) => ({ a: r.a, b: r.b, name: r.name, ...(r.rivalryWeek ? { rivalryWeek: true } : {}) })));
  if (w.draft?.cities) refill(PRO_CITIES, [...w.draft.cities]);
  if (w.names?.first) refill(FIRST_NAMES, [...w.names.first]);
  if (w.names?.last) refill(LAST_NAMES, [...w.names.last]);

  for (const p of profiles) {
    const t = w.teams?.[p.id];
    if (!t) continue;
    if (t.school) p.school = t.school;
    if (t.mascot) p.mascot = t.mascot;
    if (t.abbr) p.abbr = t.abbr.toUpperCase();
    if (t.conference) p.conference = t.conference;
    if (t.state) TEAM_STATE[p.id] = t.state;
    if (t.colors) p.colors = { primary: t.colors.primary, secondary: t.colors.secondary };
    if (t.tier) p.tier = t.tier;
    if (t.prestige !== undefined) p.prestige = t.prestige;
    if (t.target) p.target = { ...p.target, ...t.target };
    if (t.offense) p.offense = { ...p.offense, ...t.offense };
    if (t.units) p.units = { ...t.units };
    if (t.standouts) p.standouts = copy(t.standouts);
    if (t.uniform) {
      // Only the colors that differ from what the team gets anyway, so the default world's template is a no-op.
      const base = teamColors({ ...p, uniform: undefined }) as unknown as Record<string, string>;
      const own = Object.fromEntries(Object.entries(t.uniform).filter(([k, v]) => base[k]?.toLowerCase() !== String(v).toLowerCase()));
      if (Object.keys(own).length) p.uniform = own;
    }
    if (t.logo) p.logo = t.logo;
    if (t.coach) p.coach = { ...t.coach };
    if (t.staff) p.staff = copy(t.staff);
    if (t.roster) p.roster = copy(t.roster);
  }
}
