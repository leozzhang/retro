import { TEAM_HISTORY } from '../data/fbs/history';
import { CONF_ABBR, CONFERENCES } from '../data/fbs/profile';
import { CONF_RULES, isIndependent } from '../data/season/conferences';
import { luminance, TEAMS } from '../data/teams';
import { DEFAULT } from './defaults';
import { exportWorld } from './export';
import { useWorld } from './store';
import { checkWorld, type WorldCheck } from './validate';
import type { WorldFile } from './schema';

/**
 * EDIT THE LEAGUE (docs/WORLDFILE.md, "Editing in a dynasty"): a dynasty's own changes to the world it
 * plays in: names, abbreviations and colors now, conference moves when the next season starts
 * (season/realign.ts). The edited world is the world in place as a file (`exportWorld`) with the
 * changes over it and every program's history kept as it stands, so the past doesn't change with the
 * conferences. The screen is render/leagueScreen.ts.
 */

/** A team's edit: any of its names, its colors, its conference (next season's). */
export interface TeamEdit {
  school?: string;
  mascot?: string;
  abbr?: string;
  primary?: string;
  secondary?: string;
  conference?: string;
}

/** The limits the editor holds every team to; the text lengths are the world file's (world/validate.ts). */
export const LEAGUE = {
  school: 22,
  mascot: 22,
  /** A conference's name (the world file's limit). */
  conf: 20,
  abbr: 5,
  abbrMin: 2,
  /** A conference's teams: below `minTeams` or above `maxTeams` won't save; outside `warnBelow`..`warnAbove` warns. */
  minTeams: 6,
  maxTeams: 20,
  warnBelow: 8,
  warnAbove: 16,
  /** Independents: more than `maxIndep` won't save, more than `warnIndep` warns (their schedules fill with nonconference games). */
  maxIndep: 10,
  warnIndep: 4,
  /** A conference's mean prestige moving more than this warns. */
  prestigeShift: 12,
  /** Primary and secondary closer than this in brightness and hue distance warn. */
  colorClose: 0.08,
};

const HEX = /^#[0-9a-fA-F]{6}$/;
/** Characters a name may hold. */
export const NAME_CHARS = /^[A-Za-z0-9 &.'-]$/;
export const ABBR_CHARS = /^[A-Za-z0-9]$/;

/** One team as the editor holds it: next season's conference. */
export interface LeagueRow {
  id: string;
  school: string;
  mascot: string;
  abbr: string;
  primary: string;
  secondary: string;
  /** Next season's conference (the moves announced included), by its key: its name as the editor opened. */
  conference: string;
  /** This season's. */
  now: string;
}

/** Every team as it stands, with the moves already announced (`pending`) as its conference. */
export function leagueRows(pending: Record<string, string> = {}): LeagueRow[] {
  return TEAMS.map((t) => ({
    id: t.id, school: t.school, mascot: t.mascot, abbr: t.abbr,
    primary: t.profile.colors.primary, secondary: t.profile.colors.secondary,
    conference: pending[t.id] ?? t.conference, now: t.conference,
  }));
}

/** A conference as the editor holds it: `key` is its name as the editor opened, `name` and `abbr` as edited. */
export interface ConfRow {
  key: string;
  name: string;
  abbr: string;
}

export const leagueConfs = (): ConfRow[] => CONFERENCES.map((c) => ({ key: c, name: c, abbr: CONF_ABBR[c] ?? c.slice(0, 3).toUpperCase() }));

/** A conference's new name and abbreviation by key, for the ones that changed. */
export function confRenames(was: ConfRow[], now: ConfRow[]): Record<string, { name: string; abbr: string }> {
  const by = new Map(was.map((c) => [c.key, c]));
  const out: Record<string, { name: string; abbr: string }> = {};
  for (const c of now) {
    const o = by.get(c.key);
    if (o && (c.name !== o.name || c.abbr !== o.abbr)) out[c.key] = { name: c.name.trim(), abbr: c.abbr.toUpperCase() };
  }
  return out;
}

/** Two colors the same, whatever the case of their letters. */
export const sameColor = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** How far apart two colors are, 0-1 (a rough RGB distance). */
function colorGap(a: string, b: string): number {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) / Math.sqrt(3);
}

