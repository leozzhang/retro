# Program culture

Who a program is, as recruits, transfers and fans see it. There are four axes, each from −1 to +1, and **neither end is better**. Culture is earned from what a program does, not set with a slider, and it never decays: it only drifts when a program starts acting differently. It's the first part of the manager roleplay. The second, player meetings and the coach's word, is planned below.

| Piece | Where |
| --- | --- |
| Axes, facts, prior, builds, the read (`CULTURE`, `cultures`, `cultureOf`, `identityWords`) | `src/season/culture.ts` |
| Stored facts | `TeamState.bn` (healthy starters benched this season, counted in `moraleStep`); `YearWhy.ys`, `bn` (kept in each season's record by `closeWhy`) |
| The user's starting build | `SeasonConfig.build`, the PROGRAM BUILD row on the new dynasty's settings (`SETTINGS` in `game/game.ts`) |
| Shown | the IDENTITY card on a program page's OVERVIEW (`render/programScreen.ts`) |
| Tests | `src/culture.test.ts` |

**Status: read only.** Nothing in the sim reads culture yet, so the season report is unchanged.

## The axes

| Axis | − pole (word) | + pole (word) | Read from |
| --- | --- | --- | --- |
| build | DEVELOP (PATIENT) | RELOAD (RELOADING) | FR and SO share of starts (fewer → RELOAD); the roster's transfer share |
| room | FAMILY | COMPETE (CUTTHROAT) | healthy starters who lost the job, a game |
| style | DISCIPLINED (BUTTONED-UP) | SWAGGER (SWAGGERING) | nothing yet: it holds its start until incidents and the press exist |
| reach | HOMEGROWN | NATIONAL | the roster's share from the school's own state |

## The read
- Each fact becomes a z-score against all 138 programs, mapped through `tanh(factK · z)`.
- **Facts:**
  - The roster facts (transfer share, in-state share) are read off the roster as it stands, which already rolls as about a quarter of it turns over each year.
  - The season facts (young starts, benchings) are rolled over the season so far and the last three recorded seasons:
    - the season in progress weighs `live` × its share played
    - each recorded season weighs `decay` of the one after it
- **The start:** the user's BUILD if one was picked, otherwise the program's own prior.
  - The prior is a draw from the program's id (SD `priorSd`), plus a style lean from its offensive scheme (`scheme`: air raid toward SWAGGER, option and power toward DISCIPLINED).
- **Blending:** the start counts as `startSeasons` seasons of facts, so its weight is `startSeasons / (startSeasons + seasons played)`.
  - A program's own prior never falls below `tradition` (0.3): its character outlasts a few odd years.
  - A BUILD the user picked has no floor. It's only where he started.
- **Words:** the program is named by its strongest axes past `word` (0.2), up to three, or BALANCED.

## Builds (`BUILDS`)

| Build | build | room | style | reach |
| --- | --- | --- | --- | --- |
| PROGRAM DEFAULT | the school's own prior | | | |
| HOMETOWN HERO | −0.7 | −0.7 | 0 | −0.8 |
| PORTAL KING | 0.8 | 0.4 | 0.4 | 0.4 |
| OLD SCHOOL | −0.4 | −0.4 | −0.8 | −0.4 |
| SHOWTIME | 0.4 | 0.4 | 0.8 | 0.8 |
| BLUE-COLLAR | −0.8 | 0.4 | −0.4 | 0 |

## Measured (3 seasons, everything delegated, Iowa on PORTAL KING)
- **Spread:** p10 to p90 is about ±0.35 at the start and widens to about ±0.5 by year 3 on build and reach, and about ±0.45 on room.
- **Year over year,** across the 138 programs:
  - correlation 0.7–0.94 by axis
  - at most 2 programs a year flip sides (past ±0.2 both years)
- **Drift:** delegated Iowa left PORTAL KING within 2 seasons. By year 3 it read CUTTHROAT, SWAGGERING, PATIENT, because the staff plays its freshmen. The style axis still sits at its start.

## Next: effects (step 2)
Every pole gets a real upside and a real downside, each small and centered so the league's numbers don't move:

| Pole | Helps | Costs |
| --- | --- | --- |
| DEVELOP | morale holds when losing; underclassmen stay; DEV-want recruits | win-now transfers and PT-hungry portal stars like you less |
| RELOAD | portal stars and WIN/NFL wants | buried youngsters' patience is short |
| FAMILY | benchings hurt less; retention | backups' expectations run higher |
| COMPETE | backups accept their role; more breakout sparks | proud starters take benchings harder; more transfers out |
| DISCIPLINED | fewer incidents; tighter confidence swings | fewer hot streaks; spotlight recruits cooler |
| SWAGGER | bigger confidence highs; spotlight recruits | more incidents, bigger slumps |
| HOMEGROWN | HOME-want recruits; pipelines | smaller national reach |
| NATIONAL | wider board reach; NFL-want recruits | in-state kids feel less pull |

Hooks:
- a FIT term in recruiting and portal appeal (`season/recruiting.ts`, `season/portal.ts`)
- morale weights (`season/morale.ts`)
- the confidence range (`season/confidence.ts`)

Calibrate with `npm run season`.

## Then: player meetings and the coach's word
The full design is in the plan of 2026-12-11. In short:
- **Promises are judged loosely,** over stretches and never per game. They're about roles, development focus, spotlight, captaincy and scheme say, never exact touches. The outcomes are KEPT, BENT or BROKEN, with a warning first.
- **Negotiation leverage** is the player's market, which you read through your staff's SCOUT.
- **Credibility** is the coach's word as a lasting asset, read by recruits' COACH want and by transfers.
- **The retention meetings** (the portal's leaving list, the declare watch) are upgraded first.

## Open
- The OVERVIEW's BIG HEADLINES card is shorter (two headlines) to make room for IDENTITY.
- A new head coach doesn't shift his program's culture yet.
- The PROGRAM BUILD row's help line doesn't describe the build picked.
