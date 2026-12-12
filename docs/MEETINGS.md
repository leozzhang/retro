# Player meetings and the coach's word

Code: `src/season/meetings.ts`. Screens: `render/meetingScreen.ts` (the door), the LEAVING tab (`render/portalScreen.ts`), the declare watch (`render/departuresScreen.ts`). Tests: `src/meetings.test.ts`. Report: the MEETINGS section of `npm run season`.

Players come to the coach and want something. He can promise it, be straight with them, or send them away. What he builds is **his word**: whether people believe him.

## The anti-checklist rules
1. **Never judged per game, never by touches.** A promise is judged once, at season's end, over the whole stretch, with latitude. It comes out **KEPT**, **BENT** or **BROKEN**.
2. **Promises are about roles and things off the field, not play calls.** A start or snaps is kept through the depth chart, development through the prep page's emphases, and the spotlight through the SID. Throwing or running more is judged team-wide, by the season's pass share against where it stood, with a wide band. Nobody counts WR2's targets.
3. **Winning covers sins.** A team-first player (temperament `team` ≥ 1) forgives a bent promise in a season won at `judge.forgive` (2 of 3) or better.
4. **A warning, never a surprise.**
   - Open promises show **ON TRACK**, **ANTSY** or **SLIPPING** once they've had `checkGames` games: on the team screen's card, at the door, and on the leaving list.
   - A slipping one brings the player to the door for a check-in, where the coach can **TAKE IT BACK**. That costs the word less than breaking it.
5. **Breaking can be the right call.** It's a cost he chooses: the word, the player's morale, and his portal odds next offseason (`pb`, as the portal's old broken promise).
6. **At most `cap` (3) open,** one award campaign at a time, and never both "throw more" and "run more".

## The promises
| Kind | Kept by | KEPT / BENT bars (`MEETINGS.judge`) |
| --- | --- | --- |
| START | his starts over the team's games from the promise | 60% / 40% |
| SNAPS | games he played, or 20% starts | 60% / 35% |
| DEVELOP | emphasis games for his group, scaled to a season | 6 / 3 |
| SPOTLIGHT | the SID's campaign: ×(1 + `campaign`) on his award scores (season/awards.ts) | always kept |
| THROW MORE / RUN MORE | the season's pass share against where it stood | +3% / −1% |

`chipsFor` limits the promises to ones that make sense for him: throwing for QBs, receivers and tight ends, running for backs and linemen. A starter doesn't ask for a start.

## When players come
- **The door, in season** (`meetingWeek`, a week step after redshirts):
  - From week `fromWeek`, each healthy player rolls a weekly logit (`ask`): mostly **unhappy** players (morale under `unhappyAt`), plus a little for a blue-chip freshman and a proud top starter.
  - At most `perWeek` come a week, each one every `cooldown` weeks at most.
  - The user answers after the Week Wrap (and any redshirt requests), or later from HOME.
  - Asks left unanswered are the staff's when the next week runs: nothing promised, nothing lost.
  - Measured: 3 to 7 asks a season, more on losing teams (the MEETINGS report).
- **The answers at the door:**
  - **PROMISE IT:** a morale lift now (`promised`), judged at season's end.
  - **BE STRAIGHT:** he expects less of a role this season (`MORALE.straight`, ×0.85 on his expected role). A proud man bristles (`honest` × (pride − 1)). The word grows a little (`cred.honest`, at most `honestCap` a season).
  - **NOT NOW:** a small sting, by pride (`brushed`).
- **Retention, in the offseason:**
  - **LEAVING tab:** MEET (a straight talk, as before), PROMISE HIS ASK, OFFER the counter (the most valuable other promise for him), LET GO, ENCOURAGE.
  - **Declare watch:** MEET, PROMISE, OFFER.
  - **The hold:** a promise takes `hold` (the draft's `declareHold`) × its value to him × `believe` off his leaving logit.
  - **Its value** comes from `MEETINGS.value`, by why he's leaving: a buried player wants the start, a draft prospect his stock.
  - **Calibrated to the old promises:** at a neutral word his ask (a start, for a buried player) holds 2.5, the old PROMISE START, and snaps 1.6, about the old 1.5.

## The word (`SeasonState.word`)
- Credibility runs 0..1 and starts at `cred.start` (0.5). It follows the coach across seasons and jobs.
- **How it moves:** KEPT +0.05, BENT −0.015, BROKEN −0.1. Straight talk +0.01 (capped at `honestCap` a season). Taking a promise back −0.02.
- **What it does:**
  - **`believe`** = 0.5 + cred, which scales every retention promise's hold.
  - **Recruiting:** `credRecruit` (0.4 × (cred − 0.5)) adds to the user's school's COACH factor.
  - **The portal:** `credPortal` (0.1 × (cred − 0.5)) adds to its appeal.
- **CPU staffs hold no word** and keep the portal's old start/snaps promises, so the league's numbers don't move. Only the user's school reads it.
- Shown as a label at the door, on the LEAVING card and on the declare watch: HIS WORD IS GOLD, KEEPS HIS WORD, UNPROVEN, SHAKY, NOBODY BELIEVES HIM.
- **When it's judged:** `startOffseason` runs `judgeMeetingPromises` before the portal's `judgePromises`, which skips meeting promises. The news gets one line with the counts and the label.

## Delegation
- **Settings:** DYNASTY → PLAYER MEETINGS: YOUR DOOR or STAFF (`delegate.meetings`). F on the door screen hands it to the staff too.
- **When delegated:** nobody comes to the door. Retention keeps the staff's meetings when the portal or departures are delegated, as before.

## Balance (MEETINGS in `npm run season`)
- **One season each under three policies, same seed:**
  - **Promise everything, change nothing:** 2 of 3 promises broken, the word 0.50 → 0.35.
  - **Straight with everyone:** 0.53.
  - **Send them away:** 0.50.
- **Records are identical** across policies. Morale moves practice XP only, and the door's effects fade.
- Asks run 3 a season on a 13-2 Georgia and 5 to 7 on losing teams. Straight talk brings fewer back (lower expectations).

## Open
- **"Your offense":** his two plays in the call sheet as an incentive, not an obligation.
- **More promises:** captaincy (with captains), a position trial (with position changes), "recruit my guy".
- **Negotiating his market:** calling a bluff, with the staff's read of his market blurred by SCOUT.
- **Promise collisions:** a pass-heavy promise to the QB showing on the RB's open ask.
- **Transfers' promises** (the portal's offers) still use the old start/snaps judging and don't move the word.
