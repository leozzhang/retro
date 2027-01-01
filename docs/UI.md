# UI: fitting text, notes that clear, and the UI tour

Every screen is drawn in 640x360 view pixels in a monospace pixel font (one character is `size` pixels wide). The world file lets players put a name up to its length limit anywhere (docs/WORLDFILE.md), so a screen can't assume a name's length. These are the rules that keep text whole and readable, and the tour that checks them.

## Text is never cut
Don't `slice` a string to make it fit. Lay it out to fit instead, with the helpers in `src/render/text.ts` (and `links.ts` for clickable text):

| Helper | What it does |
| --- | --- |
| `fitCell(g, s, x, y, maxW, opts)` | One line in a cell: shrinks from the size (8) down to 6, then squeezes the width (never below half). The usual call for a table cell. |
| `linkCell(g, s, x, y, maxW, opts, link)` | `fitCell` for a clickable name. |
| `nameFit(g, name, maxW)` | A person's name for a cell: whole, else "F. LAST", "F. M. LAST", else the last word. Draw the result with `fitCell`/`linkCell`. |
| `textPair(g, left, right, x0, x1, y)` | Two texts on a row (a title and its right-hand value) sharing the width. |
| `fitText(g, s, x, y, maxW, opts)` | Shrinks to 6 px, then wraps onto two lines. |
| `wrap(s, n)` | The one word wrap (`n` characters a line). A word longer than a line starts its own line and breaks. |
| `wrapFit(s, n, maxLines)` | Wraps at 8 px, or at 7 or 6 px (more to a line) when the text needs more than `maxLines`. Every line kept. |
| `drawRich(g, line, x, y, opts, maxW)` | Rich text (links in it) in `maxW`. |
| `drawCardLines(g, build, n, x, y, bottom)` | A card's wrapped lines between `y` and `bottom`, rewrapped smaller when they need more rows (`meetingScreen.ts`). |
| `cut(s, n)` | The only allowed truncation, recorded by the audit. Keep it for the hint bar's last resort. |

Slicing a list (the top five, the rows that fit a page) is fine: that's data, not text. Dropping the lines of a wrapped text is not: use `wrapFit`.

A scrolling list shows `drawScrollbar` (`hud.ts`) beside it and scrolls with the wheel (`listScroll` in `game.ts`), rather than an "x-y OF n" line.

## Clickable names
Names are links (`src/render/links.ts`): a team opens its program page, a game its page, a player his page, a coach his STAFF card. A link resolves as it's drawn (`live`, over `season/whereNow.ts`): a player goes to the roster he's on now (after a transfer, his new school), a former player of the user's to his ALUMNI plaque, a coach to the staff he's on now; with nowhere to go the name is plain text, never a link that does nothing. `findSpans` (news, registry stories, plaque lines) also matches the user's former players by name.

Where a player opens (`Game.followLink`): from a program page or a game page, the registry (Esc comes back); from the hub, news and the offseason screens, the user's own player opens on his roster card.

What's a link: names in prose (news, stories, plaque lines), a card's header and the "who" on it (the coach who scouted, evaluated or wants him). A list row whose click selects the row isn't; its card's header is. Modal decision screens (meetings, moments, redshirt asks) and in-game subs have none. A screen with links follows them in its update (`Game.clickLink`) before its own clicks. `linkRun` draws a line with a link inside it.

## Notes clear themselves
A screen's `note` (what just happened: OPENED THE WORLDS FOLDER, a portal action, a carousel call) clears after `NOTE_SECS` in `game.ts`: 3 s plus a second per 25 characters, at most 7 s. `Game.expireNotes` walks the views with a `note` each step; a note ending in "..." (work in progress) stays until it's replaced. Screens draw `v.note || hints`, so the key hints come back when it clears. A new view with a note goes in `expireNotes`.

## The UI tour
`npm run uitour` (`scripts/ui-tour.mjs`) starts Vite and headless Chrome and drives the game through every screen in four worlds. It saves a screenshot of each stop to `uitour/<world>/` and writes `uitour.txt` with each stop's flags. It takes about 5 minutes.

- **Worlds**: `default`, and three stress worlds from `src/world/stressWorld.ts`. `max` has every name at its length limit with no spaces. `spaced` is the same lengths with spaces. `min` has 1-3 letter names. A test checks that each passes the world check.
- **Stops** (`src/game/uiTour.ts`, dev builds only, `window.__tour`):
  - the menus: worlds with 40 installed, a long check, 20 saves, delete confirms;
  - an exhibition game: kickoff, call, subs, presnap, play, final;
  - every hub page, the program tabs, the playbook, prep, office and settings;
  - game pages and the week wrap;
  - every offseason stage and tab: carousel, departures, portal, recruiting, review, growth.
- **Window sizes**: the title, worlds, a game and the hub also run at 800x600, 1366x768 and 2560x1440.
- **Env**: `UITOUR_WORLDS=max,default`, `UITOUR_ONLY=portal-,hub-home` (names or prefixes), `UITOUR_SIZES=` (empty: 1280x720 only), `CHROME=path`.

The audit (`src/render/uiAudit.ts`) is off unless the tour turns it on. It records every string `text()` draws and flags:

- **OFF**: any part of a string outside the 640x360 view.
- **OVERLAP**: two different strings' boxes crossing by more than 2 px.
- **COVERED**: an opaque fill drawn over part of a string.
  - A fill over the whole string just hides it.
  - A fill over 60%+ of the screen is a page or modal on top, and so is a dim backdrop over 60%+ of the screen.
- **CUT**: `cut()`, a `slice(0, n)` of a string that's then drawn without its whole, or `drawCardLines` running out of rows.
- **SQUEEZED**: `fitCell` squeezing below `SQUEEZE_MIN` (0.65), which is past reading.

The field's scenery (yard numbers, end zone lettering) is exempt (`sceneryText`).

Run the tour after changing a screen's layout or adding one; add a stop for a new screen. The audit can't see clutter or alignment, so look over the stop's screenshots too.
