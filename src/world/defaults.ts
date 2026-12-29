import { PROFILES } from '../data/fbs/profiles';
import { CONF_ABBR, CONFERENCES, type TeamProfile } from '../data/fbs/profile';
import { TEAM_HISTORY } from '../data/fbs/history';
import type { ProgramHistory } from '../data/fbs/programHistory';
import { TEAM_STATE } from '../data/fbs/geo';
import { FIRST_NAMES, LAST_NAMES } from '../data/names';
import { CONF_RULES, type ConferenceRules } from '../data/season/conferences';
import { BOWLS, type BowlDef } from '../data/season/postseason';
import { RIVALRIES, type Rivalry } from '../data/season/rivalries';
import { LABELS, TROPHY, TROPHY_SHORT, type Labels } from '../data/world';
import { AWARDS } from '../season/awards';
import { PRO_CITIES } from '../season/draft';

/**
 * The default world as the code ships it, copied before any world file touches the data
 * (world/apply.ts resets to it). Evaluated on the first import of world/, before any `applyWorld`.
 */
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export const DEFAULT = {
  profiles: copy(PROFILES) as TeamProfile[],
  conferences: [...CONFERENCES],
  confAbbr: { ...CONF_ABBR } as Record<string, string>,
  confRules: copy(CONF_RULES) as Record<string, ConferenceRules>,
  bowls: copy(BOWLS) as BowlDef[],
  rivalries: copy(RIVALRIES) as Rivalry[],
  history: copy(TEAM_HISTORY) as Record<string, ProgramHistory>,
  teamState: { ...TEAM_STATE },
  first: [...FIRST_NAMES],
  last: [...LAST_NAMES],
  cities: [...PRO_CITIES],
  labels: { ...LABELS } as Labels,
  trophy: TROPHY,
  trophyShort: TROPHY_SHORT,
  awards: Object.fromEntries(AWARDS.map((a) => [a.id, a.name])) as Record<string, string>,
};

const ids = new Set(DEFAULT.profiles.map((p) => p.id));
export const isTeamId = (id: string): boolean => ids.has(id);

const span = (f: (p: TeamProfile) => number) => {
  const v = DEFAULT.profiles.map(f);
  return [Math.min(...v), Math.max(...v)] as [number, number];
};

/** The guarded ranges a world's strength is clamped to: the default world's own (docs/WORLDFILE.md). */
export const RANGES = {
  prestige: span((p) => p.prestige),
  off: span((p) => p.target.off),
  def: span((p) => p.target.def),
  st: span((p) => p.target.st),
  unit: [-2, 2] as [number, number],
  standouts: Math.max(8, ...DEFAULT.profiles.map((p) => p.standouts.length)),
  elite: Math.max(2, ...DEFAULT.profiles.map((p) => p.standouts.filter((s) => s.tier === 'elite').length)),
};
