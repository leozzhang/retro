# Playbook system

A play is **formation + a concept on each side + backfield jobs + read + blocking scheme**, plus its hand **tags** (family, concept, what it beats). Which plays a team can call is its OC's style book; see [PLAYBOOKS.md](PLAYBOOKS.md) for the books, the tags, the derived features and the book rules. It's plain data in `src/data/plays.ts` and `src/data/concepts.ts`. `resolvePlay` (`src/game/resolvePlay.ts`) turns it into a slot-by-slot layout for one snap. `Play` and the play-card diagrams both build from that layout, so the two always agree.

## Slots vs. cast
- **`OFF_SLOTS`** are the 11 positions on the field: `QB RB X Z SL TE` and the five linemen. Defensive calls key their man assignments on these slots.
- **A formation can sub a depth player into a slot** with `sub`. The depth players are `OFF_EXTRA`: FB, TE2 and WR4. For example, I-Form puts the FB in the SL slot. The defense adjusts to that (see below).
- **Depth players are generated after everyone else,** so adding them didn't change any existing player's ratings.
- **Personnel is derived, not stored.** `personnelOf` counts the backs and tight ends in the cast and returns, for example, `11`, `12`, `21` or `10`.

## Defense vs. personnel
`matchDefense` (`src/game/matchups.ts`) sets the defense for each snap.
- **Package from personnel** (`packageFor` in `data/defenses.ts`):

  | Offense | Package | Sub |
  | --- | --- | --- |
  | 3+ backs and TEs (21, 12, 22) | base | SAM backer for the nickel |
  | 11, 20 | nickel | none |
  | 10 | dime | DIME back for the MIKE |

  `DEF_EXTRA` (SAM, DIME) are generated last, so no existing ratings changed.
- **Cover classes:** `resolvePlay` tags every skill slot by where it lines up. A side's #1 receiver is `wide`, other detached receivers are `slot`, attached ends are `inline`, and backs are `back`.
- **Matchups:** calls are still written against 11 personnel (CB1 on X, NB on SL, and so on).
  - A man defender keeps his called target if that player lines up where the call expects. So every 11-personnel play keeps its call exactly.
  - Otherwise he takes the nearest uncovered player of the class the call meant. If none is left, he works down his role's list: DBs go slot, wide, inline, back; safeties go slot, inline, back, wide; backers go back, inline, slot, wide.
  - Anyone with nobody left to cover plays the hole as a robber.
  - Result: in I-Form the SAM covers the FB. In Ace he takes TE2. In Empty the dime takes a slot receiver and the WILL follows the split-out back.

## Receiver numbering
- **Backs:** players lined up at `dx ≤ BACKFIELD_DX` (-2.5).
- **Receivers:** every other skill slot. They're split by side and numbered #1, #2, #3 from the sideline in. Numbering is measured at a mid-field ball.
- **Alignment modes:** `rel` is a fixed offset from the ball (line, inline TE, backs). `split` is for receivers: `y` is the split at a mid-field ball, and on a hash it scales with the width of that side, so splits squeeze into the boundary and spread to the field. Both scale evenly per side, so numbering holds on any hash. `alignY` in `resolvePlay.ts` turns either one into a world y.
- **The strong side** comes from `Formation.strong`, mirrored if the play flips.

## Concepts
- **A concept assigns routes by receiver number:** `smash` gives #1 a hitch and #2 a corner.
- **It covers as many receivers as the side has.** `verts` gives #3 a seam only in a 3x1 set.
- **Receivers no concept reaches, and backs with no `backs` job, block.**
- **`resolvePlay` throws** if a concept reaches nobody, or if `backs` names a slot that isn't in the backfield.

## Flip
- **Every play has a `flip` rule:**
  - `fixed`: never auto-mirror.
  - `field`: strong side to the wide side of the hash.
  - `boundary`: strong side to the short side.
