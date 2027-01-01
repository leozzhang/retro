# World files

A world file is one JSON file that renames and reshapes the game's world: teams, mascots, conferences, bowls, rivalries, award names, poll and draft labels, head coaches, assistants, roster names, uniforms, logos and, within limits, team strength. The game ships only its fictional default world (docs/WORLD.md). Real names come from files players make or share themselves. The guide for players is docs/WORLD_GUIDE.md; the plan for sharing on Steam is docs/SHARING.md.

Code: `src/world/`: `schema.ts` (the format), `validate.ts` (the check), `jsonSchema.ts` (the same rules as a JSON schema for editors), `apply.ts` (putting a world in place), `export.ts`, `store.ts` (the library, the folder's news, the exhibition's world), `files.ts` (file dialogs and the worlds folder), `logos.ts`, `registry.ts` (caches that reset). Screens: `render/worldsScreen.ts` (WORLDS on the title menu, and a new dynasty's CHOOSE A WORLD).

## Using one
- **Nothing is "in use".** Each dynasty picks its world as it starts: + NEW DYNASTY, then CHOOSE A WORLD (skipped when the library has only the default), then the school. The dynasty keeps a copy of that world (`slot-world-v1-N`) and always loads in it. Deleting or updating a world never touches a save, and saves from before worlds load in the default. The exhibition has its own WORLD row (O), remembered under `exhibition-world`. The title shows the world of the most recently played save (the default with no saves): `Game.applyTitleWorld`, its reel held back until that world is in place.
- **WORLDS** on the title menu is the library: DEFAULT WORLD (EXPORT it for the template) and every imported world. IMPORT checks a file first: what refuses it, what was brought into range, what's worth knowing; ADD WORLD installs it. EXPORT (or Enter) writes a world as one file to share, logos included. DELETE removes an imported world. OPEN FOLDER (F, desktop) opens the worlds folder.
- **The worlds folder** (desktop): `Documents/Barely College Football/Worlds`. The game writes the guide (`HOW TO MAKE A WORLD.txt`, from docs/WORLD_GUIDE.md) and the schema (`bcf-world.schema.json`) there at boot, and lists the folder's files on WORLDS each time the page opens: a world file at the top level, or a subfolder with one world file and a `logos/` folder. A file not in the library shows as NEW IN FOLDER; one changed since it was added (or an export of a world, once edited) as CHANGED IN FOLDER, and adding it replaces that world (UPDATE WORLD). The library keeps each world's source file name and a hash (`sourceHash`); exports the game wrote are remembered (`worlds-seen`) so they don't come back as news unedited. Exports and imports open their dialogs in the folder.
- Logos: put PNGs named by team id (`alabama.png`) in a `logos/` folder next to the file (desktop), or pick them together with the file (browser). They're folded into the world, so EXPORT gives one self-contained file.

## Making one
Start from the template: EXPORT the DEFAULT WORLD. It lists every team by id with all its fields, every conference, bowl, rivalry, label, award and name pool, and starts with `"$schema": "./bcf-world.schema.json"`, so an editor such as VS Code checks it and suggests fields while it sits in the worlds folder (the game ignores `$schema`; a test holds the default export to the schema). Edit what you want, delete what you don't. **Any field left out keeps the default**, so a file can be as small as a few renames:

```json
{ "format": "bcf-world", "version": 1, "name": "My World",
  "teams": { "stanford": { "school": "Palo Alto", "mascot": "Redwoods" } } }
```

| Field | What it is |
|---|---|
| `format`, `version`, `name` | Required: `"bcf-world"`, `1`, and the name shown in the list (40 characters). `author`, `description` are optional. |
| `labels` | `press` (the writers' poll, "PRESS TOP 25"), `playoff` (the committee's rankings), `pro` (the pro league: "THE PRO DRAFT"). 10 characters each. |
| `awards` | By key: `top` (the top award; `name` and `short`, the word fans say, "won the Stiff-Arm"), `qb`, `rb`, `wr`, `k`. The keys are neutral words (`AWARD_KEYS`, world/schema.ts); the game's internal award ids, which files made before used, still read. |
| `conferences` | The whole list, if given: `name`, `abbr` (5), `confGames`, `champGame`, `independent`. Teams and bowl tie-ins name conferences by `name`. |
| `teams` | By team id (the 138 ids in the template; adding or removing teams comes later). Fields below. |
| `bowls` | The whole list, best pick first: `name`, `tieIns` (two conference names or `null`). |
| `rivalries` | The whole list: `a`, `b` (team ids), `name`, `rivalryWeek` (played the last regular-season week; one a team). |
| `draft.cities` | The pro teams that pick, one pick each a round (24-40). |
| `names` | `first` and `last` name pools for generated players, recruits and coaches (20+ each). |

A team: `school`, `mascot`, `abbr` (5, unique), `conference`, `state` (two letters: hometowns and pipelines), `colors` (`primary`, `secondary`), `uniform` (any of `helmet`, `stripe`, `logo`, `mask`, `jerseyHome`, `trimHome`, `jerseyAway`, `trimAway`, `pantsHome`, `pantsAway`, `socks`; the rest derive from `colors`), `logo` (a PNG data URL, at most 128x64; drawn at midfield, on the team panels and the program page; pixel art at 2x-4x scale looks best), `tier`, `prestige`, `target`, `offense`, `units`, `standouts`, `coach` (the head coach as the first season opens: `first`, `last`), `staff` (assistants by chair: `OC`, `DC`, `QB`, `RB`, `WR`, `TE`, `OL`, `DL`, `LB`, `DB`, `ST`, `TRAINER`), `roster` (names, below), `history` (below).

**Roster names.** `roster` is a list of `{ "name", "pos", "num"? }`. At each position the generated players, best first, take the names in order; standouts keep their own. A number sticks only if nobody else wears it. Names only: ratings are as generated, so a roster of names never changes the sim.

**History.** A team's `history` is a full `ProgramHistory` (data/fbs/programHistory.ts: national titles, conference titles, playoff years, bowls, top-award winners, all-time record, the coach's first year, the last five seasons). Left out, it's generated for the world (src/worldHistory.ts) from the teams' tiers, conferences and bowls, so a world's history agrees with itself. Given for some teams only, those teams' pages show the file's and the rest are generated.

