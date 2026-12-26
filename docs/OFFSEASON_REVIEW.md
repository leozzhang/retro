# The offseason review

When an offseason rolls into the next season, the user sees two pages before the hub:
- **THE NEW-LOOK <SCHOOL>** (`render/reviewScreen.ts`)
- **OFFSEASON GROWTH** (`render/growthScreen.ts`)

After them comes the opener's Week Wrap. Both pages reopen all season from the TEAM page (O, or the gold OFFSEASON link in its header). They replace the opener's old NEW ARRIVALS and NEW STARTERS cards.

The pages are display only: nothing in the sim reads what they record. `src/moments.test.ts` runs the same offseason with `REVIEW.on` and `WHY.on` off and checks that the state is otherwise identical. `npm run season` changes only timing and the opener's card count.

## A briefing before the growth
The review reads as a briefing right after the portal and signing day, before the offseason's workouts. Every overall, depth spot, starter, room average, key rating and team or unit rating in it is **before growth**: `buildReview` takes each player's offseason gain (`OffseasonGain.d`) back out of his ratings and works from that squad. The gains show only on OFFSEASON GROWTH, which goes from the review's numbers (`season.ovr[1]`, `units[*][1]`) to the grown ones (`[2]`).

The first look stays simple: tables hold a few short columns, and the details sit behind a click (a row's card, a story card, a room) or a hover (a staff row, a HOW THEY WERE WON row, a state). Text is laid out so nothing gets cut. The screen's `fit` and `short` record every cut on `globalThis.__reviewCuts` when that array exists, and the browser audit asserts it stays empty on every tab.

## Where the facts come from
Everything is grounded in what the sim decided. Only wording is invented, plus one seeded "second voice" (see the recruiting credits below).

| Fact | Source |
| --- | --- |
| How a recruit was won | `RecruitingState.why`, written by `noteWhy` in `season/recruiting.ts` when he commits to the user: the week, the runner-up school, a flip. With `rs.visits` (his official visit), `rs.homes` (your in-home), the pipelines and his home state, these are HOW WE GOT HIM. The appeal terms are recorded too (`appealTerms`; a test holds their sum to `recruitAppeal`), but no page shows them as shares: a player can't be pinned to one reason. They only name a coordinator's CAME FOR HIS SCHEME players (SCHEME among his top two edges over the runner-up). |
| How a transfer was won | `PortalState.why`, written by `noteWhy` in `season/portal.ts` (in `decide` and `signEarly`): the portal round, the old coach he followed, any promise, the runner-up. |
| The lead recruiter | For a recruit, his position coach when he committed (`why.c`): that coach drives the weekly contacts. For a transfer, his position coach now. |
| Recruiting credits | The head coach, YOU, for an in-home (`rs.homes`); a staff coach whose pipeline (`coachPipe`) covers his home state; a recruiting lead in that state (`staffTerms`); the coordinator when THE SCHEME is a top-two reason; the old coach a transfer followed. When no fact names anyone else, about half the time a seeded line credits his side's coordinator (STAYED IN TOUCH ALL FALL ...). |
| The visit | The user's home game in `rs.visits` for him: WON 27-7 VS #23 OKLA (the opponent's AP rank that week). |
| Before the offseason | `OffseasonState.before`, taken by `startOffseason`: the roster with each player's overall and starting slot, team and unit ratings, record, AP rank, pipelines, the staff. |
| Losses | Each player in `before` not on the new roster: drafted (round, city), graduated, declared, transferred (to where), or entered the portal with no FBS school. The last two are flagged `portal`: TRANSFERS' OUT list is those only. |
| Rooms | Each group's starters' mean overall: as the season ended, and now (before growth). Its new starters, losses and arrivals, and its depth now. The need label: GUTTED when it lost half its starters or more and fell 1.5+; THIN when it fell 1+; RELOADED when it lost players and held or rose; SET otherwise. |
| Staff | Chairs that changed between `before.staff` and now, where each hire came from (`carousel.log`), and who left and where to. The head coach is YOU (`review.you`). Each coach's signees as lead recruiter, star points (5:100 ... 1:5, the board's order), followers, and his scheme's players. |
| Growth | `growOffseason` returns the user's `OffseasonGain`s, which now include the rating deltas. |

## The pages
- **OVERVIEW:**
  - the strip: class rank, transfers in and portal departures, departures, team OVR before growth and as the season ended, the program's standing;
  - up to 6 story cards, a title and one line each, the best of each kind first: REPLACING <STAR>, FOLLOWED <COACH>, THE NEW OC/DC or position coach, <RECORD> SOLD THE CLASS (or N SIGNED AFTER a losing year), THE <ST> PIPELINE, KEPT HIM HOME, THE BIG GET, FLIPPED, TOP RECRUITER. A click opens what it's about: the player's card, his room, or the coach on STAFF;
  - HOW THEY WERE WON: counts only (OFFICIAL VISITS, IN-HOMES BY YOU, IN-STATE, FROM PIPELINES, FLIPPED, FOLLOWED A COACH, PROMISED A START; rows of 0 hidden); hover a row for the names;
  - BEAT OUT: the schools that finished second (or lost a flip), by count;
  - LAST SEASON: record and AP rank, the bowl, standing before and after.
- **ROOMS:** nine group tiles (NEED, starters before > now, out, in, the new starter); a click opens the room's detail.
- **CLASS:** every signee and walk-on in a table (R sorts by RANK, POS, RECRUITER or STATE). His card: ranks, hometown, depth and dev trait, his position's key ratings, HOW WE GOT HIM (committed when, the visit, the in-home, the pipeline, a flip or the school he picked you over), WHO RECRUITED HIM.
- **TRANSFERS:** the transfers in (POS, NAME, FROM, OVR, SPOT), then the players who left through the portal (where to, or NONE). A loss's card says where his spot went.
- **STAFF:** every chair (BACK, or NEW: FROM where) and its signees; THE RECRUITING BOARD by star points. Hover or select a coach for the detail: whom he replaced, who followed him, who came for his scheme (OC and DC), whom he recruited and helped on.
- **HOMETOWNS:** a tile map of the states, shaded by signees, gold-outlined for a pipeline (a coach's, with his name), with the home state marked. Hover or click a state for its signees.
- **OFFSEASON GROWTH:** team, offense and defense before and after growth; the average gain (BOWL PRACTICES +10% when it applied); the four biggest movers with the ratings they raised; every returner; the average gain by room and by last season's class.

`SeasonState.review` is the current season's review only. It is not carried into the next season. Dev: `game.devReview('kansas', seed, seasons)`.
