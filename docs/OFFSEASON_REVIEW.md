# The offseason review

When an offseason rolls into the next season, the user sees two pages before the hub:
- **THE NEW-LOOK <SCHOOL>** (`render/reviewScreen.ts`)
- **OFFSEASON GROWTH** (`render/growthScreen.ts`)

After them comes the opener's Week Wrap. Both pages reopen all season from the TEAM page (O, or the gold OFFSEASON link in its header). They replace the opener's old NEW ARRIVALS and NEW STARTERS cards.

The pages are display only: nothing in the sim reads what they record. `src/moments.test.ts` runs the same offseason with `REVIEW.on` and `WHY.on` off and checks that the state is otherwise identical. `npm run season` changes only timing and the opener's card count.

## Where the facts come from
Everything is grounded in what the sim decided. Only wording is invented, plus one seeded "second voice" (see the recruiting credits below).

| Fact | Source |
| --- | --- |
| Why a recruit signed | `RecruitingState.why`, written by `noteWhy` in `season/recruiting.ts` when he commits to the user. It holds `appealTerms` (the terms of `recruitAppeal`; a test holds their sum to it), the interest the staff built (`INT`), and the edge of each term over the runner-up school. The card shows the edge's top three as shares; it shows his own terms when there was no runner-up. |
| Why a transfer came | `PortalState.why`, written by `noteWhy` in `season/portal.ts` (in `decide` and `signEarly`). It holds `score`'s terms: his motives × the factors, the room, the scheme, culture fit, interest, a former coach's pull (`FOLLOW`) and the coached pull. It also records the old coach he followed, any promise, and the runner-up. |
| The lead recruiter | For a recruit, his position coach when he committed (`why.c`): that coach drives the weekly contacts. For a transfer, his position coach now. |
| Recruiting credits | The head coach for an in-home (`rs.homes`); a staff coach whose pipeline (`coachPipe`) covers his home state; a recruiting lead in that state (`staffTerms`); the coordinator when THE SCHEME is a top-two reason; the old coach a transfer followed. When no fact names anyone else, about half the time a seeded line credits his side's coordinator (STAYED IN TOUCH ALL FALL ...). |
| The visit | The user's home game in `rs.visits` for him: the score, the opponent's AP rank that week, and the verdict from `rs.vibe`. |
| Before the offseason | `OffseasonState.before`, taken by `startOffseason`: the roster with each player's overall and starting slot, team and unit ratings, record, AP rank, pipelines, the staff. |
| Losses | Each player in `before` not on the new roster: drafted (round, city), graduated, declared, transferred (to where), or left FBS. |
| Rooms | Each group's starters' mean overall: before, now (less growth), and after growth. Its new starters, losses and arrivals, and its depth now. The need label: GUTTED when it lost half its starters or more and fell 1.5+; THIN when it fell 1+; RELOADED when it lost players and held or rose; SET otherwise. |
| Staff | Chairs that changed between `before.staff` and now, where each hire came from (`carousel.log`), and who left and where to. Each coach's signees as lead recruiter, star points (5:100 ... 1:5), followers, and players whose top reason was his scheme. |
| Growth | `growOffseason` returns the user's `OffseasonGain`s, which now include the rating deltas. |

## The pages
- **OVERVIEW:**
  - the strip: class rank, transfers in and out, departures, team OVR before and now, the program's standing and its change;
  - up to 6 story cards, the best of each kind first: REPLACING <STAR>, FOLLOWED HIS COACH, THE NEW OC/DC or position coach, <RECORD> SOLD THE CLASS (or N SIGNED AFTER a losing year), THE <ST> PIPELINE, KEPT HIM HOME, THE BIG GET, FLIPPED, TOP RECRUITER;
  - WHY THEY CAME: reasons summed over every arrival;
  - THE SEASON BEHIND IT: record, bowl, signees who came for a winner, visits that saw wins, flips, and after a losing year what sold them instead.
- **ROOMS:** nine group tiles (NEED, starters before > now, out, in, the new starter); a click opens the room's detail.
- **CLASS:** every signee and walk-on in a table (R sorts by RANK, POS, RECRUITER or STATE). His card shows the ranks, hometown and pipeline, his depth and dev trait, his position's six key ratings, WHY HE SIGNED, WHO RECRUITED HIM, the visit, a flip or the runner-up.
- **TRANSFERS:** the transfers in, then every loss. A loss's card says where his spot went.
- **STAFF:** every chair (NEW from where, for whom); THE RECRUITING BOARD by star points; the selected coach's arrivals.
- **HOMETOWNS:** a tile map of the states, shaded by signees, gold-outlined for a pipeline (a coach's, with his name), with the home state marked. Hover or click a state for its signees.
- **OFFSEASON GROWTH:** team, offense and defense before and after growth; the average gain (BOWL PRACTICES +10% when it applied); the four biggest movers with the ratings they raised; every returner; the average gain by room and by last season's class.

`SeasonState.review` is the current season's review only. It is not carried into the next season. Dev: `game.devReview('kansas', seed, seasons)`.
