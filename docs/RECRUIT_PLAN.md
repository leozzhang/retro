# The recruiting staff, the head coach and the plan

HS recruiting (RECRUITING.md) and the portal (PORTAL.md) have no "staff or manual" switch. The user's staff runs the same code as every CPU staff, all the time. The user, as head coach, steps in as much as he likes, and the staff recruits around him. A **recruiting plan**, set in three **staff meetings** and editable on the recruit screen's PLAN tab, steers what the staff does with its time.

A user who never touches any of it recruits exactly as the old delegated staff did. With the default plan, `npm run season` is byte-identical to the code before the plan apart from timing lines (checked 2026-12-26).

## The head coach on top of the staff (`season/recruiting.ts`, `season/portal.ts`)
- **His offers are pinned** (`RecruitingState.hc.offers`, `PortalState.hc`). The staff never withdraws one, even when its own are pulled because the class is full. At the offer cap, a new offer of his bumps the staff's weakest open offer (`toggleOffer`, `bumpStaffOffer`); only when every offer is his is he told FULL.
- **His passes stand** (`hc.pass`, the portal's `drop`). The staff never boards, offers, visits or in-homes a passed prospect this cycle. Withdrawing an offer is a pass.
- **His priorities** (PRIORITY, the old TOP TARGET and FOCUS) stay on the board, get contacts first, and get the staff's visit and in-home picks first.
- **The hedge.** When the staff counts its offers at a position, an offer of his counts fully only if he's realistic: the school ranks within `offerRank` on the prospect's list (HS) or leads the race (portal). Otherwise it counts `longShot` (0.35; `RECRUITING.longShot`, `PORTAL.longShot`). Three 5-star long shots at QB leave the staff still offering realistic QBs. CPU teams have no `hc` entries, so their counts are unchanged.
- **Shared budgets.** Official visits at a home game: his picks stand, and the staff fills the rest. In-homes and the portal's calls and visits: the staff uses what he didn't. The leaving list: players he didn't meet or send get the staff's talk, with the meetings he didn't use.
- **Cut:** the portal offer's promise (a start or snaps). Recruits already judge playing time from the depth chart, and a free promise was always clicked. The leaving list's retention promises stay (PORTAL.md); old saves' promises still resolve.

The HS card's actions are OFFER, VISIT, IN-HOME, PRIORITY and PASS. The portal card's are OFFER, CALL, VISIT, PRIORITY and PASS. Each action's note gives the interest it added. The HS card's RACE line reads you against the school leading for him, and whose offer it is (YOUR OFFER / STAFF OFFER). The CLASS tab's coverage table shows, by position, the spots still open, your offers (and long shots), the staff's offers, and the commits.

## The plan (`season/recruitPlan.ts`, `TeamState.rplan`)
**Staff time.** A position coach's week is 16 hours (`PLAN.hours`): CONTACTS 8, EVALUATION 2, TRAVEL 2, VISITS 2, PORTAL 2. Every dial step moves hours between buckets and never adds any (a test checks every plan). `staffTime(plan)` turns them into what the recruiting and portal code read: contacts a week, how much a contact sharpens the read (`evalMul`), how much a contact outside the region builds (`outMul`), summer visits and in-homes, and the portal's coach targets, calls and visits. The default plan reads exactly the old constants.

| Dial (default in bold) | What the staff values | Time it moves |
|---|---|---|
| CLASS MIX: HIGH SCHOOL / **BALANCED** / PORTAL | holds 2 / 5 / 8 spots for transfers (replaces the CLASS tab's `[ ]`); locked once the portal opens | the portal hour to or from contacts |
| TALENT: READY NOW / **BALANCED** / UPSIDE | read potential over level worth 0.1 / 0.4 / 0.8; UPSIDE's board reaches 2 lower for raw talent; the portal leans young with potential or old with overall | evaluation to or from contacts |
| MAKEUP: **TALENT ONLY** / CHARACTER / CHARACTER FIRST | the staff's read of his makeup (team-first, not proud, steady) worth 0 / 4 / 8; in the portal, a past transfer and low loyalty count against | 1 or 2 contact hours to evaluation |
| GEOGRAPHY: HOME / **BALANCED** / NATIONAL | HOME: in-state +3, in-region +1.5; NATIONAL: the board reaches further down prospects' lists (`rank` 18) | travel to or from contacts; HOME's far trips build less |
| CLASS SHAPE: FEW STARS / **BALANCED** / WIDE NET | offers a spot 1.5 / 2 / 2.5, to prospects ranking us as low as 9th / 6th / 6th (`offerRank`); board names a spot 2 / 3 / 4, and WIDE NET's reaches 3 points lower for kids who rank us high (`wideFloor`); each contact builds ×1.3 / 1 / 0.85 (`focus`: fewer names, deeper ties) | contacts to or from visits |
| TIMING: EARLY / **BALANCED** / LATE | the summer's visits ×1.5 / 1 / 0.5 and offer pace; in-homes ×0.67 / 1 / 1.33. EARLY pushes: a prospect whose best offer is ours may decide up to 3 weeks before his own timeline (`earlyWeeks`), and commits to an EARLY staff are softer (+0.5 on the decommit logit, `soft`). LATE keeps working other schools' commits (flip rank 4, elsewhere 0.75) and its lead pulls 1.5× at them (`flipGap`) | across the calendar, not the week |
| OFFENSE / DEFENSE TRAIT: NONE / SPEED / POWER / POLISH | a point over his position template in the trait's ratings is worth `traitW` 0.25 | evaluation shifts `fit` 0.15 toward trait fits |
| PRIORITIES by position: LIGHT / NORMAL / MUST-GET | need ×0.5 / 1 / 1.5, with the total spots unchanged; MUST-GET is worked first and joins the portal's hunted positions | contact order within a coach's positions |

The PLAN tab shows each row's steps, what the chosen step does, the STAFF WEEK bar (hours by bucket and what moved, in green or orange), the numbers the plan comes to, and the staff's suggestions. W/S picks a row, 1-4 or a click picks a step, Q/E picks a position on PRIORITIES, and R takes the staff's priorities.

**The staff's suggestions** (`season/planSuggest.ts` `suggest`): in the season, MUST-GET where a senior starter leaves with nobody within `SUGGEST.gap` (6) behind him, and LIGHT where more return than the room usually carries. With the portal open, the positions departures left short (`hunting`). Each comes with its reason in one line.

## The staff meetings (`SeasonConfig.staffMeetings`, `SeasonState.staffMtg`)
On for a played dynasty (new ones and loaded saves); off in the reports and tests. Each opens once on its own, then lapses. The plan can change any time on RECRUIT: PLAN.

1. **SPRING, as the season opens.** The summer (camps, official visits, the first offers) waits for it: `openRecruiting` sets `summerDue`, and `runSummer` runs when the meeting closes, or at the first week step if it never does. The staff reports the class's spots, the hold, and where the most spots are. With the plan untouched, the summer comes out the same whether it ran at the open or later (test `staffMeeting.test.ts`).
2. **MIDSEASON, after week 6's recruiting** (`PLAN.midWeek`), on the way to the hub after the Week Wrap. Commits against the spots, positions falling behind (open spots with too few realistic offers), and the races for the head coach's own targets. It lapses at the next week.
3. **PORTAL, as the portal opens,** before the leaving list. What departures took, the biggest losses, the HS commits and the spots held for transfers; the suggestions are the hunted positions. It closes when round 0 advances.

Each meeting shows the staff's read and its suggestions, with three answers: TAKE THEIR PRIORITIES, GO OVER THE PLAN (the PLAN rows, then DONE), KEEP THE PLAN (also Esc). Screen: `render/staffMeetingScreen.ts`, plan rows `render/planScreen.ts`.

## Measuring it (`npm run recplan` → recplan.txt)
`src/recplanReport.ts` runs the user's team at a tier 1, 3 and 5 program (`RECPLAN_TEAMS`) over `RECPLAN_SEEDS` (2) seeds, for a season and its offseason, with each setting against the default on the same seeds. Eight parts run in parallel, about 6 minutes in all.
- **Settings:** both ends of every dial, two traits, PRIORITY QB, and the LONG-SHOT user: eight offers of his own to top-50 prospects after the summer, and nothing else.
- **Metrics:** HS signees, their level, potential over level, top-100s, regional share, makeup, the share committed by week 5, flips, transfers in and their overall, the trait scores, QBs, next year's starters from the class, and class value (overall over 60, summed).
- **FLAGS:** a setting whose own metric doesn't move its way by at least one standard error, paired on the same team and seed (USELESS?); a plan setting 10%+ over the default's class value in every tier with no fewer starters (DOMINANT?); the long-shot user under 90% of the default class; staff hours off the baseline.

### Results (2026-12-26, 2 seeds; paired t in parentheses)
- **Clear:**
  - CLASS MIX: transfers −2.0 / +2.3 (t 2.9, 3.8). HIGH SCHOOL costs next year's starters (5.7 vs 7.3); PORTAL adds them (8.0).
  - TALENT: potential over level −1.4 / +1.9 (t 4.0, 4.4).
  - MAKEUP: +0.22 / +0.43 (t 5.5, 7.8), at a cost in class value (200, 194 vs 215).
  - GEOGRAPHY: regional share +11 / −14 points.
  - EARLY: committed by week 5 +7 points (t 3.6).
  - The traits: SPEED +1.0, POWER +0.7.
- **Small, inside the noise at 2 seeds:**
  - FEW STARS (best five +0.1 here, +0.7 at t 1.5 with 4 seeds) and WIDE NET (committed by week 5 +5, t 1.3 with 4 seeds).
  - LATE: flips +0.17.
  - PRIORITY QB: QBs +0.17. A MUST-GET at a position that needs one spot moves it to 1.5.
  - Run these with `RECPLAN_SEEDS=4` or more before tuning.
- **No setting is dominant:** none is 10% over the default's class value in every tier.
- **The long-shot user** signs 27.0 against 26.7, so the staff recruits around him.
- **Hours:** all 729 plans spend 16.
