# Player meetings and the coach's word

Code: `src/season/meetings.ts`. Screens: `render/meetingScreen.ts` (the door), the LEAVING tab (`render/portalScreen.ts`), the declare watch (`render/departuresScreen.ts`). Each open promise is a storyline (kind `promise`) on HOME and the STORYLINES page. Tests: `src/meetings.test.ts`. Report: the MEETINGS section of `npm run season`.

Players who matter come to the coach and want something. He can promise it, be honest that he won't, or send them away. A promise has terms in numbers, a payoff if he keeps it and a real cost if he breaks it. What he builds over time is **his word**: whether people believe him.

## Writing rule
Every card says, in plain sentences: who he is and why he matters, what he wants, what the coach must do to keep it (in numbers), and what happens if the coach keeps it, breaks it, or says no. No clipped phrases.

## The anti-checklist rules
1. **Never judged per game, never by touches.** A promise is judged once, at season's end, over its stretch, with latitude. It comes out **KEPT**, **BENT** or **BROKEN**.
2. **Promises are about roles and things off the field, not play calls.**
   - A start or more playing time is kept through the depth chart.
   - Extra practice work is kept through the prep page's emphases.
   - An award campaign is run by the SID.
   - Throwing or running more is judged team-wide, by the season's pass share against where it stood, with a wide band. Nobody counts WR2's targets.
3. **Winning covers sins.** A team-first player (temperament `team` ≥ 1) forgives a bent promise in a season won at `forgive` (2 of 3) or better.
4. **A warning, never a surprise.**
   - An open promise shows **ON TRACK**, **BEHIND** or **SLIPPING** on its storyline, the team screen's card, at the door, and on the leaving list.
   - A slipping one brings the player to the door for a check-in, where the coach can **TAKE IT BACK**. That costs the word less than breaking it.
5. **Breaking can be the right call.** It's a cost he chooses, and the card says the cost up front.
6. **At most `cap` (3) open,** one award campaign at a time, and never both "throw more" and "run more".

## Who comes (`stakeOf`)
Only players who matter come. A player matters if he is one of these:
- **Starter:** a current starter.
- **On the cusp:** any healthy non-starter within `cusp` (3) OVR of his position's weakest starter, or better than him. This goes by overall, never by his place on the depth chart, so burying a good player at the bottom doesn't keep him from the door.
- **High upside:** a freshman or sophomore with potential at least `upsideOver` (3) over that starter's OVR, or a 4-5 star.

Deep backups and walk-ons never come. The card says why he matters, e.g. "BACKUP WR, 1 OVR BEHIND STARTER J. SMITH" or "4-STAR FRESHMAN, POTENTIAL 88". This replaces the old transfer-risk storyline's "give him the start?" decision: a miserable player who matters comes to the door instead.

## When they come
- **Camp meetings at the season opener** (`campMeetings`, run by `newSeason`): up to `camp.max` (3) players who matter, before game 1. The door opens on HOME.
- **Weeks `fromWeek`–`untilWeek` (1–4):** new asks, at most `perWeek` (2) a week, each player once every `cooldown` weeks.
  - Mostly unhappy players (morale under `unhappyAt`), plus a proud starter and a buried high-upside player.
  - Asks left unanswered go to the staff when the next week runs: nothing promised, nothing lost.
- **After week 4:** only check-ins on SLIPPING promises, plus a starter who has just lost his job (through week `roleWeek`, 6).
- **Start and snaps asks stop after week 6.** There must be enough games left to keep them.

## The promises and their terms
A promise's target is fixed in numbers when it's made (`termsFor`, stored on the promise as `games`, `need`, `bent`):

| Kind | What the coach must do | KEPT / BENT |
| --- | --- | --- |
| START | start him in at least 60% of the games left | 60% / 40% |
| SNAPS | play him in at least 60% of the games left, or start him in 2 | 60% / 35% |
| PROJECT (kind `develop`) | keep him his position coach's project for at least half the games left (`Progress.pjn`). Promised in season he goes on the projects at once; in the offseason, first in next season's ([COACHES.md](COACHES.md), PROJECTS) | 50% / 25% |
| SPOTLIGHT | nothing: the SID runs his award campaign (×(1 + `campaign`) on his award scores) | always kept |
| THROW MORE / RUN MORE | the season's pass share up (or down) `scheme` (3%) from where it stood | +3% / −1% |

`chipsFor` limits the asks to ones that make sense for him. Throwing is for QBs, receivers and tight ends; running for backs and linemen. A starter doesn't ask for a start. Progress reads as text, e.g. "STARTS: 3 OF 6 NEEDED, 5 GAMES LEFT".

