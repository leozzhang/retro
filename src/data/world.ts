/**
 * Display names of the world that aren't team data (docs/WORLD.md). Teams, conferences, bowls and rivalries
 * live in their own data files. A world file (docs/WORLDFILE.md) overrides all of them through `applyWorld`
 * (world/apply.ts), so read these when drawing, never into a constant at load.
 */

/** Short names shown in the UI where the real sport has a brand. */
export interface Labels {
  /** The writers' poll: "PRESS TOP 25". */
  press: string;
  /** The committee's rankings: "PLAYOFF RANKINGS", "PLAYOFF: NO. 4". */
  playoff: string;
  /** The pro league: "THE PRO DRAFT", "PRO SCOUTS". */
  pro: string;
}

export const LABELS: Labels = { press: 'PRESS', playoff: 'PLAYOFF', pro: 'PRO' };

/** The season's top individual award (the code calls it `heisman`). */
export let TROPHY = 'Stiff-Arm Trophy';
/** The award in a word, as fans say it: "won the Stiff-Arm". */
export let TROPHY_SHORT = 'Stiff-Arm';
export let TROPHY_UP = TROPHY.toUpperCase();
export let TROPHY_SHORT_UP = TROPHY_SHORT.toUpperCase();

/** Renames the top award (world/apply.ts). */
export function setTrophy(name: string, short: string): void {
  TROPHY = name;
  TROPHY_SHORT = short;
  TROPHY_UP = name.toUpperCase();
  TROPHY_SHORT_UP = short.toUpperCase();
}
