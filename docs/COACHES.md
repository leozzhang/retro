# Coaching staffs

Every program has a staff: an OC, a DC, nine position coaches and a head trainer. Their ratings:
- **Scouting:** how much of the weekly scouting report each coach finds, and how precisely.
- **Projects:** a position coach's projects; his SCOUT is also his eye for hidden upside (below).
- **The DC's style:** the DC carries the defense's style (aggressive, balanced or soft).
- **The DC's in-game adjustments (ADJUST):** how fast and how well the CPU defense learns your offense during a live game ([DEFENSE.md](DEFENSE.md)).

Recruiting effects, coaches over time and the carousel are below and in [CAROUSEL_PLAN.md](CAROUSEL_PLAN.md).

| Piece | Where |
| --- | --- |
| Staffs: roles, ratings, generation | `src/data/coaches.ts` (`buildStaff`, `STAFF`) |
| Emphasis table | `src/data/emphasis.ts` (`EMPHASES`, `GROUP_POS`, `GROUP_SLOTS`) |
| Emphasis effects, practice tags | `src/season/emphasis.ts` (`EMPHASIS`, `emphasisMods`, `snapEdge`, `practiceTags`) |
| Report tiers and precision | `src/season/scouting.ts` (`SCOUT_TIERS`, `pctAt`, `suggestEmphasis`) |
| A season's staff | `staffFor` in `src/season/world.ts` |
| Staff page | sidebar STAFF and the program page's STAFF tab (`src/render/staffScreen.ts`, `Game.updateStaffPage`) |
| Room credit | `src/season/roomCredit.ts` (`ROOM`, `roomCredits`, `coachPicks`, `blendPicks`) |
| Bios | `src/season/coachBio.ts` (`BIO`, `coachBio`, `coachStops`) |
| Projects, upside, trust | `src/season/projects.ts` (`PROJECT`) |
| Terms, loyalty, staff calls | `src/season/terms.ts` (`TERMS`), `src/season/carousel.ts` (`willParts`, `interestOf`, `readOf`, calls) |

## Staffs
Staffs are generated from the team id and never stored, like rosters (`buildStaff`, cached).
- **Level:** a program's level is `STAFF.base + perPrestige × prestige` (40 + 0.4 × prestige), plus a per-program spread (`levelSd` 6). Each coach's ratings scatter around it (`ratingSd` 7), clamped to 30–95.
- **Ages:** 32–66.
- **Names:** from the player name pools.
- **`staffFor(state, id)`:** the season's staff, with chairs and rating changes laid over the generated one, the way `squadFor` does for rosters (see "Coaches over time").
- **The OC's style** (`ocIdentity`, `data/offStyles.ts`; [PLAYBOOKS.md](PLAYBOOKS.md)) comes from his id, never stored:
  - A program's own OC runs its profile's style.
  - An outside hire runs the hiring program's style 60% of the time, and otherwise a style drawn from the league.
  - He keeps it wherever he goes.
  - His style fixes the book the user calls from (`ocBook`) and the season sim's pass share (`autoGamePlan`).
  - The STAFF page and the carousel's OC card show it.