export interface LeagueCheck {
  errors: string[];
  warnings: string[];
  /** Each conference's teams next season. */
  sizes: Map<string, number>;
  /** Conferences with an error or a warning, for the counts' colors. */
  bad: Set<string>;
  warn: Set<string>;
}

/**
 * What keeps the edits from saving and what's worth knowing, on next season's conferences. `confs` are
 * the conferences as edited (their names in the messages, and their own rules); left out, as they stand.
 */
export function leagueRules(rows: LeagueRow[], confs: ConfRow[] = leagueConfs()): LeagueCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  const nameOf = new Map(confs.map((c) => [c.key, c.name.trim() || c.key]));
  // The conferences' own names and abbreviations.
  const confNames = new Map<string, string>();
  const confAbbrs = new Map<string, string>();
  for (const c of confs) {
    const nm = c.name.trim();
    const who = (nm || c.key).toUpperCase();
    if (!nm) errors.push(`A CONFERENCE (WAS ${c.key.toUpperCase()}) HAS NO NAME.`);
    else if (nm.length > LEAGUE.conf) errors.push(`${who}: A CONFERENCE NAME IS AT MOST ${LEAGUE.conf} CHARACTERS.`);
    else if (confNames.has(nm.toUpperCase())) errors.push(`TWO CONFERENCES ARE NAMED ${who}.`);
    confNames.set(nm.toUpperCase(), c.key);
    const ab = c.abbr.toUpperCase();
    if (!/^[A-Z0-9]+$/.test(ab) || ab.length < LEAGUE.abbrMin || ab.length > LEAGUE.abbr) errors.push(`${who}: THE ABBREVIATION MUST BE ${LEAGUE.abbrMin}-${LEAGUE.abbr} LETTERS OR DIGITS.`);
    else if (confAbbrs.has(ab)) errors.push(`${who} AND ${confAbbrs.get(ab)} BOTH USE ${ab}.`);
    confAbbrs.set(ab, who);
  }
  const bad = new Set<string>();
  const warn = new Set<string>();
  const abbrs = new Map<string, string>();
  const full = new Map<string, string>();
  for (const r of rows) {
    const who = (r.school.trim() || r.id).toUpperCase();
    if (!r.school.trim()) errors.push(`A TEAM (${r.id}) HAS NO SCHOOL NAME.`);
    else if (r.school.length > LEAGUE.school) errors.push(`${who}: THE SCHOOL NAME IS OVER ${LEAGUE.school} CHARACTERS.`);
    if (!r.mascot.trim()) errors.push(`${who} HAS NO MASCOT.`);
    else if (r.mascot.length > LEAGUE.mascot) errors.push(`${who}: THE MASCOT IS OVER ${LEAGUE.mascot} CHARACTERS.`);
    const ab = r.abbr.toUpperCase();
    if (!/^[A-Z0-9]+$/.test(ab) || ab.length < LEAGUE.abbrMin || ab.length > LEAGUE.abbr) errors.push(`${who}: THE ABBREVIATION MUST BE ${LEAGUE.abbrMin}-${LEAGUE.abbr} LETTERS OR DIGITS.`);
    else if (abbrs.has(ab)) errors.push(`${who} AND ${abbrs.get(ab)} BOTH USE ${ab}.`);
    abbrs.set(ab, who);
    if (!HEX.test(r.primary) || !HEX.test(r.secondary)) errors.push(`${who}: A COLOR ISN'T #RRGGBB.`);
    else if (colorGap(r.primary, r.secondary) < LEAGUE.colorClose && Math.abs(luminance(r.primary) - luminance(r.secondary)) < LEAGUE.colorClose) {
      warnings.push(`${who}: THE TWO COLORS ARE HARD TO TELL APART.`);
    }
    const name = `${r.school.trim()} ${r.mascot.trim()}`.toUpperCase();
    if (full.has(name)) warnings.push(`${full.get(name)} AND ${who} ARE BOTH THE ${name}.`);
    full.set(name, who);
  }

  // Conferences: sizes, games, independents, where the powers went.
  const sizes = new Map<string, number>(CONFERENCES.map((c) => [c, 0]));
  for (const r of rows) sizes.set(r.conference, (sizes.get(r.conference) ?? 0) + 1);
  const prestige = (conf: string, by: (id: string) => string) => {
    const v = TEAMS.filter((t) => by(t.id) === conf).map((t) => t.profile.prestige);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  };
  const nowConf = new Map(TEAMS.map((t) => [t.id, t.conference]));
  const nextConf = new Map(rows.map((r) => [r.id, r.conference]));
  const tier1 = TEAMS.filter((t) => t.profile.tier === 1).length;
  for (const [c, n] of sizes) {
    const C = (nameOf.get(c) ?? c).toUpperCase();
    // The league as it stands isn't judged (a world file may hold a small conference): only what the edits change.
    if (TEAMS.every((t) => (nowConf.get(t.id) === c) === (nextConf.get(t.id) === c))) continue;
    if (isIndependent(c)) {
      if (n > LEAGUE.maxIndep) {
        errors.push(`${n} INDEPENDENTS: AT MOST ${LEAGUE.maxIndep}.`);
        bad.add(c);
      } else if (n > LEAGUE.warnIndep) {
        warnings.push(`${n} INDEPENDENTS: THEIR SCHEDULES ARE ALL NONCONFERENCE GAMES, AND NONE CAN WIN A TITLE GAME.`);
        warn.add(c);
      }
      continue;
    }
    if (n < LEAGUE.minTeams) {
      errors.push(`${C} WOULD HAVE ${n} TEAM${n === 1 ? '' : 'S'}: A CONFERENCE NEEDS AT LEAST ${LEAGUE.minTeams}.`);
      bad.add(c);
      continue;
    }
    if (n > LEAGUE.maxTeams) {
      errors.push(`${C} WOULD HAVE ${n} TEAMS: AT MOST ${LEAGUE.maxTeams}.`);
      bad.add(c);
      continue;
    }
    const games = confGamesFor(c, n);
    if (n < LEAGUE.warnBelow) {
      warnings.push(`${C} WOULD HAVE ${n} TEAMS: ${games} CONFERENCE GAMES A SEASON.`);
      warn.add(c);
    } else if (n > LEAGUE.warnAbove) {
      warnings.push(`${C} WOULD HAVE ${n} TEAMS: EACH PLAYS ONLY ${games} OF THE ${n - 1} OTHERS.`);
      warn.add(c);
    } else if (games !== (CONF_RULES[c]?.confGames ?? games)) {
      warnings.push(`${C}: ${games} CONFERENCE GAMES A SEASON WITH ${n} TEAMS (NOW ${CONF_RULES[c].confGames}).`);
    }
    const ones = TEAMS.filter((t) => t.profile.tier === 1 && nextConf.get(t.id) === c).length;
    if (ones > tier1 / 2) {
      warnings.push(`${C} WOULD HOLD ${ones} OF THE ${tier1} BIGGEST PROGRAMS. THE REST OF THE LEAGUE THINS OUT.`);
      warn.add(c);
    }
    const before = prestige(c, (id) => nowConf.get(id)!);
    const after = prestige(c, (id) => nextConf.get(id)!);
    if (before && Math.abs(after - before) > LEAGUE.prestigeShift) {
      warnings.push(`${C}'S PROGRAMS WOULD BE ${after > before ? 'FAR STRONGER' : 'FAR WEAKER'} ON AVERAGE (PRESTIGE ${Math.round(before)} -> ${Math.round(after)}).`);
      warn.add(c);
    }
  }
  return { errors, warnings, sizes, bad, warn };
}

