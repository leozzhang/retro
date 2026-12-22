# Movers: why programs rise and fall

`npm run movers` (src/movers.test.ts) simulates open-ended careers with every side automated. For each team and season it records:
- talent (unrounded team ovr, preseason and end of season)
- the record, and expected wins (the sum of each game's pregame odds, `winOdds`, the same odds behind `TeamState.xw`)
- the staff
- an offseason ledger of the change in talent

It then reruns the same seeds with `HEAD_EFFECT` zeroed. That is the counterfactual: what coaches cause, as opposed to what they merely sit next to. Output goes to movers.txt.

```
npm run movers                                        # MOVERS_CAREERS (3), MOVERS_SEASONS (12), MOVERS_SEED (1), MOVERS_ABLATE=0
# parallel: one career per process, then combine (~11 min for 4 x 15 seasons with the ablation)
MOVERS_CAREERS=1 MOVERS_SEASONS=15 MOVERS_SEED=$i MOVERS_DUMP=d$i.json npm run movers   # i = 1..4, in parallel
MOVERS_LOAD=d1.json,d2.json,d3.json,d4.json npm run movers
```

## Method
- **Wins split.** Wins = expected wins + luck, where luck = wins − expected. Expected wins includes injuries, since the odds are computed from the squads on game day.
- **Talent ledger.** From one preseason to the next, the change in team ovr = in-season growth + graduation + early declarations + portal losses + returners' offseason growth + the HS class + portal arrivals + filler (placeholder freshmen and walk-ons). Each step rebuilds the depth chart. The HS and portal steps are averaged over both orders. The ledger closes exactly.
- **Shares.** Covariance shares of the variance in the yearly change. They add to 100%.
- **Drivers.** Pooled OLS on standardized predictors. Coach ratings are z-scored within the tier, the way `programXp` and `headRecruit` read them.
- **Story cards.** The biggest 3-year swings. Each channel is shown against its normal contribution, so a card says what was unusual about that team.

## Findings (4 careers × 15 seasons, 2026-12-01)
1. **A single season is mostly luck.**
   - Luck has an SD of 1.5 wins a season, does not carry over (year-to-year r = 0.07), and one-score games split exactly even.
   - Luck is 75% of the year-over-year change in wins.
   - 89% of 4+ win swings are mostly luck.
   - Over 3 years, talent's median share of a big swing is still only 42%.
2. **Talent moves through roster age, not through decisions.** The variance of the yearly talent change comes from:

   | Channel | Share |
   |---|---|
   | Graduation | 51% |
   | Portal arrivals | 14% |
   | In-season growth | 12% |
   | Early declarations | 11% |
   | Portal losses | 7% |
   | Offseason development | 5% |
   | HS class | 0% |

   - A riser is usually a young team maturing, or one that lost few seniors. A faller had its class graduate. The channel furthest from normal in a big swing is graduation 45% of the time, the portal 15%, declarations 12%, development 10% and the HS class 4%.
   - The starting QB alone is 27% of the talent change. Even so, a new QB 10+ ovr better is rare (0.6% of team-years) and worth only +0.7 wins.
3. **Coaches don't cause movement; their ratings follow it.**
   - With `HEAD_EFFECT` zeroed, almost nothing changes:
     - the talent spread goes from 4.4 to 4.1
     - the SD of 3-year change goes from 2.2 to 2.1
     - mean |Δwins| is unchanged
   - The head coach–outcome correlation is 0.17 in both runs.
   - Top hires look better: +0.6 wins over 3 years against +0.2 for other hires. That edge is the same with the dials off, so it's selection and regression to the mean (good coaches are hired after bad years), not the coach.
   - Effect sizes per SD:
     - head coach develop: +0.03 ovr a year
     - HS class: head coach recruit +0.01, position coaches +0.02
     - HS class true level: prestige 5.1 per SD, position coach recruit 0.55
   - Hidden arcs make no difference: riser +0.13 and fading +0.04 in 3-year talent.
   - So the cards that read "new HC, develop 89, and the team rose" are telling a false story.
4. **Recruiting is set by prestige.**
   - Class quality is 85% explained by prestige (plus +1.0 per SD of wins).
   - The board floor and aim are fixed by the profile, so a rising program keeps recruiting the same band, and the HS class explains nothing about why teams move.
5. **The top is too sticky and the bottom too mobile.**
   - Talent barely reverts: next year's gap to the profile is 0.99 × this year's.
   - The spread levels off at about 4.4 by year 8.
   - Win% autocorrelation is 0.61 at 5 years.

   Story rates per 10 seasons against real FBS:

   | Story | Sim | Real |
   |---|---|---|
   | T1 losing season | 9.7 | ~10 (OK) |
   | T1 unranked 3 straight years | 1.0 | a few |
   | G5 winning a CFP game | 5.7 | ~1 |
   | G5 in the final | 1.8 | ~0.2 |
   | T4–T5 in the AP top 25 | 30 | 10–15 |

   - Titles concentrate: Ohio State won 19 of 60, Georgia 13, Alabama 9. No champion came from T3 or lower.
   - The low tiers gain the most from the portal (+1.0 ovr a year at T5 against +0.4 at T1).

## The changes (2026-12-01)
Goal: keep coin-flip seasons, but give most multi-year rises and falls a cause you can name.
- **Program standing** (`season/standing.ts`, `STANDING`): half `profile.prestige` and half the last 8 seasons (decay 0.75). Each season is scored by its final power rating (schedule-aware, `SeasonSummary.pr`; the champion first), quantile-mapped onto the prestige scale. It replaces the static prestige, and the permanent title brand, in:
  - recruiting (brand, the board's reach, visit atmosphere)
  - the portal's brand
  - the carousel (which jobs coaches want, which chairs fill first)
  - expected wins (the hot seat), the preseason poll prior, and the fans' expectations
- **The head coach recruits:**
  - half the COACH want in HS recruiting and half a position coach's portal pull (`RECRUITING.head.coach`, `PORTAL.headCoach`)
  - his board's floor rises 1.5 per SD against his tier (`RECRUITING.head.aim`)
  - `HEAD_EFFECT.recruit` goes from 0.15 to 0.3
- **The head coach's GAME rating:** +1.0 ovr on offense and defense per SD against the league, in CPU games (`COACH_EDGE`).
- **Development:** `HEAD_EFFECT.devXp` goes from 0.06 to 0.12, and `teachXp` from 0.05 to 0.08. They now add rather than multiply.

### After the changes (4 careers × 15 seasons; movers.txt)

| Measure | Before | After | Target |
|---|---|---|---|
| Talent's share of the year-over-year change in wins | 25% | 29–30% | 35–40% |
| Talent's median share of a 3-year swing | 42% | 51% | ~60% |
| Big swings with a named non-luck cause | 69% | 70% | 70%+ |
| Big swings where luck is a cause | 65% | 47% | — |
| Top hires vs other hires (wins, 3 yrs on) | same with coaches off | +1.3 vs +0.2; −0.2 with coach effects off | causal |
| A new coach's first season, per +1 ovr of game-day edge | — | +1.0 expected wins | shows at once |
| HS class true level, per SD of head coach recruit | 0.0 | +1.1 | ~1.5 |
| HS class true level, per SD of prestige | 5.1 | 4.7 | lower |
| Standing − prestige by tier (median, from year 8) | — | −2.2 to +2.1 | near 0 |
| Distinct champions in 60 seasons | 8 | 13 | 12+ |
| Top program's share of titles | 32% | 42% | 25% or less |
| T4–T5 in the AP top 25, per 10 seasons | 30 | 32 | 10–15 |
| G5 winning a CFP game, per 10 seasons | 5.7 | 7.2 | ~1 |

The ablation rows show what each piece causes:
- **Coaches** (development and recruiting) cause the top hires' edge, and widen the talent spread (4.4 to 5.2).
- **Game day** moves a new coach's first season, and adds 3–4 points to talent's share of the year-over-year change in wins.
- **Standing** spreads the titles: with the static brand there were 8 distinct champions; with standing, 12–13.

### Still open
- **Recruiting classes:** see "Why classes don't move programs" below.
- **Georgia and Ohio State** win about two-thirds of the titles in every version, standing or not. Their rosters' profile level keeps them at 88–90 every year. That's roster calibration, not standing.
- **The low tiers' drift (2026-12-01):** most of it was HS recruiting (T5 signed T4's leftovers at +5 over its level), plus the portal. With `RECRUITING.above`, the portal's step up, depth bars, raw prospects and `PROGRAM_DEV` (PORTAL.md), the season report's T5 starters rise 1.6 over 5 seasons (was 4.4). A short run (2 careers x 10 seasons): the T5 ledger nets about +0.3 a year (portal arrivals 1.5 against 0.6 lost, graduation −3.3), T1 about −0.1.
  - **The poll flags didn't move:** T4–T5 (all of them Group of 5) in the final AP top 25 33 per 10 seasons, a G5 CFP win 6.0. Their targets look too low: SEASON.md's real reference is about 4 non-P4 teams in a final top 25 a season (2024: Boise State, Army, UNLV, Memphis), which is about 40 per 10 seasons, and the CFP-win reference rests on two 12-team seasons. Recheck the targets against real seasons before tuning toward them.

## Why classes don't move programs (2026-12-06)
Signees were tracked through 8 seasons in memory, and the report rerun at 4 careers x 10 seasons.

| Hypothesis | Finding | Verdict |
|---|---|---|
| Classes get poached by the portal | 75% of signees are still with the signing team in year 3 and 16% have transferred. The leavers are slightly better (29% starting vs 16%). | No |
| Development is too slow | Year-3 overall tracks signing level (r 0.94, slope 1.01): +5, +8, +9.2 and +9.8 by years 1–4. 5* start 68% in years 2–3, 4* 52%, 3* 37%. | No |
| Overall doesn't reach wins | +1 team overall is about +0.37 expected wins a season (+0.3 across teams). | No: it's the same link graduation moves through |
| **Classes barely differ** | Within a program, class level varies by 1.7 levels (SD) around its norm, and almost none of that is explained: r 0.11 with standing, about 0.01 levels per win. +1 SD of class gives +0.25 to +0.35 overall by y+3. By year 6, a program's own signees hold 73–75% of its starting slots. | **The cause** |

**Why the classes barely differ.** Standing hardly moves within a program: its SD over 10 seasons is 1.5 points, because it's half the fixed brand, decayed over 8 seasons and quantile-mapped. Two levers were tried and **reverted**, because neither moved classes:
- **The board's aim follows standing and last season.** The aim moved by levels-at-standing, plus 0.3 of last season, within ±6. The aim then spread with an SD of 2.1 levels across teams, and the class's slope on standing tripled (0.125 to 0.35 levels a point). But class SD went only from 1.70 to 1.85, and MATURATION didn't improve (0.16 at y+3, within noise).
- **Recruits weigh recent winning over the brand** (`win`: season 0.4, recent 0.35, brand 0.25). Classes still moved 0.013 levels per win.

The market evens a class out. A rising school's raised board loses its top targets to bigger brands. Late offers and signing day (`signingOffers`, which reach `aimBelow` x 2 under the floor) then fill the class at the usual level. Playing time (`pt`) works against a deep roster too. In real FBS, class rankings are just as sticky; a program moves through the portal and the coach, and its classes follow years later. Making classes swing would mean reworking the market (the signing-day backfill, the PT bar), which risks the tier calibration. That's left as an option.

## Rising programs (2026-12-21)
A user's dynasty (Northern Illinois, T5, prestige 40) went 9-5, 10-4 and 11-3 (conference champion, AP 23) and opened the next season lower than the last. Graduation of a senior-heavy team was most of it, which is fair. But everything that refills a roster was pinned to the fixed profile:
- Standing reached 49.7, because the 11-3 champion's power rating ranked 62nd.
- The board's aim moved at most about ±4 points.
- `PROGRAM_DEV` came from the fixed tier.
- An 83 OVR DE with 12 sacks went undrafted.
- Starters who played over their ratings all year gained nothing that lasted.

The changes:
- **Standing sees what voters and recruits see** (`STANDING`): a season's score adds `ap.base` (5) plus `ap.slope` (0.2) per spot above 25th for a final AP ranking, and `conf` (3) for a conference title, in power-rating points, before the quantile map. `recentW` goes from 0.5 to 0.6. The 11-3 champion now scores like a top-25 season.
- **The tier ladder** (`ladderTier`, `atTier`, `climbOn` in `season/standing.ts`): a standing read as a continuous tier between the tiers' mean prestige. A program's climb on any per-tier table is its value at its standing less its value at its own prestige: zero when standing equals prestige.
- **The recruiting aim climbs** (`RECRUITING.climb`: share 1, within 8; RECRUITING.md), on the tiers' freshman levels. This replaced `reach` per 10 points within ±2 steps.
- **Development climbs** (`PROGRAM_DEV.climb`; PROGRESSION.md).
- **The draft reads tape** (`DRAFT.tape`, `stage`; RECRUITING.md); the picks feed the NFL want and the portal's pipeline.
- **Overachievers** get 2–4 potential at the season's close (`OVERACHIEVE`; CONFIDENCE.md).
- **Bowl practices** add 10% offseason XP for a bowl team's underclassmen (`OFFSEASON.bowlXp`; PROGRESSION.md).

**Measured with a riser** (`MOVERS_RISER=team:edge[:years]`, riser.txt). One team plays with an extra game-day overall edge that's left out of the pregame odds and the grades' expectation, like a user's skill (`COACH_EDGE.extra`, `unpricedEdge`). It's compared with the same seeds without it. Northern Illinois, 5 careers x 10 seasons, preseason team overall from 61.5 (unrounded):

| Run | Wins, years 5–10 | Standing y10 | Pre ovr y6 | Pre ovr y10 | HS class vs the T5 mean, y9 | Picks a year, late |
|---|---|---|---|---|---|---|
| +10 edge, before | 10.0–12.6 | 51.4 | 68.6 | 72.3 | +5.5 | 0.2–1.4 |
| +10 edge, after | 11.6–13.6 | 64.0 | 71.4 | 77.1 | +10.9 | 3.8–4.4 |
| +6 edge, after (about +3 wins of luck a year) | 8.6–10.4 | 50.7 | 68.3 | 73.1 | +3.6 | 0.6–1.2 |
| +10 for one season, after | 2.4–3.0 | 33.9 | — | ON − OFF +1.5 | — | 0 |
| No edge (control) | 0.8–3.0 | 30.3 | 62.3 | 63.3 | −2.6 | 0 |

- **A steady 9–10 win program** (+6) climbs about +5.6 over its five 9+ win seasons (67.5 at y5 to 73.1 at y10): the moderate target (+4–6 over 6–8 years).
- **A fluke season** leaves about 1 point, within the seeds' drift.
- **The slide is symmetric:** the losing control's standing falls under its prestige, and its aim and development fall with it (+1.8 since year 1 against +3.9 before).

## Next
- **Classes:** if they should move programs more, rework the market (see above). Measure with MATURATION and the class-level slope on wins.
- **Recheck the G5 poll and CFP targets** against real seasons (see "Still open").
- **Showing the causes:** done. See the fan pulse's `why` line, the HISTORY tags and the PROGRAM SPOTLIGHT news (docs/PROGRAM.md, "Why a program moved"). Next: check that the story's top reason agrees with this report's ledger. That needs `TeamYear.why` in the movers rows.
- **The elite-QB bonus,** if a big QB upgrade still matters little (+1.0 wins now).