### Coaches over time
Head coaches, offseason growth, and the coaching carousel (plan: [CAROUSEL_PLAN.md](CAROUSEL_PLAN.md)).
- **Ids for life:** a coach's id is `<team>-<role>`, the staff he was generated on, or `<team>-<role>.<year>.<n>` for outside candidate `n` for that chair in the offseason after `year`. `parseCoachId` reads one back; `generatedCoach`, `generatedHeadCoach` and `anyCoach` rebuild him.
- **Chairs:** `TeamState.staff` maps a role (`HC` included) to the coach in it, when that isn't the generated coach.
- **Rating changes:** `SeasonState.coaches[id].d`, carried wherever he coaches, within 1–99 (`applyCoachDelta`).
- **`staffFor`** lays both over the generated staff (cached), and `headCoachFor` over the generated head coach. A coach seated in a new chair takes that role. His ratings for it are his own where he has them; the rest (a coordinator made head coach, say) are seeded around his own level, SD 5 (`coachAs`, `ROLE_KEYS`). A DC keeps his style, or takes the program's. Ages go up a year each season past the one he was generated for (`from`, else `CALENDAR.year`).
- **Coach careers** (`season/coaching.ts`, `SeasonState.coachCareers`): when a season completes, every coach (head coaches included) gets a row with team, chair, ratings at the season's end and the team's record. It's history only, about 1,800 rows a season.
- **Offseason growth** (`progressCoaches`, run by `newSeason` on the season before; tuned with `COACH_GROWTH`). Each rating of each seated coach, head coaches included, changes by arc × age × work, in whole points:
  - **Arc** (hidden, seeded from his id, young coaches lean riser and old ones fading):
    - riser: +1.4 a year, up to 20 over his generated rating
    - steady: +0.3, up to 8
    - plateau: flat
    - late bloomer: flat until a move or 2–6 seasons in, then +1.8, up to 16
    - fading: −0.5, and he ages 1.5× as fast
  - **Age:** each rating has a peak window: scout and eval 48–68, teach and develop 40–58, game 44–57, recruit 34–50. Below it he gains 0.3 a year; past it he loses 0.3 plus 0.06 a year past the window, up to 1.5.
  - **Work** (counted in the season, `TeamState.lug`, `eg`, `xw`; z-scores against the league, within ±2):
    - teach: his group's level-ups per player, against the same group league-wide (×0.8)
    - scout: wins over the pregame odds (`winOdds`) a game (×0.4), a stand-in for reads that came true
    - recruit: portal signings less half the misses (targets he built interest with who signed elsewhere) (×0.8)
    - (position coaches no longer carry GAME; the head coach's GAME grows from arc and age alone)
    - a head coach's develop: the program's level-ups per player (×0.8); his recruit: the program's signings less misses; his eval: no work
    - a coach hired this offseason did none of the season's work
  - **Comfort:** after 5 seasons in one chair growth halves. Starting tenure is seeded (0–8), so some coaches start comfortable. A move restarts it, with +1.
  - **Mentor:** a position coach grows up to 15% faster under a coordinator 25 scout over his tier's mean, and up to 15% slower under a weak one. It's measured against the tier so mentoring doesn't widen the gap between tiers. `CoachProgress.under` keeps everyone he has worked under (his coordinator, or a GA's position coach, and his head coach): his place in coaching trees.
  - It returns the next season's changes and leaves the old season alone, so it gives the same result however often it runs.
- **Head coaches** (`buildHeadCoach`, `<team>-hc`, on the stream `hc:<team>` at the program's staff level, aged 40–68). The user is his own team's head coach. Each rating has one job. DEVELOP and RECRUIT are measured against the head coaches in the same tier (z-scores within ±2, `HEAD_EFFECT`), so programs within a tier spread apart while the league and its tiers stay calibrated. GAME is measured against the whole league. Sized so a coach can be named as the reason a team moved (docs/MOVERS.md):
  - **DEVELOP:** the program's XP multiplier, +0.12·z (`programXp`, into `progressTeam`). It adds to the position coach's TEACH term below (+0.08·z), so the league's mean stays 1
  - **RECRUIT:** three effects:
    - his calls', visits' and in-homes' interest, ×(1 + 0.3·z) (`headRecruit`)
    - half the COACH want in HS recruiting and half a position coach's pull in the portal (`RECRUITING.head.coach`, `PORTAL.headCoach`)
    - his board's floor, raised 1.5 per z (`RECRUITING.head.aim`), so a great recruiter chases better players
  - **EVAL:** how he hires: true worth over reputation (`hire`)
  - **GAME:** game day and scheme. In CPU games the team's offense and defense get +1.0 overall per SD of his GAME against every FBS head coach (`COACH_EDGE`, `coachEdge`, through `simGame`'s `coach` option). The pregame odds `winOdds` and the wins-over-odds work `xw` include it. Drawn last on his stream, so the older ratings didn't move. He has no work for it, so luck doesn't inflate it. The user's games run through the engine and don't read it.
