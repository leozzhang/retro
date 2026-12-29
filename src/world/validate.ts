import { ARCHETYPES, CLASS_YEARS } from '../data/athletes';
import { COACH_ROLES } from '../data/coaches';
import { REGION } from '../data/fbs/geo';
import type { Standout, Unit } from '../data/fbs/profile';
import { POSITIONS, type Position } from '../data/positions';
import { DEFAULT, isTeamId, RANGES } from './defaults';
import { AWARD_KEYS, awardIdOf, LOGO_MAX, WORLD_FORMAT, WORLD_VERSION, type WorldConference, type WorldFile, type WorldTeam } from './schema';

/**
 * Reads a world file (docs/WORLDFILE.md): what refuses it (`errors`), what was brought into range
 * (`clamps`) and what's allowed but worth knowing (`warnings`). `world` is the file as it will be
 * applied, clamps made; missing when there are errors.
 */
export interface WorldCheck {
  world?: WorldFile;
  errors: string[];
  clamps: string[];
  warnings: string[];
}

const UNITS: Unit[] = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K', 'P'];
const QB_STYLES = ['pocket', 'dual', 'runner'];
const SCHEMES = ['air-raid', 'spread', 'pro', 'option', 'power-run'];
const TIERS = ['elite', 'star', 'good'];
const UNIFORM_KEYS = ['helmet', 'stripe', 'logo', 'mask', 'jerseyHome', 'trimHome', 'jerseyAway', 'trimAway', 'pantsHome', 'pantsAway', 'socks'];
const LABEL_KEYS = Object.keys(DEFAULT.labels);
const HEX = /^#[0-9a-fA-F]{6}$/;
const PNG = 'data:image/png;base64,';
/** Text limits, for the screens that show them. */
const LEN = { school: 22, mascot: 22, abbr: 5, conf: 20, confAbbr: 5, bowl: 32, rivalry: 32, award: 28, label: 10, name: 24, city: 16, world: 40 };

/** What the check accepts, for the JSON schema players' editors read (jsonSchema.ts). */
export const ACCEPTS = { UNITS, QB_STYLES, SCHEMES, TIERS, UNIFORM_KEYS, LABEL_KEYS, LEN, HEX: HEX.source, PNG };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isStr = (x: unknown, max: number): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= max;
const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

/** A PNG data URL's size from its header, or undefined if it isn't one. */
export function pngSize(url: string): { w: number; h: number } | undefined {
  if (!url.startsWith(PNG)) return undefined;
  try {
    const head = atob(url.slice(PNG.length, PNG.length + 32));
    if (head.slice(1, 4) !== 'PNG' || head.slice(12, 16) !== 'IHDR') return undefined;
    const u32 = (o: number) => ((head.charCodeAt(o) << 24) | (head.charCodeAt(o + 1) << 16) | (head.charCodeAt(o + 2) << 8) | head.charCodeAt(o + 3)) >>> 0;
    return { w: u32(16), h: u32(20) };
  } catch {
    return undefined;
  }
}