/** A conference's games a season at `size` teams: its own rule (the default world's, else the world's, else 8), cut to fit. */
export function confGamesFor(conf: string, size: number): number {
  const base = DEFAULT.confRules[conf]?.confGames ?? CONF_RULES[conf]?.confGames ?? 8;
  return Math.max(0, Math.min(base, size - 1, 10));
}

/** Names, abbreviations and colors as edits over the rows as they were (conferences aside). */
export function editsBetween(was: LeagueRow[], now: LeagueRow[]): Record<string, TeamEdit> {
  const out: Record<string, TeamEdit> = {};
  const by = new Map(was.map((r) => [r.id, r]));
  for (const r of now) {
    const o = by.get(r.id);
    if (!o) continue;
    const e: TeamEdit = {};
    for (const k of ['school', 'mascot', 'abbr', 'conference'] as const) if (r[k] !== o[k]) e[k] = r[k];
    for (const k of ['primary', 'secondary'] as const) if (!sameColor(r[k], o[k])) e[k] = r[k];
    if (Object.keys(e).length) out[r.id] = e;
  }
  return out;
}

export interface WorldMeta {
  name: string;
  author?: string;
  description?: string;
}

/**
 * The world in place with `edits` over it, every program's history kept as it stands. A conference
 * in `edits` moves the team now (season/realign.ts only passes them as the new season starts), and
 * the conferences it touches get their games a season for their new size.
 */
