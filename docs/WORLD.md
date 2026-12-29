# The world: fictional teams and names

The game ships with a fictional college football world, so it can be sold without licenses: no real school, mascot, player, bowl, award, conference or league. Each team is still recognizable to a fan: its campus town (or a known nickname for it) and a mascot that is a sibling of the real one, a wink at it, or a joke about the place.

This is the default world. Players can load their own from one file (names, mascots, conferences, bowls, uniforms, logos, coaches, rosters, history, strength within limits): docs/WORLDFILE.md. The game ships only this world and the file format; a real-names file is a player's own.

**Not legal advice.** Before release, run the names through a USPTO trademark search and have an IP lawyer review the list, the puns closest to a real name first (Bayou City Wild Rice, Palo Alto Trees, Happy Valley Pumas, Columbus Chestnuts, the Big Eighteen and Big Sixteen).

## Where things are
| What | Where |
| --- | --- |
| Teams: place (`school`), mascot, abbreviation, conference, colors, strength, standouts | `src/data/fbs/profiles.ts` (edit by hand; ids are the old internal ids, never shown) |
| Conferences and their rules | `CONFERENCES` and short names `CONF_ABBR` in `src/data/fbs/profile.ts`, `CONF_RULES` in `src/data/season/conferences.ts` |
| Bowls, rivalries | `BOWLS` in `src/data/season/postseason.ts`, `RIVALRIES` in `src/data/season/rivalries.ts` |
| Awards, labels | `AWARDS` in `src/season/awards.ts`; the top award's name `TROPHY` and the PRESS / PLAYOFF / PRO labels `LABELS` in `src/data/world.ts` |
| The game's name, Barely College Football | the title screen (`drawMainMenu`, `src/render/menuScreen.ts`), `index.html`, `package.json`, `electron/main.cjs` (which copies saves over from the old `Saturday Gridiron` folder once) |
| Program history through 2025 | generated: `src/worldHistory.ts`, `npm run worldhist` writes `src/data/fbs/history.ts` (docs/PROGRAM.md) |
| Pro draft markets | `PRO_CITIES` in `src/season/draft.ts`: the 32 real markets by city only (two teams each in Los Angeles and New York) |
| The guard | `src/trademark.test.ts` (in `npm test`): no team keeps its real school, mascot or name; no real player or trophy winner by name (kept as hashes only); no mark in any shown string, the title reel or `index.html` |

Shown text says PLAYOFF for the playoff and its rankings, PRESS for the media poll, PRO for the draft and the pros, and NATIONALLY or AVG where it said FBS. Code keeps its old identifiers (`'cfp'`, `'ap'`, `heisman`, the recruit want `'NFL'`) because saves store them.

## The real data, for reference
The version with real teams, players and history is the git tag `real-world-2026` (also branch `reference/real-world`), commit 66cea24. Nothing from it ships.
- Real profiles: `git show real-world-2026:src/data/fbs/profiles.ts`
- Real history: `git show real-world-2026:src/data/fbs/history.ts`
- The research (raw JSON, sources, tables) and its build scripts: `git show real-world-2026:docs/research/` and `scripts/build_profiles.py`, `scripts/build_history.py`

## Naming rules
1. Place: the campus town. When the town *is* the school's name (Auburn, Memphis, Clemson, Tulsa...), use a known nickname for the town or region instead (Bluff City, Rubber City, Upstate).
2. Mascot: never the real one. A sibling (Wildcats to Lynx), a wink (Hokies to Turkeys), or a joke about the place (Muncie Mason Jars).
3. No tribal or Native names (Seminoles, Utes, Chippewas, Aztecs, Illini all go).
4. No pro team's city + name; no other real college's full name.
5. Every name and abbreviation unique in the world.

## Teams
Old internal id, then the new name and abbreviation. The conference's old name is in parentheses for reference.