## Guarded strength
Team strength (`tier`, `prestige`, `target`, `units`, `standouts`) drives recruiting, polls, standing, the carousel and every number the season report checks against real FBS. A world may set it, but only inside the default world's own ranges (`RANGES` in world/defaults.ts): prestige and each `target` between the default's lowest and highest, units -2..2, a team's standouts and elite standouts no more than the most the default gives one team. Out-of-range values are brought in and listed on the import screen. Some files are refused outright: a bad format, an unknown team id, a team in a conference the file doesn't list, a tie-in or rivalry naming an unknown team or conference, a bad color, a logo that isn't a PNG or is too big, or two teams with the same abbreviation.

The import screen also warns, without refusing, when:
- the league's mean target is more than 2 off the default, or a tier holds more than twice the default's count (ratings shift league-wide; records and recruiting still work);
- a conference has fewer than 4 or more than 20 teams;
- there are more bowl slots than eligible teams most years, or very few bowls;
- a team has more than 4 rivalry games;
- a name pool is too small (the default is used).

Conferences adjust to their size: `confGames` is cut to size − 1 (and at most 10), and no title game under 4 teams. A team can move to any conference, and the schedule still gives everyone 12 games (world/world.test.ts).

To see what a world does to the sim, run any report in it: `WORLD=path/to/file.json npm run season` (src/world/testWorld.ts applies it in every test file).

## How it works
`applyWorld` (world/apply.ts) resets the data to the default world (copied in world/defaults.ts before anything changes it), lays the file over it **in place** (`PROFILES`, `TEAMS`, `CONFERENCES`, `CONF_ABBR`, `CONF_RULES`, `BOWLS`, `RIVALRIES`, `TEAM_HISTORY`, `TEAM_STATE`, the name pools, `PRO_CITIES`, `AWARDS`, `LABELS` and `TROPHY` in data/world.ts), then clears every cache built from them (`worldCache` in world/registry.ts). So:
- A new cache keyed by team, coach, athlete or recruit wraps its `Map` in `worldCache(...)`.
- Display names are read when drawn: no constant built at load from a team, conference, label or trophy name (a getter where an object needs one, as `TIPS` in render/staffScreen.ts).
- Conferences are strings named by the world. Test `isIndependent(c)` (data/season/conferences.ts), never a name.
- Names drawn from rng (players, coaches) are replaced after generation, so a world that only renames leaves every rating and result the same. The default world exported and applied again changes nothing (world/world.test.ts), and with no world applied the season report is byte-identical to before worlds.

