import type { ConceptId } from './concepts';
import { tags, type PlayTags } from './playTags';
import type { ExtraSlot, OffSlot } from './teams';

/**
 * dx = yards relative to the line of scrimmage (negative = backfield). y is the offset from the ball:
 * - 'rel': fixed (linemen, inline TE, backs).
 * - 'split': receivers. y is the split with the ball in the middle of the field; off the middle it scales
 *   with the width of that side, so receivers squeeze into the boundary and spread to the field.
 */
export interface Align {
  dx: number;
  y: number;
  mode: 'split' | 'rel';
}

/** Strong side = the TE / receiver-heavy side of the formation. */
export type Side = 'strong' | 'weak';

export interface Formation {
  name: string;
  align: Record<OffSlot, Align>;
  /** Depth player lined up in an on-field slot (I-Form: SL ← FB). Coverage still keys on the slot. */
  sub?: Partial<Record<OffSlot, ExtraSlot>>;
  /** Strong side in the unflipped formation. 'right' = +y. */
  strong: 'right' | 'left';
}

export type RouteName =
  | 'go' | 'seam' | 'slant' | 'quickOut' | 'speedOut' | 'deepOut' | 'in' | 'post' | 'corner' | 'curl' | 'hitch'
  | 'comeback' | 'flat' | 'drag' | 'wheel' | 'swing' | 'bubble' | 'block'
  | 'cross' | 'glance' | 'smoke' | 'tunnel'
  | 'fade' | 'whip' | 'arrow' | 'outUp' | 'slip' | 'leak'
  | 'shortIn' | 'sluggo' | 'stickNod' | 'bubbleGo' | 'switch'
  // Option routes: a stem, then a branch picked at its top (`RouteDef.choice`)
  | 'option' | 'bender'
  // Jet motion (`PlayDef.motion`): drawn from the spot he's at when the ball is snapped, running full speed across
  | 'jet' | 'jetFake' | 'jetFlat'
  // The flea flicker's back: take the handoff, two steps at the line, then pitch it back to the QB
  | 'fleaRun'
  // Back routes
  | 'checkFlat' | 'screen' | 'angle'
  // RB run paths and play-action fakes
  | 'iz' | 'oz' | 'power' | 'toss' | 'paFake'
  | 'izDeep' | 'stretch' | 'counter' | 'trap' | 'draw' | 'iso' | 'sweep' | 'pitchPath'
  // Lead blockers (FB, H, TE): run the path, then run-block
  | 'lead' | 'kickOut' | 'leadWide' | 'slice' | 'qbLead' | 'arc';

/**
 * A puller's or lead back's job on his man (`sim/runBlocking.ts`, `assignRunBlocks`):
 * - kick: the end man on the line, blocked from the inside out (on the perimeter, a kick is a force block)
 * - lead: up through the hole on the playside backer
 * - force: around the edge on the force (alley) defender
 */
export type PoaJob = 'kick' | 'lead' | 'force';

export interface RouteDef {
  pts: [number, number][];
  cont: boolean;
  /** Pass-block once the route is finished (play-action fakes). */
  thenBlock?: boolean;
  /** RB run path: drawn bold on play cards, and its last point marks the hole. */
  run?: boolean;
  /**
   * An outlet or a breaking route that ends where it's drawn (flats, swings, drags, outs, the slant): he runs to
   * the last point, pulls up and works there (the off-schedule slide), instead of carrying on along the last leg
   * and up the sideline. Unlike a settle route (curl, hitch) he's looking from his `look` point all the way.
   */
  outlet?: boolean;
  /** Carried out on a run (the jet's fake, his flat on a give): he finishes it after the handoff instead of turning to block. */
  fake?: boolean;
  /** Seconds after the snap before the route starts (screens, the draw, check-releases). */
  delay?: number;
  /** Pass-block during the delay (screens, check-releases, the draw's fake set). */
  delayBlock?: boolean;
  /**
   * Lead blocker on a run: he's a blocker from the snap, gets his man by `job` at the snap, and uses the
   * path to get there (through the hole, or out to the edge). `away` = his man is on the backside (slice).
   */
  lead?: boolean;
  job?: PoaJob;
  away?: boolean;
  /**
   * Pass routes: the waypoint index past which he turns his head to the QB and expects the ball (default 1,
   * out of the first break); 0 = from the start (screens, swings). Settle routes turn at the top instead.
   */
  look?: number;
  /** Straight-line routes: he looks over his shoulder only this many yards downfield (go, seam). */
  lookDepth?: number;
  /**
   * An option route: `pts` is the stem, and near its top he takes one of these branches (`sim/ai.ts`,
   * `OPTION`), each in the same frame as `pts`. 'leverage' reads the man over him (man: away from his
   * leverage; zone: sit in the hole, or slide away from the nearest defender); 'safety' reads the middle of
   * the field (open: `in`; a safety in the middle: `out`).
   */
  choice?: { mode: 'leverage' | 'safety'; in: [number, number][]; out: [number, number][]; sit?: [number, number][] };
}

/** Every path a route can take, as point lists from the alignment: one, or an option route's branches after its stem. */
export function routeBranches(def: RouteDef): [number, number][][] {
  if (!def.choice) return [def.pts];
  const c = def.choice;
  return [c.in, c.out, ...(c.sit ? [c.sit] : [])].map((b) => [...def.pts, ...b]);
}

/**
 * Route waypoints as [downfield, inside] yards from the player's alignment.
 * "Inside" points toward the ball, so the same route works from either side.
 * A back lined up on the ball counts the strong side as inside, so run paths
 * from the pistol and singleback go to the TE side (and mirror with the play).
 * `cont` = keep running along the final leg after the last waypoint.
 */
export const ROUTES: Record<RouteName, RouteDef> = {
  // Shapes follow NFL tracking medians (analysis/out/route_compare.md).
  // Go: drift ~15° toward the numbers, then straighten so it keeps some room on the sideline.
  go: { pts: [[18, -4.8], [45, -5.5]], cont: true, lookDepth: 12 },
  seam: { pts: [[4, 0.5], [45, 1.5]], cont: true, lookDepth: 12 },
  // Slant: 45° for three steps and the window, then flattening into the middle, where he stops.
  slant: { pts: [[2, 0], [7, 5], [9, 9.5]], cont: false, outlet: true },
  // Quick out: the common NFL out. Leaves the 5.5-yd break at about -65°, then flattens.
  quickOut: { pts: [[5.5, 0], [7.5, -4.3], [8, -12]], cont: false, outlet: true },
  // Speed out: the slot's 3-yd out under the outside man's quick out (Double Out), to the numbers.
  speedOut: { pts: [[3, 0], [4, -3], [4.5, -8]], cont: false, outlet: true },
  deepOut: { pts: [[10, 0], [10.5, -12]], cont: false, outlet: true },
  // Dig: climbs at about 60° off the break, then flattens.
  in: { pts: [[12, 0], [15, 5.2], [16, 14]], cont: true },
  post: { pts: [[12, 0], [35, 10]], cont: true },
  corner: { pts: [[12, 0], [30, -11]], cont: true },
  curl: { pts: [[12, 0], [10.5, 1.5]], cont: false },
  hitch: { pts: [[6, 0], [5, 0.5]], cont: false },
  comeback: { pts: [[15, 0], [13, -3]], cont: false },
  flat: { pts: [[2, -3], [4, -10], [4.5, -14]], cont: false, outlet: true },
  // Drag: climbs at about 73° to 5-6 yd, then flattens.
  drag: { pts: [[2, 1], [5.5, 12.5], [6, 24]], cont: false, outlet: true },
  wheel: { pts: [[1.5, -5], [6, -10], [30, -11]], cont: true },
  swing: { pts: [[-1, -4], [1.5, -10], [2, -14]], cont: false, outlet: true, look: 0 },
  bubble: { pts: [[-1.5, -2], [-1, -6], [0, -10]], cont: false, outlet: true, look: 0 },
  block: { pts: [], cont: false },
  // Gun: cross in front of the QB (mesh), then the playside B gap.
  iz: { pts: [[0.7, 1.6], [3.8, 3.85], [7, 4.35]], cont: true, run: true },
  // Pistol: mesh, then stretch outside the tight end.
  oz: { pts: [[2.2, 1.2], [5, 6], [8, 8]], cont: true, run: true },
  // Singleback: downhill off the tight end's hip.
  power: { pts: [[3, 1.2], [6.3, 3.5], [9, 3.9]], cont: true, run: true },
  // Singleback: sprint wide right away; the QB pitches it.
  toss: { pts: [[1, 6], [4, 11], [8, 12.5]], cont: true, run: true },
  paFake: { pts: [[0.7, 1.6], [2.5, 3.2]], cont: false, thenBlock: true },

  // Deep over: climbs to about 11 yd while crossing the field (Y-cross, PA crossers from under center).
  cross: { pts: [[3, 1], [8, 5], [11, 13], [12, 30]], cont: true },
  // Glance: a skinny post off a 5-yd stem (the RPO post).
  glance: { pts: [[5, 0], [14, 4.5]], cont: true },
  // Smoke: one step up, then back toward the QB for a quick screen.
  smoke: { pts: [[1, 0], [0, 0.4]], cont: false },
  // Tunnel: come inside behind the line, then turn up behind the linemen.
  tunnel: { pts: [[0.3, 2], [-0.8, 6], [1, 8.5]], cont: true, look: 0 },
  // Backs
  // Check-release: block, then leak to the flat and get just past the line.
  checkFlat: { pts: [[1.5, -3], [4.5, -8], [5, -13]], cont: false, outlet: true, delay: 0.7, delayBlock: true, look: 0 },
  screen: { pts: [[1.5, -3.5], [1.8, -6]], cont: false, delay: 0.9, delayBlock: true, look: 0 },
  angle: { pts: [[1, -3], [4, -2], [6, 5], [6.5, 10]], cont: false, outlet: true },
  // Run paths. Under center / pistol inside zone: downhill at the playside B gap, free to cut back.
  izDeep: { pts: [[2.5, 0.8], [5.6, 2.6], [9, 3]], cont: true, run: true },
  // Under-center stretch: aim at the tight end's outside hip, then bend it up.
  stretch: { pts: [[3, 1.8], [5.5, 6], [8.5, 8.5]], cont: true, run: true },
  // Gun counter: a real counter step away (a yard), then back across behind the pullers to the off-tackle
  // hole. The step is the timing: the pullers need 1.1–1.3 s to get there, and the back mustn't beat them.
  counter: { pts: [[-0.2, -1.1], [0.4, 1.2], [4, 5], [8, 5.8]], cont: true, run: true },
  // Trap: a quick hitter just inside the trapped lineman.
  trap: { pts: [[3, 0.8], [6.5, 1], [9, 1.2]], cont: true, run: true },
  // Draw: sell pass, then step up beside the QB and hit the A gap.
  draw: { pts: [[-0.6, 1.4], [3, 2.4], [7, 2.8]], cont: true, run: true, delay: 0.6, delayBlock: true },
  // Iso: downhill behind the fullback into the playside B gap.
  iso: { pts: [[3, 0.8], [7, 2.2], [10, 2.4]], cont: true, run: true },
  // Gun sweep: get to the edge fast (power read, pin-pull).
  sweep: { pts: [[0.5, 3], [2.5, 9], [6, 12.5]], cont: true, run: true },
  // Speed option: stay in a pitch relationship, about 4 yd outside and 1.5 behind the QB.
  pitchPath: { pts: [[1, 4.5], [3, 10], [7, 13.5]], cont: true, run: true },
  // Lead blockers
  // Iso: the fullback through the hole on the playside backer.
  lead: { pts: [[3.6, 2.4], [5.5, 2.6]], cont: false, lead: true, job: 'lead' },
  kickOut: { pts: [[3.2, 4.5], [4, 6]], cont: false, lead: true, job: 'kick' },
  // Out to the edge for the force player (I-Form stretch, lead toss).
  leadWide: { pts: [[2, 6], [4, 11]], cont: false, lead: true, job: 'force' },
  // Slice: the tight end comes back across behind the line to kick out the backside end.
  slice: { pts: [[-0.7, 3], [-0.4, 9.8]], cont: false, lead: true, job: 'kick', away: true },
  // QB power: the back leads through the hole for the QB.
  qbLead: { pts: [[1.5, 2.5], [5, 4.8]], cont: false, lead: true, job: 'lead' },
  // Arc: the inline tight end releases outside the end (left alone to read) for the force player (power read).
  arc: { pts: [[0.6, -2.2], [3, -4.5]], cont: false, lead: true, job: 'force' },

  // Batch 6 (docs/PLAYBOOKS.md). No NFL tracking sample for these; shapes follow the coaching texts.
  // Fade: release outside, then up along the sideline, looking early (the back-shoulder window).
  fade: { pts: [[6, -2.5], [45, -4.5]], cont: true, lookDepth: 8 },
  // Whip: three steps in, then pivot back out: beats a defender who jumps the in.
  whip: { pts: [[3, 0], [4.5, 2.5], [4.5, -10]], cont: false, outlet: true, look: 2 },
  // Arrow: the slot's angled flat, climbing to 5 yd.
  arrow: { pts: [[1, -1], [5, -8], [6, -14]], cont: false, outlet: true },
  // Out-and-up: sell the quick out at 6, then turn it up the sideline.
  outUp: { pts: [[6, 0], [7, -3], [12, -4], [45, -4.5]], cont: true, look: 2 },
  // Slip: block for a count, then slip out behind the line for a screen.
  slip: { pts: [[0.5, -2.5], [1, -6]], cont: false, delay: 0.8, delayBlock: true, look: 0 },
  // Leak: block on the fake, then release late across the field behind the flow (the boot's Y-leak).
  leak: { pts: [[3, 1], [8, 6], [14, 14], [16, 30]], cont: true, delay: 0.9, delayBlock: true },

  // Batch 8 (docs/PLAYBOOKS.md). Shapes follow the coaching texts, like batch 6's.
  // Short in: the under route of Levels, a 5-yd in that flattens across the hooks.
  shortIn: { pts: [[5, 0], [6, 4], [6.5, 14]], cont: false, outlet: true },
  // Sluggo: sell the slant for three steps, then turn it up the numbers past a corner who jumps it.
  sluggo: { pts: [[2, 0], [4, 2.2], [7, 1.2], [45, -2.5]], cont: true, look: 3, lookDepth: 10 },
  // Stick-nod: sit down at 6 like the stick, then turn it up the seam behind the flat-footed backer.
  stickNod: { pts: [[5.5, 0], [6.5, 1], [10, 0.5], [45, -0.5]], cont: true, look: 3, lookDepth: 10 },
  // Bubble go: a step back into the bubble, then straight up the field past the defender who came up for it.
  bubbleGo: { pts: [[-1, -2], [0, -3], [6, -2.5], [45, -2]], cont: true, look: 3, lookDepth: 10 },
  // Switch: the outside man releases inside and becomes the seam; the slot wheels outside him.
  switch: { pts: [[2, 2.5], [7, 6.5], [45, 7.5]], cont: true, lookDepth: 12 },
  // Option (Y-Option, Choice): a 6-yd stem at the man over him, then in or out, flattening away from him for 10 yd
  // and no further (a leverage branch ends there; `takeOption`), or sit down in the hole.
  option: {
    pts: [[5, 0]], cont: false,
    choice: { mode: 'leverage', in: [[6.5, 2.5], [7, 10]], out: [[6.5, -2.5], [7, -10]], sit: [[6, 0], [5.5, 0.4]] },
  },
  // Bender: the slot's seam bends to the open middle against two safeties, or away from a single one.
  bender: {
    pts: [[3, 0.5], [9, 1]], cont: false,
    choice: { mode: 'safety', in: [[15, 5], [35, 10]], out: [[16, -0.5], [45, -1.5]] },
  },
  // Jet motion's paths, from his spot at the snap (`JET` in game/playState.ts) with "inside" toward the ball:
  // the sweep takes the handoff or the pop at full speed and gets to the far edge (`aimPerimeter`).
  jet: { pts: [[0.2, 4], [0.6, 9], [3, 13.5], [8, 15]], cont: true, run: true },
  // The fake: carry out the sweep without the ball, pulling the flow with him.
  jetFake: { pts: [[0.2, 4], [0.4, 10], [0.8, 16], [2.5, 19]], cont: false, run: true, fake: true },
  // The jet as a receiver: on across into the far flat, the pass option off the fake or the run.
  jetFlat: { pts: [[0.2, 4], [1, 10], [3, 16], [4, 22]], cont: false, outlet: true, look: 2, fake: true },
  // Flea flicker: he takes the handoff and presses the line for a beat (`FLEA` in game/playState.ts), then pitches back.
  fleaRun: { pts: [[0.8, 1.2], [1.8, 1.8]], cont: false, run: true },
};

