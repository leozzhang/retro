# Program pages

Every team has a page that shows what its fans know: how the season is going, past records, titles, playoff and bowl history, the big news, and how the fan base feels. The user's own page is **PROGRAM** (H) on the hub. Any other team's page opens from a click on its name.

Everything here is **display only**. The sim never reads the history, the chronicle or the pulse, so `npm run season` and `npm run balance` don't move. A 2-season report diff came out identical apart from timing lines.

| Piece | Where |
| --- | --- |
| The world's history through 2025 | `src/worldHistory.ts` → `npm run worldhist` → `src/data/fbs/history.ts` (`TEAM_HISTORY`, type in `programHistory.ts`) |
| Each team's season in the dynasty | `SeasonSummary.teams` (`TeamYear`), written by `seasonRows` when the season completes (`season/season.ts`) |
| Seasons, trophies, coach tenure, news salience, the chronicle | `season/program.ts` (`PROGRAM`) |
| The fan pulse | `season/fanPulse.ts` (`PULSE`), its stories `season/fanStories.ts` (`STORIES`) |
| Why a program moved: the fans' one line | `season/programStory.ts` (`PROGRAM_STORY`), the facts in `TeamYear.why` |
| The page | `render/programScreen.ts`; the registry tab is `render/careerScreen.ts` |
| Clickable names | `render/links.ts` |

## The world's history
- **Generated** for the fictional world (docs/WORLD.md) by `worldHistory()` (`WORLD_HISTORY`, src/worldHistory.ts), seeded, and committed as `data/fbs/history.ts`; a test holds the file to the generator. Old history (national titles, top-award winners, conference titles, bowls, all-time records, lower-division titles) is drawn per team from its tier and prestige, calibrated to the real tiers' averages. 2014-2025 is played league-wide (records, a press top 25, conference champions, a 4-team then 12-team playoff, bowls), so champions agree between pages. The fields:
  - national titles (one a year)
  - lower-division titles, for some tier 4-5 programs
  - conference titles and the last one
  - playoff appearances
  - bowl record
  - top-award winners (generated names)
  - all-time record
  - the 2026 head coach's first season (`coachSince`)
  - the 2021–2025 seasons: conference, W-L, conference W-L, final press rank and the postseason in a few words
- The real history that was here before is on the `real-world-2026` git tag, for reference only.
- **Head coaches.** The game's coaches are fictional, so history seasons show no coach. `coachSince` gives the generated head coach his real tenure (a coach hired for 2026 is in year one), and his record there counts those seasons too (`priorRecord`): the real ones from `recent`, and before 2021 seeded ones around his recent win rate blended with the program's all-time rate. Once the carousel replaces him, tenure comes from `coachCareers`.
- **HISTORY setting.** It's a new-dynasty-only setting, HISTORY or FRESH START (`SeasonConfig.history`). FRESH ignores `TEAM_HISTORY`, so every page starts empty. Every head coach then starts in his first year at 0-0.

## The dynasty's history
- **Each season.** When a season completes, `seasonRows` records each team's:
  - conference, W-L and conference W-L
  - final AP rank
  - conference title game (played and won)
  - playoff seed and last round reached, and the national title
  - non-playoff bowl and its result
  - head coach (`YOU` for the user)
- **Postseason text.** `postText` writes the same short strings as the history ("W MAGNOLIA TITLE, L PLAYOFF QF").
- **Trophies.** They're the world's history plus these seasons. Every playoff game counts as a bowl, as most record books count them. First-round pro picks come from `history[].draft`, and the top award (`TROPHY`) from `SeasonSummary.heismanTeam`.
- **The chronicle** (`SeasonState.chronicle`). When the next season starts, `archiveChronicle` keeps each team's news from the season and offseason:
  - only items whose `newsWeight` is at least `PROGRAM.keepWeight` (3)
  - at most `perYear` (12) per team, the heaviest first
  - `years` (10) seasons in all
