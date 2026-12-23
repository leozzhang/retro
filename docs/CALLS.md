# Coach's calls

Code: `src/season/calls.ts` (the calls, their effects, the week step), `src/season/callFx.ts` (what the sim reads). Screen: the Week Wrap's YOUR CALL card (`render/momentScreen.ts` `drawCall`), and HOME's YOUR CALL button while one waits. Tests: `src/calls.test.ts`. Report: the CALLS section of `npm run season`.

Quick decisions that come up during the season, like a missed curfew, a practice fight, or how hard to practice. They are small, varied, and clear about what they do.

## Rules
- **At most one a week,** never the week right after one, and at most `max` (8) a season. The weekly chance is `rate`. That comes to about 5–7 a season.
- **Each type has a cooldown** (`cool` weeks) and comes at most `perSeason` (2) times a season, so the same thing doesn't keep coming back.
- **Every option lists its effects as plain lines,** colored green (good), red (bad) or blue (a culture lean, neither). Examples: "TEAM MOOD: UP A LITTLE", "J. SMITH MISSES THE NEXT GAME", "TEAM XP: +10% NEXT GAME", "PROGRAM: A STEP TOWARD DISCIPLINED".
- **Small effects only,** and every option has a tradeoff.
- **Unanswered by the next week,** the staff take their option (`staff`), the cautious one.
- **Delegation:** DYNASTY → COACH'S CALLS: YOU or STAFF (`delegate.calls`). Delegated, the staff decide at once and no card shows.
- **The user's team only.**

