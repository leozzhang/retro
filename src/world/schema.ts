import type { OffScheme, QbStyle, Standout, Unit } from '../data/fbs/profile';
import type { ProgramHistory } from '../data/fbs/programHistory';
import type { CoachRole } from '../data/coaches';
import type { Position } from '../data/positions';
import type { TeamColors } from '../data/teams';
import type { Labels } from '../data/world';

/** The file a player imports (docs/WORLDFILE.md). Everything but `format`, `version` and `name` is optional. */
export const WORLD_FORMAT = 'bcf-world';
export const WORLD_VERSION = 1;

export interface WorldName {
  first: string;
  last: string;
}

/** A roster name: given to the generated players at `pos`, best first. */
export interface WorldRosterName {
  name: string;
  pos: Position;
  /** A jersey number; kept only if nobody else on the team wears it. */
  num?: number;
}

export interface WorldTeam {
  school?: string;
  mascot?: string;
  abbr?: string;
  conference?: string;
  /** Two-letter US state: hometowns and recruiting pipelines. */
  state?: string;
  colors?: { primary: string; secondary: string };
  /** Any of the uniform's colors; the rest are derived from `colors`. */
  uniform?: Partial<Omit<TeamColors, 'primary' | 'secondary'>>;
  /** A PNG data URL, at most `LOGO_MAX` pixels. */
  logo?: string;
  tier?: 1 | 2 | 3 | 4 | 5;
  prestige?: number;
  target?: Partial<{ off: number; def: number; st: number }>;
  offense?: Partial<{ qbStyle: QbStyle; scheme: OffScheme }>;
  units?: Partial<Record<Unit, number>>;
  standouts?: Standout[];
  /** The head coach the first season opens with. */
  coach?: WorldName;
  /** Assistants by chair. */
  staff?: Partial<Record<CoachRole, WorldName>>;
  roster?: WorldRosterName[];
  /** The program's history to 2025; left out, it's generated for the world. */
  history?: ProgramHistory;
}

export interface WorldConference {
  name: string;
  abbr?: string;
  confGames?: number;
  champGame?: boolean;
  /** Independents: no conference games, no title game. */
  independent?: boolean;
}

export interface WorldBowl {
  name: string;
  tieIns?: [string | null, string | null];
}

export interface WorldRivalry {
  a: string;
  b: string;
  name: string;
  rivalryWeek?: boolean;
}

export interface WorldFile {
  format: typeof WORLD_FORMAT;
  version: number;
  name: string;
  author?: string;
  description?: string;
  labels?: Partial<Labels>;
  /** By award id (heisman, obrien, walker, biletnikoff, groza). `short` is the top award in a word. */
  awards?: Record<string, { name?: string; short?: string }>;
  conferences?: WorldConference[];
  /** By team id (docs/WORLD.md lists them). */
  teams?: Record<string, WorldTeam>;
  bowls?: WorldBowl[];
  rivalries?: WorldRivalry[];
  draft?: { cities?: string[] };
  /** Name pools for generated players, recruits and coaches. */
  names?: { first?: string[]; last?: string[] };
}

/** The largest logo, in pixels. */
export const LOGO_MAX = { w: 128, h: 64 };
