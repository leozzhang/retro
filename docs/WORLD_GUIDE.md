HOW TO MAKE A WORLD
===================

A world is one file that changes the game's names and look: schools, mascots, conferences, colors,
logos, coaches, player names, bowls, rivalries and awards. You can also move teams between
conferences and set how strong each program is, within limits. Each dynasty picks its world when it
starts and keeps it for good.


THE SHORT VERSION
-----------------
1. In the game, open WORLDS, pick DEFAULT WORLD and press EXPORT. This writes the template, a full
   world file, into your worlds folder.
2. Open that file in a text editor. VS Code is a good free one: it suggests field names and flags
   mistakes while you type.
3. Change what you want and save. Anything you delete goes back to the game's default.
4. Back on WORLDS, your file shows as NEW IN FOLDER. Press Enter. The game checks the file and lists
   anything it can't use, anything it brought into range, and anything worth knowing.
5. Press ADD WORLD. Start a dynasty and pick your world, or pick it on the exhibition screen.

Edited the file again? On WORLDS it shows as CHANGED IN FOLDER. Press Enter, then UPDATE WORLD.
Dynasties you already started keep the version they started with.


WHERE THE FOLDER IS
-------------------
Documents/Barely College Football/Worlds

OPEN FOLDER on the WORLDS page (or F) opens it. The game also keeps two files there: this guide and
bcf-world.schema.json, which your editor uses to check the file. Leave the schema next to your files.

A world with its logos as separate pictures goes in its own folder:

    Worlds/
      My World/
        my-world.bcfworld.json
        logos/
          alabama.png
          auburn.png


THE FILE
--------
The file is JSON: text with {braces}, "quoted names" and commas between items. Only three lines are
required:

    {
      "format": "bcf-world",
      "version": 1,
      "name": "My World"
    }

Everything else is optional. A small world that renames one team looks like this:

    {
      "format": "bcf-world",
      "version": 1,
      "name": "My World",
      "teams": {
        "alabama": { "school": "Riverton", "mascot": "Otters", "abbr": "RIV" }
      }
    }

Teams are listed by id ("alabama", "ohiostate", ...). The ids never change. The template lists all
138, and in VS Code you can hover an id to see which team it is.


WHAT YOU CAN CHANGE
-------------------
For each team, under "teams":

    school, mascot      the names shown everywhere (up to 22 letters each)
    abbr                scoreboard name, up to 5 letters, different for every team
    conference          a conference name from "conferences"
    state               two-letter state, for hometowns and recruiting
    colors              "primary" and "secondary", as #RRGGBB
    uniform             helmet, stripe, logo, mask, jerseyHome, trimHome, jerseyAway, trimAway,
                        pantsHome, pantsAway, socks (#RRGGBB); the rest come from colors
    logo                a PNG picture; easiest as logos/<id>.png next to the file
    coach               the head coach: { "first": "...", "last": "..." }
    staff               assistants by job: OC, DC, QB, RB, WR, TE, OL, DL, LB, DB, ST, TRAINER
    roster              player names by position, best player first:
                        [ { "name": "John Smith", "pos": "QB", "num": 7 } ]
    tier, prestige, target, units, standouts, offense
                        how good the program is (see LIMITS)

For the whole world:

    conferences         the list of conferences; this list replaces the default one
    bowls               bowl names and which conferences they take
    rivalries           { "a": "alabama", "b": "auburn", "name": "...", "rivalryWeek": true }
    awards              top, qb, rb, wr, k: { "name": "..." }; the top award also has a "short" name
    labels              press, playoff, pro: the poll, playoff and draft names (up to 10 letters)
    draft               "cities": the pro teams' cities (24 to 40)
    names               "first" and "last": name lists for generated players and coaches (20+ each)


LOGOS
-----
Logos are pixel art: PNG pictures, at most 128 wide and 64 tall. Small art looks best, around 32x16
to 64x32. The game draws them sharp at midfield, on the team pickers and on program pages. Name each
picture by team id (alabama.png) and put them in a logos folder next to the world file. When the
world is added, the logos go into it, so its export is one file you can share.


LIMITS (WHY SOME NUMBERS CHANGE)
--------------------------------
Strength is guarded so the game stays balanced. Numbers outside these limits are brought in, and the
check lists each one:

    tier                1 (a national power) to 5
    prestige            12 to 97
    target.off          58 to 90
    target.def          56 to 92
    target.st           62 to 88
    units               -2 to +2 a position group
    standouts           at most 8 a team, at most 3 of them elite
    conference games    at most the conference's size minus 1, and at most 10
    title games         only in conferences with 4 or more teams

The check also warns you when the whole league is much stronger or weaker than the default, or when
there are many more top-tier programs than usual. Those worlds still work: talent spreads thinner at
the top.


WHEN THE CHECK SAYS NO
----------------------
    ISN'T VALID JSON         a missing comma or quote, or an extra comma before } or ].
                             The message says where; VS Code underlines it in red.
    UNKNOWN TEAM ID          ids are fixed; copy them from the template.
    ... WHICH THIS WORLD DOESN'T LIST
                             a team's conference isn't in "conferences". When you list
                             conferences, list all of them.
    TWO TEAMS USE THE ABBREVIATION
                             every abbr must be different.
    THE LOGO IS ...x...      the picture is bigger than 128x64.


SHARING
-------
EXPORT on the WORLDS page writes a world as one file, logos included. Send that file. Whoever gets it
puts it in their worlds folder, and it shows up on their WORLDS page as NEW IN FOLDER.

Share only what you have the right to share. The game comes with its own fictional world, and any
world you make or download is your own.
