# Passing: eyes on the ball and throw types

Two connected systems for the passing game:
- **Eyes and finding the ball.** Who is looking at the QB when he throws, and how soon each player locates the ball. This applies on both sides of the ball.
- **Throw types.** BULLET, TOUCH or LOB. Each one trades how fast the ball gets there against how far it clears the defenders between the QB and the receiver.

Throw type and eyes are one mechanic. Flight time decides how much a late look costs. A bullet beats a defender who has to find the ball, but it also beats a receiver who hasn't turned his head yet.

## Eyes (`Player.eyes`, `eyesOf` in sim/ai.ts)
`eyes` is 0..1: how much the player has the QB in view. It's computed every step.

**Receivers** turn their head to the QB at a point on their route:
- `RouteDef.look` is the waypoint index past which he looks. The default is 1, out of the first break.
- `look: 0` means he looks from the start: swing, bubble, tunnel, screen, check-flat.
- `lookDepth` is used for straight-line routes. Go and seam routes look back only about 12 yards downfield.
- Settle routes (curl, hitch, comeback, smoke) use `facingQB`, the existing squared-up turn. It still adds `set`'s small bonus on top.
- Once he passes his look point, `eyes` ramps from 0 to 1 over `turnTime` (faster with `rte`).

**Defenders:**
- 1 (facing the QB): zones, spies, rushers, and a man defender whose man stayed in to block
- `FIND.backpedal` (0.8): a man defender who hasn't turned yet
- `FIND.lbMan` (0.7): a backer in man
- 0: a man defender trailing with his back turned

## Finding the ball (`findAt`, `FIND` in sim/ai.ts)
At the throw, each player's `eyes` becomes `findAt`, the moment he locates the ball.

- **Receiver** (`receiverFind`):
  - looking at the QB, he sees the ball leave the hand (`findAt` = the throw)
  - with his head still downfield, up to `FIND.blind` (0.6 s) later, less with `cth`
  - if his head comes around while the ball is in the air (his look point arrives mid-flight), he finds it `FIND.base` after that
  - the receiver the ball is meant for keeps running his route until `findAt`, and only then adjusts to the ball
- **Defender:**
  - facing the QB, he breaks on the throw after his reaction (`zcv` or `mcv`, and the leans)
  - trailing, he finds the ball at `FIND.trail` (60%) of the flight, but no sooner than `FIND.trailLeft` (0.8 s) before it comes down: on a long ball he plays the receiver's hands
  - in between, the two are blended by his `eyes`

**Readiness** (`readyAt`): how much of a look he got before the ball arrived, `(arrival − findAt) / FIND.settle`, from 0 to 1. It feeds `catchOdds` as `Contender.ready` (`READY`, sim/catching.ts):
- A receiver who never found the ball keeps `READY.hands` (half) of his open-catch odds and half of his contest share. The ball hits him in the back or the helmet.
- A defender who never found it can still get a body on it (`READY.dContest`), but he can't intercept it.

## Throw types (`THROWS` in sim/ball.ts)
Each type sets the ball's speed, arc, range, error, pressure sensitivity and catch radius:

