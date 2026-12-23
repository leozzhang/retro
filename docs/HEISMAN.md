# The Heisman's weight

The Heisman race was display only: a storyline and a ceremony. Now the trophy is worth something to every program, and a user's player in the race brings decisions.

Code: `src/season/heisman.ts` (`HEISMAN`), the calls in `src/season/calls.ts` (`HEISMAN_CALLS`).

## What it's worth (every team)
The finalists are the top `finalists` (4) of the vote at selection, kept in the history (`SeasonSummary.hf`, winner first).
- **Draft:** `draft` (+2 for the winner, +1 for another finalist) on his draft value (`tapeValue`, `Tape.h`).
- **Standing:** `standing` (1.5) power-rating points on the winner's program's season score (`heismanStanding`).
- **Pipeline:** the winner counts as `halo` (1) pick and another finalist 0.5 at his position group, in recruiting's NFL want and the portal's NFL pipeline (`haloPicks`), like national attention's halo.
- **Declare:** an underclassman finalist gets `declare` (+0.4) on his declaration logit.
- **The control:** `HEISMAN.on` false.

## The user's player in the race
While the user's player is in the top `HEISMAN.top` (5) of the race the voters see (computed in the call step, not read from the display's weekly race), a call may come: `HEISMAN_CALLS`, a 60% chance a week, at most 3 a season, 2 weeks apart, each type once, outside the weekly cap.

| Type | When | Options (staff's in bold) |
| --- | --- | --- |
| KEEP HIM IN? | the next opponent is unranked with a win share of `soft` (.500) or less | keep him in (in a simulated game he plays through a big lead: more stats, more snaps and hits, fewer for his backup) / **the twos finish it** |
| THE HEISMAN CAMPAIGN | any week | campaign for him (Heisman score x1.12, his mood up, team mood down a little) / **let his play talk** (team mood up a little) |
| TEAMMATES TALKING | his best other skill starter | sit down with him (the promise he asks for: more passing or more running) / a team meeting (team mood up, the star's mood down) / **let it go** (the teammate's mood down) |
| THE HEISMAN WINNER / BACK FROM NEW YORK | after selection, an underclassman finalist | ask him for one more run (declare pull down, his mood down a little) / give him your blessing (declare pull up, the word up a little, team mood up) / **say nothing yet** |

- **KEEP HIM IN** works through the engine game's garbage time (`MOPUP`): `Progress.hk` stamps the game, `engineTeam` passes him as `stay`, and `twosSquad` leaves him in. The cost is the sim's own: his snaps carry the injury risk the grades' snaps and hits do, and his backup's XP comes from the snaps he doesn't get. A live game is the user's to play.
- **The campaign** is `Progress.hz`, `exAward` (0.24) per point of exposure on his Heisman score (`heismanAward`).
- **The ceremony card** lists what it's worth: DRAFT STOCK UP, PROGRAM STANDING UP, RECRUITS AT HIS POSITION NOTICE.

**Dev:** `game.devCall('heisman')` puts a Heisman call to the coach now, if his player is in the race.

## Measured (HEISMAN in `npm run season`, part 2)
Miami, seed 102, one season a policy, Heisman calls only (2026-12-23):

| Policy | Record | Calls | His vote |
| --- | --- | --- | --- |
| first (campaign, sit down, one more run) | 14-1 | 3 | No. 3 |
| last | 14-1 | 2 | not a finalist |
| staff | 14-1 | 2 | not a finalist |

Records stay the same under every policy; the campaign moves a borderline candidate into New York. KEEP HIM IN didn't come on this seed (no soft opponent while he was in the top 5); `src/heisman.test.ts` covers it.

## Open
- **Finalists' draft rounds** against comparable non-finalists aren't in the report yet.
- **CPU programs don't campaign;** only the user's player can get the campaign's lift.