**Magnolia Conference** (SEC)
| id | New name | Abbr | | id | New name | Abbr |
|---|---|---|---|---|---|---|
| alabama | Tuscaloosa Undertow | TUSC | | missouri | Columbia Stripes | CMO |
| arkansas | Fayetteville Boars | FAY | | oklahoma | Norman Schooners | NOR |
| auburn | Lee County Plainsmen | LEE | | olemiss | Oxford Sharks | OXF |
| florida | Gainesville Caimans | GNV | | southcarolina | Palmetto Spurs | PALM |
| georgia | Athens Hounds | ATH | | tennessee | Knoxville Coonhounds | KNX |
| kentucky | Lexington Thoroughbreds | LEX | | texasam | College Station Farmers | CSTA |
| lsu | Baton Rouge Bayou Cats | BTR | | texas | Austin Steers | AUS |
| mississippistate | Starkville Cowbells | STK | | vanderbilt | Nashville Admirals | NASH |

**Big Eighteen** (Big Ten; the joke is the count)
| id | New name | Abbr | | id | New name | Abbr |
|---|---|---|---|---|---|---|
| illinois | Champaign Corks | CHA | | ohiostate | Columbus Chestnuts | CBUS |
| indiana | Bloomington Cutters | BLM | | oregon | Eugene Mallards | EUG |
| iowa | Iowa City Talons | IAC | | pennstate | Happy Valley Pumas | HV |
| maryland | College Park Turtles | CPK | | purdue | West Lafayette Riveters | WLAF |
| michiganstate | East Lansing Hoplites | ELN | | rutgers | New Brunswick Squires | NBW |
| michigan | Ann Arbor Wolves | ARB | | ucla | Westwood Bruisers | WWD |
| minnesota | Minneapolis Groundhogs | MPLS | | usc | Los Angeles Centurions | LA |
| nebraska | Lincoln Shuckers | LIN | | washington | Seattle Malamutes | SEA |
| northwestern | Evanston Lynx | EVN | | wisconsin | Madison Burrowers | MAD |

**Coast to Coast Conference** (ACC; a wink at Stanford, Cal and SMU)
| id | New name | Abbr | | id | New name | Abbr |
|---|---|---|---|---|---|---|
| bostoncollege | Chestnut Hill Ospreys | CHH | | northcarolina | Chapel Hill Pines | CHL |
| california | Berkeley Kodiaks | BRK | | pittsburgh | Oakland Black Cats | OAK |
| clemson | Upstate Prowlers | UPST | | smu | Dallas Stallions | DAL |
| duke | Durham Imps | DUR | | stanford | Palo Alto Trees | PALO |
| floridastate | Tallahassee Garnets | TLH | | syracuse | Salt City Clementines | SALT |
| georgiatech | Midtown Wreckers | MID | | virginiatech | Blacksburg Turkeys | BBG |
| louisville | Derby City Redbirds | DBY | | virginia | Charlottesville Hussars | CVL |
| miami | Coral Gables Typhoons | CGB | | wakeforest | Winston-Salem Parsons | WS |
| ncstate | Raleigh Wolfhounds | RAL | | | | |

**Big Sixteen** (Big 12)
| id | New name | Abbr | | id | New name | Abbr |
|---|---|---|---|---|---|---|
| arizonastate | Tempe Scorchers | TMP | | kansasstate | Manhattan Prairie Cats | MHK |
| arizona | Tucson Ocelots | TUC | | kansas | Lawrence Jays | LAW |
| baylor | Waco Cubs | WACO | | oklahomastate | Stillwater Gunslingers | STW |
| byu | Provo Summits | PRV | | tcu | Fort Worth Toads | FTW |
| cincinnati | Queen City Binturongs | QC | | texastech | Lubbock Bandits | LUB |
| colorado | Boulder Bison | BLD | | ucf | Orlando Spacemen | ORL |
| houston | Third Ward Jaguars | TWD | | utah | Salt Lake Redtails | SLC |
| iowastate | Ames Twisters | AMES | | westvirginia | Morgantown Riflemen | MGW |

**Independent**: notredame South Bend Shamrocks SBN; uconn Storrs Sled Dogs STR