## Upside and downside (`MEETINGS.payoff`, `MEETINGS.broken`)
| Kind | While ON TRACK | If KEPT |
| --- | --- | --- |
| START | XP ×1.10 | confidence +0.3; loyal: portal entry −3 logit next offseason |
| SNAPS | XP ×1.10 | bonus XP (half a level); portal entry −1.5 next offseason |
| PROJECT | XP ×1.10 | potential +3 (capped at 99) |
| SPOTLIGHT | — | morale +0.3; recruits at his position see a showcase next cycle (+0.25 on the NFL want) |
| THROW / RUN | — | morale and confidence +0.15 for the matching group |

- **If it ends BROKEN:**
  - **Morale:** −0.5 now, then a **grudge**: his morale is capped at −0.2 for the rest of the season and the first `grudgeWeeks` (4) of the next.
  - **Confidence:** −0.2.
  - **Leaving:** portal entry +2.5 logit and declaring +1.5 next offseason.
  - **The room:** a leader's broken promise costs the team mood −0.05.
- **If it ends BENT:** morale −0.1, forgiven by a team-first player in a winning season.
- **Every outcome moves the word** (below).

Hooks: XP in `xpMultiplier` (`promise`), the grudge in `moraleStep`, the portal and declare logits (`portalPull`, `declarePull`), and the showcase in recruiting.

## The answers at the door
- **PROMISE IT:** a morale lift now (`promised`); the storyline opens.
- **BE HONEST: NO:** he expects less of a role this season (`MORALE.straight`, ×0.85 on his expected role). A proud man is upset (`honest` × (pride − 1)). The word grows a little (`cred.honest`, at most `honestCap` a season).
- **NOT NOW:** a small sting, by pride (`brushed`).
- **Check-ins:** KEEP THE PROMISE, or TAKE IT BACK (morale `release`, word `cred.release`).

## A season-ending injury (`voidHurtPromises`)
When a player with an open promise for this season is hurt for the season, the promise is called off right after the week's injuries (the results step). Nothing is judged: no payoff, no grudge, no portal or declare push, and the word doesn't move. His storyline closes with "CALLED OFF: HE IS OUT FOR THE SEASON (TORN ACL). NO EFFECT ON YOUR WORD". A promise made in the offseason for next season stands. Shorter injuries leave the promise standing: the games he misses still count against it.

## Retention, in the offseason
- **LEAVING tab:** MEET (an honest talk), PROMISE HIS ASK, OFFER the counter (the most valuable other promise for him), LET GO, ENCOURAGE.
- **Declare watch:** MEET, PROMISE, OFFER.
- **The hold:** a promise takes `hold` (the draft's `declareHold`) × its value to him (`MEETINGS.value`, by why he's leaving) × `believe` off his leaving logit.
- Each card uses the same plain lines as the door: HE WANTS, TO KEEP IT, IF YOU KEEP IT, IF YOU BREAK IT, YOUR WORD.

## The word (`SeasonState.word`)
- Credibility runs 0..1 and starts at `cred.start` (0.5). It follows the coach across seasons and jobs.
- **How it moves:** KEPT +0.05, BENT −0.015, BROKEN −0.1, honest talk +0.01 (capped at `honestCap` a season), taking a promise back −0.02.
- **What it does:**
  - `believe` = 0.5 + cred scales every retention promise's hold.
  - Recruiting adds `credRecruit` × (cred − 0.5) to the user's COACH factor.
  - The portal adds `credPortal` × (cred − 0.5) to his appeal.
- **CPU staffs hold no word** and keep the portal's own start/snaps promises.
- **Labels:** TRUSTED, KEEPS HIS WORD, NO TRACK RECORD, DOUBTED, NOT TRUSTED.
- **When it's judged:** `startOffseason` runs `judgeMeetingPromises` before the portal's `judgePromises`. The news gets one line.

## Delegation
DYNASTY → PLAYER MEETINGS: YOUR DOOR or STAFF (`delegate.meetings`). F on the door screen hands it to the staff too. Delegated, nobody comes.

## Balance (MEETINGS in `npm run season`)
- One season each under three policies, same seed: promise everything, be honest with everyone, send them away.
- Records must stay identical or within noise across policies. Promise-all should leave the word lower than honest.
- Asks: about 3–8 a season including camp, none from deep backups. Measured on Georgia: 8 (3 at camp). Over 6 seeds, records by policy are within noise.

## Open
- **"Your offense":** his two plays in the call sheet as an incentive, not an obligation.
- **More promises:** captaincy (with captains), a position trial (with position changes), "recruit my guy".
- **Promise collisions:** a pass-heavy promise to the QB showing on the RB's open ask.
- **Transfers' promises** (the portal's offers) still use the old start/snaps judging and don't move the word.