export function editedWorld(edits: Record<string, TeamEdit>, meta?: WorldMeta, renames: Record<string, { name: string; abbr: string }> = {}): WorldCheck {
  const w = exportWorld(meta);
  const teams = w.teams!;
  for (const [id, t] of Object.entries(teams)) t.history ??= JSON.parse(JSON.stringify(TEAM_HISTORY[id])) as typeof t.history;
  const touched = new Set<string>();
  for (const [id, e] of Object.entries(edits)) {
    const t = teams[id];
    if (!t) continue;
    if (e.school !== undefined) t.school = e.school.trim();
    if (e.mascot !== undefined) t.mascot = e.mascot.trim();
    if (e.abbr !== undefined) t.abbr = e.abbr.toUpperCase();
    if (e.primary !== undefined || e.secondary !== undefined) {
      t.colors = { primary: e.primary ?? t.colors!.primary, secondary: e.secondary ?? t.colors!.secondary };
      // The uniform follows the new colors; the logo stays.
      delete t.uniform;
    }
    if (e.conference !== undefined && e.conference !== t.conference) {
      touched.add(t.conference!);
      touched.add(e.conference);
      t.conference = e.conference;
    }
  }
  for (const c of w.conferences!) {
    if (!touched.has(c.name) || c.independent) continue;
    const size = Object.values(teams).filter((t) => t.conference === c.name).length;
    c.confGames = confGamesFor(c.name, size);
    c.champGame = (DEFAULT.confRules[c.name]?.champGame ?? true) && size >= 4;
  }
  // Renamed conferences: the list, the teams in them, the bowls' tie-ins.
  const to = (name: string | null) => (name !== null && renames[name] ? renames[name].name : name);
  for (const c of w.conferences!) {
    const r = renames[c.name];
    if (!r) continue;
    c.name = r.name;
    c.abbr = r.abbr;
  }
  for (const t of Object.values(teams)) t.conference = to(t.conference!)!;
  for (const b of w.bowls ?? []) if (b.tieIns) b.tieIns = [to(b.tieIns[0]), to(b.tieIns[1])];
  return checkWorld(w);
}

let edits = 0;

/** Bumped each time an edited world goes in place: the game keeps a dynasty's slot and library in step by it. */
export const editCount = (): number => edits;

/** Puts an edited world in place. Returns the check's errors (none: it's in place). */
export function applyEdits(changes: Record<string, TeamEdit>, meta?: WorldMeta, renames: Record<string, { name: string; abbr: string }> = {}): string[] {
  const c = editedWorld(changes, meta, renames);
  if (!c.world) return c.errors;
  useWorld(c.world);
  edits++;
  return [];
}

/** The name a dynasty's edited world takes the first time: its world's name and the school. */
export function editedName(base: WorldFile | null, school: string): string {
  const name = base ? `${base.name} (EDITED)` : `DEFAULT WORLD (${school.toUpperCase()} DYNASTY)`;
  return name.length <= 40 ? name : base ? `${base.name.slice(0, 31).trim()} (EDITED)` : `${school.toUpperCase().slice(0, 30).trim()} DYNASTY`;
}
