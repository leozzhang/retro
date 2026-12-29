# Rosters: the teams and how their players are generated

Every team (138) has a **profile** (`src/data/fbs/profiles.ts`). The roster generator (`src/data/rosterGen.ts`) turns each profile into an 85-man roster, seeded by the team id, so the same team always gets the same players. Team overalls are **not** stored anywhere: `teamRatings` computes them from whoever is healthy and starting (`src/data/depth.ts`). For what each rating does on the field, see [RATINGS.md](RATINGS.md).

## Profiles
- The 138 profiles are the default fictional world (docs/WORLD.md). Their strengths came from research on the real 2026 season (2026-10-24, mid-season); the names, standouts and history were then replaced. The research itself (raw JSON, sources, the build script and the tables that were here) is on the `real-world-2026` git tag, for reference only.
- **Edit `profiles.ts` by hand.** Keep ids, names and abbreviations unique; `src/trademark.test.ts` checks that no real school, mascot or player comes back.
- **What a profile holds:**
  - place (`school`), mascot, abbreviation, conference, colors, **tier** (1 national power to 5 bottom of the top division or new to it) and **prestige** (tradition, 1-100)
  - **targets:** the overall of a typical starter on offense, defense and special teams, on a 55-95 scale (90+ = title contender unit, 62-67 = weak small-conference). Based on record, rank, recruiting talent and returning production, blended with tradition.
  - **offense:** the starting QB's style (`pocket`, `dual`, `runner`) and the scheme (`air-raid`, `spread`, `pro`, `option`, `power-run`). These only steer which archetypes the team carries; the sim doesn't read them.
  - **units:** position groups clearly above or below the rest of the team (-2..+2)
  - **standouts:** named stars the roster is built around (581 in all), each with position, class, redshirt, archetype and tier (`elite` All-American, `star` all-conference, `good` quality starter). Their names are generated.

## Depth chart and injuries
- `buildDepth` lists, for each on-field slot, everyone who can play it, by overall at that slot's position. A player out of position (a safety at nickel, a guard at tackle) rates 4 lower there.
- `starters` fills the slots in a fixed order (QB, RB, X, Z, SL, TE, line, ..., then defense), taking the first healthy player on each list who isn't already starting. So the best receiver is the X, the next the Z, and so on.
- `Athlete.injury = { weeks, type, season? }` takes a player off the field. His backup starts on the next snap, and `teamRatings` drops right away. `Athlete.health` below 100 means he's banged up: he plays with `fitRatings` and the staff chart may rest him. Both come from the season's injury model ([INJURIES.md](INJURIES.md)).