// Line splits near the NFL medians (G 1.55, T 3.1, inline TE 4.9; analysis/out/splits.md).
const OL_ALIGN = {
  LT: { dx: -0.6, y: -3, mode: 'rel' },
  LG: { dx: -0.6, y: -1.5, mode: 'rel' },
  C: { dx: -0.5, y: 0, mode: 'rel' },
  RG: { dx: -0.6, y: 1.5, mode: 'rel' },
  RT: { dx: -0.6, y: 3, mode: 'rel' },
} as const;

// Receiver splits at a mid-field ball. 15.7 puts the outside WR 11 yd from the sideline (NFL: on the
// numbers); the 2x2 slot at 8 lands ~6 from the ball to the boundary and ~10 to the field (NFL 7 / 9).
const WIDE = 15.7;
const SLOT = 8;
const TRIPS_SLOT = 9.5;

export const GUN_DOUBLES: Formation = {
  name: 'Gun Doubles',
  strong: 'right',
  align: {
    ...OL_ALIGN,
    QB: { dx: -5, y: 0, mode: 'rel' },
    RB: { dx: -5, y: -1.6, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    SL: { dx: -1.5, y: -SLOT, mode: 'split' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

export const GUN_TRIPS: Formation = {
  name: 'Gun Trips Rt',
  strong: 'right',
  align: {
    ...OL_ALIGN,
    QB: { dx: -5, y: 0, mode: 'rel' },
    RB: { dx: -5, y: -1.6, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    SL: { dx: -1.5, y: TRIPS_SLOT, mode: 'split' },
    Z: { dx: -0.6, y: WIDE, mode: 'split' },
  },
};

export const PISTOL: Formation = {
  name: 'Pistol',
  strong: 'right',
  align: {
    ...OL_ALIGN,
    QB: { dx: -4, y: 0, mode: 'rel' },
    RB: { dx: -7, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    SL: { dx: -1.5, y: -SLOT, mode: 'split' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

export const SINGLEBACK: Formation = {
  name: 'Singleback',
  strong: 'right',
  align: {
    ...OL_ALIGN,
    QB: { dx: -1.1, y: 0, mode: 'rel' },
    RB: { dx: -6.5, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    SL: { dx: -1.5, y: -SLOT, mode: 'split' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

// Personnel formations.

/** 21 personnel: the fullback lines up in the SL slot. */
export const I_FORM: Formation = {
  name: 'I-Form',
  strong: 'right',
  sub: { SL: 'FB' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -1.1, y: 0, mode: 'rel' },
    SL: { dx: -4.2, y: 0, mode: 'rel' },
    RB: { dx: -7, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

/** 12 personnel: a second tight end inline on the left. */
export const ACE: Formation = {
  name: 'Ace',
  strong: 'right',
  sub: { SL: 'TE2' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -1.1, y: 0, mode: 'rel' },
    RB: { dx: -6.5, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    SL: { dx: -0.8, y: -4.8, mode: 'rel' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

/** 10 personnel, 2x3: the back splits out left and a fourth receiver takes the TE slot. */
export const EMPTY: Formation = {
  name: 'Gun Empty',
  strong: 'right',
  sub: { TE: 'WR4' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -5, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    RB: { dx: -1.5, y: -SLOT, mode: 'split' },
    TE: { dx: -1.5, y: 6.5, mode: 'split' },
    SL: { dx: -1.5, y: 11, mode: 'split' },
    Z: { dx: -0.6, y: WIDE, mode: 'split' },
  },
};

// Batch 6 formations (docs/PLAYBOOKS.md). Personnel is fixed per formation.

/** 11, 3x1 with the TE attached as #3 to the trips side. */
export const GUN_TREY: Formation = {
  name: 'Gun Trey',
  strong: 'right',
  align: {
    ...OL_ALIGN,
    QB: { dx: -5, y: 0, mode: 'rel' },
    RB: { dx: -5, y: -1.6, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    SL: { dx: -1.5, y: SLOT, mode: 'split' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

/** 11, a tight three-man bunch to the field: Z outside, the slot on the point, the TE inside. */
export const GUN_BUNCH: Formation = {
  name: 'Gun Bunch',
  strong: 'right',
  align: {
    ...OL_ALIGN,
    QB: { dx: -5, y: 0, mode: 'rel' },
    RB: { dx: -5, y: -1.6, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    SL: { dx: -0.6, y: 9.5, mode: 'split' },
    Z: { dx: -1.8, y: 11, mode: 'split' },
    TE: { dx: -1.8, y: 8, mode: 'split' },
  },
};

/** 11, 2x2 with the TE off the line as a wing (H-back) outside the right tackle. */
export const GUN_WING: Formation = {
  name: 'Gun Wing',
  strong: 'right',
  align: {
    ...OL_ALIGN,
    QB: { dx: -5, y: 0, mode: 'rel' },
    RB: { dx: -5, y: -1.6, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    SL: { dx: -1.5, y: -SLOT, mode: 'split' },
    TE: { dx: -1.5, y: 4.5, mode: 'rel' },
    Z: { dx: -0.6, y: WIDE, mode: 'split' },
  },
};

/** 12 from the pistol: a TE inline on each side. */
export const PISTOL_ACE: Formation = {
  name: 'Pistol Ace',
  strong: 'right',
  sub: { SL: 'TE2' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -4, y: 0, mode: 'rel' },
    RB: { dx: -7, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    SL: { dx: -0.8, y: -4.8, mode: 'rel' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

/** 12 under center with TE2 as a wing off the left tackle. */
export const ACE_WING: Formation = {
  name: 'Ace Wing',
  strong: 'right',
  sub: { SL: 'TE2' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -1.1, y: 0, mode: 'rel' },
    RB: { dx: -6.5, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    SL: { dx: -1.5, y: -4.5, mode: 'rel' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

/** 21, the fullback offset to the TE side. */
export const STRONG_I: Formation = {
  name: 'Strong I',
  strong: 'right',
  sub: { SL: 'FB' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -1.1, y: 0, mode: 'rel' },
    SL: { dx: -4.2, y: 1.8, mode: 'rel' },
    RB: { dx: -7, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

/** 22, the I with a TE on each side and one receiver: short yardage and max protection. */
export const HEAVY_I: Formation = {
  name: 'Heavy I',
  strong: 'right',
  sub: { SL: 'FB', Z: 'TE2' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -1.1, y: 0, mode: 'rel' },
    SL: { dx: -4.2, y: 0, mode: 'rel' },
    RB: { dx: -7, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    Z: { dx: -0.8, y: -4.8, mode: 'rel' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
  },
};

// Batch 7 formations (docs/PLAYBOOKS.md): the Air Raid's four-wide sets, the Spread Option's split backs,
// and the Power book's Weak I and wing.

/** 10, 2x2 four wide: WR4 in the TE slot as the right slot, the back beside the QB. */
export const GUN_SPREAD: Formation = {
  name: 'Gun Spread',
  strong: 'right',
  sub: { TE: 'WR4' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -5, y: 0, mode: 'rel' },
    RB: { dx: -5, y: -1.6, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    SL: { dx: -1.5, y: -SLOT, mode: 'split' },
    TE: { dx: -1.5, y: SLOT, mode: 'split' },
    Z: { dx: -0.6, y: WIDE, mode: 'split' },
  },
};

/** 10, 3x1 four wide: Z outside, the slot, and WR4 (the TE slot) innermost as #3. */
export const GUN_TRIPS_4W: Formation = {
  name: 'Gun Trips 4-Wide',
  strong: 'right',
  sub: { TE: 'WR4' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -5, y: 0, mode: 'rel' },
    RB: { dx: -5, y: -1.6, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    TE: { dx: -1.5, y: 6, mode: 'split' },
    SL: { dx: -1.5, y: 10.5, mode: 'split' },
    Z: { dx: -0.6, y: WIDE, mode: 'split' },
  },
};

/**
 * 20, split backs in the gun: the RB on the weak side, the H (FB) on the strong side, so his lead, kick
 * and pitch-lead paths (drawn to the strong side) go with the back's. Three receivers, WR4 in the slot.
 */
export const GUN_SPLIT: Formation = {
  name: 'Gun Split',
  strong: 'right',
  sub: { SL: 'FB', TE: 'WR4' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -5, y: 0, mode: 'rel' },
    RB: { dx: -5, y: -1.6, mode: 'rel' },
    SL: { dx: -5, y: 1.6, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    TE: { dx: -1.5, y: SLOT, mode: 'split' },
    Z: { dx: -0.6, y: WIDE, mode: 'split' },
  },
};

/** 21, the fullback offset away from the TE. */
export const WEAK_I: Formation = {
  name: 'Weak I',
  strong: 'right',
  sub: { SL: 'FB' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -1.1, y: 0, mode: 'rel' },
    SL: { dx: -4.2, y: -1.8, mode: 'rel' },
    RB: { dx: -7, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

/** 22, the I with the TE inline and TE2 as a wing outside him; X is the one receiver. */
export const HEAVY_WING: Formation = {
  name: 'I-Form Wing',
  strong: 'right',
  sub: { SL: 'FB', Z: 'TE2' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -1.1, y: 0, mode: 'rel' },
    SL: { dx: -4.2, y: 0, mode: 'rel' },
    RB: { dx: -7, y: 0, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: 6.5, mode: 'rel' },
  },
};

/**
 * Batch 8, 21: the wildcat. The back takes a direct snap in the shotgun spot (`PlayDef.directSnap`), the
 * fullback offset beside him, and the QB split out on the weak side as a decoy.
 */
export const WILDCAT: Formation = {
  name: 'Wildcat',
  strong: 'right',
  sub: { SL: 'FB' },
  align: {
    ...OL_ALIGN,
    QB: { dx: -0.6, y: -10, mode: 'split' },
    RB: { dx: -5, y: 0, mode: 'rel' },
    SL: { dx: -4.5, y: 2, mode: 'rel' },
    X: { dx: -0.6, y: -WIDE, mode: 'split' },
    TE: { dx: -0.8, y: 4.8, mode: 'rel' },
    Z: { dx: -1.5, y: WIDE, mode: 'split' },
  },
};

export const FORMATIONS: Formation[] = [
  GUN_DOUBLES, GUN_TRIPS, PISTOL, SINGLEBACK, I_FORM, ACE, EMPTY,
  GUN_TREY, GUN_BUNCH, GUN_WING, PISTOL_ACE, ACE_WING, STRONG_I, HEAVY_I,
  GUN_SPREAD, GUN_TRIPS_4W, GUN_SPLIT, WEAK_I, HEAVY_WING, WILDCAT,
];

/** Playbook tab. 'st' (special teams) holds kick calls from `data/specialTeams.ts` rather than plays. */
export type PlayKind = 'pass' | 'run' | 'pa' | 'st';

export const PLAY_TABS: { kind: PlayKind; label: string }[] = [
  { kind: 'pass', label: 'PASS' },
  { kind: 'run', label: 'RUN' },
  { kind: 'pa', label: 'PLAY ACTION' },
  { kind: 'st', label: 'SPECIAL' },
];

/** What the QB does with the ball after the snap. */
export type ReadType =
  | 'none' // dropback or play-action pass
  | 'handoff' // called give
  | 'pitch' // toss: pitch it right away
  | 'zoneRead' // give, or keep off the read key (the backside end, or the playside end on power read)
  | 'option' // speed option: attack the playside end, pitch it or keep it
  | 'rpo' // give, or pull and throw the tagged route
  | 'flea'; // flea flicker: hand it off, the back pitches it back, then throw

/** Auto-mirror at the snap: keep as drawn, or put the strong side to the wide (field) or short (boundary) side. */
export type FlipRule = 'fixed' | 'field' | 'boundary';

export interface Pull {
  who: OffSlot;
  /**
   * 'kick' = kick out the end man on the line (on a perimeter scheme, the force player); 'lead' = turn up
   * through the hole (on the perimeter, at the edge) for the playside backer.
   */
  job: 'kick' | 'lead';
}

/**
 * Run-blocking scheme (`sim/runBlocking.ts`):
 * - zone: take the man over you or in your playside gap; uncovered linemen double, then climb.
 * - stretch: zone, reaching for the playside shoulder (outside zone, toss).
 * - gap: block down; pullers lead or kick out; the backside tackle hinges (power, counter).
 * - trap: gap, but the first lineman playside of the center is left for the pulling guard.
 * - pin: the linemen who stay pin the man over or playside of them (zone rules, no reach penalty) while
 *   the pullers get around them to the edge (pin-pull sweep).
 * - draw: show pass for `DRAW_SET`, then run block.
 */
export type RunScheme = 'zone' | 'stretch' | 'gap' | 'trap' | 'draw' | 'pin';

export interface BlockScheme {
  /** Runs: the line's rules (default zone). */
  run?: RunScheme;
  /** Pass pro: the line slides its gaps toward this side and the back checks the other edge. */
  slide?: Side;
  /** Runs: players who pull behind the line instead of blocking down. */
  pulls?: Pull[];
}

export interface PlayDef {
  id: string;
  name: string;
  kind: PlayKind;
  formation: Formation;
  /** Route combo for each side's receivers (`data/concepts.ts`). Receivers a concept doesn't reach block. */
  strong?: ConceptId;
  weak?: ConceptId;
  /** Assignments for the slots the formation puts in the backfield. */
  backs?: Partial<Record<OffSlot, RouteName>>;
  /** OL scheme: pass sets, or firing off the ball to drive block. */
  block: 'pass' | 'run';
  /** Optional pulls and slides on top of the base scheme. */
  scheme?: BlockScheme;
  read: ReadType;
  /** Zone read: which end is the key ('back' = the backside end, the default; 'play' = power read), and where the QB keeps it. */
  key?: 'back' | 'play';
  keep?: 'outside' | 'inside';
  /** Designed QB runs: the hole, as [downfield, toward the strong side] yards from the ball. Mirrors with the play. */
  qbPath?: [number, number];
  /** Pass plays: the line pass-sets, then releases to block for a screen. */
  screen?: boolean;
  /** Designed QB carry: no handoff option, and it's left out of RB run stats. */
  qbRun?: boolean;
  /** Short-yardage call: gets a 3rd-and-1 row in `npm run balance`. */
  short?: boolean;
  flip: FlipRule;
  /** QB drop (yards back from his alignment); on runs this is the mesh point. */
  drop: number;
  /** Sideways QB drift on the drop (+ = toward the near sideline), for bootlegs. Mirrors with the play. */
  dropY?: number;
  /** What a coach would call it: family, concept, and what it beats (`data/playTags.ts`; docs/PLAYBOOKS.md). */
  tags: PlayTags;
  /**
   * Jet motion (batch 8): this receiver runs full speed across the formation before the snap, and the ball is
   * snapped as he gets to his spot (`JET`, game/playState.ts). His route is drawn from there.
   */
  motion?: { who: OffSlot };
  /** The run's ball carrier, when it isn't the RB slot (the jet sweep's receiver). */
  carrier?: OffSlot;
  /** Wildcat: the ball is snapped straight to the back (the carrier); the QB is split out, a decoy. */
  directSnap?: boolean;
  tip: string;
}

/** The original 62 plays (batches 1-5): the balance report's aggregate rows run over these, unchanged. */
const LEGACY_PLAYS: PlayDef[] = [
  // ---------------------------------------------------------------- pass
  {
    id: 'four-verts', name: 'Four Verts', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'verts', weak: 'verts', backs: { RB: 'flat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('shot', 'four-verts', 'cover3', 'cover1'),
    tip: 'Beats single-high. Hit the seam.',
  },
  {
    id: 'slant-flat', name: 'Slant Flat', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'slant-drag', weak: 'slant-flat', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1,
    tags: tags('quick', 'slant-flat', 'cover3', 'man'),
    tip: 'Quick game vs press man.',
  },
  {
    id: 'smash', name: 'Smash', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'smash', weak: 'smash', backs: { RB: 'flat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('dropback', 'smash', 'cover2'),
    tip: 'Corner over the top of Cover 2.',
  },
  {
    id: 'mesh', name: 'Mesh', kind: 'pass', formation: GUN_TRIPS,
    strong: 'mesh', weak: 'drag', backs: { RB: 'flat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1.5,
    tags: tags('dropback', 'mesh', 'man', 'cover1'),
    tip: 'Crossers rub man coverage.',
  },
  {
    id: 'dagger', name: 'Dagger', kind: 'pass', formation: GUN_TRIPS,
    strong: 'dagger', weak: 'post', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'dagger', 'cover3', 'quarters'),
    tip: 'Seam clears, dig sits behind.',
  },
  {
    id: 'curl-flat', name: 'Curl Flat', kind: 'pass', formation: GUN_TRIPS,
    strong: 'curl-flat', weak: 'curl', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('dropback', 'curl-flat', 'cover3'),
    tip: 'Safe completions vs off coverage.',
  },

  // Quick game and screens (batch 1)
  {
    id: 'double-slant', name: 'Double Slant', kind: 'pass', formation: GUN_TRIPS,
    strong: 'double-slant', weak: 'hitch', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'field', drop: 1,
    tags: tags('quick', 'double-slant', 'man', 'blitz'),
    tip: 'Two slants to the field vs press man. Throw it on the break.',
  },
  {
    id: 'double-hitch', name: 'Double Hitch', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'double-hitch', weak: 'double-hitch', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1,
    tags: tags('quick', 'double-hitch', 'cover3', 'quarters'),
    tip: 'Corners off? Four hitches at 6. Take the free yards.',
  },
  {
    id: 'stick', name: 'Stick', kind: 'pass', formation: GUN_TRIPS,
    strong: 'stick', weak: 'slant', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 1,
    tags: tags('quick', 'stick', 'cover3', 'quarters'),
    tip: 'Read the flat defender: he takes the flat, throw the stick.',
  },
  {
    id: 'trips-outs', name: 'Trips Outs', kind: 'pass', formation: GUN_TRIPS,
    strong: 'clear-outs', weak: 'go', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 1,
    tags: tags('quick', 'outs', 'cover3'),
    tip: 'Z clears the corner deep; the slot and TE run outs under him. Throw early.',
  },
  {
    id: 'empty-spacing', name: 'Empty Spacing', kind: 'pass', formation: EMPTY,
    strong: 'spacing', weak: 'go-hitch', block: 'pass', read: 'none', flip: 'field', drop: 1,
    tags: tags('quick', 'spacing', 'blitz', 'cover3'),
    tip: 'Five out, ball out fast. Beats the blitz if you read it.',
  },
  {
    id: 'smoke', name: 'Smoke', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'go', weak: 'smoke', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 0.5,
    tags: tags('screen', 'smoke', 'cover3', 'quarters'),
    tip: 'Boundary corner off? Throw it now, slot blocks him.',
  },
  {
    id: 'tunnel-screen', name: 'Tunnel Screen', kind: 'pass', formation: GUN_TRIPS,
    strong: 'tunnel', weak: 'go', backs: { RB: 'block' },
    block: 'pass', screen: true, read: 'none', flip: 'field', drop: 1.5,
    tags: tags('screen', 'tunnel', 'blitz', 'man'),
    tip: 'Let them rush. Z comes inside behind the linemen.',
  },
  {
    id: 'rb-screen', name: 'RB Screen', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'verts', weak: 'verts', backs: { RB: 'screen' },
    block: 'pass', screen: true, read: 'none', flip: 'fixed', drop: 3,
    tags: tags('screen', 'rb-screen', 'blitz'),
    tip: 'Vs the blitz. Drift back, let them come, dump it to the RB.',
  },

  // Intermediate and shots (batch 2)
  {
    id: 'drive', name: 'Drive', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'drive', weak: 'go-hitch', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('dropback', 'drive', 'man', 'cover3'),
    tip: 'Shallow drag under the backers, dig behind them. Man or zone.',
  },
  {
    id: 'y-cross', name: 'Y-Cross', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'cross-go', weak: 'curl-flat', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'y-cross', 'cover3', 'cover1'),
    tip: 'Air Raid staple: Y crosses at 12 while Z clears. Read it high to low.',
  },
  {
    id: 'mills', name: 'Mills', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'mills', weak: 'double-slant', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'mills', 'quarters', 'cover2'),
    tip: 'Post over the dig. Safety jumps the dig? The post is behind him.',
  },
  {
    id: 'go-post', name: 'Go Post', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'go-post', weak: 'go-post', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'go-post', 'cover2', 'cover1'),
    tip: 'Shot play. Posts split two-high; the go beats a lone safety.',
  },
  {
    id: 'flood', name: 'Flood', kind: 'pass', formation: GUN_TRIPS,
    strong: 'flood', weak: 'curl', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 2.5,
    tags: tags('dropback', 'flood', 'cover3'),
    tip: 'Three levels to the field: go, out, flat. Read the corner.',
  },
  {
    id: 'empty-dig-cross', name: 'Empty Dig Cross', kind: 'pass', formation: EMPTY,
    strong: 'in-cross', weak: 'double-slant', block: 'pass', read: 'none', flip: 'field', drop: 2,
    tags: tags('dropback', 'dig-cross', 'man'),
    tip: 'Dig over the crosser, hitch underneath. Five out, no help for the D.',
  },
  {
    id: 'corner-out', name: 'Corner Out', kind: 'pass', formation: PISTOL,
    strong: 'corner-out', weak: 'double-slant', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('dropback', 'corner-out', 'cover2'),
    tip: 'Corner over the quick out: high-low the flat defender.',
  },
  {
    id: 'post-wheel', name: 'Post Wheel', kind: 'pass', formation: PISTOL,
    strong: 'post', weak: 'go-hitch', backs: { RB: 'wheel' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('shot', 'post-wheel', 'man'),
    tip: 'RB wheel up the sideline under the post. A backer on the RB loses.',
  },
  {
    id: 'ace-stick', name: 'Ace Y-Stick', kind: 'pass', formation: ACE,
    strong: 'stick', weak: 'slant-flat', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1.5,
    tags: tags('quick', 'stick', 'cover3'),
    tip: 'Two tight ends vs base D: Y sits at 6, the flat holds the backer.',
  },
  {
    id: 'snag', name: 'Snag', kind: 'pass', formation: GUN_TRIPS,
    strong: 'snag', weak: 'slant', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 2,
    tags: tags('dropback', 'snag', 'cover3', 'quarters'),
    tip: 'Triangle on the flat defender: snag at 5, corner over it. Go clears.',
  },
  {
    id: 'go-out', name: 'Go Out', kind: 'pass', formation: GUN_TRIPS,
    strong: 'go-out', weak: 'slant', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'field', drop: 2.5,
    tags: tags('dropback', 'go-out', 'cover3'),
    tip: "The pros' most common pair: go clears, the deep out sits under it.",
  },
  {
    id: 'texas', name: 'Texas', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'post-curl', weak: 'double-slant', backs: { RB: 'angle' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('dropback', 'texas', 'man', 'cover1'),
    tip: 'RB angle route: out, then back inside. A backer on the RB loses.',
  },

  // ---------------------------------------------------------------- run
  {
    id: 'inside-zone', name: 'Inside Zone', kind: 'run', formation: GUN_DOUBLES,
    backs: { RB: 'iz' }, block: 'run', read: 'handoff', flip: 'fixed', drop: 0.5,
    tags: tags('insideZone', 'inside-zone', 'lightBox'),
    tip: 'R-click at the mesh. Find the B gap.',
  },
  {
    id: 'outside-zone', name: 'Outside Zone', kind: 'run', formation: PISTOL,
    backs: { RB: 'oz' }, block: 'run', scheme: { run: 'stretch' }, read: 'handoff', flip: 'fixed', drop: 0.6,
    tags: tags('outsideZone', 'outside-zone', 'lightBox'),
    tip: 'Stretch the edge, cut up behind blocks.',
  },
  {
    id: 'power', name: 'Power', kind: 'run', formation: SINGLEBACK,
    backs: { RB: 'power' }, block: 'run', scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'lead' }] },
    read: 'handoff', short: true, flip: 'fixed', drop: 2.4,
    tags: tags('gap', 'power', 'lightBox'),
    tip: 'Downhill off tackle. Good in short yardage.',
  },
  {
    id: 'toss', name: 'Toss', kind: 'run', formation: SINGLEBACK,
    backs: { RB: 'toss' }, block: 'run', scheme: { run: 'stretch' }, read: 'pitch', flip: 'fixed', drop: 1,
    tags: tags('perimeter', 'toss', 'heavyBox'),
    tip: 'R-click right away to pitch. Beat them wide.',
  },
  {
    id: 'zone-read', name: 'Zone Read', kind: 'run', formation: GUN_DOUBLES,
    backs: { RB: 'iz' }, block: 'run', read: 'zoneRead', flip: 'fixed', drop: 0.5,
    tags: tags('read', 'zone-read', 'man'),
    tip: 'R-click to give, or keep it and run the QB.',
  },
  // Zone and gap runs (batch 3)
  {
    id: 'split-zone', name: 'Split Zone', kind: 'run', formation: PISTOL,
    strong: 'slice', backs: { RB: 'izDeep' }, block: 'run', read: 'handoff', flip: 'fixed', drop: 0.8,
    tags: tags('insideZone', 'split-zone', 'lightBox'),
    tip: 'Zone to the TE side; the TE slices back on the end. Cutback lane.',
  },
  {
    id: 'i-stretch', name: 'I-Form Stretch', kind: 'run', formation: I_FORM,
    backs: { SL: 'leadWide', RB: 'stretch' }, block: 'run', scheme: { run: 'stretch' },
    read: 'handoff', flip: 'field', drop: 2.5, dropY: 1.5,
    tags: tags('outsideZone', 'outside-zone', 'lightBox'),
    tip: 'Stretch to the field behind the FB. Press the edge, then cut up.',
  },
  {
    id: 'power-o', name: 'Power O', kind: 'run', formation: I_FORM,
    backs: { SL: 'kickOut', RB: 'power' }, block: 'run', scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'lead' }] },
    read: 'handoff', flip: 'boundary', drop: 2.2,
    tags: tags('gap', 'power', 'lightBox'),
    tip: 'FB kicks out the end, guard leads through. Downhill, 21 personnel.',
  },
  {
    id: 'counter', name: 'Counter GT', kind: 'run', formation: GUN_DOUBLES,
    backs: { RB: 'counter' }, block: 'run',
    scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'kick' }, { who: 'LT', job: 'lead' }] },
    read: 'handoff', flip: 'boundary', drop: 0.5,
    tags: tags('gap', 'counter', 'lightBox'),
    tip: 'Jab away, then follow the guard and tackle off tackle. Beats flow.',
  },
  {
    id: 'duo', name: 'Duo', kind: 'run', formation: ACE,
    backs: { RB: 'izDeep' }, block: 'run', scheme: { run: 'gap' }, read: 'handoff', flip: 'boundary', drop: 1.2,
    tags: tags('gap', 'duo', 'lightBox'),
    tip: 'Two double teams, no pullers. Downhill; read the MIKE.',
  },
  {
    id: 'iso', name: 'Iso', kind: 'run', formation: I_FORM,
    backs: { SL: 'lead', RB: 'iso' }, block: 'run', scheme: { run: 'gap' }, read: 'handoff', short: true,
    flip: 'boundary', drop: 1.2,
    tags: tags('gap', 'iso', 'lightBox'),
    tip: 'FB isolates the MIKE. Short yardage: hit it hard behind him.',
  },
  {
    id: 'trap', name: 'Trap', kind: 'run', formation: SINGLEBACK,
    backs: { RB: 'trap' }, block: 'run', scheme: { run: 'trap', pulls: [{ who: 'LG', job: 'kick' }] },
    read: 'handoff', flip: 'fixed', drop: 1,
    tags: tags('gap', 'trap', 'blitz'),
    tip: 'Let the 3-tech in, the guard traps him. Quick hitter vs penetration.',
  },
  // Perimeter, draw, option and QB runs (batch 4)
  {
    id: 'lead-toss', name: 'Lead Toss', kind: 'run', formation: I_FORM,
    backs: { SL: 'leadWide', RB: 'toss' }, block: 'run', scheme: { run: 'stretch' }, read: 'pitch',
    flip: 'field', drop: 1,
    tags: tags('perimeter', 'toss', 'heavyBox'),
    tip: 'R-click right away to pitch. FB leads the edge; follow him.',
  },
  {
    id: 'pin-pull', name: 'Pin-Pull Sweep', kind: 'run', formation: GUN_TRIPS,
    backs: { RB: 'sweep' }, block: 'run',
    scheme: { run: 'pin', pulls: [{ who: 'RG', job: 'lead' }, { who: 'RT', job: 'kick' }] },
    read: 'handoff', flip: 'field', drop: 0.5,
    tags: tags('perimeter', 'pin-pull', 'heavyBox'),
    tip: 'Tackle logs the force, guard leads up on the backer. Stay on their hips.',
  },
  {
    id: 'draw', name: 'Draw', kind: 'run', formation: GUN_DOUBLES,
    backs: { RB: 'draw' }, block: 'run', scheme: { run: 'draw' }, read: 'handoff', flip: 'fixed', drop: 1.2,
    tags: tags('draw', 'draw', 'blitz', 'lightBox'),
    tip: 'Show pass, then hand it off. Beats a hard rush and two-high.',
  },
  {
    id: 'qb-draw', name: 'Empty QB Draw', kind: 'run', formation: EMPTY,
    block: 'run', scheme: { run: 'draw' }, read: 'none', qbRun: true, qbPath: [1.5, 0.8],
    flip: 'field', drop: 1,
    tags: tags('qbRun', 'qb-draw', 'man', 'lightBox'),
    tip: 'Five wide empties the box. Sell pass, then the QB runs it.',
  },
  {
    id: 'power-read', name: 'Power Read', kind: 'run', formation: GUN_DOUBLES,
    strong: 'arc', backs: { RB: 'sweep' }, block: 'run', scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'lead' }] },
    read: 'zoneRead', key: 'play', keep: 'inside', flip: 'field', drop: 0.5,
    // A numbers play: the end is left unblocked to gain a hat in a light box. The extra unblocked rusher of a blitz, or a
    // loaded box, beats it (the man looks it once claimed include Cover 0 and Bear).
    tags: tags('read', 'power-read', 'lightBox'),
    tip: 'Read the playside end. He widens with the sweep? Keep it inside.',
  },
  {
    id: 'speed-option', name: 'Speed Option', kind: 'run', formation: PISTOL,
    backs: { RB: 'pitchPath' }, block: 'run', scheme: { run: 'stretch' }, read: 'option',
    flip: 'field', drop: -5, dropY: 8,
    tags: tags('read', 'speed-option', 'heavyBox'),
    tip: 'Attack the end. He takes you? R-click to pitch. He takes the pitch? Keep.',
  },
  {
    id: 'qb-power', name: 'QB Power', kind: 'run', formation: GUN_TRIPS,
    // Gun QB power: the back kicks out the end man, the backside guard wraps up on the playside backer, and the QB hits
    // the C gap outside the down block. The QB carrying makes the back an extra hat: short yardage against a normal box.
    // A Bear (the guards and center covered, nobody pulls clean) or a 9-man goal-line front with three wideouts out stops it.
    backs: { RB: 'kickOut' }, block: 'run', scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'lead' }] },
    read: 'none', qbRun: true, qbPath: [1, 4], short: true, flip: 'field', drop: 0.3,
    tags: tags('qbRun', 'qb-power', 'man'),
    tip: 'Back kicks the end, guard wraps. QB follows. Short-yardage hammer.',
  },
  {
    id: 'qb-sneak', name: 'QB Sneak', kind: 'run', formation: SINGLEBACK,
    backs: { RB: 'block' }, block: 'run', read: 'none', qbRun: true, short: true, flip: 'fixed', drop: 0,
    tags: tags('qbRun', 'sneak'),
    tip: 'Short yardage. Hold D and push the pile.',
  },

  // ---------------------------------------------------------------- play action / RPO
  {
    id: 'pa-post', name: 'PA Post', kind: 'pa', formation: GUN_DOUBLES,
    strong: 'go', weak: 'post-curl', backs: { RB: 'paFake' }, // TE stays in to block
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('pa', 'pa-post', 'cover1', 'cover3'),
    tip: 'Sell the run, hit the post behind the LBs.',
  },
  {
    id: 'pa-boot', name: 'PA Boot Flood', kind: 'pa', formation: GUN_DOUBLES,
    strong: 'post-drag', weak: 'go-out', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1.5, dropY: -7,
    tags: tags('boot', 'boot-flood', 'cover3'),
    tip: 'Fake right, boot left. Three levels.',
  },
  {
    id: 'pa-cross', name: 'PA Crossers', kind: 'pa', formation: PISTOL,
    strong: 'post-drag', weak: 'in-go', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('pa', 'pa-crossers', 'man', 'cover3'),
    tip: 'Dig and drag open up when LBs bite.',
  },
  {
    id: 'pa-seams', name: 'PA Seams', kind: 'pa', formation: SINGLEBACK,
    strong: 'comeback-seam', weak: 'verts', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('pa', 'pa-seams', 'cover3'),
    tip: 'Hold the safeties with the fake.',
  },
  // Play action from under center (batch 5): boots and floods with crossers and corners
  {
    id: 'i-boot', name: 'I-Form Boot', kind: 'pa', formation: I_FORM,
    strong: 'post-cross', weak: 'corner', backs: { SL: 'flat', RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'boundary', drop: 1.5, dropY: -7,
    tags: tags('boot', 'boot-flood', 'cover3'),
    tip: 'Fake it, boot back to the field: corner, TE crosser, FB in the flat.',
  },
  {
    id: 'i-deep-cross', name: 'I-Form Deep Cross', kind: 'pa', formation: I_FORM,
    strong: 'cross-corner', weak: 'go', backs: { SL: 'flat', RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('pa', 'deep-cross', 'cover3', 'cover1'),
    tip: 'Sell the run; Z crosses deep under a TE corner. Hit it on the move.',
  },
  {
    id: 'ace-boot', name: 'Ace Boot', kind: 'pa', formation: ACE,
    strong: 'post-drag', weak: 'go-corner', backs: { RB: 'flat' },
    block: 'pass', read: 'none', flip: 'boundary', drop: 1.5, dropY: -7,
    tags: tags('boot', 'boot-flood', 'cover3'),
    tip: 'Two TEs: one drags across, one runs the corner. RB leaks to the flat.',
  },
  {
    id: 'ace-max', name: 'Ace Max Shot', kind: 'pa', formation: ACE,
    strong: 'go', weak: 'post', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'max-shot', 'cover1', 'zero'),
    tip: 'Seven-man protection, two shots: Z go, X post. Take the one-on-one.',
  },
  {
    id: 'counter-boot', name: 'Counter Boot', kind: 'pa', formation: SINGLEBACK,
    strong: 'cross-drag', weak: 'corner-flat', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'boundary', drop: 1.5, dropY: -7,
    tags: tags('boot', 'counter-boot', 'cover3'),
    tip: 'Boot away from the fake: deep cross, drag, corner and slot flat.',
  },
  {
    id: 'rpo-slant', name: 'RPO Slant', kind: 'pa', formation: GUN_DOUBLES,
    weak: 'slant', backs: { RB: 'iz' },
    block: 'run', read: 'rpo', flip: 'fixed', drop: 0.5,
    tags: tags('rpo', 'rpo-slant', 'heavyBox', 'cover3'),
    tip: 'R-click to give, or pull and throw the slant.',
  },
  {
    id: 'rpo-bubble', name: 'RPO Bubble', kind: 'pa', formation: GUN_TRIPS,
    strong: 'bubble', backs: { RB: 'iz' },
    block: 'run', read: 'rpo', flip: 'fixed', drop: 0.5,
    tags: tags('rpo', 'rpo-bubble', 'heavyBox'),
    tip: 'Numbers outside? Throw the bubble.',
  },
  // RPO tags (batch 5): still give-or-pull, no read on a defender yet
  {
    id: 'rpo-glance', name: 'RPO Glance', kind: 'pa', formation: GUN_DOUBLES,
    weak: 'glance', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'fixed', drop: 0.5,
    tags: tags('rpo', 'rpo-glance', 'heavyBox', 'cover1'),
    tip: 'R-click to give, or pull it and throw the glance behind the backers.',
  },
  {
    id: 'rpo-stick', name: 'RPO Stick', kind: 'pa', formation: GUN_TRIPS,
    strong: 'stick', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-stick', 'heavyBox', 'cover3'),
    tip: 'Give it, or pull and hit the stick if the flat defender bites on the run.',
  },
  {
    id: 'rpo-pop', name: 'RPO Pop', kind: 'pa', formation: ACE,
    strong: 'pop', backs: { RB: 'izDeep' }, block: 'run', read: 'rpo', flip: 'fixed', drop: 1.5,
    tags: tags('rpo', 'rpo-pop', 'heavyBox', 'cover3'),
    tip: 'Inside zone look; the TE pops up the seam behind the backers.',
  },
  {
    id: 'rpo-smoke', name: 'RPO Smoke', kind: 'pa', formation: GUN_DOUBLES,
    weak: 'smoke', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-smoke', 'heavyBox', 'quarters'),
    tip: 'Boundary corner off? Pull it and throw the smoke. Else give it.',
  },
  {
    id: 'power-bubble', name: 'Power Bubble', kind: 'pa', formation: GUN_TRIPS,
    strong: 'bubble', backs: { RB: 'iz' }, block: 'run', scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'lead' }] },
    read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-bubble', 'heavyBox'),
    tip: 'Power with a pulling guard; the bubble punishes a box that fills fast.',
  },
];

/**
 * Batch 6 (docs/PLAYBOOKS.md): the Spread RPO and Pro style books' own plays. Every play is in at least
 * one style book (`data/offStyles.ts`).
 */
const BATCH_6: PlayDef[] = [
  // ---------------------------------------------------------------- Spread RPO
  {
    id: 'trey-iz', name: 'Trey Inside Zone', kind: 'run', formation: GUN_TREY,
    backs: { RB: 'iz' }, block: 'run', read: 'handoff', flip: 'field', drop: 0.5,
    tags: tags('insideZone', 'inside-zone', 'lightBox'),
    tip: 'Zone to the trey side: the TE is a sixth blocker. Find the B gap.',
  },
  {
    id: 'trey-duo', name: 'Trey Duo', kind: 'run', formation: GUN_TREY,
    backs: { RB: 'iz' }, block: 'run', scheme: { run: 'gap' }, read: 'handoff', flip: 'field', drop: 0.5,
    tags: tags('gap', 'duo', 'lightBox'),
    tip: 'Two double teams from the gun. Read the MIKE and hit it downhill.',
  },
  {
    id: 'trey-counter', name: 'Trey Counter', kind: 'run', formation: GUN_TREY,
    backs: { RB: 'counter' }, block: 'run',
    scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'kick' }, { who: 'LT', job: 'lead' }] },
    read: 'handoff', flip: 'boundary', drop: 0.5,
    tags: tags('gap', 'counter', 'lightBox'),
    tip: 'Jab away, then follow the guard and tackle back to the trey side.',
  },
  {
    id: 'wing-split-zone', name: 'Wing Split Zone', kind: 'run', formation: GUN_WING,
    strong: 'slice', backs: { RB: 'iz' }, block: 'run', read: 'handoff', flip: 'fixed', drop: 0.5,
    tags: tags('insideZone', 'split-zone', 'lightBox'),
    tip: 'Zone one way, the wing slices back on the end. Cutback lane.',
  },
  {
    id: 'qb-counter', name: 'QB Counter', kind: 'run', formation: GUN_WING,
    backs: { RB: 'qbLead' }, block: 'run',
    scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'kick' }, { who: 'LT', job: 'lead' }] },
    read: 'none', qbRun: true, qbPath: [1, 3.5], flip: 'boundary', drop: 0.3,
    tags: tags('qbRun', 'qb-counter', 'man'),
    tip: 'The QB keeps it behind the guard and tackle. Man coverage turns its back.',
  },
  {
    id: 'counter-glance', name: 'Counter Glance RPO', kind: 'pa', formation: GUN_TREY,
    weak: 'glance', backs: { RB: 'counter' }, block: 'run',
    scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'kick' }, { who: 'LT', job: 'lead' }] },
    read: 'rpo', flip: 'boundary', drop: 0.5,
    tags: tags('rpo', 'rpo-glance', 'heavyBox', 'cover1'),
    tip: 'Counter to the trey side. The backers fit it? Pull it, throw the glance.',
  },
  {
    id: 'rpo-arrow', name: 'RPO Arrow', kind: 'pa', formation: GUN_TREY,
    strong: 'arrow', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-arrow', 'heavyBox', 'cover3'),
    tip: 'Zone to the trey side; the slot arrows to the flat. The apex fits? Throw it.',
  },
  {
    id: 'rpo-fade', name: 'RPO Fade', kind: 'pa', formation: GUN_DOUBLES,
    weak: 'fade', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-fade', 'heavyBox', 'cover1'),
    tip: 'Boundary X one-on-one with no help? Pull it and throw the fade.',
  },
  {
    id: 'trey-glance', name: 'Trey Glance RPO', kind: 'pa', formation: GUN_TREY,
    weak: 'glance', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-glance', 'heavyBox', 'cover1'),
    tip: 'Zone to the trey side, the backside X runs the glance behind the backers.',
  },
  {
    id: 'wing-pop', name: 'Wing Pop RPO', kind: 'pa', formation: GUN_WING,
    strong: 'pop', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'fixed', drop: 0.5,
    tags: tags('rpo', 'rpo-pop', 'heavyBox', 'cover3'),
    tip: 'Zone look; the wing pops up the seam when the backers step up.',
  },
  {
    id: 'trey-smash', name: 'Trey Smash', kind: 'pass', formation: GUN_TREY,
    strong: 'smash', weak: 'slant', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'field', drop: 2,
    tags: tags('dropback', 'smash', 'cover2'),
    tip: 'Hitch under the corner, the slot over the top. The TE stays in.',
  },
  {
    id: 'trey-dagger', name: 'Trey Dagger', kind: 'pass', formation: GUN_TREY,
    strong: 'dagger', weak: 'go', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 2.5,
    tags: tags('dropback', 'dagger', 'cover3', 'quarters'),
    tip: 'The slot clears the seam, Z digs behind it, the TE leaks to the flat.',
  },
  {
    id: 'bunch-snag', name: 'Bunch Snag', kind: 'pass', formation: GUN_BUNCH,
    strong: 'snag-flat', weak: 'slant', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 1.5,
    tags: tags('dropback', 'snag', 'cover3', 'quarters'),
    tip: 'Triangle on the flat defender: corner, snag, flat. Bunch rubs man.',
  },
  {
    id: 'bunch-whip', name: 'Bunch Whip', kind: 'pass', formation: GUN_BUNCH,
    strong: 'whip-go', weak: 'hitch', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'field', drop: 1,
    tags: tags('quick', 'whip', 'man', 'press'),
    tip: 'The point man fakes in and whips out. Man defender jumps it? Gone.',
  },
  {
    id: 'fade-out', name: 'Fade Out', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'fade-out', weak: 'fade-out', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1,
    tags: tags('quick', 'fade-out', 'cover2', 'man'),
    tip: 'Corner sinks under the fade? Throw the out. He squats? Throw the fade.',
  },
  {
    id: 'out-up', name: 'Out and Up', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'out-up-seam', weak: 'hitch', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'out-and-up', 'cover1', 'man'),
    tip: 'Shot play. Sell the quick out, then up the sideline past a jumping corner.',
  },
  {
    id: 'trips-bubble', name: 'Trips Bubble', kind: 'pass', formation: GUN_TRIPS,
    strong: 'bubble', weak: 'go', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 0.5,
    tags: tags('screen', 'bubble', 'heavyBox', 'cover3'),
    tip: 'Three to the field, two block. Throw it now if they are outnumbered.',
  },
  {
    id: 'trey-pa-dig', name: 'Trey PA Dig', kind: 'pa', formation: GUN_TREY,
    strong: 'pa-dig', weak: 'go', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'field', drop: 2,
    tags: tags('pa', 'pa-dig', 'cover3', 'quarters'),
    tip: 'Sell zone; the TE seam and slot post hold the safeties, Z digs under.',
  },

  // ---------------------------------------------------------------- Pro
  {
    id: 'ace-wide-zone', name: 'Ace Wide Zone', kind: 'run', formation: ACE,
    backs: { RB: 'stretch' }, block: 'run', scheme: { run: 'stretch' }, read: 'handoff',
    flip: 'field', drop: 2.5, dropY: 1.5,
    tags: tags('outsideZone', 'outside-zone', 'lightBox'),
    tip: 'Under center wide zone: press the edge, one cut, get downhill.',
  },
  {
    id: 'pistol-ace-oz', name: 'Pistol Ace Zone', kind: 'run', formation: PISTOL_ACE,
    backs: { RB: 'oz' }, block: 'run', scheme: { run: 'stretch' }, read: 'handoff', flip: 'field', drop: 0.6,
    tags: tags('outsideZone', 'outside-zone', 'lightBox'),
    tip: 'Two tight ends, stretch to the field. Cut up behind the reach blocks.',
  },
  {
    id: 'pistol-duo', name: 'Pistol Duo', kind: 'run', formation: PISTOL_ACE,
    backs: { RB: 'izDeep' }, block: 'run', scheme: { run: 'gap' }, read: 'handoff', flip: 'boundary', drop: 0.8,
    tags: tags('gap', 'duo', 'lightBox'),
    tip: 'Double teams at the point, two tight ends. Downhill; read the MIKE.',
  },
  {
    id: 'ace-counter', name: 'Ace Wing Counter', kind: 'run', formation: ACE_WING,
    backs: { RB: 'power' }, block: 'run',
    scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'kick' }, { who: 'LT', job: 'lead' }] },
    read: 'handoff', flip: 'boundary', drop: 2.2,
    tags: tags('gap', 'counter', 'lightBox'),
    tip: 'Counter from under center: the guard and tackle pull across, follow them.',
  },
  {
    id: 'strong-i-power', name: 'Strong I Power', kind: 'run', formation: STRONG_I,
    backs: { SL: 'kickOut', RB: 'power' }, block: 'run', scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'lead' }] },
    read: 'handoff', flip: 'boundary', drop: 2.2,
    tags: tags('gap', 'power', 'lightBox'),
    tip: 'The offset FB kicks out the end, the guard leads up. Downhill.',
  },
  {
    id: 'strong-i-toss', name: 'Strong I Toss', kind: 'run', formation: STRONG_I,
    backs: { SL: 'leadWide', RB: 'toss' }, block: 'run', scheme: { run: 'stretch' }, read: 'pitch',
    flip: 'field', drop: 1,
    tags: tags('perimeter', 'toss', 'heavyBox'),
    tip: 'R-click right away to pitch. The FB is already on the edge: follow him.',
  },
  {
    id: 'heavy-iso', name: 'Heavy Iso', kind: 'run', formation: HEAVY_I,
    backs: { SL: 'lead', RB: 'iso' }, block: 'run', scheme: { run: 'gap' }, read: 'handoff', short: true,
    flip: 'boundary', drop: 1.2,
    tags: tags('gap', 'iso', 'lightBox'),
    tip: 'Two tight ends and a fullback. Short yardage: follow the FB into the hole.',
  },
  {
    id: 'heavy-power', name: 'Heavy Power', kind: 'run', formation: HEAVY_I,
    backs: { SL: 'kickOut', RB: 'power' }, block: 'run', scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'lead' }] },
    read: 'handoff', short: true, flip: 'boundary', drop: 2.2,
    tags: tags('gap', 'power', 'lightBox'),
    tip: 'Goal line power: the FB kicks out, the guard leads. Get a yard.',
  },
  {
    id: 'ace-pa-dig', name: 'Ace PA Dig', kind: 'pa', formation: ACE,
    strong: 'pa-dig', weak: 'go-flat', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('pa', 'pa-dig', 'cover3', 'quarters'),
    tip: 'Sell the zone; the TE post holds the safety and Z digs behind the backers.',
  },
  {
    id: 'strong-i-cross', name: 'Strong I Deep Over', kind: 'pa', formation: STRONG_I,
    strong: 'cross-go', weak: 'post', backs: { SL: 'flat', RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('pa', 'deep-cross', 'cover3', 'cover1'),
    tip: 'Hard fake; the TE crosses deep under the Z go. FB in the flat to check it.',
  },
  {
    id: 'y-leak', name: 'Boot Y-Leak', kind: 'pa', formation: ACE_WING,
    strong: 'go-leak', weak: 'corner-flat', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'boundary', drop: 1.5, dropY: -7,
    tags: tags('boot', 'y-leak', 'cover3', 'man'),
    tip: 'Boot away; the TE blocks, then leaks back across behind the flow.',
  },
  {
    id: 'wing-boot', name: 'Wing Boot Flood', kind: 'pa', formation: GUN_WING,
    strong: 'post-drag', weak: 'go-out', backs: { RB: 'flat' },
    block: 'pass', read: 'none', flip: 'boundary', drop: 1.5, dropY: -7,
    tags: tags('boot', 'boot-flood', 'cover3'),
    tip: 'Boot to the twins side: go, out, the RB in the flat, the wing drags across.',
  },
  {
    id: 'zone-keeper', name: 'Naked Keeper', kind: 'pa', formation: ACE,
    strong: 'post-drag', weak: 'corner-flat', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'boundary', drop: 1.5, dropY: -8,
    tags: tags('boot', 'keeper', 'cover3', 'man'),
    tip: 'Naked boot: nobody blocks the edge. He bites on the fake? Run it.',
  },
  {
    id: 'heavy-max', name: 'Heavy Max Shot', kind: 'pa', formation: HEAVY_I,
    strong: 'go', weak: 'post', backs: { SL: 'block', RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'max-shot', 'cover1', 'zero'),
    tip: 'Eight-man protection off a run look: X post, the TE up the seam.',
  },
  {
    id: 'ace-out-up', name: 'Ace Out and Up', kind: 'pa', formation: ACE,
    strong: 'out-up-seam', weak: 'post', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'out-and-up', 'cover1', 'man'),
    tip: 'Play action shot: Z sells the out and goes. The TE seam holds the safety.',
  },
  {
    id: 'slip-screen', name: 'TE Slip Screen', kind: 'pass', formation: ACE,
    strong: 'slip', weak: 'go', backs: { RB: 'block' },
    block: 'pass', screen: true, read: 'none', flip: 'field', drop: 1.5,
    tags: tags('screen', 'slip-screen', 'blitz', 'man'),
    tip: 'The TE blocks, then slips out behind the line. Let them rush past him.',
  },
  {
    id: 'sb-quick', name: 'Singleback Quick', kind: 'pass', formation: SINGLEBACK,
    strong: 'slant-flat', weak: 'fade-out', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1,
    tags: tags('quick', 'fade-out', 'cover2', 'man'),
    tip: 'Three-step from under center: fade-out to the twins, slant-flat to the TE.',
  },
  {
    id: 'ace-hitches', name: 'Ace Hitches', kind: 'pass', formation: ACE,
    strong: 'double-hitch', weak: 'double-hitch', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1,
    tags: tags('quick', 'double-hitch', 'cover3', 'quarters'),
    tip: 'Base D off the ball? Four hitches at 6 from two tight ends.',
  },
];

