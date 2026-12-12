# Program culture

Who a program is, as recruits, transfers and fans see it. There are four axes, each from −1 to +1, and **neither end is better**. Culture is earned from what a program does, not set with a slider, and it never decays: it only drifts when a program starts acting differently. It's the first part of the manager roleplay. The second, player meetings and the coach's word, is planned below.

| Piece | Where |
| --- | --- |
| Axes, facts, prior, builds, the read (`CULTURE`, `cultures`, `cultureOf`, `identityWords`) | `src/season/culture.ts` |
| Stored facts | `TeamState.bn` (healthy starters benched this season, counted in `moraleStep`); `YearWhy.ys`, `bn` (kept in each season's record by `closeWhy`) |
| The user's starting build | `SeasonConfig.build`, the PROGRAM BUILD row on the new dynasty's settings (`SETTINGS` in `game/game.ts`) |
| Head coaches | `headLean` (each coach's lean from his id), `coachTerm` (rolled over his seasons in the chair); the hire's news names it (`season/carousel.ts`) |
| The sim's read | `simCulture`: as the season, or the offseason's stage and round, opened; all zero with `CULTURE.fx.on` off |
| Effects | the fit in recruiting (`cultureFit`, `prospectLean` in `season/recruiting.ts`) and the portal (`portalFit`, entry odds in `season/portal.ts`), morale (`moraleDrivers`, `moraleStep`), confidence (`updateConfidence`'s rate) |
| Shown | the IDENTITY card on a program page's OVERVIEW, with the facts against the FBS average and the head coach's lean (`render/programScreen.ts`); FIT on the recruit and portal cards |
| Balance report | `npm run culture` -> culture.txt (`src/cultureReport.test.ts`: effects on vs off, same seeds; CULTURE_SEASONS, CULTURE_CAREERS) |
| Tests | `src/culture.test.ts` |

## The axes

| Axis | − pole (word) | + pole (word) | Read from |
| --- | --- | --- | --- |
| build | DEVELOP (PATIENT) | RELOAD (RELOADING) | FR and SO share of starts (fewer → RELOAD); the roster's transfer share |
| room | FAMILY | COMPETE (CUTTHROAT) | healthy starters who lost the job, a game |
| style | DISCIPLINED (BUTTONED-UP) | SWAGGER (SWAGGERING) | no facts yet: its start, which moves with the head coach, until incidents and the press exist |
| reach | HOMEGROWN | NATIONAL | the roster's share from the school's own state |

## The read
- Each fact becomes a z-score against all 138 programs, mapped through `tanh(factK · z)`.
- **Facts:**
  - The roster facts (transfer share, in-state share) are read off the roster as it stands, which already rolls as about a quarter of it turns over each year.
  - The season facts (young starts, benchings) are rolled over the season so far and the last three recorded seasons:
    - the season in progress weighs `live` × its share played
    - each recorded season weighs `decay` of the one after it
- **The start:** the user's BUILD if one was picked, otherwise the program's own prior plus its head coaches' lean.
  - The prior is a draw from the program's id (SD `priorSd`), plus a style lean from its offensive scheme (`scheme`: air raid toward SWAGGER, option and power toward DISCIPLINED).
  - **Head coaches:** each has a lean from his id (`headLean`, SD `coachSd` by axis: style most, reach least). The program's coach term rolls over the man in the chair now (weight 1) and the recorded seasons' coaches (`coachDecay` per season back), and moves the start by `coach` (0.6) times it.
    - A new hire takes over gradually, about half the term in his first season.
    - The user's seasons ('you') don't count: his program moves by what it does.
    - The hire's news says what he's known for ("known for running swaggering programs").
  - A build belongs to the program it was picked at (`SeasonConfig.buildTeam`), so a coach-career move doesn't carry it.
- **Blending:** the start counts as `startSeasons` seasons of facts, so its weight is `startSeasons / (startSeasons + seasons played)`.
  - A program's own prior never falls below `tradition` (0.3): its character outlasts a few odd years.
  - A BUILD the user picked has no floor. It's only where he started.
- **Words:** the program is named by its strongest axes past `word` (0.2), up to three, or BALANCED.

## Balance (`npm run culture`, 2 careers x 5 seasons, 1,380 team-seasons a side)
The question: does an identity buy wins? Each team-season's axes at the opener are set against what followed. The slopes are taken within tier, and effects on are compared with effects off on the same seeds.

| Outcome, a unit of axis | build | room | style | reach |
| --- | --- | --- | --- | --- |
| wins a season, on − off (SE about 0.25–0.3) | −0.19 | +0.16 | −0.12 | +0.22 |
| talent a year on (OVR), on − off (SE about 0.2) | +0.02 | −0.02 | −0.02 | −0.16 |

- **No flag.** Every difference is inside 1 SE, and wins by tier are the same on and off (8.97 7.44 5.57 5.51 3.22 against 8.98 7.44 5.52 5.51 3.33). The league spans about ±0.45 on each axis, so a program a full SD off center sees well under 0.1 wins a season from its identity.
- **Off, the axes already relate to outcomes,** because they're read from what teams do: a veteran lineup reads RELOAD, wins now and loses talent. That's selection, not an effect, and it's why the report compares on with off.
- **The effects show where they should:**
  - RELOAD pulls +0.76 transfers a season a unit (2.2 SE) and loses +0.9 more FR/SO entrants.
  - COMPETE loses fewer young players (−0.68).
  - SWAGGER widens the confidence spread (+0.025, the only large z).
  - Morale moves by hundredths (COMPETE +0.023, SWAGGER −0.018).
- **Recruiting:** HS class level by build is −0.56 (SE 0.47), not significant, with talent unchanged. Watch it in longer runs: the fit is centered by star level, but a RELOAD program also holds fewer spots for the class.

**`npm run season`, on vs `CULTURE_FX=0`** (5 seasons each, one seed):
- one-score games 34.1% / 34.5%
- unhappy players a team 3.6 / 3.7
- portal entrants 11.3 / 11.2
- T1–T5 gap change −1.05 / −0.51 (the report flags past −1; −1.4 before culture)
- the same drift flags in both runs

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

## Effects (`CULTURE.fx`)
Every pole gets a real upside and a real downside. Each is small and centered, so the league's numbers don't move and no identity is worth wins on average:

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

As built:
- **Fit** (`fit`, `portalFit` 0.04): appeal plus 0.04 × the sum over axes of his leaning × the program's axis.
  - **His leanings** come from his wants (DEV, PT, WIN, NFL, HOME, COACH, spotlight for recruits; PT, WIN, DEV, HOME and temperament for transfers).
  - **Centered within his peers** (`recruitLean` by star level, `transferLean` by his origin's tier, each against a fixed reference sample) and scaled to SD 1. No star level or tier leans toward any identity, so an identity changes *which* players like you, not how good they are.
  - **Shown** on the cards as FIT: LOVES YOU / LIKES YOU / NO PULL / COOL ON YOU / PUT OFF, with the pole that moves him most.
- **Portal entry** (`entry` 0.25 a unit of build): RELOAD loses more freshmen and sophomores and fewer juniors and seniors, DEVELOP the reverse.
- **Morale:**
  - DEVELOP's team term shrinks (×(1 + 0.3 × build)): the room holds when losing, and RELOAD's rides the results.
  - COMPETE's backups take their role gap lighter (×(1 − 0.25 × room)), its starters a benching harder (×(1 + 0.3 × room)).
  - FAMILY's starters get +0.03 × (−room).
- **Confidence:** the move a game is ×(1 + 0.2 × style). SWAGGER swings bigger, DISCIPLINED steadier.

**The sim reads the opener's culture (`simCulture`), never the live read,** so a result can't depend on whether a screen asked first. Turning `fx.on` off is the control.

## Then: player meetings and the coach's word
The full design is in the plan of 2026-12-11. In short:
- **Promises are judged loosely,** over stretches and never per game. They're about roles, development focus, spotlight, captaincy and scheme say, never exact touches. The outcomes are KEPT, BENT or BROKEN, with a warning first.
- **Negotiation leverage** is the player's market, which you read through your staff's SCOUT.
- **Credibility** is the coach's word as a lasting asset, read by recruits' COACH want and by transfers.
- **The retention meetings** (the portal's leaving list, the declare watch) are upgraded first.

## Open
- The PROGRAM BUILD row's help line doesn't describe the build picked.
- Style has no facts of its own until incidents and the press exist (planned with player meetings).
- Done since step 1: head coaches move culture (above); the OVERVIEW was reorganized (headlines bottom left, the identity card with its facts).