**Continental Conference** (American)
| id | New name | Abbr | | id | New name | Abbr |
|---|---|---|---|---|---|---|
| army | West Point Sentinels | WPT | | rice | Bayou City Wild Rice | BYC |
| charlotte | Crown Town Gold Rush | CRN | | southflorida | Tampa Toros | TPA |
| eastcarolina | Greenville Corsairs | GRV | | temple | North Philly Hoots | NPH |
| fau | Boca Raton Snowbirds | BOCA | | tulane | Crescent City Swell | CRE |
| memphis | Bluff City Blues | BLF | | tulsa | T-Town Gushers | TTN |
| navy | Annapolis Mariners | ANNP | | uab | Magic City Dragons | BHM |
| northtexas | Denton Green Machine | DTN | | utsa | Alamo City Coyotes | ALC |

**Pacific Rim Conference** (Pac-12)
| id | New name | Abbr | | id | New name | Abbr |
|---|---|---|---|---|---|---|
| boisestate | Treasure Valley Mustangs | TVM | | sandiegostate | Mission Valley Sunbirds | MSV |
| coloradostate | Fort Collins Bighorns | FTC | | texasstate | San Marcos Tubers | SMR |
| fresnostate | Raisin City Mastiffs | RSN | | utahstate | Logan Ranchers | LOG |
| oregonstate | Corvallis Dambuilders | COR | | washingtonstate | Palouse Catamounts | PAL |

**High Desert Conference** (Mountain West)
| id | New name | Abbr | | id | New name | Abbr |
|---|---|---|---|---|---|---|
| airforce | Colorado Springs Aviators | COS | | northernillinois | DeKalb Barbs | DKB |
| hawaii | Honolulu Breakers | HNL | | sanjosestate | Silicon Valley Startups | SV |
| nevada | Reno High Rollers | RNO | | unlv | Las Vegas Jackpots | LV |
| newmexico | Albuquerque Sandias | ABQ | | utep | El Paso Prospectors | ELP |
| northdakotastate | Fargo Blizzard | FAR | | wyoming | Laramie Wranglers | LAR |

**Sunrise Conference** (Sun Belt)
| id | New name | Abbr | | id | New name | Abbr |
|---|---|---|---|---|---|---|
| appstate | Boone Highlanders | BNE | | louisiana | Lafayette Zydeco | LFT |
| arkansasstate | Jonesboro Howlers | JBR | | marshall | Huntington Stampede | HTG |
| coastalcarolina | Grand Strand Teal | GSD | | olddominion | Norfolk Sovereigns | NFK |
| georgiasouthern | Statesboro Skyhawks | SBO | | southalabama | Mobile Revelers | MOB |
| georgiastate | Five Points Leopards | FVP | | southernmiss | Hattiesburg Nighthawks | HAT |
| jamesmadison | Harrisonburg Barons | HBG | | troy | Wiregrass Warriors | WGR |
| louisianatech | Ruston Terriers | RUS | | ulm | Monroe Warbirds | MON |

**Rust Belt Conference** (MAC)
| id | New name | Abbr | | id | New name | Abbr |
|---|---|---|---|---|---|---|
| akron | Rubber City Treads | RUB | | miamioh | Redbrick Hawks | RBK |
| ballstate | Muncie Mason Jars | MUN | | ohio | Hocking Hills Hellbenders | HHL |
| bowlinggreen | Wood County Kingpins | WCK | | sacramentostate | River City Stingers | RVC |
| buffalo | Nickel City Wings | NKL | | toledo | Glass City Comets | GLS |
| centralmichigan | Mount Pleasant Maroons | MTP | | umass | Pioneer Valley Militia | PVM |
| easternmichigan | Ypsilanti Harriers | YPS | | westernmichigan | Kalamazoo Celery | KZO |
| kentstate | Portage Thunderbolts | PTG | | | | |

**Interstate Conference** (C-USA)
| id | New name | Abbr | | id | New name | Abbr |
|---|---|---|---|---|---|---|
| delaware | Newark Bantams | NWK | | middletennessee | Murfreesboro Stormriders | MUR |
| fiu | Biscayne Barracudas | BIS | | missouristate | Springfield Grizzlies | SPR |
| jacksonvillestate | Calhoun County Roosters | CCR | | newmexicostate | Las Cruces Chiles | LCR |
| kennesawstate | Cobb County Night Owls | COBB | | samhouston | Piney Woods Bobcats | PWB |
| liberty | Lynchburg Torches | LYN | | westernkentucky | Barren River Climbers | BRR |

