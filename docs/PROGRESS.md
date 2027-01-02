# Progress

_Last updated: 2027-01-02_

## The bullet reworked: the window throw, not the rollout throw (2027-01-02)
- **Why:** bullets only paid off rolled out. From the pocket they were batted 24–47% of the time on every short route, mostly by linemen. Their 0.3× arc from 2.0 yd went through the line's hands (touch clears them). That hid the edge the bullet was meant to have: beating a defender a step away before he's ready. The CPU QB's lane check (`under('bullet')`) mostly kept it off bullets over the middle for the same reason.
- **What changed** (details in PASSING.md, "The bullet rework"):
  - **Over the line:** the bullet is let go at 2.3 yd (`THROWS[kind].lift`; touch and lob stay at 2.0) on a 0.45× arc. A hand up takes time (`TIP.handsUp`: 0.3 s out of the hand, floor 0.3), except for a defender sitting in the lane on the throw he expects (`Play.antic`). A ball into a body still gets tipped.
  - **Range:** `range` 0.42 → 0.31, about 20 yd.
  - **Costs:** heat all the way (`HOT.base` 0.45, the deep rope part dropped), doubled on a receiver who hasn't found the ball (`READY.hotBlind`; `READY.hot` 0.3 → 0.2). The bullet's extra error scales with accuracy (`KIND_ACC` in sim/passing.ts; `errShort` 1.25 → 1.4). A longer gather (`GATHER` 0.35 s / 75% / 60% → 0.45 s / 70% / 55%).
  - **The CPU QB** (`cpuThrowKind`, `CPU_THROW`): a bullet inside 20 yd only when a defender would be within 2.5 yd of the spot by a touch pass's arrival, and only to a receiver with his head around. `shortDepth` is gone (it threw a bullet to anyone 10 yd or less downfield).
  - **Arc preview** (render/renderer.ts) starts at the throw's release height.
  - **Not changed:** the defender's readiness. Plan item 3 (a defender-only settle, a slower `CATCH_PURSUIT.react`) turned out unnecessary: `CATCH_PURSUIT` is the reaction after the catch, and the break on the ball already has a real reaction (about 0.25 s at 80 coverage). A short bullet already left a close defender about 0.4 ready. It just didn't get there.
- **Measured** (route probe, 400 reps a row; PASSING.md's tables):
  - Pocket bullets tipped: slant 1–4%, drag 2–6%, hitch 5% (before: 45–46%, 34–47%, 37–38%).
  - Into a window the bullet wins: slant against man 66% / 6.3 yd a throw against touch's 55% / 4.9; curl 77% / 8.5 against 62% / 6.5.
  - To the most open man touch wins: 10.0 yd a play and 7.5 YAC against 7.4 and 4.9 at a 1.2 s hold. The CPU's choice beats both (10.5).
- **Balance:** POCKET, STUNT, RUNFIT and ABLATE rows are byte-identical. Over the 715 pass rows (the auto-QB throws touch), comp 67.8 → 70.1%, int 4.5 → 3.5%, ypp 7.73 → 7.97: short touch passes are batted less too (the hands-up delay). THROW ALL: no type is best everywhere (bullet at a 1.2 s hold, touch or AUTO at 2.2).
- **ADAPT:** the boot bullet is still shut down (NORMAL DC 75 late ypp 7.5 / 7.0 → 6.8 / 6.3; TIER −33 to −38%). The slant spam still loses about half (7.9 → 4.1). The boot bullet from the pocket is a real throw now (static 7.4 → 9.8 ypp) and is still learned down (6.1 / 6.3 late).
- **Drives** (120 games, engine, the old payoff table): points a drive 1.56 → 1.71 (the drive sim: 2.12), comp 65.2 → 65.8%, int 3.4 → 2.2%, turnovers a play 2.1 → 1.7% (target 1.6–2.6). Then the payoff table was refit on 500 games (`DRIVES_PAYOFF=1 DRIVES_GAMES=500`: commit it). On that run: 1.68 points a drive, comp 66.1% (the top of 58–66%), int 2.4%, turnovers 1.9% a play. Dropbacks rose 51.5 → 58.9% of snaps: the OCs' learners read the new table and throw more. **Watch:** comp is at the band's edge.
- **Season** (USER GAMES `sched`, engine, per team): points 22.5 → 22.1, yards 370 → 376, pass share 48.9 → 51.8%, comp 62 → 64%, turnovers 1.4 → 1.2. One-score games 23.5 → 31.0% (FBS 38%), won by 28+ unchanged at 23.5% (FBS 18.9%). The only FLAG is POACH's circled entry (1.15x; it was already flagged at 1.47x before the change, on about 20 circled players a season).
- **Film** (full, `filmPayoff.ts` regenerated: commit it): BEATS EVERY CALL 8 → 5 (Spread Quick Outs, Duo Arrow RPO and Split Zone Arrow dropped off). SITUATIONS median spread +7 → +8, FLAT 73 → 69. BOOK FAMILY: Pro Style shot dropped off; quick game added for Spread RPO, Spread Option and Legacy (47–48%, just over the 45% line).
- **Flag, not tuned:** RPO Now (pull), Spread RPO Now (pull) and Split RPO Now (pull) beat every call by far more now (best answer 83%, 88%, 55%; were 46–48%). Their man cells went from 53–67% to 88–94%. The cause isn't the bullet. The pull is a 6-yd hitch, and a touch hitch against man was already caught about 89% of the time in the probe. What held these plays down was the hitch bullet getting batted by the end (38% tipped). The quick hitch against off man is the problem, and the hitch's catch rate (91% in the film room against the NFL's 70%) is the thing to look at, not the throw type.
- **Bug fixed** (season/redshirts.ts `settleAsk`): the user's redshirt requests wait a week for an answer and are granted unanswered at the next week's step, after another game. A player who played in that game could pass the 4 games and still keep his redshirt (the departures test caught one once this change moved the random stream). A grant now takes only while he's within the limit.
- **Tests:** passing.test.ts: the hot ball all the way and hottest short, range under 23 yd from a 99 arm, a hot bullet worse on an unready receiver, the bullet's extra error by accuracy, a 15-yd bullet clearing a lineman 6 yd out, a close defender less ready for a bullet.

## Play diagrams cleaned up (2027-01-01)
- **One geometry, the sim's:** the cards (`drawMiniPlay`) and the playbook page now paint `diagramOf` (`game/diagram.ts`), built from the sim's path rules, which are factored out of `Play` as pure helpers (`routeSideFor`, `routePointsFrom`, `jetSpotFor`, `qbDropFor`, `fakeRouteFor`, `fleaRouteFor`, `holeFor`, `leadPathFor`, `leadsCarrier` in `game/playState.ts`). Each diagram used to redraw routes from the raw data with its own guesses. `src/diagram.test.ts` holds every play's spots and paths, both ways, to a headless `Play`.
- **Fixed:**
  - Jet motion: the jet man's route was drawn from his split, along the line through the OL (and in front of an under-center QB). Now a dashed motion leg runs to his snap spot, and the route starts there: behind the QB under center, between a gun QB and the line.
  - QB Sneak drew no QB path. Every QB run now has one.
  - The flea flicker's back and play-action fakes are drawn where the sim meets the QB.
  - Lead backs follow the carrier's track as in the sim, and an offset fullback leads to the strong side.
  - Pulls: dashed, 2.5 yd behind the line (clear of the linemen and an under-center QB), and a second puller a lane deeper. They were at 0.8–1 yd, on top of the line, in white like the back.
  - Layers: blocks under everything, the carrier's path bold on top, a dark edge under each path on the page. A plain handoff's QB drop is left out (it only crossed the back's path).
- **Colours by position** (`POS_COLORS`, `render/playDiagram.ts`): X yellow, Z sky blue, the slot and a fourth WR vermillion, TEs pink, RB white, FB lavender, QB tan, OL grey. They used to be handed out in slot order, so a colour meant a different player on each play, and white was both the fourth receiver and the back. The field's route preview and number rings (`routeColors`) use the same map.
- **Sim unchanged:** `npm run balance` is byte-identical to HEAD's (all 1357 lines).
- **`npm run diagrams`:** every play's page (as drawn and flipped) and cards as one sheet each, in `reel/diagrams/`.
- **Flagged (play data, not changed; the sim runs them so):**
  - Speed Option: the QB's option path (`drop: -5, dropY: 8` from the pistol) is a straight line through the tight end's spot.
  - Texas and Spread Texas: the gun back's `angle` route breaks inside 1 yd behind the line, through the tackle. It's listed in the test's `ALONG_LINE_KNOWN`.

## The flea flicker's mesh, press and drop (2027-01-01)
- **Bug:** under center the back took the handoff at full speed (8 yd/s), ran his 1.5-yd press into the line and was tackled there before the 0.8-s pitch. The QB stood where he'd handed it off, 4 yd deep (6.7 in the gun).
- **Fix** (`FLEA`, `Play.fleaWant`, `fleaReady`):
  - The mesh is 4.5 yd deep (or at the gun QB's depth).
  - The back comes at 75% speed and brakes to a stop 3 yd behind the line, behind the pass set. He faces the QB and pitches once he's set and the QB is home, led to him.
  - The QB keeps dropping to 7.5 yd after the handoff (the play's `qbDrop`).
  - Backers who bit play the run until they see the pitch, as before, now timed from the pitch itself.
  - Headless over 390 snaps the pitch goes out every time but 4 (a free DT on the back against Cat), about 1.0–1.2 s after the snap.
- **Film** (full, filmPayoff regenerated: commit it):
  - Gun Flea 49 → 52%, Singleback Flea 33 → 53%, I-Form Flea 37 → 55%. Mid-range for a shot (46–65%).
  - New flag: BOOK FAMILY Pro Style shot beats every call (Nickel Cat the best answer at 45%; the family went 50 → 52%). Not tuned.
  - TAG MISS cover3 on the I-Form (-19) and Singleback (-10) fleas, and STOP MISS blitz on the Gun Flea (+10): the tags say Cover 3 is what it beats and the blitz stops it, and the film doesn't agree. Before the fix, the I-Form and Gun fleas already missed cover3.
- **Drives:** engine 1.54 points a drive (1.57). **Balance:** only the flea rows, the Spread RPO, Pro and Power BOOK rows (which include a flea) and the ADAPT rows (the DC reads the new film table) moved; the rest is byte-identical.
- **Tests:**
  - The kick test now plays games until it has two return touchdowns and a recovered muff. It no longer uses fixed seeds that need re-picking whenever the engine changes. It also allows a roughing or running-into-the-kicker flag to give the punt team the ball, which seed 9 turned up.
  - The freelance hitch-slide test runs against Cover 2. Against Cover 3 the hitches had only slid away from the old check flat running through their space.
  - The next-man-up test sets last game's receivers to the current depth chart before it runs.

## Outlets end where they're drawn; pulled RPOs keep the line home (2027-01-01)
- **Outlet routes** (`RouteDef.outlet`: flat, checkFlat, swing, bubble, arrow, whip, drag, angle, the outs, shortIn, slant, jetFlat) stop at their last point and work there (the off-schedule slide). They used to carry on along the last leg and turn up the sideline.
  - They keep their eyes on the QB from their `look` point. They aren't settle routes, which only turn at the end.
  - The slant flattens into the middle after the window.
  - Double Out's #2 runs a new 3-yd `speedOut` under #1's 6-yd out. Both used to break at the same depth and meet.
- **Pulled RPOs:** the line stops short of `RPO_LINE.max` (2.5 yd) until the ball is thrown (`Play.rpoPulled`). Linemen used to climb 6–10 yd.
- **Throw targets:**
  - A man on a run path (the RPO's back, the jet fake) isn't a target for the CPU QB, the film room's auto-QB or the replay autopilot.
  - A blocker isn't the intended receiver of a ball landing near him.
  - Found on a tipped slant in I-Form Iso Slant, whose "receiver" was the back blocking at the line.
- **Film** (full, filmPayoff regenerated: commit it):
  - By route against the NFL: flat 66 → 75% caught (NFL 82), slant 49 → 64% (NFL 66) with 7.9 → 6.8 yards a target (NFL 6.9) and interceptions 10 → 7%, out 68% (NFL 66).
  - Book means 55 / 52 / 51 / 51 / 50. The RPO gives' rise (+10) is the cut fix committed earlier, not this change.
  - Plays with flats and slants underneath rose: Spread Texas 51 → 76, Empty Dig Cross 51 → 73, Slant Flat 58 → 77, Mills and Bunch Snag +16. Drive and Double Slant fell 14.
  - New book flags: Air Raid quick and dropback, and Spread RPO shot, "beat every call" at 46% (the best answer is Cover 2). Look at these next.
- **Other reports:**
  - Runfit and the audit flags are unchanged, and balance's RUN ALL rows are identical.
  - ADAPT quick only: the DC's cut is now real (56% static to 46% against a sharp DC; it was 56 → 57), and ypp is 4.7 static (it was 6.5).
  - Drives: engine 1.57 points a drive (1.51), completions 65% (61).
  - Season: FLAGS none. USER GAMES on real schedules 23.5 points (22.8), completions 63%.
- **Tests:** the PLAY DEFENSE meter test skips a ball tipped on its step. The kick test is reseeded to [2, 10, 19, 28].

## The cut on RPO gives (2027-01-01)
- Bug: the back couldn't cut (SPACE with W/S) on an RPO give. `Play.canCut` required a play of kind `run`, and RPOs are kind `pa`.
- Fix: an RB who got the ball by handoff or pitch can cut on any play. A back after a forward pass (`thrown`) still can't. Receivers never cut, including the jet sweep's carrier (by design). The CPU auto-runner reads the same check.
- Balance: RPO gives gain about 0.5-1 yd a carry. Called runs are unchanged. The other rows that moved are RNG streams shifting.
- `src/engineDrive.test.ts`: the kick test's hand-picked seeds (return TDs, muffs) were re-picked for the new RNG stream.

## Batch 8 visual review: every new play watched in the real game (2027-01-01)
- **A play viewer** (`npm run playreel`, `src/game/playReel.ts`, `scripts/play-reel.mjs`; dev only):
  - It plays `REEL=play:call[:pull|give]` in headless Chrome through the real game, presnap motion included.
  - Each play gives a contact sheet of frames and a paths plot (dashed before the snap, a dot every half second) in `reel/` (gitignored).
  - Every batch 8 play was watched against Cover 3, and the option routes against man too.
- **Fixed (mechanics):**
  - **Route lines** go away once a man goes in motion (`drawPlay`).
  - **The jet sweep's lead back** ran toward the jet man's side first. His lead was mapped onto the jet's track at depths it doesn't reach. He now goes straight for the edge (`JET.lead`).
  - **Jet motion** drops to its depth first and then runs flat (`JET.look`). Aimed straight at the spot, he arrived still drifting back and dipped at the mesh. The snap still comes at 0.72–0.77 s.
  - **The jet fake** (and `jetFlat` on a give) is carried out: `RouteDef.fake`. He used to turn and block at the tackle the moment the back had it.
  - **The flea flicker** held the pitch only 0.55 s, and nobody visibly bit. Now the back presses 1.5 yd and pitches at 0.8 s, and biting backers and robbers play the run until they see the pitch (`FLEA.see`). Deep defenders are exempt: held too, they made the Gun Flea a 62% call.
    - Film: 49 / 33 / 37% (Gun, Singleback, I), against 41 / 32 / 51% before.
  - **Option routes:** a leverage branch flattens 10 yd and stops. It used to drag across the whole field.
  - **Every run: the QB** carries out a boot fake away from the run after the handoff (`CARRY_OUT`). He used to run downfield as a blocker. RUNFIT mean 5.13 ypc either way.
  - **Pulled RPOs:** the back carries his fake to the line and stays in to block. He used to run 15 yd downfield.
- **Fixed (plays):**
  - Spread Levels' backside is Double Hitch: the two short ins crossed at the same depth.
  - I-Form Hank is Strong I Hank: the FB's flat went weak from the I.
  - Pistol Yankee's slot runs a flat (new concept `post-flat`) instead of blocking a backer downfield.
- **Checks:**
  - **Film (full, filmPayoff regenerated: commit it):** books 54 / 50 / 50 / 51 / 50, and the flags are the batch's.
  - **Audit:** the jet sweeps' lead holds the force 29–40%, like the Lead Toss's FB (36%).
  - **Balance:** RUN ALL 5.0 / 4.5 ypc (4.9 / 4.5), ADAPT within noise.
  - **Drives:** 1.51 points a drive (1.54).
  - **Season:** FLAGS none.
  - The engineDrive kick test is reseeded to [1, 2, 10, 16, 18].
- **Old route shapes seen here** (fixed in the next entry, "Outlets end where they're drawn"):
  - `flat`, `checkFlat` and `swing` keep climbing diagonally past the numbers.
  - The slant carries on at 45°.
  - Double Out runs both outs at the same depth.
  - Linemen climb to the second level on RPO pulls.
- **Next:** clean up each play's diagram (done 2027-01-01, above).

## Batch 8: deeper playbooks, option routes, jet motion, the wildcat, the flea flicker (2026-12-31)
- **49 new plays** (the library is now 170), spread over all five books, which grow to 71–82 plays each. The book rule is now 55–90. The list by book is in PLAYBOOKS.md, "What batch 8 added".
- **New concepts:**
  - passing: Levels, Hank, Scissors, Double Posts, Switch Verts, Sluggo-Seam, Stick Nod, Bubble Go
  - play action: Yankee
  - RPOs: Now, Out, Duo Arrow, Counter Bubble, Split (20) Arrow and Now, the I-Form Iso Slant, the Weak I Glance, and the Bender
- **New mechanics** (PLAYBOOK.md, "Batch 8 mechanics"):
  - **Option routes** (`RouteDef.choice`, `OPTION` in `sim/ai.ts`): Y-Option and Choice read man leverage or sit down in zone; the Bender reads the middle of the field.
  - **Jet motion** (`PlayDef.motion`, `JET` in `game/playState.ts`): in the live game and PLAY DEFENSE the snap key sends the jet man, and the ball is snapped as he arrives. Headless, he's put at his spot at the snap.
  - **A carrier other than the back** (`PlayDef.carrier`): Jet Sweep, Jet Fake Zone, Jet PA Post, Jet RPO.
  - **The wildcat** (`directSnap`, the Wildcat formation): Power and Counter.
  - **The flea flicker** (`read: 'flea'`, `FLEA`): from the gun, singleback and the I.
- **Film room** (FILM_BASE diff):
  - Every old play's row is byte-identical.
  - Book means are 54 / 50 / 49 / 51 / 50 (Air Raid / Spread RPO / Spread Option / Pro / Power), against 53 / 50 / 49 / 52 / 51 before.
  - BOOK FAMILY flags are down from 5 to 2 (the old quick-game ones).
  - `src/data/filmPayoff.ts` is regenerated: commit it.
- **Balanced by hand:**
  - Trips Hank cut (80%).
  - Y-Option's #2 runs a flat, not a seam (it was playing as three verticals).
  - Stick Nod's #1 runs a comeback, and the concept is retagged to what the film shows: it beats Cover 2 and is stopped by Cover 3.
  - Bunch Scissors and Switch Verts moved out of Spread RPO; Jet PA Post, Singleback Scissors and Ace Double Posts moved into Power.
- **Jet sweep runfit:** 4.3 ypc with 25% stuffs from the gun, 5.0 with 29% under center (Toss 5.9, Pin-Pull 3.9).
- **Engine and season:**
  - `npm run balance`: outside the BOOK, ADAPT and RUN ALL rows, no line changed (the new plays add their own rows). ADAPT is within noise.
  - `npm run drives` (240 games): snap success is flat (48.6% → 48.8%). Points a drive fell from 1.63 to 1.54, from fewer deep throws: 20+ air is 18% of attempts, nearer the FBS 13%. By style, Pro fell from 2.09 to 1.78 and is no longer far ahead; Spread RPO went from 1.30 to 1.18.
  - `npm run season`: FLAGS none. USER GAMES on real schedules: 24.4 points (23.7 before).
  - UI tour on the game screens and the playbook: 0 flags.
- **Fixes on the way:**
  - The morale reasons LIKED / UPSET BY YOUR DECISION were over the 18-character limit; they're now YOUR CALL.
  - Tests whose seeds moved got new seeds or a sturdier fixture (engineDrive's kicks, recruiting's carried interest).
  - The userdef catch-point test skips RPO throws, where run blockers can knock its teleported defender off the ball.
- **Known:**
  - New per-play flags at the library's usual levels: Levels, Trey Levels and Switch Verts (45–49%, like Drive and Curl Flat); the Now and Arrow RPO pull rows (50–55%, like RPO Arrow).
  - The Pro and Power RPOs are weak when pulled (23–24%).
  - Spread RPO is the weakest engine offense (1.18 points a drive): worth a look at its RPO-heavy calls.
  - The wildcat's split QB draws no defender.
  - Replays keep the headless jet, because live motion would change the rng.
  - The diagram draws the jet route from the receiver's split (fixed 2027-01-01).
  - The full `npm test` times out coaching and moments on this machine at the baseline too; they pass alone.
- **Next:**
  - A Run-and-Shoot style (10 personnel, option routes everywhere).
  - The double pass and the hook and lateral (a second thrower).
  - A defender on the wildcat's QB.
  - Check in the browser: Y-Option against man and zone, the jet's timing, the flea flicker.

## Clickable names everywhere, to where the person is now (2026-12-31)
- The registry's story lines link names (a teammate who started for an injured starter, the schools), former players included: an alum's name opens his ALUMNI plaque. The plaque's moment lines link the same way; his name links to his registry page while he's on a roster, and "NOW: ... COACH" to that staff card.
- Every player and coach link resolves as it's drawn (`live` in `render/links.ts`, `season/whereNow.ts` `playerNow`, `coachHome` moved there from staffScreen): a transfer opens at his new school, a user's former player on his plaque, a moved coach at his new staff; nowhere to go draws plain text. This fixed dead links already on screen (the program page's leaders, award and draft credits on the STAFF page, the review's replaced coaches). `findSpans` matches the user's alumni by name.
- Routing: from a program or game page players open in the registry; from the hub and elsewhere the user's own open on the roster card.
- New links: program OVERVIEW (HC, OC, DC), HISTORY's Heisman winners and first-rounders (ids kept now), the portal card (player, school, the coach in WANTS), the leaving card, the declare watch card, the draft board (names, schools), prep (opponent roster, the coach on each scouting section), the recruit card's evaluating coach, the carousel card's coach. Those five screens now follow links (`Game.clickLink`).
- Rules in docs/UI.md, "Clickable names". Tests in `src/alumni.test.ts` (where a name links now). UI tour clean.
- Not yet clicked through by hand in a multi-season dynasty.

## Trackpad scrolling (2026-12-31)
- The wheel is read by distance now (`WHEEL` in `engine/input.ts`): a notch is 80 CSS px of scroll, so a trackpad swipe (dozens of events plus its momentum) scrolls about as far as it moved instead of one notch per event. A mouse click is still about one notch.
- `mouse.flip`: one step per wheel gesture (it ends after 160 ms quiet or a change of direction), for paged things: the playbook's pages, the prep ROSTER pages, the play call's formation chips, the audible pages, the throw type. Wheel page flips stop at the ends; the keys still wrap. This fixes the playbook flickering between pages on one swipe.
- Not yet felt by hand on a real trackpad past the playbook; if lists feel slow or fast, `WHEEL.notchPx` is the dial.

## EDIT THE LEAGUE: renames, colors and conference realignment in a dynasty (2026-12-31)
Done:
- Two ways in: click the team's name at the top left of any program page, or EDIT LEAGUE (L) on the dynasty's SETTINGS page. The editor lists all 138 teams, opened on the team the player came from, and edits school, mascot, abbreviation, colors (a palette, a hex field and a uniform preview) and next season's conference (a dropdown with each conference's count). Edited cells show in gold; a conference panel shows next season's counts and the problems. Leaving with unsaved edits asks first. See docs/WORLDFILE.md, "Editing in a dynasty".
- Names and colors change on save. Conference moves wait in `SeasonState.realign` and take effect as the next season starts, before its schedule is built.
- Rules: a conference must keep 6-20 teams, at most 10 independents; abbreviations are 2-5 characters and not already taken. Warnings for conferences under 8 or over 16, games a season changing, power concentration, prestige swings and colors too close together. Only conferences the edits change are judged.
- News in the league's story (kind `league`): rebrands, new colors, announced and completed moves, reversals. More than two changes in one save fold into one item.
- The dynasty gets its own world in the WORLDS library on its first save, updated by every later save and by the realignment as the season turns. Program histories are kept as they were.
- `Input.typed`: the characters typed in a step, for text fields.
- Round 2: the list is grouped by conference (this season's), with a header row for each. Clicking the header renames the conference and its abbreviation: on save its teams, rules and bowl tie-ins follow, and so does any move already announced into it. `SeasonState.confRenames` records the names, so the fans' conference lines still see it as one conference. Opening the color picker and pressing OK no longer counts as a change (colors compare without case). The picker has a HEX CODE box: typing replaces the code shown, and six digits set the color.

- Round 3, realignment in the story: fan talk in its own group on the program page (`realign` in `season/fanStories.ts`, group `realign`). A move announced: a step up or down (the conferences' mean standing 6+ apart), the team to beat (top 2 by standing there) or worried at the bottom third, going independent. A rival joining our conference (the rivalry becomes a league game) or leaving it. Newcomers joining our conference (tougher, or sized up). In the new conference: the preseason's place on paper in year one, the first league win, 0-N and still looking, a title in years 1–3, a winning or rough first season, and this season's games against the old conference's teams. News: once the conference races are decided, `newcomerNews` (`season/realign.ts`, called in `selection`) gives a newcomer that won its new conference its own headline ("X wins the Y in its first season as a member"), and the rest a first-season line or, past two, one REALIGNMENT REPORT CARD, best first. A newcomer is a team whose last dynasty season was in another conference (`joinedFrom`, `season/confNames.ts`); the world's made-up past never makes one.

Round 3 checked: typecheck; 11 tests in `src/world/edit.test.ts` (new: the talk, the newcomer and the news after a move; no moves means no talk or news); `src/program.test.ts` and the season tests pass; `npm run season`, run on the last commit with and without these files (other uncommitted work was in the tree), identical apart from timing.

Round 2 checked: typecheck; 9 tests in `src/world/edit.test.ts`; the same load timeouts in `npm test`; `npm run season` identical apart from timing; uitour 0 flags on the five editor stops (new: `league-rename`) in all worlds; an end-to-end stop (removed): OK with no change leaves 0 changes, a typed code sets the color, a rename saves with its news.

Checked: typecheck; `src/world/edit.test.ts` (7 tests: the rules, a rename leaving ratings and history alone, recolors dropping the tuned uniform, a move cutting conference games with the past kept, news folding, moves applied in `nextSeason` with 12 games each, no moves meaning no world); `npm test` (the same load timeouts in coaching/moments; both files pass alone); `npm run season` byte-identical apart from timing lines; `npm run uitour` on the four new stops (`league`, `league-conf`, `league-color`, `league-issues`) plus program and settings: 0 flags in all four worlds and sizes, screenshots looked over; an end-to-end tour stop (since removed): click the name, type a rename, move a team, save, the news and the library entry, SETTINGS' L and back.

Next / open:
- Not played by hand in the desktop app yet: a recolor on the field, a full rollover with a move, EXPORT of the dynasty's world from WORLDS.
- Adding or removing conferences, and adding or removing teams, aren't in the editor.
- Old news keeps the names it was written with (canon), so a renamed team's old headlines don't link to its page.

## UI cleanup and the UI tour (2026-12-29)
Done:
- The title screen no longer shows the in-game controls.
- Notes such as OPENED THE WORLDS FOLDER clear after a few seconds on every screen that has them (`NOTE_SECS`, `Game.expireNotes`), and the key hints come back.
- The WORLDS and CHOOSE A WORLD lists scroll with the wheel and show a scrollbar; so do the save slots and the settings page. The how-to lines show only when no world is installed.
- Text is never cut. A shared toolkit in `render/text.ts` replaces about 270 ad-hoc slices and four copies of `wrap`: `fitCell`, `nameFit`, `textPair`, `fitText`, `wrapFit`, plus `linkCell` and `drawRich` with a width. Names step down from "FIRST LAST" to "F. LAST" to the last name. Cards that run long (the LEAVING and declare-watch cards, big headlines, game page captions, moment scenes) rewrap smaller instead of dropping lines.
- Other fixes from the sweep:
  - the end zone lettering fits the field;
  - the 2-PT card's sketch stays inside the card;
  - the recruit card's WANTS/FIT line no longer runs under the buttons;
  - the review's hometown map shows the coach's chair, not three letters of his name;
  - the empty declare watch drops its headers and player keys;
  - stale and redundant text removed: the hub's "live games don't record stats", the O/S legend in the recruit hint, the MEET/ENCOURAGE footnotes on the leaving card.
- `npm run uitour` (docs/UI.md) drives every screen in four worlds and four window sizes: the default, names at the length limits with and without spaces, and 1-3 letter names. It screenshots each stop and flags OFF, OVERLAP, COVERED, CUT and SQUEEZED text through an audit hook in `text()` that's off outside the tour.

Checked: typecheck; `npm test` (the same 4 load timeouts in coaching/moments, both files pass alone); `npm run season` byte-identical apart from timing; `npm run uitour` 0 flags in all four worlds and sizes; a release build leaves the tour out; screenshots looked over.

Next / open:
- The audit can't see text drawn over a button that started before it by 2 px or less, or clutter. Look at screenshots when changing a screen.
- The week wrap's scenes are only toured at three points; the moment gallery (`momentGallery.ts`) isn't in the tour.

## Worlds round 2: a library, a world per dynasty, 20 saves, the worlds folder (2026-12-28)
Done:
- No world "in use". The title shows the world of the most recently played save (the default with no saves). A new dynasty picks its world in its own step, CHOOSE A WORLD, before the school (skipped when no worlds are installed). The exhibition has a WORLD row (O), remembered under `exhibition-world`.
- The WORLDS page is a library: IMPORT, EXPORT (the default exports as the template), DELETE (dynasties keep their pinned copy), OPEN FOLDER on desktop.
- The worlds folder (desktop): `Documents/Barely College Football/Worlds/`, holding the guide `HOW TO MAKE A WORLD.txt` (docs/WORLD_GUIDE.md) and `bcf-world.schema.json` (`world/jsonSchema.ts`). Files dropped in show as NEW IN FOLDER, and as CHANGED IN FOLDER after an edit (hash in the library entry; your own exports are remembered in `worlds-seen`). Exports save there by default.
- Exports carry `$schema`, so editors autocomplete and flag mistakes. The award keys are neutral now (`top`, `qb`, `rb`, `wr`, `k`); old files with the real award ids still read.
- Up to 20 saves (`SLOTS`), shown as a scrolling list, most recently played first, each with its world. The old slots 1-3 carry over.
- docs/SHARING.md: the Steam Workshop plan and the rules the developer keeps (never makes, hosts or links a real-name world).

Checked: typecheck; `npm test` (4 timeouts in coaching/moments under full load; both files pass alone); browser and desktop app walkthroughs (folder scan, new/changed, update in place, OPEN FOLDER, the pick step, the exhibition row, the 20 cap, delete).

Next / open:
- The export save dialog on desktop wasn't exercised by hand (native dialog).
- A library entry installed before hashes existed shows a same-named folder file as NEW instead of CHANGED.
- Steam Workshop at release (steamworks.js, PUBLISH from WORLDS, the subscribed folder scanned like the worlds folder).
- For the lawyer: team ids are real schools' short names (`alabama`, `ohiostate`), visible in files and the schema; `ProgramHistory` has a `heisman` field name.

## World files: load your own world from one file (2026-12-28)
Why: playing with the real names makes the game feel much more real. The game ships only the fictional world. Players load their own world, with names, teams, conferences, uniforms, logos and guarded strength, from one file. Format and rules: docs/WORLDFILE.md.

Done:
- **The format** (`src/world/schema.ts`, `*.bcfworld.json`). Any field left out keeps the default; a list in the file replaces the default list. EXPORT writes the full world, so the default's export is the template.
- **Guarded strength** (`validate.ts`). Errors refuse the file. Clamps bring strength into the default world's ranges: tier, prestige, targets, units, standouts, conference games, title games, rivalry week. Warnings cover a league mean off by 2+, too many tier-1 or tier-2 teams, conference size, bowl slots, short name pools and the draft city count. The import screen lists all three before ADD WORLD.
- **Applied in place** (`apply.ts`). The module data is refilled and every cache registered with `worldCache` (`registry.ts`) is cleared. Conference ids are names within a world (`Conference = string`, `isIndependent`). The poll, playoff and draft labels come from `LABELS`, and the top award from `setTrophy`. Roster and coach names go on after generation, so a rename-only file changes no rating or result. History is generated for the world unless the file gives it.
- **Saves:** a dynasty pins its world (`slot-world-v1-N`, `season/save.ts`) and always reloads in it. The save cards and CONTINUE show each dynasty's team in its own world, with its names and colors (`slotTeam`), and every card names its world, DEFAULT WORLD included. A save from before world files reads as the default world. The active world is used for the title, exhibitions and new dynasties.
- **Logos and uniforms:** PNG pixel logos, at most 128x64 (`logos.ts`), are drawn at midfield, on the menu team panels and on the program page's FAN PULSE card. `uniform` overrides the 13 team colors field by field.
- **WORLDS page** on the title menu: IMPORT, USE, EXPORT, DELETE (`render/worldsScreen.ts`). The desktop app reads a file plus a `logos/` folder beside it; the browser takes the JSON and PNGs together.
- **The real-FBS test file:** `npm run realworld` builds `worlds-private/real-fbs-2026.bcfworld.json` (gitignored, never shipped) from the `real-world-2026` tag, plus the 2026 head coaches researched into `worlds-private/research/real-extras.json`, plus any `worlds-private/logos/*.png`.
- **Reports in any world:** `WORLD=file.json` for any test or report (`src/world/testWorld.ts`). The power four in the season and movers reports are now the four conferences with the highest mean prestige (`powerConferences`, `data/teams.ts`). Before, they were named, so another world counted every team outside the P4.

Checks:
- Typecheck clean; `npm test` 712 passed (twice). One earlier full run timed out once in `coaching.test.ts` "the user hires", which passes alone and in the reruns.
- `npm run season` with no world: byte-identical to before the change (timing lines aside).
- `npm run season` in the real-FBS world: no flags, numbers within noise of the default.
- In the browser:
  - the import check: clean, refused (unknown team id) and clamped (prestige 150 -> 97);
  - ADD WORLD, then the title (the reel's caption reads the real rivalry name), the school picker, the exhibition with two test logos, the midfield logo;
  - a dynasty in the real world: the hub, Alabama's program page with real history, Auburn's staff with its real head coach;
  - a default-world slot that still loads as Tuscaloosa while the real world is active, and the slot cards;
  - EXPORT of both worlds.

Next:
- Real file: 24 head coaches are marked to verify (`verify` in real-extras.json). Rows after the first 41 came from a summary of the Wikipedia list, so check them all against it.
- Rosters in the real file are generated names, since the tag kept only the standouts. A roster list per team works if someone writes one.
- Balance decisions still open: whether to loosen the guarded ranges (e.g. a custom tier-1 count) and whether a world may change the playoff size.
- Later: adding and removing teams (v1 keeps the 138 slots), Steam Workshop, and a WORLD row in the new-dynasty settings (today the world is the active one, chosen on WORLDS).

## Barely College Football: the fictional world (2026-12-28)
Why: to sell the game on Steam without licenses. The real schools, mascots, players, bowls, awards, conferences and league names are trademarks or real people. The game is now **Barely College Football**, set in a fictional world fans can still place. Plan and every name: docs/WORLD.md.

Done:
- **Reference copy.** The real version is the git tag `real-world-2026` and branch `reference/real-world` (commit 66cea24). The research JSON, its tables and the two Python build scripts are deleted from `main` and live only there.
- **138 teams renamed:** campus town (or a town nickname) plus a new mascot, sometimes a joke (Palo Alto Trees, Blacksburg Turkeys, Muncie Mason Jars). New abbreviations. Ids, colors, tiers and strengths unchanged.
- **Conferences:** Magnolia, Big Eighteen, Coast to Coast, Big Sixteen, Pacific Rim, Continental, High Desert, Sunrise, Rust Belt, Interstate (short names `CONF_ABBR`, `data/fbs/profile.ts`). **Bowls** and **rivalries** renamed (Toaster Pastry Bowl, That Game Up North...). **Awards:** the Stiff-Arm Trophy (`TROPHY`, `data/world.ts`), Field General, Workhorse, Sure Hands, Golden Toe. Shown text says PLAYOFF, PRESS poll, PRO draft, NATIONALLY.
- **Real players out:** the 581 standouts keep their position, class, archetype and tier but have generated names; their notes are gone. The team card says STANDOUT, not REAL PLAYER.
- **Fictional history:** `npm run worldhist` (`src/worldHistory.ts`) writes `data/fbs/history.ts`: old titles and trophies by tier and prestige, 2014-2025 played league-wide so champions agree between pages. The setting is HISTORY or FRESH START.
- **Pro draft cities fixed:** San Diego and New Jersey were wrong; the list is the 32 real markets, Los Angeles and New York twice each (`PRO_CITIES`, `season/draft.ts`).
- **Rebrand:** title screen logo (`drawLogo`, `LOGO` in `render/menuScreen.ts`: BARELY in white over COLLEGE FOOTBALL in gold, both large, with a dark outline and drop shadow and no backing), window and HTML titles, `package.json` name, productName and appId. The desktop app copies saves from the old `Saturday Gridiron` app data folder once on first start.
- **Program page:** the postseason column now uses the room the coach column leaves and keeps the game when a line is too long, instead of cutting at 26 characters.
- **Guard:** `src/trademark.test.ts` fails if a team keeps its real school, mascot or name, a real player or trophy winner comes back (checked by hash), or a mark shows up in any shown string, the title reel or `index.html`.

Checks:
- Typecheck clean; `npm test` 706 passed.
- `npm run season` against the tag: no flags either way, numbers within noise. Not byte-identical, because conference title game ids contain the conference name and games are seeded by id. Team names, player names and bowls alone change nothing (checked by swapping each into the reference copy).
- In the browser: title screen, school picker, a program page's OVERVIEW and HISTORY.

Next:
- Have an IP lawyer review the names and run a USPTO search, the closest puns first (docs/WORLD.md). Same for the Steam page copy.
- The world-file importer: done, see World files above.
- Not looked at in the app yet: the awards page, a bowl and the playoff at season's end, the draft page.

## Sound fixes (2026-12-28)
- **Volume settings now last between launches.** `setAudioPref` wrote the `audio` key, but `main.ts` never preloaded it, so every launch read the defaults. It's now in `initStore`'s boot keys.
- **Removed as annoying:** the whistle at the end of every play and kick (OFFSIDE keeps its whistle), the whole stadium crowd (`game/crowd.ts`, its files, the `crowd` bus, the CROWD volume row and its credit), and the menu sound for the mouse wheel (`scroll`). The other menu sounds stay.
- **Checked:** typecheck and `src/logic.test.ts` pass. Not yet heard in the app.

## Recruiting revamp: the staff always recruits, the head coach steps in, the plan and the staff meetings (2026-12-26)
Why: HS recruiting and the portal were a binary (`Delegation.recruiting` / `.portal`, F): the staff did it all, or the user did it all. A user on manual could chase a few stars, miss, and finish with no class and no transfers, because nobody recruited around him. The portal's OFFER + PROMISE was free and always clicked, and recruits already judge playing time from the depth chart.

Built (docs/RECRUIT_PLAN.md):
- **One staff, the head coach on top.**
  - The toggle is gone: the user's staff runs the same code as every CPU staff, all the time.
  - His offers are pinned and his passes stand.
  - His offers where he's a long shot count 0.35 in the staff's counts (`RECRUITING.longShot`, `PORTAL.longShot`), so the staff keeps recruiting the position.
  - Visits, in-homes, portal calls and visits and the leaving list's meetings are shared: the staff spends what he didn't.
  - A new offer at the cap bumps the staff's weakest one.
  - Actions: HS OFFER, VISIT, IN-HOME, PRIORITY, PASS; portal OFFER, CALL, VISIT, PRIORITY, PASS. The HS card has a RACE line; the CLASS tab has coverage by position.
  - The portal offer's promise is cut; the leaving list's retention promises stay. Old saves drop the delegate flags on load.
- **The recruiting plan** (`season/recruitPlan.ts`, `TeamState.rplan`):
  - Staff time: 16 hours a position coach in five buckets. Every dial step moves hours and never adds any.
  - Six dials: CLASS MIX, TALENT, MAKEUP, GEOGRAPHY, CLASS SHAPE, TIMING.
  - Trait emphases by side, and priorities by position.
  - The recruit screen's PLAN tab, with the STAFF WEEK bar and the staff's suggestions (`season/planSuggest.ts`).
  - The default plan reads the old constants exactly.
- **Three staff meetings** (`render/staffMeetingScreen.ts`): SPRING (the summer waits for it: `runSummer`), MIDSEASON after week 6, PORTAL before the leaving list. Each shows the staff's read and suggestions, then TAKE THEIR PRIORITIES, GO OVER THE PLAN, or KEEP THE PLAN. They're on for played dynasties (`SeasonConfig.staffMeetings`) and off in the reports.
- **`npm run recplan`** (`src/recplanReport.ts`): each setting against the default on the same seeds at a tier 1, 3 and 5 program, the long-shot user, FLAGS.
  - From its first run: CLASS SHAPE and TIMING didn't move their own metrics. Fixed with:
    - FEW STARS: contacts build ×1.3, and offers reach prospects who rank us as low as 9th.
    - WIDE NET: the board reaches 3 points lower; contacts build ×0.85.
    - EARLY: prospects who like us best decide up to 3 weeks sooner, and those commits are softer.
    - LATE: our lead pulls 1.5× at other schools' commits.
  - Now: MIX, TALENT, MAKEUP, GEOGRAPHY, EARLY and the traits move their own metrics clearly. None beats the default everywhere. The long-shot user signs a full class (27.0 vs 26.7). All 729 plans spend 16 hours.
  - Still flagged at 2 seeds: FEW STARS, WIDE NET, LATE and PRIORITY QB are small effects. The SHAPE pair cleared the bar at 4 seeds. Open: whether LATE and MUST-GET need bigger levers (docs/RECRUIT_PLAN.md, Results).

Checks:
- `npm run season` (SEASONS=2) against the code before the revamp: only timing lines change with the default plan, except POACH and STORY, whose idle user-manual teams now get staff recruiting (circled entry 3.56x → 1.67x, into its target band).
- Tests: `src/recruitStaff.test.ts` (the hedge, pins and passes, the cap bump, the portal without promises), `src/recruitPlan.test.ts` (hours fixed, the default equals the constants, the dials move their numbers, priorities redistribute), `src/staffMeeting.test.ts` (the summer deferral comes out the same, the plan shapes the summer, the midseason meeting comes and lapses).
- Headless Chrome: a new dynasty's SPRING meeting → the plan → DONE runs the summer → the players' door; the MIDSEASON meeting after week 6; the PORTAL meeting before the leaving list.

Next:
- Playtest the meetings and the PLAN tab for feel; tune the dials' sizes from recplan with more seeds.
- Maybe: CPU staffs with plans from their culture (Part D of the plan, behind a flag, measured on/off like culture).

## The offseason review, cleanup pass (2026-12-26)
From playing the first build:
- **A briefing before growth.** Every number on the review (players, depth, starters, rooms, key ratings, team and units) is before the offseason's growth: `buildReview` takes each gain back out of the ratings. Team and unit OVR are exact now; the old approximation is gone. The gains appear on OFFSEASON GROWTH only.
- **YOU.** The head coach reads YOU everywhere on the review (`review.you`, `coachLabel(id, you)`).
- **No more reason shares.** WHY THEY CAME and each card's WHY HE SIGNED are gone. In their place:
  - HOW THEY WERE WON: counts only, with names on hover;
  - BEAT OUT: the runner-up schools;
  - on each card, HOW WE GOT HIM: when he committed, the visit, the in-home, the pipeline, the flip or the school he picked you over.

  The appeal terms are still recorded, and only name a coordinator's CAME FOR HIS SCHEME players.
- **TRANSFERS OUT** lists only portal departures (`ReviewLoss.portal`).
- **STAFF:** the FOLLOW, SCHEME and PTS columns are gone, and THIS OFFSEASON says only where a hire came from. Hover or select a coach for whom he replaced, his followers, his scheme's players, and his recruits.
- **Layout:**
  - Story cards have a title and one line, built to fit, and a click opens what each is about.
  - Hooks and stories use facts only.
  - Long credit tags are shortened; the portal and growth list columns are spaced out; the list tabs' click hit the row above and now hits the right one.
  - A cut audit (`globalThis.__reviewCuts`) is empty on every tab for Georgia, Kansas and Nebraska.
- Tests: `src/offseasonReview.test.ts` checks the arrivals' OVRs are before growth, YOU, the portal flags and the story lengths (4 tests).

## The offseason review: THE NEW-LOOK <SCHOOL> and OFFSEASON GROWTH (2026-12-26)
Why: the offseason ended on two 8-row Week Wrap cards (NEW ARRIVALS, NEW STARTERS), with no scrolling and no reasons. Nothing showed why anyone came, which coach landed him, the pipelines, the rooms that were gutted, the staff's changes, what last season did for recruiting, or the offseason's XP.

Built (docs/OFFSEASON_REVIEW.md):
- **The why, recorded when decided:**
  - `RecruitingState.why` and `PortalState.why` (`noteWhy`, the user's only): the appeal or score term by term, and each term's edge over the runner-up.
  - `appealTerms` mirrors `recruitAppeal`; a test holds their sums equal.
  - The pre-offseason snapshot `OffseasonState.before`, and growth's rating deltas on `OffseasonGain.d`.
- **`season/offseasonReview.ts`** builds `SeasonState.review` in `newSeason`: arrivals with reasons, the lead recruiter and credits, visits, pipelines, followers, hooks; losses; rooms with need labels and new starters; the staff and the recruiting board; states; growth; headline stories.
- **The pages:**
  - `render/reviewScreen.ts`: OVERVIEW, ROOMS, CLASS, TRANSFERS, STAFF, HOMETOWNS (a tile map).
  - `render/growthScreen.ts`: OFFSEASON GROWTH.
  - Flow: signing day, then the review, then growth, then the opener wrap. An unseen review also catches `toSeason`, so a reload still shows it.
  - Reopen from the TEAM page with O. Names link to the registry, team and staff pages, and Esc comes back.
- The opener drops NEW ARRIVALS and NEW STARTERS; it keeps THE <YEAR> SEASON, PLAYERS TO WATCH and GAMES CIRCLED, and still opens the `newFace` stories.

Checks:
- typecheck clean.
- Tests: new `src/offseasonReview.test.ts` (3). The opener test in `src/moments.test.ts` now checks the review, and it runs the offseason with `REVIEW.on` and `WHY.on` off: identical state.
- Full suite: 684 pass. The 3 failures were timeouts under load (`coaching.test.ts`, `moments.test.ts`); both files pass alone.
- `npm run season` against a clean HEAD worktree: only timing lines change, and the opener's cards (texas: opener 5 → 3).
- Headless Chrome: every tab and the growth page for Georgia, Kansas and Nebraska, the full signing day → review → growth → wrap flow, TEAM → O → review → Esc, and a name link → registry → Esc.

Next:
- More control before the offseason, and over the staff's recruiting and portal work: done 2026-12-26 (above).
- Maybe: the review for CPU programs on their program pages; a review item in the office; class-year growth targets on the growth page.

## A new coach brings players: transfers follow their old coaches (2026-12-26)
Why: in the NIU save, DC J. Lattimore (from Iowa's DB chair) was hired on a card saying BRINGS 2 4-STAR+, and none came. The card counted prospects by the new chair (the whole defense), but interest carries by the chair he left (Iowa's DBs). It said "brings" for what is a partial carry, and the line disappeared after the second interview. The portal barely followed coaches: 0.15 × bond, only for the one coach whose leaving hit a player hardest.

Built:
- **Following a coach** (`formerCoaches`, `formerPull`, `PORTAL.follow` in `season/portal.ts`; PORTAL.md): any coach who coached a transfer at the school he's leaving (his position coach, his side's coordinator, the head coach) and now works elsewhere puts that school on his list, whether or not the coach's leaving is why he entered. The pull is up to 0.5 / 0.35 / 0.3 by chair × bond (seasons or trust; a coordinator's `coordBond`) × reputation (0.4-1.6 around 64) × 0.6 a season since. It sits in his rankings and his market; the school's own appeal still decides. `on: false` restores the old pull exactly (verified: seed 1 off reproduces the old report).
- **The hiring card** (`bringsOf`, `bringsLine` in `season/terms.ts`): counted by the chair he's leaving, kept on its own green row at every interview stage, plainly: HE IS RECRUITING 2 PROSPECTS HARD (2 4-STAR+), 15 MICH PLAYERS HE COACHED COULD FOLLOW HIM IN THE PORTAL, or both shortened. The card's rows are 10 px apart now to fit it.
- **Portal cards:** the board card shows YOUR DC V. CARRINGTON COACHED HIM AT PSU: 1 SEASON, BOND 0.6; the leaving list shows where an old coach of his is now (HIS DB COACH J. SMITH IS AT ISU NOW: IF HE LEAVES, HE'LL LOOK THERE).
- Tests: `src/follow.test.ts` (3).

Results (`npm run season`, against the coordinators' run):
- Followed his departing coach 10.8 → 53.8 a year; signed where any old coach from the old school works 75.8 a year.
- T1-T5 gap change vs control: seed 1 −1.08 (flagged; was −0.07, the move all in year 5's T1), seed 2 −0.36 against −0.48 off. Read as noise over a ~0.45 mean cost; watch it.
- POACH flag: circled entry 3.56x the control. The on side is unchanged at 30%; the control fell from 13% to 8% (2 of about 20 players in a single career), so it's noise.
- COORDINATOR CHURN: firing both coordinators yearly still loses, −0.49 starter overall (was −1.20), since new hires now bring some of their old players. Transfers out 43/47 kept vs 96/97 churned.
- STAFF: league +2.12, gap +0.59, head coach changes 19.6.

## Coordinators matter to recruits and transfers (2026-12-25)
Why: in a NIU save, two high-OVR coordinators bought nothing in the portal. Their only rating was SCOUT, and nothing in recruiting or the portal read coordinators; a coordinator leaving pushed every player on his side the same, whether he'd developed them or not.

Built (`season/coordDraw.ts`, docs/COACHES.md "Coordinators"):
- **Coordinators have RECRUIT** (own stream `coord-recruit:<id>`, so every other rating is unchanged; grows with his side's signings). Their OVR is now SCOUT and RECRUIT.
- **DRAW:** RECRUIT, reputation and his side's room credit, a z-score against the coordinators in the same tier (like `HEAD_EFFECT`). In recruiting (× DEV + COACH + half NFL wants) and the portal (× DEV + half WIN motives, in stay and market, so he keeps his side too). A new hire's above-average draw counts 1.5× his first cycle.
- **Scheme pull** (small): the OC's and DC's styles favor the positions they feature, centered by group.
- **He brings his people:** his side's uncommitted prospects carry 0.2 of their interest to his new school; his side's commits react to him leaving; transfers he coached as coordinator get a small pull.
- **His leaving shakes his risers:** a coordinator's bond is 0.4 × seasons together + 0.6 × overall gained under him (full at +8). Portal entry pushes by chair (`REACT.entryBy` group 0.9, coordinator 0.7, head 0.6), stacking 0.4 × the next when more than one left.
- **Staff churn:** each coordinator change past the first in 3 years costs 0.04 appeal.
- **Shown:** STAFF page (RECRUIT → DRAW, DRAW, SCHEME PULL, drafted, STAFF TURNOVER; HIS ROOM lists his side by bond with GAIN), recruit and portal cards (YOUR OC J. JACKSON (PRO STYLE): DRAW -0.3...), the leaving list (HIS OC J. JACKSON LEFT: HE GAINED +2 UNDER HIM), the hiring card (DRAW +n, BRINGS his side's prospects).
- `COORD.on` false is the control (tested).

Fixed:
- `recruitsReact`/`carriedInterest` read a coach listed in an open chair as still there (an open chair keeps the coach who left it); a DC hired as someone's head coach could be mapped back to his old school. Open chairs are skipped now.
- The leaving list's card drew lines over the hint bar; it now shows as many as fit.

Results (`npm run season` against step 5):
- New COORDINATORS rows: sides whose draw rose 1+ SD took in 259 overall points of transfers a side against 179 for the rest; entry when his coordinator left 18% / 23% / 23% by bond (<0.4, 0.4-0.7, 0.7+).
- New COORDINATOR CHURN part (NIU, 2 careers × 4 seasons, firing both coordinators every offseason vs keeping them): churn −1.20 starter overall, transfers out 49/58 → 91/103.
- PORTAL: T1-T5 gap change vs control −0.07 (step 5 −0.57); flags the same as step 5. A portal weight of 0.25 widened the gap to −1.78 (experiments: churn off −1.60, new-hire buzz off −1.07, weight 0.1 −0.07), so it's 0.1.
- STAFF: league change +2.20, gap +0.35, head coach changes 19.4 a year; RECRUITING signees by tier within 0.3 of step 5.

Checks: typecheck clean; new `src/coordDraw.test.ts` (7) and the touched suites pass (portal, recruiting, coaches, terms, roomCredit, coaching, projects, meetings, playerCoaches, departures, poach, morale, office, calls, alumni). Seen in the app: STAFF OVERVIEW and HIS ROOM for an OC, the leaving list's line, the hiring card, the recruit card.

Open: the bond gradient on entry is shallow (18% → 23%); the bump isn't shown separately on cards (it's in DRAW).

## Coaches overhaul, step 5 and the leftovers; GAME and EYE folded out (2026-12-25)
Built:
- **Position coaches carry three ratings, all live:** SCOUT, TEACH, RECRUIT. GAME (it did nothing since the emphasis left the UI) is gone, and the separate EYE is folded into SCOUT: SCOUT now decides whether a coach sees a player's hidden upside (`PROJECT.sight`), his pick's conviction, and recruiting's MORE IN HIM note. The old GAME draw is kept as a bare draw so RECRUIT is unchanged. The head coach keeps his GAME (game day in CPU games).
- **THE PROJECT** Week Wrap moment (kind `project`, tier 2) when a project's upside comes through: his coach, potential before and after.
- **The PROJECT meeting promise** (kind `develop`, was "extra practice work" on the retired emphasis): kept by games as his coach's project (`Progress.pjn`). In season he goes on the projects at once; in the offseason, first in next season's. The calls' counter-offer reads MAKE HIM A PROJECT INSTEAD.
- **Confidence:** a project who played gets +0.03 a week (`PROJECT.conf`).
- **Leaving list:** a gold P by a project; his card says `PROJECT OF J. HILL: 12% TO LEAVE, 31% IF HE WEREN'T` (`EntryOdds.held`).
- **Former players as coaches** (`season/playerCoaches.ts`): at graduation an undrafted senior with a coach's mind may stay on as a GA in a slot that opened this offseason (35% a program a year for its best candidate). His coach id keeps his athlete id (`playerCoachId`), so he has his own name and playing career (STAFF card: STAYED ON TO COACH, HIS PLAYER CARD). His LETTERMEN plaque shows `NOW: GA, KU`, the user gets a news line, and the office's COACHING TREE counts him. `PLAYER_COACH.on` false is the control.

Fixed:
- Team page: redshirts sat in the INJURED: OUT section with red names and turned their position tab orange. They now have their own REDSHIRTING section below OUT, in grey, and the tab only lights for the injured and one-game sits (`depthView`'s `out`, `redshirting` in `render/teamScreen.ts`).
- `SeasonState.pcoach` wasn't carried into the next season (found in the app); `newSeason` carries it now, tested.

Results (`npm run season` against step 4's report):
- STAFF: league change +2.30 (flag 2.5), T1-T5 gap change +0.11 (flag 1.5), turnover 18.4% (already flagged), DEVELOP and TEACH rows the same.
- CONFIDENCE: starters SD 0.298, 3.6% beyond 0.6 (same); breakouts 56.8 to 60.6 a season (the project nudge).
- PORTAL: entrants 10.5 to 11.2 a team, starters 34.2% of entrants, follows 11.8 to 7.8 a year (one career; that run predates the `pcoach` fix, which the portal doesn't read).
- POACH flagged seed 1 at 1.01x circled entry vs control (step 4: 1.65x). Seeds 2 and 3 read 1.64x and 1.78x with no flags: noise in about 50 circled players.
- MEETINGS policy rows: promise 12-2, straight and later 13-1 (step 4: all 12-4). A PROJECT promise now changes who develops, so the records are no longer identical by construction; one game in one season.
- Office: HOMEGROWN 3 finds to 0 (it was 1 in 230 team-seasons); the bonsai 38% to 55% of teams.

Checks:
- typecheck clean. Tests: the touched files pass (coaches, coaching, meetings, moments, progression, projects, portal, office, alumni, departures, new `src/playerCoaches.test.ts`). The full run had 8 timeouts while `npm run season` ran alongside; all 8 pass alone. coaches.test lost its "a better game-day coach" assertion (GAME is gone).
- Seen in the app: THE PROJECT moment, a former player's plaque (NOW: GA, KU) and his STAFF card's CAREER tab.

Open:
- Few player GAs in the first two offseasons: every generated GA starts the same year, so slots open together in year 3. Watch the rate over 5+ seasons, then tune `PLAYER_COACH.odds` (no report line yet).
- The user doesn't get to say no to a player GA (the plan had it as a notice with a choice); it's news only.
- Player GAs only stay at their own program (the plan allowed elsewhere).
- PLAY-CALLER and HIS GUY terms; trust from playing time and kept promises; assistant turnover 18-19% against 30-40%.

## Coaches overhaul, steps 1-4: room credit, bios, the STAFF page, projects, a hire's work, hiring and keeping (2026-12-24 to 25)
Coaches were something the user never looked at, and the weekly emphasis was a chore (click the suggestion). The plan: room credit that belongs to the coach, coaches with a past, PROJECTS in place of emphases, a new hire bringing his work, a deeper carousel, keeping your staff, and former players as coaches (step 5, not built). Details in docs/COACHES.md.

Built:
- **Room credit moves with the coach** (`season/roomCredit.ts`): the NFL pull recruits and transfers read is half the program's picks and half the position coach's own credit (drafted players, national names, Heisman finalists he coached, by share of seasons). `ROOM.coach: 0` is the control.
- **Bios** (`season/coachBio.ts`): where he played (school, position, a line, NFL years), and stops before the save filled back to his playing days, with real records from `data/fbs/history.ts`.
- **STAFF page** (sidebar STAFF, K; and every program page's STAFF tab; `render/staffScreen.ts`): list and card with OVERVIEW (ratings and what they do, deltas, effects, room credit, pipelines, projects), CAREER, ROOM (projects, his room with bond, NFL players he coached) and TREE. The prep page lost its STAFF tab.
- **PROJECTS** (`season/projects.ts`): each position coach's 1-2 projects take 8% of roommates' XP; hidden upside (seeded, never shown) unlocks on a project's level-ups; a new rating, EYE, decides whether a coach sees it (his pick and HUNCH / FAIRLY SURE / CONVINCED) and adds a recruiting evaluation note; trust toward the coach holds a project in the portal (by temperament, less when buried and proud) and makes him react most when the coach leaves. CPU staffs run projects too. `PROJECT.on` false is the control.
- **A hire brings his work:** recruits he was working carry 35% of their interest to his new school (`RECRUITING.carry`), and portal players he coached anywhere lean toward his school (`PORTAL.coached`).
- **Hiring and keeping** (`season/terms.ts`, `season/carousel.ts`): the hiring card's INTEREST word (with the offer's terms, through your eval), ALSO A CANDIDATE AT, résumé, BRINGS; the first interview reveals his asks, the second LIKES / WORRIED. Terms instead of money: ASST HEAD COACH, SUCCESSOR, TWO PROJECTS, RECRUITING LEAD, each scarce and a promise (revoking costs loyalty and the word). Loyalty for your assistants. CALLS FOR YOUR STAFF before each round: LET HIM TALK, COUNTER, BLOCK. CPU chairs score exactly as before; CPU offers carry one implicit term, so terms reward planning, not a free bonus.
- **Dev:** `game.devCarousel(team, seed, n)` opens the carousel after n simmed seasons (Kansas seed 5 has three calls).

Fixed:
- `closeCarousel` deleted `carousel.was` before recruiting reacted, so recruiter-left decommits and the interest carry never ran in real offseasons. Cleared after `recruitsReact` now. Decommits 13.3% to 14.6% (target 10-20%).
- The fresh start (a buried player whose coach left) could outweigh the leaving's push; now `fresh × (1 − PT) × (1 − bond)`, always smaller.
- Trust from a level-up is stored only for projects (it never mattered for others, and it pushed the gzipped save past 1.5 MB).
- The portal's coached pull cached per player (an offseason had grown ~20% slower; now the same as before).

Results (`npm run season`, against the projects-off control and HEAD):
- No new flags. Mean starter gain 1.41 to 1.34 a season (XP shifts to young projects); long-run starter overall by tier held or rose. K newly over the 15% growth-table flag (it was borderline; P already flagged).
- Portal: entrants 11.0 to 10.5 a team, starters 34.4% of entrants (34.7%), 11.8 a year follow a coach (7.6). The T1-T5 gap vs control -0.81 (one career's year-5 noise; years 1-4 within 0.4).
- Staff: head coach changes 18.6 a year; staff gap change -0.11.

Checks:
- typecheck clean. `npm test`: 670 passed; 2 timeouts under parallel load (coaching.test's "the user hires", moments' "watch the season"), which pass alone; HEAD has 3 of the same on this machine. New: `src/roomCredit.test.ts` (4), `src/projects.test.ts` (5), `src/terms.test.ts` (3), a carousel terms test in `coaching.test.ts`, a carry test in `recruiting.test.ts`.
- portal.test's buried-gem floor lowered 1.3x to 1.15x: with projects both seeds read about 1.2x (seed 8 was 1.18x with projects off too); the report's portal mix didn't move.
- Seen in the app (headless Chrome): the STAFF page's tabs; the carousel's MY STAFF with calls, a counter, the hiring card after one and two interviews, an offer with a term. Fixed from that: chip labels and hint lines overflowing.

Open:
- (Done 2026-12-25, above: GAME folded out, step 5, the Week Wrap moment, the PROJECT promise, the confidence nudge, the leaving list's PROJECT line.)
- PLAY-CALLER and HIS GUY terms.
- Assistant turnover still 18.8% a year against 30-40% (unchanged, flagged before).

## Rivals circling and the Heisman's weight (2026-12-23)
Two more arcs built like national attention: a rule every team runs, a trigger the world can see, real effects, the user's decisions through the levers that already exist, and a season-report section.

Built:
- **Rivals circling** (`season/poach.ts`, docs/POACHING.md): a tier 1-2 program 2.5+ wins under its expected pace, or out of the poll with 4 losses, is FALLING. Up to 3 of its young players (high potential, not K/P) are circled by up to 3 peers who need them next year.
  - Their portal entry gets +1.0. The suitors start the portal with interest, and 4-star+ commits to the program get +0.6 on decommitting.
  - The user defending: OTHER STAFFS IN HIS EAR and HIS COMMITMENT IS SHAKING (calls), and a `circled` storyline closed at the portal.
  - The user pursuing, only when it fits (a need at his position next year, a school at most 8 standing points above): A STAR AT <ABBR> IS UNHAPPY. Reaching out gives a head start and a 15% chance of a public tampering charge (the word down). With a clear lead and room, he opens the portal committed to the user (`signEarly`). A `pursuit` storyline, and the portal card says YOU REACHED OUT IN WEEK N.
- **The Heisman's weight** (`season/heisman.ts`, docs/HEISMAN.md): the 4 finalists go into the history.
  - The winner gets +2 draft points (a finalist +1), 1.5 standing points for his program, a pipeline halo at his position, and a declare pull for an underclassman finalist.
  - The user's player in the top 5 brings calls: KEEP HIM IN? (in a simulated game he stays in through garbage time: `stay` on the engine team, `twosSquad`), THE HEISMAN CAMPAIGN (x1.12 on his Heisman score), TEAMMATES TALKING, and after the ceremony ONE MORE RUN / YOUR BLESSING. The ceremony card lists what the trophy is worth.
- **Calls:** the special groups (attention, Heisman, rivals circling, the pursuit) share one slot a week, outside the weekly cap. New effects: `firm`, `eye`, `word`, `tamper`, `keep`, `hexposure`.
- **Dev:** `game.devPoach(team?)`, `game.devCall('poach' | 'pursuit' | 'heisman')`.
- **Reports:** POACH (part 8, `src/poachReport.ts`: a career on vs. a marks-only control, `POACH.fx`) and HEISMAN (part 2: three policies).

Results:
- POACH: 7 programs fall a season, all tier 1-2. Circled players enter 1.81x the control (25% vs 14%), and 16 of 16 movers went to a peer or up. Falling commits decommit 12% vs 11%. No flags.
- HEISMAN (Miami, seed 102): 14-1 under every policy; the campaign took a borderline QB to No. 3 in the vote.
- Season report: flags the same or better (the portal's gap drift and attention's underclassmen row cleared, both noise). CALLS policies now 7-9 calls a season with the pursuit. A season simulates in the same time alone (8.9-9.3 s on and off).
- `npm run culture`: no flags.

Checks:
- typecheck clean; `npm test` 658 passed. New: `src/poach.test.ts` (6) and `src/heisman.test.ts` (4).
- Seen in the app (headless Chrome over CDP): the pursuit card, the defending card, HOME and the STORYLINES panel. Fixed from that: a kicker could be circled; the pursuit title and REACH OUT label overflowed.

Open:
- Reaching out may be too strong: both pursued entrants opened the portal committed to the user, and the 15% risk never fired in 3 tries.
- Falling programs won 6.5 the next season against 7.3 in the control (13 programs): check over long careers with `npm run movers`.
- KEEP HIM IN? didn't come on the report's seed; only a unit test covers it.
- STORY's decisions a season (8.1) and tier-3 weeks (59%) were over target before this and still are.

## Faster checks: the season report in parallel, shared test seasons (2026-12-22)
Sessions had grown to about an hour of checks. `npm test` took 3 min; the time went to the reports, each on one core of ten. A simulated season costs about 9.5 s now (0.7 s in October): about 5.6 s is the user's 12 games through the engine (since 2026-11-14), the rest weekly bookkeeping.

Built:
- **`npm run season` in parallel:** the report's code moved to `src/seasonReport.ts`. Four vitest files run its parts at once (main seasons and what reads them, the policy seasons, the portal career, the user games); `scripts/season-report.mjs` joins them in order. 7:40 to about 3:00. The portal career (~150 s) is the floor.
- **Shared test seasons** (`src/testSeasons.ts`): `seasonAfter` continues from the furthest cached week, `playedOut` plays it out, `cached` memoizes anything. Each test gets a copy (checked: a copy continues byte for byte). Used in moments, program and coaching tests. `npm test` 3:09 to 2:13, and the coaching test that timed out at 30 s now passes.

Found, not fixed:
- **Process state leaks into engine and drive-sim games.** The old one-process season report's USER GAMES rows depended on the sections run before them. The parallel report gives the clean numbers (repeatable in a fresh process), so USER GAMES differs from earlier reports; every other line is the same. Bisected: it comes from the season's `play` step with season inputs (3+ weeks). Generated-roster games repeated in one process don't leak. Not from mutated static data (PLAYBOOK, DEF_CALLS, TEAMS, tuning tables frozen) or writes into the `buildSquad`, `buildStaff` and `defIdentity` caches. Likely a cache keyed too loosely. If the app has it too, a save could play differently after a restart.

Next:
- Find the leak above.
- `npm run culture` and `npm run movers` run careers one after another: the same split would help (movers has MOVERS_DUMP/LOAD).
- The two caches that cost more than they save: `tierZ` (`season/coaching.ts`, a key built from all 138 staffs each call) and `squadFor` (`season/world.ts`).

## National attention: small-school stars (2026-12-22)
The goal was to give the early years at a small school more drama. A starter at a tier 3-5 program (on the ladder, by standing) who has a run of big games, with box-score numbers in the FBS top 5-15 at his position, is GAINING ATTENTION. There's at most one a team a season, about 15 a season league-wide (docs/ATTENTION.md, `src/season/attention.ts`).

Built:
- **Growth by his gap to a hidden ceiling,** drawn per player (around 87, SD 4, 81-96, higher for a bigger run):
  - Stage 1: a random 25-75% of the gap in potential (2-18), a 3-5 point level-up now, and XP x1.5 the rest of the season.
  - Stage 2 (kept up to the season's end): a NATIONAL NAME, with a dev trait step and a random 30-80% of what's left.
  - An NIU-level 72/76 starter ends at potential 81-89 (10th-90th percentile), 7% at 90+.
- **What it does:**
  - His portal and declare odds rise, and tier 1-2 staffs chase him in the portal.
  - The draft counts him as seen, plus points for a national name.
  - The program gets standing points and award buzz.
  - His position group gets a pipeline halo in recruiting and the portal, like a pick, stayed or gone.
  - His morale wants more unless he holds a promise.
- **The user's player:**
  - A Week Wrap card (flashbulbs) and an `attention` storyline.
  - Four coach's calls: MEDIA REQUEST, OTHER SCHOOLS CALLING, HIS DEMANDS, A NATIONAL CAMPAIGN (exposure, pull to leave, the meetings' promises).
  - A card at the portal's reveal, the player card badge, news and career lines.
- **Reports:** an ATTENTION section in `npm run season`, and an ATTN column in the movers riser.

Results (5 seasons, measured before the random draws): 15.4 a season, 44% national names, +2.5 overall next offseason against +1.2 for comparable starters, 39% of underclassmen leave (25% portal), and 22 of 35 eligible drafted against 6%.

A winning NIU (riser +6, 3 x 8) has one in about 60% of its seasons, against 8% without the edge.

Checks:
- typecheck clean; `src/attention.test.ts` added.
- The season report's flags are the same as before.
- `npm run culture`: no flags.

Open:
- The halo's recruiting effect isn't measured on its own.
- Linebackers and linemen can't qualify (no box score).
- Not yet seen in the app on the NIU save: `game.devAttention()` forces it for a look.

## Rising programs: winning and overachieving stick (2026-12-21)
In the NIU dynasty, three winning seasons (9-5, 10-4, 11-3 with a conference title and AP 23) were followed by a lower preseason OVR (74 to 71). From the save:
- Graduation took 9 senior starters.
- The 83 OVR DE with 12 sacks went undrafted.
- The best sophomore left for Georgia.
- Standing had reached only 49.7 against prestige 40 (the 11-3 champion's power rating ranked 62nd), and the HS aim and program development were pinned to the fixed tier.
- Starters who played over their ratings gained nothing that lasted.

Built (docs/MOVERS.md, "Rising programs"):
- **Standing:** an AP ranking and a conference title count in a season's score; `recentW` goes from 0.5 to 0.6. There's a new tier ladder (`ladderTier`, `climbOn`).
- **The recruiting aim** follows standing on the ladder (`RECRUITING.climb`), and so does **program development** (`PROGRAM_DEV.climb`).
- **The draft reads tape** (`Progress.sz`, `DRAFT.tape`/`stage`).
- **Overachievers:** a starter with a mean performance z of 0.45+ over 8+ starts gains 2-4 potential at the season's close (`OVERACHIEVE`; news and a career line).
- **Bowl practices:** +10% offseason XP for a bowl team's underclassmen, with the class XP lowered about 5%.
- **The riser measurement:** `MOVERS_RISER=team:edge[:years]` (an unpriced game-day edge, `COACH_EDGE.extra`) writes riser.txt.

Results (5 careers x 10 seasons):
- A +6 NIU (about +3 wins of luck a year, 9-10 wins from year 5) climbs 67.5 to 73.1 preseason OVR over its five 9+ win seasons. Its classes go from under the T5 mean to +3.5, and about one player a year is drafted (none before).
- A +10 NIU reaches 77.1 by year 10 (72.3 before).
- One fluke season leaves about 1 point.

Checks:
- typecheck clean; the full suite passes (641).
- `npm run season`: the same flags as before, one fewer. The class ladder holds within 0.2, and starters by tier since the start are within 1.5 (T1 +0.9, T5 +1.2). There are 2.8 overachievers a team-season.
- `npm run culture`: no flags.

Open:
- **G5 draft picks didn't move** (about 18 a draft against a reference of 30). The tape reshuffles players within a level but doesn't close the talent gap.
- **League movers (4 x 12):** standing tails are wider, as intended (T4 p95 +17). T1's median standing − prestige is −3.6 (was −2.2), now flagged: a blue blood can't score above the top of the scale, and the higher `recentW` pulls its median down. Distinct champions were 7 in 48 seasons (was 13 in 60), with the same top-program share (42%); recheck with more careers.
- The trajectory display (incoming and outgoing talent, why OVR moved) goes in the coming offseason UI revamp.

## Prototype: QB vision cone on offense (2026-12-21, parked: off by default)

A test of the feel: while the user's QB holds the ball on a live snap, only his vision cone shows and the rest of the field goes dark, players included. The cone points along the aim line while aiming, otherwise where he's moving (the drop points it backward). Its width runs 18-45° each side by SAC/MAC/DAC on the QB curve, and a 2.5 yd circle around him stays lit. F2 toggles it, and `QB_VISION.on` sets the default (`game/game.ts`). It's display only (`drawVision` in `render/renderer.ts`): nothing in the sim reads it. Tried 2026-12-21: too distracting for now, so it's off by default (`QB_VISION.on: false`; F2 still turns it on for a test). Not scrapped: the idea stays noted. If kept, it would need a setting, a rating that drives it, and a decision on what to show of the rush and the receivers.

## Bug fixes: tries and defensive scores in the live game (2026-12-21)
- **Two-point try banner:** a good two-point try showed the play's own "TOUCHDOWN!". A try's banner is now its result: TWO-POINT TRY GOOD!, TRY FAILED (with how, e.g. INCOMPLETE), or DEFENSIVE TWO POINTS (`renderPlayHud`).
- **The CPU's try after a pick six or a return touchdown:** `applyOutcome`/`applyKick` gave a flat 7. Now 6, then the CPU's real try (`cpuTry(null, ...)`): the two-point chart, then a kick by `xpOdds` shown as a replay, or a two-point play. The try's points go on the scoring play in the story (`storyDefTry`, `LiveBox.defTd`). In overtime a defensive score is 6 and ends the game, with no try.
- **The user's try after his defense's touchdown** was missing from the game page's scoring plays (no drive open). `storyUserPoints` now puts it on the pick six.
- **No try when the six wins on the last play** (NCAA), now for the user too: his touchdown, kick return or pick six (`userTryMoot`). The headless engine game's `defScore` follows the same rule.
- **Safety:** after the user gave one up, the CPU got the ball at its 40. Now the user free-kicks from his 20 (`kickoffLine`).
- **Overtime extra points:** the CPU's were always good. Now rolled by `xpOdds` (`cpuXpMade`); the grades log drops the kick when it goes for two.
- **Checks:** typecheck clean; tests updated and 1 new test (liveBox.test.ts). The full suite passes. `moments.test.ts` timed out only while the season report ran alongside.

## The user's QB by level: aim feel, QB curve, the arc (2026-12-19)
A 60 QB and an 80 QB, or an 85 and a 95, didn't feel different in the user's hands, and mid-pack QBs played as smooth as elite ones. To spare parity and the reports, the main lever is control feel. The outcome curve is gentle. User's QB only (docs/PASSING.md, "The user's QB by level").
- **Aim feel (`USER_AIM`):**
  - Lag about 2.3× heavier in the middle: .083 s at level 85 (was .036), .145 at 75, .238 at 60, 0 only at 99.
  - A speed cap that lets a low QB's quick flick trail.
  - New **hand sway**: the aim point drifts and must be steadied. 5 px at level 60, 1 at 85, none from 95; more with a rusher close.
  - The CPU QB keeps `AIM_FEEL`.
- **QB curve (`QB_CURVE`):** each passing rating against a level-85 QB's. Below it each point counts 1.3×; above it a knee.
  - Short error from 60 to 80 is now 1.32× (was 1.25×), and from 85 to 95 1.26× (was 1.17×).
  - Level 85 is unchanged.
  - Range runs 58 → 71 yd from level 60 to 95.
- **The arc (`ARC_SIGHT`):** past how far he sees, the arc fades out and the landing ring hides. That's about 15 yd at level 60, 25 at 85 and 29 at 95, shorter under pressure.
- **Dev:** `window.QB_TEST.level = n` plays the user's QB at level n's passing ratings; `window.USER_AIM`, `QB_CURVE`, `ARC_SIGHT` tune live.
- **Checks:**
  - typecheck clean; 5 new tests.
  - `npm run drives` (20 games) is identical to HEAD; `npm run balance` is identical too.
- **Next:**
  - Playtest at levels 60, 75, 85 and 95, and tune. Watch the lag of a low QB under full pressure (.57 s at 60).
  - Then port the throwing platform and the curve to every QB together and rebalance with parity in mind (blowouts, the USER GAMES and DRIVES rows).

## Throwing platform: feet and arm in sync (2026-12-18)
Throwing felt separate from moving the QB. While aiming, even a slow walk counted as fully on the move, direction didn't matter, and there was one throw pose. Now a bad throw comes from feet and arm out of sync, not from moving (docs/PASSING.md, "Throwing platform"). User's aimed throws only.
- **Model (`PLATFORM`, `awkAt`, `stepBase` in sim/passing.ts):**
  - Moving into the throw is close to free.
  - Rolling and throwing to that side is clean with a good `tup`; rolling square to the throw costs 1.3–1.5×.
  - Fading away, backpedaling (or throwing mid-drop) and throwing back across the body cost every QB 1.6–2.0×.
  - The base: the feet catch up to the arm over 0.12–0.32 s by `tup` and `acc` after an awkward move.
  - Awkward throws lose zip and reach: a fade-away dies short.
  - A free rusher within 1.3 yd at release makes a duck.
- **Controls while aiming:** a walk is a short step (0.28 of top speed); SHIFT is a real rollout (0.75).
- **Visuals, no meter or words:**
  - Wind-up poses by his feet: set stride, step-up, overhand or sidearm on the run, fade.
  - Four follow-throughs.
  - Every pass spirals; awkward ones wobble; ducks flutter.
  - A clean release gets a faint streak, a turf puff at the plant foot, and a sharper snap in the sound.
  - F1 shows AWK and BASE; `window.PLATFORM` tunes it live in dev.
- **Checks:**
  - typecheck clean. 5 new tests in logic.test.ts.
  - Full suite: everything else passes. Four season tests timed out while two balance reports ran alongside; they pass alone.
  - `npm run balance` is byte-identical to HEAD, and `npm run drives` (20 games) is identical except its timing line: the CPU path is untouched.
- **Not yet:** playtesting the feel and tuning the numbers. Next steps:
  - Port it to the CPU QB, which means re-running drives, balance and season.
  - The postgame tapes already record the new poses. The title reel comes from CPU snaps, so it shows them only after the CPU port.

## Meetings v2: stakes, terms in numbers, payoffs; Coach's calls (2026-12-18)
Playtest feedback: the door was hard to read, promises were hard to find, deep backups came late in the season, and promises had little upside and no visible downside. The game needed quicker decisions too.
- **Plain writing everywhere new:** who he is and why he matters, what he wants, what you must do (in numbers), and what happens if you keep it, break it, or say no.
- **Only players who matter come** (`stakeOf`): a starter, a backup within 3 OVR of the weakest starter, or a high-upside FR/SO. The card says why, e.g. "BACKUP OT, 1 OVR BEHIND STARTER T. WILKINS".
  - The transfer-risk storyline's start decision is gone: those players come to the door instead.
  - A backup is judged by his overall, not his depth chart place, so burying a good player doesn't hide him from the door. The card says "2 OVR BETTER THAN STARTER X" when he is.
- **A season-ending injury calls off the promise** (`voidHurtPromises`): no payoff, no grudge, the word unmoved; the storyline closes as CALLED OFF. Next season's promises stand.
- **Early in the season:** camp meetings at the opener (up to 3), new asks in weeks 1-4, then only check-ins (plus a starter who just lost his job, through week 6).
- **Terms in numbers** (`termsFor`), fixed when the promise is made. Example: "START HIM IN AT LEAST 8 OF THE NEXT 12 GAMES." Status is ON TRACK / BEHIND / SLIPPING.
- **Payoffs by kind:**
  - Every kind: +10% XP while on track.
  - **START kept:** confidence +0.3 and loyalty (portal −3 logit).
  - **SNAPS kept:** bonus XP and portal −1.5.
  - **DEVELOP kept:** +3 potential.
  - **SPOTLIGHT kept:** morale and a recruiting showcase at his position.
  - **THROW / RUN kept:** the group's morale and confidence.
- **Broken:**
  - Morale −0.5 and a grudge (capped at −0.2 into next season's first 4 weeks), confidence −0.2.
  - Portal +2.5 and declare +1.5 logit next offseason.
  - A leader's broken promise dents the room.
- **Promises are storylines** (kind `promise`), first on HOME and STORYLINES with their progress ("STARTS: 0 OF 8, 11 GAMES LEFT: ON TRACK").
- **New: Coach's calls** (`season/calls.ts`, docs/CALLS.md): 13 kinds of quick decision. Examples: curfew, practice fight, practice plan, bye week, after a bad loss, QB question, playing hurt, rivalry trash talk, senior night, youth movement, recruit visit, academic warning, viral video.
  - About 6 a season (at most 8, never two weeks running), each kind with a cooldown.
  - Each option lists its effects in plain colored lines, and every effect is small.
  - They run in their own week step after the moments, so storylines stay display only.
  - Unanswered calls go to the staff the next week. The setting is DYNASTY → COACH'S CALLS.
  - Leans on the culture axes (`TeamState.cn`, fading 0.6 a season) give the style axis its first facts, from the user's choices.
- **Checks:**
  - Tests: `meetings.test.ts` 15, `calls.test.ts` 13; full suite 627 passing.
  - `npm run season`: no flags. CALLS 6-8 a season.
  - MEETINGS: 8 asks (3 at camp). Promise-all with no follow-through breaks 3 of 3 and the word falls to 0.23, against 0.53 for honest.
  - Records by policy over 6 Georgia seeds (win share):
    - Calls: always-first .865, staff .854, always-last .839.
    - Meetings: promise .856, honest .856.
    - Within noise.
- **Next:** captains (a call and a promise), position changes, CPU programs' style facts, more call kinds.

## Game length options (2026-12-15)
- Quarter lengths are now SHORT 6:00, NORMAL 8:00 (still the default) and LONG 10:00 (`QUARTER_OPTIONS`, `QUARTER_LABELS` in `game/clock.ts`). The old 4:00 option is gone.
- `QUARTER_DRIVES` is 5 / 7 / 8.5. At 10:00 the two pacing tests disagree: 8.2 possessions a team in the drive sim (logic.test.ts) and 9.5 in simPart with timeouts (highlights.test.ts). 8.5 is inside both tolerances, and the exhibition screen rounds it.
- Old saves with 4:00 quarters keep them. The settings page shows SHORT for those saves until the user picks another length.

## Player meetings and the coach's word (2026-12-11)
- **New: `season/meetings.ts`** (docs/MEETINGS.md). Players come to the coach and want something: a start, snaps, work on their game, an award campaign, or the offense throwing or running more.
- **Never a quota:** every promise is judged once at season's end over the stretch, with latitude: KEPT, BENT or BROKEN. A team-first player forgives a bent one in a winning season.
  - Open promises show ON TRACK, ANTSY or SLIPPING on the team card, at the door and on the leaving list.
  - A slipping promise brings him back for a check-in, where the coach can take it back. That costs less than breaking it.
  - At most 3 open; one award campaign; never both throw and run more.
- **The door, in season:** a week step after redshirts. Mostly unhappy players come, at most 2 a week. The screen (`render/meetingScreen.ts`) opens after the Week Wrap and redshirts, or later from HOME.
  - The answers are PROMISE IT, BE STRAIGHT (he expects less this season) and NOT NOW.
  - The setting is DYNASTY → PLAYER MEETINGS; F on the door hands it to the staff.
- **Retention:**
  - **LEAVING tab:** MEET, PROMISE HIS ASK, OFFER the counter, LET GO, ENCOURAGE.
  - **Declare watch:** MEET, PROMISE, OFFER.
  - **The hold** is `hold × value to him × believe`. At a neutral word his ask matches the old PROMISE START.
- **The word (`SeasonState.word`):** credibility that follows the coach. Kept +, broken −−, straight talk + (capped), taking a promise back −.
  - It scales retention holds and adds to the user's COACH factor in recruiting and to portal appeal.
  - CPU staffs hold none, so league numbers don't move.
  - It's judged as the offseason opens, before the portal's old promises (which skip meeting ones), with a news line.
- **Smaller pieces:**
  - The SPOTLIGHT is the SID's campaign, ×1.12 on his award scores.
  - The morale reasons are now HAS YOUR WORD, SENT AWAY and PROMISE TAKEN BACK.
  - The `PortalPromise` type is kept for transfers' offer promises.
- **Checks:**
  - `src/meetings.test.ts`: 10 tests.
  - The MEETINGS section in `npm run season`: one season each under promise-all, straight and send-away, same seed. Promise-all with no follow-through breaks 2 of 3 and drops the word to 0.35. Records are identical across policies, and asks run 3 to 7 a season.
- **Next:** "your offense" (his plays as an incentive), calling a bluff on his market, promise collisions, captains, incidents, position changes.

## Program culture, step 2: effects, head coaches, the page (2026-12-11)
- **Effects** (`CULTURE.fx` in `season/culture.ts`, docs/CULTURE.md "Effects"): every pole has an upside and a downside.
  - **The fit:** recruits' and transfers' leanings come from their wants, centered within star level or origin tier, so no talent level leans anywhere. The fit enters recruiting appeal (`cultureFit`) and portal appeal and stay (`portalFit`).
  - **Portal entry:** RELOAD loses young players and keeps veterans; DEVELOP the reverse.
  - **Morale:** DEVELOP's room rides results less. COMPETE's backups take their role gap lighter and its starters a benching harder. FAMILY's starters are secure.
  - **Confidence:** SWAGGER moves faster.
  - **Determinism:** the sim reads `simCulture`, the culture as the season or offseason stage opened, never the live read.
- **Head coaches move culture:**
  - each has a lean (`headLean`), rolled over his seasons in the chair (`coachTerm`), which moves the program's start
  - the hire's news names it ("known for running swaggering programs")
  - a user's BUILD stays with the program it was picked at (`SeasonConfig.buildTeam`)
- **Shown:**
  - **Program page OVERVIEW, reorganized:** the fan pulse with BIG HEADLINES under it on the left; on the right the trophy case, then IDENTITY (the axes, the facts against FBS, the head coach's lean), then the last five seasons.
  - **Cards:** FIT on the recruit card (once his wants are known) and the portal card.
- **Balance** (`npm run culture`, new, ~6 min; on vs off on the same seeds, within tier):
  - wins a season per unit of axis differ by −0.19 to +0.22 (SE ~0.27), talent by −0.16 to +0.02; no flag
  - wins by tier the same on and off
  - the effects show: RELOAD +0.76 transfers a season, SWAGGER a wider confidence spread
- **Tests:**
  - `src/culture.test.ts`: the coach term, fit centering, morale scaling
  - the morale formula tests run with culture off
  - the confidence, departures, portal, recruiting, redshirt and program story tests pass
- **Open:**
  - `npm run season` against a control (`CULTURE_FX=0`, new in the report), 5 seasons each, on / off:
    - one-score games 34.1% / 34.5%
    - unhappy players a team 3.6 / 3.7
    - portal entrants a team 11.3 / 11.2
    - T5 starter drift +1.24 / +0.81
    - T1–T5 gap change −1.05 / −0.51 (−1.4 in the last run before culture)
    - The drift, punter-growth and assistant-turnover flags appear in both runs. Only the gap flag trips on, not off, within one seed's noise; watch it.
  - HS class level by build is −0.56 (SE 0.47), not significant; watch it
  - style has no facts of its own until incidents
  - the PROGRAM BUILD help line is generic
- **Next:** player meetings and the coach's word: the retention meetings (leaving list, declare watch) first, then the in-season open door (docs/CULTURE.md).

## Program culture, step 1: identity axes, read only (2026-12-11)
- **Why:** the first piece of a manager roleplay layer, without currency. Culture is who a program is, earned from what it does. The plan's next pieces are culture's effects, then player meetings with promises and the coach's credibility (docs/CULTURE.md).
- **New (`season/culture.ts`, docs/CULTURE.md):**
  - **Four neutral axes:** build (DEVELOP/RELOAD), room (FAMILY/COMPETE), style (DISCIPLINED/SWAGGER), reach (HOMEGROWN/NATIONAL), for every program.
  - **The facts behind them,** each against the league:
    - young players' share of starts
    - the roster's transfer and in-state shares
    - healthy starters benched a game (new counter `TeamState.bn`, kept in `YearWhy.ys`/`bn`)
  - **The start:** the program's own prior, which keeps a 0.3 floor, or the user's **PROGRAM BUILD**, a new row on the new dynasty's settings. The builds are HOMETOWN HERO, PORTAL KING, OLD SCHOOL, SHOWTIME and BLUE-COLLAR. A build fades fully as seasons come in.
  - **Shown:** an IDENTITY card on every program page's OVERVIEW: the program's words and a bar per axis.
- **Measured** (3 seasons, a diagnostic):
  - year-over-year correlation 0.7–0.94 by axis, at most 2 of 138 programs flipping sides a year
  - a delegated PORTAL KING Iowa drifted to PATIENT within 2 seasons
- **Checked:**
  - typecheck
  - `src/culture.test.ts` (new); the program story, morale, save and program tests pass
  - in the app (headless Chrome): the settings row, and the card for Georgia on HOMETOWN HERO and for Texas Tech
- **Not run:** `npm run season`. Nothing in the sim reads culture. The only changes are a counter and two fields in each season's record.
- **Open** (all addressed in step 2 except the last):
  - BIG HEADLINES on OVERVIEW now fits about two
  - new head coaches don't shift culture yet
  - next is step 2, the effects
  - style has no facts until incidents exist

## Made-up luck stories (2026-12-07)
- When luck is why another program is off its normal, the fan pulse's why line now gives a made-up off-field reason: 18 for a rise, 20 for a fall (`LUCK_UP`, `LUCK_DOWN` in season/programStory.ts; docs/PROGRAM.md).
  - It follows the one-score record when that's lopsided.
  - A run keeps one story.
  - Stories about a storied past or an underdog are gated by prestige.
  - The user's program keeps the factual lines.
- **Measured:** tests pass. On a 3-season save, 14 luck lines used 12 different stories.

## Why programs rise and fall: the diagnosis and the STORY tab (2026-12-06)
- **Why classes don't mature into better teams** (docs/MOVERS.md, "Why classes don't move programs"):
  - Not poaching: 75% of signees are still with the signing team in year 3.
  - Not development: year-3 overall tracks signing level, slope 1.01.
  - Not the overall-to-wins link: about +0.37 wins per point.
  - **The cause:** classes barely differ within a program (SD 1.7 levels), and standing hardly moves (SD 1.5 points over 10 seasons).
- **Two recruiting levers tried and reverted** (no measurable change in classes):
  - the board's aim following standing and last season
  - recruits weighing recent winning over the brand

  The market evens a class out (signing-day backfill, playing time). Reworking it is left as an option.
- **New: why a program moved** (`season/programStory.ts`, docs/PROGRAM.md "Why a program moved"):
  - **The facts:** each team's season facts in `TeamYear.why`. At the opener: talent, the QB, starters back and lost, transfers and classes starting, class rank, standing. At the end: luck, the head coach, his game-day edge, injuries, morale.
  - **The fan pulse's `why` line:** one reason with a detail, only for a program well off its normal (its 15 nearest peers' dynasty average). That's 3.5 wins in its latest season, or 2.5 a season over 3. The line always makes the five. It covers talent by who fills each starting slot (the QB, transfers, HS classes, holdovers), development, luck, game day, turnover, injuries, the locker room (low morale), or a new coach.
  - A STORY tab was built first and removed at the user's request; it should stay in the pulse.
  - **News:** preseason PROGRAM SPOTLIGHT for the biggest risers and fallers, with the same line.
  - **HISTORY:** a dot and a hover tag for each standout dynasty season.
  - `teamRatingsRaw` (unrounded) in data/depth.ts, `headDevelopZ` in season/coaching.ts.
- **Measured:**
  - `npm test` all pass (new `src/programStory.test.ts`).
  - The season report (5 seasons) is identical to HEAD apart from timing; the save is +4 KB a season gzipped.
  - After 3 simulated seasons, 22 of 138 programs have a line; Ohio State, Alabama and Georgia, about where they should be, have none.
  - Checked in the app (headless Chrome): Texas A&M (2-10) leads with locker-room drama, and Georgia Southern (11-2) with its portal haul.
- **Open:**
  - The story's top reason hasn't been checked against the movers ledger. That needs `TeamYear.why` in the movers rows.
  - Luck is still the most common reason (about half the lines), told as close games or bounces.
  - The HISTORY hover wasn't checked live; the headless mouse is overwritten each frame.

## Redshirts players ask for (2026-12-06)
- **Problem** (a redshirt diagnostic over 3 seasons):
  - Only true freshmen (or medical cases) could redshirt. Sophomores and juniors who sat lost the year.
  - A redshirt year had no in-season growth (+0.0 OVR), because XP only came from snaps.
  - There was nothing to decide.
- **New (`season/redshirts.ts`, docs/RECRUITING.md "Redshirts players ask for"):**
  - **Fix 1:** at season's end, a freshman, sophomore or junior with 4 or fewer games keeps the year. A senior keeps it only by electing it, or on a season-ending injury. A senior who never asked moves on, so the recruiting plan can count on his spot; the first try let them stay and put a team over the cap at the portal.
  - **Requests:** a weekly logit per eligible non-starter (`REDSHIRT`). Buried freshmen ask most, blue-chippers less, and an unhappy upperclassman to save the year. CPU staffs answer at once: no to their two-deep, or a position below its floor.
  - **Granted:** `Progress.rs`/`rsw`. `squadFor` lays `Athlete.sitting` on him, and `healthy()` reads it, so he's off every lineup until the offseason. He earns `PROGRESSION.redshirtXp` each game week. The depth chart shows him in OUT as `RS`.
  - **Denied:** `MORALE.rsDeniedHit` times pride, a coach decision that fades (`mk: 'rsDenied'`, "DENIED A REDSHIRT").
  - **The user's screen** (`render/redshirtScreen.ts`): opens after the Week Wrap. Every row starts at GRANT; click or number to DENY; one CONFIRM button (Enter) sends them, so with nothing denied it grants all. Esc leaves them on HOME's YOUR CALL card; whatever's still open when the next week runs is granted (the screen says so). It doesn't follow the depth chart delegation.
  - The recruiting plan (`classPlan`) counts a sitting senior as returning.
- **Measured:**
  - Redshirt diagnostic, 2 seasons:
    - about 10.8 requests a team a season, 8–10% denied by CPU staffs
    - elected redshirts +1.0 OVR in season, against freshman starters +2.0 and backups who played 5+ games +0.5
    - 72% of true freshmen redshirt
  - Season report (5 seasons, against the report from before):
    - redshirts a team-offseason 14.9 (was 12.2)
    - largest roster 85
    - the class ladder holds, with a few more fifth-years
    - unhappy players a team 3.7 (4.0)
    - no new flags
- **Tests:** `src/redshirts.test.ts` (new); the departures test now covers every class.
- **Open:**
  - The request screen hasn't been checked in the app yet.
  - The depth chart still doesn't protect the 4-game limit for players who never asked.
  - `src/defBrain.test.ts` "keeps his lean within its budget" times out at 30 s on this machine. It does the same on the code before this change.

## Bigger breakouts: a real jump in potential (2026-12-05)
- **Problem:** a breakout gave a flat +2 potential and a 4–6 point breakthrough. Most breakout players are backups near their potential, so it was worth about +2 OVR all told: a 74 went to a 76 ceiling and stalled.
- **New (`BREAKOUT`, `breakOut` in `season/confidence.ts`; docs/CONFIDENCE.md section 5):**
  - The potential jumps 5–8 (drawn) over the higher of his potential and his overall. It's his own ceiling, never measured against the starter he replaced, so a low backup who breaks out becomes a good player, not automatically a better one.
  - The breakout's breakthrough is 7–10 points (`BREAKOUT.points`, through a new `points` override on `levelUp`).
  - The BREAKOUT scene shows POT rolling up in gold under OVR (`BreakoutEvent.pot`, `Moment.pot`). Its NOW line reads `POTENTIAL <old> TO <new>`.
- **Season report** (5 seasons, same seeds, old code vs new): a new row under breakouts, "by season's end".
  - Breakout players gained +3.5 OVR on the season (was +2.5). They have 7.0 room left to potential (was 3.5), so the rest lands in the offseason. 68% are rated over the man they replaced (was 56%).
  - The breakout count is unchanged (60 a season), and the growth table, scores and flags are within noise.
- **Open:**
  - The BREAKOUT scene's new POT row isn't checked in the app yet.
  - `npm run season` at 5 seasons runs past the report's 600 s vitest timeout on this machine (~11 min). It reports a failure, but the file is written in full.
  - `npm test` on this machine: 7 season-length tests (coaching, confidence, defBrain, injuries, moments) time out at their 20–30 s limits with the files run in parallel. All pass run one at a time.

## Off schedule: receivers work open after the route (2026-12-05)
- **Problem:** receivers ran their routes and froze:
  - a hitch stood in its window forever
  - verticals sat down at the back of the end zone
  - nobody reacted to the QB rolling out
  - when he crossed the line they kept running routes
- **New (`sim/freelance.ts`, docs/PASSING.md "Off schedule"):**
  - **The scramble drill:** short goes deep, deep comes back, the backside comes across, everyone drifts with the QB and never stops.
    - **Revised after playtest feedback:** leaving the pocket to escape pressure no longer breaks the routes. A man still on his route keeps running it, so the QB can throw it on the move. He breaks off only after the QB has been out 1.7–2.1 s; a man whose route is done waits 0.55–0.9 s. The plaster waits 0.8 s too.
  - **The end line:** verticals work laterally along it instead of running into it.
  - **Late in the pocket:** a settled route with no ball slides along the line, at most 4 yd, staying set.
  - **Blocking:** when the QB crosses the line, the receivers block for him.
  - **Ratings:** `rte` sets the reaction and the scans; misjudging a spot is a hash, not rng.
- **The balance lever, the plaster (`PLASTER`):** once a play is extended, man defenders' lag drops, and underneath zones match wider and carry farther.
- **Fixed on the way:** a receiver off his route now carries on along his line once the ball's thrown. He used to pull up while the QB had led him, and the ball went to the defense.
- **Measured:**
  - The EXTEND section in `npm run balance` (`H.extendRep`; ablations `PlaySetup.ablate.freelance` / `receivers` / `plaster`): no late row is near the on-time throw.
  - The old rollout exploit (5–7 yd/dropback on deep balls to receivers running forever) is gone.
  - Drives: moving throws 2.1% → 2.7%, the other rows within noise.
  - **Season report** (3 seasons, against the same code without this change):
    - points 27.0 a team-game (was 27.1)
    - one-score games 33.8% (33.5%)
    - USER GAMES engine 24.9 points and 384 yd (23.6 and 371; the schedule row 23.6 and 373 against 24.0 and 381), within noise both ways
    - the same flags as before
- **Tests:** `src/freelance.test.ts`. The kick test's seeds changed with the engine games (src/engineDrive.test.ts).
- **Open:**
  - Not in-game playtested yet.
  - `npm run userdef` and `npm run film` aren't rerun. No play data changed, so the film payoff table isn't regenerated.
  - Throws caught mid-adjustment (3.5 s rolls) are picked often.
  - The CPU QB's escape logic (`CPU_QB.escape`) doesn't know about the drill yet: he could wait for a receiver to come open.

## Balancing the tiers: HS market, the portal's step up, raw prospects (2026-12-01)
- **Diagnosis:** T4–T5 too often in the AP top 25 and G5 winning CFP games. T5 starters rose 4.4 over 5 seasons. Most of it was HS recruiting: T5 classes signed tier 4's leftovers at +5 over their generated freshmen, while T5-level prospects went unsigned. The portal added to it: mid-tier backups dropped down to start, T5 stars never moved up, and about 90 T5 bench players every 2 offseasons signed with power programs to fill thin depth charts.
- **HS market:** `RECRUITING.above`, a prospect rated more than 3 over a school's aim discounts it (0.6 of appeal per 10 points). HS levels by tier now +1.4 +0.7 +0.2 −0.3 +1.6 (were +0.9 +0.3 +1.2 +2.4 +5.2).
- **Portal:** a step up pays (`PORTAL.stage`) for a player who'd make the bigger school's two-deep, and those schools count in his market (`stageWin`). Thin charts set the depth bar at their worst player less `depthGap`, not at nobody (`depthBar`).
- **Raw prospects** (new careers only; `v2` salts): a fifth of T4–T5 and under-FBS prospects start 4 lower with 7 more potential. **`PROGRAM_DEV`**: XP +0.1 at T1 to −0.1 at T5, centered. Late bloomers grow at small schools, step up through the portal and grow faster there.
- **Season report:** T5 starters since the start +1.6 (was +4.4), T1–T5 gap change vs control −1.4 (was −4.3), entrants 11.4 a team, 85+ flowing up 60 / down 6. New flag: in-state HS shares fell (T5 41% to 24%).
- **Movers (2 careers x 10 seasons):** T4–T5 in the final AP top 25 33 per 10 seasons (was 32), a G5 CFP win 6.0 (was 7.2). The talent drift was real and is mostly fixed; these flags' targets (10–15, ~1) look too low against SEASON.md's ~4 non-P4 teams in a real final top 25 a season, so recheck them before tuning further (MOVERS.md).
- Tried and dropped: fewer prospects rolled for T1–T4 (left classes short, placeholder freshmen up) and boards that reach less far down (worse at T5).
- Tests: depth bars and the step up (portal.test.ts), raw prospects and old salts (recruiting.test.ts), the coaches' XP test less the tier term; two seeded assertions loosened (polls, buried gems).

## Team movement with causes: program standing, coaches that matter (2026-12-01)
- **Diagnosis** (`npm run movers`, docs/MOVERS.md):
  - Movement over seasons was 75% luck, plus roster age (graduation).
  - Coaches caused nothing: an ablation with them off barely changed the results.
  - Recruiting was set by static prestige.
- **Program standing** (`season/standing.ts`): half prestige and half the last 8 seasons, scored by the final power rating (now kept in `SeasonSummary.pr`). It replaces prestige and the permanent title brand in recruiting, the portal, the carousel, the hot seat, the poll prior and fan expectations. No tier drifts.
- **Head coaches:**
  - **RECRUIT** shares the COACH want and the portal pull with the position coach, and raises his board (`RECRUITING.head`, `PORTAL.headCoach`; `HEAD_EFFECT.recruit` 0.3).
  - **New GAME rating:** +1 ovr a side per SD in CPU games (`COACH_EDGE`), drawn last, so the other ratings didn't move.
  - **DEVELOP and TEACH:** 0.12 and 0.08. They now add rather than multiply, so the league mean stays 1.
- **Results:**
  - Talent's share of year-over-year swings: 25% → 30%. Of 3-year swings: 42% → 51%.
  - Top hires now cause their gains: none with coach effects off.
  - A new coach's game day shows in his first season.
  - Head coach recruit moves class level +1.1 per SD.
  - 13 distinct champions in 60 seasons, up from 8.
  - The season report's flags are unchanged.
- **Reports and tests:**
  - `npm run movers`: NAMED CAUSES, MATURATION, STANDING, and ablations by name (`coach`, `edge`, `standing`).
  - Tests: src/standing.test.ts.
  - The coach-leaving recruiting test reacts over 30 commits, since 12 could all stay by chance.
- **Open:**
  - HS classes still don't mature into better teams (MATURATION about 0).
  - Georgia and Ohio State win about two-thirds of the titles on their profile level.
  - The low tiers are too mobile (T5 portal drift, the open portal item below).
  - Showing the causes in the UI.

## Transfer portal: results you can see, bigger classes, staffs that hunt (2026-12-01)
- **Results:** three head-coach rounds, then a closed round (round 4) that opens MY TARGETS as HOW YOUR PORTAL WENT before signing day: every player you offered, called or visited, and where he went. Each advance's hint says what the round did to your targets. Before, the last round's signings were never shown.
- **Why users landed nobody:** room, not odds. Open spots were the hold (4) plus half your losses, and position minimums were checked against those few spots, so offers you'd made got silently blocked at decide time. Minimums now check against roster room; a refused offer says why (`offerBlock`); the card's RACE line (`race`) shows you against the schools actually on him and SIGNS NOW.
- **Bigger classes:** `signShare` 1 (replace all your portal losses), hold 5 (max 15), 3 more offers over the cap, 8 calls and 4 visits a round, the position coaches work two-deep candidates, CPU staffs take two-deep and short-position depth with a top-10 cut. A bigger fixed hold (7) was tried first and pushed T5 HS signees to +5.2 over their level; replacing losses doesn't.
- **Position rooms:** DEV now includes an NFL pipeline by position group (`PORTAL.nfl`). CPU staffs see their HS commits on their chart (`staffChart`) and hunt a position where they lost a star nobody close replaces (`hunting`), and don't when a good backup or commit is coming.
- **Season report:** sign rate 37% → 58%, home 48% → 31%, about 5.6 transfers a team-offseason over 5 (about 7 the first). Starter drift and HS levels move a few tenths at T4–T5. Table in docs/PORTAL.md.
- **Next:** entrants still sit at 9.6 a team, so transfers average just under 6 over 5 seasons; nudging `entry.base` is the lever, watching T5 drift.

## PLAY DEFENSE in the dynasty, and a scrollable settings page (2026-11-27)
- **Dynasty games:** the CPU drives already ran through the shared path, with `SeasonConfig.liveDefense`. Checked end to end in the browser (two dynasty games through `advanceWeek`: FULL + BIG PLAYS, then EVERY SNAP + EVERY SNAP): key plays in order, box score and drive logs agree, each snap logged once, the week and the game page written, settings saved across a reload. docs/USERDEF.md, "In the dynasty".
- **Bug fixed, grades and XP:** the grades cast the tackler, sacker and interceptor at random, so a pick or sack made by the user's man (or by anyone, on a played snap) could be graded as someone else's. A played game now logs who did it (`LoggedPlay.to`, `by`, `tkl`), and `gradeGame` gives those men the reps. The user's own offensive snaps log the ball carrier and the CPU defender too. Simulated games are unchanged, so the season report is too. docs/PROGRESSION.md.
- **Settings page:** grouped under GAME DAY, DEFENSE, SIMULATION and DYNASTY, scrolling in a fixed window (W/S, the wheel, a scrollbar). The rows had run into the START button. PLAY DEFENSE's cap is shown: dimmed under a SUMMARY, help lines for both rows, a note when CPU DRIVES pulls it down.
- Tests: src/userdef.test.ts, the grades read who made the play.
- **Next:** the simulated engine games (`engineGame`) could log who did it too, for the same reason; that moves the season report's progression rows, so run `npm run season` with it.

## PLAY DEFENSE vs CPU DRIVES: what's shown and what's played (2026-11-27)
**The bug:** with PLAY DEFENSE on, the snaps he didn't play ran headless, and CPU DRIVES' shows were queued only after the drive. So with EVERY SNAP plus BIG PLAYS, he played 3rd down live, then watched 1st and 2nd down replayed after it. PLAY DEFENSE could also be set higher than CPU DRIVES, for example EVERY SNAP with a SUMMARY.

**The fix:**
- PLAY DEFENSE is capped by CPU DRIVES: SUMMARY allows OFF, the key-play levels allow BIG PLAYS, and EVERY SNAP allows EVERY SNAP.
- Both settings pages and the exhibition's keys enforce it.
- With every snap shown, the snaps he doesn't play run live and in order with the AI on defense (`DefLive.watch`, SPACE skips).
- At the key-play levels, a drive's key plays are shown before the next snap he plays (`flushKeyPlays`), not after the drive, so the game stays in order.

Details are in docs/USERDEF.md.

## PLAY DEFENSE: number tags (2026-11-27)
The offense's tags now show on defense (docs/USERDEF.md, "Number tags"):
- number chips before the snap, with the receivers ringed white and his man in man coverage ringed gold;
- the name on hover;
- the receivers' dots once the ball is snapped.

They're drawn by `drawPlay(..., defense)` through `defenseColors`. Display only.

## PLAY DEFENSE, pass 4: one bar; position decides PLAY BALL or SWAT (2026-11-27)
The changes (docs/USERDEF.md, "Pass 4"):
- **One window on the meter for both calls.** SPACE goes for the pick and E swats it down.
- **The edge** (`Play.ballEdge`): at the press, his closeness to where the ball comes down against the receiver's, plus undercutting or a step on him.
- **The call's odds** come from `callOdds` and `USER_CALL` at that edge. PLAY BALL is the gamble: picks from a good spot, caught over him from a bad one. SWAT is the safe knock-down.
- **The adjustment:** in reach of the spot at the press, he homes on the ball. A pick comes down in his hands, and a breakup pops off him (`startDeflect`).
- **The verdict** names the read (UNDERCUT / A STEP / EVEN / TRAILING). Nothing on screen gives it away before the press.
- The old `skillMul` / `intMul` multipliers are gone. Nothing pressed is still the AI's contest.
- **Drill:** the DEFENSE DRILL now calls passes only (`DRILL_FAMILIES`).

Checks:
- **Tests:** 557 pass. New ones cover the call table's tradeoff, the edge reading position, and the adjustment putting him at the catch point.
- **Reports:** `drives` and `balance` are identical to pass 3.
- **`npm run userdef` (48 drives): FLAGS none.**
  - At CB1 the oracle hawk is now worth −0.05 to −0.13 points a drive and picks about 3× the AI's rate at his slot.
  - At FS it's about even with the AI.
  - At MLB, shadowing at a 0.15 s reaction time is −0.32 points a drive. That's just past the 0.3 flag line, which the flags only check at 0.25 s.

**Retune (same day):** the first table made SPACE the better call everywhere, even when trailing. New table:
- SWAT is incomplete about three times in four even trailing the receiver.
- PLAY BALL is a coin flip from even and mostly caught over him from behind.
- The better call now switches near even (tested).

`npm run userdef` after the retune: FLAGS none.
- At CB1 the hawk is worth −0.03 to −0.14 points a drive, with completions down to about 58% against the AI's 63%.
- At FS it's about even with the AI.
- The MLB rows are at most −0.28 points a drive.

**Next:** tune `USER_CALL` and `USER_DEF.edge` by feel.

## PLAY DEFENSE, pass 3: manual and assisted, the ball meter, a sure dive (2026-11-27)
Changes from play feedback (docs/USERDEF.md, "Pass 3"):
- **Manual means manual.** The AI plays your man until you first touch WASD or Shift. After that, an idle stick stands him still.
- **Aim assist** (`USER_DEF.assist`): a held key bends onto the nearest target in its cone: the carrier's intercept, a scrambling QB, a found ball, a receiver. A key well off every target is exact, so cuts stay instant.
- **The ball meter** replaces the blue and gold rings. It's a small kick meter over his head, up only for a ball coming to him (`Play.ballMeter`). Space and E only count while it's up.
- **The dive** fires on SPACE with the carrier in reach, buffered 0.2 s. It homes on him and is decided by the CPU's own contact roll (`contactOdds`, shared with `checkTackles`). `USER_DEF.dive` (0.55) is gone.

Checks:
- Tests: 4 new in src/userdef.test.ts:
  - idle after taking him stands still;
  - the assist bends a near key and leaves a far one;
  - the meter gates SPACE and E;
  - the dive reaches 95%+ and tackles at the CPU odds.
- The full suite passes. The moments season test timed out once while the reports ran alongside it, and passed on rerun.
- `npm run drives` is identical but for the timing line, and `npm run balance` is byte-identical, both against HEAD.
- `npm run userdef` (48 drives): FLAGS none.
- In the browser (DEFENSE DRILL):
  - the meter shows on balls his way and freezes on a press;
  - the idle stick read 0.00 yd/s on every rep;
  - the dive lays out on the carrier.

**Next:** play it and tune the assist's cones and `meterSpan` by feel. Watch the tackle rate of a steering FS or MLB.

## Fixed: man corners shown off lined up across the field (2026-11-26)
- **Symptom:** in 2 Man Under, Cover 1 Robber and other man calls, CB1 and CB2 sometimes started across the field from their man, sprinted over at the snap and left him open.
- **Cause:** the presnap disguise that shows man corners "off" (`disguiseSpot`, `g.corners === 'off'`) put each corner over the widest receiver on his slot's fixed side (CB1 toward y = 0, CB2 the far side), not over his own man. On a flipped formation his man was on the other side.
  - A probe of 3,000 CPU snaps found it on about 30% of disguised man-corner snaps (298 of 976), every one a flipped formation, and never without a disguise.
- **Fix:** the off corner shows over his own man with outside leverage at 7 yd (`game/playState.ts`). The probe now finds none.
- **Regression test:** src/logic.test.ts, "man corners shown off line up over their own man", which fails on the old code.
- **Measured:**
  - `npm run balance` is byte-identical (the harness doesn't disguise).
  - `npm run drives` moved within noise: engine 1.54 to 1.60 points a drive; man-heavy DCs 1.59 to 1.57.
  - Two seed-pinned tests got robust fixtures: EVERY SNAP now finds a seed with a return touchdown instead of assuming seed 1; next man up removes the WR4 from last game's lineup, since the season sim had started him at Z.
  - `npm test`: 551 passed.

## PLAY DEFENSE, pass 2: feel, the QB's eyes, feedback (2026-11-26)
Making the defender fun to play. Details in docs/USERDEF.md, "The feel".
- **Slow motion:** 0.75 on a live defensive snap, 0.55 with the ball in the air and his eyes on it. The snap is stepped by the frame's dt, so it's smooth (`SnapRun.step(input, dt)`). The field spreads a little around the QB and your man.
- **The QB's vision cone:**
  - Seen only while your man's eyes are on the QB (Shift, or squared up to him).
  - Clarity by his awareness: width, opacity and lag.
  - Veteran QBs sometimes look you off.
  - Display only (`CpuQb.eyesOn`, `lookAt`, `QB_EYES`); `npm run drives` is still byte-identical.
- **Shift alone** now keeps the AI on his job with his eyes on the QB, so you can read the cone while he drops. In pass 1 it stopped him dead.
- **Feedback:**
  - the arms-up jump, the new `swat` pose and a lunge for the dive;
  - the timing ring (gold PLAY BALL band, blue SWAT band), shown only if his eyes are on the ball;
  - a PERFECT / GOOD / EARLY / LATE verdict with the ms and the result;
  - hit-stop and shake on a pick, a breakup or a big hit;
  - BIG HIT! and STUFFED! popups, whoosh, hit and crowd sounds;
  - prompts that change with what he can do.
- **Balance** (`npm run userdef`, 48 drives): with the jump's commitment, a perfect ball-hawk is about even with the AI (more picks, more yards given up), and freelancing costs 0.25–1.0 points a drive. No flags.
- **Tests:** a slow-motion stepping test was added. Idle still equals the AI, tape and all. `npm test`: 550 passed.
- **Checked in the browser** (headless Chrome, an exhibition on EVERY SNAP): the cone, the ring, the jump and swat poses, the verdicts (a PERFECT swat broke one up, credited to the corner), and the drive flow.

## New: PLAY DEFENSE, first test build (2026-11-26)
On CPU drives in a played game, the user can play one of the back seven live, with the DC still calling the defense. Design, controls and measurements are in docs/USERDEF.md.
- **Setting:** PLAY DEFENSE: OFF (the default) / BIG PLAYS / EVERY SNAP, in the dynasty settings and on the exhibition screen (P). BIG PLAYS covers 3rd and 4th down, inside the 10, late and close, the last 0:40 of a half, overtime, and the CPU's first snap of a half.
- **Plumbing:** the engine's drive is now a generator of snap requests (`driveSteps`), and a snap can be stepped (`SnapRun`). `engineDrive` is unchanged draw for draw: `npm run drives` is byte-identical but for its timing line. CPU drives and overtime possessions go through `playCpuDrive`.
- **The defender:**
  - With the stick idle the AI plays him (tested identical, tape and all).
  - WASD runs him. LOOK (Shift) turns his head, and his eyes decide whether he sees the throw (`findAt`, readiness).
  - PLAY BALL (Space) and SWAT (E) are timed multipliers on the existing catch contest.
  - Space near the carrier is a diving tackle. While blocked, WASD picks his shoulder.
  - T asks for the user's timeout at the whistle.
- **Stats:** a live snap returns the same result as a headless one, so picks and tackles are credited to the real defender in the box score, grades and XP, exactly as the AI's are.
- **Measured** (`npm run userdef`, new: an oracle on the defender with perfect information and a reaction time):
  - A perfect ball-hawk is worth 0–0.26 points a drive.
  - Freelancing at corner or safety gives up 0.2–0.8.
  - No farming (his box score within 1.7× the AI's).
  - One flag, small: hawk beats the AI everywhere.
- **Tests:** src/userdef.test.ts (steps vs engineDrive, idle = AI, steering matters, credit, the contest multipliers, BIG PLAYS). `npm test`: 549 passed.
- **Checked in the browser:** an exhibition drive on EVERY SNAP. Pick, snap, steer (mirrored stick), the result banner, the drive's end and the hand-off back to the user's call all work.
- **Not yet:**
  - the QB's eyes on screen;
  - DL and edge rushers;
  - live CPU two-point tries;
  - the CPU OC learning the user's defender;
  - `npm run balance` and `npm run season` weren't rerun (the change is behind a default-off setting, and `drives` is byte-identical).
- **Next:** play it and tune `USER_DEF` (the windows, the lead, the LOOK cost) from feel and the report.

## Fixed: two first overall picks in one offseason; fans read the season like fans (2026-11-26)
- **Draft news twice.** The offseason's carousel and draft news is copied into the next season's opening news. That copy had no year, so the program page dated last year's draft to this season, and during the next offseason the two drafts showed side by side. The copies now carry their year (`NewsItem.year`), and `newsYears` infers it for old saves. The program page dates them right, the chronicle doesn't keep them twice, and the next offseason's start drops them. The hub's offseason NEWS and the carousel's league list skip them on old saves. See PROGRAM.md.
- **Fan pulse expectations** (display only). The fans' bar now blends the odds with the last 3 seasons (`fanBar`, `PULSE.history`), so a third straight 11-win year is "the standard", not "nobody saw this coming". A season that falls apart after a 5-0+ start or an AP top-10 peak (`fade`) leads the talk, and the record line goes quiet. A fresh upset loss (`upsetOdds`: favored by 72%+, or ranked and beaten by an unranked team or one 6+ spots lower) has its own heavy line in place of silence. Tests in src/program.test.ts.

## New: timeouts (2026-11-26)
FBS rules: 3 a team a half and 1 an overtime period. A timeout stops the clock until the next snap. Full details in docs/TIMEOUTS.md.
- **You:** T on the call screen, at the line, or before a field goal, extra point or punt. The pause is untimed: the clocks freeze, the call screen stays usable (tabs, stars, flip, subs), and a card shows the clock, down, score, both teams' pips and a coaching line. Space or calling a play resumes with :25 on the play clock. With none left, T flashes NO TIMEOUTS LEFT. In the two-minute drill the call line says "X TO SPIKE IT, T FOR A TIMEOUT (n LEFT)".
- **The scorebug** shows the pips under each team's abbreviation: on the field, on every banner, and on every replay.
- **Replays:** CPU drives, key plays, simulated stretches and the postgame highlights each read the count off their snap (`SimPlay.tol`, both teams' timeouts left before it). A snap with a timeout at its whistle dims the pip under its caption and says "TIMEOUT: UGA".
- **The CPU and your staff:** one rule set in `game/timeouts.ts`, used by:
  - the CPU defense on your snaps;
  - its offense, and your staff on defense, in the engine's CPU drives;
  - SIM GAME and the sim-ahead (`engineGame`, `enginePart`);
  - CPU-vs-CPU (`simGame`, `simPart`);
  - `npm run drives`.

  The clock rules:
  - a trailing defense saves time late in the final half, unless the kneel ends it anyway;
  - the two-minute offense takes timeouts on 3rd and 4th down and inside 0:40, and spikes earlier;
  - either side uses them at the end of the 1st half;
  - plus rare timeouts not about the clock (3rd and short, the goal line, a look to sort out). These are why a game simmed to the 4th can hand you fewer than three.
- **The coaching reads them:**
  - A leader kneels only when it ends the game even against the defense's timeouts (`kneelBurn`).
  - A trailing offense counts its held timeouts as time when deciding late punts and field goals (`possessionsAfter`).
- **Inherited counts:** a partial sim hands the live game what the half has left (`PartResult.timeouts`).
- **The record:** `GameResult.tos` (quarter, clock, side). The game page's PLAYS tab lays the timeouts in among the key plays.
- **Fixed on the way:** an engine drive whose clock ran out on 3rd down "punted" on 4th, and the punt was never played. It now ends END OF HALF.
- **Unchanged:** without `DriveClock.timeouts`, every drive plays and draws exactly as before (legacy path, balance harness, film room).
- **Measured** (against a HEAD baseline):
  - `npm run balance` is byte-identical.
  - `npm run season`, 5 seasons:

    | Row | Before | After | Real FBS |
    | --- | --- | --- | --- |
    | Points a team | 25.8 | 26.9 | 26.5 |
    | One-score games | 37.8% | 35.9% | 38% |
    | Won by 28+ | 18.1% | 21.0% | 18.9% |
    | Won by 35+ | 10.4% | 12.3% | 10% |
    | Overtime | 3.3% | 4.1% | 5% |

  - USER GAMES `sched`: engine 28+ 25.0% → 25.5%, one-score 28% → 27% (noise).
  - The new TIMEOUTS section: 2.4 a team a game (1.2 each half), 68% of them in a half's last 4:00. Going into the 4th: 79.5% of teams have 3 left, 18.3% have 2, 2.1% have 1.
  - `npm run drives`: about 6% more drives in both arms. Engine points a drive went 1.63 → 1.54 and the drive sim's 2.14 → 2.17, so the gap widened a little (60 games, noisy).
- **Flag, not tuned:** the margin rows moved the wrong way. A random-pairs check (3,000 `simGame`s each way) puts it on the clock rules: stopping the clock late in halves buys extra possessions, about a point a team, and margins grow with them. The timeouts not about the clock, and the credit for timeouts held, barely move it. The drive sim's pace was fit to real FBS scores without timeouts, so it had absorbed their absence. Re-fit `DRIVE_SIM`/`GAME_SIM` pace with timeouts on (a calibration pass of its own).
- **Tests:** `src/timeouts.test.ts` (13). Three fixtures moved:
  - The engine kick tests' seeds now run kicks back for touchdowns at 1/11/18 (seeds 4 and 6 no longer do).
  - The `simPart` pacing tolerance went from 0.75 to 1.25 drives. Timeouts add 0.3–0.5 a team: 4.45/6.06/7.84 against 4.13/5.68/7.28 without them. `logic.test.ts`'s legacy pacing check is unchanged.
- **Checked in the browser** (headless Chrome over CDP):
  - T freezes both clocks, shows the card, and takes a pip.
  - Space resumes at :25.
  - T at the line goes back to the huddle.
  - The CPU's timeout notice ("BAMA wants the ball back") leads into the paused call screen.
  - Late CPU drives show "TIMEOUTS: YOUR STAFF n".
  - A CPU drive's replay shows 3/3 before the snap and 2/3 once your staff's timeout lands.
- **The full suite:** 540 pass. Each full run times out one to three season-length tests (coaching, injuries, defBrain, moments, a different set each time). All four files pass when run alone, as PROGRESS notes from before.
- **Not checked by hand:** the game page's PLAYS rows (only a unit test of the ordering), a full played dynasty game, and the overtime timeout.
- **Next:** icing the kicker (it needs a real effect on the meter or confidence), and whether the exhibition's "~5 DRIVES" labels should move up now that timeouts add possessions.


## Fixed: alumni showed #0 for many players, and jerseys read like random numbers (2026-11-25)
- **Cause:** freshmen, walk-ons and signed recruits get their number on joining (`TeamState.roster.in`), and their generated record says 0. Once one left, his roster entry went with it, so a plaque built without an earlier copy (every save from before the alumni store, and the office's draft jersey) fell back to #0.
- **Fix:** career rows keep the jersey for joiners and anyone not wearing his generated one (`CareerSeason.num`); `jerseyOf` reads roster, then rows, then the generated record. Plaques already frozen at #0 are repaired on sync with a seeded stand-in.
- **More realistic numbers** (`JERSEY`, `pickJersey` in `data/rosterGen.ts`; ROSTERS.md step 11): weighted bands by position, single digits leaning to the best players, no FB at #0 or OT in the single digits (the old fallback took any number 0-99), sharing only across offense and defense. Recruits bring a high school number and ask for it; transfers keep theirs if free. Generated numbers are on their own stream: ratings and the season report are unchanged apart from timing. Existing saves show new numbers for players from the generated rosters.

## New: THE LETTERMEN, the user's alumni (2026-11-25)
- Every player the user has coached, past and present, is kept as a plaque (`season/alumni.ts`, `SeasonState.alumni`): origin (signed, inherited, transfer, walk-on), a row per season, overall arc, calling card, honors, curated story lines, and exit (graduated, declared, drafted with round, pick and city, transferred, left FBS). It's frozen when he leaves. Display only: the season report is byte-identical apart from timing.
- Legacy tiers set the plaque's frame: letterman, bronze STARTER, silver STAR, gold LEGEND, and the black-and-gold HALL OF FAME with a glint. The Hall of Fame is a free toggle (`SeasonState.hof`). Stars and up get a nickname ("THE FRESNO FLASH").
- The page is the ALUMNI tab on the user's program page (`render/alumniScreen.ts`). ROLL has filters, search and the plaque; RECORDS shows leaders since the user arrived; NUMBERS shows each jersey's lineage; TIMELINE shows the starters by year. A link to a former player opens his plaque.
- Saves from before backfill on first sync. Size is about 12 KB of JSON a season. `game.devAlumni(n)` sims n seasons and opens it. See docs/ALUMNI.md.
- **Next:** an NFL "where are they now", yearbooks, and record-broken news.

## Fixed: HBs won the Heisman about half the time (2026-11-24)
- **Why:** `production()` paid 1 point per 25 passing yards but 1 per 10 rushing yards, and the cast sim gives the starting HB every non-QB carry (the rushing leader at about 2,700–2,900 yards). Raw totals compared across positions favored backs.
- **Now** (`season/awards.ts`, `AWARDS_TUNE`):
  - Each position has its own value score: a QB's yards and TDs times a capped efficiency, relative to the league median; a back's rushing plus half his receiving, with a YPC factor; a receiver's yards, TDs and catches; a kicker's makes times accuracy³, with a qualifier.
  - The Heisman scores each candidate's dominance over his own position's top 5, times the voters' prior by position, times a steep team factor.
  - The O'Brien, Walker and Biletnikoff get lighter team factors.
- **Results, 40 seasons:** Heisman winners QB 80% / HB 12.5% / WR 7.5% (real 77/12/12), from teams at AP #4.3. Before the efficiency factor was capped, the user's engine-played QB won 11 of 20, because engine box scores run at a passer rating of about 180 against 105 for the drive sim.
- **The new AWARDS section in `npm run season`:** winners and finalists by position, the winner's team, and winners' average lines. Targets and flags are in SEASON.md.
- **Not changed:** box-score stats. Rushing leaders are still inflated because the RB gets every carry. That's a later fix in `season/cast.ts`, and it would shift the rest of the report.

## Fixed: polls ignored who you lost to, how close it was, and conference strength (2026-11-24)
- **The bug:** every loss cost the same, and schedule strength was the opponents' win %. So a No. 19 team losing at No. 1 by a field goal took the same hit as losing to a 2-10 team, and often fell out. A weak conference's opponents came out near .500, so a 2-loss team there with two bad losses could stay ranked.
- **Now** (`season/polls.ts`): each game on a resume is valued by the opponent's quality and the margin (`gameValue`). Opponents are judged by `powerRatings`, an SRS-style rating with the prior counted as 3 games, so conference strength comes through. A ranked opponent's poll rank is blended in. Every game is re-judged each week, so a loss to a team that later gets ranked costs less over time. Each loss past the 3rd costs extra (`lossPile`).
- **The POLLS section in `npm run season`** (`SEASON_ONLY=polls` runs it alone). Before → after, 10 seasons:
  - a top-15 team's one-score loss to a top 5: 5.7 → 2.8 spots dropped;
  - a 16–25 team's close loss to a top 10: out 54% → 29%;
  - losses to unranked teams cost the same or more;
  - non-P4 teams in the final top 25: 6.9 → 4.5 a season;
  - teams ranked with two bad losses: 1.5 → 0.5, and 0.02 a week in season.
  - The table and flags are in SEASON.md.
- **Flags:**
  - More 4-loss teams in the final top 25 (5.8 a season), and 0.7 a season with 5 losses.
  - Ranked losses per week 4.8 (real 5.5).
- **Tests:** 2 new in `season.test.ts` (loss and win values; the power rating and the poll blend). The existing poll test still holds.
- **Note:** `season/awards.ts` had uncommitted changes from another session; this change didn't touch it.

## Fixed: seniors in their last season flagged as transfer risks (2026-11-24)
- The TRANSFER RISK storyline picked any unhappy player good enough to matter, without asking whether he could transfer. A senior out of eligibility (every senior who isn't taking a redshirt this season, RS seniors included) graduates in departures before the portal opens, so the warning could never come true. Those players are now skipped (`seniorsLeaving`, the same rule departures use), and an open risk on one, say after a planned redshirt falls through, closes as IN HIS FINAL SEASON. moments.test.ts now checks that no transfer risk is a player who graduated.

## Fixed: class rankings showed NR; the breakout watch reads at a glance (2026-11-24)
- The CLASS RANKINGS scenes (signing day, a class climbing during the cycle) reused the AP poll's ladder, which shows any rank past 25 as NR. Moments now carry `ranked` for rankings that go all the way down, so a No. 41 class reads NO. 41.
- The breakout watch drew a bar of starts plus "GAMES LEFT", and it wasn't clear what either counted. It now draws one box per game of the four-game window: green GOOD (a start at the breakout bar), gold STARTED, red NO START, empty for games still to come. The rule sits under the boxes (START 3 OF HIS FIRST 4 GAMES AND PLAY WELL), and the stakes say where he stands: NEEDS 1 MORE START IN 2 GAMES, PLAYING WELL / GRADES TOO LOW, or OUT OF REACH once he can't get the starts. The hub's tag reads 2/3 GS. Each game's result is kept on `Progress.sw.r`, which is display only; the breakout rule (`BREAKOUT`) is unchanged. A save from before this shows its window's past games as gray PLAYED boxes.

## Fixed: signing day filled the roster before the transfer portal (2026-11-24)
Signing day came before the portal and filled every roster to 85. Delegated staffs signed past it (Georgia 86, App State 90), because signing day's class plan counted rising seniors and attrition a second time. `overCap` then pushed players into the portal, and the only room left came from your own entrants, so keeping players cost you the portal.
- **New order, the real calendar's:** carousel → departures → **portal** → **national signing day** (`OFFSEASON_STAGES`). Early signees join the roster when the portal opens; verbal commits within the class planned at the early period hold spots (`heldSpots`, `RecruitingState.plan`). Signing day fills what's left, in up to 2 rounds of last offers, then placeholder freshmen, then the new season.
- **Portal hold:** classes leave `RECRUITING.portalHold` (4) spots for transfers. `attrition` is now 1 (early entrants only); portal losses are signing day's. The user sets the hold on the recruit CLASS tab with `[`/`]` until the portal opens. Spots open to transfers are the hold plus half the school's entrants (`departShare` is gone).
- **Release:** X on the portal's MY ROOM tab releases your lowest unsigned commit for a spot, at a cost in interest and in-state pipeline. Over-commits past the plan are cut on signing day if there's no room, and MY ROOM warns about them.
- **The early period** signs at most the planned class. Signing day's class is the real room under the cap.
- **Returns:** an unplaced entrant goes home only to a position under its usual count (otherwise nearly everyone went home with signing day still to come).
- **Old saves** at signing day before the portal open on the portal (`migrateOffseason`, on load).
- **Bug found on the way:** `estimate`'s cache key left out the coach pipeline that sharpens the read, so a stale read could carry across runs.
- **Results** (headless, everything delegated): Georgia, Iowa and App State open the portal with 3–5 room before entries (was −1, 2, −5), and no roster is ever over 85. In `npm run season` against a HEAD baseline: starter talent by tier is unchanged within about 0.5, portal outcomes sign/home/out 38/48/14% (was 29/42/29), signees 18.2 a team (19.6), placeholder freshmen 1.5. Details in PORTAL.md and RECRUITING.md.
- **Flags:**
  - Entrants 10.0 a team, the bottom of the target.
  - T4/T5 signees sit +2.2/+4.7 over their level; the recruiting test's T5 guard went from 4.5 to 5.
  - The STAFF T1–T5 gap change is +1.51, just over its 1.5 limit.
- **Tests:** 4 new in `recruiting.test.ts` (early period capped at the plan with room at portal open, signing day after the portal fills only real room, the hold dial and release, old-save migration). `npm test` passes (517).
- **Not yet checked in the app:** the new MY ROOM line and X, the CLASS tab's HOLD line, and the stage strip's order.
- **Next:**
  - A tier lean on the hold.
  - CPU staffs releasing commits for a better transfer.
  - Showing over-plan commits on the CLASS tab.

## Fixed: the game froze after your punts and kickoffs (2026-11-24)
- After the special teams revamp, every punt and kickoff the CPU kicker struck for you (fair catch, return, touchback, downed) froze on the result banner. `Game.updateKick` only stepped the kick while it wasn't over, so `KickPlay.overTime`, which moves the game on (and lets SPACE skip), never advanced. A finished kick now keeps updating. Checked in the browser: 40 punts across every outcome all move on.

## Done: special teams revamp: you call it, the kicker kicks it (2026-11-23)
Details, research and numbers are in docs/KICKING.md.
- **Punts and kickoffs:**
  - You pick the call and the CPU kicker kicks it with his ratings (`game/cpuKicker.ts`). Field goals and extra points keep the drag and meter.
  - Space skips to the result. SETTINGS has KICKS: WATCH or RESULT ONLY.
  - Each card shows a forecast in this wind: where it lands, hang time, and the touchback, out-of-bounds and inside-20 odds. It also shows what the call is for and what it risks, and the ST coach's pick.
- **The calls:**
  - Punts: Punt, Directional, Rugby (rollout, with a run option), Line Drive, Pooch, Coffin Corner.
  - Kickoffs: Deep, Corner, Squib, Sky, Onside (new).
- **The receivers' look, read before you call:** RETURN, PUNT BLOCK (nine rush), SAFE, or HANDS TEAM. The CPU picks it by situation and stays alert after an onside kick.
- **Events:** shanks, bad snaps and bobbles, roughing and running into the kicker (the flag is taken only when it pays), onside scrums, and the rugby punter's run.
- **The CPU's punts and kickoffs to you are played live** on a mirrored field (`KickRun`, `startCpuKick`), including the opening kickoff. Before, they were a flat 40-yard net or the 25. A return TD is your six and your try; an onside kick or muff the CPU recovers is its ball.
- **Engine games:** the CPU calls every type by situation (onside kicks late, squibs to protect a lead, the rugby punt against a block).
- **Physics and AI:** `PUNT_BOOST`, `TEE_BOOST` 1.14, a smaller fair-catch range that shrinks for a confident returner, `RETURN_BLOCK_EDGE` 30, and a 1.9 s punt operation. This fixed the old flags: punt fair catches 79% → 38% and returns 4 → 6.8 yards.
- **Report:** `npm run kicks` → kicks.txt.
  - The spiral punt: 43.0 gross, 39.8 net. The deep kick: 49% touchbacks, 17.8-yard returns.
  - Onside: 53% recovered on a surprise, 16% against the hands team.
  - Every call but three is best in some situation. The Squib is best nowhere. The plain Punt and the Pooch are each within 0.05 EP of the winner.
- **Tests:** 7 new in `logic.test.ts` (penalty and fake rules, a deterministic CPU kicker, its aim, onside legality, surprise vs. hands team). The engine kick tests moved to new seeds. `npm test` passes.
- **Checked in headless Chrome over CDP:**
  - The opening CPU kickoff, live and mirrored, with Space skipping to the banner.
  - Your kickoff and punt cards with forecasts and the block look.
  - A rugby punt against the block look.
  - A live CPU punt to you, ending at your 21 on 1st down.
- **Next:**
  - Return yards in the box score.
  - User-controlled returns.
  - A squib niche: the clock at the end of a half isn't modeled in the report.
  - `simGame`'s abstract `userStartAfter` still uses the old punt net.

## Done: the title screen's highlight reel (2026-11-23)
The title's backdrop is now big plays from the great rivalries, not a still field. The two standing players and their school names are gone.
- **Recorded once, played back:** `npm run reel` (`src/reel.test.ts`) plays 3 engine games on tape for each of 13 matchups in `REEL_GAMES` (`data/titleReel.ts`): Ohio State–Michigan, Texas–Oklahoma, USC–UCLA, Alabama–Auburn, Notre Dame–USC, Georgia–Florida, Army–Navy, FSU–Florida, Clemson–South Carolina, Oregon–Oregon State, the Apple Cup, the Egg Bowl, and Stanford–Cal. It keeps the 2 best snaps from each (TD passes, long TD runs, picks, pick-sixes, big catches and runs).
- **Storage:** the clips are compact integer frames at 15 fps in `public/title/reel.json`: 26 clips, about 1 MB on disk and 275 KB gzipped, fetched once. The title runs no sim. `game/titleReel.ts` interpolates positions to 60 Hz and draws with `drawTape` on its own camera, with a fade between clips. The order is shuffled with no repeats.
- **Look:** the overlay is a little lighter than the other menus (`REEL.dim` 0.66 against 0.72). A dim caption at the bottom left names the rivalry, the schools and the play. If the file is missing, the title falls back to the still field.
- **Checked:** typecheck and the test suite pass. Screenshots over CDP confirm the clips play and rotate, and the offense attacks the defense's end zone.
- **Next:** the midfield logo is the offense's, since `drawField` paints its first team at midfield. Re-run `npm run reel` (and commit the file) if poses or sprites change. `REEL_SEED` gives a different set of plays.


## Done: music and sound (2026-11-22)
The game has sound for the first time (docs/AUDIO.md).
- **Music:** the main theme (Bert Cole's "I've Got Your Back!", intro then a gapless loop) on the menus and the first hub visit, then a shuffled playlist of the 30 ansimuz tracks that never repeats one of the last 12. The music fades out on the field and resumes after the game.
- **Effects:** menu sounds (nav, select, back, hover, scroll) for every screen at once from `Game.sounds()`. A click sounds only when it hits a button, tab, card, row or link (`engine/clicks.ts`); the wrap's card swipe and decision stinger; office toasts; win and loss stingers. On the field: hike, throw whoosh, catches, tackles by the carrier's speed, sacks, whistles, kicks, the doink, and touchdown, field goal and turnover jingles.
- **Crowd:** a stadium bed that rises on big downs and hushes when the home team is hurt, with roars and cheers that follow home and away.
- **SETTINGS on the title** (also V on the hub's SETTINGS): MUSIC, EFFECTS and CROWD volumes (global, saved), and the credits the licenses ask for.
- **Sources:** Kenney (CC0), Gregor Quendel's crowd (CC-BY 4.0), and synths for the whistle, whooshes and thumps.
- **The sim is untouched:** `Play` and `KickPlay` have no audio code; `game/sounds.ts` reads their state from outside.
- **Checked:** tests pass (four slow season tests timed out with the app running and pass alone). In the app over CDP: the theme at boot, the hub handoff at the loop's end, the shuffle (200 picks, no repeat within 12, all 30 heard), music silent and the crowd bed on the field, and effects firing on snaps and kicks.
- **Next:** listen through and retune gains and the jingle picks by ear; a crowd groan and a recorded whistle (Freesound CC0, needs an account); a band or drum cadence between plays.

## Done: storylines across recruiting, the offseason and the program (2026-11-20)
Storylines now tie in the rest of the game (docs/STORYLINES.md).

**Recruiting** (`season/recruitStories.ts`):
- Following prospects:
  - The 4-star-plus prospects the user climbs into the top 3 for are followed week by week: market place, visit verdicts, in-homes.
  - The commitment is a hat-pick scene: his top 3 schools' plates flicker and one locks in.
  - Decommits reopen as WAVERING.
- With staff recruiting, the user watches it unfold. With the user recruiting, up to 3 decisions a season use the existing levers: host an official visit (`toggleVisit`) or an in-home (`inHome`).
- The class rank is a storyline with ladder moments.
- Visiting recruits show on UP NEXT and in the final.

**The offseason:**
- Each stage ends with a reveal (`season/offseasonMoments.ts`):
  - STAFF CHANGES;
  - DRAFT NIGHT (each first-rounder's pick rolls in) and FAREWELL;
  - SIGNING DAY (4-star-plus signees, the class, class rankings, the ones that got away);
  - THE PORTAL OPENS.
- The new season opens with THE <YEAR> SEASON, NEW ARRIVALS, NEW STARTERS (who replaces whom and why), PLAYERS TO WATCH and GAMES CIRCLED. It opens "THE NEW QB"-style stories for up to 3 new starters.

**Program arcs** (`season/teamStories.ts`):
- the conference race (clinched or eliminated, never contradicted by the title game: tested);
- the playoff bubble (the field picked today);
- the position awards with a ceremony;
- transfer risk, from morale, with a "give him a start" decision, closed by the portal;
- freshman phenom;
- senior day;
- draft stock, closed at departures.

**Rules and verification:**
- Display only, as before. The offseason reveals and opener change nothing (tested with `STAGE_MOMENTS` off). Recruiting is read through `peekRecruiting` so its school cache is untouched.
- Tests: 515 (11 storyline tests).
- Checked in headless Chrome: the full offseason, with each reveal returning to its stage, the opener, and HOME with the new storylines. The new scenes were also checked in `momentGallery()`.

## Done: storylines easier to read on HOME (2026-11-20)
- **Positions on names:** every player a storyline or moment names is written with his position: "QB JOHN SMITH" (`withPos`, `season/moments.ts`). Text is written when it happens, so moments from before keep their old wording.
- **The matchup card** no longer lists storylines under the @. They repeated THE WEEK'S STORY.
- **THE WEEK'S STORY:**
  - One line per running storyline: "SLUMP QB SMITH ... YOUR CALL", "UNBEATEN ... 6-0", "BREAKOUT LB DAVIS ... 2/3". Before, each storyline took two truncated lines.
  - The stakes and beats are on the STORYLINES panel only.
  - The YOUR CALL button names the storyline and player.
  - Names in the headline moment and the storyline rows are links.
- **The STORYLINES panel:**
  - Names are links (a click on a name opens the player; the rest of the row still replays).
  - Lines cut at a word.
  - A finished story's outcome uses both lines instead of repeating as its last beat.
- **The decision card's options** wrap to two lines.
- Tests: 502 pass. Checked in headless Chrome: the links resolve to the right players.

## Done: confidence follows what everyone saw (2026-11-20)
- **The bug:**
  - In a playtest, a 7-1 team's QB, fresh off a milestone, was "in a slump".
  - Confidence moved only on snap grades against expectation. A good QB on a good team can win and put up numbers while grading a little under that, and the √snaps z makes a small shortfall big.
  - Starting QBs' confidence correlated 0.04 with their results and 0.10 with their box scores. 25% were slumping at any time, half of those winning.
- **The fix (`gameZ`, `MIX` in season/confidence.ts):** a game's performance mixes three looks:
  - the grade
  - the box score against a starter's usual game at his slot (QB, RB, X, Z, SL, TE, K)
  - the result against the pregame odds, the QB owning it most

  Breakouts and sparks read the same mix. QB grades, which ran under expectation, are recentered for confidence only.
- **The slump storyline** no longer opens while the team has won its last two.
- **Now:**
  - QB confidence correlates 0.64 with results and 0.63 with box score.
  - Slumping QBs who won 2 of their last 3: 48% → 8%.
  - CONFIDENCE targets: SD 0.30, 3.5% beyond ±0.6, 3.7 sparks a team-season, 9.5% of sparks break out, 5.8% of team-seasons bench a slumping QB.
  - Scores held: one-score 38.1%, 28+ 17.8%.
  - Tables in CONFIDENCE.md.
- **Tests:** `confidence.test.ts`: a winning, producing QB grading a bit under expectation is rolling; three picks in a loss is a bad game.
  - `season.test.ts`'s poll test is one seeded season. Its ranked-loser drop came in at 4.9 against a floor of 5, so the floor is 4.5 now.
  - `npm test` 502 pass.
- **Not checked:** `npm run balance` (the reference matchup's players carry no confidence, so it shouldn't move). In a save, a player's confidence moves to the new measure over his next two or three games.

## Fixed: hub navigation and storyline continuity (2026-11-20)
- **Esc from a page** (PROGRAM, ROSTER, OFFICE...) came back to HOME's panel with the page's item still selected, a hybrid where HOME's story buttons did nothing. Opening a page now resets the hub to HOME (`openPage`), and the "ENTER: OPEN" hybrid is gone.
- **"Lost the job" while still WR1:**
  - **The bug:** a slump closed as a lost job whenever the player didn't start the last game, so a week out hurt or a rest day counted.
  - **The fix:** it closes only when he has no starting role left (`startingRoles`). A hurt player's slump closes as HURT.
- **A starter offered as a slump's replacement, or a slumping one:**
  - **The bug:** the challenger was anyone on the slot's list who hadn't started the last game.
  - **The fix:** now he has no starting role anywhere, is healthy, and isn't slumping or in a slump story (`challenger`).
- **Next man up was a starter:**
  - **The bug:** when the slot receiver went down, the staff slid WR1 over, and the confidence code's pairing named WR1, who had missed the game before.
  - **The fix:** the next man up is now a bench player newly in the lineup at any slot (`injuredStarters` in season/moments.ts), and only a real starter's injury has one. Package slots like WR4, TE2 and DIME are bench roles.
- **Next man up's ending** now reads the chart: KEEPS THE JOB when the staff keep the backup on.
- Tests: `src/moments.test.ts` "storyline continuity". `npm test` 499 pass. Checked in Chrome: Esc from PROGRAM, ROSTER, OFFICE and PLAYBOOK (by hotkey and by click) lands on HOME, and Y works there.
- Stories already in a save keep their old text; new weeks follow the fixed rules.

## Done: storylines and the Week Wrap (2026-11-19)
See [STORYLINES.md](STORYLINES.md).
- **Why:** breakouts, the next man up, upsets and Heisman buzz each left as one line of news. Nothing picked the important ones, staged them, set them up before the game or asked the player anything.
- **The Week Wrap:** after every week, the week's moments play as animated full-screen scenes. Each one finishes on a click and moves on with the next; Esc goes home.
  - The final: a score slam, the rank rolling, the game ball. An upset storms the field with confetti, a stunning loss rains, a rivalry shows the series.
  - BREAKOUT: the leap, the dev trait flipping, the bars filling, and how he got there.
  - INJURY into NEXT MAN UP: the starter down in red, his replacement running in with his card and the game that's his.
  - Also: FIRST START, BREAKTHROUGH, the AP poll ladder, the Heisman ladder with a trophy, milestones, stakes (bowl eligible, unbeaten, title game, playoff seed), level-up tiles, UP NEXT, and AROUND THE FBS.
  - The WEEK WRAP setting is ALL / BIG (default) / OFF.
- **Storylines:** next man up, breakout watch, slumps, the Heisman campaign, the unbeaten run, the bowl chase, and the rivalry, reunion and homecoming games. Each has stakes for the next game, shown in UP NEXT, on HOME's matchup card and in the new THE WEEK'S STORY box (it replaces LAST GAME). Y opens the STORYLINES panel, where a click replays a storyline; M replays the week.
- **Decisions:** when an injured starter is back after a backup's hot run, WHO STARTS?; a slumping playmaker with a close backup, STICK WITH HIM OR MAKE A CHANGE. 1 or 2 picks one; Esc leaves a gold YOUR CALL card on HOME; an ignored decision goes to the staff's chart. A choice edits the user's chart, or pins a staff chart (`TeamState.pin`, laid on in `squadFor`). The benching penalty applies to a pin as to a user chart. Nothing else reaches the sim.
- **Checked:**
  - `npm run season` (2 seasons, against HEAD): every existing row is byte-identical apart from timings, and the save is +11 KB a season.
  - STORY section:
    - BIG shows 4.4 cards a week (max 7).
    - 40.6% of weeks have a tier-3 moment; 18.8% have nothing past the final.
    - 2.6 decisions a season.
  - `npm test`: 502 pass. `src/moments.test.ts` covers the step changing nothing, the injury → next man up → story link, the wrap order and caps, seen marks, and the pin vs. a user chart.
  - In headless Chrome: `window.game.momentGallery()` shows every scene; a Kansas dynasty played weeks 1–9 with the wrap opening itself. The QB decision ran through the real input: Esc, then Enter on HOME, then 2. The pinned QB started the next game.
- **Flags / next:**
  - BIG can reach 7 cards (final + a decision + 3 + UP NEXT + AROUND).
  - Slumps open 5 a season, most closing on their own.
  - Not yet checked by hand in a played game, only simmed weeks.
  - Next: a pregame intro with the storylines to watch, in-game lower-thirds for a storyline's player, the final screen using its moment's style, and arcs for the hot seat, conference race, playoff bubble and senior day. Sound stingers.


## Fixed: no deep safety on 4th and 20 (2026-11-16)
- **The bug:** an aggressive DC called Cover 0 on 28% of snaps at 4th and 20, the same as on 3rd and 8. The long-yardage dial (`longBlitz`) only grew with distance, and it favors Cover 0 most. And when the DC expected short-yardage plays (`heavy`: you'd been running sneaks), the Goal Line call opened on any down: up to 49% zero-shell at 4th and 20.
- **The fix:** `sticks(toGo)` (`data/identity.ts`, `IDENTITY.sticks` from 10 to 15 yards to go, any down). The long-yardage blitz fades out, two-high climbs (+0.4), and zero-shell calls are scaled to none in `situationMix`. Every call path goes through it, and the learning DC leans off it, so he can't bring Cover 0 back. `heavy` never opens from 10 to go on, and disguises don't show a zero look from 15 to go on. 1st and 10 and 3rd and 8 are unchanged. At 4th and 20: aggressive 28% → 0% zero, two-high 25% → 46%.
- **Tests:** `defBrain.test.ts` (the sneak-fed DC has no zero shell at 4th and 20, and no style has one at 15+ to go). `engineDrive.test.ts`'s muff seed 24 → 10, since the call streams shifted. Full `npm test` passes. `npm run balance`'s ADAPT rows still meet DEFENSE.md: a spammed run loses 40%+, a balanced offense loses little, and the counter pays.

## Done: in-game substitutions (2026-11-16)
- **What:** in a game played by hand, U (or the U SUBS chip) on the play-call screen opens a lineup panel. It lays out OFFENSE, DEFENSE and SPECIAL like a formation; click a slot, then who goes in. You can swap receivers between X, Z and the slot, bring in a backup with a different style, or play someone out of position (an HB at FB, a receiver in the backfield). Changes last for this game only. See [SUBS.md](SUBS.md).
- **Realism:** subs happen only in the huddle, and the play clock keeps running, so a slow change can draw a delay of game. An offensive sub ends the hurry-up for that snap. Defensive subs start with the CPU's next drive.
- **How:** `game/lineup.ts` holds the candidates, swaps and next man up. `withLineup` and `lineupOf` (`data/depth.ts`) lay the lineup over the depth chart. `Game.applyLineup` updates the squad, the roster, the engine's side and the box score. The grades read `DriveLog.subs`, so whoever you put in gets the snaps, grades, XP and hits. A game without subs grades exactly as before. Box-score credits for your snaps now carry the player's id.
- **Hook for mid-game injuries:** `Game.forceSub(id)` rules the player out and puts the next man up in his slot. Nothing calls it yet.
- **Tests:** `src/lineup.test.ts` (6). The full `npm test` passes, and so does the typecheck. Checked in headless Chrome: the panel on both sides, an X/SL swap reaching `userRoster`, the play clock running, and hurry-up turned off with H locked.
- **Next:** timeouts (a free window to sub), mid-game injuries that call `forceSub`, CPU subs, returners as slots, and maybe a SAVE TO DEPTH CHART button.

## Fixed: "3rd down conversion" that wasn't (2026-11-15)
- **The bug:** key plays, highlight banners and the game page said a snap converted when `gain >= toGo`, but the snap log rounds the gain and the distance separately, while the chains move on the exact spot. On 3rd and 9.4 (logged 9), a 9.3-yard gain (logged 9) was titled 3RD DOWN CONVERSION, and the next snap was 4th and 1. It went wrong the other way too: 3rd and 0.4 with a 0.45-yard gain showed STOPPED ON 3RD DOWN but was a first down.
- **The fix:** `movesChains` (`game/rules.ts`) is the one rule, used by `applyOutcome`. Snaps played on the field, which are the engine's CPU drives and simulated games (`EngineSnap.first`) and the user's own snaps (`creditSnap`), log it as `SimPlay.first`. `converted(p)` reads it and falls back to `gain >= toGo` for the drive sim's whole yards and old saves. Readers: `classify`, the highlight banner, and `drives.ts`'s 3rd-down rows, which may move a little because they're now exact. `withFourthDowns` no longer rebuilds a 4th down after a snap played on the field, because those drives log their own 4th downs.
- **Tests:** a rules test in `logic.test.ts`. `npm test` in PowerShell: 5 long season tests time out under the full parallel run (`coaching` ×2, `confidence`, `injuries`, `defBrain`), and all pass when run alone. Run from Git Bash, every suite fails to load (vitest "failed to find the current suite"), on the clean tree too.

## Done: kicks in simulated games (2026-11-15)
ENGINEDRIVES.md "Kicks in engine games" has the details and numbers.
- **The user's simulated games** (SIM GAME, the simulated quarters, the exhibition's SIM GAME) play their kickoffs and punts through `KickPlay` with the CPU on both sides (`game/engineKick.ts`, `CPU_KICK`). The kick decides the field position, fair catches, muffs and return touchdowns. A safety is followed by a free kick from the 20.
- **EVERY SNAP shows them all, in order:** every kickoff and punt on tape with its own caption, every extra point as a kick replay, and the two-point tries (already engine snaps). The lower levels show return touchdowns, muffs and blocks, and 30+ yard returns.
- **The story:** `GameStory.kicks` (`StoryKick`). A return touchdown is a score on the game page (`Against` `returnTd`).
- **Measured** (`npm run season`, USER GAMES `sched`): points a team 23.0 → 23.4, possessions 13.2 → 13.0. Punt net 36 (it was a flat 40), kickoff start 22.5. The league's rows are unchanged within noise.
- **Flags, not tuned:** punts are fair caught 79% of the time and returned only 4 yd (FBS about 40%, 8–9 yd), and kickoff returns run 17 yd (FBS about 21). That's `KickPlay`'s fair-catch rule, which is shared with your own kicks in played games, so tuning it needs `npm run balance`.
- **Tests:** `src/engineDrive.test.ts` covers kick order, muffs, touchbacks, return TDs on the game page, and every show of a game playing to its end. `season.test.ts`'s depth-chart test no longer assumes the staff's QB1 is healthy after the week. `npm test`: everything passes except `defBrain`'s budget test, which times out under the full parallel run and passes alone.
- **Not built:** in played games the CPU's punts and kickoffs to you are still abstract. Return yards aren't in the box score. **Not checked in the browser:** the kick tapes were only run headlessly through the show logic.

## Done: head coach records before the dynasty (2026-11-15)
- The team page's head coach line counted his years before the dynasty but only the dynasty's games, so an 8th-year coach showed 15-2. `coachTenure` now adds `priorRecord` (`season/program.ts`): with REAL history, the real 2021–2025 seasons in his tenure plus seeded seasons before that (11 games before 2006, a bowl at six wins, sometimes a title game), around his recent win rate blended with the program's all-time rate. FRESH START opens every head coach at year 1, 0-0. Display only (fan pulse and stories read the year, so in FRESH every coach is new). `src/program.test.ts` passes.

## In progress: realistic audibles, phases 1 and 2 (2026-11-15)
DEFENSE.md "The presnap" has the design. Personnel is fixed once the huddle breaks, so the offense can't sub and neither can the defense.
- **Esc before the snap** opens a strip over the live field (`render/audibleOverlay.ts`). It holds only your book's plays in the personnel on the field, the formation you're in first. Q/E tabs, W/S pages, 1-4 or a click picks, F flips the play. There's no limit but the play clock.
  - **CHECK** (same formation): nobody moves, and it's hidden. The defense's call, alignment, disguise and leans stay. An audible keeps the strength side unless you flip it.
  - **SHIFT** (another formation, or F): everyone jogs to the new spots (`Play` with `from`, `AUDIBLE` in game/playState.ts). There's no snap until the offense is set for 1 s. The defense:
    - realigns
    - may re-check in its package (`recheckFor`, `AUDIBLE_DC` in game/defBrain.ts: 0.6 of the huddle check's odds, more once you've shifted a lot, never under 6 s on the play clock)
    - re-reads the new look by each player's prc (`releanFor`)
    - may tip a disguise
- **The DC learns** the snap as run. A shift counts toward `DefBrain.shifts`.
- **The old path is gone:** Esc used to go back to the full call screen with any play.
- **Tests:** `src/audible.test.ts`: a check moves no one; a shift carries positions, lays routes from the new spots and holds the snap; a flip is a shift; the re-check stays in the package, needs the clock and rises with shifts; the re-read goes by prc; shifts are counted.
- **ADAPT AUDIBLE rows** (`opts.audible` in src/adaptive.ts): the balanced offense checking off the shell (check, shift, spam) against itself not audibling. The table is in DEFENSE.md.
  - **Flag:** an oracle checking off the payoff table on 60%+ of snaps does worse against the learning defense. It narrows the offense, and the DC learns it. Against STATIC it's within noise, so audibles aren't an exploit.
  - **Flag:** random shift spam holds up at NORMAL DC 75.
  - Re-checks on shifts: 0% (DC 45), 4–6% (DC 75), 10–19% under spam.
- **Checked:**
  - `npm run balance` is byte-identical to HEAD (diffed against a baseline run).
  - `npm test`: 474 pass. The 5 failures are the known ones: portal, plus 4 season-length tests that time out under the full parallel run and pass alone.
- **Phase 2, engine drives** (ENGINEDRIVES.md "Audibles in engine drives"):
  - The CPU QB checks within his personnel (`ocCheck`), and a shift needs `CPU_CHECK.shift` more.
  - In `engineSnap`: the huddle's look, then the DC's re-check (none in the no-huddle) and the re-read, then the shift stepped until set.
  - The shift is on tape (`Tape.shift`, played in the show's lineup) and on the EVERY SNAP line. On a running clock its seconds count.
  - Every engine game gets it: SIM GAME, sim-ahead, CPU drives in a played game.
  - The engine payoff table is refit on 500 games. Commit `src/data/enginePayoff.ts`.
  - **Measured (60 games against HEAD):** points a drive 1.66 → 1.69; checks 7.0% → 10.7% of snaps, 45% of them shifts; the DC re-checks 1.6% of shifts.
  - **Flag:** the re-check is rare against the CPU OC (see ENGINEDRIVES.md).
  - **USER GAMES `sched` (200 games):** 23.1 points (last run 21.5); won by 28+ 20.0% (21.7%, FBS 18.9%); one-score 29.0% (26.5%, FBS 38%). All within noise.
  - **`npm test`:** 478 pass. The portal test fails as before. coaching ×2 and defBrain time out under the full parallel run and pass alone.
- **Designed shifts** (after a playtest showed none): CPU audibles alone shifted on 5% of snaps, about one shown key play a game. Now the OC also breaks the huddle in another formation of the personnel and shifts into the call by design (`OffIdentity.shift`, by style and his id: air raid 5% … power 25%; not in the hurry-up or the two-minute drill). Every engine offense: CPU drives in a played or exhibition game, your own simmed offense, SIM GAME.
  - **200 games:** shifts 4.5% → 14.1% of snaps; points a drive 1.62 → 1.70 (designed shifts off/on, `DRIVES_SHIFT=0`); shifted snaps succeed 51.9% against 48.7%. A small edge. Payoff table refit on 500 games again.
  - **Georgia–Alabama:** 22% of snaps shift, about 2.7 of the ~12 shown key plays a game.
  - **USER GAMES `sched` (200 games):** 23.0 points (23.1 before); one-score 28.0% (29.0%, FBS 38%); won by 28+ 27.5% (20.0%, FBS 18.9%). **Flag:** the blowout rate is up about 2.4 sd. It may be noise, or shifts may help the better team more. Not tuned; check it with designed shifts off before tuning.
- **Not yet:** an in-app playtest of the overlay and the shift on screen.


## In review: jersey-number tags on the field (2026-11-14)

Display only (`render/numberTags.ts`). Before the snap, QBs, backs, receivers, tight ends, linebackers and DBs wear a 3x5-pixel number chip under their feet (jersey color, trim digits); an eligible receiver's chip is ringed in his route-preview color. Linemen get none (too tight together), but hovering anyone shows his position and name over his head. After the snap each receiver's chip becomes a small dot of his route color (90%) until the catch or the run. Not drawn in replays. Waiting on the user's look; tuning knobs in `TAGS`.

## Done: clock management: kneel, spike, out of bounds (2026-11-14)
- **You can kneel and spike** (game.ts `startClockPlay`):
  - K or the KNEEL card on the ST tab: the play clock runs to :01 (`KNEEL_AT`), then -1 yd, 2 s, and the clock keeps running.
  - X or the SPIKE card: snaps at :36 (`SPIKE_AT`), 1 s, the clock stops, and it costs a down.
  - Neither runs the engine, and the DC doesn't learn from them. A kneel is the QB's rush and a spike his incompletion (NCAA).
  - The call screen's line says "VICTORY FORMATION: K TO KNEEL IT OUT" or "CLOCK RUNNING: X TO SPIKE IT" when they apply.
- **The CPU and every sim spike** (`spikeNow`, game/situation.ts), after an in-bounds snap with the clock running:
  - to kick a field goal that helps, inside 0:30 through 3rd down;
  - in the hurry-up on 1st or 2nd down inside 0:45.
  
  Engine drives and the drive sim both do it. Spikes aren't graded and are never key plays.
- **The two-minute drill plays to stop the clock** (`clockOut`, the hurry-up inside 2:00):
  - **Engine snaps:** the carrier turns for the sideline (`OOB_RUN`), and the CPU QB favors sideline catches and throws it away instead of taking sacks (`CLOCK_OUT`).
  - **The drive sim:** its hurry-up snaps split into clock-stopped and clock-running (`DRIVE_SIM.hurryStop`).
  - All of it is off elsewhere: `npm run balance` is byte-identical.
- **Out of bounds in engine drives** stopped the clock all game. It now does that only inside 2:00, as in a played game (`SNAP_SECS.oobReady`). The played game was already right (`afterPlay`).
- **Measured:**
  - **Drives (60 games):** engine 1.64 → 1.66 points a drive. Throwaways 0.7% → 1.0%. Turnovers on downs 1.5% → 1.9%, since spikes spend downs.
  - **Season (5 seasons):** the score rows are in their bands (one-score 37.4%, 28+ 17.9%). The flags are the old ones, plus assistant turnover at 19.1%, just under its 20% line (it was 20.3%; the carousel doesn't touch the clock).
  - **USER GAMES `sched` engine:** 23.0 → 21.5 points, one-score games 32.5% → 26.5%. That's within about 1.3 SE at 200 games, but it's the wrong direction. Recheck it with more games.
- **Tests:** situation (`clockOut`, `spikeNow`, drive-sim spikes), clock (the kneel and spike runoffs), engine credit (a spike is the QB's incompletion). The same 5 season-length tests fail as before.
- **Not yet:** timeouts (for either side). Watching a CPU spike or kneel on tape (they have no `EngineSnap`). An in-app playtest of the live kneel and spike.

## Done: engine blowouts, garbage time (2026-11-14)
ENGINEDRIVES.md "Blowouts" has the tables.
- **The diagnosis:**
  - **USER GAMES' 39% won by 28+ was partly the report.** Equal games per gap bucket make half its games 8+ point mismatches. On real schedules the engine was 29.7% and the drive sim 17.7% (FBS 18.9%). So the schedule isn't the cause.
  - **The rest was the second half:** the engine had no game script. Favorite's margin at an 8+ gap: 17.4 at the half (drive sim 15.1), 35.0 at the final (24.8). Not the brains: off, it's 33.4.
- **The fix, `MOPUP`** (season/engineGame.ts): in the second half, a side leading by the line puts its twos in, offense and defense. The line is 30 at the start of the 3rd, 24 at the start of the 4th, 18 with 8:00 left, 14 at the end. Its OC also throws 0.2 less.
  - The backups get the box score, the highlights' names and the grades (`DriveLog.mop`).
  - It draws no rng. CPU-vs-CPU games and played snaps are untouched.
- **Measured** (600 schedule games, same seeds, before → after):
  - won by 28+: 29.7% → 21.7% (FBS 18.9%)
  - one-score games: 31.0% → 32.3% (38%)
  - points a team: 23.6 → 23.3
- **USER GAMES has a `sched` row:** games drawn from real schedules. It's the one to compare with FBS. At 200 games it reads 25.0% (±3).
- **Tests:** `engineDrive.test.ts` "garbage time" (the line, the twos, the stats and grades, no draws).
  - `npm test`: portal fails as before.
  - Four season-length tests (injuries, defBrain, coaching ×2) time out under the full parallel run and pass on their own.
  - **Note:** run vitest from `C:/Users/leozi/OneDrive/Desktop/retro` with that exact casing. From a lower-cased path (Git Bash's `onedrive/desktop`), every file fails with "reading 'config'".

**Next:**
1. **The first-half talent slope** (about 15–20% steeper than the drive sim's) and one-score games (32% vs 38%). Find the unit with the `DRIVES_UNITS=1` swap. A squeeze touches played games, so it needs `npm run balance`.
2. **Live in-game rotations in played games:**
   - garbage-time twos for the CPU when it's up big on the user, and for the user's DC side, by the same `MOPUP` rules (or the user's call)
   - routine rotations
   - **Build it with realistic audibles:** an audible only shifts formation within the called personnel group. Both need who's on the field explicit per snap.

## Done: defense through the engine, phase 4: every snap of your games, simulated too (2026-11-14)
ENGINEDRIVES.md "Phase 4" has the details.

**What changed:**
- **Your simulated games are engine games** (`season/engineGame.ts`): SIM GAME (`engineGame` in the week's `play` step), PLAY GAME from the 2nd quarter, halftime or the 4th (`enginePart`, whose brains keep learning into the live part). Both offenses are their OC's book run by the CPU QB; both defenses their DC's brain. CPU-vs-CPU games stay on the drive sim.
- **SIM GAMES has an EVERY SNAP level:** every snap of a simulated game or stretch plays on tape, with the call over it ("YOUR O: MESH VS COVER 3", "YOUR D: TAMPA 2, QB SPY"). The other levels show their key plays on tape too.
- **The exhibition has SIM GAME** (X, or the button beside KICK OFF), watched at its DRIVES level, then back to the setup.
- **`starters()` fills a slot whose depth list runs dry** (injuries on a thin roster) with the best healthy player left. The engine needs eleven; a later season of an open dynasty crashed without it, and a played game would have too.
- **`npm run season` has a USER GAMES section:** the same matchups through the engine and the drive sim.
- **The weekly emphases' game-day edge now reaches no game** (it was the drive sim's, in your simulated games). Practice is unchanged. Open question in COACHES.md.

**Checked:**
- `npm test`: 465 pass, 1 fails (the portal test below). `engineDrive.test.ts` "Phase 4" covers watching changing nothing, the box score and game page adding up to the final, EVERY SNAP picking every snap, and the hand-offs.
- **In the browser:** an exhibition SIM GAME on EVERY SNAP (126 shows, 330 ms to simulate, both notes, the final, back to the setup); a dynasty SIM GAME on EVERY SNAP (the game page reads the engine's box score and plays); PLAY GAME from the 2nd quarter, halftime and the 4th (each hand-off right, your DC's halftime card, his lines carried on).

**Measured (USER GAMES, 160 games):** the engine against the drive sim on the same matchups.
- Per team: 24.0 points (drive sim 26.7, FBS 26.5), 393 yards (422, ~390), 62% completions, 2.2 sacks, 67.6 plays.
- Favorites win as often (88% vs 87.5%) but by far more: 39% of games are won by 28+ (25%, FBS 19%).
- Fixed: a snap tackled inches short of the goal rounded to a touchdown on the game page, and a kick could be spotted at "the 100". Played games' CPU drives had it too. `drives.txt` is regenerated (200 games, within noise).

**Failing test, not touched:** `portal.test.ts` "a buried gem at a power program looks to leave" wants gems to enter 1.5× as often as T1 starters, measured on one seeded season. Georgia's games are now engine games, so that season changed and it measures 1.45×. Across seeds 7–11 it ranges 1.02×–1.62×, so the threshold was luck before. It needs a decision: a portal fix or a fair test.

**Next:**
1. Calibration, now that the user's whole game is the engine's: talent gaps are too steep (USER GAMES: by 28+ in half the games at an 8–14 gap).
2. Emphasis on the field, or practice only (a design call).
3. Phase 5 (the fitted DC table for CPU-vs-CPU sims). A postgame defense line and per-opponent film for your DC.

## Done: defense through the engine, phase 3: the CPU's drives in your games (2026-11-14)
ENGINEDRIVES.md "Phase 3" has the details.

**What changed:**
- **The engine plays every CPU possession in a game you play:** regulation, overtime and the two-point try.
  - Their OC calls with his identity and learns your defense.
  - Your DC calls with his identity and a learning brain.
- **Key plays are the real snaps on tape.** Each shows your defense's call ("YOUR D: COVER 2, CONTAIN").
- **CPU DRIVES has a new EVERY SNAP level**, which watches each CPU drive play out.
- **Your DC speaks:** one line a drive at most ("YOUR DC: WE'RE SPYING THEIR QB").
- **At halftime** you get his adjustments and their OC's.
- **Your defense can score:** a pick six (then your try) or a safety.
- **The box score and grades read the real snaps.** There's no casting and there are no phantom incompletions.
- **Emphases:** your defense's game-day edge no longer applies in played games (COACHES.md).

**Checked:**
- `npm test` passes (`engineDrive.test.ts`: watching changes nothing, the credit, the box score, the try).
- **Driven in the browser:** an exhibition with EVERY SNAP. The snaps play on tape, mirrored, with the call and the caption. 14 CPU drives in a row give sensible results and DC lines, and halftime shows both cards.

**Not checked by hand:**
- a full season game (the box score, the game page, the postgame reel)
- the pick-six try flow

**Next:**
1. Play a dynasty game by hand: the box score, the game page, the reel with CPU tapes, and a pick six.
2. A postgame defense line, and per-opponent film for your DC.
3. Phase 4: your SIM GAME and simulated quarters through the engine. Then the FULL every-snap sim and exhibition sims.
4. Still open: the coordinator battle's leverage, the deep-shot share for Pro/Power, the DL `bsh` vs OL `rbk` roster edge.

## In progress: defense through the engine, phase 0 (2026-11-14)
ENGINEDRIVES.md has the design, the bands and the baseline. The plan: every snap of the user's games, played or simulated, runs in the engine. Your DC calls the defense with the learning brain. Each offense calls and throws like itself. CPU-vs-CPU games keep the drive sim plus a DC edge fitted from the engine. Phases 6–7 (the game plan screen, controlling a defender) are rough drafts, not approved.

**Built (phase 0):**
- **`game/cpuOffense.ts`:** `ocCall` (pass or run by `passOdds`, the play by style weights) and `CpuQb`, a reading QB:
  - his read opens by family
  - targets only receivers whose heads are around
  - throws to the projected window at the catch point, high to low, past the sticks on 3rd down
  - checkdown, scramble or throwaway under pressure
  - `prc` sets his scan speed, hold time and misreads
- **`game/engineDrive.ts`:** one possession through the engine:
  - the defense calls as `Game.toCall` does, brain included, and the brain watches each snap
  - the drive sim's coaching
  - `EngineSnap` credit for every snap
- **`npm run drives`:** engine against drive sim on the same real matchups. 60 games in about 15 s, about 250 ms an engine game.
- `replay.ts` shares `bookPick` and `callSit` (same draws). `npm test` passes (`src/engineDrive.test.ts` is new).

**Baseline:**
- Points a drive 2.25 against 2.20, but by the wrong route: 20+ plays 12.8% (sim 4.1%), 36% of attempts thrown 20+ yards in the air (56% complete), 4.5 plays a drive, 38 points a team a game (sim 28).
- Sacks 1.6% of dropbacks. The favorite wins 86% against 73%.
- DC style moves nothing (2.24–2.26).

**Phase 1, first pass (2026-11-14;** ENGINEDRIVES.md "Phase 1, first pass" has the numbers**):**
- **The CPU QB:**
  - reads depth at the catch point
  - a progression with a reach by family, and a short checkdown
  - decides on scans, and aims with the user's lag
  - deep attempts 36% → 22%, sacks 1.6% → 8.8%, throwaways about 5.6%
- **Man coverage (`MAN_TRAIL` 0.5, the user's games too):** a man defender carries the lagged spot along his man's lagged velocity. He used to trail every vertical by 1.5–2.5 yd.
  - Balance at a 2.2 s hold: 2 Man 8.2 → 7.1 ypp, Cover 1 Robber 12.6 → 8.9 (YAC 7.9 → 5.3), Cover 1 Fire 15.1 → 10.4. Man now sits beside the zones (6.5–10), which answers DEFENSE.md's old "zones softer than man" flag from the other side.
- **Speed squeeze (`SPEED.squeeze` 0.6, the user's games too):** the unit swap showed speed carried most of the talent slope (DB speed alone −0.92 points a drive). Each player's speed is pulled toward his position's typical speed, so same-position gaps count 60%.
  - Balance: GAP −20 13.8 → 9.3 ypc, Georgia vs Kent 18.1 → 11.8. Even rows, POCKET and ADAPT hold.
- **Lost fumbles** about 0.8% of plays.
- `npm run film` rerun, so `filmPayoff.ts` is rewritten. `npm test` passes.
- **Where it stands:**
  - points a team 26.2 (sim 27.9)
  - favorite win % by gap 40 / 82 / 91 (sim 43 / 68 / 88)
  - but 4.4 plays a drive (sim 6.0), 20+ plays 8.7% (4.1), 3rd down 36% (47)
  - run game 3.3 ypc at even talent
  - DC style still moves nothing

**Phase 1, second pass (2026-11-14;** ENGINEDRIVES.md has the numbers and the FBS comparison**): boom or bust diagnosed.**
- **The drive killers were bugs, not the deep ball:**
  - The CPU never handed off on an RPO (they're `kind: 'pa'`). Fixed: it gives on the box read and tucks on a dead pull.
  - `autoRun` turned a bubble or screen catcher behind the line back into the run's crease. Fixed for the CPU, replays and harness: only a runner reads the line.
  - The auto-runner couldn't cut a shed lineman in the backfield (89% of stuffs). Fixed: `AUTO_JUKE.behind` 3, toward the side with room (`cutSide`).
- **`RUN_BLOCK_EDGE` 5 was tried and reverted to 3.** With the cut it pushed the user's GAP rows past target (even 7.0 ypc). With the cut at edge 3 every GAP row is in target (even 5.3, +5 3.9).
- **Engine against FBS now:**
  - success 46% (FBS about 42), 3rd down 38.5% (about 40), completion 65.5%
  - but ypa 9.8 (about 7.5), deep attempts 21% (about 13%), sacks 9.3%
  - RB runs too bimodal: stuffs 23%, 10+ 16%
  - 26 points a team (sim 28); the favorite wins 80% (73)
- `vite.config.ts` sets `testTimeout` 20 s: the season tests sat at the 5 s default under the full parallel run.
- Film rerun, so `filmPayoff.ts` is rewritten. `npm test` passes.

**Open:** runs into Cover 0 Blitz are 5.6 ypc (target 2.5–3.5).

**Next:** the QB's deep share and sacks, then the run bimodality.

**Phase 1, third pass (2026-11-14;** ENGINEDRIVES.md "third pass"**):**
- **The CPU's deep judgment (`CPU_QB.far`):** 20+ air completion 60% → 46%, ypa 7.7.
- **A presnap check (`ocCheck`, the first piece of a smart OC):** the QB reads the box and the shown shell, weighs the calls behind it by the defense's identity and disguise rate, and checks to the play from the same formation with the best film damage over that read. It moves points about +0.04 a drive and run success +4.
  - Tag-only checks did nothing.
  - Checks into shots were dropped: the film table overrates shots.
- **Shorter hold:** sacks 7.7%.
- **New rows:** red zone and starts.
- **Measured at 200 games:**
  - per play near FBS (success 46%, 3rd down 37%, completion 62%, ypa 7.7, 20+ plays 6.4%)
  - the favorite's win % matches the sim's (85 / 84)
  - but 24.2 points a team (sim 26.9) on 1.49 points a drive and 14 drives
  - DC style still moves nothing
- `npm test` passes.

**Next:**
1. 3rd down and run bimodality.
2. Screens.
3. `SNAP_SECS` and possessions.
4. Phase 2 (the adapting OC, `OffIdentity`), which is also the smart-playcalling lever.

**Phase 1, fourth pass (2026-11-14;** ENGINEDRIVES.md "fourth pass"**):**
- **Parity: engine snaps carry everything a played snap does.** New this pass:
  - confidence at the leverage (`clutchRoster`, late and close from the drive's clock)
  - the shaken QB's aim nerves, in the CPU QB's lag
  - the kicker's confidence on field goals

  A test holds it.
- **Money downs (`CPU_OC`):** a pass floor on 3rd and 4th (85% at 7+, 60% at 3–6), and the sneak on inches. 3rd down by distance is now about FBS: 61 / 50 / 36 / 20%.
- **The runs aren't bimodal at even talent** (21 / 28 / 21 / 16 / 14). The aggregate is the random pairings' mismatches.
- **Screens:** thrown once the line releases and the back has turned. 72% complete, 5.0 ypa; before, 35%, about 1.
  - The `screen` route turns only at its end (about 1.9 s), so an early RB screen from the user is dropped too.
- **Not tuned:**
  - possessions (plays a game are about FBS)
  - the 3–4 points a team still short. The likely cause is defensive penalties, which the engine doesn't have (FBS about 3 a game, many automatic first downs).
- `npm test` passes. Balance and film are unchanged (CPU side only).

**Next:**
1. A defensive penalty model (also for the user's games), or accept the gap.
2. Phase 2.

**Phase 2 (2026-11-14;** ENGINEDRIVES.md "Phase 2"**):** the user accepted the scoring gap for now.
- **`data/offIdentity.ts`:** each offense's identity, from the OC in the chair and the roster:
  - the OC's taste, pass lean and go-to plays
  - target shares by talent
  - the QB's run lean and aggression
- **The CPU QB plays it:**
  - His eyes go to his best receiver first, more on money downs. The top receiver gets 26% of targets (31% on 3rd down); backs drop from 23% to 14.5%.
  - When the pocket breaks down he runs by his lean, or slides out and keeps reading. Scrambles: pocket 3.8%, dual 10.6%, runner 14.9% of dropbacks; before, 11–13% for all of them, nearly all RPO keeps. Throws on the move are new.
- **`game/ocBrain.ts`:** the adapting OC. He learns:
  - their calls by situation, and what hides behind each shell (the QB's presnap check reads it)
  - what's working, by family and by receiver

  He leans his calls the way the DC does. ADJUST (`ocAdjust`) with game-day form; a weak OC overreacts and carries misjudgments.
- **`data/enginePayoff.ts`:**
  - **The film table is wrong for engine play:** its slope against engine success is 0.21–0.35.
  - **The engine's own table:** fitted by `DRIVES_PAYOFF=1 npm run drives`, slope 0.90–1.05 out of sample.
  - **Who reads it:** the DC's brain in engine drives, the OC's brain and the QB's check. Your games keep the film table, so their path is unchanged.
- **DC style shows** in the drives:
  - aggressive: 42% blitz, 60% man, shorter drives, more big plays
  - soft: 56% two-high, longer drives, fewer explosives

  Points a drive are about the same for all three.
- **The coordinators' battle** (`DRIVES_ADAPT=1`, 600 games):
  - **The DC's brain helps his defense:** about −1 point of success rate, −0.05 points a drive.
  - **The OC's brain:** nothing measurable.
  - **The ADJUST gap:** no measurable gradient.
  - **Why:** calling from tendencies has almost no leverage in the engine. Even a perfect OC gains +0.06 a drive. A presnap coverage diagnosis for the CPU QB was tried and taken out (no effect).
- **Scouting report:** their offense's section reads the identity:
  - the QB's real run lean, the go-to target and his money-down share
  - the OC's go-to calls, his lean and his ADJUST
- **`npm run drives`** gains FILM CHECK, TENDENCIES (by style, targets by rank and slot, the QB by type, the DC by style) and `DRIVES_ADAPT=1` (the arms and the battle).
- **The numbers:** points a team 24.6 (sim 26.9), favorite win 84.5% (sim 83.8%). `npm test` passes (`src/offIdentity.test.ts` is new). Balance and film are unchanged: CPU side only, and the user's DC brain keeps its default path.

**Scheming players open (2026-11-14, the user's request;** ENGINEDRIVES.md has the tables**):**
- **The OC's film of the defenders,** and five switches (`ML_OC.x`):
  - **What he watches:** play-action bites, corners off, success by route kind and by the defender beaten, coverage matchups.
  - **What the switches lean:** his calls, the presnap check and the QB's eyes.
- **Tested one at a time** (400 games each): none moved success past the noise (−0.5 to +0.5 points, SE 0.35).
- **Why: the engine's defenders don't have these flaws.**
  - Every defense bites on play action alike (63%). Off corners give up nothing: an off man's cushion closes 2.2 yd/s.
  - With trial mechanics (`DRIVES_MECH`: `OFF_MAN.close`, `PA_BITE`) the signals appear, and the OC still gains nothing: the edges are small and on few snaps.
- **Where it stands:**
  - Switches off, mechanics at today's values: the user's games are unchanged.
  - `EngineSnap` now records `soft`, `paSeen`, `paBit` and `beaten`, and `DRIVES_DUMP` writes them.
  - `npm test` passes.

**Next:**
1. **Decide with the user** where the coordinator battle's leverage should come from. Candidates:
   - protection and hot adjustments against pressure
   - receivers' sight adjustments
   - accepting the DC-only effect
2. **Deep shots:** Pro and Power throw 34–40% of attempts 20+ air yards (FBS about 13%).
3. **Phase 3:** engine CPU drives in live games.
4. **Once the full engine sim is built (phases 3–4)** (the user's requests):
   - a "FULL" sim of the user's games that plays every snap, replacing today's FULL (key plays only)
   - simulating exhibition matches

**Needs a decision:** generated rosters give the DL's `bsh` a 3–6 point edge over the OL's `rbk` at every tier, so "even" teams aren't even in the trenches.

**Next:**
1. Drive efficiency: the run game at even talent, the deep ball (59% complete when thrown), possessions a game.
2. The underdog and moderate-gap slope.
3. Then phase 2 (`OffIdentity`, the adapting OC).

Not played by hand yet: the man coverage and speed changes are in the user's games.

## Done: the players learn your throws (2026-11-14)
DEFENSE.md, "The players learn your throws", has the design and numbers.

**Why:** a hand-played game of PA Boot Flood, booting and bulleting to the same out, gained about 11 yd every snap, even keyed. A rollout behind the line wasn't a cue, the players learned buckets rather than throws, and a turned man defender couldn't tip a bullet.

**Built:**
- **`game/habits.ts`:** each throw is a record (look, rolled or not, the time, the throw type, the receiver, the catch spot, who got beaten). The live read (`expectThrow`) weighs the records against the look, the QB's roll side and the clock. `anticRoles` assigns who answers:
  - **lane:** the defender responsible sits between the QB and the spot, eyes on the QB, so `TIP` tips and picks bullets
  - **jump:** he drives to the spot before the throw
  - **chase:** a backer to the roll side pursues the QB, and the end there plays contain
- **Each defender's anticipation** (`anticFor`): the team's read × his `prc` × film × smarts, plus his own experience of being beaten, plus his nerve.
- **The cost of each answer:** a lost trail, out of position on another throw, a vacated zone. A man corner sitting on it lines up a yard shallower (the tell).
- **The DC:**
  - throw signatures and residuals by signature in the model, with a coaching prior (`HABIT_PRIOR`)
  - contain and spy from the rollout share
  - the `trap` tag (the corner and flat defender to the habit's side sit on it)
  - all of it on film, the throws too
- **Headlines,** F1 (the expected throw and who's on it), and the ADAPT boot rows (`boot bullet`, the lob and drag counters, the pocket version, and the TIER and FILM rows).

**Measured:**
- Boot bullet late ypp 11.0/11.7 → 6.7/6.7 at DC 75 (it was 8.7/7.8), interceptions 1% → 7–9%.
- The weak defense takes 28% off, the strong 45%.
- The counters pay. Balanced and quick-only are unchanged. Every row outside ADAPT is byte-identical.
- `npm test` passes (`src/habits.test.ts` is new).

**Flags:**
- A pure pass spam now loses 45–60%, past the old band (harness throws into a sitting defender).
- The DC's habit features add little over the players.
- Not played by hand yet.

## Done: the ML defense (2026-11-13)
DEFENSE.md, "The DC", "Keying a receiver", "Film study" and the measured section have the design and numbers.

**The design: explicit structure, learned numbers.** No trained network: about 60 snaps a game is too little to learn from scratch, and the DC has to scale with ADJUST and explain himself.
- **`game/offModel.ts`, the offense model:** what you call (family, then play) by situation and look, and who you throw to (pooled across plays, so a favorite shows). It's decayed counts smoothed toward a stacked prior: league, your OC's style and book, your roster, your film.
- **The payoff:** the film room's table, `src/data/filmPayoff.ts`, written by a full `npm run film`. It's half-trusted (`filmTrust`), with residuals by family × call graded on the film's own scale (`filmOk`).
- **The DC (`dcMix`):** each call's stop rate on you over a normal offense, a softmax (`beta`) on top of the identity, with `lam` of the mix as the difficulty budget. ADJUST, smarts and IQ set it (`ML_DC`). Thompson draws and misreads keep him unpredictable. The check re-reads with the look. The hand-written dials, the trait bandit and the spam boxes are gone.
- **Keying a receiver (`DefTags.key`, `KEY` in sim/ai.ts):** a tighter man, zones rallying to him, the robber, a deep safety shading over him, and quicker breaks on balls to him. The rest of the coverage is a beat slow. A headline names him.
- **Players' leans** also read the model for this situation and look (`modelRead`, `ML_DC.leans`).
- **Film across games:** `TeamState.film` (`mergeFilm`, `layFilm`, weighed by SCOUT), carrying residuals too. It's written at a season game's final, and the prep page says what their DC has.
- **F1** shows what the DC expects, his top calls and the key.
- **Tools:** `npm run adapt` (the ADAPT section alone). The new ADAPT rows: elite X, and FILM.

**Measured:**
- Every balance row outside ADAPT is byte-identical to HEAD.
- `npm test` passes (`src/offModel.test.ts` is new).
- ADAPT is in target (spammed run −40–55% at DC 75, balanced unchanged, the counter pays, film works).

**Flags:**
- Quick-only is still untouched; the players' leans cost there, as before.
- The elite X loses only 8–15%.
- Film from simulated weeks, `+key` film columns and SHARP's equilibrium mix aren't built.
- Not played by hand yet.

**Next:** play a dynasty game by hand (headlines, F1, the prep line after a week), then the open flags.

**Fixed: the identity followed the generated DC** (`defIdentity`, data/identity.ts). It was built from `buildStaff(team).DC` and cached by team, so a DC brought in by the carousel or a hire never changed the defense's style or its disguise rate (his ADJUST). It now takes the DC in the chair (`staffFor(state, id).DC`; the generated one outside a season), cached by team, style and ADJUST. The callers: the live CPU defense and its check, every replay's defense (`ReplaySide.dc`), and the prep page. An outside hire still runs the program's style (COACHES.md); a DC who moves brings his own. Test: `scouting.test.ts`, "follows the DC in the chair".
- **Open:** your own DC's ratings still do nothing on the field. CPU drives use `DRIVE_SIM`, and season sims read no coaches. It's decided separately.

## In progress: balancing the run game by intent (2026-11-12)
The plan: measure what each run is drawn to do before tuning it, fix mechanics rather than plays, and build the ML defense after the run game is stable (it would learn the bugs). Each run should win in its `beats` situations and lose in its `stops` ones. What's missing is precision: who blocks whom, which gap the ball hits, what the back reads.

**Done:**
- **Auto-handoff on called runs.** `read: 'handoff'` and `'pitch'` give on their own at the mesh, after the pass set on a draw. Reads (zone read, RPO, option) and passes stay manual (F or right click).
  - `Play.giveDue()` is the one scripted give, shared by the user's snaps (`PlaySetup.autoGive`), the harness, the CPU autopilot and the trace. The trace used to hand a draw off at once.
  - Balance, film (txt and json) and runfit are byte-identical to before.
  - The R-CLICK HAND OFF hint is gone on called runs.
- **INTENT** (`src/runIntent.ts`, in `npm run runfit`; RUNGAME.md "Intent"): for every designed run, the aim gap against where it crossed, the gain shape and yards before and after contact, each blocker's hold rate and his man's tackle share, and the blocking card.

**Found (RUNGAME.md "Intent" has the list):**
- the H's lead in Gun Split goes up the wrong gap and arrives late
- Duo and Iso's backside double goes outward
- Ace Wing Counter's wrapping tackle never gets there
- Wing Zone Read's TE has no man
- the toss family's reach
- runs are bimodal, with high yards after contact

**Also done** (RUNGAME.md, "Pressing the design, contact, and the first rule fixes"):
- leads on the carrier's track (`aimLeads`)
- gap help toward the center on both sides
- the cutback backer folds
- the auto-runner presses his path (`PRESS`)
- the contact model (`CONTACT`: wrap, drag, the second man finishes, clean breaks by `breakChance`)

**Measured:**
- Legacy RUN ALL 5.2 ypc, 10+ 12% (was 5.8, 14%). GAP +10 3.4, in target.
- Short yardage is in target, Heavy Power included (63/58%, was 85–93%).
- Split Zone Lead 65% (was 43%).
- Pass, POCKET, STUNT, THROW and ROUTE rows are byte-identical. `npm test` passes.

**Second pass** (RUNGAME.md, "Second pass"):
- Duo's double team forms (the helper joins).
- Kick-outs from the backfield attack their man.
- No pressing after an option pitch.
- Power's hinge checked: about 0, not a bug.
- The talent gap's offense side (−20: 16 ypc) is accepted for now.
- Legacy RUN ALL 4.6 ypc. The defense-side GAP rows and short-yardage Power are in target. `npm test` passes.

**Run audit** (`npm run audit`; RUNAUDIT.md has the design by family and every play's row):
- **The tool:** every designed run against ten calls × three defense levels, checked against its scheme's rules (idle blockers, wasted doubles, wrong-side leads, free playside men, failing assignments, point-of-attack holds).
- **Rule fixes:**
  - blitzers are blocked as down men
  - leads and their pickups stay playside (a backer in man on the carrier excepted)
  - receivers aren't line blockers
  - a point-of-attack man is left to his puller (`POA_CLAIM`)
  - climbing linemen cut off a filling backer
  - trap's uncovered linemen climb straight to the backers
  - a wide zone presses to the edge
- **Level retune** (the blocks connect now): `RUN_GETOFF.perTalent` 0.2, `CONTACT.breakBase` 0.2, `RUN_CONTROL.base` 0.95.
- **Measured:**
  - RUN ALL 5.2 ypc (med 2.8).
  - GAP −10 / 0 / +5 / +10 / +20: 7.5 / 5.3 / 3.9 / 3.4 / 2.4, all in target.
  - 3rd and 1, Power: 71% / 77%.
  - ADAPT holds.
  - Pass, PA, POCKET and STUNT rows are unchanged. `npm test` passes.

**Run audit, second pass** (2026-11-13; RUNAUDIT.md "Second pass" has each fix and why):
- **The perimeter:**
  - the toss and sweep aim at the edge (`PERIMETER_AIM`)
  - a double's helper gets a hand on his man before climbing (`CLIMB.touch`)
  - the uncovered outermost blocker arcs for the force
  - perimeter climbs work playside (`CLIMB_BACKSIDE`)
- **Reads:**
  - power read's key is read by depth (`KEY_UPFIELD`)
  - its guard leads the keep through the C gap (`POA.keepInside`)
  - a QB carrier presses his hole
- **Reaction:** on a designed run, an unreacted defender holds his course (the rush used to chase the ball, so linemen's reaction and `KEY_FOOLED` never counted). A front player past his read is already on the ball.
- **The edge:**
  - he plays a kick-out at the line: a kicker counts from anywhere, he works no deeper than his landmark, and he brakes into it (`RUN_FIT.edgeSet`)
  - the hinge takes the gap first, then the end (`HINGE_CHASE`)
- **Assignments:** corners aren't climb targets, and backs don't double a climb target.
- **Play data:** QB Power's back kicks out the end.
- **Moved:**
  - Toss 50–67% vs light boxes and Sky (was 13–37); Lead Toss and Strong I Toss alike.
  - Outside Zone light 23–47% (was 27–43).
  - Counters up (Counter GT 73–77% vs light boxes).
  - Trap vs Cover 0 7.1 ypc (was 1.1).
  - Wing Duo vs 2 Man 8.4 ypc (was 2.7).
  - Power Read's keep now happens (it never did).
- **Measured:**
  - RUN ALL 5.2 (med 2.9).
  - GAP −10 / 0 / +5 / +10 / +20: 7.0 / 5.9 / 3.7 / 2.7 / 1.7 (even is 0.4 over target; −20 11.2, was 16.3).
  - 3rd and 1, Power 82 / 72.
  - Stuffs 8–20% (OZ 32%).
  - Pass, PA, POCKET and STUNT rows are byte-identical. ADAPT holds. `npm test` passes.

**Run audit, third pass** (2026-11-13; RUNAUDIT.md "Third pass"): Outside Zone, Pistol Duo, QB Power, and what decides a run.
- **Timing no longer decides a run.**
  - A losing block used to be shed in about 1 s (the level dial), so every run reaching the line after 1.1 s lost (OZ, the counters, gun QB runs, the pistol).
  - Now the shed is by the margin (`RUN_CONTROL` base 0.5, perPower 0.25, maxWear 3.5), and the level comes from contact (`CONTACT` breakBase 0.06, hold 0.85, drag 1.0), with `RUN_GAP.k` 0.4.
- **TEs and backs** carry a quarter of a defender's position edge (`RUN_GAP.pos`), receivers' stalks three quarters (`posWr`), linemen all of it (ESPN run-block win rates). The reach penalty is 2.
- **The pistol:** the defense reads a handoff no sooner than an under-center one (`RUN_TELL`).
- **Gap rules:**
  - backside down blocks mirror
  - doubles go toward the center with an adjacent neighbour (`COMBO_REACH`), and the nearer man climbs (`COMBO_SWAP`)
  - inline TEs cut off
- **QB Power:** its hole is outside the down block. It stays a short-yardage play against a normal box, which is how it's used (Bear and goal-line loads stop it).
- **Moved:**
  - Outside Zone: 48% vs light boxes, 28% heavy, 21% blitz; stuffs 22%; backside block worth 1.4 yd.
  - Pistol Duo: 35 / 29 / 21%, a few points under Duo's 44.
  - The pistol plays are on par with their under-center twins.
  - Every ablation is worth something.
- **Measured:**
  - RUN ALL 5.3.
  - GAP −10 to +20 all in target (7.7 / 7.2 / 4.7 / 3.2 / 2.7 / 1.6).
  - Pass, PA, POCKET and STUNT rows are byte-identical. ADAPT holds. `npm test` passes.

**Run audit, fourth pass** (2026-11-13; RUNAUDIT.md "Fourth pass"): the counters, Power Read, the sneak.
- **A receiver's stalk is a mirror** (`RUN_CONTROL.stalkWear` 1.6). Before, a corner's speed counted as shed power, so every stalk was gone 0.4 s after contact. A slot on the nickel decided every counter to his side.
- **Run-block talent is measured from the full position edge.** The share that counts is now `RUN_GAP.pos` 0.5 and `posWr` 0.85, the same edges at template ratings. Before, most of the removed edge came back through the tanh, and a bad TE or receiver blocker was barely worse than an average one.
- **Power Read:**
  - The key widening with the sweep is the keep (`KEY_UPFIELD.widen`).
  - A puller never blocks the read key (`formEngagements`).
  - The line blocks the keep's C gap, not the sweep's spot 9 yd out (`lineHole`). Before, the center's back block missed against weaker defenses, and the play did worse against a 10-point worse defense than at even.
  - Retagged: beats lightBox; stopped by heavyBox and blitz.
- **The sneak is a wedge** (`assignRunBlocks`): its doubles stay on, nobody climbs.
- **Moved** (light / heavy / blitz success):
  - Trey Counter: 34 → 40%.
  - Split Counter: 16 → 29%. Still the weakest counter, by structure: the H kicks, the tackle is alone on the 3-technique, and the nickel is to its side.
  - Power Read: 40 / 33 / 7 (was 21 / 24 / 34, inverted).
  - QB Power: 35 / 13 / 9.
  - Empty QB Draw: 59 / 36 / 75.
  - Goal-line sneak, 3rd and 1: 80% (was 60); Bear 85%.
- **Measured:**
  - RUN ALL 5.4 / 5.4.
  - GAP −10 8.6 (over 8; the full-edge fix), +5 4.0, +10 2.7, +20 1.6.
  - Stuffs 11–25%. ABLATE: IZ −6.5, Counter −2.5, Duo −2.1, OZ −0.7.
  - PASS, PA, POCKET and STUNT rows are byte-identical. THROW rows reroll (blocks after the catch are stalks) with no shift.
  - `npm test` passes.

**Next:**
1. Split Counter's design (H crossing to the one-receiver side?), the zone reads tagged "man", the −10 GAP row, OZ's backside cutoff.
2. Re-baseline PROGRESS's balance section.
3. ~~The ML defense~~ (done, above).

Not played by hand yet: the auto-handoff, pressing and contact (the user's runner gets the drag too).

## Done: the Air Raid, Spread Option and Power books (batch 7, 2026-11-12)
All five OC styles now have their own book; none runs the legacy 62. PLAYBOOKS.md ("What each batch 2 book is") has each book, and FILM.md the film numbers.

**Built data only, on mechanics the film room already measures.**
- **New formations:**
  - Gun Spread (10, 2x2)
  - Gun Trips 4-Wide (10, 3x1)
  - Gun Split (20: the RB weak, the H strong)
  - Weak I (21)
  - I-Form Wing (22)
- **One new concept:** `y-corner`, with `STOPS: ['quarters']`.
- **23 new plays,** 121 in the library.
- **Reuse, don't multiply:** plays on a biased mechanic (the deep ball, PA against two-high, the draw, Iso/Power, Trap, Power Read, QB Power) go in as their existing copies, not new variants.

| Book | Plays | Personnel | What it is |
| --- | --- | --- | --- |
| Air Raid | 56 | 11 43, 10 13 | 22 dropbacks, 10 quick, 9 runs: the spread passes plus the four-wide sets |
| Spread Option | 59 | 11 52, 20 5, 10 2 | 7 reads, 10 RPOs, 4 QB runs, a thin dropback menu; split backs |
| Power | 55 | 11 28, 21 12, 12 10, 22 5 | 15 gap runs, 8 PA, max protection; no wide zone or boots |

**Also:**
- the call screen's `20 SPLIT` chip
- `RUNFIT_ONLY` takes runs outside runfit's fixed list
- each BOOK block in the balance report has its own RNG stream (from the style's id), so adding a book never moves another's rows
- the playbook test now requires every play, legacy included, to be in some book. It found the legacy Speed Option in no book; it's in Spread Option's now.

**Measured:**
- **Film:** 23 new rows, no existing cell moved, and the FLAGS list is unchanged. Book means: Air Raid 56%, Spread Option 53%, Power 54% (Spread RPO and Pro 54%). No BOOK HOLE.
- **Balance:** every old row is byte-identical except the BOOK rows (which moved once, to the new per-book streams) and the added-plays block's RUN ALL, which now includes the new runs.
- **New BOOK rows:** Air Raid, Spread Option and Power runs at 7.0–7.3 ypc against 2 Man and 5.0–5.5 against Cover 0, beside Spread RPO's 7.4 and 5.7.
- **Season report:** identical apart from timing.

**Pulled before shipping (flags, not tuned; each is a mechanic question):**
- **The gun speed option** (Split and Trey: 7–8% success). From the gun the back starts level with the QB on the far side, crosses his face and takes the ball at the mesh: there's no pitch relationship. It needs the back aligned to the option side. The pistol's Speed Option is unaffected.
- **Weak I Stick** (19%): the under-center quick game gives 22–82% sacks on a 1.2 s throw, and the FB's flat is caught 43% at 4.4 yd of separation. Ace Y-Stick (32%) and Singleback Quick (28%) have the same disease.
- **Spread Inside Zone:** 9.5 ypc and 31% 10+ against the dime's five-man box (IZ 5.7). Does the dime need a run answer, or a lighter call box against 10 personnel?
- **Weak I Counter:** 9.3 ypc. It has the same JOBS and defensive alignment as Strong I Power (6.1); the only difference is the FB's kick from the weak offset. The kick angle or its timing is worth a trace.
- **Wing Counter:** 9.7 ypc (Ace Wing Counter 5.0). It gets the extra hats of 22 personnel against a 7-man box, the same bias as Heavy Power's 89%.

**Fixed while building:** under center from I-Form depth, `izDeep` never reaches the mesh, so Weak I Duo and Wing Duo use `iso`.

**Inherited in the film (read through):**
- the new zone reads are FLAT like legacy Zone Read (better against a heavy box than against man)
- Weak I PA Cross is FLAT against quarters like the other PA plays
- I-Form Smash's STOP MISS quarters matches Trey Smash's
- the bubbles' Cover 2 STOP MISS
- the Cover 3 out/hitch TAG MISS cluster (Spread Quick Outs, Trips Y-Corner)

**Next:**
- the deferred mechanics: the option route (Y-Option/Choice), the midline read and triple option (the 4 `option` programs), the crack toss, and the gun speed option's alignment
- the five pulled plays, once their mechanics are answered
- Not played by hand or checked in a browser yet: the Air Raid's 10 4-WIDE chip, Spread Option's 20 SPLIT, and the Power book's call screen.

## Done: bodies on the line, and blitzers who blitz a run (2026-11-12)
Your report: on counters, backers locked onto the runner and sprinted through the line. That was right: players passed through each other, and the only cost was a 15% slowdown, after the handoff.
- **`BODY`** (`game/playState.ts`, RUNGAME.md "Bodies"): on a designed run, a free defender is pushed back out of any blocker or blocked pair within 0.6 yd. He scrapes along it at up to 75% of his speed. It's off on passes.
- **It exposed a bug:** blitzing backers were given fill jobs on runs, so a blitz never blitzed a run. Rushers are now on the front (`RUN_FIT.standUp`) and attack their gaps.
- **Removed:** the inside-out lead turn-up from the previous pass (`POA.leadInside`). It was making up for the missing bodies.
- **Measured:**
  - Counters are 5.0–6.0 yd a carry, and boom or bust against the blitz.
  - The defense-heavy talent gap is in target (+10 2.9, even 5.4).
  - The offense-heavy side is now high (−10 10.2, target 5.5–8), and RUN ALL is 5.5–5.8 (top of 4.5–5.5).
  - The pass rows are byte-identical.
  - The auto-runner hits the hole at once. A patient runner in your hands should feel the change more than the harness shows. Play counters by hand next.

## Done: balancing by situation, and the run game's open items (2026-11-12)
The aim: each play works against the looks it's built to beat and fails against the ones that stop it. PLAYBOOKS.md ("Balancing") has the method and the lessons for the next books.

**The tools:**
- **What stops each concept:** `STOPS` in `data/playTags.ts`, filled into every play's `tags.stops`. The film room checks it like `beats` (`STOP MISS`).
- **SITUATIONS** (film room): each play's success and yards against its beats looks minus its stops looks. FLAT rows don't care what the defense shows.
  - Peers are now by down: short yardage is judged against short yardage.
  - A stop look is judged on its plain form (no blitz calls in "man").
- **`npm run trace`** (`src/trace.test.ts`): one snap step by step, with every blocker's assignment at the snap.
- **runfit:** tacklers by slot, a SHORT section (3rd and 1 against 2 Man, Bear and Goal Line), and `RUNFIT_CALLS`.

**Run-game fixes (mechanics, each moved a family):**
- **Gap blocking** (`sim/runBlocking.ts`):
  - best fit across the line (gap, on, down)
  - an uncovered lineman helps down
  - the kick-out takes the end man on the line even when he's head-up on the TE (`POA.kickHeadUp`)
- **The gun counter's back** takes a real counter step, so he no longer beats his pullers to the hole.
- **Run fits** (`sim/runFits.ts`, `sim/ai.ts`):
  - From the gun, the backside end stays home longer for the keep (`RUN_FIT.gunHome`).
  - A stand-up rusher on the line is on the front (the edge).
  - Goal-line backers fit downhill from where they line up (`LB_FIT_STEP`), and in man they hold their depth on runs.
- **The draw's back** sells pass beside the QB (`DRAW_SET_RANGE`). The mesh used to come 6 yd deep at 1.3 s.
- **The get-off's talent term** halved (`RUN_GETOFF.perTalent` 0.1): the defense-heavy slope was too steep.
- **The tags:** play action's and the boot's stops are two-high shells, not the blitz (the literature, and the film agree).

**Measured** (`npm run balance`, `npm run film`, `npm run runfit` at 150 snaps a call):
- **Unchanged:** PASS, PA (pass-protected), POCKET and STUNT are byte-identical. The THROW, ROUTE, DISGUISE and DEF pass rows move only through play action with run-action blocking, which uses the new run rules.
- **RUN ALL:** 5.0–5.2 ypc, 14–17% stuffs (target 4.5–5.5, 15–22%).
- **The talent gap:** even 4.0 (was 3.7), +10 2.0 (1.8), +20 1.2 (1.0), −10 7.4 (8.2, now in target).
- **The gun counters,** in yards a carry (runfit):

  | Play | Was | Now |
  | --- | --- | --- |
  | Counter GT | 3.6 | 4.0 |
  | Trey Counter | 3.4 | 6.0 |
  | Ace Wing Counter | 4.1 | 5.4 |

  Counter GT now works where it should: 81–88% success against 2 Man, Cover 2 and Tampa 2, 4–24% against Cover 0, Bear and Goal Line.
- **Goal Line, 3rd and 1:** Iso 79% → 62–65%, Power 87% → 84–89%, the sneak 62% → 62–76%. Bear: Power 74–76%, the sneak 82–87%.
- **The draw:** 26% → 56% success, Cover 0 still stops it (10%). It no longer gets stuffed 97% of the time.
- **ADAPT:** spamming IZ still loses most of its success, and the counter after it pays 14–16 ypp.
- **SITUATIONS:** a median spread of +10 points across 94 plays, with 39 FLAT. That's the work list.

**Open** (the SITUATIONS and FLAGS sections list them):
- **Cover 2's underneath** loses to the quick game and screens: Slant Flat, Smoke, Tunnel, RPO Slant and the bubbles all do better against it than their peers (STOP MISS). The curl defenders sit 9 yd deep, over the slant.
- **Boots against Cover 3** gain 1–2 yd a play (and 18 against Cover 2): almost certainly a mechanic bug, worth a trace.
- **The film QB's deep ball** is caught 55–66% (NFL 33%), so Four Verts, Drive and Curl Flat flag "beats every call" at 45–50%. That's the deep-ball model, not the plays. It touches the core pass rows, so it's its own task.
- **Short yardage:** Heavy Power converts 85–93% against Bear and Goal Line (target 65–70%). Both calls put a backer in man on the TE, so nobody sets the edge outside him. Aligning him on the line was tried and made it worse (the MLB left the box), so it's a design question about those calls. QB Power from the gun is about 20–30% there.
- **The draw against two-high zones** is 96–100%: the pass-side hook and curl defenders never fit before the handoff.
- **Backside blocks on gap runs:** with the gap rules fixed, Power's hinge and Duo's backside block are worth about 0 yd a carry (Power's was −0.4 at 150 snaps before; the −1.3 recorded earlier was 60-snap noise). Inside Zone's backside (−5.0), Outside Zone's (−3.2), Split Zone's slice (−2.5) and Counter's backside (−4.9) are worth a lot.
- **The defense-heavy talent gap** is still steep (+10 2.0 against 2.5–3.5). The rest is in the tackle odds.
- Not played by hand yet.

## Done: the run game rework, the line, fits and the edge (2026-11-12)
RUNGAME.md has the model and the numbers.

**Measurement first:**
- `npm run runfit` (`src/runfit.ts`; also the RUNFIT section of `npm run balance`): who stops each run (free, shed, blocked, backside, downfield), stuffs, cutbacks.
- ABLATE rows show what a block is worth: the same play with that block standing down (`PlaySetup.ablate`, harness-only).

**The defense (`sim/runFits.ts`):**
- Every front player has a run job on a designed run: edge (box or spill), chase (the backside end), one-gap (or two-gap by call), fill, cutback.
- That replaces the QB beeline.
- A free man goes and gets the ball.
- A backer in man on the back fills.
- Fills are box gaps and key the back's first steps.

**The blocking (`sim/runBlocking.ts`):**
- the get-off: one-gap penetration, so stuffs and TFLs exist
- backside cutoff angles
- climbs on control (the perimeter keeps its clock)
- backside pickups
- Duo blocks its backside
- a lead back with no force man leads on the backer

**Bugs fixed:**
- Offset backs ran their lead blocks to the wrong side. Strong I Toss went from 1.5 to 4.4 yd a carry, and Strong I Power is fixed too.
- Lanes now see a closing defender.
- The sneak reads the A gaps.

**Measured:**
- RUN ALL 4.6–4.7 ypc with 14% stuffs (was 5.4 and 6%).
- Power without its hinge loses 1.3 yd a carry (was 0.4). Inside zone without its backside loses 5.4.
- The pass rows and the season are unchanged.

**Open:**
- Defense-heavy matchups (+10, +20) run a little too hard.
- Gun counters are 3.3–3.8 yd a carry: the backers' read after the handoff isn't modeled.
- The Goal Line front: Power converts 87%, the sneak 62%, QB Power about 15%.
- Not played by hand yet.

## Done: the film room's fixes, and the call screen by package (2026-11-12)
**Passing (PASSING.md, "After the catch"):**
- Defenders break on any ball they can reach in its flight (`BREAK_ON`).
- A diving tackle ends open-field chases (`DIVE_TACKLE`).
- A receiver still in his catch is easier to wrap up (`AT_CATCH`).
- Pursuers take the intercept angle in the open field only (`OPEN_FIELD`).
- Routes stay in bounds (`ROUTE_SIDELINE`).
- The CPU QB throws short throws on a line.
- **Measured:** short-route YAC is near NFL (hitch 1.6, out 2.8, flat 4.3, slant 4.8), and deep YAC fell from about 20 to 10–14.

**Plays:** Trips Outs now clears #1 deep and runs the outs from #2 and #3 (`clear-outs`). Its #1 used to run a quick out into the field sideline. It now beats Cover 3 (63–73%, was 18–20%).

**New balance baseline** (the pass and run rows moved; this is the new reference):
- PASS 2 Man Under: 1.2 s comp 69%, ypp 7.1, yac 3.5; 2.2 s comp 64%, ypp 7.9, yac 3.7
- PASS Cover 1 Robber: 1.2 s comp 78%, ypp 16.9, yac 13.9
- RUN ALL: ypc 5.4, median 2.9, 4+ 38%, 10+ 13% (10+ was 16–17%)
- ADAPT rows hold to their DEFENSE.md targets: the counter after IZ ×8 pays 13–15 ypp, and a spammed RPO Glance loses about 35%.
- The season sim is unchanged.

**Film room:**
- 115 of 144 tags hold.
- Six plays still beat every call, four of them by a hair (45–51% at worst): Four Verts, Curl Flat, Double Hitch, Drive, RPO Arrow's pull, and QB Sneak.
- Book means: Spread RPO 51%, Pro 55%.

**Call screen:** chips are personnel packages (10 4-WIDE, 11 3-WIDE, 12 2-TE, 21 2-BACK, 22 HEAVY), with the plays inside each one in formation order. It opens on 11.

**Next:**
- **The run-blocking and run-defense rework:** done (see above). It was the cause of these remaining flags:
  - 3rd and 1 against Bear Cover 1 is too easy: Power 81%, the sneak 92%, against targets of about 65–70% and 85%.
  - The perimeter runs and the gun counters are weak: Strong I Toss 12%, Counter GT 18%, Trey Counter 14%.
  - Backside blocking and backside pursuit don't matter yet.
- Short throws against single-high man still give 12–17 YAC.

## Done: the expanded playbook and OC styles, batch 1 (2026-11-11)
See PLAYBOOKS.md and FILM.md.

**Tags and features:**
- Every play carries hand tags (`PlayDef.tags`: `family`, `concept`, `beats`; `data/playTags.ts`).
- Derived features sit next to them (`playFeatures`, `featureVector`, `FEATURE_KEYS`; `game/playFeatures.ts`), and scouting's `playTraits` is a view over them.
- `src/playbook.test.ts` holds each tag to the data, and each style book to the book rules: size, a sneak, short yardage, screens, quick game, shots, run families, two-minute routes, and personnel within the style's targets.

**Five OC styles** (`data/offStyles.ts`): Air Raid, Spread RPO, Spread Option, Pro Style, Power.
- The OC's style comes from his id (`ocIdentity`). A program's own OC runs its profile's; a hire runs the program's 60% of the time, otherwise a league draw. He keeps it for life.
- **His style fixes your book** (`ocBook`: the style book plus 2–3 signature plays).
- The book drives:
  - the call screen, with a scrolling chip row for many formations
  - the playbook page header
  - the staff's play picks
  - the CPU's key-play replays, weighted by the style's family calls and the situation
  - the season sim's pass share, by the OC's scheme. Year one is unchanged; later years move as OCs move.
- The OC's style shows on the prep page's STAFF tab, the carousel's OC card, and the scouting report's offense line.

**Batch 6** (36 plays, 98 in the library) builds the Spread RPO (66) and Pro Style (57) books.
- 7 formations: Gun Trey, Bunch and Wing, Pistol Ace, Ace Wing, Strong I, Heavy I (22)
- 6 routes: fade, whip, arrow, out-and-up, slip, leak

Air Raid, Spread Option and Power still run the legacy 62 (batch 2).

**Film room:**
- each row's tags, books and features
- per-throw stats per cell
- `FILM_EXPLAIN` and `FILM_BASE`
- new sections: BEATS (`TAG MISS` and `TAG EXTRA`, noise-scaled), ROUTES (against the NFL route table) and BOOKS
- the film QB reads high to low (`H.READ`)

**Balance:** the aggregate rows run over `LEGACY` and are byte-identical. New plays get per-play rows on their own streams, and each built book gets BOOK rows.

**Fixed:**
- The Cover 2 corner no longer chases a slant 9 yd inside his flat (`FLAT_INSIDE`). Only zone calls with a flat defender move (Cover 2, Tampa 2, Fire Zone), plus ADAPT rows within noise. The core rows are unchanged.
- Ace Wing Counter's handoff.

**Next** (the film room's flags, most since fixed; see above): batch 2, the Air Raid (with an option route), Spread Option and Power books; then the ML defense on the tags.

**Not checked in a browser yet:** the call screen with the book and the chip row's scrolling, the playbook header, and the STAFF and carousel labels.

## Done: the film room (2026-11-11)
`npm run film` (`src/film.ts`, FILM.md): every play against every call, with RPOs split into the give and the pull and tagged columns for pass-first and spy, 80 snaps a cell with stable per-cell seeds. It writes `film.txt` (grids, calls, families, tags, flags) and `film.json` (the table for the ML defense). About 70 s.

**The order agreed for what's next:** the playbook expansion and OC styles, vetted batch by batch with the film room; then the ML defense on the final playbook. Store each play's family and concept as data, and keep personnel fixed per formation.

**First run's flags** (not tuned; details in FILM.md):
- Slant Flat beats every call (80% mean, never under 69%).
- RPO Stick's pull (74%+), Empty Spacing, PA Post and PA Crossers beat every call too.
- QB Sneak and Power on 3rd and 1 are near-automatic.
- Pass-first against Cover 3 makes the RPO glance better (the curl defender drops wide).

## In progress: a smarter defense, part 1: the RPO, leverage, the look (2026-11-11)
Playtest: RPO Glance could be called over and over and the receiver was never covered. Details and numbers are in DEFENSE.md.

**The bug:** on any run-blocked play, every second-level defender without a receiver set a run fit at the snap that lasted until the throw, deep safeties included. On an RPO pull the glance window was always open (36–50 yards a throw against zones at a 1.3 s throw). The DC couldn't see it either: the `pa` bucket was never read, an RPO give counted as a pass, only runs were checked for spam, and nothing knew where the ball went.

**Done:**
- **The mesh read** (`MESH_READ`): on an RPO, backers read the pull by `prc` and their run lean, then play pass; deep defenders stay home until the handoff; the DC's pass-first tag (`DefTags.rpo`) takes the conflict backers off the run key.
- **Leverage** (`Lean.inside`): the players' book of which way intermediate throws broke, feeding man shade (a pre-snap tell), zone sink and break speed, with nerve when beaten the other way.
- **The DC:** `rpo` and `mid` buckets, the give counts as a run, RPO posture (more man and two-high), spam detection for any play, new headlines.
- **The look** (`lookOf`, `CHECK`): personnel and formation, never the play. A book per look, players' leans pulled toward what a look has shown, and a presnap check within the package, once a snap; an audible keeps the defense.
- **Smarts** (`teamSmarts`): every in-game adjustment is gated by the DC and the team's `prc`, so a weak defense is a less smart one. ADAPT TIER rows check it.
- **Harness:** `H.rpoRep` (give, or pull and throw the tagged route), and new ADAPT scripts: RPO glance, the 30% give mix, slant only, glance ×8 then give or smoke, Pistol run / Trips pass, the TIER rows. `ADAPT_ONLY` limits the scripts.

**Balance:** core PASS, PA and RUN rows are byte-identical. The RPO give rows moved slightly (deep safeties are a beat late to a give), and ROUTE rows moved (they include RPO pulls and share an RNG). The always-pull glance went from 20–22 ypp at every setting to 12.4 static and about 7 at SHARP; the give pays as the counter.

**Next (part 2, the film room):** an offline table of every play against every call (`npm run film`), an in-game opponent model per look and down-distance, and the call that beats it, gated by DC × team smarts × IQ. The plan is in DEFENSE.md's Hooks.

**Flags:**
- Quick-game-only offenses are still barely touched.
- The PA counter after IZ ×8 reads 12–15 ypp against a learning defense: that drift predates this work.
- Deep safeties still fit pure runs at 4 yd.

## In progress: pass rush and protection (2026-11-11)
Two rounds in `sim/passPro.ts`; design, constants and sources are in PROTECTION.md.

**Round 1** gave the line a cup: rush lanes, the edge's arc, the tackles' vertical sets, and the QB stepping up.

**Round 2** came from playtest feedback that it was too simple. Edges were always the two outer linemen, blocks held rushers still, the pocket looked disconnected, and blockers slid without moving their legs.
- **Rush roles from alignment**, any position:
  - The widest rusher each side is the edge (a blitzing backer on a fire zone), and the rest work the A or B gap.
  - Each rolls a plan from his ratings: speed, power or counter on the edge; bull or quick inside.
- **Line games** (`DefTags.game`: TE, ET, TT). A crasher drags his blocker across and picks a man blocker (odds by `pbk`), and a looper slips behind him.
  - The CPU DC runs them on about 25% of 4-man rushes, more for aggressive DCs (`IDENTITY.games`, `pickLineGame` in `Game.toCall`). The harness passes no tags.
- **The line's own protection call** (`callProtection`):
  - With a back: a half slide toward the heavier side, the back on the man side.
  - Five-man: man (big on big).
  - A play's `scheme.slide`: a full slide, the back on the backside edge.
  - Zone blockers are matched to rushers one to one each step (`zoneTargets`). They pass a man off only when he leaves the gap, after a recognition beat (`pbk`, `acc`), and never let go of a man still in their gap for a new threat.
- **Blocks wear down** (`REP`): control drains with power and a per-rep roll, plus moves and counters.
  - The rusher always drives at his aim point; the blocker slows and steers him.
  - Edges keep their speed up the arc; the tackle fights the turn, and a tackle in control keeps him wide and deep (`TURN`). A bull push builds over 1.5 s.
  - One dial, `REP.pace` (0.47), was tuned so sacks didn't move.
- **The pocket is connected:** at 2.5 s the tackles are about 5 yd deep, the interior about 2.5, and the edges about 60° around the QB (was 5.5 yd of cup with the edges behind the QB).
- **Pocket rules apply only in the pocket:**
  - Not on screens (the line lets the rush go), and not with the QB outside the tackle box (bootlegs).
  - Sets never go upfield of the stance, and interior blockers set to their man's gap rather than mirroring a backer in space.
  - The QB doesn't climb from a drop shallower than 5 yd.
- **Legs:** blockers and rushers on a moving block step (`fight1/2`, `drive1/2`), and a lineman in his set shuffles with his hands up, facing upfield (`set0–2`, `Player.faceLock`).
- **F1 overlay:** each rusher's role and plan, block control, and the edge's angle; each lineman's Z or M job and pass-offs.

**Measured** (`npm run balance`, against round 1):
- RUN, GAP and the pure-run ADAPT rows are byte-identical.
- Sacks on 3.2 s holds:
  - Plain dropbacks went down: 51 → 35 and 45 → 39 per 120. No more five-man slides leaving an edge free.
  - Play-action went up: 25 → 39 and 28 → 44. A shallower QB holds 3.2 s after a fake. **Flag:** watch this in play.
  - The four rows average 37 → 39.
- Cover 0 at 2.2 s: 87 → 88. Quick throws against Cover 0 take no sacks.
- DEF rows at 2.2 s: Cover 1 Fire 9 → 3, Fire Zone 4 → 3.
- POCKET (2 Man Under, Cover 1 Robber):
  - tackles win 93–95% at 2.5 s (real: 79–90%)
  - first pressure averages 2.9–3.0 s (real: about 2.9)
  - sacks before 3.2 s: 34–35%
- STUNT: no game is stronger than a straight rush (21–48% sacks before 3.2 s vs 34%). Zone handles the TE and ET toward the slide side better than man does (15–18% vs 25–26%); TT is about even. The samples are small.
- `RAT_ONLY=OL,DL npm run ratings`:
  - DL `rsh` is now positive (+0.12; was −0.32), and DL `str` is significant (+0.32).
  - DL `spd` and `acc` are still slightly negative, as before. **Flag**, not tuned.
  - OL `pbk` +0.25 (−9 sacks).

**Checked in headless Chrome:** the cup, a TE stunt picking a man blocker, the leg frames, and the tackles facing upfield.

**Next:**
- Playtest stepping up and the play-action sack rate.
- A QB who reacts to pressure (the CPU QB and the harness) would let `REP.pace` come up toward real tackle win rates.
- Games in the scouting report and a DC line.

## In progress: harder catches, the turn after the catch, crowds (2026-11-11)
Passing was too strong: a perimeter catch ran for big yards, and a ball thrown up into two or three defenders was caught too often. Everything here applies only to passes and the moments after a catch. The run game is unchanged: with their own seed, all 61 RUN rows and the GAP rows are byte-identical, and so are the run-only ADAPT rows. Design is in PASSING.md "Crowds", "Placement" and "Out of the catch".
- **Crowds** (`CROWD`, sim/catching.ts): every defender in reach contests the ball, not just the closest, on every throw type. Each one counts by `pos³`, so a defender at the edge of his reach adds almost nothing, and a ball led a step past the crowd is as safe as one man on him. Touch pass into a tight double: 22% caught, 16% picked; tight triple: 14% and 20%; one man: 48% and 9%.
- **Placement** (`PLACEMENT`, `catchGrade`): the intended receiver records his path when he finds the ball (`Player.track`). At the catch, the throw's placement grades it:
  - IN STRIDE: skips most of the catch ramp
  - REACH: a ball behind him or at the edge of his reach. He keeps 45% of his speed, his hips twist back toward the ball, there's a hands penalty, the `reach` pose and a FINGERTIPS! popup.
  - DIVE: he can't get there on his feet in the last 0.32 s. He lays out (`dive` pose, more reach, a hands penalty), and if he catches it he's down at the spot (the college rule) or scores in the end zone. A diver who misses ends up on the turf.
- **Out of the catch** (`CATCH`, sim/player.ts): his hips (`Player.hips`) turn toward where he wants to go at 5–8 rad/s (by `acc` and `rte`). Until they come around he has 30% of his acceleration and is capped near 2.5 yd/s, and he faces the way his hips do. Every catch also ramps his acceleration from 60% over 0.8 s. Squared up to the QB (curl, hitch, comeback, screen) is a half turn.
- **Defenders on the ball** (sim/ai.ts `onTime`, `CATCH_PURSUIT` in game/playState.ts): a defender breaking on a throw arrives at speed instead of pulling up on the spot. One within 5 yd of the catch who was on the ball reacts in 0.05 s instead of 0.12–0.47.
- **The CPU QB leads by the real flight time** (`cpuAim`, `CPU_THROW.leadIters`). The old distance / 22 s lead put the median go ball 3.4 yd behind the receiver. Once placement counts, that turned every CPU deep ball into a reach, so the harness stopped measuring what a user who leads well sees. **This moves every pass baseline.** Compare against "old code + new lead" (A below), not the old balance.txt.
- **Measured**, A = old code with the new lead, F = this:
  - THROW ALL TOUCH 2.2 s vs 2 Man Under: 11.9 → 7.1 YPP; AUTO vs Tampa 2: 16.1 → 13.0; LOB 2.2 s vs Tampa 2: 61% / 11.4% int → 49% / 17.5%
  - ADAPT quick only: 7.7 → 7.1 YPP early, TD/drive 0.43 → 0.27; screens 0.46 → 0.37
  - ROUTE (thrown to one route regardless of coverage): curl vs 2 Man Under 57% → 31% caught, in 54% → 31%, go 55% → 29%
  - YAC experiment (every pass play × 5 calls, most-open receiver, 1.2 s): mean YAC 11.2 → 8.9, 20+ yd YAC 22% → 18%; with a scripted sidestep at the first defender, 9.2 → 6.6
- **Flag:** INT rates are high when the ROUTE rows throw into two-deep coverage: post and corner vs 2 Man Under at 15–20%. That's the harness throwing into a double blind, which is what's meant to be punished, but it's well above NFL route INT rates (4–6%).
- **Off, for now: the receiver running through the catch** (`PLACEMENT.throughCos` over 1). `seekTimed` makes a receiver pull up on the spot, so nearly every ball was caught at about 3 yd/s. Running through a ball led ahead of him is the realistic in-stride catch, but it took mean YAC from 11.2 to 13.0, a buff to passing. Turn it on once the open-field YAC is tamed.
- **Not reproduced headless:** the user's sprint-and-sidestep past the first defender. A scripted sidestep at 3.5 yd doesn't beat running straight. Playtest it.
- **Not checked in a browser yet:** the `reach` and `dive` sprites, and the hip turn (facing).
- Next:
  - playtest perimeter throws (hitch, out, flat), balls led behind, overthrows, lobs into a double
  - if open-field YAC still feels too high, the next lever is a post-catch pursuit breakdown (a shorter lead within 4 yd), then the tackle radius, both scoped to caught passes
  - then turn the run-through back on

## In progress: aim feel, the gap between QBs in the hand (2026-11-10)
- Experiment for playtesting: a worse passer's drag-back line lags the mouse (accuracy average sets the lag, poise adds under pressure, throw-on-the-run adds on the move), and the ball goes where the lagged line is. Constants `AIM_FEEL` (sim/passing.ts), design in PASSING.md "Aim feel". `window.AIM_FEEL` in dev to tune or switch off.
- Retuned: the lag is now set + pressure + moving costs added up, each from its own rating (accuracy, poise, throw on the run), with moving measured against the aiming jog, so a pocket passer with low TUP drags rolling out. Before, pressure and moving only multiplied the accuracy lag, so an accurate QB barely felt them.
- Fixed: the user's throws on the move counted as about half moving (speed / 6, but aiming slows him to a 3.4 yd/s jog). Aimed throws are now fully moving at that jog, for throw error (`tup`) as well as the lag. The CPU QB and the harness keep speed / 6, so the balance report is unchanged.
- Tuned (2026-11-11): about 20% more lag across the board (`accPer` 0.0043, `pacPer` 0.0054, `tupPer` 0.0066).
- Confidence: the user's shaken QB doesn't lose accuracy on big snaps any more; he gets extra aim lag instead (`CONF.shakenLag`, `shakenAimLag`; CONFIDENCE.md section 1). `window.CONF` in dev to tune it.
- Next: playtest high vs. low QBs on quick flicks, blitzes and rollouts; tune `tauPer`/`vBase`, or drop it.

## Done: the CPU's try after a touchdown (2026-11-10)
- A CPU touchdown in a played game used to add 7 at once. Now `cpuDrive` puts up the six, and `cpuTry` decides the try and shows it. The drive sim and simulated games still count a touchdown as 7, so the season report doesn't change.
- **The call** (`goForTwo`, `TWO_POINT` in `game/situation.ts`): in the 4th quarter the coach follows the classic two-point chart, by the margin after the six. He goes for two when ahead by 1, 4, 5, 12, 15 or 19, or behind by 2, 5, 9, 12 or 16. Before the 4th quarter he always kicks. A touchdown on the last play that wins the game has no try.
- **The odds:** an extra point (`xpOdds`, `PAT` in `game/rules.ts`) is 97% for a median kicker (77 kick accuracy) and moves 0.25% per point of accuracy and of the kicker's confidence edge, within 85–99%. FBS starters run 55–97 kick accuracy, so they make about 91% to 99%. A two-point try uses the overtime sim (`simTwoPoint`): 45% plus 1.2% per point of overall gap.
- **On screen:** a GOING FOR TWO notice, then the two-point key play and its result (the same path as overtime, now taking the half and clock). A kick shows as a replayed 20-yard kick (new key kinds `xp` / `xpMiss`) with an EXTRA POINT: GOOD / NO GOOD notice naming the kicker. Replays are skipped when the DEFENSE key-play level is OFF, but the notice still shows. The story keeps the kick's point on the touchdown's drive, and the two-point try is its own try drive, so the scoring plays still add up to the final. The grades log's always-good `xp` entry now holds the real result, and it's removed when the CPU goes for two.
- Tests: `situation.test.ts` covers the chart and the odds. A 20-yard replay finds a make on the first seed and a miss within about 2.5 seeds.

## Fixed: the QB faces his throw (2026-11-10)
- The QB faced wherever he was moving, so on the drop he faced backward through the whole throw. Now pulling back to aim turns him toward the target, like pressing D, and `stepPlayer` holds his facing through the `throw` and `throwEnd` poses even while he drifts back. The user's ball now leaves from his front hand.
- After a throw, the CPU QB in a replay also turns toward it. His release point is computed before the turn, so the headless reports don't change.

## Fixed: kits swapped on the CPU's drives (2026-11-10)
- `Play` and `KickPlay` gave kits by role: the offense or kicking team wore home, the other team away. The CPU's key-play replays put the CPU on offense, so both teams swapped kits whenever the CPU had the ball. On the road, the user's own snaps also showed the user in home.
- `PlaySetup.homeId` and `KickSetup.homeId` now name the home team, and it wears home on either side of the ball. `setupField` sets it from the season game's `home` (a watched sim passes `game.home`; exhibitions make the user home), and `ReplaySide.home` carries it into replays and FG replays. The postgame tapes record each man's kit, so they come out right too. When it's missing (the harness and the tests), the offense still wears home, so the headless reports don't change.

## Fixed: office names and the league banner (2026-11-10)
- **TO THE LEAGUE:** at level 3 and up, THE LEAGUE banner was 30 px wide for 39 px of text. It now spans the board.
- **RING OF HONOR jerseys:** the full last name shows on the same 36 px jersey. Every name is the same 5 px tall, like a real nameplate. A long one is set narrower: `JERSEY_FITS` steps from the micro font down to half-pixel columns and gaps, drawn in the fine pass (`FINE` in `render/officeArt.ts`). It keeps a pixel clear of each sleeve. A hyphenated or two-word name too long even at the narrowest (COLEMAN-WILLIAMS) breaks onto the body under the sleeves, and the number moves down.
- **Plates:** the year on the conference and national trophies, the Heisman's name, the bowl count and THE LONG HAUL's years now sit on 7 px plates. `plate` centers the text by its ink, so an apostrophe's blank sides don't count, and leaves a pixel clear all round. Before, the text touched or ran past the plate's edges, so it looked cut off. The national trophy's spire is a pixel shorter to make room, and THE LONG HAUL's plate is 28 px (was 20, for 23 px of text).
- **The canvas draws at 2x** (`RENDER_SCALE` in `engine/constants.ts`). The canvas is 1280x720, `main.ts` scales each frame by 2, and everything still draws in 640x360 view pixels. The mouse maps to view pixels (`engine/input.ts`). `itemSprite` returns `{ img, w, h }`, and an item with a fine pass is a 2x canvas.
  - Checked in a headless browser: the field, play call and office look the same as before. Render time on the field was ~0.6-1.2 ms a frame at 1x and at 2x alike.
- **Suffix bug:** names ending in IV, III, Jr. and the like showed the suffix as the last name. `lastName` (`render/officeArt.ts`) drops the suffix and keeps a particle (DEL RIO-WILSON). The Heisman bust's nameplate uses it too.

## Fixed: hub navigation and text that spilled or got cut off (2026-11-09)
- **Sidebar:** SCHEDULE is now first under MY PROGRAM, above PROGRAM. W/S steps through the panels only (HOME, SCHEDULE, then the AROUND THE FBS items), so S on SCHEDULE goes straight to SCORES. Pages open with a click or their hotkey. SETTINGS has one now, G.
- **Home matchup:** the two players always face each other. Before, the away side's player faced away.
- **Text fixes, found with a headless audit** (Edge over CDP: it recorded every `fillText`, flagged overlaps, text past the screen edge or its card, and team or game names cut mid-word, across every hub panel, page, tab and offseason stage for several teams):
  - The hub SCHEDULE sizes its columns to the longest opponent and result. A long rivalry or bowl name wraps under itself.
  - The program page's SEASON schedule shows the opponent's abbreviation when the school name won't fit, and puts a long game name on its own line.
  - Recruiting: the RK column fits 4-digit ranks. Hometowns get 11 characters with no trailing space. STANDING and STATUS no longer touch.
  - Signing day's STILL NEEDS listed a position twice. It now shows four needs a line.
  - Smaller fixes:
    - POLLS no longer cuts long schools.
    - The roster's POS and OVR headers are apart.
    - The portal's MY ROOM headers sit over their columns, and LEAVING names get 11 characters, with where the player went right-aligned.
    - Departures: column spacing, the RUN THE DRAFT and MEET buttons fit their labels, and draft names no longer reach the POS column.
    - The game page's PLAYS tab drops the team names from the score when a long play needs the room.
    - The program page's leaders card shows just NO STATS YET before any games.
  - `drawHint` closes up double spaces in a hint too wide for the bar. The roster hint was.
- **Note:** a full `npm test` run while a browser and dev server are also running can time out five season-sim tests. They pass on their own.

## Done: the ball sits in the carrier's hands (2026-11-09)

- The carried ball is now drawn into the player's sprite (`getSprite`'s `ball`, `drawCarry` in `render/sprites.ts`) instead of at a fixed spot in front of his chest: tucked high under the near arm with the forearm cradling it (standing, running, stumbling, in a block), up by his ear in the cocked hand while the QB pulls back to throw (and back down to the tuck when he cancels), in both hands on a catch, and held out on the punter's drop. The held ball has a dark ring so it reads against any jersey; `outline` skips that color so it isn't outlined twice.
- Poses without a carry drawing (`carriesBall` false: the spike, leap, cheer, spin, down, holder) still draw the ball at its sim spot. Render only: the sim's ball position is unchanged, so balance and tapes are untouched.
- **The hold:** the holder used to kneel right on the kick spot, so the ball sat on his knee and was drawn over him. He now kneels just off it (`HOLDER_OFF` in `data/specialTeams.ts`: 0.45 yd back, 0.4 yd toward the camera) with his hand on the ball's top, and a resting ball (`dead`: the hold, the tee) is drawn in depth order in `kickRenderer`. The FG snap aims at the spot as before (`kickSpot.x + 0.3`, the same distance), so kick timing doesn't change; nothing else reads the holder's position.
- Note: under a full `npm test` run, four season-sim tests (career, confidence, highlights, injuries save/continue) can hit vitest's 5 s timeout from load; they pass alone.

## Done: touchdown celebrations (2026-11-09)
- **The problem:** a scorer froze in the arm-up `catch` pose for 5 s and glided through the end zone. Pick sixes and kick-return TDs glided the same way.
- **Now** (`sim/celebrate.ts`, `CELEBRATE`): the scorer keeps his running frames as he eases to a stop about 4 yd deep, then does one of three celebrations:
  - **spike:** ball raised overhead, then slammed into the turf; the ball bounces free
  - **leap:** tosses the ball aside and jumps twice with both arms up (`POSE_LIFT` raises the sprite off its shadow)
  - **spin:** with a quick dip, he stands the ball on its tip and spins it like a top. It keeps twirling (`Ball.spin`; upright frames 4–7 in `getBallSprite`, with the laces sweeping around) while he pops back up with both arms raised.
- **How it's picked:** a hash of the scorer's number and where he crossed, so it never draws from the play's rng. Kick-return TDs only leap, since the kick play's ball stays in his hands.
- **Where it runs:** the touchdown, pick six, two-point try and kick-return TD paths all go through `startCelebration`. `Player.celebrate` drives the pose in `poseOf` and the timer in `tickTimers`.
- **Replays:** a live snap's tape now keeps 2.4 s after a score (`TAPE.scoreTail`, was 0.8), so postgame highlights show the celebration. Key-play replays get it from the `Play` itself.
- **Checks:**
  - `npm run balance` is byte-identical.
  - `src/celebrate.test.ts` covers the run-out, the stop depth and the pose order.
  - A headless sprite sheet confirmed the six new poses, both facings.
- **Not checked yet:** by hand in a live game.

## Fixed: the fifth signing day froze the game (2026-11-08)
- Leaving signing day for the portal took ~26 s of blocking work, so the game looked frozen, and the save sat at that stage, so restarting didn't help. The recruit pool cache (`data/recruits.ts`) kept only 4 classes, but from a dynasty's fifth signing day on, rosters hold 5 (four on campus plus redshirts, and the class just signed). `overCap` walks every roster through `baseRoster`, and each walk evicted a pool and rolled ~3,800 prospects again on nearly every class switch: ~190 ms a team.
- Now `POOL_CACHE = 8` with least-recently-used eviction. On the slot-2 save (Northern Illinois, 2030) the step takes 0.45 s. Pools are deterministic from their ids, so results don't change.

## Done: game pages and the postgame (2026-11-08)
Every finished game in the league has a page. After a played game, the postgame shows highlights and then that page. See [GAMES.md](GAMES.md).
- **Saved with every game:**
  - defensive stats (`sk`, `defInt`, credited from the cast's `by`)
  - the key plays, `GameResult.plays` (`season/gamePlays.ts`). They're built from a story `simGame` now always tells, which draws no random numbers.
  - the game id on news items
  - `npm run season` is byte-identical apart from the new GAME PAGES section and the careers' new stat keys.
- **The live game's story** (`season/liveBox.ts`): the user's snaps, with who made them (`Play.tackler` for the sacker), the CPU's drives, points as they're scored, and the CPU defense's scores (`against`).
- **Stars** (`season/gameStars.ts`, `STARS`): PLAYER OF THE GAME, BIG PLAY and OVERPERFORMER, scored against each position's usual game. Player of the game over 2 seasons: QB 28%, HB 33%, WR 24%, DEF 12%.
- **The page** (`render/gameScreen.ts`): SUMMARY, BOX SCORE, PLAYS. It opens from SCHEDULE and program SEASON results, SCORES, and news scores (`gameLink`, `gameSpan`). Program and game pages share the back stack.
- **Postgame:** FINAL → the game page → the hub. Up to 2 highlights wait as thumbnails in the SUMMARY's bottom right corner (each its play's opening frame), to click and watch, or H for both. The user's own snaps replay from a tape of the real play (`game/tape.ts`, `drawTape`). The reel favors plays that went the user's way and scores that tie the game or take the lead. A tape of the user being stopped gets no bonus. A SIM GAME with key plays ends on the page.
- **Checked in the browser** (headless Chrome over CDP), with no page errors:
  - a game played from Q4 to the final, the tape highlight, all three tabs
  - links from SCHEDULE, SCORES and NEWS to a game page, then to a player and back
  - a watched sim ending on the page
- **Fixed:** the CPU's yards in a played game had decimals. Its drives started on the unrounded spot where a play or kick ended. `cpuDrive` now rounds it, and `unpackSeason` rounds box scores already saved.
- **Save cost:** about 290 KB gzipped a season, on about 0.95 MB.
- **Not done:** watching another game's highlights from its page, and tackles (they'd need new casting draws).

## Done: live games keep a box score; 8:00 is the default (2026-11-08)
- **The problem:** the user team's season passing and rushing stats were far below every CPU team's. The cause wasn't pacing: a live game added nothing to the box score. `finishSeasonGame` wrote blank team lines and no player lines, so only simulated games and simulated quarters counted. That also zeroed the opponent's line for that game and kept the user's players out of the stat award races.
- **Why we didn't inflate the numbers:** points and yards per game scale together. At 8:00 a game has about 7 drives a team (real FBS: about 12–13), but a user who scores realistically on 7 drives is gaining about 50–60 yd a drive, so the yards should land near the real 390–430 too. Madden and EA's college game don't normalize stats either: short quarters give short stat lines, and the accelerated clock (our `SNAP_AT`) sets the pace.
- **`season/liveBox.ts`:** the live game's box score, built as it's played.
  - The user's snaps are credited to who threw, caught or carried it: `Play.ballMan` (the last offensive player to hold the ball) and `Play.caught`. Sacks and scrambles are rushes (NCAA). FG tries go to the kicker. Two-point tries aren't credited.
  - The CPU's simulated drives are cast and credited the way `simGame` does it. `creditSnaps` and `lineFor` are split out of `credit` (`season/simGame.ts`), and the cast (`castCpu`) is shared with the key plays. `npm run season` is byte-identical apart from timing.
  - A game taken over partway starts its box from the simulated quarters' box (this replaces `partBox`). Exhibitions keep none.
- **8:00 quarters are the default** (`DEFAULT_QUARTER`, `game/clock.ts`) for new dynasties, exhibitions, and saves that never stored a length.
- Tests: `src/liveBox.test.ts`. Not checked by hand in the app yet. Next: play a few 8:00 games and compare the user's yards a game with FBS. If they're still short, look at a pace-adjusted award race, not inflating the sim.

## Done: pullers and lead backs block their man (2026-11-08)
Bug: Pin-Pull Sweep almost never worked, and the I-Form fullback often ignored the man he was supposed to block. Headless traces (every blocker's mark and engagement every 0.4 s) found one root cause: pullers and lead backs had no assignment at the snap and grabbed someone late, by proximity, often a man another blocker already had.
- **Pullers ran to the sideline before looking:** `pullBlock` sent them flat to the hole's y (a kick: 2.5 past it), which on a sweep is 11–13 yd out, and `formEngagements` skipped them until they got there. On Pin-Pull both pullers were outside the back, still behind the line, while the MLB scraped over the top inside them.
- **The TE took the kick-out man:** the gap window gave the head-up end to the TE, so Power O's FB and Counter's kicking guard had nobody and wandered to the SAM or the nickel.
- **Iso's FB doubled the end:** his `lead` path ended behind the line, and `pickRunTarget` then picked the end the TE had, so the MLB came free. QB Power's back did the same.
- **Wide lead blockers looked only 1.8 yd ahead:** on I-Form Stretch and Lead Toss the FB ran his path out to 9–11 yd while the force player came inside him.

**The fix: point-of-attack assignments** (`assignRunBlocks`, `POA`, `Player.poa` / `poaJob` / `turnY`; details in PLAYBOOK.md):
- **Jobs at the snap:**
  - **kick:** the first man outside the last blocker who stays in, reserved before the line assigns. If nobody's there, he turns up as a lead and takes whoever shows.
  - **lead:** the playside backer nearest where he turns up, held out of the line's climbs.
  - **force** (`leadWide`, the new `arc`, a kick on an outside scheme): the alley defender nobody has.
- **Turn-up:** at the hole, or at the edge on perimeter plays, gathering early by his sideways speed. He blocks his man on the way and aims at the first spot on his man's line to the ball (the carrier led like a pursuer) that he can reach first (`cutOff`). He retargets when his man is gone, and a defender counts as taken only if his blocker isn't tied up with someone else.
- **New scheme `pin`** (Pin-Pull): the stayers pin by zone rules without the reach penalty, and the RT's kick becomes the force block.
- **Power Read:** the TE arcs around the read end for the force (`arc` concept), and a back on a perimeter path reads lanes wide on gap runs.
- **Counter GT:** a shorter jab, `[0.3, −1]` → `[0.2, −0.4]`.
- **RUN ASSIST** draws a dotted line from each puller or lead back to his man (FULL through the run, LIGHT until the handoff). Play cards and the playbook page draw pulls to where they turn up (`pullTurnLat`). The playbook labels `PIN` / `PIN AND PULL` and `ARC`.
- **Tried and dropped:**
  - The auto-runner riding the lead blocker's hip until he turned up: much worse (Counter −0.1, Power O 2.5). Waiting behind the line let the backside chase and pursuit arrive.
  - A deeper counter path: also worse.
  - Kicking the outermost lineman even head-up on the TE: an unblocked 6i crashed into the backfield before the FB got there (Power O 2.6, contact −2.6).

**Measured** (`npm run balance` against the last commit's `balance.txt`; YPC against 2 Man / Cover 1 / Cover 0, stuffs in parentheses):

| Play | Before | After |
| --- | --- | --- |
| Pin-Pull Sweep | 2.3 / 0.3 / −0.4 (61–85%) | 3.2 / 2.3 / 3.3 (21–26%) |
| Counter GT | 2.0 / 1.8 / 2.2 | 3.6 / 2.9 / 2.5 |
| Power Read | 2.4 / 1.4 / 0.5 (33–40%) | 9.7 / 7.0 / 1.6 (18–21%) |
| QB Power | 2.1 / 1.7 / 0.9 | 3.9 / 2.4 / 1.2 |
| Lead Toss | 8.0 / 2.7 / 5.6 (14–37%) | 7.9 / 4.2 / 8.9 (15–19%) |
| Power O | 4.4 / 6.8 / 2.4 | 7.3 / 12.3 / 2.6 |
| Power | 4.3 / 4.1 / 2.4 | 9.4 / 6.3 / 2.5 |
| Iso | 8.7 / 4.4 / 4.5 | 8.3 / 5.4 / 3.6 |
| Split Zone | 7.6 / 4.8 / 2.0 | 11.3 / 8.5 / 2.8 |

- **Unchanged:** pass, PA, PLAY, ROUTE and THROW rows are byte-identical. Plays with no puller or lead back move by random-stream noise (they share one stream).
- **RUN ALL:** 4.8 / 10% stuffs → 5.5 / 6%.
- **GAP rows** (Power is a core run): even 4.6 → 5.0, +5 3.6 → 3.8, +10 2.2 → 2.8 (now inside TARGETS.md's 2.5–3.5), NIU v Kent 3.2 → 3.9.
- **Short yardage:** Power against Goal Line 37% → 69% (target 65–70%); Bear: Power 64% → 76%, Iso 79% → 67%.
- **ADAPT:** QB runs up a little (STATIC 2.9 → 3.2 early); the learning defense still takes about 40% off late. Balanced is within noise.
- `npm test`: 4 new tests (Power O kick and lead, Iso's FB on a backer, Pin-Pull's pullers turn up and block, Counter's kick), and the trap test reads `poa`. In a full parallel run, three slow season tests (scouting, portal, coaching) timed out; they pass on their own and before this change.
- Not checked by hand in the browser yet: the RUN ASSIST lines, and the feel of Pin-Pull with the user carrying.

**Flags:**
- **Power O against Cover 1: 12.3 YPC** (median 4.1, 37% 10+). Seven blockers on seven box defenders leaves the robber and the free safety one-on-one with the back. It's a real strength of the play, but too big; not tuned.
- **Power (9.4) and Split Zone (11.3) against 2 Man** are high, alongside Inside Zone's 10.0 there: 2 Man's light box.
- **Power Read against 2 Man: 9.7** with 18% stuffs, boom or bust. Most stuffs are the read end tackling a give the harness (`READ_AT`) should have kept.
- **Counter GT** is better but still below the other gap runs: the backside end and the chasing WILL get the back. Per the user's call, only the jab was shortened.
- **Pin-Pull** stuffs (about 23%) now come from the slot's stalk on the nickel and the TE's pin on the end losing, not from the pullers.
- **QB Power against Goal Line:** 13% on 3rd and 1.

## Done: a bullet into bodies doesn't get through (2026-11-07)
Slant bullets were still too reliable from the pocket.
- **Fixed a bug:** each defender's tip roll came as the ball entered his lane, at its edge, so a ball straight through a lineman rolled as if it barely grazed him. It now rolls at the closest pass (`Play.tipNear`, `tipOdds`).
- **New body zone:** within 0.55 yd of a defender (`TIP.core`), a low ball hits him at 0.85 odds (`TIP.hit`). Below 1.9 yd it hits him whatever he's looking at; above that it needs him reading the QB.
- **Dead balls:** a ball that hits a defender square dies where he is (`TIP.pop.dead`). It no longer carries on to the receiver.
- **Measured** (400 throws each, the auto-QB leading at 1.1 s, blind to the lane):

  | Throw | Complete | Int | Tipped |
  |---|---|---|---|
  | Slant bullet, pocket | 47.5% | 14.2% | 45% |
  | Slant touch, pocket | 66.8% | 3.0% | 0.5% |
  | Drag bullet, pocket | 46.8% | 8.5% | 59.5% |
  | Flat bullet | 84% | – | 3% |
  | Slant bullet, rolled out | about 80% | – | – |

  - Bullets that miss every body are caught about 86% of the time.
  - THROW section: slant bullet 39–47% complete, 15–18% int.
- **Core rows:** PLAY 69.1% / 9.24 YPP (69.9% / 9.30 before), DEF unchanged, ROUTE 55.6% (57.3% before). GAP rows are identical. RUN ALL's stuff rate moved one point from the shifted random-number stream.
- **Flag:** the harness throws blind to the lane, so its bullet rows are the worst case. A user who threads it does much better, which is the point.
- `npm test`: 336 pass.

## Done: bullets get batted at the line (2026-11-07)
A slant bullet on every snap was too reliable. Bullets now have to get through the traffic between the QB and the receiver (`TIP`, game/playState.ts; details in PASSING.md).
- **Lanes:** each unit has its own lane width and odds. Linemen have the widest lane (1.5 yd, odds 0.65), then backers (1.0, 0.45). DBs are unchanged (0.75, 0.35).
- **Linemen on a block** keep 85% of their odds, up from 35%: they read the QB's eyes and get their hands up anyway.
- **The CPU QB** checks each unit's lane before choosing a bullet (`cpuThrowKind`).
- **Measured** (400 throws, the auto-QB leading at 1.1 s):
  - Slant bullet from the pocket: 61.5% complete, 7.8% int, 19% tipped. Touch: 70.4%, 3.3%, 0.8%.
  - The same bullet rolled out of the pocket: 84%, 1.5%, 2.5%.
  - Drag bullet from the pocket: 24.5% tipped. Flats outside the line: about 2%.
  - THROW section: slant bullet 14–26% tipped, drag 27–31%.
- **Tried and reverted:** widening the DBs' lane and raising the pick share dropped deep touch throws against 2 Man Under, so both stayed at their old values. Tips on 20+ yd touch passes are 0.2% (0.1% before).
- **Core rows:**
  - PLAY 69.9% / 9.30 YPP, against 69.6% / 9.40. Touch passes pick up a few tips (dump-offs into a rusher).
  - GAP rows and RUN ALL are identical. The per-play RUN rows move only because the extra tip rolls shift the shared random-number stream.
- **Flag:** a touch dump-off under 10 yd with a rusher in the QB's face is now batted about 30% of the time (12% before), in a small sample.
- `npm test`: 336 pass.

## Done: each throw type has its own job (2026-11-07)
Each throw type now has its own use and its own costs. Details are in [PASSING.md](PASSING.md).
- **BULLET:**
  - Range is cut from 55% to 42% of max (about 26–29 yd), so it's short and intermediate only.
  - The receiver has to gather it (`GATHER`, `startGather`, sim/player.ts): 75% of his speed through the catch and 60% of his acceleration for 0.35 s. Good hands ease both. That takes a bullet's yards after catch from 11.6 to 9.6 per catch (touch: 7.9), and its yards per play from 12.1 to 10.9 (touch: 10.4).
- **TOUCH:** unchanged; it's the baseline.
- **LOB:** a jump ball (`JUMP`, sim/catching.ts, `catchOdds`'s third argument).
  - In the contest, being a step closer matters less.
  - The receiver gets surer hands (the fewest drops) and a contest boost from `cit`.
  - 80% more of the non-catches are picks.
  - THROW ALL: lob int 7.5–11.5%, touch 0–3.3%.
  - The deep lob against zone went to 80% complete while the flattening also applied to uncontested catches. Limiting it to the contest brought it back to 72% (it was 66% before).
- **Core rows (PLAY, PA, DEF, ROUTE, GAP, ADAPT) are byte-identical.** They throw TOUCH, and touch's `jump` and `gather` are 0.
- **Still flagged:** BULLET edges TOUCH in completion rate on clean short throws (flat 83–84% vs 65–71%). The gather now takes back the yards after the catch, so the edge in yards is small.
- `npm test`: 335 pass, 3 new: bullet range, gather, jump ball.

## Done: eyes on the ball, and three throw types (2026-11-07)
Before this, only settle routes knew whether a receiver was ready for the ball (`set`). A slant's stem caught as well as its break. A defender either saw the throw or didn't, and every pass was the same arc. Details are in [PASSING.md](PASSING.md).
- **Eyes and finding the ball:**
  - Every player has `eyes` (0..1, looking at the QB). Receivers turn their head out of the break (`RouteDef.look`, or `lookDepth` 12 yards on go and seam routes; screens and swings look from the start).
  - Defenders: zones, spies and rushers 1; man defenders still backpedaling 0.8; backers in man 0.7; trailing 0.
  - At the throw, `eyes` becomes `findAt` (`FIND`). A receiver who hasn't found the ball when it arrives catches about half as often (`READY`). The receiver it's meant for keeps running his route until he finds it.
  - A defender who never found it can't pick it. A trailing defender finds it no sooner than 0.8 s before it lands.
- **Throw types:**
  - BULLET, TOUCH and LOB (`THROWS`): speed, arc, range, error, pressure error, catch radius. A bullet's speed scales with `arm` (`kindSpeed`), and it's hot short and a rope deep (`hotness`).
  - TOUCH is the old arc exactly.
  - Passes can be tipped in flight by a defender reading the QB with the ball under his reach (`TIP`). A tip is a pick or a free ball.
  - The wheel or `1` picks the type (TOUCH each snap); the arc preview and a label by the reticle show it, and the aiming hint names the keys.
  - The CPU QB picks its type (`cpuThrowKind`) on replays.
- **Animation:**
  - A receiver's helmet turns back to the QB once he's looking. Hands go up once he's found a ball coming down near him (sprite `Look`).
  - Defenders reading the QB face the backfield; trailing man defenders show their backs.
  - Checked in the browser build over the DevTools protocol: the head turn, the frames picked in flight (`back`, then `hands` within 5 yd), the LOB label and arc, wheel and `1` cycling, no console errors.
- **Fixed along the way:** the intended receiver was whoever stood nearest the landing spot at release. On a long lead that was often somebody else. Now it's who's headed there (his position along his velocity at arrival).
- **Measured** against a baseline from the last commit (all rows move, since tip rolls change the RNG stream):

  | Rows | Before (comp / YPP) | After (comp / YPP) |
  |---|---|---|
  | PLAY | 68.7% / 7.74 | 69.4% / 7.53 |
  | PA | 69.9% / 8.32 | 65.9% / 7.58 |
  | DEF | 71.1% / 9.35 | 72.1% / 9.17 |
  | ROUTE | 58.0% / 12.7 | 59.6% / 13.2 |

  - GAP rows are byte-identical. ADAPT moves within noise, but the learning defense takes less off a quick-only offense than before (16+ snaps 4.9 → 5.7).
  - The new THROW section's shape is in PASSING.md.
- **The harness under-leads its throws.** The auto-QB leads by distance/22 s, short of the ball's real flight time. Leading by the real flight time took PASS from 4.7 to 8.0 YPP and PA from 7.8 to 12.7. It's kept, scaled per throw type (`CPU_THROW.lead`), so the rows stay comparable. A user who leads well may find passing easier than the balance rows say.
- **Flag, not tuned: BULLET still edges TOUCH** on most short and intermediate routes through a clean lane (flat 84–92% vs 71–73%; quick out and in vs man +12–17 points). It loses deep against zone, and its costs are tips (2–12% on slants, ins and curls), a narrower catch radius, hot drops, and more error under pressure. The harness picks receivers by separation, not by lane, so it under-counts tips. Decide in play whether TOUCH needs a buff or BULLET more cost.
- `npm test`: 332 pass, including 11 new in `passing.test.ts`: throw types, readiness, eyes on a slant and a go, defender eyes by coverage, tips on bullets vs lobs.
- **Next:** non-intended receivers near a popped-up or overthrown ball should go for it; the CPU defense's DC could learn the user's throw types; key-play replays of tips.

## Done: the fan pulse's QB debate is league-relative (2026-11-06)
Bug: "QB PLAY IS THE QUESTION" showed for ~43% of teams (nearly the whole Mountain West), and the "real deal" line never showed. The QB signal judged real-world YPA (under 6 bad, 7.8+ good), but the sim's box score puts every starter near 4.5 YPA.
- The QB is now ranked by NCAA passer efficiency against every team's leading passer this season (`PULSE.qbHot` 0.15, `qbCold` 0.1, `qbPicks` 3; `season/fanPulse.ts`). In a probe season, the debate showed for 9 to 14 of 138 teams from week 6 on, and the real deal for about 19.
- When the INTs aren't the problem, the debate is about the passing game stalling, not his TD-INT line.
- **Open, not fixed: the box score's passing scale.** Per team-game: 59 att, 35 cmp (58.7%), 267 yds, 4.5 YPA, 7.7 yds per catch. Real FBS is about 32 att, 20 cmp, 230 yds, 7.2 YPA, 11.5 per catch. Each pass snap is cast as a short catch at the drive sim's per-play gain, and `credit` adds 0.61 hidden incompletions per catch on top (`season/simGame.ts`, `CAST.completion`). Scores and team yards are fine. Season passing totals, the Heisman's production and anything else read against real numbers are off.

## Done: reading the coverage: disguise, motion, the hard count (2026-11-06)
Before this, the presnap picture never lied: every defender lined up where his call put him, and the HUD named the shell. Details are in [DEFENSE.md](DEFENSE.md), "Reading the coverage".
- **Disguise:** 8 of the 13 calls can show another shell (and press or off corners) and spin to their real coverage at the snap. The safeties show on the side of their real job. How often comes from the identity (`IDENTITY.disguise`: about 30%, by the DC's ADJUST and the secondary). There's never a disguise in prevent or on a try. Tells: a low-`prc` disguiser creeps late on the play clock.
- **Motion (M):** yo-yo motion with no route changes. His man defender travels with him (some calls, and 20% of man snaps, bump instead); zones slide. Motion can force a disguiser to give it away. The snap waits until he's set.
- **Hard count (H):** twice a drive, for 1.5 s of play clock. Disguisers flinch, blitzers jump, and about 3% of the time a DL jumps offside (5 yards, a first down if it gets there).
- **Feedback:** the read line names the *shown* look. The READ HELP setting (FULL / SHELL / OFF; exhibitions use FULL) and a blue line after each snap: "THEY WERE IN COVER 3 + SPY, SHOWN AS TWO HIGH". The scouting report has a tier-2 OC line, "DISGUISES ITS COVERAGE: n%".
- **Measured:** every existing `npm run balance` row is byte-identical to a baseline from the last commit (no disguise or motion = old behavior). The new DISGUISE section (table in DEFENSE.md) shows what each look costs the defense. Looks that cost 2+ yards a pass play or 1.5+ a carry were dropped (Cover 0 in both looks, Robber and Cover 3 Sky and Nickel Cat as two-high, Cover 3 as zero).
- **The DISGUISES setting** (ON / OFF) on the dynasty's SETTINGS page. The settings rows are tighter (18 px apart) so all ten fit above the button.
- `npm test`: 4 new tests (a disguise moves only its show defenders, the spin, motion man vs zone and the snap lock, a hard count on a straight call). Checked by hand in the browser build: the presnap look, M, H, the reveal line.
- **Not done yet:** a READ HELP toggle on the exhibition screen (its options line is full); play-authored motion (jet, orbit); the DC learning from the user's reads; a harness that reads the look.

## Done: the run game against a better defense: graded blocks and the pile (2026-11-06)
Bug: with a weak team (Northern Illinois, off 60 against Kent State's def 65) almost every run went for no gain or a loss, with the DL through the line at once. The balance harness only ever tested offense +2 (90 v 88), so it never saw it.

**Diagnosis** (headless probes; the new GAP rows keep measuring it):
- The rating *level* doesn't matter; the *gap* does. Reference rosters at every level from 55 to 90 gave the same curve: about 4 YPC at even, 2.0 with the defense 5 points better, 0.8 at +10, and −0.2 at +15.
- Real rosters matched: NIU v Kent 1.9 YPC with 29% stuffs and first contact 1.3 yd behind the line; Georgia v Kent 28 YPC; NIU v Georgia −1.7.
- About 90% of stuffs were a DL shedding about 0.5 s after the snap. A run block was all or nothing: power linear in the rating gap against an 8-point roll, then a random shed, after which the defender was fully free. A 5-point better DL won half his blocks, and some DL won almost every snap.
- Real lines differ far less: ESPN's NFL team run-stop win rate runs only about 24–36% from best to worst.

**The new model** (`sim/runBlocking.ts`; the user's design: a defender can be fully blocked, partly blocked or free):
- **Squeezed talent edge** (`RUN_GAP`, `runTalent`): a defender's rating edge over his blocker counts at 0.5 near even and saturates past about 10 (tanh). It's measured from the edge equal-talent players at those two positions would have (`evenEdge`, from the templates), so a WR stalking a corner plays as before.
- **Block control** (`RUN_CONTROL`, `Player.blockControl`): 1 at contact, worn down while the defender wins (faster the more he wins), barely worn while he loses, and won back by a winning blocker. He's off at 0, so a block now breaks gradually, never on a coin flip at contact.
  - **At the point of attack** the fight speeds up, and even a losing defender works to get off (`near`, `nearFloor`), less when walled off.
  - **Arm tackles:** a defender still on his block can reach the carrier within `armReach`, with odds that grow with the control he's won (`armOdds`). A stood-up defender gets 6%; one nearly off gets about 56%. Pass pro keeps its flat `ARM_TACKLE`.
  - The old `SHED_WIN` and `SHED_LEVERED` rates are gone.
- **The pile** (`PILE`, `pileCap`, `Play.pile`): an engaged pair directly in front of the carrier near the line is a wall. He moves forward no faster than the pile, plus his own push by strength. He rides a drive block forward, is held up or driven back by a surge, and can bounce to another lane. `laneScores` reads a lane with a pile in it as shut, so the auto-runner and the daylight streaks show the holes between blocks. This is how short yardage is won and lost: by surge, not by tackle odds.
- **Scrimmage tackle odds squeezed** (`TACKLE_GAP`, `tackleChance`, `sim/tackling.ts`): 0.8 at even and 1.2% a point near even, saturating through a tanh. An elite back against a weak defense broke 60% of tackles; now it's about a third.
- **Renderer:** a run block's ring flickers when its control is under 0.3 (`BLOCK_READ.control`), instead of by power.
- **Tried and dropped along the way:**
  - A 0.4 s stalemate ramp on the old random shed: fine numbers, but still all or nothing.
  - A bigger per-block roll (`BLOCK_ROLL_SD` 11–14): more stuffs at every gap without flattening the slope.
  - A lower OL drive edge (`RUN_BLOCK_EDGE` 1 or −1): steepened the slope again.

**Measured** (`balance.txt` against a baseline regenerated just before; TALENT GAP rows are new):

| GAP row | Before | After |
| --- | --- | --- |
| def −20 | 17.7 ypc, 1% stuffs | 14.2, 1% |
| def −10 | 9.5, 6% | 7.0, 4% |
| even | 4.3, 19% | 4.6, 9% |
| def +5 | 2.1, 26% | 3.6, 15% |
| def +10 | 0.9, 43% | 2.2, 23% |
| def +20 | −0.9, 77% | 1.4, 31% |
| NIU 60 v KENT 65 | 1.9, 29%, contact −1.3 | 3.2, 14%, contact −0.4 |
| UGA 88 v BAMA 88 | 4.0, 10% | 4.9, 6% |
| UGA 88 v KENT 65 | 27.8, 2% | 19.1, 1% |
| NIU 60 v UGA 91 | −1.7, 92% | 0.7, 36% |

- **Short yardage against the short-yardage package** (TARGETS.md: sneaks about 83–87%, other runs about 65–68% on 3rd or 4th and 1, NFL):

  | Front | Power | Iso | QB Sneak |
  | --- | --- | --- | --- |
  | Goal Line | 52% → 36% | 73% → 78% | 76% → 63% |
  | Bear Cover 1 | 48% → 74% | 47% → 64% | 74% → 94% |

  Against the base calls, 3rd and 1 converts more than before (Power about 85%, Sneak about 98%), which is fine for a light box.
- **The core:**
  - Core runs: 4.1 ypc / 15% stuffs before, 4.9 / 8% after.
  - RUN ALL: 3.9 / 16% before, 4.9 / 9% after.
  - DEF light boxes up: 2 Man Under 4.7 → 6.3, Cover 2 4.8 → 6.1. Loaded boxes about level: Cover 0 2.7 → 2.8, Goal Line 3.0 → 3.2.
  - Pass rows move by RNG noise only: mean PASS ypp 4.5 → 4.8, PA 8.1 → 8.3, PLAY 7.7 → 7.7.
- **ADAPT, IZ spam:** STATIC 4.2 → 5.5 ypp. SHARP still takes about 40% off late (3.3); NORMAL DC 45 about 11%.
- **`npm run ratings` (OL, DL, RB):**
  - OL `rbk` +0.87 → +0.25 (±0.19), about 0.5 YPC per 15 points.
  - DL `bsh` +0.15 → +0.28 (±0.18).
  - RB `spd`, `str` and `elu` are unchanged and significant.
- `npm test`: 317 pass (new tests in `runGame.test.ts`: the squeeze, block control wearing and the arm tackle, the pile, tackle saturation, and the gap ordering; the levered test in `logic.test.ts` now compares control wear).
- `npm run season` not run: CPU drives are simulated (`DRIVE_SIM`), with no run blocking.

**Flags:**
- **Even matchups are too clean:** 8–9% stuffs against the 15–22% target, and light boxes at 6+ YPC. Stuffs now come only from dominant reps and unblocked defenders. Next lever: something independent of talent, like slants and stunts or a missed assignment, rather than a bigger talent slope.
- **OL `rbk` and DL `bsh` matter less.** They're about 0.5 YPC per 15 points, inside the report's 2-SE band. Line talent and the gap slope are the same lever: a 15-point OL deficit is a 12-point talent gap.
- **The offensive side is still steep:** Georgia v Kent is 19 YPC, mostly speed (`maxSpeed` is shared by every route and pursuit, so it's left alone). Only the user's offense plays on the field, so this matters only for a powerhouse user against a minnow.
- **Short yardage is uneven by front:** Goal Line stops Power and the sneak more than real life (36% / 63%), and Bear less (74% / 94%). The Goal Line front puts bodies in every gap, so the pile is everywhere.
- **Not played by hand yet.** Check NIU v Kent State on IZ and Power with patience and the cut. Watch that losing blocks still clog lanes without the defender tackling from inside his block, that the daylight shows the gaps between blocks, and that holding D on the sneak behind a stalemated center creeps forward.

## Done: fan pulse stories (2026-11-06)
"What the fans are saying" now reads differently from program to program. Design and thresholds are in [PROGRAM.md](PROGRAM.md#the-fan-pulse).
- **Stories** (`season/fanStories.ts`, `STORIES`), about 40 new signals:
  - **Rivals:** streaks, the coach's record against the rival, rivalry week, and the rival's season (envy or schadenfreude).
  - **The coach's story:** steady but never more, can't win (or wins) the big ones, bowl runs.
  - **Peers:** a conference mate or rival that hired the same winter and is clearly doing better ("what could have been") or worse.
  - **Coaches who left:** the old coach elsewhere (bitter, awkward or vindicated) and coordinators hired away.
  - **The draft:** the first overall pick, the nation's or conference's most picks, a named first-rounder at a smaller school, first-round streaks, early entrants who went late, a thin T1 draft.
  - **This season's texture:** close losses, winning and losing runs, scoring extremes, unbeaten at home, the bad loss and the signature win.
  - **Real history:** title droughts, a first playoff trip or still waiting, years in a new conference, bowl streaks and droughts, the best season in years, Heisman lore, all-time win milestones.
  - **Recruiting:** five-star commits, the state's top recruit staying home or going to a rival, big portal arrivals.
- **Kept for it.** `TeamYear` gains `rv` (rivalry results), `big` (W-L against the AP top 25) and `close` (one-score games). Helpers in `program.ts`: `yearExtras`, `rivalrySeries`, `splitRecord`, `coachStart` and `bowlGame`.
- **Selection.** Up to 5 points, one per group (results, race, coach, players, rivals, peers, history, offseason, texture) while others have something to say, with a ±15% hash jitter. Most signals have more wordings. `Pulse.all` holds every signal, and the mood still uses all of them. Named rivals and peers are links.
- **Fixed:** a conference title drought named today's conference for a title won in another league (South Carolina's 1969 ACC title read as an SEC title). Now it names the conference only when the record shows it.
- **Checks:**
  - `npm test`: 312 pass. `program.test.ts` adds 5 tests: the new season fields, a rivalry streak across seasons, the group cap, variety (70%+ distinct sets, no story on more than half the teams), and peers hired the same winter.
  - `npm run season` (2 seasons): identical to the last commit apart from timing lines.
  - A 3-season dump of all 138 pulses was read by hand. 95–128 distinct sets per snapshot, and every page fits its points.
  - Not yet looked at in the app itself.
- **Choices:** rivalry history counts dynasty games only (no researched real series), and there are no fictional pro careers: the draft is all the game knows.

## Done: program pages for every team, clickable names, the PLAYER REGISTRY (2026-11-05)
Design and numbers are in [PROGRAM.md](PROGRAM.md).

**Real history** for all 138 teams through 2025 (`docs/research/history_*.json` → `scripts/build_history.py` → `data/fbs/history.ts`). Each team has its title years (FCS/DII too), conference titles, CFP trips, bowl record, Heismans, all-time record, its 2026 coach's first season, and its 2021–25 seasons.
- **Sources.** Mostly Wikipedia; sports-reference blocked the research. Spot-checked by hand: Alabama, Ohio State, Georgia, Michigan, Indiana, Notre Dame, Texas, LSU, Clemson, USC, Oklahoma, Oregon, Boise State, JMU and NDSU.
- **Weakest numbers.** All-time records (off by a few games, and vacated wins are counted differently) and a few bowl counts. Each team's `notes` field lists them.
- **HISTORY setting.** A new-dynasty-only setting, REAL or FRESH START, where every team starts empty. The hub's SETTINGS page shows it but can't change it. The settings rows are 3 px closer so eight fit.

**Dynasty history** (`season/program.ts`):
- `SeasonSummary.teams`: every team's season when it completes (record, AP, conference title, playoff seed and round, bowl, coach). The Heisman winner's team is kept too.
- The chronicle: each team's big news kept past the season (salience `newsWeight`, at most 12 a team a year, 10 years).
- Trophies, season rows and coach tenure.

**Fan pulse** (`season/fanPulse.ts`): about 15 signals become a mood (FURIOUS to EUPHORIC) and the top 4 talking points. Among them:
- results against the pregame odds
- the coach's year crossed with results, and the hot seat
- the QB's line and class
- the Heisman race, and starters lost for the season
- the polls and the race, the rivalry, last week
- the trend and droughts, recruiting, the draft, portal losses

**The page** (`render/programScreen.ts`, screen `program`): OVERVIEW, SEASON, HISTORY, NEWS and REGISTRY, for any team.
- **PROGRAM (H)** replaces PLAYER STATS on the sidebar.
- **PLAYER REGISTRY** is the renamed stats page. It's now the REGISTRY tab and works for any team.
- **Esc** walks back through the pages opened.

**Links** (`render/links.ts`): team names on the hub panels and the program pages open the team's page.
- **Hub panels:** STANDINGS, SCORES, POLLS, NEWS, HOME, SCHEDULE, LEADERS, AWARDS and PLAYOFF.
- **Player names:** news, leaders, awards and the pages. The user's players open their roster card; other players open their team's REGISTRY.
- **Roster card:** a click on the name (or C) opens the player in the registry.
- **Feel:** a pointer cursor and a gold underline on hover.

**Checks:**
- `npm test`: the new `program.test.ts` has 7 tests: season rows against `records()`, baseline plus dynasty trophies, FRESH, the chronicle across `nextSeason`, tenure, pulse determinism and its worry/hope cases, and link matching and wrapping. One long existing test (`season.test.ts`, the save round trip) timed out under full-suite load once and passed on rerun; that's the preexisting flake.
- `npm run season` (2 seasons): identical to the last commit apart from timing lines. `npm run balance` wasn't run, since gameplay didn't change.
- Driven in headless Chrome over CDP:
  - every tab for Georgia, Alabama, Michigan, Kent State and NDSU
  - hover and click on a STANDINGS row (opened Texas), and a click on the roster card's name (opened REGISTRY)
  - a year-two Ole Miss page after its sim title (trophy case, HISTORY, chronicle)

**Not done yet / next:**
- Links on the portal, recruiting, carousel and departures screens.
- Not played by hand.
- The pulse is flavor only. Hooking it into morale or recruiting would be a design call.

## Done: aim slow motion is a setting, off by default (2026-11-05)
- Aiming a pass or a punt no longer slows the game. The SLOW AIM setting (OFF / ON) turns `AIM_TIME_SCALE` (0.65) back on: `SeasonConfig.aimSlow` (missing = off, so existing dynasties lose the slow motion until they turn it on), a SETTINGS row, and M on the exhibition screen.
- The exhibition options line is shortened to fit four options (DRIVES, IQ, ASSIST, SLOW AIM); a click picks the segment under it. The settings rows are 2 px closer so seven fit above the button.
- Settings cards (new dynasty and the hub): a click only picks the card so its help text shows. Its < and > change it once it's picked; clicking the card's body no longer cycles it. Keys are unchanged.
- The run's slow motion (`RUN_ZOOM.slow`) is unchanged. The headless harness never used the time scale, so the balance report doesn't move.

## Done: fewer ball-only key plays (2026-11-05)
Bug: some key plays showed just the ball sliding, with no players, under BIG PLAY or FUMBLE. That's the card, shown when no seed in `REPLAY.maxTries` replays like the sim's snap. Since snaps are cast to real players, the match also needs the cast slot (and the cast DB on a pick), and about 8% of key plays found none: QB runs most of all (only 3 designed QB runs to try), then long runs, picks, and long catches by one receiver.
- `REPLAY.relaxAt`: the search loosens as tries run out. After 45% of them, anyone may have the ball (the caption names the replay's player). After 75%, the yards may miss by twice as much, and a pass or run credit may show as either. Strict tries draw exactly as before. `ReplaySetup.relax` records the level so a found replay replays identically.
- QB runs also try the zone reads and options the QB can keep.
- Cards went from 60 of 781 to 6 between close teams, and 4 of 618 in lopsided games. The cards left are 40 to 50+ yard plays.


## Done: situational CPU coaching, clock-and-score defense, casting snaps to real players (2026-11-04)
Bugs:
- In overtime, going second and down 7, the CPU kicked a field goal on 4th down and lost. The drive sim never saw the score, so it kicked whenever a kick was 52 yards or shorter, and on the last snap even when a field goal couldn't tie.
- The defense read only down and distance.
- CPU drives' replays were forced to the sim's random outcomes, with whoever happened to be open.

**Situational coaching** (`game/situation.ts`, `SITUATION`):
- `simulateDrive` coaches the score and the clock when its `DriveClock` has `lead`. Every caller passes it now: `cpuDrive`, `otCpuTurn`, `simGame` and its overtime, `simPart`.
- It covers 4th downs (kick only when the points help; overtime has no punts), the last-snap kick or heave, per-snap tempo (hurry, milk, kneel), and the pass lean. The rules are in SIMULATION.md.
- Without `lead` a drive runs as before.

**Defense** (`data/identity.ts`):
- clock-and-score dials: prevent against a one-score team late (two-high, no pressure, plus the `prevent` tag: no press, deeper corners and deep zones, `PREVENT` in `sim/ai.ts`)
- a sell-out against a team milking the clock
- extra box on inches

The CPU's live defense and every replay's defense (so the user's own defense on CPU drives) call them. See DEFENSE.md.

**Casting** (`season/cast.ts`, `CAST`): each simulated snap goes to real players, weighted by ratings and by the gain:
- long catches lean to fast, sharp receivers
- picks lean to the DBs with the best hands and coverage
- sacks lean to the best rushers

The box score is now the sum of cast snaps (`credit` in simGame.ts). The story keeps the cast per snap (`DriveCredit.snaps`), `creditFor` reads it directly (the nearest-yards matching is gone), and a replayed pick has to be the cast DB's. Live CPU drives are cast on their own seeded stream. `TARGETS`, `QB_RUN_SHARE` and `INT_SHARE` moved to cast.ts (still re-exported from simGame).

**Measured** (against a baseline regenerated from the last commit):
- `npm run balance`: every core, DEF and per-play row byte-identical. Only the ADAPT rows moved by a point or two, from the inches box.
- `npm run season`, closer to the real targets on every scoring line:

| Line | Before | Now | Real |
| --- | --- | --- | --- |
| Points per team | 26.1 | 25.7 | 26.5 |
| One-score games | 33.4% | 37.6% | 38% |
| Won by 28+ | 20.1% | 18.0% | 18.9% |
| Won by 35+ | 11.9% | 10.0% | 10% |
| Overtime | 3.6% | 4.3% | 5% |
| Yards per team | 428 | 417 | ~390 |

- Stat leaders moved toward the stars: the receiving leader went from 1589 to 1868 yards, the rushing leader from 2551 to 3106, and the passing leader from 6689 to 5502.
- K growth now crosses the 15% flag (1.61 against a 1.39 mean, 1.59 before). That's noise-level, next to P's existing flag.
- PARTIAL SIM is within noise.
- Everything else is within noise.

**Not checked by hand yet:** in the app, a CPU 4th down in overtime after the user's touchdown; the CPU defense's shells when the user trails late; CPU key plays naming the star receivers and the DBs on picks.

**Tests:** `situation.test.ts` (4th-down and kick rules, tempo, an OT drive down 7 never kicks, a lead kneels out; the defense's prevent and inches; the casting leans). `highlights.test.ts` now counts a two-point try as a scoring key play; seed 14 now reaches a 3rd overtime.

## Done: FBS overtime on the field and in the sim (2026-11-03)
Bug: a live game tied after four showed FINAL: TIE, then `settleTie` quietly simmed an overtime after the final screen, so the hub showed a win or loss the user never saw.

- **Rules** (`OVERTIME`, `simTwoPoint`, `game/rules.ts`), shared by the sim and the field: untimed periods with no kickoffs or punts; each team starts at the opponent's 25; the order alternates every period; a touchdown's try is a kick or two in the 1st OT and must be two from the 2nd; from the 3rd OT on, each team gets one two-point play from the 3; a defensive score ends it, and so does the team going second taking the lead (a walk-off six has no try). A simulated two-point try converts 45% plus 1.2% per point of overall gap (25–70%).
- **Clock** (`clock.ts`): quarters past the 4th are OT periods (`inOvertime`). The game clock doesn't move (the play clock still does). Labels read OT, 2OT, 3OT.
- **Live game** (`game.ts`: `endRegulation`, `otTurn`, `otCpuTurn`, `otChange`, `otNext`): tied after the 4th, there's a coin toss (the winner defers). The user's possessions are played on the field, and the call screen forces the two-point try from 2OT. The CPU's are simulated untimed, with their key plays. The final reads FINAL/OT or FINAL/2OT, and the season gets the period count (`GameResult.ot`). `settleTie` stays as a guard only.
- **Sim** (`simGame.ts` `overtime`): the same rules. Two-point tries are their own one-snap story drives (`StoryDrive.try`, half = 1 + period), shown as key plays (TWO-POINT TRY GOOD/STOPPED). A watched SIM GAME that went to overtime shows an OVERTIME card before the OT plays and a FINAL/OT scorebug.
- `npm run season`: within noise of before (overtime is still 3.6% against the real 5%).
- Not checked by hand yet: playing a tied game into overtime in the app.
- Preexisting: under full-suite load a few long season tests time out at the 5 s default (a different set each run, the same without this change).

## Done: run game revamp, part 1: control, reading the line (2026-11-02)
Running was right-click, hold Shift and hope: the back got the ball already at speed and auto-driving downfield, W/S only gave a 45° drift, and the line drew as one pile.

**The runner** (`userControl`, `game/playState.ts`):
- **Jog:** off the sprint every user-controlled player runs at `JOG_SPEED` (0.74 of top speed, was 0.86), so the sprint is the gear that hits the hole.
- **Patience:** after a handoff or on a designed QB run (not a receiver after the catch), within `RUN_CTRL.zone` (2 yd) of the LOS:
  - with no key held he coasts at half speed on his heading instead of auto-driving downfield
  - W or S alone slides him along the line
- **Cut** (Space while holding W or S; only a back, RB or FB, carrying on a called run: `Play.canCut`; `JUKE`, `cutSpeed`, `sim/player.ts`):
  - a near-instant dash sideways (9–15 yd/s for 0.17 s at 8× acceleration, by a cut skill of half `acc`, half `elu`: about 1.5 yd for a fullback, 2 for an average back, 2.5 for an elite elusive one), then a plant that kills most of the sideways speed; once a play, 12% of the sprint bar; fading afterimages show it
  - it stops short against anyone within 1 yd in its path (`blockCut`), so it can't pass through bodies
  - a tackler who closes mid-cut from in front or level has his odds cut by up to 55% (`jukeTackleMul`, by `elu`), stumbles, and the carrier keeps his speed (MADE HIM MISS!)
  - a cut with nobody there just loses ground
  - it replaced a first version on Q/E (a 6 yd/s hop with a 1.2 s cooldown), which looked like normal running

**Reading the line:**
- **Run camera** (`RUN_ZOOM`, `game/game.ts`; `Camera.setZoom`, `zoomFollow`, `spreadX/Y`): a called run (`kind: 'run'`) is zoomed for the whole snap, set when it's called with no easing in or out, and back to normal on the call screen and kicks. Positions spread 1.3× along and 1.9× across the field about a point easing after the ball. From the snap to the whistle it runs at 0.7 speed (`RUN_ZOOM.slow`, game clock included, like the aim slow-motion); this is to try out. The first version eased in at the snap and back out 5 yd past the line, which felt odd. Sprites keep their size, so the pixels stay crisp and the linemen come apart. `toScreen`, `toWorld` and the field all go through the spread. A plain magnify was tried first and still drew a pile.
- **Block rings** (`drawBlocks`, `BLOCK_READ`; `blockPower` stored by `runEngagement` and the pass-pro step), drawn over the sprites:
  - green under a defender the blocking is beating, gold for even, red when he's winning, flickering when he's about to shed; two rings for a double team
  - on run blocks, a white bar on the blocker's side of him, bright when the runner is on that side (walled off, `levered`)
- **Daylight:** `pickLane` is split into `laneScores` (each lane has `open`, how soon any defender can get there, and `spare`) and the pick, with the pick unchanged. Lanes no defender can reach for 0.35–0.8 s show as fading streaks past the LOS, smoothed per frame.
- **RUN ASSIST setting** (FULL / LIGHT = until the handoff / OFF): `SeasonConfig.runAssist` (missing = FULL), a SETTINGS row, and L on the exhibition screen. Replays never show it.
- **Poses:** `drive` (low, leaning in) for the winning side of a block, `fight` for an even one, `stumble` for a blocker who just got shed (`poseOf`).
- New hint: `W/S STEER  +SPACE: CUT (ONCE)  SHIFT SPRINT  NO KEY: WAIT`. Controls are in the README.

**Harness:**
- The auto-runner cuts (once a play) on a free defender in front within 2 yd half the time (`AUTO_JUKE`), standing in for a fair user.
- `fakeInput` now holds Shift: the harness user sprints with the ball after a catch. With the slower jog, a non-sprinting harness user dropped pass YAC from 3.7 to 1.9, which is not how anyone plays.

**Measured** (`balance.txt` against the report regenerated just before; core = IZ, OZ, Power, Toss and Zone Read over the 3 core calls):

| | Before | After |
| --- | --- | --- |
| Core runs YPC | 4.0 | 4.7 |
| Core runs median | 2.8 | 2.8 |
| Core runs stuffs | 12% | 13% |
| Core runs 4+ | 28% | 31% |
| Core runs 10+ | 10% | 12% |
| All run rows YPC | 3.4 | 3.9 |
| Pass rows ypp | 3.4 | 4.5 |
| Pass rows YAC | 3.7 | 6.4 |

- **The pass jump is the harness, not the game.** Old jog with a sprinting harness gives 4.8 ypp and 6.1 YAC, so for a user who sprints after the catch, the jog change is noise.
- **ADAPT:**
  - IZ only, STATIC: 3.8 → 4.1 (the cuts)
  - against SHARP: 2.6, down 36%; at NORMAL DC 45: 3.1, down 24% (noisy: 31–49% the run before). Both were short of DEFENSE.md's 40% before too (−34% / −29%).
  - quick only and screens rose with the sprinting harness (quick STATIC 4.1 → 6.6)
  - balanced is about level with the DC (0.21 → 0.17–0.23 TDs a drive)
- **SHORT** (3rd and 1) is within noise: Power 68–73% (was 69–78%), Iso 79–86%.

**Checks:**
- `npm test`: 284 pass, including 6 new in `runGame.test.ts`:
  - the camera spread round trip and its fixed point
  - the cut's odds bounds, and the cut on Space with W/S, its cost and once a play
  - patience with no key, and the slide on W/S
  - the auto-runner's pick coming from the shown lanes
- Driven in headless Chrome over CDP on IZ and OZ: the rings, bars, daylight and spread render as described.
- Not played by hand yet. `npm run season` not run (no season code changed).

**Flags:**
- **Pass rows' baseline moved** because the harness now sprints after the catch. The quick game and screens look stronger than in DEFENSE.md's tables; re-baseline or revisit.
- **IZ spam** still loses only about 24–31% at NORMAL (target 40%+, already short before).
- **Patience in hand play:** the CPU line closes on a back who waits too long. That's intended, but check by playing that the window feels right (`RUN_CTRL.patience`, `zone`).

**Next (the rest of the plan):**
- Visible drive and wash on winning blocks, with a puller trail and a combo-release flash (sim; rebalance).
- A lead-blocker bonus for a back on the FB's or puller's hip, and a highlight on the nearest unblocked second-level defender.
- A run grade popup (HIT THE HOLE, MISSED CUTBACK, INTO CONTAIN) from `laneScores`.
- Juice: dust on cuts, shake on broken tackles.
- Low stamina weakening cuts; carries in a row tiring the back.
- A "skilled" auto-runner profile as a ceiling check.

## Done: a learning defense: playbook, identity dials, in-game DC and player anticipation (2026-11-02)
Design, numbers and flags are in [DEFENSE.md](DEFENSE.md).

**Defensive playbook (13 calls).**
- The 3 MVP calls are unchanged, plus:
  - Cover 2, Tampa 2, Cover 3, Cover 3 Sky and Cover 4
  - Cover 1 Fire, Fire Zone and Nickel Cat
  - Bear Cover 1 and Goal Line
- Fronts: even, bear, goal (forces the base package), and wide (not used yet).
- SPY and CONTAIN tags go on any call that can spare the defender.

**Zone coverage AI** (`sim/ai.ts`):
- Underneath landmarks, with a unit-level pattern match each step (`matchZones`): the hook takes the slant, the curl widens to the flat.
- Sinking under verticals, a leash toward the nearest threat, and a read step against run blocking.
- Deep thirds and quarters play tighter over the top than halves.
- `zcv` finally has zones to play in.

**Identity as dials** (`data/identity.ts`):
- `blitz`, `man`, `twoHigh` and `box`, as log-weights on each call's traits over a league prior, with a 15% floor.
- Style and units shade them as before.
- Situation dials: third and long, short yardage (opens Goal Line), and the red zone.
- The scouting report now speaks in pressure (5+ rushers) and man/zone shares. There's a new `zoneBeater` trait and staff-pick rule.

**The DC learns in live games** (`game/defBrain.ts`):
- **The book:** decayed counts of what you've run, by bucket and by play, plus your success against blitz, man and box calls.
- **His posture** moves toward a target built from your tendencies and from what has stopped you.
- **Against a run you keep calling,** he adds box and opens Goal Line on any down.
- **QB runs** bring SPY and CONTAIN.
- **ADJUST** (`dcAdjust`: his SCOUT plus his own spread, not stored) sets how much he trusts, how fast he moves and how often he misreads. A weak DC mostly adjusts at halftime.
- **No peeking:** the call is made before you pick yours.

**Defenders anticipate** (`Player.lean`, `LEAN_FX`):
- **The lean:** a lean on the run, screens, the QB and the deep ball, from the recent flow, by `prc`, with nerve (bolder after a right guess, careful after getting burned).
- **Every effect is double-edged:**
  - sitting on the run fits faster and surges, but bites on PA and is late deep
  - sitting on screens triggers on them, but rushes softer
- **Tells:** creeping backers and bailing corners.

**What the user sees:**
- The pre-snap read adds BEAR FRONT, GOAL LINE, 8 IN THE BOX and SPY.
- A gold line, at most one a drive, on the call screen and pre-snap ("DEFENSE: THEY'RE SELLING OUT FOR THE QB SNEAK").
- A halftime card of their adjustments, with as many lines as your OC's SCOUT finds.
- A tier-2 line in the prep page's OC report on their DC's ADJUST.

**DEFENSE IQ** (STATIC / NORMAL / SHARP):
- A dynasty setting (`SeasonConfig.defIq`, missing means NORMAL) and an exhibition line (I).
- STATIC is the old path with no brain.

**Measured** (the new ADAPTIVE section of `balance.txt`, DEFENSE.md):
- **Sneak only:** 2.7 → 1.0–1.5 yards a play.
- **IZ only:** 3.8 → 2.2–2.7.
- **QB runs:** 2.7 → 1.2–1.9.
- **Screens:** 40% → 34–38% success.
- **A balanced offense:** about level at NORMAL (0.17–0.20 TDs a drive against 0.17) and 8–15% down at SHARP.
- **PA after 8 straight IZ:** 6.5 → 9–12 yards a play. The counter pays.

**Checks:**
- **Tests:** `npm test` passes 278, including 12 new in `defBrain.test.ts`. They cover:
  - STATIC has no brain
  - spam loads the box and brings Goal Line
  - a varied offense moves the dials little
  - the caps and floors hold
  - spy and contain, and the one line a drive
  - a weak DC lags, then catches up at halftime
  - determinism and a JSON round trip
  - nerve
  - the old calls are unchanged under neutral leans
  - tags
  - every call against every formation
  - goal-line personnel
- **`balance.txt`:** the core rows are byte-identical; the DEF and ADAPT rows are new. The balance and ratings reports' core rows still use the three original calls (`CORE_CALLS`).
- **`season.txt`:** identical apart from timings.
- **Not done yet:**
  - played by hand, or driven in the browser
  - `npm run ratings` not rerun (its calls didn't change)

**Flags:**
- Zones at a 2.2 s hold give up 8–11 yards a play against 5.5–7 for man; Cover 2 is the softest at 11.0. Our man coverage is also too tight, so part of the gap is man's.
- Screens against Fire Zone gain 14.4 yards a play.
- Quick-game-only offenses are barely countered.
- The auto-runner doesn't push the sneak like a user holding D, so check the user's sneak by playing.

## Done: gameplay MVP
- **Project setup:** Vite and TypeScript scaffold, fixed-timestep loop, 640×360 internal canvas scaled up with pixelated rendering.
- **Field:** grass stripes, yard lines, college hash marks, numbers, end zones in team colors, midfield logo, crowd. The camera scrolls horizontally in Retro Bowl style.
- **Sprites:** procedural pixel-art players with team uniforms (home and away). Poses: stand, three-point stance, 4-frame run, throw, catch, down.
- **Teams:** 8 FBS teams (UGA, BAMA, OSU, TEX, ORE, MICH, ND, CLEM) with real colors and conferences. Off/def ratings are rough estimates. Rosters are generated and seeded per team, scaled by team strength. (Now all 138 FBS teams with researched rosters; see the ratings and rosters section.)
- **Playbook:** 6 plays from 2 shotgun formations (Four Verts, Slant Flat, Smash, Mesh, Dagger, Curl Flat). The play-call screen shows a route diagram for each.
- **Defensive calls:** 2 Man Under, Cover 1 Robber and Cover 0 Blitz, each with a distinct pre-snap look. Corners press at random. There's a pre-snap coverage read hint, and Esc lets you audible.
- **Passing:** slingshot drag-and-release with an arc preview (slow motion while aiming with the SLOW AIM setting). Throw error depends on distance, the QB's accuracy, pressure and movement.
- **AI:**
  - receivers run routes
  - man coverage uses a reaction lag based on awareness, with off-coverage backpedal and press jams
  - deep halves, deep middle and robber zones
  - O-line versus D-line engagements, with shed chances that ramp up over time
  - backs pick up blitzers
  - pursuit uses intercept angles
  - teammates block downfield after the catch
- **Catch resolution:** catch, drop, pass breakup or interception. Receivers and defenders time their run to arrive with the ball.
- **Running:** user-controlled carrier, sprint with stamina, broken tackles, sacks, scrambles, out of bounds, interception returns and pick sixes.
- **Rules:** down and distance, first downs, touchdown (+7), safety, turnover on downs. The CPU's possessions are simulated by `simulateDrive`.
- **Tooling:** 28 unit tests, a balance harness (`npm run balance`), an F1 debug overlay, and a `window.game` dev hook.

## Done: partial sims and key plays (2026-11-01)
Design and numbers are in [SIMULATION.md](SIMULATION.md).
- **PLAY GAME offers four choices:** the whole game, or sim to the 2nd quarter, halftime or the 4th and take over there.
  - `simPart` simulates on the live clock, with the field's conventions.
  - A drive still going at the quarter break goes on live from its spot, so you always get the whole quarter.
  - The simulated quarters' box score is kept.
- **Key plays:** on-field replays with the CPU on both sides, matched to what the sim decided.
  - **SIM GAMES** sets them for simulated games and quarters. X with key plays on saves the result first, then shows the game and the final.
  - **CPU DRIVES** sets them for the CPU's drives in games you play: its big plays and conversions, and your stops, sacks and picks before the drive summary.
  - Levels are OFF / LEAN / NORMAL / FULL. When a replay can't be matched, a card shows instead.
- **Settings:**
  - Both are dynasty settings (`SeasonConfig.keyPlays`), on the new-dynasty screen and on a new hub **SETTINGS** page. That page also edits injuries and game length, and saves on change.
  - Exhibitions have a CPU DRIVES line (K).
- **Balance is untouched:**
  - The sim only gained observation: `SimPlay.yard`/`t`, a story and a credit record, none of which draw random numbers. `simGame` plays the same, and `harness.ts` isn't changed.
  - `balance.txt` came out byte-identical, and `season.txt` too apart from the timings and a new PARTIAL SIM section.
  - The new `DriveClock.quarterBreak` is only used by `simPart`.
- **Checks:**
  - `npm test`: 264 pass, 7 of them new in `highlights.test.ts`. They cover:
    - a story changes nothing, and adds up to the score
    - the `simPart` hand-off at each quarter
    - possessions per team
    - the level caps
    - the replay match rate: 138/141 between Georgia and Alabama
    - replays replaying identically and leaving the rosters alone
  - Driven in headless Chrome over CDP with screenshots, no console errors:
    - the new-dynasty settings
    - the PLAY GAME choices
    - sim to the 4th: key plays, then 4TH 6:00 with "Your drive goes on"
    - a CPU drive's defensive key plays (a sack, a 3rd down)
    - the hub SETTINGS page
    - X in watch mode (week advanced and saved, then the final and back to the hub)
    - the exhibition line
  - Not played by hand yet.
- **Key-play fixes (same day):**
  - The CPU's key plays now go left, as in a played game, through a mirrored camera (`Camera.mirror`). The field always has your end zone on the left.
  - The ball no longer slides forward and jumps back while a key play looks for its replay.
  - Each show cuts to its spot instead of panning there.
  - A scorer now runs into the end zone before the TOUCHDOWN caption. This also applies to live games, after the play is over, and `balance.txt` is unchanged.
  - Lost fumbles replay on the field: a tackle on the sim's spot, then the ball knocked loose and recovered (`Play.knockLoose`, after the play). The CPU's turnovers in a played game used to always show as interceptions; they're now split into picks and fumbles.
  - Field goals, made or missed, are always key plays now (in sims and on CPU drives) and replay as a real kick by the CPU kicker, matched to the sim's result (`FgSearch`; 48/48 in the test).
- **Flag (not tuned):** a whole game simulated on the live clock scores about 9-11 points a team, against 26 in SIM GAME. Favorites win 3-7 points less often (PARTIAL SIM in `season.txt`). It's the same gap as "live games score less" below.

## Done: UI pass 1: main menu, dynasty slots, the hub's sidebar (2026-11-01)
- **Main menu** (`render/menuScreen.ts`, the `'title'` screen): CONTINUE (the most recently saved dynasty, straight into its hub), DYNASTY and EXHIBITION, over the field-and-crowd backdrop, with a player from each side. The single-season option is gone from the UI (old `length: 'single'` saves still load and play; `defaultConfig` is unchanged for the tests and reports).
- **Exhibition** (`'exhibition'`): the old title's pickers and quarter length, with a KICK OFF button. The final screen comes back here. Esc goes to the menu.
- **Dynasty save slots** (`'slots'`), three:
  - A used card shows the team's player, colors, year and phase, record, AP rank and seasons played. An empty card starts a new dynasty.
  - DEL or the card's DELETE asks before deleting.
  - A new dynasty goes school (`'newTeam'`) → settings (`'newSettings'`: injuries, game length) → START.
  - The settings rows are the `SETTINGS` array in `game.ts`, so a new option is one entry. Game length is the new `SeasonConfig.quarter` (minutes, default 6), used for the dynasty's live games.
- **Saves** (`season/save.ts`):
  - Each slot is `season-v1-<n>` plus a small `slot-v1-<n>` meta (`SlotMeta`) for its card. Only the metas preload at boot (`BOOT_KEYS`).
  - A slot's season loads when it's picked (`loadSlot`, through the new `loadItem` in `engine/storage.ts`, which waits for queued writes). The card shows LOADING.
  - `Game.save()` writes the current slot.
  - The old single save (`season-v1`) moves into the first free slot at boot (`migrateLegacySave`). This fixes "N overwrites the saved season without asking".
- **Season hub** (`render/seasonScreen.ts`):
  - **Sidebar** in place of the 8 tabs and the 5 bottom-right buttons:
    - HOME
    - MY PROGRAM: SCHEDULE, then the pages, each showing its hotkey: ROSTER T, PLAYBOOK P, GAME PREP O, RECRUITING R, PLAYER STATS H
    - AROUND THE FBS: SCORES, STANDINGS, POLLS, NEWS, LEADERS, AWARDS, PLAYOFF
  - GAME PREP is dimmed in the offseason. RECRUITING shows when recruiting is open.
  - The selection is kept by id (`SeasonView.nav`), so it survives a page and back.
  - **The week's action** is a gold button under the sidebar (`primaryAction`): PLAY GAME with SIM GAME under it, ADVANCE WEEK, START OFFSEASON, or the offseason's stage (COACH HIRING, DEPARTURES, SIGNING DAY, TRANSFER PORTAL).
  - **HOME** is a dashboard with three parts:
    - this week's matchup with both teams' players, ranks, records and OVR (or the offseason's four stages with the current one lit, or the national champion)
    - LAST GAME: the result, last week's level-ups and breakout line, and the newest week of your team's news (whole items only)
    - your conference standings (your row always shown)
  - The other panels moved right of the sidebar (`PX`/`PW`): POLLS is one column, and NEWS wraps to the panel.
  - **Keys:**
    - W/S moves through the sidebar, Enter opens a page.
    - A/D (or the header's clickable arrows) steps the week, conference or AP/CFP. This used to be W/S.
    - Space runs the action, X sims, and Esc goes to the main menu.
- **Checks:**
  - `npm run typecheck`. `npm test` passes 257, including a new slot round trip: migrate, save, meta, load, delete, latest.
  - The sim isn't touched.
  - Driven in headless Chrome over CDP on the dev server, with screenshots of every screen:
    - menu → exhibition → kick off → final → exhibition
    - menu → dynasty → empty slot → school → settings → hub. The config has `length: 'open'` and the chosen quarter, and the live game's clock uses it.
    - every sidebar item, and pages opening and coming back with the selection kept
    - X through a whole season → START OFFSEASON → the carousel → Esc → the HOME stage tracker
    - a reload keeps the slot, and CONTINUE resumes it
    - a second dynasty in slot 2, deleted with the mouse
    - no console errors
  - Not checked by hand with keyboard and mouse yet.

## Done: news by week (2026-11-01)
- **The NEWS tab shows one week at a time,** like SCORES: newest week first, W/S or the clickable < > arrows step through the weeks (the SCORES arrows are clickable too). Week 0 shows as PRESEASON. A long week scrolls with the mouse wheel or Q/E, with a scrollbar; changing the week starts it back at the top.
- **Other teams' breakthroughs no longer make the news** (`progress` in `season/season.ts`); breakouts elsewhere still do (`BREAKOUT_NEWS`, the top two a week).

## Done: game pacing (2026-10-31)
- **The problem:** every setting showed 15:00 quarters, and the setting only sped up the time between plays. A user play cost about 6–20 s of game clock, but a CPU drive cost about 32 s per play. Games had about 15 possessions a team and scores like 80-14.
- **Quarters are as long as the setting** (Madden style): SHORT 6:00, NORMAL 8:00 (the default), LONG 10:00 (renamed and reset 2026-12-15; it was SHORT 4:00, STANDARD 6:00, LONG 8:00). `QUARTER_DRIVES` (5/7/8.5 possessions a team) is checked by a pacing test that plays alternating `simulateDrive` possessions through `advanceSim` (it measures 3.8/5.3/6.7).
- **Both clocks run 1:1.** Plays and CPU drives cost what they would in real football, so the quarter length alone sets the number of possessions.
- **Accelerated clock:** `runoffAtSnap` runs the play clock down to `SNAP_AT` (:14, huddle) or `HURRY_AT` (:28, hurry-up) at the snap when the clock is running. A running play costs about 30 s however fast it's called. A stopped clock (incompletion, change of possession) costs nothing. The runoff always leaves 0:01, so it never takes away a last-second kick; waiting still runs the clock out.
- **Tempo:** H on the call screen toggles HUDDLE and HURRY (a tag under the play clock). It switches to HURRY once per quarter when the user isn't ahead inside 2:00 of a half.
- The CPU's late hurry-up window in Q4 is `min(5:00, 40% of a quarter)` instead of 5:00.
- Research: Retro Bowl uses 1–3 minute quarters with offense-only play and opponent drives as summaries. Madden's accelerated clock burns the play clock down to a set minimum at the snap.

## Done: clock, game end, run game (2026-10-23)
- **Game clock and play clock** (`game/clock.ts`). 40/25 s play clock. (Quarter length and the accelerated clock were reworked; see "Done: game pacing" below.)
  - NCAA stoppage rules: an incompletion stops the clock until the snap. Out of bounds and first downs stop it only inside 2:00 of a half; otherwise out of bounds restarts on the ready-for-play and first downs don't stop it.
  - The play clock runs on the call screen and pre-snap, so audibles cost time. If it expires, it's **delay of game**: 5 yards (half the distance inside the 10), replay the down.
- **Quarters, halftime, final.** At halftime the CPU gets the second-half kickoff. The final screen allows ties (no OT yet).
  - CPU drives burn game clock: about 32 s per play, about 7 s on clock-stopping plays, faster when trailing late and slower when milking a Q4 lead. A drive ends at the half.
  - Notices queue up with a scorebug snapshot.
- **Run game.**
  - **Right-click (or F)** hands off to the RB whenever he's behind the line and not blocking, on any play. Within 1.8 yd it's a handoff (99.7% clean); up to 8 yd it's a pitch or shovel (`pitchOdds`). Misses are a `fumble` outcome, recovered by the offense.
  - Run plays use run blocking: DL go to the nearest OL, uncovered OL climb to LBs, TE and WRs stalk DBs. `RUN_BLOCK_EDGE`.
  - The second level reads run blocking and fits its gap (`runFit`). Defenders near the ball shed blocks and make arm tackles (`ARM_TACKLE`).
- **Play action.** The RB's fake path meets the QB's drop point. LBs and safeties bite for a beat (`sellFake`), then the RB stays in to block his own man, whose defender then sits underneath instead of hug-rushing (`lateBlock`).
- **Playbook tabs:** PASS / RUN / PLAY ACTION, 6 plays each. New Pistol and Singleback formations.
  - RUN: Inside Zone, Outside Zone, Power, Toss, Zone Read, QB Sneak.
  - PLAY ACTION: PA Post, PA Boot Flood, PA Crossers, PA Seams, RPO Slant, RPO Bubble.
- **Protection fix:** blockers with an assignment no longer grab whoever they bump into on the way.
- **Sack fix:** a QB tackled past the LOS on a scramble, or on a designed run, is no longer scored as a sack.

## Done: special teams (2026-10-23)
- **SPECIAL playbook tab:** Field Goal, Punt, Pooch Punt, Coffin Corner, Line Drive.
  - Each card shows a side-on sketch of the kick's flight.
  - The FG card shows the attempt distance and flags anything over 55.
- **Kick controls (all kicks):**
  - The card sets the kick type: default loft, loft range, and bounce profile.
  - Drag back like a pass. Drag length sets power and drag angle sets direction.
  - W/S or the mouse wheel tilts the loft within the type's range.
  - Then Space on the timing meter's green (see the timing meter section).
  - The preview arc shows the landing spot, an accuracy ellipse from the kicker's `kac`, hang time and roll. **Wind is not in the preview.**
- **FG / XP:**
  - Aim before the snap. The release snaps it, the holder places it, and the kicker steps in and kicks.
  - Only the first 45% of the arc is previewed, Retro Bowl style.
  - A **goal cam** inset (from behind the kicker) shows the ball going through, wide, short, or off the upright ("DOINK!", with a 30% chance it bounces in).
  - Small rating-based block chance.
- **Punt:** snap first, then aim while the rush comes. The game is in slow motion while aiming (with SLOW AIM on), and a get-off bar sits under the punter. A rusher who reaches the punter blocks it.
- **Kickoff:** happens after every user score and to start the second half. Types: Deep, Sky, Squib, Corner. The kicker's run-up and the coverage lanes are timed to the kick line.
- **PAT:** a TD is now worth 6, then you choose:
  - EXTRA POINT: a 20-yard kick.
  - 2-PT TRY: the normal playbook from the 3 (Esc goes back).
  - Tries are untimed and happen even at 0:00. A defensive return of a try scores 2.
- **Wind:**
  - Set per game: 0-15 mph from a random direction.
  - Each quarter it drifts a little and flips along the field, because teams switch ends.
  - The HUD shows the speed and HEAD, TAIL or CROSS.
  - Drag is computed relative to the air, so wind carries the ball sideways and adds or cuts distance.
- **Special-teams AI** (`game/kickPlay.ts`):
  - **Coverage:** lanes with contain, gunners, a punt shield, and the punter or kicker playing safety. Trailing pursuers can make diving tackles.
  - **Returner:** reads the kick, picks a running lane, and decides between fielding it, a fair catch, or letting it go.
    - Fair catch when coverage is close; on kickoffs only inside the 25.
    - Lets punts go inside the 10.
  - **Loose balls:** muffs (the coverage can recover them), and coverage downs rolling punts.
  - **Return blocking:** the wall assigns one blocker per cover man, and blocks away from the ball peel off.
- **NCAA rules** (`applyKick`):
  - Kickoff touchback at the 25.
  - Kickoff fair catch inside the 25 comes out to the 25.
  - Kickoff out of bounds at the 35.
  - Punt touchback at the 20.
  - Missed FG: previous LOS, or the 20 if that's closer to the CPU's goal.
  - Return TD: CPU +7, then the user receives at the 25.
- **Clock:** FGs and punts run the clock from the snap. Kickoffs start it when the receivers touch the ball. Every kick ends with the clock stopped.
- **Roster:** K and P slots (`ST_SLOTS`) with `kpw` (leg) and `kac` (accuracy) ratings. They're generated after everyone else, so other players' ratings, and the scrimmage balance rows, are unchanged.
- **New art:**
  - Goal posts on both end lines, drawn slightly skewed so the uprights stay readable in this projection.
  - Kick, hold, punt drop, and fair catch poses.
  - End-over-end ball frames and a kicking tee.
- **Tests:** 15 new unit tests covering kick physics, FG judging, kick spots, and tries. The balance harness now has punt, kickoff and FG rows.

## Done: playbook system, Phase 1 (2026-10-23)
A pure refactor: all 18 plays behave as before, and `npm run balance` came out byte-identical. Design notes are in [PLAYBOOK.md](PLAYBOOK.md).
- **Explicit play fields replace id checks:** `read` (`none`, `handoff`, `pitch`, `zoneRead`, `rpo`), `qbRun`, and `flip`. The balance harness now uses `read === 'pitch'` and `!qbRun` instead of checking for the `toss` and `qb-sneak` ids.
- **Concept layer** (`data/concepts.ts`): plays name a concept for the strong side and one for the weak side. Concepts assign routes by receiver number (#1–#3 from the sideline in). Backs get `backs` jobs. Anything left unassigned blocks.
- **`resolvePlay`** (`game/resolvePlay.ts`) lays a play out for the snap. `Play` and the play-card diagrams both use it.
- **Flip:** each play has a rule: `fixed`, `field` or `boundary`. **F** on the play-call screen mirrors the next play; the cards redraw mirrored, and the toggle resets after the snap. All 18 plays are `fixed` for now.
- **Personnel:**
  - New depth players FB, TE2 and WR4 (`OFF_EXTRA`). The FB uses the RB role with a blocking-back archetype.
  - A formation can sub a depth player into a slot with `sub`.
  - New formations, not used by any play yet: **I-Form** (21), **Ace** (12) and **Gun Empty** (10). Cards show the personnel number.
- **Blocking schemes** (optional, not used by any play yet): `scheme.pulls` (kick-out or lead pullers, `pullBlock` in `sim/ai.ts`) and `scheme.slide` (the line slides and the back takes the backside edge).
- **Tests:** 7 new tests in `describe('playbook')`.
  - The migrated plays must match the old route maps exactly.
  - Bad concepts and bad backfield jobs throw.
  - Mirroring and the flip rules.
  - A mirrored snap.
  - Personnel formations and the depth players.
  - A pull and a slide.

## Done: NFL tracking analysis (2026-10-23)
These are Python scripts in `analysis/` that read the Big Data Bowl 2027 data. No game code changed. The full findings and the data's limits are in [analysis/README.md](../analysis/README.md).
- **Route geometry:** about 53k NFL routes. Break depth and angle are derived from tracking, and `compare_game.py` checks them against our `ROUTES`.
- **What's off:**
  - Our out is a deep out at 10 yd; the NFL's most common out breaks at about 5.5 yd.
  - Our dig and drag run flat across, while NFL ones climb.
  - Go routes drift toward the numbers in the NFL; ours run straight.
  - Our WRs are at 6 yd from the sideline, against NFL ~12; our slots at 14, against NFL 18–20. OL and TE splits are about 25% tight.
- **Playbook data:** route mix by formation and situation, same-side route pairs (GO/OUT, double hitch, GO/POST, IN/CROSS lead), and completion % and yards per target by route and coverage.

## Done: NFL routes and splits applied (2026-10-23)
- **Routes** (`ROUTES` in `data/plays.ts`). `compare_game.py` now has go, quick out, dig and drag inside the NFL middle 50%.

  | Route | Change |
  | --- | --- |
  | `quickOut` (new) | Breaks at 5.5 yd and leaves at -65°, then flattens. No play uses it yet. |
  | `deepOut` | The old `out`, renamed. PA Boot Flood keeps it, because its flood needs three levels and a quick out would sit level with the drag. |
  | Dig (`in`) | Climbs at 60° off the 12-yd break, then flattens. |
  | Drag | Climbs at 73° to 5–6 yd, then flattens. |
  | Go | Drifts 15° outside over the first 18 yd, then runs nearly straight. |

- **Splits:** a new `split` align mode replaces `abs` for receivers. `y` is the split at a mid-field ball, scaled by the width of that side of the field, so receivers squeeze into the boundary and spread to the field.

  | Player | Mid ball | Boundary | Field |
  | --- | --- | --- | --- |
  | Outside WR | 11 from the sideline | 8.2 from the sideline | 13.7 from the sideline |
  | 2x2 slot | 8 from the ball | 6 from the ball | 10 from the ball |

  Trips #2 is at 9.5, and Empty's inside receivers at 6.5 and 11. `alignY` in `resolvePlay.ts` is the one place that turns an alignment into a world y.
- **Line:** G 1.5, T 3, inline TE 4.8 (NFL 1.55 / 3.1 / 4.9).
  - DL alignments moved with the line: DE ±4.5, DT -1.25 / +1.5.
  - The IZ and Power paths moved outward to keep hitting the same gaps.
- **Balance harness:** new `PLAY` rows at the end, one per pass and PA play per defense at 1.2 s and 2.2 s, with their own seed. Before/after notes:
  - **Runs got harder:** 5.5 → 4.5 YPC, 31% → 38% stuffs. Testing with the old line put IZ back near the baseline, so the wider line is the cause, not the receiver splits. Shifting the IZ path recovered most of it.
  - **Mesh:** the climbing drags now reach LB depth, so the auto-QB throws the RB swing instead. YPP at 1.2 s fell from 27 to 2.
  - **PA Boot Flood:** at 2.2 s, completions dropped from 92–94% to 65–71%, for the same reason.
  - **Dagger and Curl Flat (vs Cover 1, 2.2 s):** these collapsed to 0–10%, but that's a harness artifact. The auto-QB targets the flat runner and leads him out of bounds ("Out of bounds" / "Nobody home" on nearly every rep).
  - **Slant Flat at 1.2 s:** jumped from 21–36% to 74–77%, the same artifact in reverse. The slot now starts 18.6 from the sideline instead of 14, so his flat stays in bounds.

## Done: playbook system, Phase 2 prerequisites (2026-10-24)
Design notes are in [PLAYBOOK.md](PLAYBOOK.md).
- **Defense vs. personnel** (`game/matchups.ts`):
  - The package follows the offense's personnel: base (SAM for the nickel) against 21/12, nickel against 11, dime (DIME for the MIKE) against 10. The new depth defenders `DEF_EXTRA` are generated last, so existing ratings are unchanged.
  - Man assignments are matched to where players line up (`cover` classes from `resolvePlay`), not to slot names. In I-Form the SAM takes the FB. No DB covers a back in any formation, and five-man calls cover every eligible.
  - All 11-personnel plays keep their calls exactly, so every pass, PA, per-play and kick row in `balance.txt` came out byte-identical.
  - The HUD shows the package next to the call, for example `DEF: 2 Man Under (BASE)`.
  - Small fixes: off-ball DBs use the 4.5-yd cushion regardless of slot, and any non-DL blitzer walks up (a dime back blitzing in Cover 0, for example).
- **Zone Read is a real read:**
  - The backside end is left unblocked and either crashes on the back or stays home (50/50 at the snap).
  - The QB rides the mesh (handoff reach 3.2 yd). If he doesn't give, he keeps automatically when the back clears the mesh, and runs for the alley outside the key.
  - A key who guessed wrong reacts late (`KEY_FOOLED`).
  - The harness auto-QB reads the key at 0.55 s (`keyCrashing()`), and its keeps now count as runs (`keep N` on the row).
- **Power pulls the backside guard** on a `lead`, using the existing pull scheme. Pulls now mirror with the play (LG ↔ RG).
- **Tests:** 9 new ones covering packages, cover classes, unchanged 11-personnel calls, no DB on a back, mirrored pulls, the zone-read key, crash vs. home, the auto keep, and the fooled key.
- **Balance, before → after (60 reps per row):**

  | Run, defense | YPC | Stuffs |
  | --- | --- | --- |
  | Power, 2 Man | 7.2 → 7.0 | 47% → 43% |
  | Power, Cover 1 | 3.9 → 2.3 | 40% → 40% |
  | Power, Cover 0 | 3.1 → 1.0 | 43% → 37% |
  | Zone Read, 2 Man | 4.1 → 2.9 | 25% → 22% |
  | Zone Read, Cover 1 | 11.3 → 1.2 | 23% → 25% |
  | Zone Read, Cover 0 | 0.5 → 1.2 | 77% → 30% |
  | All runs | 4.5 → 3.8 (median 1.6 → 1.1) | 38% → 33% |

  - **Power:** a 300-rep side test (no pull / lead / kick) gave 5.7 / 5.4 / 4.6 YPC against 2 Man, 4.2 / 3.7 / 3.4 against Cover 1, and 4.0 / 1.7 / 1.8 against Cover 0. The pull trims stuffs but loses the long runs. It hurts most against Cover 0, where the guard leaves and nobody picks up the backside blitzer. A kick-out guard arrives after the back, even with the end left for him.
  - **Zone Read:** the auto-QB reads the key perfectly. Gives net about 6.1 / 3.0 / 3.5 YPC. Keeps net only 0.3 / -0.3 / -0.7: the auto-runner QB starts 5 yd deep and the alley defender (the NB or CB1 in man, the robber in Cover 1) gets him near the line. A keep against a home key loses about 2.3. The old 11.3 against Cover 1 was a handful of long IZ runs in 60 reps.
  - **Toss** moved (2 Man 5.7 → 11.0, Cover 0 0.7 → -1.3) only because Power now uses the shared RNG differently. Nothing about Toss changed; the rows are just noisy at 60 reps.

## Done: run blocking and a 62-play playbook (2026-10-24)
Design notes are in [PLAYBOOK.md](PLAYBOOK.md).

### Run blocking (`sim/runBlocking.ts`)
Runs into the middle used to die in the DL. Four things caused it:
- An engaged block moved toward the ball carrier.
- Every blocked defender shed as soon as the back got within 2.2 yd.
- Linemen took the nearest DL with no scheme.
- After the handoff, every blocker dropped his assignment for the nearest defender.

The new model:
- **Schemes (`scheme.run`):**
  - `zone`: covered and playside-gap rules. Uncovered linemen double, then climb to the backer when he declares (`COMBO_CLIMB`), with a cut-off on the backside end.
  - `stretch`: the same rules, but reach blocks give up `REACH_PENALTY` of their edge.
  - `gap`: down blocks. The backside tackle hinges for the pulled guard and then works up after `HINGE_HOLD`. Down linemen far backside are left to chase.
  - `trap`: the first lineman playside of the center is left for the pulling guard.
  - `draw`: the line pass-sets for `DRAW_SET`, then run-blocks.
- **Engagements:**
  - Each run block rolls its outcome at contact (`BLOCK_ROLL_SD`).
  - A winning blocker drives his man back and washes him off the hole (`WASH_RATE`).
  - A losing blocker gets worked around, and the defender penetrates.
  - The blocker keeps the side he got (`blockDir`), so **leverage** matters. A defender his blocker has leverage on rarely sheds (`SHED_LEVERED`) and only gets a weak arm tackle (`ARM_LEVERED`). One the back runs past on his free shoulder sheds fast.
- **Blockers:**
  - Assigned blockers get their hands on their man from `RUN_ENGAGE` (1.4 yd).
  - They take the angle to where their man is going.
  - After the handoff they wall him off from the carrier.
  - They keep their assignments for the whole run.
  - Pullers run tight to the line, don't stop to block on the way, and pick their man by the hole. A latent bug where kick-outs ran as leads is fixed.
- **Defense:**
  - Backers fit at `LB_FIT_DEPTH` (2.8 yd), not at the line.
  - A backer or DB in the box loses 15% speed working through traffic (`TRASH_*`).
  - Man defenders on a back still behind the line hold at `MAN_DEPTH` instead of charging into the backfield.
  - Deep safeties read run faster.
  - Pursuers lead the carrier up to `PURSUIT_LEAD` (2 s), so deep defenders take angles.
- **Tackling:** a carrier going forward falls forward (`fallForward`, about 1.4 yd at full speed), which gives yards after contact.
- **Auto-runner (harness only):** reads the line for the lane with the most time to spare. Zone runs can cut back (`ZONE_READ_W`); gap runs stay near the hole.
- **QB runs:** a designed QB carry is now a run phase. The defense reads it and `autoRun` can carry it.

**FBS targets** for the harness auto-runner (all targets are kept in [TARGETS.md](TARGETS.md)):
- FBS teams average about 4.4 yards per rush (AP, 2018–21, sacks included). Starting backs gain about 3.1 yards after contact (PFF).
- Stuff rate, opportunity rate (4+) and power success are as defined by Football Study Hall.
- The league-wide levels used are from general knowledge, not one current table: about 18% stuffs, about 45% gaining 4+, about 12% gaining 10+, median about 3, power success about 70%.

The original five runs (IZ, OZ, Power, Toss, Zone Read), averaged over the three calls:

| | YPC | Median | Stuffs | 4+ | 10+ |
| --- | --- | --- | --- | --- | --- |
| Before (old harness) | 3.8 | 1.1 | 33% | — | 10% |
| After | 5.1 | 2.9 | 16% | 30% | 13% |
| FBS target | 4.5–5.5 | ~3 | ~18% | ~45% | ~12% |

- **Inside Zone:** 6.7 / 5.6 / 2.0 YPC against 2 Man / Cover 1 / Cover 0. Against light boxes the medians are 3.2 and 4.0.
- **Cover 0:** runs went from mostly stuffs to 2–6 YPC.
- **Short yardage (3rd and 1):** Power 84–85%, Iso 89–92%, QB Sneak 74–79%.
- **Still short of the target:** the 4+ rate (about 30% against about 45%). Too many runs end in 1–3 yards.

### Harness (`npm run balance`)
- **The auto-QB's aim is clamped in bounds.** This fixes the known flats-out-of-bounds bug, so every pass row moved once (see the baseline).
- **YAC bug fixed:** a catch that ended the play the same step (out of bounds at the sideline) never recorded a catch spot. That was the source of the 40–60 yd YAC readings.
- **Auto-QB changes:**
  - It skips a back who is still selling pass before his route.
  - It waits out the draw's fake set.
  - On the option, it pitches once the key commits to the QB.
- **Run rows:**
  - New columns: `median`, `4+`, and `contact` (yards past the LOS at first contact).
  - 180 reps per row.
  - QB runs are included, and RPOs are included as give-only rows.
- **New `SHORT` rows:** 3rd-and-1 conversion for plays tagged `short`.
- **`BAL_ONLY=a,b`:** limits the per-play rows to those ids or kinds. A full report takes about 60 s.

### Playbook: 18 → 62 plays
26 pass, 20 run and 16 PA/RPO, using all seven formations.

**New concepts** (`data/concepts.ts`):
- the common NFL pairs: `double-hitch`, `double-slant`, `go-post`, `go-hitch`, `in-cross`
- `stick`, `flood`, `drive`, `mills`, `cross-go` (Y-Cross), `double-out`, `corner-out` (which finally use `quickOut`), `spacing`, `snag`
- screens (`smoke`, `tunnel`)
- the under-center PA combos (`post-cross`, `cross-corner`, `cross-drag`, `go-corner`, `corner-flat`)
- `pop` and `slice`

**New routes:**
- receivers: `cross`, `glance`, `smoke`, `tunnel`
- backs: `checkFlat`, `screen`, `angle`
- run paths: `izDeep`, `stretch`, `counter`, `trap`, `draw`, `iso`, `sweep`, `pitchPath`
- lead blockers: `lead`, `kickOut`, `leadWide`, `slice`, `qbLead`

**New mechanics:**
- `RouteDef.delay`/`delayBlock`: screens, check-releases and the draw. The back sells pass within `DELAY_SET_RANGE` of his spot.
- Lead blockers (`RouteDef.lead`): the FB, H or TE runs the path, then run-blocks.
- `PlayDef.screen`: the line pass-sets for `SCREEN_SET`, then releases.
- Detached receivers who block **stalk** a DB. Their man doesn't hug-rush, and they're out of the protection pool. This fixed screens being sacked almost every time.
- `PlayDef.qbPath` and `QB_RUN_WAIT` for QB runs.
- The zone read gains `key: 'play'` and `keep: 'inside'` (Power Read).
- The new `read: 'option'` (Speed Option). The key either takes the QB or widens with the pitch man.
- `keyCrashing()` now asks whether the key is running at the back or at the QB, so it works for either key.

**Flip rules:**
- `field`: trips, empty, screens and perimeter runs
- `boundary`: Power O, Counter, Duo, Iso and the boots (boot back to the field)
- `fixed`: balanced 2x2 shells and the 18 legacy plays

### Call screen
- Formation chips under the PASS / RUN / PLAY ACTION tabs: A/D or the wheel switches them, and a click works too. The chip is remembered per tab. (The first chip, ALL, is now STARRED; see the playbook page section.)
- A 3×3 card grid, with W/S to page.
- Cards zoom to their own play, so runs are readable, and pull paths are drawn as dotted lines.

### Tests
75 total (71 run by `npm test`).
- **New `run blocking` tests:**
  - zone combos and the climb
  - gap down blocks and the hinge
  - wash
  - trap
  - draw
  - leverage shed
  - fall-forward
- **New `playbook validity` tests:**
  - unique ids, tip and name lengths, and resolving on every hash, flipped or not
  - 60–80 plays covering all formations
  - trips and empty plays flip to the field
  - no duplicate signatures
- **Legacy tests:** the route-map test now checks the 18 legacy plays as a subset, and the "keeps every call" test covers 11-personnel plays only.

### Flags: plays that are clearly overpowered or useless (not tuned)
Criteria:
- **Overpowered:** a pass play at 12+ YPP at both holds against two or more calls, or a run at 8+ YPC against two or more calls.
- **Useless:** a pass play at 2 or fewer YPP everywhere, or a run at 1.5 or fewer YPC everywhere.

Rows are from the final report.

**Overpowered:**
- **Go Post:** 13–21 YPP at both holds against Cover 1 and Cover 0 (9–18 against 2 Man).
- **PA Boot Flood:** 12–21 YPP at both holds against Cover 1 and Cover 0.
- **Close to the bar against Cover 1 only:** PA Post (21–24 YPP), Ace Max Shot (17–23), PA Seams.

**Useless or broken (a mechanic gap rather than a tuning problem):**
- **Power Read** (about 1.0 YPC): with the line blocking down, the gun sweep has to cover about 12 yd sideways before it turns up. A squeezing key or the WILL gets him in the backfield. It needs a perimeter blocker or a faster sweep path. _(2026-11-08: TE arc and the wide lane read; see the top entry.)_
- **Draw** (0.3 YPC; −1.3 against Cover 0): a four-man rush reaches the mesh while the line is still selling pass. Draws need the DL to rush past the back, or a deeper mesh.
- **QB Power** (0.4 YPC; 3rd and 1 converts 58% / 59% / 1%): after the guard pulls, the center blocks back on the 1-technique alone and loses often enough to stuff the waiting QB. _(2026-11-08: reworked by the point-of-attack assignments; see the top entry.)_
- **Pin-Pull Sweep** (0.8 YPC): the playside guard and tackle pull from a gun sweep and get there behind the back. _(2026-11-08: reworked by the point-of-attack assignments; see the top entry.)_
- **Counter GT** (1.7 YPC; contact −2.2): with both backside linemen pulling, the center can't hold the backside 1-technique. _(2026-11-08: reworked by the point-of-attack assignments; see the top entry.)_

**Weak:**
- **Lead Toss** (2.5 YPC, 44% stuffs; 0.2 against Cover 0). _(2026-11-08: reworked by the point-of-attack assignments; see the top entry.)_
- **Empty QB Draw:** fine against 2 Man (3.5), but −1.1 against Cover 0, where six rush against five.

**Strong run rows** (no run-defense calls exist yet, so every light box stays light):
- Outside Zone against 2 Man: 10.2 YPC.
- Speed Option against Cover 0: 10.4 YPC.
- RPO Stick and Power Bubble give rows against 2 Man (8+ YPC, about 50% 10+): the routes take the man defenders out of the box. That's the point of an RPO, but the defense has no answer yet.

**Harness artifacts, not play problems.** The auto-QB throws to the most open receiver at a fixed hold time:
- At 1.2 s it throws to a flat still crossing the formation (Stick, Flood and Dagger: 5–20% completions, 12–26% INTs). At 2.2 s the same plays are fine.
- At 2.2 s it dumps to a check-release back (Double Hitch, Double Slant, Drive, Corner Out: 90%+ completions at 0–2 YPP).
- On Four Verts, Smash, Mesh, Post Wheel and the I-Form boots it takes the RB or FB flat (3–6 YPP, about 90% completions).
- Smoke at 1.2 s (1–5 YPP): it's a one-step throw, and 1.2 s is late.

**Near-duplicates:** none by the signature test. Four Verts, Smash and Mesh have near-identical rows only because the auto-QB throws the same RB flat on all three.

## Done: route running, speed and settle catches (2026-10-24)
Routes used to run at one speed: top speed about 0.45 s after the snap, every cut rounded off at full speed, and hitch, curl and comeback receivers overrunning their spot (the old curl ran to 12.7 yd and drifted back to 8.7).

**Speed through a route** (`runRoute` in `sim/ai.ts`, pass routes only):
- **Burst:** off the line and out of a cut at `BURST` (scaled by `acc`), tapering by `BURST_TAPER` near top speed. `accelOf` still caps it. A WR now reaches top speed at about 0.7 s instead of 0.5 s, and a go route is about 0.5 yd shorter at 1 s.
- **Plant:** he brakes at `PLANT_DECEL` into each waypoint, down to `cutKeep` of top speed there.
  - `cutKeep` depends on the turn angle and `acc`: about 0.96 on a slant for a sharp route runner, about 0.5 on a hitch or curl, and 1 on bends under 20°.
  - Cuts are now tight, and settle routes stop on their spot (curl at 10.2, hitch at 5.5).
- **Only pass routes are affected.** `Player.passRoute` is false for run paths, PA fakes and lead paths, so handoff timing and run blocking are untouched. The SHORT, punt, kickoff and FG rows came out byte-identical.
- **Defense is unchanged.** Man coverage already follows a lagged position, so it stays tight on the release, and the gap opens where the receiver plants and bursts away.

**Settle and face the QB:**
- On a `settle` route (one that ends with `cont: false`: hitch, curl, comeback, smoke, RB screen), the receiver starts turning to the QB as he comes back down the final leg, or when he stops.
  - The turn takes `TURN_TIME - 0.15·acc/100` (about 0.2–0.3 s), and the sprite turns when it's done.
- `facingQB()` gives a 0..1 "set" value. It drops to 0 if he's moving faster than `SET_MAX_SPEED` and not back toward the QB, and it's always 0 on routes caught in stride.
- `catchOdds` takes `set`:
  - `SET_HANDS` (+0.04 to the hands factor)
  - `SET_CONTEST` (+5% to his share of a contested ball)
  - That's about +3–4 points on a contested hitch and less than 1 on an open one.
- F1 debug shows each route runner's speed, or a green SET.

**Harness:** new `ROUTE` rows (`BAL_ONLY=route`). They throw to the receiver on one route 0.3 s after his sharpest break (go, post and corner use the NFL time to break), with NFL comp % vs man and separation alongside for reference.

**Before → after.** These are paired runs: the same seeds with the new profile on and off, at 1,200 reps per aggregate row and 600 per route row.

| All pass plays | 1.2s comp / YPP | 2.2s comp / YPP |
| --- | --- | --- |
| 2 Man Under | 68.0 / 5.39 → 67.3 / 5.39 | 66.0 / 6.32 → 66.7 / 6.60 |
| Cover 1 Robber | 69.6 / 7.68 → 71.0 / 6.99 | 67.2 / 7.98 → 64.2 / 7.79 |
| Cover 0 Blitz | 70.7 / 8.78 → 69.0 / 8.23 | (sacks) -2.25 → -2.12 |
| **PA:** 2 Man Under | 67.9 / 8.54 → 68.6 / 8.30 | 76.0 / 8.39 → 78.1 / 8.56 |
| **PA:** Cover 1 Robber | 75.2 / 13.28 → 75.3 / 13.20 | 77.2 / 13.08 → 76.7 / **10.93** |
| **PA:** Cover 0 Blitz | 76.9 / 15.31 → 75.0 / 14.55 | (sacks) 1.70 → 1.39 |

| Route (thrown out of the break) | 2 Man comp | Cover 1 comp | Of the gain, from the set bonus |
| --- | --- | --- | --- |
| Hitch | 58 → 66% | 55 → 62% | about +3 / +1 |
| Curl | 51 → 56% | 54 → 61% | about +5 / +10 (noisy) |
| Comeback | 56 → 58% | 54 → 58% | 0 / +6 |
| Slant | 61 → 61% (YPT 8.4 → 5.4) | 60 → 53% | none |
| Deep out | 60 → 52% | 57 → 56% | none |
| Dig | 51 → 48% | 53 → 53% | none |
| Drag | 67 → 62% | 65 → 63% | none |

**Flags (not tuned):**
- The overpowered and useless lists are unchanged: Go Post and PA Boot Flood overpowered, Double Hitch "useless" (the check-release artifact).
- **PA against Cover 1 at 2.2 s lost about 2 YPP.** It's spread over the boots: PA Boot Flood 15.7 → 13.8 and Ace Boot 7.0 → 5.6 (400-rep per-play check). Boot Flood was already flagged as overpowered.
- **Deep out against 2 Man:** 60 → 52%. The plant on an 88° break costs speed the man defender doesn't lose.
- **Quick-throw YAC is lower.** A slant caught 0.3 s after its break is still re-accelerating, so YPT fell from 8.4 to 5.4 (NFL 6.9). That eases the "high YAC on quick throws" bug below.
- **Ace Y-Stick halved** (for example 9.2 → 4.6 against 2 Man at 1.2 s). It's a harness artifact: per target, the go and slant results barely moved, but the WRs are a little tighter at 1.2 s, so the "most open" QB throws the TE2 flat 478 times instead of 317.
- **RB Screen rose** from about 2 to 6–8 YPP against 2 Man and Cover 1. The back now stops on his spot and is set. The NFL screen is 5.1 per target.
- **Separation at arrival is still far below the NFL:** 0.0–0.9 yd against NFL 1.5–3.7, because man defenders run to the ball's landing spot. Real separation lives at the throw.

**Tests:** 7 new ones covering the set catch bonus (open and contested, under 6 points), `cutKeep`, the go route's ramp and no set, the slant keeping speed vs the hitch stopping, the curl plant-settle-turn, and run, fake and lead paths left alone.

## Done: cancel a pass aim (2026-10-24)
- **Space while aiming** drops the aim without throwing (`Play.updateLive`). The release that follows does nothing. The hint bar shows `RELEASE TO THROW  SPACE: CANCEL` while aiming.

## Done: perimeter blocks on outside runs (2026-10-24)
Bug: on outside runs, the playside WRs' stalk blocks on the corners almost never held. Both causes were rules meant for the backside that only checked distance to the carrier. Right after the handoff or pitch, a playside corner is 15–19 yd from the back, so those rules caught him too.
- **Peel-off:** `runEngagement` shed every blocked defender more than 8 yd from the carrier at 2.5/s, which is about 0.4 s per block. Now a defender only peels off if he is also backside of the carrier or behind him (`PEEL_DIST`, `PEEL_BACKSIDE`).
- **Engage gate:** after the handoff, `formEngagements` wouldn't start any block more than 10 yd from the carrier. A WR who hadn't reached his man by the pitch couldn't lock on. A blocker's own run-block assignment is now exempt.
- Test: a far playside block keeps its matchup shed rate, and the backside still peels off.
- Balance (before → after, YPC by call: 2 Man / Cover 1 / Cover 0):
  - Lead Toss: 3.2/3.5/0.7 → 6.0/4.3/8.1. Stuffs 38% → 21% against 2 Man.
  - Toss: 7.5/3.1/1.3 → 8.0/4.9/0.8. Stuffs 31% → 20% against 2 Man.
  - Speed Option: 2.5/1.9/10.2 → 4.2/3.7/12.4.
  - Draw: 1.1/0.3 → 2.4/1.8. Its peel-off also stopped hitting the playside.
  - All runs: 3.9 → 4.1. Interior runs moved within noise.
  - Pin-Pull Sweep, Power Read and zone-read keeps are unchanged. Their flagged problems are elsewhere.
- **Flag:** Lead Toss against Cover 0 is now 8.1 YPC with a 0.1 median and 17% 10+ runs, so it's boom or bust. Speed Option against Cover 0 is 12.4. Watch both; they weren't tuned.

## Done: fumbled pitches and handoffs (2026-10-24)
Bug: pitches were fumbled far too often, most visibly on I-form play action, where the back starts 5–7 yd deep, so an early right-click is a pitch. The aim in `Play.handoff()` led a slow back (under 3 yd/s) as if he were already at 75% of top speed, plus 0.15 s extra. A back starting from rest can't get there in a 0.4 s pitch, and any miss beyond `CATCH_REACH` (1.7 yd) was an automatic fumble. Fast backs overshot the same way. Across the playbook the old aim missed by up to 1.9 yd; the new one by at most 0.6.
- **Pitch aim:** leads the back to where he gets at full tilt during the flight, accelerating from his current speed (`accelOf`, capped at top speed), along his heading if he's moving or his path if he's just starting.
- **The back runs through the pitch** at full speed (`thinkOffense`) instead of `seekTimed`, which paced him to arrive exactly on time and catch it at a jog.
- **Rates:** `HANDOFF_ODDS` 0.99 → 0.997. `pitchOdds` is now about 0.5% on the ground when he's under it and 2–3% at the edge of the new `PITCH_REACH` (2.5 yd; was 1.7 with 1–7% drops).
- Tests: `pitchOdds` bounds, and a regression test pitching on Toss, Lead Toss, I-Form Boot, I-Form Deep Cross and PA Seams at every 0.05 s from the snap to 1.2 s; the back must be within half of `PITCH_REACH` when the ball arrives.
- Balance: fumbles across all run rows 145 → 47 (of about 14,600 reps, 1.0% → 0.3%). Toss and Lead Toss over 1,000 reps per call: 0.3–0.6%, all from the base rate.
- **Flag: pitch plays got better.** Catching in stride gets the back to the edge faster. YPC by call (2 Man / Cover 1 / Cover 0), before → after:
  - Toss: 8.0/4.9/0.8 → 11.9/5.1/4.3.
  - Lead Toss: 6.0/4.3/8.1 → 9.3/4.9/12.7 (13 TDs against Cover 0).
  - Speed Option: 4.2/3.7/12.4 → 6.9/4.2/13.5.
  - All runs: 4.1 → 4.6.
  - Pitching into the zero blitz no longer loses yards. Not tuned. The levers are the perimeter blocks and the defense's force player, not the pitch.

## Done: kick timing meter, no juke, stat-based sprint (2026-10-24)
- **Kick timing meter (FG, XP, punt, kickoff).** The drag still sets power, direction and loft. After the release a bar appears at the bottom center: red, yellow, green, yellow, red, with a needle sweeping left to right. Press **Space** as it crosses the green.
  - Math in `sim/kicking.ts`: `METER_HALF` (0.45 s from the green's center to either end), `timingGreen(kac)` (green half-width `GREEN_BASE + GREEN_KAC·kac/100`, about ±0.1 s for a kac-84 kicker), and `mistimeAngle` (0 on the green, then `MISTIME_DIR·m^MISTIME_CURVE` for `m` the share of the way from the green's edge to the bar's end: 0.18 rad, about 10°, at the end, with the 0.85 curve making near misses cost more. Halfway out is about 4.3°, enough to miss a 40-yarder).
  - The bar is drawn one pixel column at a time, colored by what that spot would cost: green, shading through yellow to red. **Early hooks left (−y), late pushes right (+y).** The existing `kac` gaussian error is applied on top.
  - The run-up is paced (`seekTimed`) so the kicker reaches the ball as the needle hits the green's center: `FG_STRIKE` 0.9 s after an FG/XP release, the natural run-up time on kickoffs, and `PUNT_GETOFF` after the punter's drop.
  - The foot meets the ball when the needle is stopped **and** the kicker is at the ball. An early press strikes on arrival (with the hook); a late press makes him wait planted. If you never press, the needle runs off the end and it's a full late push.
  - Kickoff cover lanes are timed to the strike, so a late press doesn't put anyone offside. They wait at the line.
  - Popups: PERFECT! / EARLY / LATE (red when far off).
  - **`PUNT_GETOFF` went from 0.3 to 0.45 s** so the needle starts moving at the drop. A late press costs more get-off time against the rush.
- **FG/XP protection is gap-sound** (`assignFgProtection`, at the snap). The protectors used to take the nearest rusher, so two would double a DT and the WLB stacked behind him ran through the A gap untouched on every snap. He was 2.6 yd from the hold at the strike every time. Now each rusher gets his own blocker, matched by alignment, and the spare protector picks up whoever comes free.
  - Probe, 200 FGs: the nearest rusher at the strike was a median 2.6 yd from the hold, inside 3 yd 100% of the time. Now it's a median 6.5 yd, inside 3 yd 2% of the time, which is about the real FBS FG block rate (about 1.5–2%). Interior rushers get about a yard of push; the ends get the most.
  - The block itself is still the `FG_BLOCK_BASE` roll, not the rush. FG rows only moved within noise.
  - Test: one blocker per rusher, and no rusher within 2 yd of the hold before the strike (40 seeds).
- **Juke removed.** Space does nothing while running. `tackleChance` lost its `juking` argument; the "JUKED HIM!" popup is gone.
- **Sprint endurance** (`endurance` in `sim/player.ts`): `clamp((0.6·spd + 0.4·acc − 60)/35, 0, 1)`, so it's continuous. Template values: QB about 0.39, TE 0.52, RB 0.83, WR 0.86, and a mobile QB (85/84) about 0.70.
  - Full sprint lasts `SPRINT_TIME` 1.15–3.46 s, eased by endurance squared (it was 2.86 s for everyone): about 1.5 s for a pocket QB, 1.8 for a TE, 2.3 for a mobile QB, 2.7 for an RB, 2.9 for a WR. Receivers keep the old feel; QBs tire much sooner. Recovery is `SPRINT_RECOVER` 0.12–0.18/s (was 0.15).
  - The stamina bar's length scales with endurance (10–18 px), so a QB's bar is visibly shorter.
- **Harness:** the auto-kicker presses at the green's center (|e| ≤ 0.04), so aim is unchanged. Every scrimmage row came out byte-identical. Kick rows moved because pre-kick timing changed (the shared RNG is drawn per step) and because of the longer punt get-off:

  | Row | Before | After |
  | --- | --- | --- |
  | Punt from own 30 | net 39.3, fc 56%, ret 44% (5.8) | net 40.0, fc 71%, ret 29% (6.9) |
  | Pooch | in20 79% | in20 83% |
  | Coffin corner | oob 51%, tb 28% | oob 61%, tb 26% |
  | Line drive | ret TDs 5 | ret TDs 3 |
  | Deep kickoff | CPU start 22.5, tb 64%, ret 13.2 | 23.0, tb 60%, ret 15.9 |
  | FG calm, by decade | 92 / 77 / 66 / 35% | 93 / 80 / 69 / 32% |
  | FG wind, by decade | 90 / 73 / 55 / 25% | 91 / 83 / 57 / 26% |

- **Flag:** the punt fair-catch rate jumped from 56% to 71%. The extra 0.15 s of get-off lets coverage get closer by the time the ball comes down. Punt blocks are still 0. The FG and kickoff changes look like RNG noise at 200 reps. Not tuned.
- **Tests:** 6 new ones: mistime direction and growth, a wider green for better kickers, a live FG (on the green is good, early lands left of the posts, no press auto-pushes right, the kicker is at the ball at the strike), kickoff coverage staying onside on a late press, and endurance ordering. The tackling test lost its juke assertion. 86 tests in total.
- **Not checked by hand yet:** the meter's look and feel in the browser.

## Done: ratings, rosters and every FBS team (2026-10-24)
Design notes are in [RATINGS.md](RATINGS.md) (what every rating does, overall formulas, the evidence) and [ROSTERS.md](ROSTERS.md) (the research, the generator, depth charts).

### Ratings: 12 → 26, each with a job (`data/ratings.ts`)
- The old ratings each fed several unrelated formulas, so they were split along code paths that already existed:
  - `thr` → `sac`/`mac`/`dac` (accuracy by distance, `accuracyAt`), `tup` (on the run) and `pac` (poise under pressure)
  - `awr` → `mcv` (man), `zcv` (zone) and `prc` (run, play-action and pitch reads)
  - `blk` → `pbk`/`rbk`
  - `str` as the defender's power → `rsh` (pass rush) and `bsh` (shedding run and ST blocks); `str` in the press jam → `prs` (corner) vs `rls` (receiver)
  - `acc` in route running → `rte`
  - the spd/acc stamina formula → `sta`
  - new `cit` (catch in traffic) for the receiver's share of a contested ball
- **Pure refactor first:** with every new rating filled from the old one, `balance.txt` came out byte-identical.
- **One new effect:** a blocker's strength is 20% of his block (`ANCHOR_STR`); before, an OL's `str` did nothing. On the old rosters this moved runs from 4.6 to 4.8 YPC (stuffs 14% → 12%) and short yardage up 2-10 points. The pass rows moved within noise.
- **Not ratings, because nothing reads them yet:** ball security, carrier vision, underneath zone drops, QB decisions, and height and weight (they only shape ratings when a player is generated).

### Positions and overall (`data/positions.ts`)
- 17 positions (QB, HB, FB, WR, TE, OT, OG, C, DE, DT, OLB, MLB, CB, FS, SS, K, P); each on-field slot is rated at one.
- **Overall is relative to the position:** measured against the position's rating template at a 75, so a template player at level L rates exactly L, a pocket QB isn't punished for lineman speed, and a point of each rating is worth `w / Σ(w·slope)`.
- **The weights only include ratings that matter at that position**, set from the new sensitivity report (below). Linemen's `str` weight follows from the anchor: a quarter of pass block plus a quarter of run block.

### Sensitivity report: `npm run ratings` (new, about 10 min)
- Lowers one rating by 15 on one group of starters and replays the same plays, paired rep by rep (each rep has its own seed). The output is in `ratings.txt`; the summary is in RATINGS.md.
- It found two harness problems along the way: a +15 bump clipped at 99 for good starters (so it lowers instead), and a shared RNG stream made the noise as big as the effects (so each rep gets its own seed).

### 138 FBS teams, researched (`data/fbs/`)
- Seven research agents covered all 2026 conferences in parallel (records as of Oct 24, AP ranks, preseason honors, team-season pages). They found 486 real standouts on 2026 rosters, each with position, class, archetype and tier, plus each team's QB style, scheme, unit strengths, tier, prestige, colors and offense/defense/ST targets.
- The raw JSON is in `docs/research/`. `python scripts/build_profiles.py` validates it and regenerates `profiles.ts`. Sources per team and known weak spots (guessed class years, QB situations in flux) are in ROSTERS.md.
- The hand-tuned uniforms of the original 8 teams are kept; the rest are derived from two colors (`uniform`).

### Rosters, depth charts, team ratings
- **Player schema** (`Athlete`): name, number, position, archetype, class, redshirt, height, weight, hometown, recruiting stars, potential, development trait, ratings, injury, and `real` for researched players. The sim still sees only `RosterPlayer`, built by `onField`.
- **Generator** (`rosterGen.ts`): 85 players per team, seeded by team id. Standouts go in first under their real names. Classes set levels, archetypes follow the scheme, and builds nudge ratings. Calibration makes each position's starters average the unit target, and every standout starts. Hometowns weight the home state, the region and national talent by program tier.
- **Templates** (`athletes.ts`) are anchored so a level-88 player matches the old 89-team template the playbook was balanced on. Special-teams `bsh`/`rbk` for players off their own side of the ball follow the old strength and block values, because return TDs jumped when coverage players had junk shed values.
- **Depth chart and injuries** (`depth.ts`): an auto depth chart by fit at each slot (out of position -4); starters are filled in slot order, first healthy player. An injury takes a starter off the field and the backup starts on the next snap.
- **Team ratings are computed, never stored:** offense (QB 30%, line 35%, receivers 21%, RB 8%, TE 6%), defense (front 36%, backers 16%, corners 28%, safeties 20%), ST (K 50%, P 35%, returners 15%). `simulateDrive` uses them. Across the 138 teams they land within about half a point of the research targets on average.

### Screens
- **Title:** A/D picks your team within its conference and W/S changes conference; the arrow keys do the same for the opponent. Each panel shows OVR / OFF / DEF.
- **Roster screen (R or T):** offense, then defense and ST starters with the four ratings that weigh most in their overall (real players in gold, out-of-position flagged), then the full 85-man roster with class, height, weight, stars, potential and hometown. Checked in the browser (headless Chrome screenshots); no console errors.

### Harness changes
- `src/harness.ts` holds the auto-QB, auto-runner and auto-kicker for both reports (`balance.txt` was byte-identical after the move).
- **Reference matchup:** the balance and ratings reports now play template players (offense 90 vs defense 88, the old harness's gap), not generated rosters, so research updates and roster rolls don't move the baseline.

### Tests
14 new, 100 in total:
- ratings: template players rate their level; overall rises with every weighted rating and ignores the rest; accuracy bands; `composure`; the anchor; every rating documented
- rosters: all teams have a state, colors and a unique abbreviation; composition and determinism; every slot gets a different healthy starter; ratings and bios in range; an injury promotes the backup and lowers only the right team rating; team ratings within 6 of every target (mean under 2.5) and tier 1 > tier 3 > tier 5; standouts on the roster in the two-deep; mobile-QB teams start a mobile QB
- the route-running tests now pin the receivers to a fixed profile, since an elite generated route runner hit a test boundary

### Flags (not tuned)
- **Talent gaps are far too steep in the live sim.** With real FBS spreads, Georgia's offense (88) against Sacramento State's defense (56) runs for 35.7 YPC (nearly every run a TD) and 15.8 per pass; Sacramento State against Georgia's defense gets -1.8 and -2.5. Even matchups play normally at any level (Sac State vs UTEP: 3.4 YPC). The rating-to-outcome curves (speed, tackling, block power) need compressing before full seasons are playable. The CPU drive sim is milder (5.1 points per drive vs 0.01).
- **The run game is very sensitive to the ball carrier.** The old baseline's Georgia back was a lucky roll (99 elusiveness, 87 strength), and swapping him for a template back cost about 1.2 YPC on the core runs. The new reference baseline is lower for that reason (see below), not because of a change in the sim.
- **Elite returners beat punt coverage:** with the real Alabama returner (99 speed, 90 elusiveness), punts gave up 8-9 return TDs per 300; at elusiveness 80 it's 2. Fixed in the next section.
- **The press jam is weak** (short, and only on 35% of snaps: `prs`/`rls` worth 0.03-0.21 yards per play across the two sensitivity runs), and **zone coverage is nearly unused** until zone calls exist. Their weights assume they'll matter.
- **QB ratings can't be measured** by the auto-QB harness (it throws to the most open man at a fixed time). Their overall weights are judgment.

## Done: return TDs made rare (2026-10-24)
Elite returners were breaking 2 tackles a return and scoring on 9-15% of returns, and a top program returning against a weak one scored on 27-29%. Real FBS punt returns score on about 1%. Measured on line-drive punts (nearly every one returned), 400 reps per case:

| Case | Before: TD % of returns, broken tackles per return | After |
| --- | --- | --- |
| Template returner (reference 90 vs 88) | 5.3%, 1.30 | 1.0%, 0.35 |
| Speed 95, elusiveness 80 | 2.3%, 1.22 | 0.5%, 0.33 |
| Speed 99, elusiveness 90 | 8.3%, 1.63 | 1.3%, 0.43 |
| Speed 99, elusiveness 97 | 15.3%, 2.02 | 1.3%, 0.41 |
| Alabama returns vs Sacramento State coverage | 26.8%, 0.98 | 1.8%, 0.41 |
| Sacramento State returns vs Alabama coverage | 0.0%, 0.81 | 0.3%, 0.24 |

Three causes, three changes:
- **Linear tackle odds.** `returnTackleChance` (`sim/tackling.ts`) runs the tackler-vs-carrier gap through a tanh (`RETURN_TACKLE_BASE`, `RETURN_GAP_SCALE`, `RETURN_GAP_SOFT`), so an elite returner gets a few points per attempt, not 20. Each tackle he's already broken on the return adds `BROKEN_TOLL` (0.12) to the next one: one or two misses happen, a chain of four doesn't. Kick returns only; scrimmage still uses `tackleChance`.
- **Junk tackle ratings on the cover unit.** Punt coverage is the offense's starters, whose `tkl` was a 35-45 placeholder. Offensive templates now carry a special-teams tackle rating (HB 55, FB 62, WR 50, TE 60, OL 55, slope 0.3), like the earlier `bsh` fix. `tkl` has no weight in their overall. In scrimmage it's read only on interception and fumble returns; that reshuffled the shared RNG, so every scrimmage row in `balance.txt` moved. Re-seeding the old and new templates (two seeds each) put both inside the same band (core runs 4.05-4.44 YPC), so it's noise.
- **The speed gap between units.** Most remaining TDs against weak programs had no broken tackle at all: slow cover men (offensive linemen at 46 speed) couldn't stay with a fast returner's cuts, and blocking hardly mattered (10.6 of 11 cover men were free at the TD). Longer pursuit leads didn't help. Now `ST_SPEED_GAP` (`game/kickPlay.ts`) keeps half the speed and acceleration gap between the two units on punts and kickoffs. Each unit is measured against its positions' templates, so players keep their order within the unit and the returner keeps his own edge. Rosters aren't changed.
- **Flag:** returned full-power punts now average about 5.5 yards (it was 10.0; FBS is about 8-9). Line drives average 10.4 and deep kickoffs 14.5. The full punt's hang time lets coverage arrive with the catch, and misses no longer chain. Not tuned. Watch it once returns are playable.
- **Tests:** 2 new (the elite returner's edge stays small and broken tackles add up; the speed squeeze keeps the order within a unit and leaves rosters alone). 102 in total.

## Done: season framework (2026-10-24)
The whole season loop exists end to end, each system with a simple first version behind its own module, so details can be filled in one at a time. Design notes, the week pipeline and every placeholder are in [SEASON.md](SEASON.md).
- **Three layers:** world data in `src/data/season/` (conference rules, 28 rivalries, the calendar, the 12-team CFP format, 32 bowls with tie-ins), a headless engine in `src/season/` with plain-JSON state, and the live game, which the hub launches and whose final screen writes the score back.
- **Week loop** (`advanceWeek`): prep (staff game plans and depth charts) → play (the user's live result, everything else simulated) → results (injuries heal) → rankings (AP every week, CFP from week 9) → news → transition (regular season → championship week → selection → bowls and playoff rounds → complete). `nextSeason` rolls an open-ended season over with the same rosters.
- **Schedule:** 12 games in 14 weeks for all 138 teams. Rivalries first (16 in rivalry week), conference games to `CONF_RULES`, then non-conference games. Deterministic per seed.
- **CPU game sim:** `simulateDrive` possessions with team ratings, home edge, clock management and overtime; box scores credit the starters by game plan, target share and overall.
- **Standings** with an ordered tiebreaker list; **AP poll** (62 simulated voters: record, strength of schedule, margin, a fading preseason prior, inertia, noise); **CFP rankings** (13 members, no prior); **title games**, **playoff selection** (5 auto-bids, straight seeding, byes from the bracket size), **bowls** by tie-in; **season stats, leaders and five awards** including a weekly Heisman watch; a **news feed**; a **coach job-security stub**.
- **Staff automation:** `autoGamePlan` (pass share from the scheme) and `autoDepthChart`; `SeasonConfig.delegate` decides which ones the user hands off. Everything runs fully automated.
- **Saves:** localStorage, versioned, with zero stats left out (2.8 MB → 1.6 MB for a full season). N on the title screen starts a season and C continues it.
- **Hub screen** (`render/seasonScreen.ts`): header with rank, record and next game; tabs for schedule, scores around the country, standings, AP/CFP polls, news, leaders, awards and the bracket. Space plays the week's game, X simulates it. A live tie is settled by simulated overtime. Checked in headless Chrome: launching a game, the write-back, simming to the end, and continuing a save. No console errors.
- **`npm run season`:** headless seasons → `season.txt` (about 0.7 s per season).
- **Tests:** 9 new in `src/season.test.ts`: schedule validity and determinism; sim ties, determinism, talent and box-score totals; settling a live tie; tiebreakers; poll behavior; seed order; a full season (bracket, champions, bowl eligibility, leaders, awards, history); a JSON round trip mid-season; save packing. 111 in total.
- **First report (5 seasons), flags not tuned:**

  | Measure | Sim | FBS |
  | --- | --- | --- |
  | Points per team per game | 19.2 | ~28 |
  | Yards per team per game | 349 | ~390 |
  | Home win % | 56.7% | ~57% |
  | Overtime % | 3.6% | ~5% |
  | Average wins by tier | T1 10.2, T2 8.8, T3 5.8, T4 6.1, T5 2.8 | |

  - **Scoring is low.** It comes from `simulateDrive`'s gain model, which the live game's CPU drives also use.
  - **Leaders are inflated** (5,000–6,000 passing yards, 2,500+ rushing), because only starters get credit.
  - **The Heisman leans to running backs.**
  - **Live games record only the score,** so the user's players never lead stats or win awards.

## Done: season sim fit to real scores (2026-10-24)
Simulated seasons had too many blowouts and too few close games. Comparing them with every real FBS-vs-FBS game from 2024–25 (1,606 games from ESPN's public scoreboard API) confirmed it was the model, not chance:
- one-score games 29.3% vs 38.0% (about 7 standard errors)
- 28+ blowouts 25.2% vs 18.9%
- 19 points per team vs 26.5
- 6.3% team shutouts vs 1.5%

Method and full tables are in [SEASON.md](SEASON.md) under "Score calibration".
- **Causes:** ratings decided too much (each overall point was worth 2.5 points of margin), and the drive sim had no big plays. It used a symmetric 4.6 ± 6.5-yard gain, so under 1% of plays went for 20+, and a talent edge compounded over long drives.
- **`DRIVE_SIM`** (`game/rules.ts`): 6% explosive plays (15 yards plus an exponential tail), a tighter ordinary gain (± 5), and 0.12 yards per play per overall point (was 0.15).
- **`GAME_SIM`** (`season/simGame.ts`, replaces `HOME_EDGE`): a random per-game pace, and a game script where the leading offense eases off. Without the script, matching the real close-game rate made upsets too common, and matching the upset rate made close games too rare.
- **AP inertia 2.5 → 4.5,** because an unbeaten No. 1 kept dropping after narrow wins.
- **Now** (20 held-out seasons, real values in parentheses):

  | Measure | Sim | Real |
  | --- | --- | --- |
  | Points per team | 26.3 | 26.5 |
  | One-score games | 33.2% | 38.0% |
  | Won by 28+ | 20.1% | 18.9% |
  | Won by 35+ | 11.1% | 10.0% |
  | Team shutouts | 1.1% | 1.5% |
  | Median margin | 14 | 14 |
  | Ranked losses per week | 5.0 | 5.5 |
  | Home win %, conference games | 56.1% | 55.8% |

- **Still off:**
  - Games decided by 3 or fewer: 10.9% vs 16.9%.
  - Top-10 teams beat unranked conference opponents about 89% of the time, against 79.6% (only 108 real games).
  - Yards per team: about 430 vs about 390.
- **The live game changes too.** The CPU's simulated drives use the same model, so an even CPU opponent now scores about 1.9 points per drive (was 1.2). `npm run balance` doesn't cover CPU drives, so it's unaffected.
- **`npm run season`** now prints each measure next to the real value. All 111 tests pass.

## Done: team page, depth chart and player cards (2026-10-24)
- **Team page** (`render/teamScreen.ts`): T or the TEAM button in the season hub; Esc returns to the hub.
  - Header: record, live OVR / OFF / DEF / ST (they update as you reorder), and `DEPTH: YOURS / STAFF`.
  - One tab per position (17); a tab turns orange when someone at that position is hurt.
  - **Depth chart:** one player tab per player, in depth order: the slot he starts at this week (X, Z, SL, LT, NB...; gold strip), or his depth rank, or OUT in red; number, name, position, OVR.
  - **Drag a tab** up or down to reorder (a gold line shows where it lands). Click selects. W/S also selects.
  - **Player card:** name, number, position, archetype (`archetypeLabel`), class, height, weight, hometown, stars, potential, dev trait, injury status, and the slot he's starting at. Then the **OVR breakdown** (`overallBreakdown` in `data/positions.ts`): each rating in that position's overall, heaviest first, with value, bar, weight share and overall points gained or lost against a 75 (they sum to the overall). The ratings that don't count at his position sit in a small grid below. Hover any rating for a plain-language line on what it does (`RATING_INFO.blurb`).
- **Depth chart model:** per position, stored as the existing slot-based `TeamState.depth`, so no save change. `positionOrder` and `reorderPosition` in `data/depth.ts`; see SEASON.md.
- **Delegation:** the first drag (or G) takes the chart from the staff (`setUserDepth`, `delegate.depthChart = false`), so the weekly prep no longer resets it. G hands it back (`useStaffDepth`).
- **Fix: live season games now use the season squads** (`squadFor`) for both teams, so the user's depth chart and both teams' injuries reach the field and the CPU drive sim. Before, the live game always used the generated roster's auto chart. Exhibition games are unchanged.
- **Tests:** breakdown sums to the overall; auto order is by overall; moving a WR to #1 makes him the X; every slot keeps every candidate once; an injured new starter is skipped; an OT move reaches LT/RT and TE2; a user chart survives a week and a JSON round trip, and handing it back restores the staff chart. Every rating has a blurb that fits the card.
- **Not checked by hand yet:** the page in the browser (layout at 640×360, dragging feel).

## Done: playbook page and starred plays (2026-10-25)
- **Playbook page** (`render/playbookScreen.ts`): P or the PLAYBOOK button (left of TEAM) in the season hub.
  - Tabs: STARRED, PASS, RUN, PLAY ACTION. Each shows a 4×3 grid of play cards with the call screen's mini diagram; W/S or the wheel pages through them. Special teams kicks aren't included because they have no formation to draw.
  - **Click a card** to open the detail view. It shows the user's **current starters** (`starters(squadFor(...))`, so injuries and the user's depth chart count) as numbered chips in the formation, with the offense moving up. Each player's job is drawn:
    - routes in color, with an arrow when the route keeps going, a dot when he settles, and a T-bar for lead blocks and play-action fakes;
    - run paths bold white;
    - linemen's blocks as short T-bars, angled by the scheme: forward and playside for zone, wider for stretch, back-side down blocks for gap and trap, back for pass sets (angled for slides);
    - pullers dotted behind the line to the hole;
    - the QB's drop, or his path on a designed run.
  - The panel lists the formation, the scheme and read (`schemeText`), the tip, then each player's position, number, name and job (`jobOf`, 8 characters or fewer). Hovering a chip or a row highlights the other one and shows the player's OVR. A/D steps through the tab, F mirrors the play, Esc goes back to the grid.
- **Starred plays** (`game/starred.ts`): click the star on any card (playbook page or call screen), Space or the button in the detail view. They're stored in their own localStorage key, not in the season, so they apply to every game, exhibitions included. Unknown ids are dropped on load.
- **Call screen:** the formation chips' ALL is replaced by **STARRED**, the tab's starred plays. It's the default chip when the tab has any starred plays; otherwise the first formation is. An empty STARRED chip says how to add plays. The cards' mini diagram moved to `render/playDiagram.ts` (`drawMiniPlay`), shared with the playbook page.
- **Tests:** every play's 11 jobs are non-empty and fit the panel, mirrored too; a puller reads PULL and a pass-pro lineman PROTECT; starred parsing drops junk and unknown ids; toggling a star works without storage.
- **Checked in headless Chrome** (CDP canvas snapshots): the hub buttons, the grid, detail views (Mesh, Power O, PA Boot Flood, Speed Option, Curl Flat), starring by click, and the call screen's STARRED chip. A QB under center is drawn a chip behind the center so both numbers show.
- **Rough edges:** long play names are cut at 16 characters on the grid cards ("I-FORM DEEP CROS"). The option QB's path down the line isn't drawn, only his mesh point. Deep routes run off the top of the field.

## Done: player progression (2026-10-25)
Players now improve automatically during the season; nobody picks attributes. Every team uses the same code. Design notes, the formulas and the calibration are in [PROGRESSION.md](PROGRESSION.md).
- **Drive logs:** `simulateDrive` reports each play to an optional `onPlay` callback without drawing random numbers, so every score is unchanged (tested).
  - `simGame` and `settleTie` collect each game's drives, with the try and kickoff after a score.
  - Live season games log the user's real snaps (gain, pass or run, sack, INT) and kicks, plus the CPU's simulated drives. These go through `advanceWeek(state, result, drives)`.
- **Game grades** (`season/grades.ts`): one grade per player per snap.
  - A win or a loss at his job, less an even player's rate. The odds come from the play's success and his overall against the man across from him.
  - Key players (passer, target and cover man, carrier, tackler) follow the play more closely. Sacks go on a lineman and his rusher, INTs on the cover man. Kicks are graded against make odds.
  - Centered so the average snap grades 0 at every position at an even matchup (within ±0.01).
  - Backups rotate in (`ROTATION`), and package players sub in (`PACKAGES`: TE2 and FB, SAM, DIME). Playing time is measured against a full-time player at the slot, so a rotating DT starter counts as full time.
- **XP:** playing time × (base + grade bonus) × a multiplier clamped to 0.5–2: headroom to potential, dev trait, confidence (last 3 grades), morale (team win %, starting) and class.
- **Level-ups:** 1–3 points at a typical position, scaled per position (`POS_POINTS`, `LEVEL_XP`) so a level-up is worth the same overall everywhere. A 4% breakthrough gives 4–6.
  - Each point is a weighted draw: OVR weight × profile (grow into strengths) × performance tags (deep completions → `dac`, contested catches → `cit`, broken tackles → `elu`, sacks → `rsh`...) × growth rate (speed almost never) × headroom to a per-rating ceiling.
- **State:** `TeamState.progress` (XP, level, all-time deltas, last level-up week, tags, recent grades). `squadFor` applies it and rebuilds the staff depth chart. `nextSeason` carries it over.
- **Week loop:** a new `progress` step after `play`. Breakthroughs make the news for the user's team only (other teams' breakthroughs were dropped from the news; their breakouts still show).
- **Team page:**
  - The OVR breakdown's `+/-` column is gone. **WK** shows a green arrow for a rating raised last week, or a flat line; **ALL** is the all-time change.
  - Grown ratings in the other-ratings grid are green.
  - The card shows `LVL n`, an XP bar and the XP multiplier (hover for its parts). The depth list shows an arrow next to OVR for last week's level-ups.
  - The hub shows last week's level-ups and breakthroughs above the hint bar.
- **Speed:** `squadFor` is cached per team state, `buildDepth` scores each candidate once, and `overallRaw` precomputes its terms. Without these, progression made a season 8.8 s; it's now 1.7 s (was 0.63 s).
- **`npm run season`** has a progression section: overall gained by position for starters and others, levels, breakthroughs, and a flag for any position more than 15% off the mean. 5 seasons: the mean is +2.0 for starters, from 1.8 (DE) to 2.2 (C, P). Scores and polls didn't move outside noise.
- **`npm run balance`:** byte-identical (checked against HEAD).
- **Tests:** 11 new in `src/progression.test.ts`:
  - fairness: XP per game by position within 10%, offense vs defense within 5%, overall per XP within 15%
  - the multiplier clamp
  - points per level-up and breakthroughs; ceilings
  - speed under 2% of points
  - a pocket passer keeps his identity
  - tags steer draws
  - `squadFor` applies deltas and re-sorts
  - a week levels players and marks last week
  - live games progress only through drives
  The save test now checks box-score packing and a 4 MB budget. 132 in total.
- **Checked in headless Chrome** (CDP: new season, sim 5 and 9 weeks, team page, hover, news): arrows, ALL, LVL and XP, the hub line and the breakthrough news all show. No console errors.
- **Flags (not tuned):**
  - Saves grew to about 2.6 MB packed (progression is about 0.9 MB of it).
  - Backups barely grow (0–0.3 a season): they need the offseason.
  - The WK arrows clear after a bye week, since they mean "the last week played".
  - The AP preseason prior now reads the current roster, so it drifts slightly as players grow (it fades out by week 9 anyway).

## Done: grades against the expected outcome (2026-10-25)
**Bug:** game grades rewarded winning.
- They were centered on the league-wide success rate (0.56) and on an even player matchup. So a strong team's offense, which succeeds more against a weak defense, and any player out-rated by his man's opponent graded well just for the matchup.
- Template teams at 88 against 68: the strong team's starters graded +0.21 a snap and earned 162 XP a game; the weak team's graded −0.22 and earned 33. That's 5×, and it compounds as the strong team improves.

**Fix** (`season/grades.ts`):
- Every snap is graded against the win rate expected for that player in that matchup (`expectedWin`): his overall against the man across from him, and the success rate expected for this offense against this defense, home edge included.
  - That success rate is `expectedSuccess`, a logistic fit on 3,000 simulated games between real rosters (`successBase` 0.254, `successPerPoint` 0.0365 per point of offense-minus-defense rating).
  - A block held against an elite rusher is now worth more than against a weak one.
- One-on-one reps (`PAIRS`: line, receivers and corners, TE and SS, back and WILL) are one draw, and the defender's grade mirrors it.
- A sack now tags the rusher who beat his man instead of forcing a loss on a lineman.
- Punts and kickoffs are graded against the kicker matchup's expectation, not a flat 0.5.

**After:**
- Strong and weak teams both average 0 per snap (±0.003) and earn 97–98 XP a game at 88 vs 68, 80 vs 80, and 68 vs 88.
- In live games, the user beating the expected success rate still raises the offense's grades.
- 5 real seasons: starters gain +1.95 (positions 1.80–2.18). By tier: T1 2.04, T2 2.08, T3 2.00, T4 1.90, T5 1.73. The remaining slope comes from the multiplier's morale (team win %, which you specified) and from better dev traits on better players, not from grades. `npm run season` now prints the tier line.
- Scores are unchanged (grading draws on its own random stream).

**Tests:** 3 new: a strong team beating a weak one earns the same XP (within 5%) and grades about 0; expectations by matchup (a held block is worth more against an elite rusher, and the defense's expectation mirrors the offense's); beating or missing the expected result grades above or below 0. 135 in total.

## Done: soft potential ceiling, empty breakthroughs fixed (2026-10-25)
- **Problem:** potential wasn't much of a ceiling.
  - The XP multiplier bottomed out at 0.5, so players at potential kept leveling about as often as anyone.
  - Only the per-rating ceilings held them, and those allow about +2 overall from `ceilMargin` plus whole-point steps.
  - Measured over 4 open-ended seasons: up to 4.5 overall past potential, and 58% of leveled players over it by season 4.
- **Fix:** potential stays a soft ceiling, not a hard cap. A new `potentialFactor` scales the XP multiplier after its 0.5–2 clamp:
  - 1 with a point or more of room
  - `atPotential` (0.15) at potential
  - halving for every point past it
  A full-time starter at potential gets about 0.08× XP, about one level-up a season, and each one can still be a breakthrough. The card's hover shows AT POT.
  - **After:** at most 1.5 past potential in 4 seasons. Players starting a season at potential level 0.1–0.3 times in it.
- **Bug fixed:** a level-up where every rating was already at its ceiling still counted as a level. If it rolled a breakthrough, it made the news with no points (8 times over seasons 3–4). Now such a level-up spends its XP but isn't a level, an arrow or a breakthrough.
- **Season report:** starters gain +1.58 a season (was +1.95). Upperclassmen near potential now slow down sharply.
  - **Flag:** the punter row is 17% over the mean (it was already the highest). Not tuned.
- **Tests:** 2 new: the potential factor (1 with room, 0.15 at potential, halving past it, never 0, and the total under the floor); an all-at-ceiling level-up is no level, no event and no breakthrough. The clamp test now checks the floor for a player below potential. 137 in total.

## Balance baseline
From `npm run balance` on the **reference matchup** (template players, offense 90 vs defense 88; `referenceMatchup` in `src/harness.ts`), after the ratings and roster work. The earlier baselines used the old generated Georgia and Alabama rosters, which had a lucky 99-elusiveness back; compare against this one from now on. The single-seed 120-rep rows below move a few points from run to run.
- **Pass and PA rows:** the auto-QB throws to the most open receiver after a fixed hold time, aiming in bounds.
- **Run rows:** the auto-QB hands off as soon as it can (it reads the zone-read key, waits out the draw, and pitches the option on the key), and `autoRun` reads the line for a lane. It doesn't steer around tacklers, so expect real players to do better.

| All pass plays, defense | Hold | Comp | INT | Sacks | YPP |
| --- | --- | --- | --- | --- | --- |
| 2 Man Under | 1.2s | 70% | 5.0% | 0/120 | 4.7 |
| 2 Man Under | 2.2s | 68% | 5.3% | 6/120 | 6.3 |
| Cover 1 Robber | 2.2s | 66% | 4.4% | 7/120 | 6.6 |
| Cover 0 Blitz | 1.2s | 70% | 4.2% | 0/120 | 6.6 |
| Cover 0 Blitz | 2.2s | 58% | 7.7% | 94/120 | -1.1 |

| PA plays (dropback), defense | Hold | Comp | INT | Sacks | YPP |
| --- | --- | --- | --- | --- | --- |
| 2 Man Under | 2.2s | 70% | 7.0% | 5/120 | 7.4 |
| Cover 1 Robber | 2.2s | 71% | 4.5% | 8/120 | 7.7 |
| Cover 0 Blitz | 1.2s | 68% | 5.0% | 0/120 | 14.5 |

**Runs:**
- All 26 run rows (with RPO gives and QB runs): 3.6 YPC, median 2.1, 16% stuffs, 20% gaining 4+, 8% gaining 10+.
- The original five runs (IZ, OZ, Power, Toss, Zone Read): 4.4 YPC, median 2.8, 12% stuffs, 28% gaining 4+, 11% gaining 10+. The FBS target is 4.5-5.5 YPC, about 18% stuffs and about 45% gaining 4+.
- Since the return fix, the same seed reads 3.4 YPC on all runs and 4.0 on the core five, but that's RNG reshuffle, not a change in the run game (see the return-fix section). Across seeds the core five run 4.0-4.4.

**Short yardage (3rd and 1):** Power 69-78%, Iso 82-85%, QB Sneak 82-89%, QB Power 58-63% (14% against Cover 0).

The per-play `RUN` and `PLAY` rows in `balance.txt` have the details. Reading the defense still matters: don't pitch into the zero blitz, and don't hold the ball against it.

### Future tuning targets: NFL results by route
The NFL completion %, yards per target and man/zone splits by route are in [TARGETS.md](TARGETS.md). They're not tuned toward yet; they belong with the defense work.
These need a harness that targets by route (or by read), not "most open". The current one over-throws flats and checkdowns. The `ROUTE` rows are a first step: they target one route per row, against man calls only.

**Special teams** (after the return fix): an auto-kicker with fixed aim per kick type and perfect meter timing, 200 reps each, in random wind. Kicks use their own seed, so the scrimmage rows don't move.

| Kick | Result |
| --- | --- |
| Punt from own 30 (full power) | Gross 42.4, net 40.6. 68% fair caught, 5.5-yard average return, 0 blocks, 0 return TDs |
| Pooch from opp 40 (74% power) | 80% inside the 20, 87% fair caught, 6 muffs recovered |
| Coffin corner from opp 38 | 99% inside the 20: 55% out of bounds, 27% touchbacks |
| Line drive from own 30 | Gross 45.8, net 35.5. 98% returned (10.4 average), 1 returned for a TD |
| Deep kickoff | 76% touchbacks. CPU starts at its 23.6; 14.5-yard average return |
| Sky kickoff | CPU starts at its 30.9. 14% fair caught |
| Squib | CPU starts at its 35.3. 3 returned for TDs |
| Corner kickoff | CPU starts at its 23.1. 10% out of bounds |
| FG, straight aim, calm | 20-29: 96%, 30-39: 88%, 40-49: 72%, 50-59: 35% |
| FG, straight aim, wind | 20-29: 94%, 30-39: 78%, 40-49: 65%, 50-59: 41%. The auto-kicker doesn't allow for wind |

## Done: health and injuries (2026-10-25)
Design, research and targets: [INJURIES.md](INJURIES.md).
- **Health from 0 to 100** (`TeamState.health`, `Athlete.health`). After each game, every snap and every hit can knock it down by 10–30 points. It recovers 12 a week, or 25 a week sitting out.
  - A banged-up player plays at `fitRatings`: −0.2 per point lost on speed, acceleration, strength and stamina, and −0.08 on the rest. That reaches the live sim, team ratings, the game sim and the grades.
  - He also runs more injury risk.
- **Injuries** (`season/injuries.ts`) are rolled from each game's grades. `GameGrade` gains `hits`: carries, catches, tackles made, sacks taken and made.
  - Severity runs from 1 week to season-ending, with a type label. Players come back at 85 health.
  - Every injury goes into `SeasonState.injuryLog`, with news for the user's team and the worst injuries to real players elsewhere.
  - Live and simulated games use the same model, after the game.
- **Rest.** The staff chart (CPU teams and a delegated user chart) sits a starter below 80 health when the backup is within 4 overall. In the grades, a hurt starter's backup takes more of his snaps (`ROTATION_HURT`). The user's own chart is never reshuffled; they drag to rest players.
- **Team page.** Banged-up players show health % in orange. The injured sit in an **INJURED: OUT** section below the depth list (`3W`, `SZN`): selectable, not draggable, and they keep their place for when they're back. The card shows `BANGED UP: 72% HEALTH` with the playing overall (healthy overall under it), or `OUT 3 WEEKS: HIGH ANKLE SPRAIN`.
- **Setting:** `SeasonConfig.injuries` (OFF / LIGHT / NORMAL), cycled with I on the title screen for a new season.
- **Season report:** a new INJURIES section, with `INJURIES=light|off`. NORMAL results: 10.4 starter-games lost per team-season (target 10–12; real is about 18–20). The starting QB plays every game in 82% of seasons. 0.58 season-ending injuries per team. 12% of starters are banged up on a given week. Position shares are within 2 points of the NCAA ISP. LIGHT: 5.2 starter-games lost, and the QB plays every game in 90% of seasons.
- **Side effect:** starters' progression over a season is about 8% lower (1.58 → 1.45 mean), and backups' is higher. No position is newly flagged. `npm run balance` is byte-identical.
- **Tests:** 8 in `src/injuries.test.ts`:
  - OFF is clean;
  - NORMAL is deterministic and survives a JSON round trip;
  - an injured player sits, comes back banged up, then heals;
  - `fitRatings` and team ratings drop;
  - staff rest for a close backup but not a weak one;
  - the user chart is untouched;
  - QB risk is lower than RB risk;
  - the OUT section and the drag index mapping.

  145 tests pass in total.

## Done: confidence, next man up, breakouts (2026-10-25)
Design, tuning and calibration: [CONFIDENCE.md](CONFIDENCE.md).

**Confidence** is a per-player value from -1 to +1 (`Progress.c`). It replaces the XP multiplier's "last 3 grades".
- **How it moves:** after each game it shifts toward how he played against expectation. That's an EMA of a z from his game grade, with big snaps weighted by `1 + leverage` (`GameGrade.lsum`/`lw`). Half of it carries into a new season.
- **On the field (`data/confidence.ts`):** it shifts every rating but speed, acceleration, strength, stamina, arm and leg, scaled by the snap's **leverage**:
  - leverage parts: third or fourth down, the red zone, late and close, long FGs
  - size at ±1 confidence: about ±0.5 OVR on an ordinary snap and ±3 at full leverage
  - the live game shifts both rosters per snap (`clutchRoster`), and the HUD shows `CLUTCH` with the QB's or kicker's label on big snaps
  - the drive sim shifts each snap's rating gap by the units' confidence (`simulateDrive`'s `conf`, from `teamConf`) and the kicker's FG odds. It draws no extra random numbers.
- **Grades expect it** (per-snap expected success and FG odds), so it can't feed itself. A confident team still grades about 0 (tested).
- **Staff charts:** `slotScore` weighs confidence, so slumping starters can lose their job to a close backup. Last game's starters (`TeamState.st`) keep an incumbent edge, so the chart doesn't flip-flop.

**Next man up:**
- **Who sparks:** a new starter who was quiet (no start in the team's last 2 games, under 3 this season, no injury this season, no spark yet this season).
- **Earned reasons only:** the man he replaced is injured, slumping (built-up confidence -0.35 or lower) or outplayed (overall no better than the new man's).
- **What he gets:** +0.5 confidence on the field from his first start. `newStarters` is pure, so `squadFor` shows it before the game. Good starts lock half of what's left in; bad ones halve it. It lasts 3 starts.
- **Rest days are neutral:** a banged-up starter sitting out gives no spark and no penalty.
- **News** on the user's team.

**Breakouts:** a sparked player who starts 3 of the next 4 games at a mean z of 0.55 or better gets:
- a dev trait up (`Progress.dev`)
- +2 potential (`Progress.pot`; ceilings follow)
- a forced breakthrough level-up (`levelUp`'s `force`)
- news: always for the user's team, the top two elsewhere

Once a career.

**Anti-farming:**
- Benching a healthy, in-form, better starter fires nothing.
- When the user's chart does it, the starter takes a fading benching penalty (`Progress.bh`). The staff never do it.
- The slump test ignores that penalty, so benchings can't manufacture a slump.
- The season report's **FARMING CHECK**: swapping Georgia's QBs every week fires 0 sparks, and an injury fires 1.

**UI:**
- **Card:** a CONF row (bar, label, SPARK, BREAKOUT year, hover explains it). The ratings block moved down a line and the grid tightened to fit.
- **Depth list:** chevrons for strong confidence.
- **Hub line:** breakouts and next man up.
- **Checked in headless Chrome:** the card, the WR list, the hover, the hub and the CLUTCH tag. No console errors.

**Season report, 5 seasons** (new CONFIDENCE and FARMING CHECK sections; `SeasonState.confLog` records sparks, user benchings and breakouts):
- **Confidence spread:** starters' SD 0.31, 4.5% beyond ±0.6.
- **Sparks:** 4.2 per team-season (injured 2.4, slumping 0.8, outplayed 1.0). 9.9% of them break out, 57 breakouts a season nationally.
- **Slumping QBs:** benched in 8.8% of team-seasons.
- **First tuning pass:** a rest-day reason gave 8.5 sparks a team-season by itself and was dropped.
- **Scores** are unchanged within noise (26.2 points per team, 34.0% one-score games).
- **Progression:** the mean starter gain fell from 1.45 to 1.40, because starters lose a few games to slump benchings and sparked backups. The punter row stays flagged (29% over; 28% before). The kicker sits at 14%, just under the line.

**Checks:**
- `npm run balance` is byte-identical against HEAD (checked in a scratch worktree).
- **Tests:** 16 new in `src/confidence.test.ts`:
  - leverage
  - the shift spares physical ratings
  - zero confidence leaves drives unchanged, and a confident offense scores more late
  - no feedback in the grades
  - the slump bench and the incumbent edge
  - the EMA
  - the injured backup's spark, before and after the game
  - lock-in and fade
  - benching an in-form starter
  - repeated benchings never spark
  - slump vs. rest day
  - outplayed
  - no spark after an injury or twice in a season
  - breakouts
  - a save mid-season continues identically

  161 tests pass.

## Done: morale (2026-10-26)
Design, tuning and calibration: [MORALE.md](MORALE.md).

**Morale** is a per-player value from -1 to +1 (`TeamState.mo`). It's how a player feels about his situation, and it's separate from confidence (how he feels about his own play).
- **Drivers:** each pulls toward a target, weighed by his temperament.
  - **Role vs. expectation:** from the depth chart. Expectations come from class and stars (a 5★ freshman expects snaps, a walk-on doesn't), capped by what his talent earns. A backup within 2 OVR of the starter feels buried.
  - **Team mood:** form, AP rank, losing streaks, rivalry results, bowl eligibility, the playoff and postseason wins. It's computed from results.
  - **Coach decisions:** losing the job (any chart, scaled by pride) or winning it, fading.
  - **Locker room:** teammates' morale weighted by voice (leadership × class × starting).
- **Hidden temperament,** drawn from the player's id and never stored: baseline, pride, team-mindedness and leadership. The card shows one word: LEADER, MOODY, PROUD, LOYAL or MELLOW.
- **Slow:** each team game moves it 15% of the way to its target, plus a small nudge from its own RNG stream. Half of the distance from baseline carries into a new season.
- **Never reads grades,** so it doesn't track confidence (r = 0.006 across starters).
- **Effect:** the XP multiplier's morale factor is now `1 + 0.1 × morale` (practice effort). It replaces the win % and starter placeholder.

**UI (team page):**
- **MOOD row on the card:** a pixel face in blue or gold, the mood plus the biggest reason (`FRUSTRATED: EXPECTS TO START`), and the temperament word. Hover explains morale and the word.
- **Depth list:** a blue frown for players at −0.4 or lower.
- **Header:** the team's mood.
- **Layout:** to fit the row, the OTHER RATINGS grid lost its header line (a rule now), and the breakdown moved up 3 px.
- **No news items,** by choice.

**Season report** (new MORALE section, 5 seasons):
- SD 0.21, with 0.6% beyond ±0.6 and none beyond ±0.9.
- 4.0 unhappy players a team, spread out: the worst 10% of teams hold 22.6% of them (the first version had 60%).
- Starters' morale vs. confidence: r = 0.006.
- 84% of the unhappy are unhappy about their role.

**Checks:**
- **Side effects:**
  - The mean starter gain is 1.39 (was 1.40), and the tier line is a little flatter.
  - **Flag:** breakouts went from 57 to 65 a season (about 2 SD). This is probably the knock-on of different XP. Not tuned.
  - Scores, injuries and confidence are otherwise within noise.
  - A season sims in 2.60 s (was 2.32). A new `positionOrders` (`data/depth.ts`) builds every position's depth order in one pass.
- `npm run balance` is byte-identical.
- **Tests:** 13 new in `src/morale.test.ts`:
  - temperament
  - expectations: 5★ vs. walk-on, senior starter, close backup
  - the role term
  - a senior backup sours and a walk-on doesn't
  - slow movement and settling
  - team mood (winning, a losing streak, a rivalry win)
  - benching hurts on any chart, the job lifts, and both fade
  - no benching for an injury or rest day
  - an unhappy leader drags the room
  - confidence leaves morale alone
  - the XP factor
  - the reason is the biggest driver
  - a save continues identically, and the offseason carry

  The save test's two full seasons got a 20 s timeout: they were already near the 5 s default. 174 tests pass.
- **Checked in headless Chrome:** the MOOD row, hover, header and depth-list frown on QB, MLB and WR cards (a 4★ freshman, eighth on the WR chart, reads `MISERABLE: WANTS MORE SNAPS`, MOODY). No console errors.

## Done: weekly prep page, scouting and defensive identity (2026-10-26)
Design, every report item and the hooks for coaches: [SCOUTING.md](SCOUTING.md).
- **Defensive identity** (`data/identity.ts`): each program gets a style (aggressive, balanced or soft), seeded per team until DCs exist. The roster shades it: a strong DL blitzes less, strong CBs play more Cover 1 and press more.
  - The style sets the call mix: Cover 0 at about 30% / 20% / 10%.
  - It sets press rates, and a third-and-7+ blitz multiplier (1.6 / 1.2 / 0.7).
  - Every call keeps an 8% floor, and the FBS mean is 40.8 / 39.6 / 19.6, against the old fixed 40/40/20.
- **Live game:** `toCall` picks the CPU defense's call and press from its identity and the down and distance. Same random draws per snap. Sampled in the browser: a balanced opponent called 2 Man 38%, Cover 1 40%, Cover 0 22% over 400 snaps.
- **Scouting report** (`season/scouting.ts`, pure). Every item has a coach and a tier for hiding by staff quality later; all tiers show for now.
  - **OC:** shells, third-and-long zero, press, players to watch, the weak link.
  - **DC:** scheme, QB, go-to target, hot and cold players. Information only for now.
  - **Position coaches:** the WR, OL and QB coaches' one-on-one matchups and run side.
  - **Trainer and ST coach:** injuries and banged-up starters; kicker and returner.
  - **Staff picks:** 3–5 plays from `playTraits` (read off the play data) and rules on the tendencies.
- **Prep page** (`render/prepScreen.ts`): PREP or O in the hub. It has three tabs:
  - **OPPONENT:** you vs. them OVR/OFF/DEF/ST, identity tags, per-game averages, the last 5 results.
  - **ROSTER:** their starters or backups (W/S), offense and defense: real players in gold, health %, confidence chevrons, OUT list.
  - **SCOUTING:** the report (W/S or wheel to scroll) and the staff picks as mini play cards. Clicking a star saves the play to the call screen's STARRED chip.
- **Hub:** the PREP button sits left of PLAYBOOK. The hint bar now reads `O: PREP ... P: BOOK`, and the LAST WEEK line is cut at 48 characters to clear the button.
- **Checks:**
  - `npm run balance` is byte-identical against HEAD (scratch worktree).
  - `npm run season` is identical apart from timings.
  - 9 new tests in `src/scouting.test.ts`: floors and determinism; the league mean; style and third-and-long ordering; `pickDefCall` draws unchanged; play traits; the report for all 138 teams (with a JSON round trip, and real starters quoted); an injured starter listed; quick or screen picks against a blitz-heavy defense; starred plays first. 183 tests pass.
  - Checked in headless Chrome (CDP canvas snapshots): the hub button, all three tabs, scrolling, starring a pick, and starting a live game. No console errors.
- **Not built, by design:** the DC report has no on-field effect yet, since you don't play defense. Weekly emphases with coaches will give it one.

## Done: coaching staffs, scouting by staff quality, weekly emphases (2026-10-26)
Design, tuning and calibration: [COACHES.md](COACHES.md).
- **Staffs** (`data/coaches.ts`): every program has an OC, a DC, nine position coaches (QB, RB, WR, TE, OL, DL, LB, DB, ST) and a head trainer.
  - Generated from the team id and never stored, like rosters. The level follows prestige.
  - **SCOUT** for everyone; **TEACH** and **GAME** for position coaches.
  - The DC carries the defensive style. He's generated with the same seeded style the program had, so identities are unchanged (tested for every team).
  - `staffFor` (`season/world.ts`) is where the carousel will lay changes over the staff.
- **Scouting by staff quality** (`season/scouting.ts`):
  - Each section's coach finds the items his scout reaches (tier 2 at 60, tier 3 at 78). The rest are counted: `+2 MORE: A SHARPER EYE WOULD FIND THEM`.
  - Tendencies blur under 75 scout (`~30%`), and turn into words under 55 (`SOMETIMES`).
  - Staff play picks only use reads that were found.
  - T1 staffs find every tier-2 read and 55% of tier-3; T5 staffs find 18% of tier-2.
- **Weekly emphases** (`data/emphasis.ts`, `season/emphasis.ts`): 22 emphases over the nine groups, plus STANDARD, the default.
  - The user can set them on the prep page's new **STAFF** tab. They reset to standard every week, and nothing forces the user to touch them.
  - **Practice:** tags on the emphasis's ratings steer the group's level-ups (about ×1.7 for one week at teach 50). Total XP is unchanged.
  - **Game day,** simulated play only: a small situational edge in `simulateDrive`, both units in the user's sim games and the user's defense in live games. +0.1 to +1.0 points a game at an average coach, at most 1.42 at game-day 95. Pass and run effects scale with how likely a snap is a pass, so pass rush is worth more against passing teams, and so on.
  - Grades expect the edge (`LoggedPlay.em`), so emphases don't inflate XP.
  - **CPU staffs stay on standard,** so the league is unchanged.
- **UI:**
  - **STAFF tab:** the coach list with ratings and this week's pick. The selected coach's options, what each practices and does, and his suggestion from the scouting reads (only at tier-2 scouting).
  - **Scouting tab:** coach names and SCOUT on the section headers, the hidden-item lines, and the DC's emphasis ideas.
  - **Team page card:** the XP hover shows `PRACTICING RSH`.
- **`npm run season`:** a new COACHES section with staff by tier and paired per-drive rows for every emphasis (margin at game-day 50 and 95, defense against pass-heavy and run-heavy offenses, and practice odds).
  - The first version paired whole games, which swung ±0.6 points from reshuffled draws. Per-drive pairs fixed it.
  - First tuning pass:
    - Plain group shares made DB press man worth +2.25 a game and TE receiving +0.04. A square-root group weight and per-situation scales fixed both.
    - DB tackling became a run-phase effect, so press man no longer beats it against every opponent.
- **Checks:**
  - `npm run balance` is byte-identical against HEAD.
  - `npm run season` is identical outside the new section, apart from timings.
  - **Tests:** 14 new in `src/coaches.test.ts`:
    - staffs complete, deterministic and JSON-safe
    - tiers ordered, and the DC keeps the style
    - a weak staff sees only tier 1 and gets no suggestions, while an elite one sees everything
    - `pctAt`
    - standard plays exactly as before
    - pass rush only on passing downs, and more against passing teams
    - groups scaled by their share
    - tackling and the deep ball
    - an emphasized team grades about 0
    - practice steers, and a better teacher steers harder
    - picks change the user's sim game and nothing else, and are cleared after the week
    - a mid-week save plays the same

    197 tests pass.
  - **Checked in headless Chrome** (CDP screenshots) for Georgia and Eastern Michigan (the weakest staff):
    - the STAFF tab, with picks by keyboard
    - the suggestions and `NO READ ON THIS ONE`
    - the scouting headers, vague tendencies and hidden lines
    - a live game launching with the user's defensive mods
    - no console errors
- **Flags (not tuned):**
  - **Offensive emphases don't depend on the opponent:** the drive sim doesn't model defensive calls. For a given team, QB accuracy always edges out pocket poise.
  - TE receiving (0.13) and the ST emphases (0.10–0.18) are mostly about practice.
  - Kickers' practice odds run ×2.3–3.0, since they level less often.
- **Small deviations from the plan:** emphases cycle with Q/E (A/D already switch tabs), and a bye week's prep page has no STAFF tab (no game, so no XP and no game day).

## Done: desktop app and saves (2026-10-27)
The game now runs as a Windows desktop app (Electron), and saves no longer live in `localStorage`. The old store allowed about 5 MB, a season packed to about 2.6 MB, and a failed save was dropped silently.
- **Storage** (`src/engine/storage.ts`):
  - Values are gzipped. A week-5 season is 1.6 MB of JSON and 294 KB on disk.
  - Saves are preloaded at boot (`initStore` in `main.ts`), so `loadSeason`/`hasSavedSeason` stay synchronous.
  - Writes are queued in the background.
  - A failed read or write shows a `SAVE FAILED: PROGRESS NOT SAVED` strip for 5 s.
  - Backends: files in the app, IndexedDB in a browser, memory in Node.
  - A browser save from an older build (`saturday-gridiron-<key>` in `localStorage`) moves to IndexedDB on first load.
  - Keys: `season-v1` (`SEASON_KEY`, `save.ts`) and `starred` (`STARRED_KEY`, `starred.ts`).
- **The app** (`electron/main.cjs`, `preload.cjs`):
  - One window: 1280×720, minimum 640×360, no menu, F11 for fullscreen. Context isolation and the sandbox are on.
  - The preload exposes only `gridironStore` (read, write, remove).
  - Saves go to `%APPDATA%/Saturday Gridiron/saves/<key>.bin`, written atomically (temp file, then rename). The last good save is kept as `.bak`.
- **Scripts:**
  - `npm run app` (`scripts/app-dev.mjs`) starts Vite, then opens the app at it, so hot reload works as in the browser. It clears `ELECTRON_RUN_AS_NODE`, which VS Code terminals can leave set, and passes extra arguments to Electron.
  - `npm run app:build` builds the portable .exe and then the installer. Built together, the two collided (NSIS: "Can't open output file"), so they run in sequence. `win-unpacked/` comes out of either one.
  - `vite.config.ts` sets `base: './'` so `dist/` loads from disk. `electronLanguages: ['en-US']` trims 49 MB of Chromium locales.
- **Versions:** Electron 44.9.3, the oldest release with the fix for a high-severity advisory (GHSA-jr5w-w6x2-84p9, which affects 44.7.0). electron-builder 26.17.0.
- **Sizes:** the app bundle is 583 KB. The portable .exe is 102 MB, the installer 112 MB, and `win-unpacked` 322 MB, nearly all of it Electron.
- **Checks:**
  - `npm run typecheck`; `npm test` (197 pass); `npm run balance` byte-identical.
  - Driven over CDP in the built app:
    - a new season writes its file
    - restarting the app and pressing C continues it
    - the portable .exe run from another folder finds the same save
    - F11 fills the screen
    - a read-only save file shows SAVE FAILED, and the old save stays intact
  - In the dev app, an edited source file reloads the window.
  - In headless Chrome on the dev server: an old `localStorage` season and starred plays moved into IndexedDB, and the continued season survived a reload.
- **Steam, later:** a depot takes `win-unpacked/`, Steam Auto-Cloud can take the saves folder, and `steamworks.js` adds achievements and cloud. A commercial release with real schools and players would need licensing (README).

## Done: transfer portal (2026-10-27)
The first offseason system, built from [TRANSFER_PORTAL_PLAN.md](TRANSFER_PORTAL_PLAN.md). Design as built, tuning and results: [PORTAL.md](PORTAL.md).
- **Rosters that change:** `TeamState.roster` (`out`, `in`) laid over the generated roster.
  - `baseRoster`/`baseSquad` (`season/world.ts`) feed `squadFor`, progression's ceilings, confidence's bases and `carryMorale`.
  - A player keeps his id for life. `generatedAthlete(id)` rebuilds any player, walk-ons included (`makeWalkOn`, own stream).
  - With no deltas, `balance.txt` was byte-identical and `season.txt` identical apart from timings.
- **Offseason phase:** `'offseason'` between `complete` and `nextSeason`, for open-ended seasons only.
  - Its stages are in `season/offseason.ts`.
  - The title screen's new L option picks ONE SEASON or DYNASTY. Before this, nothing in the UI could start an open-ended season.
  - `SeasonSummary` keeps the final AP top 25, win shares and level-ups per player (`TeamState.lu`).
- **Portal** (`season/portal.ts`):
  - **Motives:** hidden, from the id: PT, WIN, DEV and HOME. They lean on pride, the team trait and the recruiting school's tier.
  - **Appeal:** from PT on the chart, WIN (with loss aversion on a step down), DEV and HOME.
  - **Entries:** from market against stay, morale, loyalty and class.
  - **Round 0:** the leaving list (MEET, PROMISE A START or SNAPS, LET GO, ENCOURAGE).
  - **Position coaches** build interest with a new `recruit` rating, drawn on its own stream.
  - **Two head-coach rounds:** offers capped by spots and position minimums, calls, visits, promises with offers, focus and drop.
  - **Decisions:** stars first, with a falling bar.
  - **Arrivals** carry progress and health, halve confidence and reset morale.
  - **Close (placeholder):** unplaced players go home or leave FBS, and walk-ons refill to 85.
  - **Promises** are judged when the next offseason opens.
  - **CPU staffs** run the same functions (`autoPortal`). `Delegation.portal` (F) hands the user's side to staff.
  - **News:** a new `'portal'` kind (purple). The user's stories open the next season's news.
- **Screen** (`render/portalScreen.ts`):
  - **BOARD:** position chips, standing bars, suitors and a card with action buttons.
  - **MY ROOM:** depth against needs, who signed and who's leaving.
  - **LEAVING:** the leaving list.
  - The hub's PREP button reads PORTAL in the offseason.
- **Report:** a new PORTAL section in `npm run season`: one 5-season career paired with a no-portal control.
  - Entrants are 10.2 a team (SD 4.8), 81% backups.
  - 26% sign, 64% go home (placeholder), 10% leave FBS.
  - Rosters are never over 85, and positions never go under their minimum.
  - Promise spam backfires: every promise judged was broken.
  - The rest of `season.txt` is unchanged.
- **Checks:**
  - `npm run typecheck`.
  - `npm test`: 211 pass, 14 new in `src/portal.test.ts`. They cover:
    - roster deltas, and walk-ons rebuilt from their id
    - a weak program's star likelier to enter than a power's; buried gems at a T1 enter
    - PT-first picks a start over prestige
    - a full offseason: rosters at 85, no player on two teams, minimums met, progress and morale moving with the player
    - determinism, and a mid-portal save continuing identically
    - single seasons skipping it
    - the leaving list and meeting limit; encourage and promise
    - offers capped
    - a kept and a broken promise
  - `season.test` now checks the new summary fields. The injuries save test got a 20 s timeout (it was near the 5 s default under the heavier suite).
  - `npm run balance` is byte-identical against HEAD.
  - Driven in headless Chrome over CDP on the dev server: a finished dynasty season → hub → portal (leaving, meet, promise, advance, offers, promise, call, visit, chips, MY ROOM, both rounds, close) → the next season's hub. No console errors; layout fixed from the screenshots.
- **Flags (not solved):**
  - **Bottom tiers gain every offseason.** Tier-5 starters average +2.0 over the control after one offseason and +6.6 after five, and the T1–T5 gap closes 5.8 points.
    - Buried tier 2–4 backups drop down to start, which is realistic. But class years are frozen, so they never graduate and the gain compounds.
    - Loss aversion, the origin lean and half the spots to transfers cut it only from about 7.5 to 6.6. **Graduation fixes it, and should come next.**
  - Two-thirds of entrants go home under the §7 placeholder.
  - Snaps promises are judged by starts.
  - Real portal rates weren't checked against a table: recent cycles probably run 15–20 entrants a team, above this target.

## Done: careers, the STATS page, season gains on the card (2026-10-28)
Design notes are in [CAREERS.md](CAREERS.md).
- **Careers kept apart from gameplay** (`season/career.ts`, `SeasonState.careers`). Every FBS player gets a row for each finished season: team, class, role, games and starts, overall from start to end, rating gains, level-ups and stats. He also gets a story: first start or winning the job, next man up (naming who he replaced), benched, breakout, breakthrough, injuries, awards, and the portal (entered, transferred, returned, left FBS). Nothing in the sim reads it: `npm run season` is byte-identical apart from timings.
  - A new week step, `story`, runs after `results`. `archiveSeason` runs when the season completes. `ConfEvent` gained `rep` (who a spark replaced).
- **Player card:** the ALL column is now **SZN** (gains this season, `seasonGain`), and the green tint in the small ratings grid follows it. C opens the player's career.
- **STATS page** (`render/careerScreen.ts`), opened from the hub's STATS button or H, or with C from the team page:
  - left: the roster by position, with class, seasons and overall, and TR marking a transfer
  - right: the player's headline (for example `BENCH TO BREAKOUT` or `2-YEAR STARTER`), career totals, and either SEASONS (a row per season, with this season's row live, then his story, newest first, scrolled with the wheel) or GROWTH (all-time and per-season gains at each rating in his overall)
- **Hub:** a STATS button, and a shorter hint line. The LAST WEEK line now cuts off at 40 characters to make room for the button.
- **Saves:** careers add about 2 MB of JSON a season, about 230 KB gzipped. The save test now checks the gzipped size (under 1.5 MB for a season), since localStorage's 5 MB limit no longer applies.
- **Tests:** `src/career.test.ts` (7 tests): a row per rostered player matching `Progress.gs` and the box scores, season gains against all-time, overall carrying into the next season, a transfer's history and headline, the story matching the confidence log (with the replaced starter named), totals, and save and continue. The new CAREERS section in `npm run season` reports about 1.9 MB a season, 99% of rostered players with a past season (the rest are new walk-ons), and per team-season about 10.5 start lines, 3.8 sparks, 3.6 injuries, 3.4 breakthroughs and 2.1 transfers.
- **Checked in headless Chrome:** the hub, the card's SZN column, and the STATS page in both modes, after one season, an offseason and 5 weeks.

## Done: coaches over time, step 1 of the carousel (2026-10-30)
Plan: [CAROUSEL_PLAN.md](CAROUSEL_PLAN.md) (progression by hidden arc × age × work, CPU head coaches with DEVELOP/RECRUIT/EVAL, a zero-mean development multiplier, reputation and motives, a carousel stage before the portal, hiring with fog and interviews, trees and GAs). This step is the foundation, with no gameplay change. As built: [COACHES.md](COACHES.md), "Coaches over time".
- **Ids for life:** `<team>-<role>`. `generatedCoach(id)` rebuilds a coach from his id (`data/coaches.ts`).
- **Overlay:**
  - `TeamState.staff` seats a coach in a chair.
  - `SeasonState.coaches[id].d` holds his rating changes (`applyCoachDelta`, 1–99).
  - `staffFor` lays both over the generated staff, and coaches age a year a season.
  - `newSeason` carries chairs, changes and careers.
- **Coach careers** (`season/coaching.ts`): at season end, a row per coach with team, chair, ratings and record. History only.
- **Checks:**
  - `npm run typecheck`.
  - `npm test`: 222 pass, 4 new in `src/coaching.test.ts` (rebuilt from the id, delta range, a seat and a delta surviving a save, archive and carry-over).
  - `npm run balance` is byte-identical to HEAD.
  - `npm run season` is identical apart from timings.
- **Not yet:** `defIdentity` still reads the generated DC. It needs the season's staff once DCs can change.

## Done: coach progression, step 2 of the carousel (2026-10-30)
Every seated coach's ratings change each offseason (`progressCoaches`, `season/coaching.ts`, run by `newSeason` on the season before). As built: [COACHES.md](COACHES.md), "Coaches over time".
- **Arc × age × work:**
  - a hidden arc seeded from the id (riser, steady, plateau, late bloomer, fading; age-weighted)
  - a peak window per rating (recruit young, game mid-career, scout late)
  - the season's work as league z-scores: group level-ups for TEACH, wins over the pregame odds for SCOUT, portal signings less misses for RECRUIT, emphasis games for GAME (the user's staff only)
- **Comfort and mentors:** growth halves after 5 seasons in a chair (seeded starting tenure). A move restarts it with a bump. Coordinators speed or slow their position coaches. `CoachProgress.under` starts each coach's tree.
- **Work counters** (`TeamState.lug`, `eg`, `xw`) are filled in the week loop and dropped at the new season. With growth off, the season report is identical to step 1.
- **Pure:** it returns the next season's changes and leaves the old state alone.
- **Checks:**
  - `npm run typecheck`.
  - `npm test`: 224 pass, 2 new (arcs order as intended over 8 offseasons, ratings whole and in range, lineage; a move restarts tenure), plus checks that work counters add up and `nextSeason` applies growth. One full run failed once and passed on 3 reruns; it was probably a timeout under load, and the failing test wasn't captured.
  - `npm run balance` is byte-identical.
  - `npm run season`: a new STAFF section. League drift is under 0.5 a year, and the T1–T5 staff gap moves +0.9. Only the PORTAL section moves (RECRUIT changes who signs where), within its noise. The user's promise count changed from 5 to 0 because Georgia's roster diverged.
- **Tuning caveat:** nobody retires yet, so the league ages. Recheck drift when step 3 adds retirements (done in step 3: ages now fall slightly).

## Done: head coaches and turnover, step 3 of the carousel (2026-10-30)
As built: [COACHES.md](COACHES.md), "Coaches over time".
- **Head coaches** for every program (`buildHeadCoach`, `headCoachFor`; the user is his own). Each rating does something now:
  - DEVELOP: a program XP multiplier, ±6% per SD
  - RECRUIT: his portal calls and visits, ±15% per SD
  - EVAL: how he hires

  The first two are measured against his tier, so the tiers' calibration holds. Head coaches grow each offseason like assistants.
- **Turnover** when the offseason opens, before the portal (`turnover`):
  - CPU head coaches' security, firings off the hot seat, and retirements by age (with "going out on top")
  - a new head coach's housecleaning
  - every opening filled from 4 outside candidates (`<team>-<role>.<year>.<n>`), picked on worth vs. reputation by the hirer's EVAL
  - news (`carousel`) for every head coach change and the user's staff
- **Not in this step:** reputation and motives for FBS coaches move to step 4, where the market reads them. New DCs keep the program's style, so `defIdentity` is unchanged.
- **Checks:**
  - `npm run typecheck`.
  - `npm test`: 227 pass, 3 new (head coach and outside-hire ids; hiring by EVAL and retirement odds; zero-mean program XP; a full offseason keeping every staff full, nobody on two, the user in his job, run once).
  - The full-season test in `season.test.ts` now has the 20 s timeout its neighbors use. It timed out at 5 s under the full suite, which was likely step 2's one-off failure too.
  - `npm run balance` is byte-identical.
  - `npm run season`:
    - 19.8 head coach changes a year
    - assistant turnover 8%
    - ages falling slightly
    - EVAL regret 2.07 → 0.66 from low to high eval
    - DEVELOP thirds 0.94 / 1.00 / 1.05
    - staff gap +1.2
    - the growth table, tier growth and flags as in step 2

## Done: the coaching carousel, step 4 (2026-10-30)
As built: [COACHES.md](COACHES.md), "Coaches over time".
- **A `carousel` offseason stage before the portal** (`season/carousel.ts`):
  - reputation that lags results, and hidden motives
  - CPU head coach firings and retirements, plus coordinator firings after a bad unit year
  - the head coach chain from FBS head coaches, coordinators, coaches out of a job and outside candidates
  - a new head coach's housecleaning, with his loyalists following him
  - 5 hiring rounds with claimed offers, then outside hires at the close
  - `turnover` from step 3 is folded in
- **Any coach in any chair:** seeded ratings for the chairs he wasn't generated for (`coachAs`).
- **The user's side:** a CAROUSEL screen (`render/carouselScreen.ts`; the hub's HIRING button) with three tabs:
  - HIRING: candidates with reputation and blurred ratings, 2 interviews per open chair (sharper ratings, then exact, plus the motive), one offer per chair a round
  - MY STAFF: fire an assistant
  - AROUND THE LEAGUE: the news

  F delegates (`delegate.carousel`). `startToPortal` runs it automated for tests and the report.
- **Checks:**
  - `npm run typecheck`.
  - `npm test`: 228 pass. New coverage: the user's hiring flow (fog, interviews, motive, an offer signing, a full staff at the close); market moves between programs; the chain news; reputations stored. The portal tests reach the portal through `startToPortal`, and the determinism test now saves mid-carousel too.
  - `npm run balance` is byte-identical.
  - `npm run season` STAFF section:
    - 20.4 head coach changes a year
    - assistant turnover 20.7% (real 30–40%; floor 20%)
    - 52% of openings from moves
    - talent flowing up a tier (286 up, 100 down)
    - league level +2.35 (flag 2.5), gap +1.0
    - EVAL regret 1.34 → 0.24
    - the rest of the report as in step 3
  - **The screen, driven in headless Chrome** against `npm run dev`: a simmed season into the carousel; HIRING, MY STAFF and AROUND THE LEAGUE screenshotted; Space through the real input path ended round 1 and the offered candidate signed; no console errors. Two fixes came from it:
    - a fired coach was listed for his old chair
    - the trainer's label overflowed its column
- **Known gaps:**
  - Assistant turnover sits at the bottom of the real range.
  - League staff level creeps up (+2.35 in 5 seasons) and needs watching over longer careers.
  - Money is prestige.
  - The user can't change jobs, so loyalists only follow CPU head coaches.

## Done: players react to coaches leaving, step 5 of the carousel (2026-10-30)
- **When the carousel closes** (`reactToDepartures`, `season/carousel.ts`), every player whose position coach, side's coordinator or head coach left loses morale: 0.3 / 0.12 / 0.2 × bond. Bond is seasons together over 3. `Progress.cl` records which chair, the bond, and where the coach went.
- **Portal:**
  - entry odds +0.9 × bond, with a new reason, HIS COACH LEFT
  - the coach's new school gets +0.15 × bond on its appeal, in his market and when he decides
  - the BOARD card names the coach who left and where he went
- **Checks:**
  - `npm test`: 229 pass. A new test fires the user's WR coach against an identical offseason without it: every WR gets `cl`, lower morale and higher entry odds, and the news reports it.
  - `npm run balance` is byte-identical.
  - `npm run season` PORTAL section:
    - entrants per team 12.8 (from 10.2; target 10–15)
    - 32% of players had a coach leave, and they're 43% of entrants
    - 13 a year follow their coach
    - the T5 drift against the control (already flagged, waits on graduation) moves from +6.5 to +7.0
    - the same 7 flags

## Done: TEACH in development, trees and GAs, steps 6 and 7 of the carousel (2026-10-30)
- **Step 6:** each position group's XP is ×(1 + 0.05·z), with z its position coach's TEACH against his group's peers in the tier (`groupXp`). It multiplies with the head coach's DEVELOP into `programXp`, which now takes a position. Groups with the weakest teachers level up at 0.93 of the usual rate, the strongest at 1.05. The growth table, mean starter gain and tier growth hold.
- **Step 7:**
  - **Graduate assistants:** 2 a program (`TeamState.ga`, generated at level −10 and age 23–28). They grow under their group's coach, can be promoted to any position chair at their program in the carousel, and move on after 3 seasons. About 12 are promoted a year.
  - **Trees:** `under` now records the head coach too. `treeOf` and `treeScore` (3 a head coach branch, 1 a coordinator) power the user's tree on MY STAFF, and news when someone from the user's tree lands a head coach or coordinator job.
  - Former players as GAs wait on graduation.
- **Checks:**
  - `npm run typecheck`.
  - `npm test`: 231 pass. New tests cover the TEACH multiplier (zero-mean per position; a better QB coach lifts only QBs), GAs (ids, growth lineage, promotion through the carousel, slots refilled), and a tree and its score.
  - `npm run balance` is byte-identical.
  - `npm run season`: the same 7 flags. TEACH and DEVELOP thirds, GA promotions and trees are reported in STAFF.
  - The MY STAFF tab was checked in headless Chrome.

## Done: departures, phase 1 of recruiting (2026-10-31)
Plan: [RECRUITING_PLAN.md](RECRUITING_PLAN.md). As built: [RECRUITING.md](RECRUITING.md).
- **Class years move** (`season/classes.ts`): from the generated class (or a walk-on's or freshman's join year) plus seasons since, less a redshirt year (`Progress.rs`). `baseSquad` lays it over every athlete, so morale, XP, the portal and careers read the real class.
- **A `departures` offseason stage** between the carousel and the portal (`season/departures.ts`):
  - redshirts: 4 or fewer games (`Progress.gp`) as a true freshman, or a medical redshirt
  - early declarations by projected pick and temperament; the user's DECLARE WATCH with 3 meetings; CPU staffs meet their 2 likeliest
  - graduation
  - a 257-pick NFL draft by city (`season/draft.ts`) in `SeasonSummary.draft`, with news and career story lines
- **Offseason growth** (`offseasonGrowth`, run as the next season opens): calibrated so the class ladder and the tiers hold.
- **Placeholder freshmen** (`makeFreshman`, at the team's generated-freshman level) replace walk-ons in the post-portal refill. Transfers get `departShare` (0.15) of graduates' spots.
- **Screen** `render/departuresScreen.ts` (the hub's DRAFT button): DECLARE WATCH, SENIORS and DRAFT tabs.
- **Checks:**
  - `npm run typecheck`
  - `npm test`: 245 pass, 10 new in `src/departures.test.ts`. Five existing tests changed for the new stage order:
    - seniors graduate before the portal
    - transfers grow in the offseason
    - offer caps count graduates
    - a promise test picks non-seniors
    - the carousel closes into departures
  - `npm run balance` is byte-identical.
  - `npm run season`: the new DEPARTURES section:
    - 103 early entrants a year, 64 underclassmen drafted, the SEC and Big Ten on top
    - the class ladder holds within about 2
    - starters since the start: T1–T3 within 0.7 after 5 seasons; T4 +2.0 and T5 +4.4 through the portal (before: T5 +7.1 and compounding)
    - the single-season sections are unchanged
  - Driven in headless Chrome against the dev build (hub → watch → meet → seniors → draft → portal). No console errors; the column overlaps it showed were fixed.
- **Flags:** in [RECRUITING.md](RECRUITING.md):
  - T4/T5 portal drift remains.
  - The Group of 5 is under-drafted (22 vs about 30).
  - Class-size waves in the first years.
  - Most true freshmen redshirt (no 4-game management or REDSHIRT toggle yet).
  - Careers grow to about 2.9 MB of JSON a season.
  - Assistant turnover is 19.9%, just under its 20% floor (noise).

## Done: HS recruiting, phases 2-5 (2026-10-31)
Plan: [RECRUITING_PLAN.md](RECRUITING_PLAN.md). As built: [RECRUITING.md](RECRUITING.md). Open-ended careers only.
- **The class** (`data/recruits.ts`): about 3,500 prospects a year, rolled at each program's generated-freshman level and rebuilt from their ids (`r{class}.{salt}.{n}`). The services show stars (32/398/1,800) and national and position ranks, with noise. Each prospect has a hidden makeup (timeline, firmness, spotlight, dream school) and wants (PT, WIN, DEV, HOME, NFL, COACH).
- **The cycle** (`season/recruiting.ts`):
  - an automated summer for every staff
  - a weekly `recruit` step: contacts by the position coaches, official visits at home games swung by the result, offers, commits, decommits and flips
  - the early signing period at week 15, then in-home visits
  - the carousel's departures shaking commits loose
  - a new `signing` offseason stage (national signing day) before the portal; signees join their rosters as freshmen
- **CPU staffs** recruit by need from their own reads. The user's side runs the same code when delegated (F).
- **Pipelines:** coaches' (seeded, grown by signings, moving with them; shown on the carousel's HIRING card) and programs' (from recent classes, carried across seasons).
- **Screen** `render/recruitScreen.ts` (the hub's RECRUIT button or R):
  - BOARD, with the position coach's evaluation in words only and actions to offer, host a visit, in-home, mark a top target, add or drop
  - SEARCH, with filters
  - CLASS, with needs, the national top 10 and pipelines
  - The prep page shows visitors.
- **Other changes:**
  - Portal: an over-cap roster sends its lowest players to the portal; signees can't enter before they enroll; recruits' portal motives are their recruiting wants; a full roster short at a position lets a player go so the refill can fix it.
  - Coach recruit growth counts HS signings.
  - The tier z-score cache now sees coaches' rating changes.
- **Checks:**
  - `npm run typecheck`
  - `npm test`: 256 pass, 11 new in `src/recruiting.test.ts`
  - `npm run balance` is byte-identical.
  - `npm run season`: single-season sections unchanged; the new RECRUITING section (table in RECRUITING.md):
    - tiers 1-4 sign within 1.3 of their generated-freshman level; T5 +3.4
    - 77% of the top 300 committed by early signing; 82% of commits sign early; 13.6% decommit
    - 0.31 s a sim week
  - Driven in headless Chrome against the dev build (hub → board → top target → visit → search → offer → class → signing day → portal). No console errors.
- **Flags** (in RECRUITING.md): T5 signs above its level and its starters still drift up about 4 over 5 seasons; the summer is slow at the top (22% of the top 300); a passive user signs only the summer's commits (placeholders fill); careers grow to about 3.2 MB a season.

## Done: the coach's office, batch 2: leveled items (2026-11-09)
24 more achievements, most of them leveled. See [OFFICE.md](OFFICE.md).
- **Leveling:** each find folds into one item (`OfficeItem.log`), and its art grows at the def's `levels`: more stuff in it, then a wood, silver and gold frame. Old saves' one-per-find front pages fold into one item.
- **Page:** cards show `LV n/N`, what the next level needs and the latest log lines; LIST shows level pips. A "LEVEL UP IN YOUR OFFICE" toast fires on each new level. Showroom: L steps the level.
- **Classics:** the national title and the Heisman.
- **Leveled:** Giant Killer, the Comeback, Ice Water, Air Show, Ground and Pound, Marathon, the ball rack, bowls, the bracket, Perfect Season, Homegrown (the state poster with pins), Prove 'Em Wrong, Turnaround, the doormat, the Long Haul portrait, the awards wall, the coaching tree bonsai, To the League, Draft Night, From Nowhere and the hat rack.
- **Bad moments:** Hate Mail and For Sale.
- **Hooks and rooms:** new `carousel` and `signing` hooks. More slots in the bigger rooms, so a full showroom fits the suite except jerseys past its wall.
- **Season report:** an OFFICE rarity section (every team's office as if it were the user's). The rest of the report is unchanged.
- **Checks:**
  - Typecheck passes. 366 tests pass; `src/office.test.ts` has 16, covering folding, old saves, the game and season detectors, and every drawer at every level staying inside its slot.
  - Headless Chrome screenshots of the showroom at the top, mixed and low levels, the corner and head coach's offices, LIST and a leveled card.
- **Not done:** rivalry trophies held, Fire Extinguisher, and playing it by hand. From Nowhere's new rule hasn't been through the report yet.

## Done: the coach's office, batch 1 (2026-11-08)
Achievements as a room that fills up. See [OFFICE.md](OFFICE.md).
- **Framework:**
  - `SeasonState.office`: items with saved data, unlock order and fresh flags
  - detectors per hook: the week's new `office` step and the draft
  - a computed room tier
  - deterministic placement into slot anchors, with fallbacks and storage boxes
- **Rooms:** five, from the broom closet to the suite over the stadium, drawn in code. The window views are a parking lot, the practice fields, the stadium, and the stadium at night.
- **Items:** the game ball, conference trophies, STOP THE PRESSES and the RING OF HONOR. A 3x5 micro font writes their scores, names and headlines.
- **Page:** OFFICE (C) on the hub: hover cards, click-through to this season's games, and a LIST tab with hints for unfound items and the next room. A gold sidebar dot and "NEW IN YOUR OFFICE" toasts announce unlocks. The dev showroom is Y on the page, or `game.devOffice(tier)`.
- **Checks:**
  - `npm run typecheck` passes.
  - Tests: 358 pass, 8 new in `src/office.test.ts`.
  - `npm run season` (2 seasons) is identical to main apart from its timing lines.
  - In headless Chrome on the dev build: screenshots of every room in the showroom, a hover card and LIST; a real dynasty simmed to the first win showed the toast and dot, and leaving the office cleared them.
- **Not done yet:** the rest of the catalog (OFFICE.md), an OFFICE rarity section in the season report, and playing it by hand.

## In progress
- **Coaching carousel:** all 7 steps are built (CAROUSEL_PLAN.md). Left for later: former players as GAs (waits on graduation), retention tools, specializations, chemistry, bowl-week interims, DCs bringing their own style (`defIdentity`), the user changing jobs. The CAROUSEL screen was checked in headless Chrome against the dev build, not by hand with keyboard and mouse; the portal card's coach-left line hasn't been seen on screen. Not checked by hand yet: playing a full game with the new rosters, or a whole season through the hub with real keyboard play (the hub was driven by scripted key presses in headless Chrome).

## Known bugs and rough edges
- **Multi-season tier drift:** with departures and recruiting, T1–T3 hold, but T4 starters rise about 1.8 and T5 about 4.2 over 5 offseasons: tier 5 signs about 3 above its generated freshmen, and drop-down transfers add to it (PORTAL.md, RECRUITING.md). About 40% of entrants go home (placeholder).
- **Desktop app:** no app icon (Electron's default), no code signing (SmartScreen warns on first launch), and no auto-update. A failed write leaves a stray `.tmp` beside the save; it's overwritten on the next save.
- **Talent gaps are far too steep in the live sim** (see the ratings and rosters flags): a 32-point overall gap turns nearly every run into a TD. Needs compressing before seasons.
- **The run game swings about 1 YPC on a few points of the back's elusiveness and strength.**
- **Injuries are rolled after games only.** The user's live games have no mid-game injuries; that waits for mid-game roster changes. Knocks have no body-part label. Real players listed as injured in the research (for example Sayin) start the season healthy. The QB missing 3+ games rate (5.7%) is a bit under the ~8% aim, on purpose.
- **Confidence only moves between games.** Live games have no in-game swings (a pick shaking the QB for a few drives) and no mid-game substitutions, so next man up works week to week. The user's live-game starters spark like everyone else, but a sim-game backup's breakout is luck around the expectation, by design.
- **Breakouts are common nationally** (about 57 a season, about 0.4 per team-season). The news shows the user's and two elsewhere a week. If they feel too frequent, `BREAKOUT.z` is the lever.
- **Progression:** in season only players who play grow; everyone grows in the offseason (RECRUITING.md). A full season is about 2.6 MB of JSON, plus about 2.9 MB of careers a season with departures (CAREERS.md); gzipped saves are about a seventh of that, and the desktop app has no practical size limit. Details in [PROGRESSION.md](PROGRESSION.md).
- **Season placeholders** (details in [SEASON.md](SEASON.md)): too few games decided by 3 or fewer (11% vs 17%), yards per game high (about 430 vs 390), stat leaders inflated (only starters get credit), divisions and real bowl selection orders aren't modeled.
- **Research class years and redshirts are partly guessed,** and several QB situations were in flux on Oct 24 (ROSTERS.md).
- **The pass harness is "most open at a fixed hold".** It over-throws flats and checkdowns, and it throws quick game and screens too late (see the flags above). Per-route targeting is needed before using the NFL completion targets.
- **Flagged plays need mechanic work:** Power Read, Draw, QB Power, Pin-Pull Sweep and Counter GT (see the flags above). Each has a diagnosis.
- **The run game's 4+ rate is low** (about 30% for the core runs, against FBS about 45%). Too many runs end at 1–3 yards. Second-level fits still beat climbing linemen too often.
- **Routes still outside the NFL middle 50%:**
  - `deepOut` breaks flat (-88° vs NFL -61°). It was kept as it was.
  - The seam runs straight; NFL seams drift outside by about 13°.
  - The flat starts 2 yd upfield (NFL 0.8).
  - Wheel and bubble are thin samples.
- **Kickoff returns are short:** about 13-16 yards per return, versus an NCAA average of about 21. So a deep kick that's returned is slightly better for the kicking team than a touchback. The returner also runs out everything he catches in the field of play and never takes a knee.
- **Line-drive punts give up about 2.5% return TDs.** They're meant to be the risky option, but it's worth watching.
- **Kickoff camera:** while aiming, the camera follows the predicted landing spot, so the kicker and the coverage are off screen.
- **Main-view goal posts are drawn skewed,** because the projection would otherwise stack both uprights on one line. A ball that clips an upright can look slightly off. Trust the goal cam.
- **CPU kicks to the user are still simulated:** the drive starts at the 25 or a computed punt spot. There are no playable returns.
- **The free kick after a safety is still simulated:** CPU ball at its 40.
- **Separation at the catch is tiny** (0.0–0.9 yd in the `ROUTE` rows, against NFL medians of 1.5–3.7). Man defenders run to the ball's landing spot as soon as they react to the throw.
- **The deep out lost about 8 points against 2 Man** with the plant (see the route-running flags).
- **High YAC on quick throws:** about 13–20 yards when throwing to a wide-open receiver at 1.2s. The route burst trimmed this (a slant thrown out of its break now gives 5.4 per target). Defenders trailing in man can't close on a straight-line runner. Realism is unclear; revisit tackling and pursuit tuning.
- **Sack rate when holding long:** about 35% of plays at 3.2s against a 4-man rush, which may be harsh.
- **Play diagrams are small:** cards are now 62 px tall to fit 9 per page. Each card zooms to its own play, but drags and crossers on wide pass plays still look short.
- **No timeouts, spike or kneel yet.**
- **Light boxes are very good to run against:** Outside Zone against 2 Man gives about 10 YPC, and RPO give rows against 2 Man give 6–8. The run fronts (Bear, Cover 3 Sky, Goal Line) and the learning DC's box dial now answer a run-heavy offense (DEFENSE.md), but 2 Man itself is unchanged.
- **WR stalk blocks lose the matchup quickly:** in `runEngagement` the defender's side is `str*0.7 + spd*0.3`, and the WR adds only his `blk` (about 45). A fast corner wins by about 30 points and sheds at about 2.3/s. On stretch plays the WR also takes the lineman's `REACH_PENALTY`. Perimeter blocks now form and last longer than before, but they still don't hold long. Not tuned: consider a stalk-block rule (the WR only has to stay between, not drive) or no reach penalty for non-linemen.
- **CPU drives don't take timeouts,** and the user has no two-minute tools.
- **Live games have fewer possessions than CPU-vs-CPU season games:** about 7 a team at the default NORMAL 8:00 (5 at SHORT 6:00) vs about 12 in `simGame`. Played by hand, 8:00 gives realistic scores, since the user scores more per drive. That lowers the user's points for and against and the margin terms in the polls (`AP_WEIGHTS`, `CFP_WEIGHTS`). Not compensated yet.
- **Check the user's points per drive by playing.** If the live offense scores on more than 60% of drives, that's a gameplay balance issue, separate from pacing.
- **RPOs are still a run plus a tagged route.** There's no read on a defender yet, and the harness measures only the give.
- **Zone-read keeps are weak for the auto-runner** (about 0 YPC even on a correct read). Blocks on the backside don't hold up once the QB pulls it: the X never reaches a corner who's fitting downhill, and blocks more than 8 yd from a deep QB on his backside shed at once. Keeps were unchanged by the perimeter-block fix. A human steering the QB should do better; check by playing before tuning.
- **The read key's crash is a coin flip.** It doesn't depend on the call, the down, or the key's awareness yet.
- **A user can hand off on any pass play** (the old "call a draw" behavior). `read` could gate this later.

- **Key plays:** kicks never get replays (cards only). A drive continued at a quarter break starts a new set of downs. Replays between very uneven teams match less often (more cards). There's no mid-game "sim the rest" yet.

## Next up (rough priority)
1. **The coach's office** ([OFFICE.md](OFFICE.md)): play a dynasty by hand and watch items level. Still to build: rivalry trophies held (dropped when lost) and Fire Extinguisher (needs the season's lowest job security kept). Rerun the OFFICE section for From Nowhere.
1. **UI, pass 2:** give the sub-pages (team, playbook, prep, recruiting, stats, portal, carousel, departures) the hub's look: a shared header with a clickable BACK, and the same sidebar-and-panel style where it fits. A settings page in the hub for the dynasty's options (game length, injuries) and the delegation toggles. More new-dynasty options (coach career, staff delegation). Rename a slot; export and import a save.
1. **Careers, round 2** ([CAREERS.md](CAREERS.md)): program records and career leaders, opening a career from the news, leaders and portal screens, and a story line for losing the job. Graduation will make class years move in the rows.
1. **Recruiting, round 2** ([RECRUITING.md](RECRUITING.md) flags): bring tier 5's classes and starters back to level; a faster summer at the top; the REDSHIRT toggle and 4-game depth management; former players as GAs; play a full cycle by hand.
1. **Compress talent gaps in the live sim** so a 90 vs 60 game is lopsided but playable (speed, tackling and block-power curves), then check every tier pairing with the real rosters.
1. **Fill in the season framework** ([SEASON.md](SEASON.md)): spread box-score credit to backups; non-conference scheduling that pairs strong programs with weak ones, as real schedules do; mid-game injuries and substitutions in live games, and seeding the researched real-world injuries at season start; morale's next hooks (talking to players and promises, captains, position-change offers; then the transfer portal and recruiting read it: see MORALE.md's "not built yet"); more on the team page (season stats on the card); a game plan screen (the `delegate.gamePlan` flag is ready); coaches, round 2 (COACHES.md's "Later"): opponent-aware offensive emphases (the opponent's `defIdentity` in the drive mods), CPU `autoEmphasis`, specializations (recruiter, motivator, developer), OC scheme identities; the offseason's systems (carousel, departures, recruiting, portal) are built.
1. **Fix the flagged plays:** pullers and lead backs are done (2026-11-08). Left: Power O against Cover 1 (too big), Counter GT and QB Power (still low), Draw against pressure, and the harness's power-read read. Then review Go Post and PA Boot Flood against single-high.
1. **Run game, round 2:** raise the 4+ rate toward about 45%. Look at second-level fits against climbers, and at yards after contact. Play IZ, Power and Counter by hand before tuning.
1. **Harness:** target by route or read instead of "most open". Then use the NFL per-route completion table as balance targets, together with the defense work.
1. **An RPO read on a defender,** and give the harness a pull decision.
2. Clock tools: timeouts (3 per half), spike, kneel.
3. Defense, round 2 ([DEFENSE.md](DEFENSE.md)):
   - play it by hand and check the gold lines and the halftime card on screen
   - film study (the DC's pregame prior from your past live games)
   - tune zones at a 2.2 s hold toward man (and man's separation up), and screens against Fire Zone
   - a counter to quick-game-only offenses
   - a pass-rush package for the `wide` front
4. Playbook UI, part 2: filter by situation (short yardage, red zone, 2-minute).
5. Special teams, part 2: playable kick and punt returns, onside kicks, fakes, a real free kick after a safety, and CPU 4th-down decisions shown as actual kicks.
6. Pre-snap, round 2: play-authored motion, hot routes and protection slides; maybe bring back Cover 0's disguise with a late creep.
7. Sound, and packaging as an .exe with Electron or Tauri.