- **News weights (`newsWeight`):**
  - 10: national title
  - 9: Heisman winner
  - 8: head coach fired, hired or retired; first overall pick
  - 6: playoff field, title-game and bowl results
  - 5: new No. 1, first-round pick
  - 3–4: upsets, season-ending injuries, breakouts, top-25 commits, good transfers
  - 1–2: most weekly news
- **Headlines.** The page's BIG HEADLINES ranks items by weight, faded by age: 1.5 a season and 0.08 a week.

## The fan pulse
`fanPulse(state, team)` lets each signal that applies say one sentence, with a score from −1 (worry) to +1 (hope) and a weight. The core signals are in `season/fanPulse.ts`; the program's own stories are in `season/fanStories.ts` (`STORIES` holds their thresholds). The mood is the weighted mean of every signal, shown or not, stretched by 1.4. The label runs FURIOUS, FRUSTRATED, RESTLESS, UNEASY, STEADY, HOPEFUL, EXCITED, EUPHORIC.

**What's shown** (`pick`): up to 5 points (`PULSE.points`), by salience (|score × weight|) times a hash jitter of ±15%, so equal stories take turns.
- Every signal has a group: results, race, coach, players, rivals, peers, history, offseason or texture. The page shows one point per group. A group gets a second point only when no other group has anything left, and never a third.
- The calm "about where fans thought" results line is filler, used only when fewer than 3 other points exist.
- A point can name other teams (`TalkingPoint.teams`), and the page links them.
- On a 3-season run (seed 11), 95–128 of the 138 teams have a distinct set of points at each snapshot (preseason is the least varied). Every point fits the card.

**Kept for it.** `TeamYear` gains three fields, written by `seasonRows` (history only, and the sim never reads them):
- `rv`: the result against each rival in the regular season
- `big`: W-L against teams in the AP top 25 at kickoff, postseason included
- `close`: W-L in one-score games (8 or fewer)

The real 2021–25 seasons don't have these, so rivalry streaks and big-game records count from the dynasty's first season.

**Core signals** (`fanPulse.ts`):
- **results:** wins over what the fans expected (`fanBar`): 40% the pregame odds (`TeamState.xw`, kept for the staffs' scouting) and 60% (`PULSE.history`) the pace of the last 3 seasons, the latest weighted most. ±0.7 is clearly ahead or behind, ±1.6 far ahead or behind. A program that has been winning big (a recent win share of 0.7+, `PULSE.standard`) and keeps it up is "the standard": a hopeful line, not "nobody saw this coming" ("even better than the last few years" from 6 games when it's ahead of that pace). Falling 10+ points under a winning recent pace reads as a step back. With no past seasons the bar is the odds alone. Also what the record means at the program's tier: three losses at a T1, bowl eligibility at a T4–T5.
- **fade** (results group): the season falling apart (`fadeOf`). Either a hot start of 5+ straight wins, or an AP high point of No. 10 or better (the preseason poll counts) that has since fallen 12+ spots or out of the poll. Then 3+ losses and no more wins than losses. A fade replaces the record line, outweighs it (weight 3.2) and turns the coach's ahead into behind: 8-0 to 8-4 is a letdown however good 8-4 is on paper.
- **coach:** the head coach's tenure crossed with results.
  - Year one: honeymoon over, or ahead of schedule.
  - Years 2–3: still not turning the corner.
  - Year 8 and up: gone stale, or an institution.
  - Hot seat: security under `HOT_SEAT + 10`. For the user, only in coach career mode.
- **qb:** the starter's line, judged by his passer efficiency's rank among every team's leading passer this season (`PULSE.qbHot`, `qbCold`, `qbPicks`), not real-world numbers: the box score's attempts and YPA aren't on the real scale (see PROGRESS.md bugs). The top 15% or a breakout is the real deal; the bottom 10% with 3+ INT starts the QB debate.
  - Hope: a breakout, or 7.8+ yards an attempt with 2.5 TDs per INT.
  - Worry: 60+ attempts, 3+ INTs, and more INTs than TDs or a poor rate.
  - A young starter (FR, SO) weighs more. A five-star freshman or a real returning starter counts in the preseason.