## The calls
| Type | When | Options (staff's in bold) |
| --- | --- | --- |
| MISSED CURFEW | a random starter | suspend 1 game / **extra running** / let it slide |
| PRACTICE FIGHT | a starter and his backup | punish both / **captains handle it** / let them compete |
| PRACTICE PLAN | a normal week | full pads / **normal** / light week |
| BYE WEEK | no game next week | **rest** / conditioning / team trip |
| AFTER THE LOSS | lost by `badLoss` (14)+ | call them out / **back them** |
| QUARTERBACK QUESTION | QB2 within `battle` (3) OVR, or QB1 slumping | **QB1 is my guy** / the job is open / start QB2 |
| PLAYING HURT | a starter at 70–89% health | let him play / sit him 1 game (the staff rest him under 80%, as their chart would) |
| RIVALRY WEEK | the next game is a named rivalry | let him talk / **keep it quiet** |
| SENIOR NIGHT | last regular-season home game, a senior who's never started | he starts the first series / **not this time** |
| YOUTH MOVEMENT | a FR/SO within `push` (2) OVR of a JR/SR starter, potential `pushPot` (4)+ over him | start the young player / **stick with the vet** |
| RECRUIT VISIT | an in-state 4-5 star visiting the next home game, and a starter from the state | a starter hosts him / **a normal visit** |
| ACADEMIC WARNING | a random player | **study hall** / let it ride (`ineligible`, 30%, to sit a game) |
| VIRAL VIDEO | a young or blue-chip starter | let him enjoy it / **a quiet word** / no phones in the locker room |

**National attention's calls** (docs/ATTENTION.md): while the user's player has attention, one may come in a week (`ATT_CALLS.rate`, 75%), at most `max` (3) a season, `gap` (2) weeks apart, each type once. They're outside `CALLS.max`, and a week with one has no other call.

| Type | When | Options (staff's in bold) |
| --- | --- | --- |
| MEDIA REQUEST | any week | send him (exposure up a lot, his mood up, 35% chance his confidence dips) / **send him with teammates** (exposure up, team mood up) / not during the season |
| OTHER SCHOOLS CALLING | any week | sit down with him (the promise he asks for, through `askFor`, and his pull to leave down; with a promise already held, a reminder) / **trust him** / call it out in public (pull down, his mood down a lot, team mood up) |
| HIS DEMANDS | no promise held, and he wants a featured role or the campaign | agree (that promise: `throw`, `run` or `spotlight`) / **offer extra work instead** (`develop`) / say no (his mood down a lot, his pull to leave up) |
| A NATIONAL CAMPAIGN | any week | campaign for him (exposure up a lot, team mood down) / **let his play talk** |

**Rivals circling's calls** (docs/POACHING.md), outside `CALLS.max` like attention's; one special call a week at most across all the groups, in the order attention, Heisman, rivals circling, the pursuit.

| Type | When | Options (staff's in bold) |
| --- | --- | --- |
| OTHER STAFFS IN HIS EAR | the user's program is falling, a circled player (`POACH_CALLS`: 60% a week, at most 2 a season, 2 weeks apart) | sit down with him (the promise he asks for, his pull down a lot) / **trust him** / call out the tampering (pull down, his mood down a lot, team mood up) |
| HIS COMMITMENT IS SHAKING | the same, a 4-star+ or top-150 commit | get on a plane (firmer, interest up, team XP down next game) / show him his path (much firmer, the starter at his position upset) / **let him look** |
| A STAR AT <SCHOOL> IS UNHAPPY | `pursuitFit`: weeks 6-12, at most 1 a season (`PURSUIT_CALLS`: 50% a week when one fits) | reach out (a big head start, maybe committed at the open; 15% chance it goes public: the word down) / **keep an eye on him** / not how we do things (a lean toward DEVELOP) |

**The Heisman's calls** (docs/HEISMAN.md, `HEISMAN_CALLS`): KEEP HIM IN?, THE HEISMAN CAMPAIGN, TEAMMATES TALKING and, after selection, THE HEISMAN WINNER / BACK FROM NEW YORK.

## Effects (`CallFx`, `applyFx`)
- **Team mood:** `TeamState.cm`, a part of `teamMood` (reason LIKED / UPSET BY YOUR DECISION), fading by game like the event bumps.
- **A player's mood:** a coach decision (`Progress.me`, `mk: 'call'`), fading as a benching does.
- **Confidence:** `Progress.c`.
- **Sit a game:** `Progress.sus`, the next game's stamp. `squadFor` sits him (`Athlete.sitting = 'call'`). The team page shows OUT and "SITS THIS GAME: YOUR CALL".
- **Start:** `pinStarter`, as the storyline decisions do.
- **XP and injury risk for the next game week:** `TeamState.cw` (team) and `Progress.cx` (one player), read by `progressTeam` and `injureGame`.
- **Heal:** health back now for everyone banged up, not injured.
- **Recruit interest:** `boostInterest` (a share of an in-home's gain).
- **Exposure, pull, promise** (national attention): `Progress.att.ex` (standing, awards and his pull to leave read it), `Progress.ap` (a logit on his portal entry and draft declaration after this season), and `makePromise`.
- **Rivals circling:** a commit firmed up (`RecruitingState.firmUp`, off his decommit logit), the user's eye on a player elsewhere (`TeamState.eye`, and his `Progress.ap` when the user reached out), the coach's word (`moveCred`), and a school going public (news).
- **The Heisman:** he stays in with a big lead next game (`Progress.hk`, read by `engineTeam`), the campaign's exposure (`Progress.hz`).
- **Culture:** `TeamState.cn`, a lean per axis added on top of the program's culture (`cultures`). It carries into the next season at ×`fade` (0.6). This gives **style** facts from the user's own choices.

## Balance (CALLS in `npm run season`)
- One Georgia season under three policies, same seed: always the first option, always the last, the staff.
- Calls must come about 5–9 a season, and records must stay within noise of each other.
- CPU teams don't get calls, so `npm run culture` (CPU programs on vs off) is unaffected.

## Open
- CPU programs' style axis still has no facts of its own.
- More calls: a captain vote (with captains), a position change request (with position changes), a booster's request, a player's family emergency.
