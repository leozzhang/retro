import type { Conference } from '../fbs/profile';

export interface ConferenceRules {
  /** Conference games per team. An odd-sized league can't always hit it exactly; see `generateSchedule`. */
  confGames: number;
  /** Plays a championship game between its top two in the standings. */
  champGame: boolean;
  /** Independents: no conference games, no title game, no conference standings. */
  independent?: boolean;
}

/** 2026 scheduling rules by conference. Divisions (Sunrise) aren't modeled yet. */
export const CONF_RULES: Record<Conference, ConferenceRules> = {
  Magnolia: { confGames: 9, champGame: true },
  'Big Eighteen': { confGames: 9, champGame: true },
  'Coast to Coast': { confGames: 8, champGame: true },
  'Big Sixteen': { confGames: 9, champGame: true },
  // Eight teams in 2026: a full round robin.
  'Pacific Rim': { confGames: 7, champGame: true },
  Continental: { confGames: 8, champGame: true },
  'High Desert': { confGames: 8, champGame: true },
  Sunrise: { confGames: 8, champGame: true },
  'Rust Belt': { confGames: 8, champGame: true },
  Interstate: { confGames: 8, champGame: true },
  Independent: { confGames: 0, champGame: false, independent: true },
};

/** No conference to play in or win. */
export const isIndependent = (c: Conference): boolean => !!CONF_RULES[c]?.independent;