- **heisman:** a winner, or a top-3 candidate from week 5.
- **injury:** a starter lost for the season (more for a QB).
- **race:** national champion, playoff field, CFP top 12, AP top 5, preseason rank, unranked T1–T2 in the preseason, conference title game, unbeaten in conference.
- **rival:** this season's rivalry game, with the streak when it's 2+.
- **last:** last week's upset loss, then a blowout loss by 24+, or a win over a better-ranked team. An upset (`upsetOdds`): favored by 72%+ (`winOdds` on today's rosters), or ranked and beaten by a team unranked or 6+ spots lower (the news's upset rule). It's weighed heaviest of the season's texture (2.6, or 3 at a T1–T2), so a fresh upset leads the talk. Losses at 82%+ (`PULSE.badOdds`) are a shock; the rest are a letdown. Past its week, a loss at 82%+ also counts as the lingering bad loss.
- **trend:** wins up or down 4+ over the last three seasons; still riding a title from the last two years; last year's playoff run.
- **drought:** a conference title drought, 10+ years at a T1 and 15+ at a T2. The real history gives the year but not the league, so the conference is named only when the record shows the title was won in it. Also a run of 3+ losing seasons (T3+).
- **class:** a top-10 recruiting class; a T1 class outside the top 25; a top-30 class at a T3+.
- **portal:** 3+ good players lost.

**Stories** (`fanStories.ts`):
- **Rivals:**
  - a streak of 2+ between meetings
  - the head coach's record against the rival: 0-2 or worse, or 3-0 and better. It's skipped when the streak already says the same thing.
  - rivalry week
  - the rival's season, as a rival no more than a tier below sees it: a national title, a playoff trip we didn't make, a top-10 rank, or a losing year (schadenfreude)
- **Coach story** (his run here, the real 2021–25 seasons included):
  - **Steady but stuck:** 4+ seasons, all winning, wins within 2 of each other, no title, at a T1–T3. At a T4–T5 the same run is praise.
  - **Big games:** 5+ games against ranked teams. 30% or worse is "can't win the big one"; 65% or better is "wins the big ones".
  - **Bowl runs:** 3+ postseason wins or losses in a row, from `post` (`bowlGame`).
- **Peers:**
  - **What could have been:** a conference mate or rival, no more than a tier apart, that hired its head coach the same winter as us. In the coach's first 3 years, with 4+ games each, the gap must be 25+ points of win share and 3+ wins. Regret needs us under 55% and them at 60%+. Gloating needs us at 60%+ and them under 40%.
  - **The old coach:** the coach before ours, now leading another program. Bitter if he left for a better tier. Awkward if he's 4+ games over .500 there; vindication if he's 4+ under.
  - **Poached:** last season's OC or DC is now a head coach elsewhere. It's said in the offseason, the preseason and the first 3 weeks.
- **Draft** (the latest draft, in the offseason, the preseason and the first 3 weeks):
  - the first overall pick
  - a first-rounder by name: at a T3+ it's rare and big; at a T1–T2 only a top-10 pick
  - the most picks in the nation (5+) or the conference (3+)
  - two or more first-rounders
  - a first-rounder in 3+ straight drafts
  - an early entrant who went in round 4 or later
  - a T1 with one pick or none
- **Texture** (this season, from week 3):
  - one-score losses: 3+, or 4+ once 10 games are played. Or 3+ one-score wins with at most one such loss.
  - a winning or losing run of 4+, or still unbeaten after 6
  - a top- or bottom-8 offense or defense in points a game
  - unbeaten at home (4+ games)
  - a loss to a team 2+ tiers lower, or one they were favored to win by 82%+, said once it's no longer last week's news
  - a win over a top-5 team, also said once it's no longer last week's news
- **History** (the real history plus the dynasty):
  - a national title drought of 25+ years, or none ever at a T1
  - a first playoff trip, or still waiting at a T1–T2
  - a bowl streak of 5+, bowl eligible for the first time in 4+ years, or no bowl in 5+ years
  - the most wins (8+) or losses (7+) in 4+ years
  - Heisman lore in the preseason
  - all-time win milestones (every 100)
- **Realignment** (its own group; only programs that moved, or whose rivals and conference mates did):
  - a move announced: a step up or down (the conferences' mean standing 6+ apart), the team to beat there (top 2 by standing), the bottom third worried, going independent
  - a rival joining our conference or leaving it, announced or in the first weeks; newcomers joining ours
  - a new conference (years 1–3): year one's place on paper in the preseason, the first league win, winless in league play, a title, a winning or rough first season, otherwise toned by the conference record
  - this season's games against the old conference's teams
- **Recruiting:**
  - five-star commits
  - the home state's top recruit (top 60 nationally): kept home, or lost to a rival or an in-state school of our tier or better
  - a portal arrival rated 85+

**Expectation** comes from tier and prestige: TITLE OR BUST, CONTENDER, BOWL TEAM or BUILDING.

**Wording.** Most signals have 2–3 wordings, picked by a hash of team, year and week, never `seasonRng`. The page caches the pulse per team, week and phase. Texts stay near 70 characters, two lines on the card.

## The page
- **Header:** the team's colors, rank, record, OVR, the head coach and his year, and the tabs (1-5, Tab or a click).
- **OVERVIEW:**
  - the fan pulse: mood, meter, expectation and what the fans are saying
  - the trophy case
  - last five seasons as bars: gold for a title, green for the playoff, dim for a losing year, faint for the season in progress
  - big headlines
- **SEASON:**
  - schedule and results
  - where they stand: conference place, AP now and its high, CFP
  - team leaders
  - staff and stars: HC, OC and DC, then the QB and the best starters
- **HISTORY:**
  - the all-time record, title years, playoffs, conference titles and bowls
  - Heismans and the dynasty's first-round picks
  - a season-by-season table, newest first, which the wheel scrolls. A dot marks a dynasty season whose facts stand out; hovering it shows the season's tag in the hint line ("+2.1 WINS OF LUCK", "NEW HEAD COACH", "9 TRANSFERS START", "NO. 4 CLASS ARRIVES")
- **NEWS:** this season's team news, then the chronicle, under season and week headers.
- **REGISTRY:** the PLAYER REGISTRY (formerly PLAYER STATS), for any team.

## Why a program moved
When a program is well off what's expected of it, the fan pulse says why in one line (`pulseWhy`, `season/programStory.ts`). Ohio State in the top 10 gets nothing. Ohio State unranked, or Georgia Southern in the top 10, gets a line. Display only.

- **The facts** (`TeamYear.why`, `YearWhy`). Taken for every team, in two halves:
  - **When a season opens** (`openWhy`, at the end of `newSeason`, into `SeasonState.pre`): healthy team overall `o0`, the starting QB, standing, and after a real offseason:
    - last season's starters back and lost (graduated, declared, transferred), from the careers' roles
    - a new QB
    - transfers starting, and the best of them
    - starters by the HS class they signed in here
    - the enrolling class's rank
  - **When it ends** (`closeWhy`): end overall `o1`, luck `lk` (`TeamState.xw`), the head coach and his year, his game-day edge `ge`, starter-weeks hurt, mean morale.
  - Old saves have none of this, so their lines come from the records alone.
- **The normal** (`normalOf`): the dynasty average (wins a 12-game season) of the `peers` (15) programs whose generated rosters are nearest its own, itself included. Before any season, it's a line fit of wins against talent (`winsFit`, slope `winsPerOvr`).
- **When there's a line.** A shift is worth explaining when either of these is off the normal:
  - the latest season (a season in progress counts after `liveGames`, 5) by `season` (3.5) wins
  - the last `span` (3) seasons' mean by `move` (2.5) wins

  After 3 seasons, about 22 of 138 programs had one.
- **The reason** (`whyProgram`). Every candidate is scored in wins a season, signed, and the strongest pushing the way the program moved is told, with a detail:
  - **Talent,** split by who fills each starting slot now against the generated roster's starter there (weighted like `teamRatings`, net of the league's drift, scaled to the measured talent):
    - the QB
    - transfers (the best one and his old school)
    - an HS class (its year and rank). A strong recruiter with a strong pipeline state tells it as his legend there.
    - holdovers from the old roster
    - walk-ons
  - **Development:** in-season growth against the league, and the head coach's develop when it's 1+ SD off.
  - **Luck:** for another program, a made-up reason off the field (`LUCK_UP`, `LUCK_DOWN`: a shoe deal, sleep pods, a stray dog; dorm construction, an NIL collective that didn't pay, a moved statue), after the one-score record when that's lopsided ("10-4 in one-score games, and the fans have a theory. ..."). They cite no numbers, so they never contradict the page.
    - A run keeps one story: the pick is keyed by the season the run, on this side of the normal, began.
    - `need: 'history'` stories go only to programs with prestige `PROGRAM_STORY.history`+, and `'underdog'` ones only to those below `underdog`.
    - The user's program never gets one: its luck is told by the one-score record when that's lopsided, else as bounces.
  - **The head coach's game-day edge.**
  - **Turnover:** starters back against the league, 3+ off.
  - **Injuries:** 1.8 times the norm or more.
  - **The locker room.** Morale −0.1 or lower, or 4+ starters lost to the portal, reads as "recent locker-room drama has the program unsettled", with a detail. High morale reads as a tight room.
  - **A new head coach:** a culture reset, or growing pains.
  - The details are picked by hash (team, year), so they're stable.
- **In the pulse:** the `why` point (its own group, weight `PULSE.whyWeight`). It always makes the five, pushing out the least important point.
- **News:** each preseason, `spotlights` writes PROGRAM SPOTLIGHT news (kind `spotlight`, weight 4, so the chronicle keeps it). It covers the `spotlight` (2) biggest risers and fallers over the span, never the user's program, each with its one line.
- **HISTORY:** a dot marks a finished dynasty season whose facts stand out. Hovering it shows the season's tag in the hint line (`seasonTag`: "+2.1 WINS OF LUCK", "NEW HEAD COACH", "9 TRANSFERS START").

## Links
- **What a click opens:**
  - a team name opens its program page
  - one of the user's players opens his roster card
  - another team's player opens that team's REGISTRY on him
- **Where they are:**
  - hub: STANDINGS, SCORES, POLLS, NEWS, HOME (the matchup, last game, news and conference table), SCHEDULE, LEADERS, AWARDS, PLAYOFF
  - program pages
  - the roster card's name (to the registry)
- **Matching news text.** `findSpans` matches school names and abbreviations of the item's teams, plus its teams' players' full names, longest first and whole words only, so "Georgia" never matches inside "Georgia Tech". `wrapSpans` never splits a name across lines.
- **Feel.** The canvas shows a pointer over a link, and a hovered link turns gold and underlined. Esc walks back through the pages opened, then to where the first was opened from.

## Not done yet
- Links on the portal, recruiting, carousel and departures screens.
- More pulse signals: senior leaders leaving; real rivalry series records before 2026 (the dynasty's own games only, by choice for now); pro careers (the game only knows the draft).
- The pulse doesn't feed morale or recruiting. It's flavor only, by design for now.

## The offseason's news, carried forward
The offseason's carousel and draft news (and the user's portal and signing-day stories) are copied into the next season's opening news (`toNextSeason`), with the year they happened (`NewsItem.year`). `newsYears` reads the year of each item. Old saves don't store a year on their copies, so for them a carousel or draft item at week 0 ahead of the season's first games' news counts as last year's. The program page dates these items by that year. The chronicle skips them, since they were kept under their own season. The next offseason's start drops them, so one offseason never shows two drafts.
