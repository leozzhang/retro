# Rivals circling

When a program near the top has a bad season, other staffs start calling its young stars and its commits. Real examples are recent blue bloods whose best young players left after a losing year.

This feature does three things:
- It gives a blue-blood dynasty the pressure national attention gives a small program (docs/ATTENTION.md), from the other side.
- It moves talent from falling programs to their peers and the programs climbing past them. Before it, that flow was weak (docs/MOVERS.md: 75% of signees were still at the signing school in year 3).
- The user plays both sides: holding on to their own players when they're the one falling, and going after a circled player elsewhere when it fits.

Code: `src/season/poach.ts` (`POACH`). Every team runs the same code. Only the user's team gets the decisions (`calls.ts`, `POACH_CALLS`, `PURSUIT_CALLS`).

## Who falls
- **The program** sits at tier 2 or better on the tier ladder, by standing (`ladderTier(standingOf(...)) <= maxTier`, 2.0).
- **The season:** after the games of weeks `fromWeek` (5) to `lastWeek` (11), with `minGames` (5)+ regular-season games played, either:
  - its wins are `under` (2.5)+ short of its expected wins (`expectedWins`, the hot seat's measure) prorated to the games played, or
  - it has `dropLosses` (4)+ losses after starting the season in the AP poll and falling out of it.
- **Once a season** (`TeamState.fall`). No randomness: it's what the world can see.

## Who gets circled
- **At the falling program:** FR, SO and JR players, not walk-ons, kickers or punters, healthy. Either a starter with potential `pot` (80)+, or a backup within `reach` (3) overall of his position's weakest starter with potential `potHigh` (85)+.
- **At most `perTeam` (3),** best potential first, and only one with a suitor.
- **Suitors:** schools whose standing is at least his school's less `band` (8), and who need him next year (`NextYear.need`):
  - next year's starter bar is the position's `STARTERS`-th best after the seniors leave (`seniorsLeaving`) and juniors at `leaveOvr` (84)+ go to the draft;
  - he'd beat that bar by `needGap` (3)+, or he'd start (beat it at all) where a starter is leaving.
- The best `suitors` (3) by standing plus twice what he'd add, kept on him as `Progress.po`.

## What it does
- **Portal entry:** `poachPull` (+1.0, `pull`) on his entry logit (`entryOdds`), next to attention's. The coach's calls add theirs through `Progress.ap`.
- **The portal's head start:** when the portal opens (`poachPortal`), each CPU suitor has `head` (0.6) interest with him.
- **Commits:** a 4-star-and-up or national top-150 commit to a falling program gets `circled` (+0.6) on his weekly decommit logit (`commitPull` in recruiting's `decide`), less what a call did to firm him up (`RecruitingState.firmUp`). The news line says "AS RIVALS CIRCLED".
- **News:** RIVALS CIRCLING for each falling program, and a career line (kind `poach`) for each circled player.
- **The control:** `POACH.fx` false keeps the marks and turns the effects off. `POACH.on` false turns it all off.

## The user defending (their program is falling)
Calls (docs/CALLS.md), `POACH_CALLS`: a 60% chance a week, at most 2 a season, 2 weeks apart, outside the weekly cap.
- **OTHER STAFFS IN HIS EAR** (a circled player): sit down with him (the promise he asks for, his pull down) / **trust him** / call out the tampering (pull down, his mood down a lot, team mood up).
- **HIS COMMITMENT IS SHAKING** (a circled-level commit): get on a plane (firmer, interest up, team XP down next game) / show him his path (much firmer, the starter at his position upset) / **let him look**.
- **The storyline `circled`:** RIVALS CIRCLING, the schools calling and any promise he holds. It closes at the portal: ENTERED THE PORTAL, STAYED or LEFT FOR THE DRAFT.

## The user pursuing (only when it fits)
`pursuitFit`: a circled player at a falling program whose standing is at most `band` over the user's, whom the user needs next year by the same rule as the suitors. Weeks `pursueFrom` (6) to `pursueTo` (12), at most `pursueMax` (1) a season, a 50% chance a week when one fits (`PURSUIT_CALLS`).

**A STAR AT <ABBR> IS UNHAPPY:**
- **Reach out** (through people around him): the user's eye (`TeamState.eye`, interest `eye.reach` 1.4), his portal entry pull up `eyePull` (0.4). A `caught` (15%) chance that his school goes public (TAMPERING news) and the coach's word drops `word` (0.1).
- **Keep an eye on him** (the staff's pick): interest `eye.look` (0.6), no contact, no risk.
- **Not how we do things:** a lean toward DEVELOP.

**In the portal:** if he enters, the user's interest goes in at the open. A player the user reached out to, with the user first by `lockLead` (0.5)+ over his next school, commits to the user at once if the user can sign him and has an offer slot (`signEarly`). Otherwise he starts with the user as a leader. The portal card says YOU REACHED OUT IN WEEK N.

**The storyline `pursuit`:** THE PURSUIT, his school's result each week (HIS SCHOOL WON: HE MAY COOL OFF). It closes at the portal: COMMITTED TO YOU (a tier-3 card), ENTERED THE PORTAL: NOW IN THE RACE, STAYED AT <SCHOOL> or LEFT FOR THE DRAFT.

**Dev:** `game.devPoach(team?)` marks a program falling now and circles its players; `game.devCall('poach' | 'pursuit')` puts that call to the coach now.

## Measured (POACH in `npm run season`, part 8)
One career, 3 seasons, seed 1, the user at Georgia always reaching out, against the marks-only control (2026-12-23):

| Row | On | Control |
| --- | --- | --- |
| Falling a season | 7.0 (6, 7, 8), all tier 1-2 | 6.3 |
| Circled a season | 21 | 19 |
| Circled who entered the portal | 25% | 14% (1.81x) |
| Where they went | 16 to a peer or up, none down | 6 up, 1 down, 1 home |
| Decommits per commit, falling programs | 12% | 11% (other tier 1-2: 11%) |
| Falling programs' wins the next season | 6.5 (13 programs) | 7.3 |
| User pursuits | 3 in 3 seasons, all reached out: 2 entered, both committed at the open; never went public | |

Targets: 3-8 programs fall a season (real seasons have about that many disappointing blue bloods), all tier 1-2; circled entry 1.5-2.5x the control; most who move go to a peer or up; pursuits 0-2 a season. The section flags any miss.

## Open
- **Reaching out may be too strong:** both pursued players who entered opened the portal committed to the user, and the 15% risk never fired in 3 tries. Watch it over more careers before raising `caught` or `lockLead`.
- **The falling program's rebound:** 6.5 wins the next season against 7.3 in the control (13 programs, noisy). Talent leaving is the point, but a falling program shouldn't spiral; check over longer careers (`npm run movers` with `POACH.fx` off as the control).
- **A CPU program's own calls:** CPU staffs don't fight for their circled players; the entry pull is the same for all.