- **Within 0.5 yd of the middle**, there's no field side, so `field` and `boundary` don't mirror.
- **The user's F toggle** on the play-call screen is XORed on top, and resets after the snap.
- **Mirroring:**
  - Every alignment's y becomes -y, and `dropY` changes sign.
  - Routes are defined relative to "inside", so they don't change.
  - A back lined up on the ball treats the strong side as inside, so run paths follow the TE.

## Reads and QB runs
- **`read`** says what the QB does after the snap: `none`, `handoff`, `pitch`, `zoneRead`, `option`, `rpo` or `flea` (the flea flicker, below).
- **`qbRun`** marks a designed QB carry. It turns off the handoff and leaves the play out of the RB run rows in `npm run balance`.
- **Code checks these fields, never a play id.**
- **What's wired up so far:** `zoneRead` and `option` are real reads, and the harness plays both. `qbRun` plays are run-phase carries the harness also runs. `rpo` is still only a tagged route; the harness measures the give.

## Zone read (backside key)
- **The read key** is the outermost DL on the backside, away from the hole. Run blocking leaves him alone: no snap assignment, no `pickRunTarget`, and no engagement before the handoff or keep.
- **At the snap he picks one** (`KEY_CRASH`, 50/50):
  - crash: chase the back down the line
  - stay home: squeeze a little and keep outside leverage on the QB
- **The QB rides the mesh.** Handoff reach stretches to `MESH_REACH` (3.2 yd), so the give stays a handoff. Once the back is carried out of reach without a give (or never got there by `MESH_TIME`), the QB keeps it.
- **On a keep,** the QB runs for the alley `KEEP_WIDTH` outside wherever the key is, starting with half speed from the ride. The back carries out his fake and blocks.
- **A key who guessed wrong is late:** a crash against a keep, or staying home against a give, adds `KEY_FOOLED` to his reaction.
- **`keyCrashing()`** is the visible cue: the key moving inside, not just upfield. The harness reads it at 0.55 s: give unless he's crashing.

## Run blocking (`src/sim/runBlocking.ts`)
`scheme.run` picks the line's rules. The default is `zone`. The assignment is made at the snap, relative to the play side (the hole against the ball):

| Scheme | Line rules | Used by |
| --- | --- | --- |
| `zone` | Take the man over you or in your playside gap. An uncovered lineman doubles a neighbour's man (playside first; each covered blocker takes one helper) and climbs to a backer at `COMBO_CLIMB` or as soon as the backer declares. The last uncovered lineman cuts off the backside end. | IZ, Split Zone, Zone Read, RPOs |
| `stretch` | Zone, but the reach blocks give up `REACH_PENALTY`, and combos climb early. | OZ, Toss, I-Form Stretch, Lead Toss, Speed Option |
| `pin` | The linemen who stay pin the man over or playside of them (zone rules, no reach penalty, early climbs); the pullers get around them to the edge. | Pin-Pull |
| `gap` | Block down (the man over you or in your inside gap), doubles at the point of attack. With a puller, the backside tackle **hinges** to the puller's gap, takes whoever comes through, and works up after `HINGE_HOLD`. Down linemen far backside are left to chase. | Power, Power O, Counter, Duo, Iso, QB Power, Power Read |
| `trap` | Gap, but the first lineman playside of the center is left for the pulling guard (`pullTarget`). | Trap |
| `draw` | Pass pro for `DRAW_SET`, then run blocking. The second level reads it late. | Draw, Empty QB Draw |

**Engagements on runs** (`runEngagement`):
- **The roll:** each block rolls its outcome at contact (`blockRoll`, `BLOCK_ROLL_SD`) on top of the ratings, `RUN_BLOCK_EDGE` and the double-team bonus.
- **Winning block:** drives the defender back and **washes** him away from the hole (`WASH_RATE`).
- **Losing block:** the defender works around it toward the ball and the pile moves back.
- **Leverage:** the blocker stays on the side he got (`blockDir`).
  - If he's between his man and the ball carrier (`LEVERAGE_DOT`), the defender's fight to get off the block slows (`RUN_CONTROL.nearLevered`) and his arm tackle is weaker (`ARM_LEVERED`). A block is a gradient: `Player.blockControl` wears from 1 toward 0 while he's winning, and his arm tackle grows as it does (`RUN_CONTROL`).
  - A back who runs past a defender's free shoulder lets him off the block fast.