export function checkWorld(raw: unknown): WorldCheck {
  const errors: string[] = [];
  const clamps: string[] = [];
  const warnings: string[] = [];
  const out: WorldCheck = { errors, clamps, warnings };
  if (!isObj(raw)) return { ...out, errors: ['NOT A WORLD FILE: IT ISN\'T A JSON OBJECT.'] };
  if (raw.format !== WORLD_FORMAT) return { ...out, errors: [`NOT A WORLD FILE: "format" MUST BE "${WORLD_FORMAT}".`] };
  if (!isInt(raw.version) || raw.version < 1) errors.push('"version" MUST BE A WHOLE NUMBER.');
  else if (raw.version > WORLD_VERSION) errors.push(`MADE FOR A NEWER VERSION OF THE GAME (FILE VERSION ${raw.version}).`);
  if (!isStr(raw.name, LEN.world)) errors.push(`"name" MUST BE TEXT, AT MOST ${LEN.world} CHARACTERS.`);
  const w = JSON.parse(JSON.stringify(raw)) as WorldFile;
  for (const k of ['author', 'description'] as const) if (w[k] !== undefined && typeof w[k] !== 'string') errors.push(`"${k}" MUST BE TEXT.`);

  // Labels and awards.
  if (w.labels !== undefined) {
    if (!isObj(w.labels)) errors.push('"labels" MUST BE AN OBJECT.');
    else
      for (const [k, v] of Object.entries(w.labels)) {
        if (!LABEL_KEYS.includes(k)) errors.push(`UNKNOWN LABEL "${k}" (KNOWN: ${LABEL_KEYS.join(', ')}).`);
        else if (!isStr(v, LEN.label)) errors.push(`LABEL "${k}" MUST BE TEXT, AT MOST ${LEN.label} CHARACTERS.`);
      }
  }
  if (w.awards !== undefined) {
    if (!isObj(w.awards)) errors.push('"awards" MUST BE AN OBJECT.');
    else {
      // Read under the file's keys (an old file's award ids become them).
      const byKey: NonNullable<WorldFile['awards']> = {};
      for (const [key, a] of Object.entries(w.awards)) {
        const id = awardIdOf(key);
        if (!id) errors.push(`UNKNOWN AWARD "${key}" (KNOWN: ${Object.values(AWARD_KEYS).join(', ')}).`);
        else if (!isObj(a)) errors.push(`AWARD "${key}" MUST BE AN OBJECT.`);
        else {
          if (a.name !== undefined && !isStr(a.name, LEN.award)) errors.push(`AWARD "${key}": "name" MUST BE TEXT, AT MOST ${LEN.award} CHARACTERS.`);
          if (a.short !== undefined && !isStr(a.short, LEN.award)) errors.push(`AWARD "${key}": "short" MUST BE TEXT.`);
          byKey[AWARD_KEYS[id]] = a;
        }
      }
      w.awards = byKey;
    }
  }

  // Conferences.
  let confs: WorldConference[] = DEFAULT.conferences.map((name) => ({
    name, abbr: DEFAULT.confAbbr[name], ...DEFAULT.confRules[name],
  }));
  if (w.conferences !== undefined) {
    if (!Array.isArray(w.conferences) || !w.conferences.length) errors.push('"conferences" MUST BE A LIST WITH AT LEAST ONE CONFERENCE.');
    else {
      const seen = new Set<string>();
      w.conferences.forEach((c, i) => {
        const at = `CONFERENCE ${i + 1}`;
        if (!isObj(c) || !isStr(c.name, LEN.conf)) return errors.push(`${at}: "name" MUST BE TEXT, AT MOST ${LEN.conf} CHARACTERS.`);
        if (seen.has(c.name)) errors.push(`CONFERENCE "${c.name}" IS LISTED TWICE.`);
        seen.add(c.name);
        if (c.abbr !== undefined && !isStr(c.abbr, LEN.confAbbr)) errors.push(`CONFERENCE "${c.name}": "abbr" MUST BE TEXT, AT MOST ${LEN.confAbbr} CHARACTERS.`);
        if (c.confGames !== undefined && (!isInt(c.confGames) || c.confGames < 0)) errors.push(`CONFERENCE "${c.name}": "confGames" MUST BE A WHOLE NUMBER.`);
        for (const k of ['champGame', 'independent'] as const) if (c[k] !== undefined && typeof c[k] !== 'boolean') errors.push(`CONFERENCE "${c.name}": "${k}" MUST BE true OR false.`);
      });
      confs = w.conferences;
    }
  }
  const confNames = new Set(confs.map((c) => c.name));

  // Teams.
  if (w.teams !== undefined && !isObj(w.teams)) errors.push('"teams" MUST BE AN OBJECT BY TEAM ID.');
  const teams = isObj(w.teams) ? (w.teams as Record<string, WorldTeam>) : {};
  for (const [id, t] of Object.entries(teams)) {
    if (!isTeamId(id)) {
      errors.push(`UNKNOWN TEAM ID "${id}" (THE IDS ARE LISTED IN THE TEMPLATE).`);
      continue;
    }
    if (!isObj(t)) {
      errors.push(`TEAM "${id}" MUST BE AN OBJECT.`);
      continue;
    }
    checkTeam(id, t, confNames, errors, clamps);
  }

  // Every team's conference, the abbreviations, and each conference's size.
  const conf = new Map<string, string>();
  const abbrs = new Map<string, string>();
  const names = new Map<string, string>();
  for (const p of DEFAULT.profiles) {
    const t = teams[p.id] ?? {};
    const c = t.conference ?? p.conference;
    if (!confNames.has(c)) errors.push(`${(t.school ?? p.school).toUpperCase()} (${p.id}) IS IN "${c}", WHICH THIS WORLD DOESN'T LIST.`);
    conf.set(p.id, c);
    const abbr = (t.abbr ?? p.abbr).toUpperCase();
    if (abbrs.has(abbr)) errors.push(`TWO TEAMS USE THE ABBREVIATION ${abbr} (${abbrs.get(abbr)}, ${p.id}).`);
    abbrs.set(abbr, p.id);
    const full = `${t.school ?? p.school} ${t.mascot ?? p.mascot}`.toUpperCase();
    if (names.has(full)) warnings.push(`TWO TEAMS ARE BOTH THE ${full}.`);
    names.set(full, p.id);
  }
  for (const c of confs) {
    if (!isObj(c) || typeof c.name !== 'string') continue;
    const size = [...conf.values()].filter((x) => x === c.name).length;
    if (c.independent) {
      if (c.confGames || c.champGame) clamps.push(`${c.name.toUpperCase()}: INDEPENDENTS PLAY NO CONFERENCE GAMES AND NO TITLE GAME.`);
      c.confGames = 0;
      c.champGame = false;
      continue;
    }
    if (!size) warnings.push(`${c.name.toUpperCase()} HAS NO TEAMS.`);
    else if (size < 4) warnings.push(`${c.name.toUpperCase()} HAS ONLY ${size} TEAM${size > 1 ? 'S' : ''}.`);
    else if (size > 20) warnings.push(`${c.name.toUpperCase()} HAS ${size} TEAMS. SCHEDULES GET THIN ON CONFERENCE GAMES.`);
    const most = Math.max(0, Math.min(size - 1, 10));
    const games = c.confGames ?? Math.min(8, most);
    if (games > most) clamps.push(`${c.name.toUpperCase()}: ${games} CONFERENCE GAMES -> ${most}.`);
    c.confGames = Math.min(games, most);
    if (c.champGame === undefined) c.champGame = size >= 4;
    if (c.champGame && size < 4) {
      clamps.push(`${c.name.toUpperCase()}: NO TITLE GAME WITH FEWER THAN 4 TEAMS.`);
      c.champGame = false;
    }
  }

  // Bowls.
  if (w.bowls !== undefined) {
    if (!Array.isArray(w.bowls)) errors.push('"bowls" MUST BE A LIST.');
    else {
      w.bowls.forEach((b, i) => {
        if (!isObj(b) || !isStr(b.name, LEN.bowl)) return errors.push(`BOWL ${i + 1}: "name" MUST BE TEXT, AT MOST ${LEN.bowl} CHARACTERS.`);
        if (b.tieIns === undefined) b.tieIns = [null, null];
        if (!Array.isArray(b.tieIns) || b.tieIns.length !== 2) return errors.push(`${b.name.toUpperCase()}: "tieIns" MUST BE TWO CONFERENCES (OR null).`);
        for (const c of b.tieIns) if (c !== null && !confNames.has(c)) errors.push(`${b.name.toUpperCase()}: TIE-IN "${c}" ISN'T A CONFERENCE IN THIS WORLD.`);
      });
      const slots = w.bowls.length * 2 + 12;
      if (slots > 0.72 * DEFAULT.profiles.length) warnings.push(`${w.bowls.length} BOWLS: MORE SLOTS THAN BOWL-ELIGIBLE TEAMS MOST YEARS. SOME WILL GO UNFILLED.`);
      if (w.bowls.length < 10) warnings.push(`ONLY ${w.bowls.length} BOWLS: MOST WINNING TEAMS WILL STAY HOME.`);
    }
  }

  // Rivalries.
  if (w.rivalries !== undefined) {
    if (!Array.isArray(w.rivalries)) errors.push('"rivalries" MUST BE A LIST.');
    else {
      const lastWeek = new Map<string, string>();
      const count = new Map<string, number>();
      for (const [i, r] of w.rivalries.entries()) {
        if (!isObj(r) || !isStr(r.name, LEN.rivalry)) {
          errors.push(`RIVALRY ${i + 1}: "name" MUST BE TEXT, AT MOST ${LEN.rivalry} CHARACTERS.`);
          continue;
        }
        for (const id of [r.a, r.b]) if (typeof id !== 'string' || !isTeamId(id)) errors.push(`${r.name.toUpperCase()}: UNKNOWN TEAM ID "${String(id)}".`);
        if (r.a === r.b) errors.push(`${r.name.toUpperCase()}: A TEAM CAN'T BE ITS OWN RIVAL.`);
        for (const id of [r.a, r.b]) count.set(id, (count.get(id) ?? 0) + 1);
        if (!r.rivalryWeek) continue;
        const clash = [r.a, r.b].find((id) => lastWeek.has(id));
        if (clash) {
          clamps.push(`${r.name.toUpperCase()}: ${clash} ALREADY PLAYS ${lastWeek.get(clash)!.toUpperCase()} IN RIVALRY WEEK; THIS ONE MOVES EARLIER.`);
          r.rivalryWeek = false;
        } else for (const id of [r.a, r.b]) lastWeek.set(id, r.name);
      }
      for (const [id, n] of count) if (n > 4) warnings.push(`${id} HAS ${n} RIVALRY GAMES. ONLY 12 GAMES A SEASON, SO FEW OTHER OPPONENTS.`);
    }
  }

  // The draft and the name pools.
  if (w.draft !== undefined) {
    const c = isObj(w.draft) ? w.draft.cities : undefined;
    if (c !== undefined && (!Array.isArray(c) || !c.length || !c.every((x) => isStr(x, LEN.city)))) errors.push(`"draft.cities" MUST BE A LIST OF CITIES, EACH AT MOST ${LEN.city} CHARACTERS.`);
    else if (c && (c.length < 24 || c.length > 40)) errors.push(`"draft.cities" NEEDS 24 TO 40 CITIES (ONE PICK EACH A ROUND).`);
    else if (c && c.length !== 32) warnings.push(`${c.length} PRO TEAMS: THE DRAFT HAS ${c.length} PICKS A ROUND.`);
  }
  if (w.names !== undefined) {
    if (!isObj(w.names)) errors.push('"names" MUST BE AN OBJECT WITH "first" AND "last" LISTS.');
    else
      for (const k of ['first', 'last'] as const) {
        const list = w.names[k];
        if (list === undefined) continue;
        if (!Array.isArray(list) || !list.every((x) => isStr(x, LEN.name))) errors.push(`"names.${k}" MUST BE A LIST OF NAMES.`);
        else if (list.length < 20) {
          warnings.push(`"names.${k}" HAS ${list.length} NAMES (AT LEAST 20 NEEDED); THE DEFAULT POOL IS USED.`);
          delete w.names[k];
        }
      }
  }

  // League strength against the default.
  const mean = (f: (t: WorldTeam, i: number) => number) => DEFAULT.profiles.reduce((s, p, i) => s + f(teams[p.id] ?? {}, i), 0) / DEFAULT.profiles.length;
  const tgt = (k: 'off' | 'def' | 'st') => (t: WorldTeam, i: number) => t.target?.[k] ?? DEFAULT.profiles[i].target[k];
  const base = (k: 'off' | 'def' | 'st') => DEFAULT.profiles.reduce((s, p) => s + p.target[k], 0) / DEFAULT.profiles.length;
  for (const k of ['off', 'def', 'st'] as const) {
    const d = mean(tgt(k)) - base(k);
    if (Math.abs(d) > 2) warnings.push(`THE LEAGUE'S ${k.toUpperCase()} IS ${Math.abs(d).toFixed(1)} ${d > 0 ? 'ABOVE' : 'BELOW'} THE DEFAULT. RECORDS AND RECRUITING STILL WORK; RATINGS ACROSS THE LEAGUE SHIFT.`);
  }
  const tierCount = (n: number, world: boolean) => DEFAULT.profiles.filter((p) => (world ? teams[p.id]?.tier ?? p.tier : p.tier) === n).length;
  for (const n of [1, 2]) {
    const now = tierCount(n, true);
    const was = tierCount(n, false);
    if (now > was * 2) warnings.push(`${now} TIER-${n} PROGRAMS (THE DEFAULT HAS ${was}). TALENT SPREADS THINNER AT THE TOP.`);
  }

  return errors.length ? out : { ...out, world: w };
}