- **The coaching carousel** (`season/carousel.ts`), the offseason's first stage, before the portal. Tuned with `CAROUSEL`, `TURNOVER`, `WILL`, and `HEAD` in `data/coaches.ts`.
  - **Reputation** (`CoachProgress.rep`, `repOf`): his worth plus a seeded error (SD 8) to start. Each offseason it moves 30% of the way to what the world saw: his program's staff level plus 6 per SD of his unit's results. Those are points scored for the offense, points allowed for the defense, wins against expectations for a head coach, and wins for ST and the trainer. A stacked roster flatters its coaches. Losing a job costs 4. An outside candidate's reputation is 3 under his worth's.
  - **Motives** (hidden, seeded, `motiveOf`): climber, lifer, mercenary, homebody, loyalist or winner, 25% climbers and 15% each of the rest. `willing` scores a move by motive: a base; per level up the ladder (position coach, coordinator, head coach); per 20 prestige up; per win share up; ±home region (homebodies); and −0.8 for an assistant job under a hot-seat head coach. Noise SD is 0.3, and he takes the move over 0.1. A coach out of a job takes nearly anything, but he's put off by big steps down (−0.5 per 20 prestige). Outside candidates always say yes.
  - **Opening:**
    - CPU head coaches' security moves by wins against `expectedWins` (6 a win). It starts at a seeded 30–85, and at 60 for a new hire. Under the hot seat (25) after 2 seasons, he's fired at 50% odds.
    - Retirement for everyone but the user: 0.4% a year under 60, then 3% plus 2.5% a year past 60 (up to 50%), certain at 76. A big year (3 wins over expected) adds 12% at 56+.
    - A CPU head coach fires his OC or DC at 50% after a season more than 1 SD under the league on his side of the ball.
  - **The head coach chain** (`headChain`, instant): openings fill best program first. The pool is FBS head coaches at programs 5+ prestige smaller, coordinators at programs no more than 30 smaller, coaches out of a job, and 3 outside candidates. The athletic director picks among the willing, 30% on worth and 70% on reputation. A hire from FBS empties his chair, and an emptied head coach chair joins the chain.
  - **A new head coach** keeps each assistant at 30%. His loyalists from his old staff follow him into the chairs he opened.
  - **Hiring rounds** (5, `carouselRound`): every open assistant chair gets one offer, best program first. A CPU staff calls around and offers the best candidate who'd listen, by its head coach's eval; it doesn't offer a coach another CPU staff already has an offer out to. The user's offers compete with anyone's. Each candidate takes his best offer if he'd move for it, and a move empties his old chair for the next round.
    - **Pools** (`poolFor`): the same chair at a program 5+ prestige smaller; for a coordinator job, his side's position coaches at programs no more than 20 smaller; in-house promotions; the best 12 by reputation. Plus 4 coaches out of a job (never back to the program that let them go) and 3 outside candidates.
  - **The close** (`closeCarousel`): chairs still open go to the best outside candidate.
  - **Outside candidates** (`outsideFor`) are built from their ids at the program's staff level plus a tier shift: −9, −7.5, −6, −4, −2 for T1 to T5. The FCS is a real pool for a small program, not for a big one. They're younger: assistants 29–48, head coaches 38–58.
  - **The pick** (`hire`) weighs true worth by the hirer's eval (30 → 0, 95 → 1) and reputation for the rest.
  - **The user's side** (the CAROUSEL screen, `render/carouselScreen.ts`; the hub's HIRING button):
    - **HIRING:** each open chair's candidates show reputation and where they are now. Their ratings are ranges as wide as the user's eval leaves them ((100 − eval) / 4, 2 to 14). There are 2 interviews per open chair: one halves the ranges and reveals the motive, a second makes the ratings exact. One offer per chair a round.
    - **MY STAFF:** fire an assistant to open his chair.
    - **AROUND THE LEAGUE:** the offseason's coaching news.
    - F hands hiring to the staff (`delegate.carousel`). `startToPortal` runs the carousel delegated, for tests and the report.
  - Every head coach change, coordinator firing, and the user's staff changes make the news (`carousel`) and open the next year's feed. `CarouselState.log` records every hire.
  - **Players react** (`reactToDepartures`, at the close, from who sat in every chair when it opened, `CarouselState.was`):
    - **Bond:** seasons together over 3, from 1/3 to 1. Together is the shorter of his seasons on the team (since he transferred in, else his class) and the coach's seasons in the chair. A coach who recruited him and coached him for years hurts most.
    - **Morale** drops by 0.3 × bond for his position coach, 0.12 for his side's coordinator and 0.2 for a head coach. The biggest one counts, and `Progress.cl` records it (chair, bond, and where the coach went).
    - **In the portal:** his entry odds rise and the coach's new school pulls him ([PORTAL.md](PORTAL.md)).
    - **For the user:** firing an assistant shakes his room, and the news says how many took it hard.
