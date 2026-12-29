# Sharing worlds

How players learn to make worlds and find and share them, now and at the Steam release. This is for
the developer. The players' side is docs/WORLD_GUIDE.md, and the format is docs/WORLDFILE.md.

## What's built
- **One file per world.** EXPORT writes a world with its logos embedded, so sharing means sending one
  `.bcfworld.json` file.
- **The worlds folder** (`Documents/Barely College Football/Worlds`). A file dropped in shows on the
  WORLDS page as NEW IN FOLDER; an edited one shows as CHANGED IN FOLDER and updates the world. OPEN
  FOLDER opens it.
- **Learning:**
  - The template: EXPORT the DEFAULT WORLD.
  - The guide in the folder (`HOW TO MAKE A WORLD.txt`, from docs/WORLD_GUIDE.md).
  - The JSON schema next to it, so a text editor (VS Code) autocompletes fields, shows each team's
    default name on hover and flags mistakes as you type.
  - The import check, which lists every problem in plain words before anything is added.

## At release: Steam Workshop
The Workshop is where Steam players look for mods, and subscribing installs them with no files to
move. Plan:
- **Upload** from the WORLDS page: a world in the library gets PUBLISH, which sends its export plus
  a preview image (its logos, or a team panel drawn by the game) through the Steamworks UGC API.
- **Subscribe** on the Workshop page. Steam downloads the item into its own folder, and the game
  scans that folder the same way it scans the worlds folder. Subscribed worlds appear on WORLDS
  marked WORKSHOP, and updates arrive as CHANGED.
- **Tech:** `steamworks.js` (a native module for Electron) in the main process, plus three more IPC
  calls (publish, list subscribed, item folder). It needs the app id and Workshop enabled in
  Steamworks. Test on a beta branch before release.
- **Also:** a Steam Community guide (the text of docs/WORLD_GUIDE.md with screenshots), and a pinned
  "Making worlds" thread or Discord channel. Off Steam, the folder works for files shared anywhere.

## Rules the developer keeps
Not legal advice. Take these to the IP lawyer together with the names review (docs/WORLD.md).
- The game, its trailer, store page, screenshots and posts show only the fictional world.
- The developer never makes, uploads, hosts, links to, features or promotes a world with real names,
  logos or likenesses. The real-FBS file (`npm run realworld`) is a local test tool: it stays in
  `worlds-private/` and is never shared.
- Worlds are the players' own. Workshop items are uploaded under Steam's subscriber agreement, and
  rights holders send takedowns through Valve's process. Describe the feature as "make your own
  world", never as "play with the real teams".
- Questions for the lawyer:
  - The team ids in the template are the real schools' short names (`alabama`, `ohiostate`, ...),
    and a program's history data has a field named `heisman`. Should the format move to neutral ids
    (a map from new to old, so saves still load)?
  - Is a Workshop of player-made real-name worlds an acceptable risk, or should uploads be limited
    (for example, Workshop off and folder sharing only)?