The puns that lean closest to the real name (Bayou City Wild Rice, Palo Alto Trees, Happy Valley, Columbus Chestnuts) are the ones to show a lawyer first.

## Conferences, playoff, polls, awards, bowls, rivalries
**Conferences** (the `Conference` union in `src/data/fbs/profile.ts` takes the new names; abbreviations in `CONF_SHORT`, `render/programScreen.ts`): Magnolia (MAG), Big Eighteen (B18), Coast to Coast (C2C), Big Sixteen (B16), Pacific Rim (RIM), Continental (CON), High Desert (HDC), Sunrise (SRC), Rust Belt (RBC), Interstate (ISC), Independent.

**Playoff and polls** (display only; internal ids `'ap'`, `'cfp'` stay): "CFP" becomes "PLAYOFF" ("PLAYOFF RANKINGS", "PLAYOFF QF", "National Championship"); "AP TOP 25" becomes "PRESS TOP 25", "AP PRESEASON POLL" becomes "PRESEASON PRESS POLL". Files: `season/postseason.ts:80`, `season/program.ts:98`, `render/seasonScreen.ts`, `render/programScreen.ts`, `season/teamStories.ts`, `season/fanPulse.ts`, news text.

**Awards** (`AWARDS` in `season/awards.ts`; ids stay): Heisman Trophy becomes **Stiff-Arm Trophy**, Davey O'Brien becomes Field General Award, Doak Walker becomes Workhorse Award, Biletnikoff becomes Sure Hands Award, Lou Groza becomes Golden Toe Award. Every shown string reads the name from `TROPHY` and its forms in `src/data/world.ts`. Code identifiers (`heisman.ts`, `HEISMAN`, docs/HEISMAN.md) stay. The office's trophy art is a bust, not the famous pose.

**Bowls** (`BOWLS` in `data/season/postseason.ts`, tie-ins unchanged):
Citrus: Grapefruit Bowl · Alamo: Riverwalk · Gator: First Coast · Pop-Tarts: Toaster Pastry · Holiday: Harbor · ReliaQuest: Generic Insurance Co. · Music City: Honky-Tonk · Texas: Space City · Las Vegas: Neon · Liberty: Riverboat · Pinstripe: Borough · Sun: Border · Military: Chesapeake · Armed Forces: Salute · Birmingham: Vulcan · First Responder: Frontline · LA: Palm Tree · Hawaii: Island · Arizona: Saguaro · Camellia: Azalea · New Orleans: Gumbo · Boca Raton: Early Bird · Cure: Turnpike · Frisco: Strip Mall · Myrtle Beach: Mini Golf · Potato: Spud · Bahamas: Conch · GameAbove: Assembly Line · New Mexico: Green Chile · Independence: Ark-La-Tex · Fenway: Chowder · Duke's Mayo: Condiment Bowl.

**Rivalries** (`RIVALRIES` in `data/season/rivalries.ts`, pairs unchanged):
Iron Bowl: Yellowhammer War · The Game: That Game Up North · Egg Bowl: Omelet Bowl · Lone Star Showdown: Lone Star Feud · Clean, Old-Fashioned Hate: Plain Old Hate · Palmetto Bowl: Palmetto Feud · Sunshine Showdown: Sunshine Scrap · Governor's Cup: Bluegrass Cup · Territorial Cup: Desert Cup · Commonwealth Cup: Blue Ridge Cup · Paul Bunyan's Axe: Lumberjack's Axe · Old Oaken Bucket: Old Wooden Pail · Heroes Game: Cornfield Classic · Crosstown Showdown: Freeway Feud · Tobacco Road: Triangle Clash · Army-Navy: The Academy Game · Red River Rivalry: Fairground Feud · Cocktail Party: The Happy Hour · Third Saturday in October: Fourth Saturday in October · Paul Bunyan Trophy: Mitten Trophy · Jeweled Shillelagh: Ruby Shillelagh · Notre Dame-Navy: Oldest Friends Game · Holy War: Beehive Bout · Platypus Trophy: Duckbill Trophy · Apple Cup: Orchard Cup · Backyard Brawl: Back Porch Brawl · Big Game: Bay Game · Victory Bell: Blue Blood Bell.
