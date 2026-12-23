# National attention

A starter at a smaller program who strings together big games, with numbers the whole country can see, is **GAINING ATTENTION**. Real examples are small-school stars who became national names in a few weeks and then had big programs calling.

This feature does three things:
- It gives the early years at a small school the drama a big program gets from Heisman races and draft picks.
- He grows fast, more the further he is from a national-caliber player.
- Keeping him becomes a running story, with decisions that cost something.

Code: `src/season/attention.ts` (`ATTENTION`). Every team runs the same code. Only the user's team gets the decisions (`calls.ts`, `ATT_CALLS`).

## Who
- **The program** sits at tier 3 or below on the tier ladder, by standing (`ladderTier(standingOf(...)) >= minTier`, 2.6). It has none yet this season: **at most one a team a season** (`TeamState.att`).
- **The run:** of his last `games` (4) team games he started `starts` (3)+, the latest among them, with a mean game z (the `gameZ` the confidence step computes: grades, box score, result against the odds) of `zIn` (0.75)+. The window is `Progress.aw`, written by `trackAttention` in `confidenceStep`.
- **Seen:** his season box score per game (`impactPts`) ranks in the FBS top `rank` at his group, with `minGames` (4) games. The groups are QB 12, RB 12, WR 15, TE 5, EDGE (DE, DT, OLB) 12, DB 10. Linemen, linebackers and kickers don't qualify, because their work doesn't show in a box score.
- **A healthy starter** at no more than `maxOvr` (85) overall. Above that he was already a national-caliber player before the season.
- **When:** after the games of weeks `fromWeek` (4) to `lastWeek` (11).
- **Pace:** the week's qualifiers go best run first. Each gets in at `p` (45%), and at most `perWeek` (4) a week league-wide.

## Growth: two stages, by his gap to his own ceiling
When he gains attention he draws a hidden **ceiling** (`ceiling`): a normal around 87 with an SD of 4, kept within 81-96, and 2 points higher per point of his run's z over `zIn`. It's kept as `Progress.att.c`, so both stages aim at the same place. Most land around a national-caliber starter; a few aim at first-round talent; some barely move. His gap is the ceiling minus the higher of his potential and his overall.

**Stage 1, GAINING ATTENTION** (`gainAttention`):
- His potential rises by a share of the gap drawn from `s1` (25-75%), at least `min` (2) and at most `max` (18).
- A level-up of `points` (3-5 rating points) lands now, smaller than a breakout's.
- He gets XP x`xp` (1.5) for the rest of the season (`attentionXp` in `progressTeam`).

**Stage 2, NATIONAL NAME** (`closeAttention`, as the champion is crowned):
- **He qualifies** with `keepStarts` (4)+ starts since stage 1 at a mean z of `zKeep` (0.5)+.
- **What he gets:** one dev trait step (unless a breakout gave him one this season) and a share drawn from `s2` (30-80%) of what's left of the gap, at least `min2` (2).
- **If he falls short,** the buzz fades and he keeps stage 1's gains.
- **No overachiever raise on top:** he doesn't also get one that season (docs/CONFIDENCE.md).

Potential after each stage (5,000 draws a row, a typical run; the ceiling's SD was 3.5 in this sample, and it's 4 now, a little wider):

| Starter (OVR/potential) | Stage 1: 10th / 50th / 90th percentile | National name: 10th / 50th / 90th percentile, highest | National names at 90+ |
| --- | --- | --- | --- |
| Lower-tier, 58/63 | 70 / 75 / 81 | 77 / 82 / 87, 93 | 2% |
| NIU-level, 72/76 | 79 / 81 / 85 | 81 / 85 / 89, 95 | 7% |
| A good G5 starter, 80/83 | 85 / 85 / 88 | 87 / 87 / 90, 95 | 16% |

## What it does
- **Portal:**
  - His entry logit gets `portal` (+2.0 at stage 1, +3.0 at stage 2; a starter at home already scores well on staying, so it takes this much), plus `exPull` (0.25) per point of exposure, plus the calls' `Progress.ap` (`attentionPull` in `entryOdds`).
  - A tier 1-2 staff goes after him in the portal if he'd make its two-deep: he gets a starter's priority in its offers and visits (`autoPortal`).
