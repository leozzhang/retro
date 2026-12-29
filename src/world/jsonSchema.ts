import { ARCHETYPES, CLASS_YEARS } from '../data/athletes';
import { COACH_ROLES } from '../data/coaches';
import { REGION } from '../data/fbs/geo';
import { POSITIONS } from '../data/positions';
import { DEFAULT, RANGES } from './defaults';
import { AWARD_KEYS, LOGO_MAX, WORLD_FORMAT, WORLD_VERSION } from './schema';
import { ACCEPTS } from './validate';

/**
 * The world file as a JSON schema (draft-07), so a text editor that reads `$schema` (VS Code and others)
 * autocompletes the fields and flags mistakes as the player types (docs/WORLD_GUIDE.md). Built from what
 * `checkWorld` accepts; the game still checks every file itself and clamps strength (an editor flags a
 * value out of range, the game brings it in). The desktop app writes it into the worlds folder.
 */
export const SCHEMA_FILE = 'bcf-world.schema.json';

type S = Record<string, unknown>;
const str = (max: number, description?: string): S => ({ type: 'string', minLength: 1, maxLength: max, ...(description && { description }) });
const int = (min: number, max: number, description?: string): S => ({ type: 'integer', minimum: min, maximum: max, ...(description && { description }) });
const num = ([min, max]: [number, number], description: string): S => ({ type: 'number', minimum: min, maximum: max, description });
const obj = (properties: S, extra: S = {}): S => ({ type: 'object', properties, additionalProperties: false, ...extra });
const hex = (description: string): S => ({ type: 'string', pattern: ACCEPTS.HEX, description });
const L = ACCEPTS.LEN;
const AWARD_WHAT: Record<string, string> = { top: 'The top player award.', qb: 'The best QB.', rb: 'The best running back.', wr: 'The best receiver.', k: 'The best kicker.' };