## Editing in a dynasty (EDIT THE LEAGUE)
A player who doesn't want to touch a file can change the league from inside a dynasty. Click the team's name at the top left of any program page, or use EDIT LEAGUE (L) on the dynasty's SETTINGS page. The editor (`render/leagueScreen.ts`) lists the teams under their conferences (this season's), each conference's teams by school, opened on the team the player came from. Each team's school, mascot, abbreviation, two colors and next season's conference can be changed. The colors come from a palette or any hex code typed in the picker's HEX CODE box; typing replaces the code shown, and a preview shows the uniform. Each conference's header row renames it: its name (20 characters) and abbreviation. SAVE (L) is `Game.saveLeague`. A change counts only if something differs: a color picked again, in whatever case, is no change.

- **Names, abbreviations and colors change on save.** `world/edit.ts` `applyEdits` builds the edited world as `exportWorld()` with the edits over it and puts it in place. A recolored team drops its hand-tuned `uniform`, so the jersey follows the new colors; its logo stays.
- **Conference moves start next season.** The schedule and standings read the conferences live, so a move waits in `SeasonState.realign`. `newSeason` applies it (`season/realign.ts` `applyRealign`) after last season's chronicle and before the schedule is built. A conference a move changes gets its games a season for its new size (`confGamesFor`: its own rule, cut to size − 1). Moving a team back to its current conference cancels the move.
- **Conference renames change on save.** `applyEdits` takes the renames (`confRenames`, by the conference's name as the editor opened). The conference list, its teams, its rules and the bowls' tie-ins follow, as do moves already announced into it. `SeasonState.confRenames` keeps each old name and the one it goes by now, so a season on record under the old name is still the same conference (`season/confNames.ts` `sameConf`: the fans' "year two in the conference" and conference-title lines). The history is kept as written, in the old name. News: "The Magnolia is now the Deep South", or CONFERENCE NAMES for more than two at once; an abbreviation alone makes none.
- **The past stays.** The edited world keeps every program's `history` as it stands, so a move doesn't rewrite old conference titles the way a generated history would.
- **The rules** (`LEAGUE`, `leagueRules`) judge only the conferences the edits change, so a world file's own small conference doesn't block saving.
  - Save is blocked by: two conferences with one name, a conference with no name, an empty name or one over 22 characters, an abbreviation that isn't 2-5 letters or digits or is already taken, a bad color, a conference under 6 or over 20 teams, more than 10 independents.
  - Warnings: a conference under 8 or over 16 teams, its games a season changing, more than 4 independents, one conference holding more than half the tier-1 programs, a conference's average prestige moving more than 12, two teams with the same full name, two colors too close to tell apart.
- **News** (kind `league`, kept in each team's chronicle). A rebrand reads "The X Y rebrand as the X Z"; a colors-only change reads "X unveils new colors". An announced move reads "X will leave the A and join the B in 2027", and the new season opens with "X officially joins the B". More than two changes in one save fold into one item (`REALIGN.fold`): LEAGUE REBRAND, CONFERENCE REALIGNMENT, REALIGNMENT DAY. Abbreviation changes make no news. League news from the offseason carries into the new year's news. When the conference races are decided, a team in its first season in a new conference makes the news: its own headline if it won it, otherwise a first-season line, or one REALIGNMENT REPORT CARD past two (`newcomerNews`). The fans talk about moves too (docs/PROGRAM.md, Realignment).
- **The dynasty's own world.** The first save names it "DEFAULT WORLD (<SCHOOL> DYNASTY)", or "<WORLD> (EDITED)" in an imported world (which is never overwritten), and adds it to the WORLDS library, ready to EXPORT or to start another dynasty in. Each later save, and the realignment as a season turns, updates the same entry: its id is kept under `slot-worldlib-v1-N`. `Game.syncWorld` pins the world to the slot and updates the library whenever `editCount()` has moved.


`npm run realworld` (src/world/realWorld.test.ts) builds `worlds-private/real-fbs-2026.bcfworld.json` from the reference tag `real-world-2026` (real schools, mascots, conferences, bowls, rivalries, award names, standouts and program history) and `worlds-private/research/real-extras.json` (2026 head coaches, real conference abbreviations, the AP/CFP/NFL labels). It writes the import check to `worlds-private/real-fbs-2026.txt`. `worlds-private/` is gitignored and outside `public/`, so it's never committed or built. The generator holds no real names itself. Import the file from WORLDS to test. Never ship or share it.

The head coaches came from Wikipedia's list of current FBS coaches (through week 15 of 2026). Where it already lists a hire for 2027, the coach of the 2026 season was filled in by hand; those teams are listed under `verify` in real-extras.json.

## Later
Adding and removing teams, adding or removing conferences in the editor, the playoff's size and auto-bids, conference divisions, a spreadsheet route (CSV in and out), Steam Workshop (docs/SHARING.md), and a per-team logo picker in the game.