- **Draft:**
  - He counts as seen (`DRAFT.stage`), and a national name gets `draft` (3) points more (`tapeValue`).
  - His declaration logit gets `declare` (+0.4, +0.8) and the same exposure and call terms.
- **Standing:** the program's season score gets `standing` (1 or 2.5 power-rating points) plus `exStanding` per point of exposure. It's read from `SeasonSummary.att` (season/standing.ts).
- **Awards:** his award score is multiplied by 1 + `award` (0.08 or 0.15) + `exAward` per point of exposure (season/awards.ts).
- **Position-room halo:** in recruiting's NFL want and the portal's NFL pipeline, he counts like a pick at his position group, `halo` (0.5 at stage 1, 1 at stage 2), over the same seasons the picks count (`haloPicks`). This holds whether he stays, transfers or is drafted. A pick on top counts too.
- **Morale:** while he has it, he wants more. His role drags by `wants` (0.1, 0.15) times his pride unless he holds an open promise, and the team's results weigh `teamW` (50%) more (season/morale.ts).

## The user's player
- **The Week Wrap:** a tier-3 `attention` card with flashbulbs, his overall and potential rolling, his FBS rank and season line. AROUND THE FBS lists up to two elsewhere.
- **The storyline:** `attention`, whose meter is his starts toward a national name. It closes with A NATIONAL NAME or THE BUZZ FADED.
- **The portal's reveal:** a card saying he enters the portal or he's staying.
- **His decisions** are coach's calls (docs/CALLS.md): MEDIA REQUEST, OTHER SCHOOLS CALLING, HIS DEMANDS and A NATIONAL CAMPAIGN.
  - Exposure (`Progress.att.ex`) helps the program's standing, his awards and his draft stock, but brings more calls.
  - Promises are the meetings' promises (docs/MEETINGS.md), with their terms, payoffs and grudge.
- **Elsewhere:** the player card shows GAINING ATTENTION, NATIONAL NAME year, or ATTENTION year. News lines go out for every team, and a career line (kind `attention`) for each stage.

**Dev:** `game.devAttention(id?)` in the console gives the user's player (or his best box-score starter) stage 1 now. The storyline opens from `TeamState.att` at the next week's step, and the calls follow.

## Measured (ATTENTION in `npm run season`)
One career, 5 seasons, every side automated (2026-12-22):

| Row | Result |
| --- | --- |
| Per season | 15.4 (target 10-20), never two on one team |
| National names | 44% (37-44% across three runs) |
| By tier | T3 26, T4 35, T5 15, T2 1 |
| By position | WR 30, QB 16, TE 13, HB 8, DBs 7, the front 3 |
| Overall | 76.8 before it, 79.5 at the season's end |
| Next offseason (underclassmen still in FBS) | +2.5, against +1.2 for non-senior starters at T3-T5 without it |
| Underclassmen leaving | 39%: 14% declare, 25% enter the portal (most move up a tier) |
| Drafted | 22 of 35 seniors and early entrants with it, against 5.6% of T3-T5 senior starters without it |
| Standing | about 1.6 power-rating points per program that had one |

The season-report and riser numbers below were measured with a fixed raise (half the gap to 88) before the draws, so the potential gains will now vary more around them.

**The riser** (`MOVERS_RISER=northernillinois:6`, 3 careers x 8 seasons): a winning NIU has a player gain attention in about 60% of its seasons (a third early, two thirds or more once it wins 8+). The same NIU without the edge has one in about 8%. Its preseason OVR goes 61.5 to 72.7, a little faster than the rising-programs run without attention (docs/MOVERS.md).

Raising the portal pull from +0.6/+1.0 took the leave rate from 25% (15% portal) to 39%. The other sections' flags are the same as without it, and `npm run culture` shows no flags.

## Open
- **The other side:** a program near the top having a bad season loses its young stars to rivals circling (docs/POACHING.md).
- **The halo's effect on recruiting** isn't measured separately. It rides the NFL-want rows.
- **Linebackers and linemen never qualify,** because their work isn't in a box score. A grade-only path for them would need its own visibility rule.
