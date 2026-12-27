# Transfer portal

The first offseason system. It was built from [TRANSFER_PORTAL_PLAN.md](TRANSFER_PORTAL_PLAN.md); differences from that plan are listed at the end. Code: `season/portal.ts` (pure), `season/offseason.ts` (the stages), `render/portalScreen.ts`. Tuning is in `PORTAL` next to the logic.

## Rosters that change
Rosters are still generated from the team id and never stored. A team's changes sit in `TeamState.roster`, laid over the generated roster:
- `out`: the generated players who left.
- `in`: the players who joined, as `{ id, num }`.

A player keeps his id for life, and the id names the roster he was generated on. That makes him rebuildable anywhere: `generatedAthlete(id)` (`data/depth.ts`). Walk-on ids encode the team, year, position and a count (`${team}-w2027.QB.0`), and they're rebuilt on their own random stream (`makeWalkOn`, `data/rosterGen.ts`). Placeholder freshmen work the same way (`${team}-f2027.QB.0`, `makeFreshman`). Since departures (RECRUITING.md), `baseRoster` also lays each player's class for the season over him.

`baseRoster`/`baseSquad` (`season/world.ts`) give the generated roster with the delta applied. `squadFor`, progression's ceilings, confidence's bases and `carryMorale` all start from it. With no deltas, every report is byte-identical to the old code. `newSeason` carries `roster` into the next year.

## The offseason
- `Phase` gains `'offseason'`. An open-ended season goes `complete` → `startOffseason` → the stages → `nextSeason`. A one-season game has no offseason.
- `OFFSEASON_STAGES` is `['carousel', 'departures', 'portal', 'signing']`, the real calendar's order:
  - The coaching carousel ([COACHES.md](COACHES.md)) runs first, so players can react to coaches leaving.
  - Then departures (redshirts, graduation, early declarations and the NFL draft; [RECRUITING.md](RECRUITING.md)), so the portal reads next year's depth chart.
  - Then the portal. Its chart has the early signees on it (they join as it opens).
  - National signing day comes last and fills what the portal left (RECRUITING.md).
  - Offseason growth runs as the next season opens.
- **Why this order:** signing day used to come before the portal and filled the roster to 85. Delegated staffs could even sign past it, so `overCap` pushed players into the portal. The portal then had no room except what the user's own entrants freed, so the better you kept players, the less portal you got.
- **Old saves:** a save sitting at signing day with no portal yet opens the portal first (`migrateOffseason`, on load and on advance). One whose class already signed skips signing day after the portal.
- `SeasonSummary` now keeps the final AP top 25 (`ap`), win shares (`wp`) and level-ups per player (`dev`, from `TeamState.lu`). The portal reads the last two seasons from these for "recent results" and the development record.

## The player's side
**Motives** (`motives`): weights over PT, WIN, DEV and HOME. They're drawn from his id and never stored.
- PT runs with his pride and WIN with his team trait (`temperament`).
- Where he signed out of high school also leans them (`origin`): a power program's recruit chose a contender and the NFL path.
- His position coach's scout shows the top one, or the top two at tier-2 scouting (`SCOUT_TIERS`).

**Factors**, each 0 to 1:

| Factor | From |
| --- | --- |
| PT | A logistic on his overall against the overall of the last starter he'd have to beat at that school (`ptScale` 2.5). The portal opens after departures, so a job a star just left (graduated or drafted) reads as open: a good team that lost its QB is a contender *and* a start. |
| WIN | This season's AP rank and win share, the last two seasons from history, and a brand: the program's standing (`season/standing.ts`). A step down from his current program's WIN counts `lossAversion` (2) times extra. A step up counts `stage` (1) times extra if he'd make the school's two-deep: the exposure and the NFL eyes, the pull that takes a Group of 5 star to a power program. |
| DEV | The position coach's TEACH (0.45), the program's development record as a percentile (0.3), and its NFL pipeline at his position group (0.25): picks in the last 3 drafts, this offseason's included, a first-rounder worth 2, rounds 2–3 worth 1 and later rounds 0.5, at 0.5 a weighted pick a draft (`PORTAL.nfl`). A QB room that just sent one to round 1 pulls QBs. |
| HOME | 1 for his home state, 0.6 for his region, 0.2 otherwise (`data/fbs/geo.ts`). |

