import type { Conference } from '../fbs/profile';

/**
 * The playoff format. Seeds follow the final playoff rankings. The bracket is the next power of two, so a
 * 12-team field gives the top 4 seeds a first-round bye.
 */
export const CFP_FORMAT = {
  size: 12,
  /** The highest-ranked conference champions get in automatically. */
  autoBids: 5,
  /** First-round games are on the higher seed's campus; later rounds are neutral. */
  campusRounds: 1,
};

/** Wins needed for a bowl (regular season plus the conference championship game). */
export const BOWL_WINS = 6;

export interface BowlDef {
  name: string;
  /** Conferences the bowl picks from first, one per slot; a missing entry is an at-large pick. */
  tieIns: [Conference | null, Conference | null];
}

/**
 * Non-playoff bowls, best pick first. Playoff games aren't hosted by bowls.
 */
export const BOWLS: BowlDef[] = [
  { name: 'Grapefruit Bowl', tieIns: ['Magnolia', 'Big Eighteen'] },
  { name: 'Riverwalk Bowl', tieIns: ['Big Sixteen', 'Pacific Rim'] },
  { name: 'First Coast Bowl', tieIns: ['Magnolia', 'Coast to Coast'] },
  { name: 'Toaster Pastry Bowl', tieIns: ['Coast to Coast', 'Big Sixteen'] },
  { name: 'Harbor Bowl', tieIns: ['Pacific Rim', 'Coast to Coast'] },
  { name: 'Generic Insurance Co. Bowl', tieIns: ['Magnolia', 'Big Eighteen'] },
  { name: 'Honky-Tonk Bowl', tieIns: ['Magnolia', 'Big Eighteen'] },
  { name: 'Space City Bowl', tieIns: ['Magnolia', 'Big Sixteen'] },
  { name: 'Neon Bowl', tieIns: ['Big Eighteen', 'Pacific Rim'] },
  { name: 'Riverboat Bowl', tieIns: ['Magnolia', 'Big Sixteen'] },
  { name: 'Borough Bowl', tieIns: ['Coast to Coast', 'Big Eighteen'] },
  { name: 'Border Bowl', tieIns: ['Coast to Coast', 'Pacific Rim'] },
  { name: 'Chesapeake Bowl', tieIns: ['Coast to Coast', 'Continental'] },
  { name: 'Salute Bowl', tieIns: ['Continental', 'Big Sixteen'] },
  { name: 'Vulcan Bowl', tieIns: ['Continental', 'Magnolia'] },
  { name: 'Frontline Bowl', tieIns: ['Continental', 'Interstate'] },
  { name: 'Palm Tree Bowl', tieIns: ['High Desert', 'Pacific Rim'] },
  { name: 'Island Bowl', tieIns: ['High Desert', 'Continental'] },
  { name: 'Saguaro Bowl', tieIns: ['High Desert', 'Rust Belt'] },
  { name: 'Azalea Bowl', tieIns: ['Sunrise', 'Rust Belt'] },
  { name: 'Gumbo Bowl', tieIns: ['Sunrise', 'Interstate'] },
  { name: 'Early Bird Bowl', tieIns: ['Continental', 'Rust Belt'] },
  { name: 'Turnpike Bowl', tieIns: ['Sunrise', 'Continental'] },
  { name: 'Strip Mall Bowl', tieIns: ['Continental', 'High Desert'] },
  { name: 'Mini Golf Bowl', tieIns: ['Sunrise', 'Interstate'] },
  { name: 'Spud Bowl', tieIns: ['High Desert', 'Rust Belt'] },
  { name: 'Conch Bowl', tieIns: ['Interstate', 'Rust Belt'] },
  { name: 'Assembly Line Bowl', tieIns: ['Rust Belt', 'Big Eighteen'] },
  { name: 'Green Chile Bowl', tieIns: ['High Desert', 'Interstate'] },
  { name: 'Ark-La-Tex Bowl', tieIns: [null, null] },
  { name: 'Chowder Bowl', tieIns: ['Coast to Coast', 'Continental'] },
  { name: 'Condiment Bowl', tieIns: ['Coast to Coast', 'Magnolia'] },
];