- **Getting on the block:** assigned blockers engage their man from `RUN_ENGAGE`, lead their man's movement, and wall him off from the carrier after the handoff.
- **Assignments hold** through the whole run.

**Point-of-attack blocks** (pullers and lead backs; `assignRunBlocks`, `POA`):
- **A job and a man at the snap** (`Player.poa`, `poaJob`). Pullers get their job from `scheme.pulls`, lead backs from their route's `job`:
  - **kick** (`kick` pulls, `kickOut`, `slice`): the first man outside the last blocker who stays in on his side (the slice's is the backside one), at least `POA.kickOutside` outside him. That's the end man on the line if he's out there; a man head-up or inside is the line's (gap, down, backer), and the kick goes to the next man out, off the ball. He's reserved before the line assigns. With nobody out there, he turns up through the hole as a lead and takes whoever shows (no backer is held for him). Trap's kick is the trapped lineman.
  - **lead** (`lead` pulls, `lead`, `qbLead`): the playside backer nearest where he turns up, reserved before the line's combos pick who they climb to. A second lead takes the next backer.
  - **force** (`leadWide`, `arc`, and a `kick` pull on a `stretch` or `pin` scheme, where the line pins the end): the force or alley defender nobody has, outside the edge.
- **The edge:** `POA.edge` outside the outermost lineman who stays in. On a perimeter play (an outside scheme, or a back on `sweep`, `toss`, `pitchPath`, `stretch` or `oz`) leads and force blocks turn up there; otherwise a lead turns up at the hole.
- **Pulling:** flat and tight behind the line to his turn-up point (a kick-out: just inside his man, to hit his inside shoulder), gathering early by how far his sideways speed carries him. He turns up early if his man comes to him (`POA.meet`). He doesn't stop to block anyone on the way but his man, and a lead takes a free defender who crosses his path closer to the ball than his man (`LEAD_PICKUP`).
- **Lead backs** run their path as the approach and leave it for their man once he's within `POA.attack` or closer than the next waypoint; a lead on a backer goes straight at him after his first step.
- **Getting there:** a point-of-attack blocker aims at the first spot on his man's line to the ball that he can reach first (`cutOff`), not at where his man will be.
- **Retargeting:** if his man goes down, is on someone else's block, or leaves the play (`POA.lost`), he takes the most dangerous free defender near the ball. With nobody at all he goes up through the hole (the edge) for whoever shows.
- **RUN ASSIST** draws a dotted line from each one still on his way to his man (FULL through the run, LIGHT until the handoff). The play cards draw each pull to where he turns up (`pullTurnLat`).
- **Mirroring:** pulls mirror with the play (LG ↔ RG).
- **Split Zone:** the Pistol TE slices back across (the `slice` concept) to kick out the backside end. **Power Read:** the TE arcs around the read end for the force (`arc`).
- **Lanes:** gap runs read `GAP_READ_W` around the hole, except a back on a perimeter path (Power Read's sweep), who reads wide.

**Defense:**
- Backers fit at `LB_FIT_DEPTH`.
- Defenders in the box slow down through traffic (`TRASH_*`).
- A man defender on a back still behind the line holds at `MAN_DEPTH`.
- Scrimmage pursuers lead the carrier by up to `PURSUIT_LEAD`; kick coverage keeps the old 1.2 s.

## Passing additions
- **Outlets end where they're drawn** (`RouteDef.outlet`):
  - **Which routes:** `flat`, `checkFlat`, `swing`, `bubble`, `arrow`, `whip`, `drag`, `angle`, the outs (`quickOut`, `speedOut`, `deepOut`), `shortIn`, `slant` and `jetFlat`.
  - **At the last point** he pulls up and works there: the off-schedule slide along his depth (`FREELANCE`, docs/PASSING.md). He no longer carries on along the last leg and turns up the sideline.
  - **His eyes:** unlike a settle route (curl, hitch), he looks from his `look` point the whole way, not only once he's turned around at the end.
  - **Still upfield:** the scramble drill can take him deeper, and routes built to go up (`wheel`, `outUp`, the seams) keep `cont`.
  - **Double Out** is #1 on the 6-yd quick out and #2 on the 3-yd `speedOut` to the numbers, under him. Both used to break at the same depth and meet.
- **Throws go to route runners:** a man on a run path (an RPO's back, the jet fake) isn't a target for the CPU QB, the film room's auto-QB or the replay autopilot. A blocker isn't the intended receiver of a ball landing near him.
- **Pulled RPOs keep the line home** (`Play.rpoPulled`, `RPO_LINE` in `sim/ai.ts`): once the back is past the QB without the ball and out of his reach, the linemen stop climbing `brake` yd short of `max` (2.5 yd; college's ineligible-downfield rule is 3) until the ball is thrown.
- **Delayed routes** (`RouteDef.delay`, `delayBlock`): the back sells pass (staying within `DELAY_SET_RANGE` of his spot), then runs `checkFlat`, `screen` or the draw path.
- **Screens** (`PlayDef.screen`): the line pass-sets for `SCREEN_SET`, lets its rushers go, then releases to block for the `screenTarget`. The screen target is whoever runs `smoke`, `tunnel`, `screen` or `bubble`.
- **Stalk blockers:** a receiver split wider than `STALK_SPLIT` who blocks stalks a DB. His man defender plays him instead of hug-rushing, and he stays out of the protection pool.

## Power read, option and QB runs
- **Zone read** (`read: 'zoneRead'`): see the zone read section above.
  - **`key: 'play'`** reads the playside end instead of the backside one.
  - **`keep: 'inside'`** has the QB keep it inside the key, behind the pulling guard (Power Read).
  - **`keyCrashing()`** asks whether the key is running at the back rather than the QB, so it works for either key.
- **Option** (`read: 'option'`, Speed Option):
  - **The key:** the playside end is left unblocked. At the snap he either takes the QB or widens along the line with the pitch man (`keyCrash`).
  - **The QB** attacks along `drop` and `dropY`, and the back runs `pitchPath`.
  - **The pitch** is the usual right-click pitch.
  - **The keep:** reaching the line without pitching is a keep, inside the key (`OPTION_CUT`).
- **Designed QB runs** (`qbRun`):
  - **Run phase:** once the QB has the snap the play is a run, after `QB_RUN_WAIT` for gap and draw schemes.
  - **The hole:** comes from `qbPath`.

## Batch 8 mechanics: option routes, jet motion, the wildcat, the flea flicker
- **Option routes** (`RouteDef.choice`; `option`, `bender`): `pts` is the stem, and `OPTION.decide` yd from its top he takes a branch (`takeOption`, `sim/ai.ts`).
  - **`leverage`** (Y-Option, Choice): against a man defender on him he breaks away from his leverage (in when the man is head-up). Against zone he sits down if nobody is within `sitGap` of the top of the stem, else slides away from the nearest defender. An in or out branch flattens 10 yd and stops there; it doesn't drag across the field.
  - **`safety`** (the RPO Bender): a deep defender in the middle closes it, so he bends away; none opens it, so he bends into the middle.
  - He misreads with odds `misread` × (1 − rte/100). The diagrams draw every branch off the stem (`routeBranches`).
- **Jet motion** (`PlayDef.motion`, `JET` in `game/playState.ts`):
  - **The track:** his route is drawn from the spot he's at when the ball is snapped: `at` yd from the ball on his own side, `ahead` yd in front of a shotgun QB (the pop) or `behind` one under center (the handoff).
  - **In the live game** the snap key sends him (`startJet`), and the ball is snapped as he gets there (`jetDue`). PLAY DEFENSE runs it the same way (`SnapRun.snap(true)`).
  - **His motion** drops to the spot's depth in his first steps, then runs flat through it (aiming `look` yd ahead on that line), so he's running parallel to the line at the snap. The route lines go away as soon as he starts, as for any motion.
  - **Headless** (the harness, engine drives, replays), he's put at his spot at full speed at the snap, and the defense slides as it would have (`placeJet`, the man defender `trail` of the way).
  - **The lead** (`leadWide` on a jet carry) goes straight for the edge the sweep is aimed at, first `lead` of the way there a yard behind the line, then up just outside the track. Mapped onto the jet's track, as a toss's lead is, it started toward the far side, where the track begins.
  - **`PlayDef.carrier`** makes him the run's carrier (`Play.rb`). `jet` is a perimeter path: it presses to the edge however near the line he runs (`pressPoint`) and gets the sweep's edge aim (`PERIMETER_AIM.bend.jet`). `jetFake` carries out the fake; `jetFlat` is a pass route on across to the far flat. Both are `fake` routes (`RouteDef.fake`): after a handoff to someone else he finishes the route before he blocks.
- **Wildcat** (`PlayDef.directSnap`, the `Wildcat` formation): the ball is snapped to the back in the shotgun spot, and the play is a run from there, read by the defense like a handoff. The QB is split out on the weak side as a decoy and blocks downfield. Nobody covers him, so the defense keeps an extra man in the box.
- **Flea flicker** (`read: 'flea'`, `FLEA`):
  - **The handoff:** the back meets the QB as on a play-action fake and takes a real handoff. The defense's bite odds get `FLEA.bite` on top of `PA_BITE`.
  - **The bite shows:** a backer or robber who bites plays the run until he sees the pitch, `see` s after it plus up to half a second by his `prc`. A deep defender who bites is back after the usual play-action beat. Held to the pitch too, the deep ones turned the Gun Flea into a 62% call.
  - **The pitch back:** the mesh is `mesh` yd deep (or the gun QB's depth). The back comes at `pace` of his top speed, presses toward the line and brakes (`brake` of his acceleration) to a stop `stop` yd behind it, behind his line's pass set (`Play.fleaWant`). He turns and pitches once he's set (under `set` yd/s) and the QB is within `qbSet` yd of his spot, `min` to `back` s after the handoff, led to where the QB is going. The QB keeps dropping after the handoff to `depth` yd and throws from there.
  - At full speed the back used to run the 1.5-yd press into the line and was often tackled before the 0.8-s pitch. The QB stood where he handed off, 4 yd deep under center.
  - **Through the pitch** the coverage plays the pass (`Play.fleaPitch`: nobody breaks on it). Once he pitches, the back stays in to block.
  - The handoff isn't a `giveDue` or a right-click: it's the play's own.
- **Carry-outs on every run** (`sim/ai.ts`):
  - **The QB after a handoff** carries out a boot fake `CARRY_OUT.away` yd away from the run and pulls up behind the line. He used to run downfield as a lead blocker. RUNFIT: mean 5.13 ypc either way, stuffs 14.8% to 14.5%.
  - **The back on a pulled RPO** carries his fake to the line and stays in to block there. He used to run his zone path 15 yd downfield.

## Formations
| Formation | Personnel | Notes |
| --- | --- | --- |
| Gun Doubles, Gun Trips Rt, Pistol, Singleback | 11 | the original four |
| I-Form | 21 | FB in the SL slot |
| Ace | 12 | TE2 inline left |
| Gun Empty | 10 | the back split out, WR4 in the TE slot |
| Gun Trey | 11 | 3x1 with the TE attached as #3 |
| Gun Bunch | 11 | Z outside, the slot on the point, the TE inside |
| Gun Wing | 11 | the TE off the line as a wing (H-back) |
| Pistol Ace | 12 | |
| Ace Wing | 12 | TE2 as a wing off the left tackle |
| Strong I | 21 | the FB offset to the TE side |
| Heavy I | 22 | FB in SL, TE2 in Z: one receiver |
| Gun Spread | 10 | 2x2 four wide: WR4 in the TE slot as the right slot |
| Gun Trips 4-Wide | 10 | 3x1 four wide, WR4 innermost as #3 |
| Gun Split | 20 | split backs: the RB weak, the H (FB) strong, so his lead, kick and wheel go with the back; WR4 in the slot |
| Weak I | 21 | the FB offset away from the TE |
| I-Form Wing | 22 | the I with TE2 as a wing outside the TE: one receiver |
| Wildcat | 21 | the back in the shotgun spot takes a direct snap, the FB offset beside him, the QB split out weak as a decoy |

Batch 7 adds formations and one concept (`y-corner`: #1 go, #2 arrow, #3 corner), no routes. A lead back's path (lead, kick-out, lead-wide) is drawn to the strong side wherever he lines up, which is why Gun Split puts the H on the strong side.

New routes in batch 6: `fade`, `whip`, `arrow`, `outUp`, `slip` (a delayed slip screen; it's a screen route, so `screenTarget`), and `leak` (the boot's delayed Y-leak).

## Call screen
- **The book:** the tabs list only your OC's book (`ocBook`).
- **Package chips:** under the PASS / RUN / PLAY ACTION tabs: STARRED, then each personnel package the tab uses (10 4-WIDE, 11 3-WIDE, 12 2-TE, 21 2-BACK, 22 HEAVY). A package is what the defense sees come on the field, and an audible won't change it, so you pick the personnel and then the play. Within a package the cards go formation by formation (`FORMATIONS` order), and each card names its formation. It opens on STARRED if the tab has stars, else 11. If the chips ever outgrow the row, it shows the run around the current one (`chipWindow`), with arrows.
- **Audibles** (Esc before the snap, `render/audibleOverlay.ts`): a strip over the live field holding only the book's plays in the personnel on the field, the current formation first. A CHECK card (same formation) is a quiet check; a SHIFT card (another formation) or F (flip) is a shift that everyone runs on screen. The defense's side is in DEFENSE.md, "The presnap".
  - Switch with A/D, the mouse wheel, or a click.
  - The default is the first formation, and the chip is remembered per tab.
- **Grid:** cards are 3×3, so 9 per page, and W/S pages.
- **Diagrams** (the cards, `render/playDiagram.ts` `drawMiniPlay`, and the playbook page, `render/playbookScreen.ts`): both paint one geometry, `diagramOf` (`game/diagram.ts`), built from the sim's own path rules in `game/playState.ts` (`routeSideFor`, `routePointsFrom`, `jetSpotFor`, `qbDropFor`, `fakeRouteFor`, `fleaRouteFor`, `holeFor`, `leadPathFor`), so a diagram shows the snap the sim lays out. `src/diagram.test.ts` holds every play's drawn spots and paths to a headless `Play`, both ways (the toss, sweep and jet carriers and their leads excepted: `aimPerimeter` re-aims them by where the defense stands).
  - **One colour per position** (`POS_COLORS`): X yellow, Z sky blue, the slot (and a fourth wideout) vermillion, tight ends pink, the back white, the fullback lavender, the QB tan, the line grey. The field's route preview and number rings (`routeColors`, `render/numberTags.ts`) use the same map, so the yellow route on the card is the yellow one on the field.
  - **Layers**, bottom to top (`STROKE_ORDER`): the line's blocks (thin, dim tees, angled by the scheme; pass sets step back), pulls (dashed, `DIAGRAM.pullDepth` behind the line, a second puller a lane deeper, up through the hole or out onto the end), leads, routes, the jet man's motion (dashed, from his split to where he's snapped), the QB (his drop, the option's path; a plain handoff's drop is left out), and the ball carrier's path bold on top. On the page each path has a dark edge so crossing paths stay apart.
  - Each card zooms to its play's spread, so a tight run reads as well as a four-wide pass; split-out blockers are pinned to the card's edge.
  - `npm run diagrams` writes every play's page (as drawn and flipped) and cards to `reel/diagrams/` (`DIAGRAMS=id,...` limits it; needs Chrome).

## Flip rules in the book
- `field`: trips, empty, screens and perimeter runs
- `boundary`: downhill gap runs (Power O, Counter, Duo, Iso) and boots, so the boot goes back to the field
- `fixed`: balanced 2x2 shells and the 18 legacy plays