`appeal` adds two small terms to the weighted factors: the room's mean morale and, in career mode, the user coach's security.

**Entering** (`entryOdds`): a logistic on `base + k·(market − stay) + morale + loyalty + class`.
- `stay` is his own school's appeal, with PT from his own chart.
- `market` is the 85th percentile of his appeal over the schools whose chart he'd crack, and the clear steps up (WIN at least `stageWin`, 0.1, over his school's) whose two-deep he'd make. A small school's star sees the bigger programs, not only the ones he'd start at.
- Low morale pushes him out. Loyalty (the team trait), a past transfer and class hold him. A promise broken last season pushes him out (`broken`).
- Walk-ons can't enter (placeholder).
- **A coach of his left in the carousel** (`Progress.cl`, `REACT` in `season/carousel.ts`): his morale already took the hit at the close, and his odds get +0.9 per unit of bond (seasons together, 1 to 3, over 3), weighted by the chair (`REACT.entryBy`). Where the coach went pulls him the way every old coach does (next item).
- **Following a coach** (`formerCoaches`, `formerPull`, `PORTAL.follow`): any coach who coached him at the school he's leaving and now works somewhere else puts that school on his list, whether or not that coach's leaving is why he's in the portal. What counts is the chair the coach held over him there: his position coach (up to `by.group` 0.5 on appeal), his side's coordinator (`by.coord` 0.35) or the head coach (`by.head` 0.3). That is times his bond with that coach: seasons together over 3, or his trust for a position coach, or for a coordinator his seasons and what he gained under him (`coordBond`). It is times the coach's reputation (1 at `rep.mid` 64, ±1 per 32, from 0.4 to 1.6), times `fade` 0.6 a season since they were together. Two old coaches at one school stack: the best plus `stack` 0.4 × the next. It's in his market and in his rankings, so it moves where he signs. The school's own appeal still decides, so it only helps when the school is a plausible step for him. `on: false` is the old pull, 0.15 × bond for the one coach whose leaving hit him hardest. Shown on the board card (YOUR DC J. SMITH COACHED HIM AT PSU: 2 SEASONS, BOND 0.6), on the leaving list (HIS DB COACH J. SMITH IS AT ISU NOW: IF HE LEAVES, HE'LL LOOK THERE) and on the carousel's hiring card (15 MICH PLAYERS MAY FOLLOW HIM).
- **His project** (`projectTerm`, COACHES.md "PROJECTS"): a project whose coach is still here is held by `REACT.project` 1.2 × trust, more for team-first players, less for a proud one buried on the chart or a winner on a losing team. A buried player whose position coach left gets a fresh start under the new one, `REACT.fresh` 0.4 × (1 − PT) × (1 − bond): always less than the leaving's push (0.9 × bond, bond at least 1/3), so losing a coach never makes anyone likelier to stay. The bond above is the larger of seasons together and trust, so a coach's projects are the likeliest to follow him.
  - The leaving list marks a project with a gold P, and his card's first line says what the hold is worth: `PROJECT OF J. HILL: 12% TO LEAVE, 31% IF HE WEREN'T` (`EntryOdds.held`, his odds without the hold).
- **A coach who coached him elsewhere** (`coachedPull`, only when no coach from the school he's leaving pulls): a school whose staff has a coach who coached him anywhere gets `PORTAL.coached.v` 0.12 on its appeal, fading `fade` 0.75 a year since, ×2 for that coach's former projects. A school whose coordinator coached him (his side) gets `COORD.coached` 0.06 the same way.
- **The coordinators** (`portalCoordTerm`, COACHES.md "Coordinators"): each school's draw on his side × `COORD.portal` 0.1 × his motives DEV + half WIN, its schemes' pull at his position, less staff churn. It's in his stay as much as his market, so a strong coordinator keeps his side.
- **With coordinators on, the push from a coach leaving is by chair:** `REACT.entryBy` group 0.9, coordinator 0.7, head coach 0.6 × bond, plus `stack` 0.4 × the next biggest when more than one left (`Progress.cl.x`). A coordinator's bond is what the player grew under him (`coordBond`), so firing one moves his risers. The leaving list's card says HIS OC J. SMITH LEFT: HE GAINED +7 UNDER HIM.
- **The NFL pull** (DEV's pipeline) is half the program's and half the position coach's own room credit, which moves with him (COACHES.md, "Room credit").
- **Rivals circling** (docs/POACHING.md): a young star at a tier 1-2 program having a season well under expectations gets +1.0 (`POACH.pull`), and the coach's calls move it.
- The biggest weighted gap gives his reason: BURIED ON THE DEPTH CHART, WANTS A CONTENDER, WANTS TO DEVELOP or CLOSER TO HOME. When morale is the bigger push, the reason is UNHAPPY HERE; when the coach leaving is, HIS COACH LEFT. The BOARD card says which coach left and for where.

## Rounds
Round 0 is the leaving list (below). Advancing it does three things:
- **Entries roll.** CPU staffs first meet their at-risk starters, up to 4 (`cpuMeets`).
- **The position coaches work the board.** Each coach takes 3 entrants at his positions who'd improve his chart, best first with a lean toward the gettable.
- **Interest grows,** scaled by his `recruit` rating and the school's appeal.
- **Rivals circling's head start** (`poachPortal`, docs/POACHING.md): before the coaches work, a circled player's suitors have interest with him, and a player the user reached out to in the season brings the user's. With a clear lead and room, he commits to the user at once (`signEarly`, logged as round 0).

Rounds 1 to 3 (`LAST_ROUND`) are the head coaches':
- **OFFER:** capped at the spots open to transfers plus 3 (`overOffer`), and only while the roster room can still meet every position's minimum (`MIN_COUNT`; signing day fills those from the room, so they're checked against the room, not the transfer spots). A refused offer says why (`offerBlock`). The offer promise (a start or snaps) was cut 2026-12-26: players judge playing time from the depth chart, and a free promise was always clicked.
- **CALL:** 8 a round, small interest.
- **VISIT:** 4 a round, big interest.
- **PRIORITY or PASS** one of a coach's targets.
- **The user's staff works around him** (docs/RECRUIT_PLAN.md): it runs `autoPortal` like every CPU staff, never withdraws his offers or touches his passes, counts his offers where he's behind as long shots (`longShot` 0.35), and spends the calls and visits he didn't.
- **The staffs** (`autoPortal`, the user's too) see their chart with their HS commits still to join, at the services' read (`staffChart`). They offer in this order:
  - **Hunted positions** (`hunting`): they lost a player this offseason (graduated, declared or to the portal) at least `hunt.gap` (5) better than the starting bar they have left there. A good backup or a top recruit coming closes the gap, and they don't hunt. Would-be starters there go first, reach his top 10, take one more offer at the position (`hunt.offers`), and get the visits first.
  - **Would-be starters** who have them in their top six.
  - **Two-deep players,** and at a position short of its usual count, three-deep players, who have them in their top 10 (`depthCut`). A chart short of a full two-deep or three-deep sets the bar at its worst player there less `depthGap` (4), not at nobody (`depthBar`): a power program doesn't take a tier-5 backup to fill a thin room. The position coaches use the same bar.
  - At most a few a position. They then visit the 4 best they've offered and call the next 8.
- The position coaches work two-deep candidates too, 4 a round (`coachTargets`), and work again before rounds 2 and 3.

**Deciding:** at each round's end, every player with offers takes the best by `appeal + interest`, if it clears his bar (`signBar`).
- The bar is 0.75 in round 1 and 0.6 in round 2, plus 0.05 per 5 overall over 75 and 0.04 per extra offer. In the last round it's only 0.25.
- Stars decide first.
- A school whose open spots fill loses its other offers.

**Arriving:**
- He keeps his id, progression and health.
- His confidence halves, and his morale resets to his baseline plus `freshStart`.
- He gets a free jersey number, and `Progress.tr` records where from.
- His overall shows exactly. Potential shows as a range that narrows with the position coach's scout; the dev trait shows at tier-2 scouting.

**Room for transfers:**
- **Roster room** (`rosterRoom`) is the cap, less everyone on the roster who isn't in the portal, less the HS commits still to join (`heldSpots`, season/recruiting.ts). Only commits within the class planned at the early signing period (`RecruitingState.plan`) hold a spot. Over-commits past it don't, and signing day lets them go if the roster fills.
- **Spots open to transfers** (`openSpots`) are the roster room, within the class's portal hold (`portalHold`: the user's dial up to 15, or `RECRUITING.portalHold`, 5) plus `signShare` (all) of the players a school lost to the portal. Replacing its own losses, rather than a bigger fixed hold, grows transfer classes without shrinking every HS class: a bigger hold let T4–T5 sign only their best HS prospects (hold 7: T5 signees +5.2 over their generated level, against +4.3). Before this, `departShare` (0.15) of graduates stood in for the hold.
- **Releasing a commit** (`releaseForPortal`, X on MY ROOM) frees the user's lowest unsigned commit's spot. It adds one to the hold, his interest in the school falls to `release.interest` (0.3) of what it was, and the program's pipeline in his state loses `release.pipe` (0.1). Signed commits are binding.

**Closing (§7 placeholder):**
- An unplaced player goes back to his old school only if it's short of its usual count at his position (`COMPOSITION`) and has room after its position minimums, with a morale hit (`returnHit`). Otherwise he leaves FBS. Before signing day moved after the portal, this check was room only; since rosters now have room when the portal closes, the count check keeps nearly everyone from going home.
- Then signing day (RECRUITING.md). After it, placeholder freshmen (`refillFreshmen`, `makeFreshman`) fill every roster to 85: positions under their minimum first, then the furthest under `COMPOSITION`. They start at the team's generated-freshman level.

## Leaving list and promises
Before the portal opens, the user sees every player with at least 20% odds of entering, with his reason and lean (LEANING OUT at 50%+, TORN otherwise).
- **MEET** (4): the odds come from his reason, loyalty and how far his market beats staying. A good talk cuts his logit by 1.5.
- **PROMISE A START** (−2.5) or **PROMISE SNAPS** (−1.5).
- **LET GO.**
- **ENCOURAGE:** he enters.

**Promises** (`Progress.pr`) are judged when the next offseason opens, from his starts (`gs`):
- A start needs 60% of games started; snaps need 20%, and at least one.
- **Kept:** +0.15 morale.
- **Broken:** −0.4 morale, and `pb` pushes him toward that portal.
- The morale change goes straight to `mo`, not to the fading coach-decision term `me`, because `carryMorale` clears `me` at the new season.

## Screen (hub: SPACE on a finished dynasty season)
- **BOARD:** position chips (Q/E or click). Rows show name, POS, OVR, POT range, class, from, WANTS, your standing and the top suitors.
  - The standing is RATES YOU HIGH (top 3), ON HIS LIST (top 6), LUKEWARM (top 20) or NOT INTERESTED, against all 138 schools. A power program rates high with hundreds of entrants, so the card's **RACE** line is the one to act on (`race`): you against the schools actually working on him (LEAD/BEHIND, CLOSE/CLEAR, and whether they offered), and SIGNS NOW when your offer would win at the round's end as things stand. It also says when your offer is STUCK, or why you can't offer.
  - The card's actions take number keys or clicks.
- **MY TARGETS:** everyone you offered, called or visited (`PortalState.mine`), with the race while it runs and where each went: SIGNED WITH YOU (and the round, `PortalState.log`), SIGNED WITH another school, WENT BACK HOME or LEFT FBS.
- Each advance's hint line says what the round did to your targets: `ROUND 2: 3 SIGNED WITH YOU, 2 LOST (ALA LSU)`.
- **Closed:** advancing round 3 closes the portal and opens MY TARGETS as HOW YOUR PORTAL WENT (round 4, `PORTAL CLOSED`); SIGNING DAY moves on.
- **MY ROOM:**
  - The header reads `ROSTER x/85  HS COMMITS n  ROOM r  OPEN TO TRANSFERS k`, with the hold below it, or a warning when commits run over the plan.
  - Depth by position against its usual count (red under the minimum), who signed and who's leaving.
  - X releases the lowest commit for a spot.
- **LEAVING:** the list above.
- The header shows the budget: `OFFERS 2/9  VISITS 1/3  CALLS 1/6`, or meetings in round 0.
- SPACE (or ADVANCE / CLOSE PORTAL) moves on. The last advance starts next season, and the user's portal stories open its news.
- During the offseason the hub's PREP button reads PORTAL. The title screen's L picks ONE SEASON or DYNASTY.

## Targets and results (PORTAL section of `npm run season`)
**Real-world references** are approximate, from general knowledge, not a verified table:
- Recent cycles have roughly 2,000–3,000 FBS scholarship entrants, on the order of 15–20 a team.
- Most entrants aren't starters.
- About half find a new school at some level, fewer at FBS.

The agreed target here is 10–15 a team, with real spread.

**5 offseasons of one career, every side automated, paired with a no-portal control:**

| Measure | Result |
| --- | --- |
| Entrants per team | mean 12.8, SD 6.8, range 0–35 (10.2 before players reacted to the carousel) |
| Coach departures | 32% of players had a coach leave; they're 43% of entrants; 13 a year follow their coach to his new school |
| Who enters | 81% backups |
| Outcomes | 26% sign, 64% go home (placeholder), 10% leave FBS |
| Flows by entrant overall (tier up / same / down) | 85+: 51/41/40 · 75–84: 83/135/389 · 65–74: 84/182/377 |
| Rosters | never over 85; no position under its minimum |
| Promise spam (the user promises everyone on the leaving list) | every promise judged was broken |
| Time | about 2 s per offseason |

**Starter overall by tier against the control** (T1..T5): `+0.20 0.00 +0.16 +0.79 +2.05` after one offseason, and `+0.76 +0.33 +0.32 +2.52 +6.55` after five. The T1–T5 gap closes by 5.8 points.

**After the portal moved ahead of signing day (2026-11-24), 5 seasons against the old order on the same seeds:**

| Measure | Old order | Now |
| --- | --- | --- |
| Entrants per team | 12.1 | 10.0 (fewer HS freshmen on the chart when it opens) |
| Outcomes (sign / home / out of FBS) | 29 / 42 / 29% | 38 / 48 / 14% |
| Room at open, before entries | often none, some rosters over 85 | about the hold (3–5); never over 85 |
| Starters since the start after 5 (T1..T5) | 0.89 −0.95 1.22 2.08 4.56 | 0.96 −1.44 0.92 2.07 4.33 |
| T1–T5 gap change vs control | −3.61 | −3.31 |

**Three rounds, bigger classes, staffs that hunt (2026-12-01), 5 seasons against the run before on the same seeds:**

| Measure | Before | Now |
| --- | --- | --- |
| Entrants per team | 9.8 (SD 6.0) | 9.6 (SD 6.0) |
| Outcomes (sign / home / out of FBS) | 37 / 48 / 15% | 58 / 31 / 11% |
| Transfers signed a team-offseason | about 3.6 | about 5.6 (first offseason about 7, SD 3.3–3.5, no team at 0) |
| Starters since the start after 5 (T1..T5) | 0.83 −1.23 0.86 2.11 4.29 | 0.93 −1.26 0.74 2.27 4.57 |
| T1–T5 gap change vs control | −3.51 | −3.68 |
| HS signees vs generated level (T1..T5) | +0.7 −0.1 +1.0 +2.1 +4.7 | +1.5 +0.1 +1.1 +2.5 +5.3 |
| HS signed a team | 18.2 | 17.8 |

A user who works the board (offers, calls and visits on would-be two-deep players) lands 4–10 in one offseason; before, often 0–3 (the bottleneck was open spots and position minimums eating them, not the odds).

**Balancing the tiers (2026-12-01, later):** the low tiers rose because tier 5 signed tier 4's HS leftovers at about +5 over its generated freshmen, which alone lifted its starters about 4.5 in 5 seasons. The portal added to it by sending mid-tier backups down and keeping tier-5 stars put. The fixes:
- `RECRUITING.above` (RECRUITING.md): a prospect well over a school's level discounts it.
- The step-up pull (`stage`) and the step-up market.
- Depth bars on thin charts (`depthGap`), which ended about 90 tier-5 bench players moving up every 2 offseasons to backup jobs they never played.
- Raw prospects (RECRUITING.md) and `PROGRAM_DEV` (PROGRESSION.md).

| Measure | Before | Now |
| --- | --- | --- |
| Entrants per team | 9.6 (SD 6.2) | 11.4 (SD 6.7) |
| Outcomes (sign / home / out of FBS) | 58 / 32 / 10% | 51 / 36 / 13% |
| Flows 85+ (up / same / down) | 43 / 24 / 7 | 60 / 41 / 6 |
| Flows 75–84 | 234 / 144 / 205 | 317 / 198 / 257 |
| Starters since the start after 5 (T1..T5) | 0.05 −1.04 0.97 2.19 4.41 | 0.56 −1.39 −0.61 0.10 1.63 |
| T1–T5 gap change vs control | −4.34 | −1.37 |
| HS signees vs generated level (T1..T5) | +0.9 +0.3 +1.2 +2.4 +5.2 | +1.4 +0.7 +0.2 −0.3 +1.6 |
| HS signed a team | 17.9 | 18.2 |

## Flags (not solved)
- **Transfers a team sit near the bottom of the 6–10 target** (entrants 11.4 a team, about half sign). The lever is entering (`entry.base`).
- **The bottom tiers gain less now, but still some:** T5 starters +1.6 since the start after 5 seasons (was +4.4), most of it in year 1 (+3.2, from the generated rosters' first offseason), then it settles. T2 drifts down about 1.4.
  - Buried backups at tier 2–4 are still better than tier-5 starters and drop down to start (65–74: 688 down a run). That's realistic, and it's offset by tier-5 stars stepping up and by tier 5's HS classes now signing near their level.
- **In-state HS signees fell** (T3 50% to 33%, T5 41% to 24%): with the above-level discount, a strong local prospect leaves for a bigger program, and the small school recruits wider for players at its level. Real programs fill about half their rosters or more in-state (San José State about 77%, Georgia about 60%; Notre Dame about 11%). Tried 2026-12-02: a stronger home pull (`home.state` 1.5, `away` 0.1) with the discount cut for a home-state school brought in-state back to T1..T5 20 / 30 / 47 / 50 / 35%, but T5 HS signees went to +2.2, T5 starters to +2.1–2.6 since the start and the T1–T5 gap change to −2.3 to −2.8 (from +1.6 and −1.4), so it was reverted. Local talent staying at local small schools is what lifts the low tiers.
- **Most unplaced entrants go home,** because §7 sends anyone unplaced back when there's room, and with graduates gone there's almost always room (about 59% of entrants go home, almost none leave FBS). Real entrants rarely go back.
- **Snaps promises are judged by starts,** since snaps aren't stored. A backup promised snaps who plays without starting counts as broken.
- **Real-world calibration** of entry and placement rates wasn't researched against a table.

## Differences from the plan
- **Three head-coach rounds** (two until 2026-12-01): round 0 is the leaving list, and the coaches' round runs as it closes. The coaches work again before rounds 2 and 3. A results round follows the last.
- **New tuning beyond the plan:** `lossAversion`, `origin`, `signShare`, and the position-minimum check on offers and returns.
- **Promises** change `mo` directly (see above).
- **Screen:** the PORTAL button replaces PREP in the offseason instead of sitting beside it, and the title screen gained the L option, since nothing could start a dynasty before.
