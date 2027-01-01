import type { RouteName } from './plays';

/** Receiver number on one side, counted from the sideline in (1 = widest). */
export type RecNum = 1 | 2 | 3;

export interface Concept {
  name: string;
  routes: Partial<Record<RecNum, RouteName>>;
}

/**
 * Route combos for one side of the formation. A play puts one on the strong
 * side and one on the weak side; receivers a concept doesn't reach block.
 * Routes are inside-relative, so a concept works from either side.
 */
export const CONCEPTS = {
  verts: { name: 'Verts', routes: { 1: 'go', 2: 'seam', 3: 'seam' } },
  smash: { name: 'Smash', routes: { 1: 'hitch', 2: 'corner' } },
  'slant-flat': { name: 'Slant Flat', routes: { 1: 'slant', 2: 'flat' } },
  'slant-drag': { name: 'Slant Drag', routes: { 1: 'slant', 2: 'drag' } },
  mesh: { name: 'Mesh', routes: { 1: 'corner', 2: 'drag', 3: 'curl' } },
  dagger: { name: 'Dagger', routes: { 1: 'in', 2: 'seam', 3: 'flat' } },
  'curl-flat': { name: 'Curl Flat', routes: { 1: 'curl', 2: 'flat', 3: 'seam' } },
  'post-curl': { name: 'Post Curl', routes: { 1: 'post', 2: 'curl' } },
  'go-out': { name: 'Go Out', routes: { 1: 'go', 2: 'deepOut' } },
  'post-drag': { name: 'Post Drag', routes: { 1: 'post', 2: 'drag' } },
  'in-go': { name: 'Dig Go', routes: { 1: 'in', 2: 'go' } },
  'comeback-seam': { name: 'Comeback Seam', routes: { 1: 'comeback', 2: 'seam' } },
  bubble: { name: 'Bubble', routes: { 2: 'bubble' } },
  // Common NFL same-side pairs (analysis/out/concepts.md): #1/#2 by receiver number.
  'double-hitch': { name: 'Double Hitch', routes: { 1: 'hitch', 2: 'hitch' } },
  'double-slant': { name: 'Double Slant', routes: { 1: 'slant', 2: 'slant' } },
  'go-post': { name: 'Go Post', routes: { 1: 'go', 2: 'post' } },
  'go-hitch': { name: 'Go Hitch', routes: { 1: 'go', 2: 'hitch' } },
  'in-cross': { name: 'Dig Cross', routes: { 1: 'in', 2: 'cross', 3: 'hitch' } },
  // Standard concepts
  stick: { name: 'Stick', routes: { 1: 'go', 2: 'hitch', 3: 'flat' } },
  flood: { name: 'Flood', routes: { 1: 'go', 2: 'deepOut', 3: 'flat' } },
  drive: { name: 'Drive', routes: { 1: 'in', 2: 'drag' } },
  mills: { name: 'Mills', routes: { 1: 'in', 2: 'post' } },
  'cross-go': { name: 'Y-Cross', routes: { 1: 'go', 2: 'cross' } },
  'double-out': { name: 'Double Out', routes: { 1: 'quickOut', 2: 'speedOut', 3: 'seam' } },
  // Trips outs: #1 clears the corner deep, #2 and #3 run outs under him (the Cover 3 beater).
  'clear-outs': { name: 'Clear Outs', routes: { 1: 'go', 2: 'quickOut', 3: 'quickOut' } },
  'corner-out': { name: 'Corner Out', routes: { 1: 'corner', 2: 'quickOut' } },
  spacing: { name: 'Spacing', routes: { 1: 'slant', 2: 'hitch', 3: 'quickOut' } },
  // Screens: the receivers a screen doesn't reach stalk-block
  smoke: { name: 'Smoke', routes: { 1: 'smoke' } },
  tunnel: { name: 'Tunnel', routes: { 1: 'tunnel' } },
  // Play action from under center: crossers and corners (NFL I-Form / Singleback route mix)
  'post-cross': { name: 'Post Cross', routes: { 1: 'post', 2: 'cross' } },
  'cross-corner': { name: 'Cross Corner', routes: { 1: 'cross', 2: 'corner' } },
  'cross-drag': { name: 'Cross Drag', routes: { 1: 'cross', 2: 'drag' } },
  'go-corner': { name: 'Go Corner', routes: { 1: 'go', 2: 'corner' } },
  'corner-flat': { name: 'Corner Flat', routes: { 1: 'corner', 2: 'flat' } },
  snag: { name: 'Snag', routes: { 1: 'go', 2: 'corner', 3: 'hitch' } },
  // RPO tag: the #2 (TE) pops up the seam
  pop: { name: 'Pop', routes: { 2: 'seam' } },
  // Runs: the inline TE (#2) slices back across to kick out the backside end (split zone)
  slice: { name: 'Slice', routes: { 2: 'slice' } },
  // Runs: the inline TE (#2) arcs around the read end for the force player (power read)
  arc: { name: 'Arc', routes: { 2: 'arc' } },
  // Batch 6 (docs/PLAYBOOKS.md)
  'fade-out': { name: 'Fade Out', routes: { 1: 'fade', 2: 'quickOut' } },
  // Classic snag from a bunch: corner outside, snag on the point, flat inside.
  'snag-flat': { name: 'Snag Flat', routes: { 1: 'corner', 2: 'hitch', 3: 'flat' } },
  'whip-go': { name: 'Whip', routes: { 1: 'go', 2: 'whip', 3: 'drag' } },
  'out-up-seam': { name: 'Out-and-Up Seam', routes: { 1: 'outUp', 2: 'seam' } },
  'pa-dig': { name: 'PA Dig', routes: { 1: 'in', 2: 'post', 3: 'seam' } },
  'go-flat': { name: 'Go Flat', routes: { 1: 'go', 2: 'flat' } },
  'go-leak': { name: 'Go Leak', routes: { 1: 'go', 2: 'leak' } },
  // RPO tag: the slot's arrow to the flat
  arrow: { name: 'Arrow', routes: { 2: 'arrow' } },
  // Screen: the #2 (TE) slips out behind the line
  slip: { name: 'Slip', routes: { 2: 'slip' } },
  // Batch 7: the Air Raid's Y-Corner from trips: #1 clears, #2 arrows to the flat, #3 (Y) runs the corner over it.
  'y-corner': { name: 'Y-Corner', routes: { 1: 'go', 2: 'arrow', 3: 'corner' } },
  // Batch 8 (docs/PLAYBOOKS.md)
  // Levels: a dig at 12 over a 5-yd in: a high-low on the hook defender.
  levels: { name: 'Levels', routes: { 1: 'in', 2: 'shortIn' } },
  // Hank: curls outside and in, the flat underneath: sit down in the zone's holes.
  hank: { name: 'Hank', routes: { 1: 'curl', 2: 'curl', 3: 'flat' } },
  // Scissors: the outside post crosses the slot's corner: attacks a quarters safety's rules.
  scissors: { name: 'Scissors', routes: { 1: 'post', 2: 'corner', 3: 'flat' } },
  // Double posts: a post over a skinny post: two in the middle against one or two safeties.
  'double-posts': { name: 'Double Posts', routes: { 1: 'post', 2: 'glance' } },
  // Switch verticals: the outside man takes the seam, the slot wheels outside him: a rub on man.
  'switch-verts': { name: 'Switch Verts', routes: { 1: 'switch', 2: 'wheel' } },
  'sluggo-seam': { name: 'Sluggo Seam', routes: { 1: 'sluggo', 2: 'seam' } },
  'stick-nod': { name: 'Stick Nod', routes: { 1: 'comeback', 2: 'stickNod', 3: 'flat' } },
  // Yankee's deep over from the outside man; the rest of the side stays in to block.
  over: { name: 'Over', routes: { 1: 'cross' } },
  // Fake bubble go: the slot fakes the bubble and goes; #1 runs off the corner.
  'bubble-go': { name: 'Bubble Go', routes: { 1: 'go', 2: 'bubbleGo' } },
  // Y-Option: #1 and #2 clear, #3 (the Y) runs the option on the man over him.
  'y-option': { name: 'Y-Option', routes: { 1: 'go', 2: 'flat', 3: 'option' } },
  // Choice: the slot's option under the outside man's go.
  choice: { name: 'Choice', routes: { 1: 'go', 2: 'option' } },
  // RPO tag: the slot's bender.
  bender: { name: 'Bender', routes: { 2: 'bender' } },
  // Jet motion (`PlayDef.motion`): the #2 runs the jet, fakes it, or runs on into the far flat.
  jet: { name: 'Jet', routes: { 2: 'jet' } },
  'jet-fake': { name: 'Jet Fake', routes: { 2: 'jetFake' } },
  'jet-flat': { name: 'Jet Flat', routes: { 2: 'jetFlat' } },
  'jet-go': { name: 'Jet Go', routes: { 1: 'go', 2: 'jetFlat' } },
  // RPO tag: the outside man's quick out.
  out: { name: 'Out', routes: { 1: 'quickOut' } },
  // Backside solo tags
  fade: { name: 'Fade', routes: { 1: 'fade' } },
  go: { name: 'Go', routes: { 1: 'go' } },
  post: { name: 'Post', routes: { 1: 'post' } },
  'post-flat': { name: 'Post Flat', routes: { 1: 'post', 2: 'flat' } },
  curl: { name: 'Curl', routes: { 1: 'curl' } },
  drag: { name: 'Drag', routes: { 1: 'drag' } },
  slant: { name: 'Slant', routes: { 1: 'slant' } },
  hitch: { name: 'Hitch', routes: { 1: 'hitch' } },
  glance: { name: 'Glance', routes: { 1: 'glance' } },
  corner: { name: 'Corner', routes: { 1: 'corner' } },
} satisfies Record<string, Concept>;

export type ConceptId = keyof typeof CONCEPTS;
