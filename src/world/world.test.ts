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
import { freeSlot, SAVE_VERSION, slotTeam, SLOTS, usedSlots, type SlotMeta } from '../season/save';
import { removeItem, setItem } from '../engine/storage';
import { worldJsonSchema } from './jsonSchema';
import { folderRows, installWorld, listWorlds, noteExported, deleteWorld, sourceHash } from './store';
import { applyWorld } from './apply';
import { RANGES } from './defaults';
import { exportWorld } from './export';
import { checkWorld, pngSize } from './validate';
import type { WorldFile } from './schema';

/** Enough of JSON schema (draft-07) to check a file against `worldJsonSchema`: the keywords it uses. */
function schemaErrors(schema: Record<string, unknown>, root: Record<string, unknown>, x: unknown, at = '$'): string[] {
  const sc = (schema.$ref ? (root.definitions as Record<string, unknown>)[String(schema.$ref).split('/').pop()!] : schema) as Record<string, unknown>;
  const out: string[] = [];
  const kind = x === null ? 'null' : Array.isArray(x) ? 'array' : Number.isInteger(x) ? 'integer' : typeof x;
  const types = sc.type === undefined ? null : ([] as string[]).concat(sc.type as string);
  if (types && !types.some((t) => t === kind || (t === 'number' && kind === 'integer'))) return [`${at}: ${kind}, not ${types.join('|')}`];
  if (sc.const !== undefined && x !== sc.const) out.push(`${at}: not ${String(sc.const)}`);
  if (sc.enum && !(sc.enum as unknown[]).includes(x)) out.push(`${at}: ${String(x)} not in enum`);
  if (typeof x === 'string') {
    if (sc.pattern && !new RegExp(String(sc.pattern)).test(x)) out.push(`${at}: pattern`);
    if (sc.maxLength !== undefined && x.length > Number(sc.maxLength)) out.push(`${at}: too long`);
    if (sc.minLength !== undefined && x.length < Number(sc.minLength)) out.push(`${at}: too short`);
  }
  if (typeof x === 'number') {
    if (sc.minimum !== undefined && x < Number(sc.minimum)) out.push(`${at}: below minimum`);
    if (sc.maximum !== undefined && x > Number(sc.maximum)) out.push(`${at}: above maximum`);
  }
  if (Array.isArray(x)) {
    if (sc.minItems !== undefined && x.length < Number(sc.minItems)) out.push(`${at}: too few`);
    if (sc.maxItems !== undefined && x.length > Number(sc.maxItems)) out.push(`${at}: too many`);
    if (sc.items) x.forEach((v, i) => out.push(...schemaErrors(sc.items as Record<string, unknown>, root, v, `${at}[${i}]`)));
  } else if (kind === 'object') {
    const o = x as Record<string, unknown>;
    const props = (sc.properties ?? {}) as Record<string, Record<string, unknown>>;
    for (const r of (sc.required ?? []) as string[]) if (!(r in o)) out.push(`${at}: missing ${r}`);
    for (const [k, v] of Object.entries(o)) {
      if (props[k]) out.push(...schemaErrors(props[k], root, v, `${at}.${k}`));
      else if (sc.additionalProperties === false) out.push(`${at}: unknown ${k}`);
    }
  }
  return out;
}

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
      awards: { top: { name: 'Golden Helmet', short: 'Helmet' }, k: { name: 'Big Leg Award' } },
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

  it('a save card shows its dynasty\'s own world, whatever world is in use', () => {
    const card = (m: Partial<SlotMeta>): SlotMeta => ({ teamId: 'alabama', year: 2026, phase: 'WEEK 1', record: '0-0', rank: 0, seasons: 1, savedAt: 0, ...m });
    const def = { school: teamById('alabama').school, colors: teamById('alabama').colors };
    applyWorld({ ...base(), teams: { alabama: { school: 'Renamed', mascot: 'Others', colors: { primary: '#123456', secondary: '#abcdef' } } } });
    // A save from before world files: the default world.
    expect(slotTeam(card({}))).toMatchObject({ school: def.school, colors: def.colors });
    // A save in another world keeps the names and colors it was saved with.
    expect(slotTeam(card({ school: 'Kept', mascot: 'Name', colors: def.colors, world: 'Elsewhere' }))).toMatchObject({ school: 'Kept', mascot: 'Name', colors: def.colors });
  });

  it('the JSON schema players\' editors read takes the default export, and flags what the check refuses', () => {
    const schema = worldJsonSchema();
    const file = exportWorld();
    expect(schemaErrors(schema, schema, JSON.parse(JSON.stringify(file)))).toEqual([]);
    const bad = { ...file, teams: { ...file.teams, nowhere: {}, alabama: { ...file.teams!.alabama, prestige: RANGES.prestige[1] + 1, colors: { primary: 'red', secondary: '#000000' } } } };
    const errs = schemaErrors(schema, schema, JSON.parse(JSON.stringify(bad)));
    expect(errs.some((e) => e.includes('unknown nowhere'))).toBe(true);
    expect(errs.some((e) => e.includes('alabama.prestige: above maximum'))).toBe(true);
    expect(errs.some((e) => e.includes('alabama.colors.primary: pattern'))).toBe(true);
    // The export points an editor at the schema; the game reads straight past it.
    expect(file.$schema).toBe('./bcf-world.schema.json');
    expect(checkWorld(file).errors).toEqual([]);
  });

  it('award keys in a file are neutral, and an old file\'s award ids still read', () => {
    expect(Object.keys(exportWorld().awards!)).toEqual(['top', 'qb', 'rb', 'wr', 'k']);
    const c = checkWorld({ ...base(), awards: { heisman: { name: 'Old Style', short: 'Old' }, groza: { name: 'Leg' } } });
    expect(c.errors).toEqual([]);
    expect(c.world!.awards).toEqual({ top: { name: 'Old Style', short: 'Old' }, k: { name: 'Leg' } });
    applyWorld(c.world!);
    expect(TROPHY).toBe('Old Style');
  });

  it('the worlds folder: a new file, the same file once added, a changed one, and an unchanged export', () => {
    const file = { name: 'mine.bcfworld.json', text: JSON.stringify({ ...base(), name: 'Mine' }), logos: {} };
    expect(folderRows([file]).map((r) => r.replaces)).toEqual([undefined]);
    const e = installWorld(checkWorld(JSON.parse(file.text)).world!, { source: file.name, hash: sourceHash(file) });
    try {
      expect(folderRows([file])).toEqual([]);
      const edited = { ...file, text: file.text.replace('Mine', 'Mine Too') };
      expect(folderRows([edited])[0].replaces?.id).toBe(e.id);
      // A world the game exported doesn't come back as news until it's edited, and then as that world changed.
      const out = { name: 'Mine.bcfworld.json', text: '{"exported":1}', logos: {} };
      noteExported(out.name, out.text, e.id);
      expect(folderRows([out])).toEqual([]);
      expect(folderRows([{ ...out, text: '{"exported":2}' }])[0].replaces?.id).toBe(e.id);
    } finally {
      deleteWorld(e.id);
      removeItem('worlds-seen');
    }
    expect(listWorlds()).toEqual([]);
  });

  it('twenty saves: the old slots read, new ones fill the rest, then none is free', () => {
    const key = (n: number) => `slot-v${SAVE_VERSION}-${n}`;
    const meta = (n: number): SlotMeta => ({ teamId: 'alabama', year: 2026, phase: 'WEEK 1', record: '0-0', rank: 0, seasons: 1, savedAt: n === 2 ? 99 : n });
    expect(SLOTS).toBe(20);
    try {
      // Slots 1-3 are where the old fixed slots were; their keys still read.
      for (const n of [1, 2, 3]) setItem(key(n), JSON.stringify(meta(n)));
      expect(usedSlots()).toEqual([2, 3, 1]);
      expect(freeSlot()).toBe(4);
      for (let n = 4; n <= SLOTS; n++) setItem(key(n), JSON.stringify(meta(n)));
      expect(freeSlot()).toBe(0);
      expect(usedSlots()).toHaveLength(SLOTS);
    } finally {
      for (let n = 1; n <= SLOTS; n++) removeItem(key(n));
    }
  });
});