| | BULLET | TOUCH | LOB |
|---|---|---|---|
| Speed (× the arm's) | 1.4 (`kindSpeed`: all of it from a 90 arm, 40% of the extra at 60) | 1 | 0.78 |
| Release height (`lift`) | 2.3 yd, over the top | 2.0 yd | 2.0 yd |
| Arc height | 0.45× | 1× (the old single arc, exactly) | 1.6× |
| Range | 31% of max (about 19–22 yd) | full | full |
| Error, short → deep | 1.4 → 1.6× at 80 accuracy; the extra scales with accuracy (`KIND_ACC`) | 1× | 1.3 → 1.05× |
| Pressure error | 1.5× | 1× | 1.2× |
| Catch radius (both sides) | 0.8× | 1× | 1.15× |
| After the catch | gathered (`GATHER`) | | |
| At the catch | | | a jump ball (`JUMP`) |

**What each is for:**
- **BULLET is for the tight window, short and intermediate.** It gets there before a defender on the receiver is ready for it (he breaks after his reaction and needs `FIND.settle` more to play the ball), so a defender a step away who would get to a touch pass doesn't. It reaches about 20 yd at most. It costs the rest of the time: it's hot off the hands, worse when the receiver isn't expecting it; an inaccurate passer sprays it; the smaller catch radius gives less room for a miss; and he has to gather it, so there's less run after the catch. **To an open man, touch is the better throw.**
- **TOUCH is the baseline**: the old arc, no extra costs.
- **LOB is the throw to a man who isn't open.** It hangs the longest, so both the receiver and the defender get the most time to find it and get under it. It gives the receiver his best chance in a contest and the fewest drops, and gives the defense the most picks.

**Gathering a bullet** (`startGather`, `GATHER` in sim/player.ts). A ball on a rope comes into his body, not his hands in stride:
- He keeps `GATHER.keep` (70%) of his speed through the catch.
- He has `GATHER.accel` (55%) of his acceleration for `GATHER.time` (0.45 s).
- Sure hands ease both: a 100 `cth` takes off `GATHER.ease` (half), a 50 none. His `acc` still sets how fast he gets going again.
- A tipped ball isn't gathered.
- Measured before the 2027-01-02 rework, over 1,500 reps of every pass play (hold 1.4 s, the old 0.75 / 0.6 / 0.35 s): a bullet's yards after the catch were 11.6 without it and 9.6 with it, against 7.9 for touch. Since the rework (stronger gather), see "Measured" below.

**The jump ball** (`catchOdds(o, d, jump)`, `JUMP` in sim/catching.ts; `THROWS.lob.jump` = 1, others 0, a tipped ball 0):
- In the contest, being a step closer matters less (the contest's `pos` exponent goes from 0.6 to `JUMP.pos`, 0.45). Whether an open man gets there doesn't change.
- The receiver gets `JUMP.hands` (+0.05) on his hands, the surest of any throw, and a contest boost of `JUMP.contest` × `cit` (he high-points it).
- `JUMP.int` (+80%) more of the non-catches are picks.
- At the same spot (receiver 0.6, defender 1.0 into his reach) a touch pass is 35% caught and 12% picked; a lob is 45% caught and 18% picked. An open receiver at the edge of his reach drops a lob least.
- Its real cost is the long flight, which brings the defenders in.

**Hot balls** (`hotness`, `HOT`). A bullet is hard to hang on to, which comes off the receiver's hands (`READY.hot`, eased by `cth`):
- on a rope the whole way (`HOT.base`, 0.45), and hotter the shorter it is, out to 18 yards, more with a big arm
- a receiver who hasn't found it yet takes up to twice the cost (`READY.hotBlind`, by `1 − ready`): a rope he isn't expecting bounces off him
- ready and set, a 0.8-heat bullet costs an 80-hands receiver about 11% of his open-catch odds; half ready, about 17% (on top of what being half ready costs any throw)

**Tips in flight** (`Play.inFlight`, `tipOdds`, `TIP` in game/playState.ts). Each defender rolls once, at the ball's closest pass by him (`tipNear`):
- **Into his body.** Within `TIP.core` (0.55 yd) of him, the ball is into his chest, helmet or raised hands, and he gets it at `TIP.hit` (0.85) odds:
  - below `TIP.body` (1.9 yd), whatever he's looking at
  - above that, up to his reach, if he's reading the QB (`eyes`), less just under his fingertips (`TIP.under`)
  - a low ball fired through a lineman or a backer doesn't get there; it has to be threaded between them
- **Past him.** Out to `TIP.width` (DL 1.5 yd, arms up; LB 1.0; DB 0.75), a defender reading the QB has up to `TIP.odds` (DL 0.65, LB 0.45, DB 0.35). It falls off toward the edge of the lane, with his `cth` and `prc`.
- Reach: DL 2.8, LB 2.9, DB 3.0 yd. A lineman still on his block keeps `TIP.engaged` (0.85): he reads the QB's eyes and gets his hands up anyway.
- **Hands up takes time** (`TIP.handsUp`). A hand up to a ball past him or above his body needs a reaction: a ball that gets to him under `handsUp.time` (0.3 s) out of the QB's hand (after the throw's `release`) finds his hands partway up, down to `floor` (0.3) of the odds. A ball into his body needs no reaction, and neither does a defender sitting in the lane on the throw he expects (`Play.antic`, the lane and jump roles). So a bullet's speed, not just its height, beats the hands at the line.

What happens to a tipped ball:
- an unblocked tipper catches `TIP.pick` × `cth` of them (a pick)
- off his fingertips, the rest pop `TIP.pop.dist` (3) yd on as a free ball
- square into him, it dies where he is (`TIP.pop.dead`, 0.8 yd)

Nothing within `TIP.clear` of the target counts; that's the catch itself.

Before this, the roll came as the ball entered a defender's lane, at its edge, so a ball straight through a lineman was rolled as if it barely grazed him.

**The pocket against the lanes.** Since 2027-01-02 a bullet is let go over the top (`lift` 2.3 yd) on a 0.45× arc, so thrown 12 yd or more it clears a lineman's reach at the line. A short one (a 6 yd drag) still passes at his hands, and his hands are partway up at best (`TIP.handsUp`). The real risk is a backer or nickel sitting in the lane 5–8 yd out, at his hands' height: thread it between them. Before the rework, the arc was 0.3× from 2.0 yd and pocket bullets were batted 45–60% of the time over the middle. The old measurement, 400 throws each, the auto-QB leading the receiver at 1.1 s with no regard for the lane:

| | Bullet, pocket | Touch, pocket | Bullet, rolled out |
|---|---|---|---|
| Slant | 47.5% comp, 14.2% int, 45% tipped | 66.8%, 3.0%, 0.5% | about 80%, under 1%, 2% |
| Drag | 46.8%, 8.5%, 59.5% | 78.7%, 2.0%, 0.5% | about 70%, 1.5% |
| Curl | 31.7%, 12.8%, 24.9% | 60.7%, 4.0%, 0.3% | |
| Flat (outside the line) | 84.1%, 0%, 2.8% | 80.2%, 1.8%, 0% | |

Bullets that miss every body are caught about 86% of the time: threading it works, and throwing it into bodies doesn't.

A touch dump-off under 10 yards thrown with a rusher in the QB's face still gets batted sometimes (about 30% of the few such throws in a 2-second-hold sample).

**Input:** before or while aiming, the mouse wheel steps the type (up = more loft) and `1` cycles it (for trackpads). It resets to TOUCH every snap. The arc preview draws the chosen type's arc, and its name sits by the reticle while aiming.

**CPU QB** (`cpuThrowKind`, `CPU_THROW`; engine drives, replays and the harness's AUTO rows):
- LOB past 30 yards
- over a reading defender under the bullet's line: TOUCH, or LOB if he'd get a hand on TOUCH too
- BULLET inside 20 yards (`bulletMax`) when a defender would be within `tight` (2.5 yd) of the spot by a touch pass's arrival (breaking `react`, 0.25 s, after the throw at his top speed), and the receiver has his head around (`eyes` 0.6 or more)
- TOUCH otherwise: an open man gets the run after the catch. Before 2027-01-02 he threw a bullet to anyone 10 yd or less downfield (`shortDepth`)

`cpuAim` leads the receiver by the ball's real flight time to the led spot (solved in `CPU_THROW.leadIters` passes). It used to lead by distance / 22 s, short of the flight time, which put the median go ball 3.4 yd behind the man. Once placement started deciding the catch, that turned every CPU deep ball into a reach (2026-11-11). Every pass baseline before then used the old lead.

## Crowds (`CROWD` in sim/catching.ts)
Every defender in reach at the arrival contests the ball, not just the closest (`resolveArrival` passes them all to `catchOdds`). This applies to every throw type.
- Each defender past the best one counts by `w = pos^CROWD.posExp` (3). `pos` is how well he's under the ball, so one at the edge of his reach adds almost nothing. **Placement decides it:** a ball led a step past the crowd plays like one man on him.
- Each one adds `extra` × w of his contest skill to the defense's side, takes `hands` × w off the receiver's open-catch odds (bodies and the hit at the catch point), and is another set of hands for a pick (`pick` × w of his own pick odds, combined).
- Receiver at 0.9, touch pass, catch / int:

| Defenders (pos) | Touch | Lob |
|---|---|---|
| one at 1.0 | 48% / 9% | 55% / 14% |
| led past them (0.5, 0.3, 0.3) | 54% / 6% | 59% / 10% |
| double (0.8, 0.7) | 35% / 11% | 40% / 19% |
| tight double (0.9, 0.9) | 22% / 16% | 26% / 27% |
| tight triple (0.9, 0.9, 0.8) | 14% / 20% | 17% / 34% |

One defender is numerically identical to the old single-defender `catchOdds`.

## Placement: in stride, reach, dive (`PLACEMENT`, `catchGrade` in sim/catching.ts)
When the intended receiver finds the ball, he records where he'd have been at its arrival on his own path and the way he was going (`Player.track`, sim/ai.ts `adjustToBall`). At the catch, the ball's placement against that grades it:
- `adjust` = yards off his line sideways, plus `behind` × yards behind him. A ball led ahead costs nothing unless he can't get there.
- **IN STRIDE:** `adjust` under `stride` (1.2) and still moving over `strideSpeed`. Only `strideRamp` of the catch ramp applies, and his hips already point his way.
- **CLEAN:** in between. The full ramp; his hips face the QB if he was squared up or coming back, otherwise his way.
- **REACH:** `adjust` over `reach` (2.6), or caught at the edge of his reach (`pos` under `edge`).
  - He keeps `reachKeep` (45%) of his speed, and his hips twist back toward the ball (`reachTwist`, `reachTwistBehind` for a ball behind him).
  - `hands` × `reachLunge` comes off his open-catch odds.
  - Shown as the `reach` pose (lunging, arms out low) and FINGERTIPS!
- **DIVE:** in the last `diveWindow` (0.32 s), if he can't get within `diveFrom` of his reach on his feet but can by laying out, he dives.
  - He goes airborne toward the spot at `diveSpeed` or better, with no steering, and gains `diveReach` (0.9 yd) of reach. `hands` comes off his open-catch odds.
  - Caught, he's **down where he lands** (the college rule): no yards after the catch, or a touchdown in the end zone. DIVING CATCH! shows.
  - Missed, he ends up on the turf.
- **Why it doesn't look random:** the dive and the reach start from where the ball is coming down, which the player can see, and the dive starts before the ball arrives. The popup names what happened.
- A tipped ball isn't graded.
- **Running through the catch** (`throughCos`, `throughSpeed`) is **off** (`throughCos` over 1). On, a receiver with the ball led ahead on his line times it at a steady speed instead of pulling up on the spot (`seekTimed`). It's the realistic in-stride catch, but it raised the most-open receiver's mean YAC from 11.2 to 13.0, so it waits until open-field YAC is tamed.

## Out of the catch (`CATCH` in sim/player.ts)
A receiver has to turn his hips to where he's going, and get going. Only the offense's caught passes get this; runs, returns and picks don't.
- `Player.hips` is the way his body faces at the catch (from the grade above). It turns toward his `want` at `hipTurnRate`: `turn.lo` (5 rad/s) at a turn skill (half `acc`, half `rte`) of 60 to `turn.hi` (8) at 95.
- Until his hips come around, he has `turnAccel` (30%) of his acceleration and is capped at `turnCap` (2.5 yd/s). Both ease to full by alignment, `(1 + cos) / 2`. The sprite faces the way his hips do, so the turn shows.
- Every catch: his acceleration is `ramp` (60%) of normal, easing back over `rampTime` (0.8 s), while he secures the ball.
- Squared up to the QB is a half turn, about 0.5 s for an average receiver before he's really going. A bullet's `GATHER` stacks on top.
- **Defenders on the ball** (`onTime` in sim/ai.ts, `CATCH_PURSUIT` in game/playState.ts):
  - a defender breaking on a throw gets there on time and at speed, instead of pulling up on the spot
  - one within `near` (5 yd) of the catch who was on the ball reacts in `react` (0.05 s); everyone else still takes 0.12–0.47 s by `prc`

## After the catch: who gets there (2026-11-12)
Found with the film room's EXPLAIN and a frame trace. Before these fixes, deep completions averaged about 20 yd of YAC and short ones 10–15.
- **Breaking on the ball (`BREAK_ON`, game/playState.ts).**
  - A defender used to react to a throw only within 14 yd of where it was going. A deep safety 17 yd off a 1.7 s seam ball kept playing his zone, then trailed the catch at the same speed for 35 yd.
  - Now anyone who can get there during the flight breaks: within `near` yd, or within his top speed × the flight + `slack`.
- **The diving tackle (`DIVE_TACKLE`, `Play.diveAt`).**
  - It applies only in the open field: the carrier is `past` yd beyond the line, and the tackler isn't in front of him.
  - A free defender within `range` who's closing slower than `closing` yd/s lays out once, at `odds` of a normal tackle. A miss leaves him on the ground.
  - Without it, a pursuer one step behind an equally fast runner chased him the length of the field.
- **Wrapping up at the catch (`AT_CATCH`).** A receiver still turning out of his catch (`hips`) misses tackles at `miss` of the usual rate. A defender on him at the catch now usually finishes the play.
- **Open-field angles (`pursue`'s `intercept`, `OPEN_FIELD`, sim/ai.ts).**
  - Once the carrier is 5+ yd past the line, pursuers aim at the intercept point (`interceptTime`) instead of a fixed lead.
  - In the box, the old lead stays. A perfect angle on a runner who's still cutting took the run game from 5.6 to 4.0 yd a carry.
- **In bounds (`ROUTE_SIDELINE`).** Route waypoints stop 2 yd inside the sideline, and a continuing route turns upfield 2.5 yd from it. A trips quick out used to run its receiver out of bounds at full speed.
- **Short throws on a line (`CPU_THROW.shortDepth`).** The CPU QB throws a bullet to anyone 10 yd or less downfield, not only to a covered man. An open quick out used to go as a 1.3 s touch pass.
- **Measured:**
  - Against 2 Man Under, YAC is 3.5–3.7 a catch (it was 5.4–6.6).
  - In the film room: hitch 1.6, out 2.8, flat 4.3, slant 4.8, deep 10–14 (it was 15–21).
  - Single-high man (Cover 1 Robber, Cover 0) still gives up 12–17 on short throws. That's partly the design, with no help under, and it's the next thing to look at.

## Aim feel (`AIM_FEEL`, `aimLag` in sim/passing.ts) — experiment

A worse passer's pull-back line trails the mouse instead of following it 1:1, so the gap between QBs is felt in the hand. The line eases toward the mouse with time constant `tau` and a speed cap `vmax`, stepped in real time (SLOW AIM doesn't add to it). **The ball goes where the lagged line is**, so a quick flick with a bad QB lands short or off-line; holding a beat lets it settle. A faint dot shows the mouse while the line drags.

The lag `tau` is three costs added up, each from its own rating, so QB types feel different. A pocket passer is crisp set in the pocket and heavy rolling out; a scrambler is a bit heavy everywhere but keeps it on the move.

| Cost | Rating | Seconds of lag |
|---|---|---|
| Set | `A = (sac+mac+dac)/3` | `max(0, 95 − A) × 0.0043` (A 90: 0.022, 80: 0.065, 70: 0.11) |
| Pressure (0–1, a free rusher inside 4 yd) | `pac` | `pressure × max(0, 92 − pac) × 0.0054` (pac 60: 0.17, 75: 0.092, 90: 0.011) |
| Moving (speed / `MOVE_FULL` 3.4 yd/s, the aiming jog) | `tup` | `moving × max(0, 92 − tup) × 0.0066` (tup 60: 0.21, 70: 0.15, 80: 0.079, 90: 0.013) |
| Nerves (CONFIDENCE.md) | confidence | `shakenAimLag × (1 + pressure)` |
| Speed cap | `A` | `vmax = 600 + (A − 50) × 40` view px/s |

`pressure` and `moving` are `Play.passContext()`, the same values the throw error uses. On the user's aimed throws the throwing platform (below) now replaces `moving`. Before that change, on the user's aimed throws, moving is full at the aiming jog (`MOVE_FULL`), for the lag and the throw error alike. It used to be speed / 6, which a QB aiming on the move never got near (about 0.57), so the user's throws on the run were undercharged. The CPU QB and the harness keep speed / 6. The headless harness and the CPU QB don't aim with the mouse, so the balance and ratings reports don't see it. In dev builds, `window.AIM_FEEL` tunes it live (`on = false` to compare).

## Throwing platform (`PLATFORM`, `awkAt`, `stepBase` in sim/passing.ts; 2026-12-18)

The user's aimed throws only. A bad throw comes from feet and arm out of sync or an awkward body, not from moving. Stepping up into the throw costs about nothing. A rollout throwing to the side he's rolling to can be a clean throw, more so with a good `tup`. Fading away, a backpedal, or rolling one way and throwing back across his body costs every QB. The CPU QB, the harness and engine games keep the old `moving` term (speed / 6), so `npm run balance` and `npm run drives` are unchanged. Porting it to the CPU QB is a follow-up.

**Awkwardness, `awkAt(vel, aim, tup)`.** `c` is the cosine between his movement and the throw: 1 into it, 0 square to it, −1 away. `s = (speed − stepFree) / (MOVE_FULL − stepFree)`, clamped 0–1, with `stepFree` 1.0 yd/s.

| Moving | Cost | Rating |
|---|---|---|
| Into the throw (c = 1) | `s × rollInto` (0.1) | `composure(tup)` |
| Square to it (c = 0) | `s × rollPerp` (0.45) | `composure(tup)` |
| Away from it (c = −1) | `s × awayMax` (1.0) | `offComposure(tup)`: half the tup gap |

Between the rows it blends by `c`. The resulting throw error is `× (1 + awk × errPer)`, with `errPer` 0.8:

| At SHIFT speed (step: no SHIFT) | tup 60 | tup 75 | tup 90 |
|---|---|---|---|
| Step up | ×1.06 | ×1.04 | ×1.03 |
| Step back | ×1.48 | ×1.42 | ×1.36 |
| Roll, throw that way | ×1.11 | ×1.09 | ×1.06 |
| Roll, throw downfield | ×1.50 | ×1.40 | ×1.29 |
| Roll, throw back across | ×1.83 | ×1.71 | ×1.59 |
| Backpedal (and mid-drop) | ×1.96 | ×1.84 | ×1.72 |

**The base (`Play.qbBase`, `stepBase`, `withBase`): the feet catching up to the arm.**
- It falls toward `1 − awk` in `tauDown` (0.05 s).
- It recovers over `tauUp`: 0.32 s at `(tup + acc) / 2` of 60, down to 0.12 s at 95.
- A throw carries at least `(1 − base) × baseWeight` (0.8). A QB who has just stopped backpedaling, or has just reversed his rollout, needs a beat. A smooth rollout keeps its base. A stumble or a cut zeroes it.
- Before he aims, the throw is taken as straight downfield.

**On the throw:**
- `awk` replaces `moving` in the throw error (`throwErrorSd`'s `platform`) and in the aim lag (`aimLag`'s `platform`, `lagPer` 0.1 s a unit).
- **Zip:** the arm is `× (1 − zipLoss × min(1, awk))` (0.18). A fade-away is slower and dies short of the aim when it's past the shorter reach. The reticle doesn't show this.
- **Hit as he throws:** an unblocked defender within `hitRange` (1.3 yd) adds `hitAwk × composure(pac)` (0.8). That's on top of the pressure term, with `hitZip` (0.12) more arm lost, and the ball is a duck.

**Controls while aiming:** a walk is `aimStep` (0.28) of his top speed, a short step. SHIFT is `aimRun` (0.75), a real rollout. Before this the walk was 0.44 and SHIFT 0.6, and the walk was already full "on the move".

**What it shows (no meter, no words; render/renderer.ts `FLIGHT_FX`, render/sprites.ts):**
- **Wind-up, by his feet against the aim:** `throwSet` (a planted stride), `throwStep1/2` (stepping up), `throwRoll1/2` (overhand on the run toward it), `throwSide1/2` (sidearm running across it), `throwFade` (leaning back, front foot up).
- **Follow-through by the release (`Play.lastRelease.style`):** `throwEndSet`, `throwEndRoll`, `throwEndFall`, `throwEndHit`.
- **The ball:** every pass spirals (ball frames 8 and 9). Above 0.35 awk it wobbles, rocking both ways above 0.6. A duck (a hit, or over 0.85) flutters end over end.
- **A clean release** (`awk < cleanAt`, 0.12, no hit): a faint streak off his hand, a puff of turf at the plant foot, and a sharper throw sound with a snap (game/sounds.ts). A duck sounds dull.
- **F1 debug:** AWK and BASE under the QB. In dev builds, `window.PLATFORM` tunes it live (`on = false` gives the old model back).

## The user's QB by level: aim feel, the QB curve, the arc (`USER_AIM`, `aimSway`, `QB_CURVE`, `ARC_SIGHT` in sim/passing.ts; 2026-12-19)

QBs of different levels didn't feel different enough in the user's hands, and a mid-pack QB played as smooth as an elite one. To keep parity and the reports where they are, the main lever is how the QB **feels to control**. The outcome curve is gentle. All of it is the user's QB only; the CPU QB keeps `AIM_FEEL` and his ratings as they are, so `npm run balance` and `npm run drives` don't move. When the CPU QB gets the throwing platform, it should get the curve with it, followed by one rebalance with parity in mind.

**Aim feel (`USER_AIM`, `aimLag(..., USER_AIM)`).** This is `AIM_FEEL`'s shape, heavier and spread mostly downward: `accTop` 100, `accPer` 0.0062, `pacTop`/`tupTop` 98, the pressure and moving costs about 1.4×, and `vmax = 300 + (A − 50) × 30`. `PLATFORM.lagPer` is 0.16.

**Hand sway (`aimSway`).** The aim point drifts slowly on its own (two sines a side, deterministic, no rng) and the user steadies it. It's added to the lagged point (`Aim.sway`, `aimPull`), so the band, the arc and the throw all follow it. Amplitude: `max × ((top − A) / span)^pow` view px of pull, × `1 + pressure × (92 − pac) / 30`.

**The QB curve (`QB_CURVE`, `talent`, `passerRatings`; `Play.userPasser`).** For arm, sac, mac, dac, tup and pac, the anchor is what a level-85 QB has (`templateValue('QB', k, 85)`). Below it each point counts `below` (1.3) times; above it a knee adds `knee × (r − a)²` (0.04). The user's throws, aim target, platform, hit and the bullet's `hotness` (`Play.thrownArm`) read the curved ratings. `PLATFORM.offTup` is 0.7, so throwing across the body separates QBs more.

**The arc (`arcSight`).** He sees `16 + 0.3 × (curved (mac + dac) / 2 − 55)` yd down the arc, at least 14, minus 20% at full pressure. Past it the dots fade out over the last 3 yd and the landing ring hides (like Retro Bowl); the throw type shows at the last dot. Display only.

By level (template QB; error in yd SD at 10 and 30 yd, raw → curved):

| Level | Lag (s) | Lag, full pressure | Sway (px) | Err 10 | Err 30 | Range (yd) | Run/pressure cost | Sight (yd) |
|---|---|---|---|---|---|---|---|---|
| 55 | .269 | .641 | 6.0 | .48 → .52 | .96 → 1.05 | 59 → 56 | 1.64 → 1.82 | 14 |
| 60 | .238 | .572 | 5.0 | .45 → .49 | .92 → .99 | 60 → 58 | 1.54 → 1.69 | 15 |
| 70 | .176 | .434 | 3.3 | .41 → .43 | .83 → .87 | 63 → 62 | 1.34 → 1.43 | 19 |
| 75 | .145 | .365 | 2.5 | .38 → .40 | .78 → .81 | 64 → 64 | 1.24 → 1.30 | 21 |
| 80 | .114 | .296 | 1.7 | .36 → .37 | .74 → .75 | 66 → 65 | 1.14 → 1.17 | 23 |
| 85 | .083 | .227 | 1.0 | .34 → .34 | .69 → .69 | 67 → 67 | 1.04 → 1.04 | 25 |
| 90 | .052 | .158 | 0.4 | .31 → .31 | .65 → .64 | 69 → 69 | 0.94 → 0.92 | 27 |
| 95 | .021 | .089 | 0 | .29 → .27 | .60 → .56 | 70 → 71 | 0.84 → 0.76 | 29 |
| 99 | 0 | .038 | 0 | .27 → .23 | .56 → .49 | 71 → 73 | 0.76 → 0.60 | 32 |

The old user lag was .143 at level 60, .036 at 85 and 0 from 95. Short error from 60 to 80 is now 1.32× (was 1.25×), and from 85 to 95 1.26× (was 1.17×).

**Dev:** `window.USER_AIM`, `QB_CURVE`, `ARC_SIGHT` tune live. `window.QB_TEST.level = 60` plays the user's QB at a level's passing ratings (`null` off).

## Animation (render/renderer.ts `lookOf`, render/sprites.ts `Look`)
Nothing new on the HUD. It's all in the players:
- A route runner's helmet turns back over his shoulder toward the QB once he's looking (`eyes` > 0.5, running away from the QB).
- Anyone who has found a ball coming down within 5 yards of him puts both hands up: out in front, or back over his head for one coming over his shoulder.
- A receiver the ball's thrown to before he looks keeps running head down: he never saw it.
- Defenders reading the QB face the backfield (a backpedal or a shuffle) until they break on a throw. Trailing man defenders face downfield with their backs to the QB.
- The F1 debug overlay is unchanged.

## Measured (`npm run balance`, THROW section)
The THROW rows throw each type to one route against the man and the zone calls. ON TIME is 0.3 s out of his break. EARLY is the moment he plants, before his head is around.
- **Throwing before the head comes around costs a lot.** Drag EARLY: 17–21% of bullets and touch passes find him ready (a lob, 71%), against 99–100% ON TIME. Early bullets to the in, quick out and curl complete 40–51%, against 66–84% on time.
- **BULLET** (since the 2027-01-02 rework, below): the window throw. From the pocket it's seldom batted any more (0–6% tipped on the slant, drag and hitch). Its risk is the lane and the catch: picks when a backer sits in it, drops when the receiver isn't ready. A 150-rep row swings about 8 points between runs, so compare shapes, not single rows.
- **LOB:** the most intercepted throw (THROW ALL: 7.5–11.5%, against 0–3.3% for touch). Best over the top against zone (go: 72% complete, 33.5 yards per throw). On short routes it's picked 10–16% of the time, so it's the wrong throw there.
- **TOUCH:** the middle. About equal to BULLET on curls and drags against zone, better than BULLET deep against zone.
- **Flag:** thrown to a route whatever the coverage (the THROW route rows), BULLET still edges TOUCH on the in, the curl and the slant. Those are window throws, where it's meant to win. To the most open man (THROW ALL, the probe's ALL) TOUCH wins.

### The bullet rework (2027-01-02)
The bullet only paid off rolled out: from the pocket it was batted 24–47% of the time on every short route (45–60% over the middle), mostly by linemen, because its 0.3× arc from 2.0 yd went through their hands. It also got no real edge in a tight window, since the tips hid it. Now it's the short, precise throw that beats a defender a step away:
- **Over the line:** let go at 2.3 yd (`THROWS.bullet.lift`) on a 0.45× arc, and a hand up takes time (`TIP.handsUp`). A defender sitting on the throw he expects still has his hands up.
- **The window:** the defender breaks after his reaction (0.25 s at 80 coverage) and needs `FIND.settle` to play the ball. A bullet of 8 yd gets there with him about 0.4 ready, against fully ready on touch. This was already in the model. What changed is that the ball now gets there.
- **The costs:** about 20 yd of range (`range` 0.31). Heat all the way (`HOT.base`), doubled on a receiver who hasn't found it (`READY.hotBlind`). Error that depends on the passer (`KIND_ACC`). A longer gather (`GATHER` 0.45 s, 70% of his speed kept, 55% acceleration).
- **The CPU QB** throws it only where a touch pass would let a defender close (`cpuThrowKind`).

Measured with a route probe (reference matchup, 400 reps a row, thrown 0.3 s after the break, against the man and the zone calls). Comp %, tipped %, yards per throw:

| Route | Bullet man | Touch man | Bullet zone | Touch zone |
|---|---|---|---|---|
| Slant | 66%, 4%, 6.3 | 55%, 1%, 4.9 | 77%, 1%, 7.2 | 59%, 1%, 5.2 |
| Drag | 58%, 6%, 3.5 | 51%, 8%, 2.7 | 73%, 2%, 5.9 | 69%, 8%, 4.9 |
| Hitch | 83%, 5%, 4.0 | 86%, 1%, 4.1 | 76%, 5%, 4.0 | 77%, 0%, 3.5 |
| Quick out | 53%, 0%, 4.5 | 58%, 1%, 4.0 | 80%, 3%, 6.5 | 47%, 2%, 3.5 |
| Curl | 77%, 0%, 8.5 | 62%, 0%, 6.5 | 73%, 0%, 9.7 | 54%, 0%, 7.8 |
| In | 54%, 0%, 8.0 | 37%, 1%, 6.0 | 60%, 2%, 8.8 | 42%, 0%, 6.3 |

To the most open man (every legacy pass play against the core calls, the auto-QB's pick by separation):

| Hold | Bullet | Touch | The CPU's choice |
|---|---|---|---|
| 1.2 s | 7.4 ypp, 4.9 YAC | 10.0 ypp, 7.5 YAC | 10.5 ypp (49% bullets) |
| 2.2 s | 3.1 ypp, 2.5 YAC | 4.0 ypp, 3.2 YAC | 3.7 ypp (38% bullets) |

Touch is the throw to an open man (the run after the catch). The bullet is the throw into a window. Picking by situation beats either one alone at a quick hold.

## Defenders sitting on a throw (2026-11-14)
A defender who has learned the user's throw (DEFENSE.md, "The players learn your throws") sits in the lane with his eyes on the QB. A flat bullet through him is a tip or a pick by the existing `TIP` model. A lob sails over him, and a touch pass gets over him when it's thrown early enough. So against a defense sitting on the out, the lob over the top and the vacated drag are the counters. The THROW rows don't change: they have no throws on record.

## Off schedule: receivers after the route (`FREELANCE`, `PLASTER` in sim/freelance.ts; 2026-12-05)
Receivers used to run their routes and then freeze: a hitch stood in its window forever, a vertical ran into the back of the end zone and sat down, and nobody reacted to the QB leaving the pocket. Now a receiver hands his route over to `freelance` when one of three rules fires (in this order):
- **The scramble drill** (`drill`): the QB is out of the pocket (`ROLL.out` across from the ball) with the ball, behind the line. A designed rollout (a boot's drop) counts only once he has held it past `PLASTER.after` out there.
  - **Leaving the pocket to escape the rush isn't a broken play.** A man still on his route keeps running it, since the QB is throwing to it on the move. He breaks off only once the QB has been out `breakOff` s (2.1 → 1.7 by `rte`).
  - A man whose route is done gives the QB `wait` s out there (0.9 → 0.55) and sits `settleBeat` s at the end of his route, then works the drill.
  - Short goes deep (to `climbTo`), deep comes back (to `backTo`), a back behind the line stays the outlet.
  - The backside works across toward the QB (`cross`). Everyone drifts with him (`follow` s of his run across).
  - At his spot he doesn't stop: he keeps working across with the QB at `drift` of his top speed, and up the sideline once he runs out of field.
- **The end line** (`end`): a receiver who could only just pull up short of `endBack` works along the end line instead of running into it.
- **Late in the pocket** (`late`): a route that ends on a spot (a hitch, a curl, a stick) and gets no ball `hold` s after he got there (less with `rte`). He slides along the line, at most `slide` yd, at most `maxMoves` times. He moves at `slideSpeed`, under `SET_MAX_SPEED`, so he stays set to catch. Straight routes that carry on keep running.

**The spot** (`findVoid`, by `look`):
- He picks from candidates around his rule's anchor. Each is scored by:
  - how open it is when he gets there, against defenders closing at `close` of their speed
  - a clear lane from the QB (`lane`)
  - room from his teammates' spots (`spacing`)
  - the trip (`travel`)
- His first look under a rule takes the best spot. After that he looks every `scan` s and moves only for a spot `margin` better.
- A worse route runner misjudges the spots by up to `noise` yd × (1 − rte/100). That's a hash of his slot and the snap clock, not the play's rng, so a snap replays identically.
- **Once the ball is in the air, a freelancing receiver carries on the way he was going** until he finds it. The QB leads him along his velocity (`cpuAim`), and pulling up at the spot left those balls to the defense.

**What keeps it from being the meta:**
- He drifts: `speed` of top speed, no burst, no plant. A man defender's reaction lag costs him on breaks, not on a drift.
- **The plaster** (`PLASTER`): once the play is extended (`outWait` s out of the pocket, or `after` s in it), each defender, `react` s later (sooner with `prc`):
  - a man defender's lag × `manLag`
  - underneath zones match `area` × wider and carry their man `leash` × farther
- Throwing on the move already costs aim (`aimLag`), and the rush keeps coming.
- When the QB crosses the line, the receivers stop their routes and block for him (`downfieldBlock`).

**Ablations** (`PlaySetup.ablate`, harness only): `freelance` turns off both halves, `receivers` or `plaster` turns off one.

**Measured** (`npm run balance`, EXTEND; `BAL_ONLY=extend` runs it alone in about a minute). The reading QB throws the legacy dropbacks against six calls, 360 reps a row:
- on time
- held in the pocket
- escaping at 0.8 s and throwing on the move to the routes
- rolled out at 2.0 s and thrown late

ON is this section's rules, OFF is the ablation:

| | ON comp | ON yd/db | OFF comp | OFF yd/db |
|---|---|---|---|---|
| pocket 2.2 s (on time) | 60% | 11.2 | 58% | 11.8 |
| pocket 3.5 s | 49% | 2.9 | 50% | 3.5 |
| escape, thrown 1.8 s | 56% | 12.1 | 58% | 12.4 |
| escape, thrown 2.6 s | 58% | 13.5 | 50% | 11.7 |
| roll, thrown 3.5 s | 54% | 6.5 | 54% | 8.6 |
| roll, thrown 4.5 s | 48% | 7.1 | 43% | 6.2 |
| roll, thrown 5.5 s | 52% | 1.4 | 33% | 4.6 |

- **Escaping the rush is the same play with the feature on or off:** the receivers are still on their routes, so the throw on the move goes where the route goes.
- **Holding it out there doesn't pay.** Rolled out and thrown late, the completion rate holds (48–54%, against 33–54% off), because receivers come back to the QB instead of running off. The yards per dropback stay well under the on-time throw.
- **FLAG (from before this section, also with it off):** escaping at 0.8 s beats the on-time pocket throw (12–13.5 yd/db against 11.2), because the rush rarely catches a QB who leaves that early (1% sacks). The harness QB sprints straight across with no contain to beat. Check how much of it is the harness before tuning contain.
- **The harness caveats:** its QB reads separation, not windows, and never throws it away, so its sack and pick rates run high.
- **Engine drives** (`npm run drives`, 60 games): throws on the move 2.1% → 2.7% of a pocket passer's dropbacks, his ypa 7.8 → 7.9, scramble rates and points per drive within noise.
- **The core rows:** with the same seeds, no snap changes at a 1.2 s hold. At 2.2 and 3.2 s, 3–5% of snaps change (a hitch sliding). The rest of the PASS, PA, THROW, DEF and PLAY rows move with the shared rng stream. Runs, kicks, POCKET and STUNT are byte-identical; ADAPT is unchanged but for 0.1 in one screens row.
