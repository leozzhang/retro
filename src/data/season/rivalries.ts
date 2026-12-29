/** An annual game the schedule always includes. `rivalryWeek` games are played the last regular-season week. */
export interface Rivalry {
  a: string;
  b: string;
  name: string;
  rivalryWeek?: boolean;
}

/** A starter list; team ids are from `data/fbs/profiles.ts`. No team may have two rivalry-week games. */
export const RIVALRIES: Rivalry[] = [
  { a: 'alabama', b: 'auburn', name: 'Yellowhammer War', rivalryWeek: true },
  { a: 'ohiostate', b: 'michigan', name: 'That Game Up North', rivalryWeek: true },
  { a: 'olemiss', b: 'mississippistate', name: 'Omelet Bowl', rivalryWeek: true },
  { a: 'texas', b: 'texasam', name: 'Lone Star Feud', rivalryWeek: true },
  { a: 'georgia', b: 'georgiatech', name: 'Plain Old Hate', rivalryWeek: true },
  { a: 'clemson', b: 'southcarolina', name: 'Palmetto Feud', rivalryWeek: true },
  { a: 'florida', b: 'floridastate', name: 'Sunshine Scrap', rivalryWeek: true },
  { a: 'kentucky', b: 'louisville', name: 'Bluegrass Cup', rivalryWeek: true },
  { a: 'arizona', b: 'arizonastate', name: 'Desert Cup', rivalryWeek: true },
  { a: 'virginia', b: 'virginiatech', name: 'Blue Ridge Cup', rivalryWeek: true },
  { a: 'wisconsin', b: 'minnesota', name: "Lumberjack's Axe", rivalryWeek: true },
  { a: 'indiana', b: 'purdue', name: 'Old Wooden Pail', rivalryWeek: true },
  { a: 'iowa', b: 'nebraska', name: 'Cornfield Classic', rivalryWeek: true },
  { a: 'ucla', b: 'usc', name: 'Freeway Feud', rivalryWeek: true },
  { a: 'northcarolina', b: 'ncstate', name: 'Triangle Clash', rivalryWeek: true },
  { a: 'army', b: 'navy', name: 'The Academy Game', rivalryWeek: true },
  { a: 'texas', b: 'oklahoma', name: 'Fairground Feud' },
  { a: 'georgia', b: 'florida', name: 'The Happy Hour' },
  { a: 'alabama', b: 'tennessee', name: 'Fourth Saturday in October' },
  { a: 'michigan', b: 'michiganstate', name: 'Mitten Trophy' },
  { a: 'usc', b: 'notredame', name: 'Ruby Shillelagh' },
  { a: 'notredame', b: 'navy', name: 'Oldest Friends Game' },
  { a: 'byu', b: 'utah', name: 'Beehive Bout' },
  { a: 'oregon', b: 'oregonstate', name: 'Duckbill Trophy' },
  { a: 'washington', b: 'washingtonstate', name: 'Orchard Cup' },
  { a: 'pittsburgh', b: 'westvirginia', name: 'Back Porch Brawl' },
  { a: 'california', b: 'stanford', name: 'Bay Game' },
  { a: 'duke', b: 'northcarolina', name: 'Blue Blood Bell' },
];