- **Checked by** the STAFF section of `npm run season` (the portal report's career, 5 offseasons), as of 2026-10-30:
  - **Growth** (assistants seated all 5 offseasons): risers +5 to +6.5 a rating, 75% up 4+; plateau flat to −2; fading −1 to −6, 33% down 4+. By age, the young gain and the 60+ lose teach, game and recruit. Their drift a year is at most +0.5.
  - **Turnover:** 20.4 head coach changes a year (real about 20–25). Assistant turnover is 20.7% a year (real about 30–40%; the floor is 20%). Chairs opened: moves 52%, let go 29%, retired 13%, fired 6%. They were filled by FBS coaches 33% (promotions 4.5%), coaches out of a job 21%, outside 47%.
  - **Flows:** FBS moves by tier go up 286, same 215, down 100.
  - **Ages:** assistants 48.6 → 46.7, head coaches 55.3 → 53.4.
  - **Staff level:** the league +2.35 over 5 seasons (flag at 2.5); the T1–T5 gap +1.0 (flag at 1.5).
  - **EVAL:** worth given up against the best candidate is 1.34 under 55 eval, 0.86 at 55–69, 0.24 at 70+.
  - **DEVELOP:** level-ups a player run 0.95 / 1.03 / 1.01 by the head coach's develop, bottom / middle / top third.
  - **The rest of the report:** unchanged from step 3: the growth table, starter gain by tier, and the 7 flags already known.
  - **Step 6 (TEACH):** level-ups a player run 0.93 / 1.02 / 1.05 by his position coach's TEACH factor, bottom / middle / top third. The per-position growth table and mean starter gain (1.39) hold, and starter gain by tier is unchanged.
  - **Step 7:** 12 GAs promoted a year (3.4% of hires). The user's tree is 6 after 5 seasons; the league's biggest is 42.
  - **Tuning history:** the first pass filled 79% of chairs from outside, because the best of several noisy outside reputations beat real coaches. Then every staff called the same free agents. Claimed offers, weaker outside candidates, and a tier-based outside shift made the market work while keeping the gap and level in bounds.
- **TEACH and development** (step 6 of the plan): a position group's XP is also ×(1 + 0.05·z), where z is its position coach's TEACH against the same group's coaches in the tier (`groupXp`). A great QB coach lifts his QBs, and the league and its tiers stay calibrated. TEACH also still steers an emphasis's level-ups (`coachFactor`).
- **Graduate assistants** (step 7; `GA` in `data/coaches.ts`, `TeamState.ga`, `gasFor` in `season/world.ts`):
  - 2 a program, with ids `<team>-<group>.<year>.ga<n>`. They're generated at the staff level −10, aged 23–28 (so mostly risers), with a group they lean to.
  - They grow each offseason under that group's coach, with no work of their own.
  - In the carousel, they're candidates for any position chair at their program, and they always accept. On the HIRING tab they show as YOUR GA.
  - They move on after 3 seasons, and new ones fill the slots at the close.
  - Some are former players (below).
- **Coaching trees** (step 7):
  - `treeOf(root)` lists the coaches who have worked under him and now sit at another program. `treeScore` counts 3 for a head coach on it and 1 for a coordinator.
  - The user's tree shows on MY STAFF.
  - A hire from the user's tree to a head coach or coordinator job elsewhere makes the news ("your 2nd head coach branch").
- **Still reading the generated staff:** `defIdentity` (`data/identity.ts`) reads the generated DC's style. New DCs keep the program's style, so that's still right. It needs the season's staff once a DC brings his own.

**Ratings.** Every one changes something:

| Rating | Who has it | What it does |
| --- | --- | --- |
| SCOUT | everyone | Which report items his section finds (`SCOUT_TIERS`), and how precise his tendencies are (`pctAt`). A position coach's eye for talent: whether he sees a player's hidden upside (PROJECTS, below) and recruiting's MORE IN HIM evaluations |
| TEACH | position coaches | His group's XP ×(1 + 0.05·z) against his tier (`groupXp`), how hard a project's level-ups are steered, and a second project slot at 75+ |
| RECRUIT | position coaches | How much interest he builds with a transfer-portal target each round ([PORTAL.md](PORTAL.md)). Drawn on its own stream (`staff-recruit:<team>`), so every other rating is unchanged |
| RECRUIT | coordinators | His DRAW with recruits and transfers on his side of the ball (Coordinators, below). Drawn on its own stream (`coord-recruit:<id>`), so every other rating is unchanged. A coordinator's overall is now the mean of SCOUT and RECRUIT |

**ADJUST** (`dcAdjust`, `data/coaches.ts`) is the DC's in-game rating:
- It's his SCOUT plus a spread of his own (SD 0.8 × the rating SD), seeded by his id. Film study and in-game reads are the same skill.
- It isn't stored and isn't in `Coach.r`, so his worth in the carousel (`coachWorth`), hiring and `npm run season` don't change.
- It grows when his SCOUT does.
- In a live game it sets how fast his defense learns your offense (`game/defBrain.ts`).
- The prep page's OC report shows the opposing DC's ADJUST as FAST (70+), STEADY or SLOW (50 or less), a tier-2 item.

**The DC owns the style.** `defIdentity` reads `buildStaff(team).DC.style`. The DC is generated with the same seeded style the program had before (`defStyle`, tested for every team), so identities, live calls and `balance.txt` are unchanged.

**By program tier** (`npm run season`):

| Tier | Mean scout | Section coaches finding tier 2 | Finding tier 3 |
| --- | --- | --- | --- |
| T1 | 78.6 | 100% | 55% |
| T2 | 71.0 | 89% | 26% |
| T3 | 63.3 | 65% | 7% |
| T4 | 56.7 | 39% | 1% |
| T5 | 51.5 | 18% | 0% |

## Scouting by staff quality
- **Sections:** each report section belongs to a coach (`ScoutSection.role`: OC, DC, WR, OL, QB, trainer, ST). The header shows his name and SCOUT.
- **Hidden items:** an item shows when his scout reaches `SCOUT_TIERS` for its tier (tier 1 always, tier 2 at 60, tier 3 at 78). The rest are counted in `hidden`, and the page shows `+2 MORE: A SHARPER EYE WOULD FIND THEM`.
- **Precision** (`pctAt`), for the OC's and DC's tendency numbers:
  - exact at 75+ scout
  - `~30%` (to the nearest 10) at 55–74
  - words below 55: RARELY, SOMETIMES, OFTEN, MOSTLY
- **Staff picks use only what was found.** Each play-suggestion rule fires only if its read is visible:
  - press rate and cushions: the OC at tier 2
  - the speed and route edges: the WR coach at tier 2
  - the run side: the OL coach at tier 3
  - Shells and the zero-blitz rate are tier 1, so they always count.

## Weekly emphases (retired from the UI)
Picking an emphasis every week was a chore: the user clicked whichever one was suggested. Its game-day effect hasn't reached any game since the engine took over every snap (ENGINEDRIVES.md, phase 4). **PROJECTS replaced it** (below). The code stays (`season/emphasis.ts`, `DriveMods` in the drive sim) and `TeamState.emph` is never set, so every team practices on STANDARD. Its calibration notes are in git history.

**Position coaches no longer carry GAME** (it only fed the emphasis's game-day effect). Its draw in `buildStaff` and `hireFrom` stays and is discarded, so every rating after it is as before. Their overall is now the mean of SCOUT, TEACH and RECRUIT.

## Room credit belongs to the coach (`season/roomCredit.ts`)
The NFL pull recruits and transfers read (`nfl[g]` in `buildBoard` and `recruitSchools`) used to be the program's alone: its draft picks by group over the last three drafts, plus `haloPicks`. Now it's a blend: `(1 - ROOM.coach) × program + ROOM.coach × scale × coach`, where `coach` is the credit of the group's position coach today, wherever he earned it.
- **Credit** (`roomCredits`): every player drafted, named a national name (attention) or a Heisman finalist credits each coach who coached him, by the share of his seasons at that school the coach was in the chair. The position coach gets the full share, the side's coordinator `coord` 0.3, the head coach `head` 0.2. Chairs by year come from the coach career rows (`chairsByYear`).
- **It moves with him.** A WR coach who sent three receivers to the draft at Boise takes that pull to his next job, and Boise's WR pull drops by his half.
- **`scale` 1.25** was fit so the league's mean `nfl` holds (a coach's own credit averaged 0.79 of his program's).
- **`coach: 0` is the control**, the old values exactly (tested).
- The STAFF page shows it (OVERVIEW: ROOM CREDIT), and the gold dot in the staff list marks a coach carrying some.

## Coaches with a past (`season/coachBio.ts`, display only)
`coachBio(id)`, seeded by his id and cached:
- **Playing career:** a school near his program's prestige and region, a position that fits his chair, years, a line (WALK-ON, RESERVE, STARTER, 4-YR STARTER, ALL-CONFERENCE), sometimes NFL seasons and a city.
- **Stops before the save:** from the end of his playing days (and NFL years) to his hire, about one stop every 3.6 years, stepping down the ladder as it goes back (`STEP_DOWN`). The first stop is GA or quality control. Outside hires' early stops are labels (FCS, NFL, DIVISION II, HIGH SCHOOL HC). A stop's record comes from the real `data/fbs/history.ts` when it covers every year of the stop.
- **Stops since the save** come from `coachCareers`. `coachStops` merges both.

## STAFF page (sidebar STAFF, hotkey K; also each program page's STAFF tab)
`render/staffScreen.ts`. The program page's STAFF tab is the same page, read-only for other teams.
- **Left:** HC, OC, DC, the position coaches, trainer and GAs: role, name, age, years in the chair, overall, and a gold dot for room credit.
- **Hover:** terms with a dotted underline explain themselves in a floating box (`render/tooltip.ts`): the ratings, YRS, OVR, the dot, REPUTATION, ROOM CREDIT, PIPELINES, PROJECT, BOND, POT, HUNCH and the rest. The page carries no explanation text of its own.
- **Links:** players (projects, the room, players he coached) open their cards; a coach in a tree opens his card on his program's STAFF tab while he's on an FBS staff (`coachHome`), and isn't a link once he's out of coaching. The user's head coach reads YOU everywhere.
- **Card tabs:**
  - **OVERVIEW:** each rating, colored, with what it does (the job) and its change since last season; the head coach's effects (team XP ×, recruiting interest ×, game-day edge); a position coach's scouting reach and group XP ×; the OC's style or the DC's; ROOM CREDIT (last three drafts); pipelines; his project and past projects.
  - **CAREER:** where he played, then every stop, newest first, with records.
  - **ROOM:** PROJECTS (slots, his pick and how sure he is, the PROJ buttons on your team), then his room: overall, potential, years together and BOND (the larger of the time bond and trust), and the players he sent to the NFL.
  - **TREE:** who worked under him and where they are now; who he worked under.

## PROJECTS (`season/projects.ts`)
Each position coach names **projects** for the season: one, two with TEACH `twoAt` 75+ or the TWO PROJECTS term. The user's are set at camp from his pick (`suggestProjects`), changed freely before the first game and once a group after it. CPU staffs keep their coaches' picks, so the league plays the same rules.
- **XP:** a project takes `take` 8% of his roommates' game XP (`progressTeam`), so the room's total is unchanged. It's a real cost to the others.
- **Hidden upside** (`upsideOf`, seeded by id, never shown): most players have none. The odds run from 32% at potential 60 down to 7% at 88, ×1.25 for freshmen and sophomores, ×1.2 for 2-stars. Of those, 28% have 9–15 points and the rest 3–8.
- **Unlocks:** each level-up while a project, with upside left, has a 35% chance to raise his potential 1–3 points (`Progress.pot`, `Progress.pu`), up to his upside. The user's unlocks make news (`PROJECT: NAME POTENTIAL 71 TO 74. COACH SAW IT IN HIM`) and a Week Wrap moment, THE PROJECT (kind `project`, tier 2, one card a player for the week's whole rise, none if he broke out that week: [STORYLINES.md](STORYLINES.md)). The coach's page counts them.
- **Confidence:** a project who played gets `PROJECT.conf` +0.03 confidence a week ([CONFIDENCE.md](CONFIDENCE.md)).
- **A player can ask to be one:** the meeting promise PROJECT (kind `develop`, [MEETINGS.md](MEETINGS.md)) is kept by his games as a project (`Progress.pjn`, counted in `progressTeam`). Promised in season, he goes on his group's projects at once; promised in the offseason, he goes first in next season's picks (`withPromised`).
- **The leaving list** shows a gold P by a project's name, and his card says `PROJECT OF J. HILL: 12% TO LEAVE, 31% IF HE WEREN'T` (`EntryOdds.held`, [PORTAL.md](PORTAL.md)).
- **SCOUT is his eye for talent** (`PROJECT.sight`): whether he sees a player's upside (`seesUpside`: 15% at SCOUT 30 to 95% at 95; fooled by none 30% down to 5%). It was a separate EYE rating at first; folded into SCOUT so position coaches carry three ratings that all do something (SCOUT, TEACH, RECRUIT; GAME, which did nothing for them, is gone too). His pick goes to a player he sees upside in, else to the young player with the most room. How sure he is: HUNCH, FAIRLY SURE (55+), CONVINCED (75+). It also adds MORE IN HIM THAN HIS RANKING to recruiting's position-coach evaluations.
- **Trust** (`Progress.ct`, toward the coach `ctc`): +0.03 a week as his project, +0.015 a level-up under him, +0.08 an unlock; a project dropped mid-season loses 0.25. The carousel's bond is the larger of the time bond and trust, so a coach's projects react most when he leaves (`REACT`, below).
- **The portal** (`projectTerm` in `entryOdds`): a project whose coach is still here is held by `REACT.project` 1.2 × trust, weighed by his temperament (team-first players more, proud ones less), less if he's buried on the depth chart and proud, less if he wants to win and is losing. A buried player who wasn't close to the coach who left gets a fresh start under the new one (`REACT.fresh` 0.4 × (1 − PT) × (1 − bond)), never more than the leaving pushes him.
- **`PROJECT.on` false is the control** (no projects; plays the same as before, tested).

## A new hire brings his work (`carriedInterest` in season/recruiting.ts; `coachedPull` in season/portal.ts)
- **Recruits:** uncommitted, unsigned prospects carry `RECRUITING.carry.group` 0.35 of their interest in the old school to the new school of the position coach who moved, and `head` 0.15 of every group's for a head coach. The old school keeps its interest.
- **Transfers:** a player in the portal who was coached by a staff's coach anywhere gets `PORTAL.coached.v` 0.12 of appeal toward that school, fading by `fade` a year, ×`project` 2 for his former projects.
- **`carry: 0`** and **`coached.v: 0`** are the controls.

## Coordinators (`season/coordDraw.ts`)
A coordinator runs a whole side of the ball, so recruits and transfers read him more broadly and more weakly than a position coach. Before this his only rating was SCOUT, and nothing in recruiting or the portal read him: a high-OVR coordinator bought nothing.

**His DRAW** (`coordViews`, `COORD`): RECRUIT 0.5, reputation (`repOf`) 0.3 and his side's room credit 0.2 (drafted players, national names and Heisman finalists he coached as coordinator over the last 3 drafts), each a z-score against the coordinators in the program's tier, blended and z-scored again (within ±2.5). By tier, like the head coach's effects: reputation and RECRUIT track the program's level, so a league-wide score would pull talent up the tiers. Centered, so the league and its tiers are unchanged and only programs within a tier spread apart. +1 is about the top sixth of his tier.
- **Recruiting:** each group on his side gets `COORD.recruit` 0.1 × draw, times the prospect's wants DEV + COACH + half NFL (a new slot in `RSchool.fg`).
- **Portal:** `COORD.portal` 0.1 × draw × the player's motives DEV + half WIN (0.25 widened the T1-T5 gap against the control by 1.8 in one career; 0.1 held it), in `appeal` and in `entryOdds`'s stay and market. His own players see it too: a strong coordinator keeps his side as well as drawing to it.
- **A new hire's buzz** (`COORD.fresh` 0.5): in his first cycle, a draw above his tier's average counts 1.5 times (and on the hiring card).
- **Scheme pull** (`SCHEME_PULL`, `COORD.scheme` 0.03): the OC's style and the DC's style add a little at the positions they feature (air raid QB and WR, power RB, OL and TE, an attacking defense DL...) and take a little where they use least, centered by group across the league.
- **Staff churn:** coordinator changes over the last 3 seasons (and the chairs as they stand now), past the first, cost `COORD.churn` 0.04 each in every recruit's and transfer's appeal. Shown as STAFF TURNOVER.
- **He brings his people:** uncommitted prospects on his side carry `COORD.carry` 0.2 of their interest in his old school to his new one; commits on his side react to his leaving at bond `COORD.coachLeft` 0.35 (the decommit and the interest following him); a transfer he coached as coordinator anywhere gets `COORD.coached` 0.06 toward his school, fading like the position coach's.

**His leaving shakes the players who grew under him** (`coordBond`, `reactToDepartures`). A coordinator's bond is 0.4 × seasons together (`bondOf`) plus 0.6 × the overall the player gained in the seasons that coordinator ran his side, over 8. A riser is bonded; a veteran who stood still barely is. The push on portal entry is by chair, `REACT.entryBy` (group 0.9, coordinator 0.7, head coach 0.6) × bond, and when more than one of his coaches left the next biggest adds `REACT.stack` 0.4 of its own; the morale hit stacks the same way. It's stored on `Progress.cl.x`, with the coach in `cl.c` for the leaving list's line (HIS OC J. SMITH LEFT: HE GAINED +7 UNDER HIM).

**Why firing every year doesn't pay:** each new hire's draw is only as good as he is; the risers who trusted the old one are the likeliest to leave; the fired coordinator takes his side's recruits to his new school; and churn costs appeal. The season report's COORDINATOR CHURN part plays the same careers with the user firing both coordinators every offseason against keeping them.

**Shown:** recruit and portal cards (YOUR OC J. SMITH (AIR RAID): DRAW +1.4, SCHEME +1 FOR WR, and STAFF TURNOVER when it costs), the leaving list's line, the STAFF page (RECRUIT's job DRAW +n, DRAW, SCHEME PULL, the side's drafted players, STAFF TURNOVER; HIS ROOM lists his side by bond with GAIN), and the hiring card (DRAW +n, and the line on what follows him).

**`COORD.on` false is the control:** no draw, scheme or churn, no coordinator carry or pull, and the old reaction to a coach leaving (tested).

## The carousel: hiring and keeping (`season/carousel.ts`, `season/terms.ts`)
The carousel's rules are in [CAROUSEL_PLAN.md](CAROUSEL_PLAN.md). What the user sees and does:

**The hiring card** (HIRING tab, per candidate):
- **INTEREST** in your job: EAGER, OPEN, ON THE FENCE, LUKEWARM or COLD. It's his score for your offer, with the terms on it, read through your eval (an error up to `WILL.readSd` 0.8 at eval 0, halved by the first interview, none after the second). Adding a term he wants moves it.
- **ALSO A CANDIDATE AT:** the open CPU chairs whose pool he's in.
- His résumé (players drafted from his rooms, projects and the upside they found, his last two stops), and pipelines or the OC's book.
- What follows him, a green line kept at every interview stage (`bringsOf`, `bringsLine` in season/terms.ts), counted by the chair he's leaving (his group; his side for a coordinator; everyone for a head coach), the way the carry and the portal count it: HE IS RECRUITING 3 PROSPECTS HARD (1 4-STAR+) for the uncommitted prospects with his school in their top three, and 18 IOWA PLAYERS HE COACHED COULD FOLLOW HIM IN THE PORTAL for that school's players he coached from that chair (PORTAL.md, "Following a coach"); both together, shortened, when both apply.
- **First interview:** ratings fog halved, his motive and **what he asks for** (`asksOf`: one or two terms, from his motive and chair).
- **Second interview:** exact ratings, and his read of your job: **LIKES** and **WORRIED**, the biggest parts of his score in words (a step up, your standing, your record, home, your hot seat, your terms, your word, your tree).

**Terms** (no money in this game). Each one does something, is scarce, and is a promise:

| Term | For | Does | Scarce |
| --- | --- | --- | --- |
| ASST HEAD COACH | any assistant | holds him (`hold` 0.3) | one on the staff |
| SUCCESSOR | OC, DC | holds him hardest (0.6): he's waiting for your job | one on the staff |
| TWO PROJECTS | position coaches | a second project slot | none |
| RECRUITING LEAD | position coaches but ST | his contacts in his best pipeline state build ×1.3 interest | one lead a state |

- **In his score** (`willParts`): a term he asked for is worth `TERMS.asked` 0.5, one he didn't 0.1. A CPU school gives him one thing he asked for, implicitly (`TERMS.cpu` 0.25), so an offer of yours with no terms starts 0.25 behind for a coach with asks. Planning wins him, not a free bonus.
- **Also for your chairs only:** your word (0.6 per point of credibility over 0.5) and, for climbers, your tree (0.05 a point, at most 0.3: COACHES GET JOBS HERE). CPU chairs score exactly as before, so the league's calibration holds; a delegated carousel scores your chairs like a CPU staff's.
- **A term is given when he signs** (`grantTerms`) and held in `SeasonState.staffTerms`. Taking one back (`revokeTerm`; a new ASST HC or SUCCESSOR takes it from the last) breaks it: his loyalty −25 and your word −0.08. Terms leave with the coach.
- Left for later: PLAY-CALLER (needs a coordinator rating that matters on the field) and HIS GUY (a coordinator names a position coach you must hire).

**Loyalty** (`CoachProgress.loy`, your assistants, 0–100, 50 to start): +15 for a term he asked for, +5 for one he didn't, +5 for staying after a call, −20 for a block, −25 for a broken term. It holds him when a CPU school offers: `TERMS.loyal` 0.6 per 50 points over 50, plus the terms he holds.

**CALLS FOR YOUR STAFF** (MY STAFF tab; it opens there when calls are waiting): before each round, a CPU staff whose pick for an open chair is one of your assistants asks first (only when you run your carousel). For each:
- **LET HIM TALK** (the default): he takes the job if he likes it more than staying.
- **COUNTER:** give him what he asked for now (whatever's free to give). It's his if he stays, and counts again against the offer.
- **BLOCK:** he can't take a job this offseason; loyalty −20.

Kansas after one season (seed 5) drew three calls in round one and one later, which is about what a program losing assistants sees. Georgia, Boise State, Toledo and Utah drew none: nobody wanted to leave.

## Former players become coaches (`season/playerCoaches.ts`)
- **Who:** at graduation (`runDepartures`), an undrafted senior out of eligibility with a coach's mind (`mindOf`: temperament `lead`, team-first, starts to 36, trust in his position coach, ±`sd` noise) at least `PLAYER_COACH.min` 1. Each program keeps its best one with odds `odds` 0.35 a year.
- **Where:** only into a GA slot that opened this offseason: the generated GA the carousel's `refreshGAs` put there never arrives. So the number of GAs, their level (staff level −10) and the carousel are as before; he just has a name and a past. He works in his own position group's room.
- **His id** keeps his athlete id: `<team>-<group>.<year>.ga<n>.<player>`, the player's `-` written `~` (`playerCoachId`, `parseCoachId(...).player`). So he's rebuilt from his id like any coach, with his own name, aged 22–23. `SeasonState.pcoach` maps the player to his coach id, carried across seasons.
- **What shows:** his STAFF card's CAREER tab has his real playing career (STAYED ON TO COACH, a link to HIS PLAYER CARD); his LETTERMEN plaque says where he coaches now (`NOW: GA, KU`, then wherever the carousel takes him); the user's get a news line; the office's COACHING TREE counts them as branches ([OFFICE.md](OFFICE.md)).
- **From there** he's a GA like any other: he grows (young, so he leans riser), joins the carousel's pools, can be promoted and can climb.
- **`PLAYER_COACH.on` false is the control.** At the start every generated GA joined the same year, so few slots open in the first two offseasons; it settles once they move on.

## Later
- **PLAY-CALLER and HIS GUY terms** (above).
- **On hold from the brainstorm:** staff opinions, area recruiters, halftime adjustments, assistant awards, staff chemistry.
- **Specializations:** recruiter, motivator (morale), developer.