export function worldJsonSchema(): S {
  const ids = DEFAULT.profiles.map((p) => p.id);
  const name = obj({ first: str(L.name), last: str(L.name) }, { required: ['first', 'last'] });
  const standout = obj(
    {
      name: str(L.name * 2),
      pos: { enum: [...POSITIONS] },
      year: { enum: [...CLASS_YEARS] },
      redshirt: { type: 'boolean' },
      archetype: { type: 'string', description: `By position: ${POSITIONS.map((p) => `${p} ${Object.keys(ARCHETYPES[p]).join('/')}`).join('; ')}` },
      tier: { enum: ACCEPTS.TIERS, description: 'elite: All-American level; star: all-conference; good: a quality starter.' },
    },
    { required: ['name', 'pos', 'year', 'redshirt', 'archetype', 'tier'] },
  );
  const team = obj({
    school: str(L.school, 'The school, as shown everywhere.'),
    mascot: str(L.mascot),
    abbr: str(L.abbr, 'Short name on the scoreboard; unique in the world.'),
    conference: { type: 'string', description: 'A conference "name" from "conferences".' },
    state: { enum: Object.keys(REGION), description: 'Two-letter US state: hometowns and recruiting pipelines.' },
    colors: obj({ primary: hex('#RRGGBB'), secondary: hex('#RRGGBB') }, { required: ['primary', 'secondary'] }),
    uniform: obj(Object.fromEntries(ACCEPTS.UNIFORM_KEYS.map((k) => [k, hex('#RRGGBB')])), { description: 'Any of these; the rest come from "colors".' }),
    logo: { type: 'string', pattern: `^${ACCEPTS.PNG.replace(/[.+]/g, '\\$&')}`, description: `A PNG data URL, at most ${LOGO_MAX.w}x${LOGO_MAX.h} pixels. Easier: put <teamid>.png in a logos folder next to the file.` },
    tier: int(1, 5, '1 is a national power, 5 the bottom of the league.'),
    prestige: num(RANGES.prestige, 'How the program is seen: recruiting, polls, the carousel.'),
    target: obj({ off: num(RANGES.off, 'Offense rating the roster is built to.'), def: num(RANGES.def, 'Defense rating.'), st: num(RANGES.st, 'Special teams rating.') }),
    offense: obj({ qbStyle: { enum: ACCEPTS.QB_STYLES }, scheme: { enum: ACCEPTS.SCHEMES } }),
    units: obj(Object.fromEntries(ACCEPTS.UNITS.map((u) => [u, num(RANGES.unit, 'Steps above (+) or below (-) the team\'s level.')]))),
    standouts: { type: 'array', maxItems: RANGES.standouts, items: standout, description: `Named stars the roster is built around; at most ${RANGES.elite} elite.` },
    coach: { ...name, description: 'The head coach as the first season opens.' },
    staff: obj(Object.fromEntries(COACH_ROLES.map((r) => [r, name])), { description: 'Assistants by chair.' }),
    roster: {
      type: 'array',
      description: 'Names given to the generated players at each position, best first.',
      items: obj({ name: str(L.name * 2), pos: { enum: [...POSITIONS] }, num: int(0, 99, 'Kept only if nobody else wears it.') }, { required: ['name', 'pos'] }),
    },
    history: { type: 'object', description: 'The program\'s history to 2025. Leave it out to have one generated (docs/WORLDFILE.md has the fields).' },
  });
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    title: 'Barely College Football world file',
    description: 'A world: names, teams, conferences, uniforms, logos and guarded strength. Anything left out keeps the default.',
    type: 'object',
    required: ['format', 'version', 'name'],
    properties: {
      $schema: { type: 'string' },
      format: { const: WORLD_FORMAT },
      version: int(1, WORLD_VERSION),
      name: str(L.world, 'The world\'s name in the game.'),
      author: { type: 'string' },
      description: { type: 'string' },
      labels: obj(Object.fromEntries(ACCEPTS.LABEL_KEYS.map((k) => [k, str(L.label, `Default: ${DEFAULT.labels[k as keyof typeof DEFAULT.labels]}`)]))),
      awards: obj(Object.fromEntries(Object.entries(DEFAULT.awards).map(([id, n]) => [AWARD_KEYS[id], obj({ name: str(L.award, `${AWARD_WHAT[AWARD_KEYS[id]]} Default: ${n}`), short: str(L.award, 'The award in a word (the top award only).') })]))),
      conferences: {
        type: 'array', minItems: 1, description: 'Replaces the whole list. Every team\'s conference must be here.',
        items: obj(
          {
            name: str(L.conf),
            abbr: str(L.confAbbr),
            confGames: int(0, 10, 'Conference games a season (at most the conference size minus 1).'),
            champGame: { type: 'boolean', description: 'A title game (needs 4+ teams).' },
            independent: { type: 'boolean', description: 'No conference games, no title game.' },
          },
          { required: ['name'] },
        ),
      },
      teams: {
        type: 'object',
        description: 'By team id. The ids are fixed; each team\'s default name is shown on hover.',
        properties: Object.fromEntries(DEFAULT.profiles.map((p) => [p.id, { $ref: '#/definitions/team', description: `${p.school} ${p.mascot} (${p.conference})` }])),
        additionalProperties: false,
      },
      bowls: {
        type: 'array', description: 'Replaces the whole list.',
        items: obj({ name: str(L.bowl), tieIns: { type: 'array', minItems: 2, maxItems: 2, items: { type: ['string', 'null'] }, description: 'Two conference names, or null.' } }, { required: ['name'] }),
      },
      rivalries: {
        type: 'array', description: 'Replaces the whole list.',
        items: obj({ a: { enum: ids }, b: { enum: ids }, name: str(L.rivalry), rivalryWeek: { type: 'boolean', description: 'Played the last week (one such game a team).' } }, { required: ['a', 'b', 'name'] }),
      },
      draft: obj({ cities: { type: 'array', minItems: 24, maxItems: 40, items: str(L.city), description: 'The pro teams, one pick each a round.' } }),
      names: obj({ first: { type: 'array', minItems: 20, items: str(L.name) }, last: { type: 'array', minItems: 20, items: str(L.name) } }, { description: 'Name pools for generated players, recruits and coaches.' }),
    },
    additionalProperties: false,
    definitions: { team },
  };
}
