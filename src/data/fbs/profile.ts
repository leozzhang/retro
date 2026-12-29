import type { ClassYear } from '../athletes';
import type { Position } from '../positions';
import type { TeamColors } from '../teams';
import type { WorldName, WorldRosterName } from '../../world/schema';
import type { CoachRole } from '../coaches';

/**
 * A conference, by its name. The default world's are below; a world file (docs/WORLDFILE.md) lists its own,
 * and `applyWorld` refills `CONFERENCES`, `CONF_ABBR` and `CONF_RULES` in place.
 */
export type Conference = string;

/** Short names, for tables and the postseason line ("W B18 TITLE"). */
export const CONF_ABBR: Record<string, string> = {
  Magnolia: 'MAG', 'Big Eighteen': 'B18', 'Coast to Coast': 'C2C', 'Big Sixteen': 'B16', 'Pacific Rim': 'RIM', Continental: 'CON',
  'High Desert': 'HDC', Sunrise: 'SRC', 'Rust Belt': 'RBC', Interstate: 'ISC', Independent: 'IND',
};

export const CONFERENCES: Conference[] = [
  'Magnolia', 'Big Eighteen', 'Coast to Coast', 'Big Sixteen', 'Pacific Rim', 'Continental', 'High Desert', 'Sunrise', 'Rust Belt',
  'Interstate', 'Independent',
];

/** Position groups a profile can call a strength or weakness. */
export type QbStyle = 'pocket' | 'dual' | 'runner';
export type OffScheme = 'air-raid' | 'spread' | 'pro' | 'option' | 'power-run';

export type Unit = 'QB' | 'RB' | 'WR' | 'TE' | 'OL' | 'DL' | 'LB' | 'CB' | 'S' | 'K' | 'P';

/** A named star the roster is built around: he starts, at a level set by his tier. */
export interface Standout {
  name: string;
  pos: Position;
  year: ClassYear;
  redshirt: boolean;
  archetype: string;
  /** elite: All-American level; star: all-conference; good: a quality starter. */
  tier: 'elite' | 'star' | 'good';
}

/** A program in the world as the 2026 season opens (docs/WORLD.md). The roster generator builds everything else from it. */
export interface TeamProfile {
  id: string;
  school: string;
  mascot: string;
  abbr: string;
  conference: Conference;
  colors: { primary: string; secondary: string };
  /** 1 national power .. 5 bottom FBS / new to FBS. */
  tier: 1 | 2 | 3 | 4 | 5;
  /** Tradition and brand, 1-100. */
  prestige: number;
  /** A 2026 record from the original research; nothing reads it. */
  record: string;
  /** Overall of a typical starter on each unit. */
  target: { off: number; def: number; st: number };
  offense: { qbStyle: QbStyle; scheme: OffScheme };
  /** Position groups clearly better (+) or worse (-) than the rest of the team, -2..2. */
  units: Partial<Record<Unit, number>>;
  standouts: Standout[];
  /** Set by a world file only (docs/WORLDFILE.md): uniform colors over the derived ones, a PNG logo, coaches' and players' names. */
  uniform?: Partial<Omit<TeamColors, 'primary' | 'secondary'>>;
  logo?: string;
  coach?: WorldName;
  staff?: Partial<Record<CoachRole, WorldName>>;
  roster?: WorldRosterName[];
}