/**
 * Batch 7 (docs/PLAYBOOKS.md): the Air Raid, Spread Option and Power books' own plays. Each is a concept
 * the film room already measures, in a new formation or personnel group, so its row has a sibling to read
 * against. Plays on a mechanic with a known bias (the deep ball, PA against two-high, the draw, Iso/Power,
 * Trap, Power Read, QB Power) aren't copied here: the books reuse the existing ones.
 */
const BATCH_7: PlayDef[] = [
  // ---------------------------------------------------------------- Air Raid
  {
    id: 'spread-mesh', name: 'Spread Mesh', kind: 'pass', formation: GUN_SPREAD,
    strong: 'mesh', weak: 'mesh', backs: { RB: 'swing' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1.5,
    tags: tags('dropback', 'mesh', 'man', 'cover1'),
    tip: 'The slots drag under each other, corners over the top. Rubs man coverage.',
  },
  {
    id: 'spread-y-cross', name: 'Spread Y-Cross', kind: 'pass', formation: GUN_SPREAD,
    strong: 'cross-go', weak: 'curl-flat', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'y-cross', 'cover3', 'cover1'),
    tip: 'Four wide: Y crosses at 12 under the Z go. Read it high to low.',
  },
  {
    id: 'spread-smash', name: 'Spread Smash', kind: 'pass', formation: GUN_SPREAD,
    strong: 'smash', weak: 'smash', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('dropback', 'smash', 'cover2'),
    tip: 'Hitch and corner both sides. Corner squats on the hitch? Throw over him.',
  },
  {
    id: 'spread-mills', name: 'Spread Mills', kind: 'pass', formation: GUN_SPREAD,
    strong: 'mills', weak: 'double-slant', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'mills', 'quarters', 'cover2'),
    tip: 'Post over the dig. The safety jumps the dig? The post is behind him.',
  },
  {
    id: 'spread-texas', name: 'Spread Texas', kind: 'pass', formation: GUN_SPREAD,
    strong: 'post-curl', weak: 'double-slant', backs: { RB: 'angle' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('dropback', 'texas', 'man', 'cover1'),
    tip: 'The RB angles out, then back inside. The dime backer on him loses.',
  },
  {
    id: 'spread-outs', name: 'Spread Quick Outs', kind: 'pass', formation: GUN_SPREAD,
    strong: 'double-out', weak: 'double-out', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1,
    tags: tags('quick', 'outs', 'cover3'),
    tip: 'Four quick outs. Off coverage gives them; get out of bounds late.',
  },
  {
    id: 'spread-bubble', name: 'Spread Bubble', kind: 'pass', formation: GUN_SPREAD,
    strong: 'bubble', weak: 'go', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 0.5,
    tags: tags('screen', 'bubble', 'heavyBox', 'cover3'),
    tip: 'The slot bubbles behind Z. Throw it now if they are short outside.',
  },
  {
    id: 'trips4-y-corner', name: 'Trips Y-Corner', kind: 'pass', formation: GUN_TRIPS_4W,
    strong: 'y-corner', weak: 'hitch', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'field', drop: 2,
    tags: tags('dropback', 'y-corner', 'cover3', 'cover2'),
    tip: 'Z clears, the slot arrows to the flat, Y runs the corner over it.',
  },
  {
    id: 'trips4-stick', name: 'Trips Y-Stick', kind: 'pass', formation: GUN_TRIPS_4W,
    strong: 'stick', weak: 'slant', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 1,
    tags: tags('quick', 'stick', 'cover3', 'quarters'),
    tip: 'Four wide stick: the flat defender takes the flat? Throw the stick.',
  },
  {
    id: 'trips4-sail', name: 'Trips Sail', kind: 'pass', formation: GUN_TRIPS_4W,
    strong: 'flood', weak: 'curl', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 2.5,
    tags: tags('dropback', 'flood', 'cover3'),
    tip: 'Three levels to the field from four wide: go, sail, flat. Read the corner.',
  },

  // ---------------------------------------------------------------- Spread Option
  {
    id: 'split-zone-read', name: 'Split Zone Read', kind: 'run', formation: GUN_SPLIT,
    backs: { RB: 'iz', SL: 'lead' }, block: 'run', read: 'zoneRead', flip: 'fixed', drop: 0.5,
    tags: tags('read', 'zone-read', 'man'),
    tip: 'The H leads the give. The end crashes? Keep it the other way.',
  },
  {
    id: 'split-iz', name: 'Split Zone Lead', kind: 'run', formation: GUN_SPLIT,
    backs: { RB: 'iz', SL: 'lead' }, block: 'run', read: 'handoff', flip: 'fixed', drop: 0.5,
    tags: tags('insideZone', 'inside-zone', 'lightBox'),
    tip: 'Inside zone with the H leading on the backer. Follow him into the B gap.',
  },
  {
    id: 'split-counter', name: 'Split Counter', kind: 'run', formation: GUN_SPLIT,
    backs: { RB: 'counter', SL: 'kickOut' }, block: 'run',
    scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'lead' }] },
    read: 'handoff', flip: 'boundary', drop: 0.5,
    tags: tags('gap', 'counter', 'lightBox'),
    tip: 'Jab away; the H kicks out the end, the guard leads. Follow them.',
  },
  {
    id: 'split-bubble', name: 'Split Bubble', kind: 'pass', formation: GUN_SPLIT,
    strong: 'bubble', weak: 'go', backs: { RB: 'block', SL: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 0.5,
    tags: tags('screen', 'bubble', 'heavyBox', 'cover3'),
    tip: 'Two backs pull the box in; the slot bubbles outside. Throw it now.',
  },
  {
    id: 'split-post-wheel', name: 'Split Post Wheel', kind: 'pass', formation: GUN_SPLIT,
    strong: 'go-post', weak: 'go', backs: { RB: 'block', SL: 'wheel' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('shot', 'post-wheel', 'man'),
    tip: 'The H wheels up the sideline under the go and post. A backer loses.',
  },
  {
    id: 'pistol-zone-read', name: 'Pistol Zone Read', kind: 'run', formation: PISTOL,
    backs: { RB: 'izDeep' }, block: 'run', read: 'zoneRead', flip: 'fixed', drop: 0.8,
    tags: tags('read', 'zone-read', 'man'),
    tip: 'Downhill mesh from the pistol. R-click to give, or keep it off the end.',
  },
  {
    id: 'trey-zone-read', name: 'Trey Zone Read', kind: 'run', formation: GUN_TREY,
    backs: { RB: 'iz' }, block: 'run', read: 'zoneRead', flip: 'field', drop: 0.5,
    tags: tags('read', 'zone-read', 'man'),
    tip: 'Zone to the trey side, read the backside end. R-click to give.',
  },
  {
    id: 'wing-zone-read', name: 'Wing Zone Read', kind: 'run', formation: GUN_WING,
    strong: 'slice', backs: { RB: 'iz' }, block: 'run', read: 'zoneRead', flip: 'fixed', drop: 0.5,
    tags: tags('read', 'zone-read', 'man'),
    tip: 'The wing bluffs the end and blocks the next man. Keep it behind him.',
  },

  // ---------------------------------------------------------------- Power
  {
    id: 'weak-i-duo', name: 'Weak I Duo', kind: 'run', formation: WEAK_I,
    backs: { RB: 'iso' }, block: 'run', scheme: { run: 'gap' }, read: 'handoff', flip: 'boundary', drop: 1.2,
    tags: tags('gap', 'duo', 'lightBox'),
    tip: 'Two double teams, the FB stays home on the backside. Read the MIKE.',
  },
  {
    id: 'weak-i-pa-cross', name: 'Weak I PA Cross', kind: 'pa', formation: WEAK_I,
    strong: 'post-cross', weak: 'go', backs: { SL: 'flat', RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('pa', 'deep-cross', 'cover3', 'cover1'),
    tip: 'Sell the power; the TE crosses deep under the Z post. FB in the flat.',
  },
  {
    id: 'i-smash', name: 'I-Form Smash', kind: 'pass', formation: I_FORM,
    strong: 'smash', weak: 'go', backs: { SL: 'flat', RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'smash', 'cover2'),
    tip: 'Base D, two backs: Z hitch, the TE corner over it, the FB in the flat.',
  },
  {
    id: 'wing-duo', name: 'Wing Duo', kind: 'run', formation: HEAVY_WING,
    backs: { RB: 'iso' }, block: 'run', scheme: { run: 'gap' }, read: 'handoff', flip: 'boundary', drop: 1.2,
    tags: tags('gap', 'duo', 'lightBox'),
    tip: 'Doubles at the point with the wing and the TE. Hit it downhill.',
  },
  {
    id: 'wing-pa-cross', name: 'Wing PA Cross', kind: 'pa', formation: HEAVY_WING,
    strong: 'cross-corner', weak: 'go', backs: { SL: 'flat', RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('pa', 'deep-cross', 'cover3', 'cover1'),
    tip: 'Heavy run look: the wing crosses deep, the TE runs the corner.',
  },
];

/**
 * Batch 8 (docs/PLAYBOOKS.md): deeper passing, RPO and play action across the five books. New concepts
 * (Levels, Hank, Scissors, Double Posts, Switch Verts, Sluggo, Stick Nod, Yankee, Bubble Go, the Now and Out
 * RPOs) in formations the books already use, and existing concepts in books that lacked them.
 */
const BATCH_8: PlayDef[] = [
  // ---------------------------------------------------------------- dropback
  {
    id: 'levels', name: 'Levels', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'go', weak: 'levels', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('dropback', 'levels', 'cover3', 'cover2'),
    tip: 'Dig at 12 over an in at 5. Read the hook backer: he sinks, throw under.',
  },
  {
    id: 'spread-levels', name: 'Spread Levels', kind: 'pass', formation: GUN_SPREAD,
    strong: 'levels', weak: 'double-hitch', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2,
    tags: tags('dropback', 'levels', 'cover3', 'cover2'),
    tip: 'Levels to the slot side, hitches backside with the back under them.',
  },
  {
    id: 'trey-levels', name: 'Trey Levels', kind: 'pass', formation: GUN_TREY,
    strong: 'levels', weak: 'go', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'field', drop: 2,
    tags: tags('dropback', 'levels', 'cover3', 'cover2'),
    tip: 'Z digs at 12, the slot runs the in under him. The TE stays in.',
  },
  {
    id: 'ace-levels', name: 'Ace Levels', kind: 'pass', formation: ACE,
    strong: 'levels', weak: 'go', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'levels', 'cover3', 'cover2'),
    tip: 'From under center: Z digs, the TE runs the in under him.',
  },
  {
    id: 'trips4-hank', name: 'Trips 4-Wide Hank', kind: 'pass', formation: GUN_TRIPS_4W,
    strong: 'hank', weak: 'curl', backs: { RB: 'swing' },
    block: 'pass', read: 'none', flip: 'field', drop: 2,
    tags: tags('dropback', 'hank', 'cover3', 'quarters'),
    tip: 'Four curls and the flat from four wide. Throw it as he turns.',
  },
  {
    id: 'i-hank', name: 'Strong I Hank', kind: 'pass', formation: STRONG_I,
    strong: 'hank', weak: 'curl', backs: { SL: 'flat', RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'hank', 'cover3', 'quarters'),
    tip: 'Z and the TE curl, X curls backside, the FB runs the flat.',
  },
  {
    id: 'scissors', name: 'Scissors', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'hitch', weak: 'scissors', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'scissors', 'quarters', 'cover2'),
    tip: 'X posts over the slot corner. The safety takes the post? Throw the corner.',
  },
  {
    id: 'bunch-scissors', name: 'Bunch Scissors', kind: 'pass', formation: GUN_BUNCH,
    strong: 'scissors', weak: 'slant', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 2.5,
    tags: tags('dropback', 'scissors', 'quarters', 'cover2'),
    tip: 'From the bunch: Z post, the slot corner under it, the TE in the flat.',
  },
  {
    id: 'sb-scissors', name: 'Singleback Scissors', kind: 'pass', formation: SINGLEBACK,
    strong: 'hitch', weak: 'scissors', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'scissors', 'quarters', 'cover2'),
    tip: 'Under center: X posts, the slot runs the corner under him.',
  },
  {
    id: 'strong-i-scissors', name: 'Strong I Scissors', kind: 'pass', formation: STRONG_I,
    strong: 'scissors', weak: 'curl', backs: { SL: 'flat', RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('dropback', 'scissors', 'quarters', 'cover2'),
    tip: 'Z posts, the TE runs the corner under him, the FB in the flat.',
  },
  {
    id: 'i-outs', name: 'I-Form Quick Outs', kind: 'pass', formation: I_FORM,
    strong: 'double-out', weak: 'hitch', backs: { SL: 'flat', RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1,
    tags: tags('quick', 'outs', 'cover3'),
    tip: 'Three-step from the I: Z and the TE run quick outs, X hitches.',
  },

  // ---------------------------------------------------------------- shots
  {
    id: 'switch-verts', name: 'Switch Verts', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'curl', weak: 'switch-verts', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'switch-verts', 'cover3', 'man'),
    tip: 'X takes the seam, the slot wheels outside him. Man on the slot? Wheel.',
  },
  {
    id: 'spread-switch', name: 'Spread Switch', kind: 'pass', formation: GUN_SPREAD,
    strong: 'switch-verts', weak: 'switch-verts', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'switch-verts', 'cover3', 'man'),
    tip: 'Switch both sides: four verticals that cross. Hit the wheel on a backer.',
  },
  {
    id: 'spread-double-posts', name: 'Spread Double Posts', kind: 'pass', formation: GUN_SPREAD,
    strong: 'double-posts', weak: 'curl-flat', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'double-posts', 'quarters', 'cover3'),
    tip: 'Post over a skinny post. Two-high sits? Split them. One high? Pick a side.',
  },
  {
    id: 'ace-double-posts', name: 'Ace Double Posts', kind: 'pa', formation: ACE,
    strong: 'double-posts', weak: 'go', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'double-posts', 'quarters', 'cover3'),
    tip: 'Sell the run: Z posts, the TE skinny posts under him. Seven block.',
  },
  {
    id: 'spread-sluggo', name: 'Spread Sluggo', kind: 'pass', formation: GUN_SPREAD,
    strong: 'sluggo-seam', weak: 'double-hitch', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'sluggo', 'cover3', 'press'),
    tip: 'Sell the slant, then go. The corner jumps it? He is behind you.',
  },
  {
    id: 'i-sluggo', name: 'I-Form Sluggo', kind: 'pa', formation: I_FORM,
    strong: 'sluggo-seam', weak: 'hitch', backs: { SL: 'block', RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'sluggo', 'cover3', 'press'),
    tip: 'Fake the power, Z sells the slant and goes. The TE seam holds the safety.',
  },
  {
    id: 'trips4-stick-nod', name: 'Trips Stick Nod', kind: 'pass', formation: GUN_TRIPS_4W,
    strong: 'stick-nod', weak: 'slant', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 2.5,
    tags: tags('shot', 'stick-nod', 'cover2', 'blitz'),
    tip: 'Looks like Y-Stick. The backer jumps the stick? It turns up the seam.',
  },
  {
    id: 'strong-i-stick-nod', name: 'Strong I Stick Nod', kind: 'pa', formation: STRONG_I,
    strong: 'stick-nod', weak: 'curl', backs: { SL: 'flat', RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('shot', 'stick-nod', 'cover2', 'blitz'),
    tip: 'Fake the run: Z comes back, the TE sits at 6, then goes up the seam.',
  },
  {
    id: 'spread-bubble-go', name: 'Spread Bubble Go', kind: 'pass', formation: GUN_SPREAD,
    strong: 'bubble-go', weak: 'double-hitch', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 2.5,
    tags: tags('shot', 'bubble-go', 'cover3', 'cover1'),
    tip: 'Trick: the slot fakes the bubble and goes. The apex comes up? Over him.',
  },
  {
    id: 'trips-bubble-go', name: 'Trips Bubble Go', kind: 'pass', formation: GUN_TRIPS,
    strong: 'bubble-go', weak: 'hitch', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'field', drop: 2.5,
    tags: tags('shot', 'bubble-go', 'cover3', 'cover1'),
    tip: 'Trick: after the bubbles, the slot fakes it and goes up the field.',
  },

  // ---------------------------------------------------------------- play action: Yankee
  {
    id: 'pistol-yankee', name: 'Pistol Yankee', kind: 'pa', formation: PISTOL,
    strong: 'over', weak: 'post-flat', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 2.5,
    tags: tags('pa', 'yankee', 'cover3', 'cover1'),
    tip: 'X post, Z deep over, the slot in the flat to hold the flat defender.',
  },
  {
    id: 'i-yankee', name: 'I-Form Yankee', kind: 'pa', formation: I_FORM,
    strong: 'over', weak: 'post', backs: { SL: 'block', RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('pa', 'yankee', 'cover3', 'cover1'),
    tip: 'Hard fake, eight block: X post, Z deep over. The safety bites? Post.',
  },
  {
    id: 'ace-yankee', name: 'Ace Yankee', kind: 'pa', formation: ACE,
    strong: 'over', weak: 'post', backs: { RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('pa', 'yankee', 'cover3', 'cover1'),
    tip: 'Two tight ends stay in: X post, Z deep over behind the backers.',
  },
  {
    id: 'heavy-yankee', name: 'Heavy Yankee', kind: 'pa', formation: HEAVY_I,
    strong: 'over', weak: 'post', backs: { SL: 'block', RB: 'paFake' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 3,
    tags: tags('pa', 'yankee', 'cover3', 'cover1'),
    tip: 'Goal-line look: the TE sneaks out on the deep over, X posts.',
  },

  // ---------------------------------------------------------------- RPOs
  {
    id: 'rpo-now', name: 'RPO Now', kind: 'pa', formation: GUN_DOUBLES,
    weak: 'hitch', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-now', 'heavyBox', 'cover3'),
    tip: 'Zone; X hitches at 6. The corner plays off? Pull it and throw it now.',
  },
  {
    id: 'spread-rpo-now', name: 'Spread RPO Now', kind: 'pa', formation: GUN_SPREAD,
    weak: 'hitch', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-now', 'heavyBox', 'cover3'),
    tip: 'Four wide, five in the box. X hitches; the corner bails? Throw it.',
  },
  {
    id: 'trips-rpo-out', name: 'Trips RPO Out', kind: 'pa', formation: GUN_TRIPS,
    strong: 'out', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-out', 'heavyBox', 'cover3'),
    tip: 'Zone away from trips; Z runs the quick out. Off corner? Pull and throw.',
  },
  {
    id: 'duo-arrow', name: 'Duo Arrow RPO', kind: 'pa', formation: GUN_TREY,
    strong: 'arrow', backs: { RB: 'iz' }, block: 'run', scheme: { run: 'gap' }, read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-arrow', 'heavyBox', 'cover3'),
    tip: 'Duo with the slot arrowing to the flat. The apex fits the run? Throw it.',
  },
  {
    id: 'counter-bubble', name: 'Counter Bubble', kind: 'pa', formation: GUN_TRIPS,
    strong: 'bubble', backs: { RB: 'counter' }, block: 'run',
    scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'kick' }, { who: 'LT', job: 'lead' }] },
    read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-bubble', 'heavyBox'),
    tip: 'Counter to trips with the bubble outside. They fill fast? Throw the bubble.',
  },
  {
    id: 'split-arrow', name: 'Split Zone Arrow', kind: 'pa', formation: GUN_SPLIT,
    strong: 'arrow', backs: { RB: 'iz', SL: 'lead' }, block: 'run', read: 'rpo', flip: 'fixed', drop: 0.5,
    tags: tags('rpo', 'rpo-arrow', 'heavyBox', 'cover3'),
    tip: 'Zone with the H leading; the slot arrows to the flat behind the apex.',
  },
  {
    id: 'split-now', name: 'Split RPO Now', kind: 'pa', formation: GUN_SPLIT,
    weak: 'hitch', backs: { RB: 'iz', SL: 'lead' }, block: 'run', read: 'rpo', flip: 'fixed', drop: 0.5,
    tags: tags('rpo', 'rpo-now', 'heavyBox', 'cover3'),
    tip: 'Two backs pull the box in. X hitches backside: throw it if he is off.',
  },
  // ---------------------------------------------------------------- option routes
  {
    id: 'trips4-y-option', name: 'Trips Y-Option', kind: 'pass', formation: GUN_TRIPS_4W,
    strong: 'y-option', weak: 'hitch', backs: { RB: 'swing' },
    block: 'pass', read: 'none', flip: 'field', drop: 1.5,
    tags: tags('dropback', 'y-option', 'man', 'cover3'),
    tip: 'Y reads the man over him: breaks away in man, sits in the hole in zone.',
  },
  {
    id: 'trips-y-option', name: 'Y-Option', kind: 'pass', formation: GUN_TRIPS,
    strong: 'y-option', weak: 'curl', backs: { RB: 'checkFlat' },
    block: 'pass', read: 'none', flip: 'field', drop: 1.5,
    tags: tags('dropback', 'y-option', 'man', 'cover3'),
    tip: 'The slot widens to the flat; the TE works the backer: in, out, or sit.',
  },
  {
    id: 'choice', name: 'Slot Choice', kind: 'pass', formation: GUN_DOUBLES,
    strong: 'hitch', weak: 'choice', backs: { RB: 'swing' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1.5,
    tags: tags('dropback', 'y-option', 'man', 'cover3'),
    tip: 'X clears; the slot runs the option. Throw it as he breaks.',
  },
  {
    id: 'spread-choice', name: 'Spread Choice', kind: 'pass', formation: GUN_SPREAD,
    strong: 'choice', weak: 'choice', backs: { RB: 'block' },
    block: 'pass', read: 'none', flip: 'fixed', drop: 1.5,
    tags: tags('dropback', 'y-option', 'man', 'cover3'),
    tip: 'Both slots run the option under two goes. Pick the better leverage.',
  },
  {
    id: 'rpo-bender', name: 'RPO Bender', kind: 'pa', formation: GUN_TREY,
    strong: 'bender', backs: { RB: 'iz' }, block: 'run', read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-bender', 'heavyBox', 'quarters', 'cover2'),
    tip: 'Zone; the slot bends into the open middle against two high. Pull it.',
  },
  // ---------------------------------------------------------------- jet motion
  {
    id: 'jet-sweep', name: 'Jet Sweep', kind: 'run', formation: GUN_DOUBLES,
    weak: 'jet', backs: { RB: 'leadWide' }, motion: { who: 'SL' }, carrier: 'SL',
    block: 'run', scheme: { run: 'pin' }, read: 'pitch', flip: 'field', drop: 0.5,
    tags: tags('perimeter', 'jet-sweep', 'heavyBox'),
    tip: 'Jet motion: snap it as the slot gets there. Beat them to the edge.',
  },
  {
    id: 'sb-jet-sweep', name: 'Singleback Jet Sweep', kind: 'run', formation: SINGLEBACK,
    weak: 'jet', backs: { RB: 'leadWide' }, motion: { who: 'SL' }, carrier: 'SL',
    block: 'run', scheme: { run: 'pin' }, read: 'pitch', flip: 'field', drop: 0.5,
    tags: tags('perimeter', 'jet-sweep', 'heavyBox'),
    tip: 'Jet from under center: hand it to the slot at full speed. The back leads.',
  },
  {
    id: 'trips-jet-iz', name: 'Trips Jet Fake Zone', kind: 'run', formation: GUN_TRIPS,
    strong: 'jet-fake', backs: { RB: 'iz' }, motion: { who: 'SL' },
    block: 'run', read: 'handoff', flip: 'field', drop: 0.5,
    tags: tags('insideZone', 'inside-zone', 'lightBox'),
    tip: 'The slot jets across and the flow goes with him. Inside zone back to trips.',
  },
  {
    id: 'jet-pa-post', name: 'Jet Fake PA Post', kind: 'pa', formation: GUN_DOUBLES,
    strong: 'post', weak: 'jet-go', backs: { RB: 'paFake' }, motion: { who: 'SL' },
    block: 'pass', read: 'none', flip: 'field', drop: 2,
    tags: tags('pa', 'pa-post', 'cover1', 'cover3'),
    tip: 'Jet and zone fake: backers fly. Z posts behind them, the jet in the flat.',
  },
  {
    id: 'jet-rpo', name: 'Jet RPO', kind: 'pa', formation: GUN_TRIPS,
    strong: 'jet-flat', backs: { RB: 'iz' }, motion: { who: 'SL' },
    block: 'run', read: 'rpo', flip: 'field', drop: 0.5,
    tags: tags('rpo', 'rpo-jet', 'heavyBox', 'cover3'),
    tip: 'Zone to trips; the jet runs to the far flat. Nobody on him? Pull, throw.',
  },
  // ---------------------------------------------------------------- wildcat
  {
    id: 'wildcat-power', name: 'Wildcat Power', kind: 'run', formation: WILDCAT, directSnap: true,
    backs: { RB: 'power', SL: 'kickOut' }, block: 'run', scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'lead' }] },
    read: 'handoff', short: true, flip: 'boundary', drop: 0,
    tags: tags('gap', 'power', 'lightBox'),
    tip: 'Direct snap to the back: the FB kicks out, the guard leads. QB is a decoy.',
  },
  {
    id: 'wildcat-counter', name: 'Wildcat Counter', kind: 'run', formation: WILDCAT, directSnap: true,
    backs: { RB: 'counter', SL: 'block' }, block: 'run',
    scheme: { run: 'gap', pulls: [{ who: 'LG', job: 'kick' }, { who: 'LT', job: 'lead' }] },
    read: 'handoff', flip: 'boundary', drop: 0,
    tags: tags('gap', 'counter', 'lightBox'),
    tip: 'Direct snap: jab away, then follow the pullers back across.',
  },

  // ---------------------------------------------------------------- trick plays
  {
    id: 'flea-flicker', name: 'Flea Flicker', kind: 'pa', formation: GUN_DOUBLES,
    strong: 'go-post', weak: 'go-post', backs: { RB: 'fleaRun' },
    block: 'pass', read: 'flea', flip: 'fixed', drop: 3,
    tags: tags('shot', 'flea-flicker', 'cover3', 'cover1', 'heavyBox'),
    tip: 'Trick: hand off, he pitches it back. Safeties come up? Throw it over them.',
  },
  {
    id: 'sb-flea-flicker', name: 'Singleback Flea', kind: 'pa', formation: SINGLEBACK,
    strong: 'go-post', weak: 'go-post', backs: { RB: 'fleaRun' },
    block: 'pass', read: 'flea', flip: 'fixed', drop: 3,
    tags: tags('shot', 'flea-flicker', 'cover3', 'cover1', 'heavyBox'),
    tip: 'Trick from under center: the handoff, the pitch back, the deep ball.',
  },
  {
    id: 'i-flea-flicker', name: 'I-Form Flea Flicker', kind: 'pa', formation: I_FORM,
    strong: 'go-post', weak: 'post', backs: { SL: 'block', RB: 'fleaRun' },
    block: 'pass', read: 'flea', flip: 'fixed', drop: 3,
    tags: tags('shot', 'flea-flicker', 'cover3', 'cover1', 'heavyBox'),
    tip: 'Trick off the power look: the FB stays in, the back pitches it back.',
  },
  {
    id: 'i-iso-slant', name: 'I-Form Iso Slant', kind: 'pa', formation: I_FORM,
    weak: 'slant', backs: { SL: 'lead', RB: 'iso' }, block: 'run', scheme: { run: 'gap' }, read: 'rpo',
    flip: 'fixed', drop: 1.2,
    tags: tags('rpo', 'rpo-slant', 'heavyBox', 'cover3'),
    tip: 'Iso with X on a slant. The safety walks down? Pull it, throw the slant.',
  },
  {
    id: 'weak-i-glance', name: 'Weak I Glance RPO', kind: 'pa', formation: WEAK_I,
    weak: 'glance', backs: { SL: 'lead', RB: 'iso' }, block: 'run', scheme: { run: 'gap' }, read: 'rpo',
    flip: 'fixed', drop: 1.2,
    tags: tags('rpo', 'rpo-glance', 'heavyBox', 'cover1'),
    tip: 'Downhill from the I; X glances behind the backers who fit the run.',
  },
];

export const LEGACY: readonly PlayDef[] = LEGACY_PLAYS;
/** Every play: the library the style books draw from (`data/offStyles.ts`). */
export const PLAYBOOK: PlayDef[] = [...LEGACY_PLAYS, ...BATCH_6, ...BATCH_7, ...BATCH_8];

export function playsOfKind(kind: PlayKind, book: readonly PlayDef[] = PLAYBOOK): PlayDef[] {
  return book.filter((p) => p.kind === kind);
}
