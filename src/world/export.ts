import { PROFILES } from '../data/fbs/profiles';
import { CONF_ABBR, CONFERENCES } from '../data/fbs/profile';
import { TEAM_STATE } from '../data/fbs/geo';
import { FIRST_NAMES, LAST_NAMES } from '../data/names';
import { CONF_RULES } from '../data/season/conferences';
import { BOWLS } from '../data/season/postseason';
import { RIVALRIES } from '../data/season/rivalries';
import { colorOverride } from '../data/teams';
import { LABELS, TROPHY, TROPHY_SHORT } from '../data/world';
import { AWARDS } from '../season/awards';
import { PRO_CITIES } from '../season/draft';
import { activeWorld } from './apply';
import { SCHEMA_FILE } from './jsonSchema';
import { AWARD_KEYS, WORLD_FORMAT, WORLD_VERSION, type WorldFile, type WorldTeam } from './schema';

/**
 * The world in place as a file: every team, conference, bowl, rivalry, label and name pool. The default
 * world's export is the template authors start from. Histories are left out (generated) unless the world
 * gave them; so are coaches and roster names the world didn't set.
 */
export function exportWorld(meta?: { name?: string; author?: string; description?: string }): WorldFile {
  const w = activeWorld();
  const teams: Record<string, WorldTeam> = {};
  for (const p of PROFILES) {
    const own = w?.teams?.[p.id];
    const tuned = colorOverride(p);
    const { primary: _p, secondary: _s, ...rest } = tuned ?? { primary: '', secondary: '' };
    const uniform = p.uniform ?? (tuned ? rest : undefined);
    teams[p.id] = {
      school: p.school, mascot: p.mascot, abbr: p.abbr, conference: p.conference, state: TEAM_STATE[p.id],
      colors: { ...p.colors },
      ...(uniform ? { uniform: { ...uniform } } : {}),
      ...(p.logo ? { logo: p.logo } : {}),
      tier: p.tier, prestige: p.prestige, target: { ...p.target }, offense: { ...p.offense }, units: { ...p.units },
      standouts: p.standouts.map((s) => ({ ...s })),
      ...(p.coach ? { coach: { ...p.coach } } : {}),
      ...(p.staff ? { staff: JSON.parse(JSON.stringify(p.staff)) } : {}),
      ...(p.roster ? { roster: p.roster.map((r) => ({ ...r })) } : {}),
      ...(own?.history ? { history: JSON.parse(JSON.stringify(own.history)) } : {}),
    };
  }
  return {
    // Next to the schema in the worlds folder, an editor autocompletes and checks the file (jsonSchema.ts).
    $schema: `./${SCHEMA_FILE}`,
    format: WORLD_FORMAT,
    version: WORLD_VERSION,
    name: meta?.name ?? w?.name ?? 'Default World',
    author: meta?.author ?? w?.author ?? '',
    description: meta?.description ?? w?.description ?? '',
    labels: { ...LABELS },
    awards: Object.fromEntries(AWARDS.map((a) => [AWARD_KEYS[a.id], a.id === 'heisman' ? { name: TROPHY, short: TROPHY_SHORT } : { name: a.name }])),
    conferences: CONFERENCES.map((c) => ({
      name: c, abbr: CONF_ABBR[c], confGames: CONF_RULES[c].confGames, champGame: CONF_RULES[c].champGame,
      ...(CONF_RULES[c].independent ? { independent: true } : {}),
    })),
    teams,
    bowls: BOWLS.map((b) => ({ name: b.name, tieIns: [...b.tieIns] as [string | null, string | null] })),
    rivalries: RIVALRIES.map((r) => ({ ...r })),
    draft: { cities: [...PRO_CITIES] },
    names: { first: [...FIRST_NAMES], last: [...LAST_NAMES] },
  };
}