function checkTeam(id: string, t: WorldTeam, confs: Set<string>, errors: string[], clamps: string[]): void {
  const at = `TEAM "${id}"`;
  const p = DEFAULT.profiles.find((x) => x.id === id)!;
  const who = (t.school ?? p.school).toUpperCase();
  const str = (k: 'school' | 'mascot' | 'abbr', max: number) => {
    if (t[k] !== undefined && !isStr(t[k], max)) errors.push(`${at}: "${k}" MUST BE TEXT, AT MOST ${max} CHARACTERS.`);
  };
  str('school', LEN.school);
  str('mascot', LEN.mascot);
  str('abbr', LEN.abbr);
  if (t.conference !== undefined && (typeof t.conference !== 'string' || !confs.has(t.conference))) errors.push(`${at}: CONFERENCE "${String(t.conference)}" ISN'T IN THIS WORLD.`);
  if (t.state !== undefined && (typeof t.state !== 'string' || !(t.state.toUpperCase() in REGION))) errors.push(`${at}: "state" MUST BE A TWO-LETTER US STATE.`);
  else if (t.state) t.state = t.state.toUpperCase();
  if (t.colors !== undefined && !(isObj(t.colors) && HEX.test(String(t.colors.primary)) && HEX.test(String(t.colors.secondary)))) errors.push(`${at}: "colors" NEEDS "primary" AND "secondary" AS #RRGGBB.`);
  if (t.uniform !== undefined) {
    if (!isObj(t.uniform)) errors.push(`${at}: "uniform" MUST BE AN OBJECT.`);
    else
      for (const [k, v] of Object.entries(t.uniform)) {
        if (!UNIFORM_KEYS.includes(k)) errors.push(`${at}: UNKNOWN UNIFORM COLOR "${k}" (KNOWN: ${UNIFORM_KEYS.join(', ')}).`);
        else if (!HEX.test(String(v))) errors.push(`${at}: UNIFORM "${k}" MUST BE #RRGGBB.`);
      }
  }
  if (t.logo !== undefined) {
    const size = typeof t.logo === 'string' ? pngSize(t.logo) : undefined;
    if (!size) errors.push(`${at}: "logo" MUST BE A PNG DATA URL (data:image/png;base64,...).`);
    else if (size.w > LOGO_MAX.w || size.h > LOGO_MAX.h) errors.push(`${at}: THE LOGO IS ${size.w}x${size.h}; AT MOST ${LOGO_MAX.w}x${LOGO_MAX.h}.`);
  }
  // Strength, guarded.
  const clampNum = (label: string, v: unknown, [lo, hi]: [number, number], set: (n: number) => void, whole = true) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return errors.push(`${at}: "${label}" MUST BE A NUMBER.`);
    const n = Math.min(hi, Math.max(lo, whole ? Math.round(v) : v));
    if (n !== v) clamps.push(`${who}: ${label.toUpperCase()} ${v} -> ${n}.`);
    set(n);
  };
  if (t.tier !== undefined) clampNum('tier', t.tier, [1, 5], (n) => (t.tier = n as WorldTeam['tier']));
  if (t.prestige !== undefined) clampNum('prestige', t.prestige, RANGES.prestige, (n) => (t.prestige = n));
  if (t.target !== undefined) {
    if (!isObj(t.target)) errors.push(`${at}: "target" MUST BE AN OBJECT WITH off, def, st.`);
    else
      for (const k of ['off', 'def', 'st'] as const) if (t.target[k] !== undefined) clampNum(`target.${k}`, t.target[k], RANGES[k], (n) => (t.target![k] = n));
  }
  if (t.offense !== undefined) {
    if (!isObj(t.offense)) errors.push(`${at}: "offense" MUST BE AN OBJECT.`);
    else {
      if (t.offense.qbStyle !== undefined && !QB_STYLES.includes(t.offense.qbStyle)) errors.push(`${at}: "offense.qbStyle" MUST BE ONE OF ${QB_STYLES.join(', ')}.`);
      if (t.offense.scheme !== undefined && !SCHEMES.includes(t.offense.scheme)) errors.push(`${at}: "offense.scheme" MUST BE ONE OF ${SCHEMES.join(', ')}.`);
    }
  }
  if (t.units !== undefined) {
    if (!isObj(t.units)) errors.push(`${at}: "units" MUST BE AN OBJECT.`);
    else
      for (const [k, v] of Object.entries(t.units)) {
        if (!UNITS.includes(k as Unit)) errors.push(`${at}: UNKNOWN UNIT "${k}" (KNOWN: ${UNITS.join(', ')}).`);
        else clampNum(`units.${k}`, v, RANGES.unit, (n) => (t.units![k as Unit] = n));
      }
  }
  if (t.standouts !== undefined) {
    if (!Array.isArray(t.standouts)) errors.push(`${at}: "standouts" MUST BE A LIST.`);
    else {
      t.standouts.forEach((s, i) => checkStandout(`${at} STANDOUT ${i + 1}`, s, errors));
      if (t.standouts.length > RANGES.standouts) {
        clamps.push(`${who}: ${t.standouts.length} STANDOUTS -> THE FIRST ${RANGES.standouts}.`);
        t.standouts = t.standouts.slice(0, RANGES.standouts);
      }
      const elite = t.standouts.filter((s) => s.tier === 'elite');
      for (const s of elite.slice(RANGES.elite)) {
        clamps.push(`${who}: ${String(s.name).toUpperCase()} ELITE -> STAR (AT MOST ${RANGES.elite} ELITE A TEAM).`);
        s.tier = 'star';
      }
    }
  }
  const nameOk = (n: unknown) => isObj(n) && isStr(n.first, LEN.name) && isStr(n.last, LEN.name);
  if (t.coach !== undefined && !nameOk(t.coach)) errors.push(`${at}: "coach" NEEDS "first" AND "last".`);
  if (t.staff !== undefined) {
    if (!isObj(t.staff)) errors.push(`${at}: "staff" MUST BE AN OBJECT BY CHAIR.`);
    else
      for (const [role, n] of Object.entries(t.staff)) {
        if (!(COACH_ROLES as string[]).includes(role)) errors.push(`${at}: UNKNOWN STAFF CHAIR "${role}" (KNOWN: ${COACH_ROLES.join(', ')}).`);
        else if (!nameOk(n)) errors.push(`${at}: STAFF "${role}" NEEDS "first" AND "last".`);
      }
  }
  if (t.roster !== undefined) {
    if (!Array.isArray(t.roster)) errors.push(`${at}: "roster" MUST BE A LIST.`);
    else
      t.roster.forEach((r, i) => {
        if (!isObj(r) || !isStr(r.name, LEN.name * 2) || !POSITIONS.includes(r.pos as Position)) errors.push(`${at} ROSTER ${i + 1}: NEEDS "name" AND "pos" (${POSITIONS.join(', ')}).`);
        else if (r.num !== undefined && (!isInt(r.num) || r.num < 0 || r.num > 99)) errors.push(`${at} ROSTER ${i + 1}: "num" MUST BE 0-99.`);
      });
  }
  if (t.history !== undefined) {
    const h = t.history as unknown as Record<string, unknown>;
    const ok = isObj(h) && Array.isArray(h.natTitles) && typeof h.confTitles === 'number' && Array.isArray(h.playoffs) && isObj(h.bowls) && Array.isArray(h.heisman) && isObj(h.allTime) && typeof h.coachSince === 'number' && Array.isArray(h.recent);
    if (!ok) errors.push(`${at}: "history" IS MISSING FIELDS (SEE docs/WORLDFILE.md), OR LEAVE IT OUT TO HAVE ONE GENERATED.`);
  }
}

function checkStandout(at: string, s: unknown, errors: string[]): void {
  if (!isObj(s)) return void errors.push(`${at}: MUST BE AN OBJECT.`);
  const x = s as unknown as Standout;
  if (!isStr(x.name, LEN.name * 2)) errors.push(`${at}: "name" MUST BE TEXT.`);
  if (!POSITIONS.includes(x.pos)) return void errors.push(`${at}: "pos" MUST BE ONE OF ${POSITIONS.join(', ')}.`);
  if (!CLASS_YEARS.includes(x.year)) errors.push(`${at}: "year" MUST BE ONE OF ${CLASS_YEARS.join(', ')}.`);
  if (typeof x.redshirt !== 'boolean') errors.push(`${at}: "redshirt" MUST BE true OR false.`);
  const arch = Object.keys(ARCHETYPES[x.pos]);
  if (!arch.includes(x.archetype)) errors.push(`${at}: "archetype" FOR A ${x.pos} MUST BE ONE OF ${arch.join(', ')}.`);
  if (!TIERS.includes(x.tier)) errors.push(`${at}: "tier" MUST BE ONE OF ${TIERS.join(', ')}.`);
}
