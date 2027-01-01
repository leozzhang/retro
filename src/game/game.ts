import { disguiseName, pickDefCall, pickDisguise, rushers, type DefCall, type DefTags, type Disguise } from '../data/defenses';
import { bigSnap, clockOut, goForTwo, tempo as situationTempo, type Situation } from './situation';
import { defIdentity, pickLineGame, preventLevel, situationMix, sticks } from '../data/identity';
import { FORMATIONS, LEGACY, PLAY_TABS, PLAYBOOK, playsOfKind, type PlayDef } from '../data/plays';
import { ocBook, ocStyle, STYLES } from '../data/offStyles';
import { KICKOFF_CALLS, kickDef, ST_TAB, type KickDef, type ReturnScheme } from '../data/specialTeams';
import { clutchRoster, confLabel, lateAndClose, leverage, shakenAimLag, unitEdge } from '../data/confidence';
import { athleteName, buildSquad, lineupOf, onField, reorderPosition, starters, teamConf, withLineup, type Lineup, type Squad } from '../data/depth';
import { changedSlots, nextManUp, sideOf, subCandidates, substitute, type SubSide } from './lineup';
import { drawSubs, drawSubsChip, newSubsView, setSubsTab, slotAt as slotAt0, slotLabel, SUB_ROWS, subRowAt as subRowAt0, SUBS_CHIP, SUBS_DONE, subsTabRect, type SubsView } from '../render/subsScreen';
import type { Athlete } from '../data/athletes';
import { overall, POSITIONS } from '../data/positions';
import { CONFERENCES } from '../data/fbs/profile';
import { DEF_SLOTS, teamById, TEAMS, type RosterPlayer, type Team } from '../data/teams';
import { Camera } from '../engine/camera';
import { FIELD_LEN, FIELD_W, OPP_GOAL, OWN_GOAL, STEP, VIEW_H, VIEW_W } from '../engine/constants';
import type { Input } from '../engine/input';
import { audioPrefs, audioRunning, setAudioPref, type AudioPrefs } from '../engine/audio';
import { music, type MusicMode } from '../engine/music';
import { preloadSfx, sfx } from '../engine/sfx';
import { armClick, noteHit, takeClick, tracked } from '../engine/clicks';
import { CREDITS } from '../data/audio';
import { fieldSounds } from './sounds';
import { clamp, hashString, lerp, mulberry32, type Rng, type Vec3 } from '../engine/math';
import {
  creditCpuDrive, creditUserFg, creditUserSnap, finishLiveBox, liveGamePlays, newLiveBox, storyAgainst, storyCpuDrive, storyDefTry, storyUserEnd, storyUserPoints,
  storyUserSnap, userCredit, type LiveBox, type SnapAt, type UserSnap,
} from '../season/liveBox';
import { loadReel, TitleReel } from './titleReel';
import { newRecorder, pickReel, recordFrame, TAPE, tapeScore, type Tape, type TapeRecorder } from './tape';
import { drawGame, GAME_TABS, gameReelAt as gameReelAt0, gameScrollMax, gameTabAt as gameTabAt0, type GameView, type ReelThumb } from '../render/gameScreen';
import { drawField, makeCrowd } from '../render/field';
import { drawBanner, drawClutch, drawHint, drawPlayClock, drawScorebug, drawTempo, drawTimeoutPanel } from '../render/hud';
import { adminOdds, defenseTimeout, halfClock, TIMEOUTS, type GameTimeout } from './timeouts';
import { drawKickPlay, drawWind } from '../render/kickRenderer';
import { drawLines, drawPlay, type RunAssist } from '../render/renderer';
import { drawRoster, rosterPages } from '../render/rosterScreen';
import {
  BOOK_PAGE, BOOK_TABS, bookCardAt as bookCardAt0, bookCardRect, bookPages, bookPlays, bookTabAt as bookTabAt0, drawPlaybook, STAR_BTN, starRect, type BookOwner, type BookView,
} from '../render/playbookScreen';
import { drawMiniPlay, drawStar } from '../render/playDiagram';
import { AUDIBLE_PAGE, AUDIBLE_TABS, audibleCardRect, audiblePage, drawAudible, type AudibleKind, type AudibleView } from '../render/audibleOverlay';
import {
  drawSeason, DECIDE_BTN, navAt as navAt0, navItems, newSeasonView, newsMaxScroll, REPLAY_BTN, STORIES_BTN, storiesMaxScroll, storyAt as storyAt0, PLAY_KEYS_BTN, playMenuRect, primaryAction, PRIMARY_BTN, SIM_BTN, SUB_NEXT, SUB_PANELS, SUB_PREV,
  type NavItem, type SeasonView,
} from '../render/seasonScreen';
import {
  drawAudioSettings, drawBackdrop, drawExhibition, drawMainMenu, drawNewTeam, drawSettings, drawSlots, EXHIBITION_LINE2_Y, GO_BTN, LEAGUE_BTN, SIM_GAME_BTN, menuRect, PANEL_CONF_Y, PANEL_TEAM_Y, inSettingView, settingArrows, settingMaxScroll, settingRect, settingRowRect, settingScrollTo,
  EXHIBITION_WORLD_Y, SAVE_ROWS, slotConfirmRects, slotDeleteRect, slotRect, type MenuItem, type SettingRow, type SlotsView,
} from '../render/menuScreen';
import {
  drawRecruit, FILTER_BTN, GROUP_CHIPS, groupChipRect, newRecruitView, RECRUIT_ACTIONS, RECRUIT_ADVANCE, RECRUIT_ROWS, RECRUIT_TABS, recruitActionRect,
  recruitRowRect, recruitRows, recruitTabAt as recruitTabAt0, SEARCH_FILTERS, type RecruitView,
} from '../render/recruitScreen';
import { inHome, releasable, toggleOffer, togglePass, toggleTop, toggleVisit, runSummer } from '../season/recruiting';
import { mixLocked, PLAN_ROWS, planChipAt, PRI_POS, rowSteps, setStep } from '../render/planScreen';
import { drawStaffMeeting, MEETING_ANSWER_BTNS, MEETING_DONE_BTN, newStaffMeetingView, type StaffMeetingView } from '../render/staffMeetingScreen';
import { DEFAULT_PLAN, setPlan } from '../season/recruitPlan';
import { suggest, withSuggestions } from '../season/planSuggest';
import { prospect } from '../data/recruits';
import { answerRedshirts, pendingAsks } from '../season/redshirts';
import { drawMeetings, MEETING_BTNS, meetingLabels, newMeetingView, type MeetingView } from '../render/meetingScreen';
import { CONFIRM_BTN, drawRedshirts, newRedshirtView, REDSHIRT_ROWS, redshirtRowRect, type RedshirtView } from '../render/redshirtScreen';
import { careerList, careerRowAt as careerRowAt0, careerTabAt as careerTabAt0, modeAt as modeAt0, newCareerView } from '../render/careerScreen';
import { beginLinks, linkAt as linkAt0, overLink, type Link } from '../render/links';
import { drawReview, newReviewView, updateReview, type ReviewView } from '../render/reviewScreen';
import { drawGrowth, newGrowthView, updateGrowth, type GrowthView } from '../render/growthScreen';
import { drawLeague, newLeagueView, resetLeagueView, updateLeague, type LeagueView } from '../render/leagueScreen';
import { applyEdits, confRenames, editCount, editedName, editsBetween, leagueConfs, leagueRows as editRows, leagueRules, type TeamEdit } from '../world/edit';
import { announceEdits, realignYear } from '../season/realign';
import { drawProgram, programNameAt, programScrollMax, programTabAt as programTabAt0, programTabCount, PROGRAM_TABS, type ProgramView } from '../render/programScreen';
import { alumniCaptures, newAlumniView, updateAlumni } from '../render/alumniScreen';
import { drawOffice, OFFICE_TABS, officeScrollMax, officeTabAt as officeTabAt0, type OfficeView } from '../render/officeScreen';
import { achievement, levelOf, newRoom, roomName, sampleOffice, seeOffice } from '../season/achievements';
import { ROOMS } from '../data/office';
import { newStaffView, STAFF_TABS, staffButtonAt, staffPageRows, staffRowAt, staffTabAt } from '../render/staffScreen';
import { toggleProject } from '../season/projects';
import { drawPrep, maxScroll, PREP_TABS, prepCardRect, prepTabAt as prepTabAt0, type PrepView } from '../render/prepScreen';
import { buildStaff, coachName, dcAdjust, GROUPS, ocAdjust, type Coach, type Group } from '../data/coaches';
import { scoutReport } from '../season/scouting';
import { BUILDS } from '../season/culture';
import { DEPTH_BTN, REVIEW_BTN, depthView, drawTeam, dropIndex, fullMove, inBox as inBox0, rowAt as rowAt0, tabAt as tabAt0, type TeamView } from '../render/teamScreen';
import { deleteSlot, freeSlot, latestSlot, loadSlot, loadSlotWorld, loadSlotWorldLib, pinSlotWorld, saveSlot, setSlotWorldLib, slotMeta, slotTeam, SLOTS, usedSlots } from '../season/save';
import { activeWorld } from '../world/apply';
import { exportWorld } from '../world/export';
import { hasWorldsFolder, openWorldsFolder, pickWorldFile, readPicked, saveWorldFile, scanWorldsFolder } from '../world/files';
import { deleteWorld, exhibitionWorldId, folderRows, installWorld, listWorlds, loadWorld, noteExported, setExhibitionWorld, sourceHash, useWorld } from '../world/store';
import { CHECK_ROWS, checkButtonRects, checkLines, drawPickWorld, drawWorlds, folderWorldRows, PICK_ROWS, WORLD_ROWS, worldButtonRects, worldRowRect, worldRows, type WorldAction, type WorldRow, type WorldsView } from '../render/worldsScreen';
import { advanceWeek, defaultConfig, engineTeam, newSeason, seasonOver, simSeason, userGameThisWeek } from '../season/season';
import { lastWeekMoments, markSeen, unseenWrap } from '../season/moments';
import { decide, pendingDecisions, storyOf } from '../season/storylines';
import { decisionAt as decisionAt0, drawWrap, newWrapView, sceneDur, type WrapView } from '../render/momentScreen';
import { galleryMoments } from '../render/momentGallery';
import { engineGame, enginePart, isEngineSnap, type EngineTeamIn, type SnapWatch } from '../season/engineGame';
import type { InjuryLevel, SeasonConfig } from '../season/types';
import { advanceOffseason, migrateOffseason, simOffseason, startOffseason } from '../season/offseason';
import { actOnLeaving, entrant as portalEntrant, offer, offerBlock, pursue, releaseForPortal, setTarget, withdraw } from '../season/portal';
import { answerCall, callsNow, chairOf, fireAssistant, interview, offerChair, splitChair, toggleTerm, withdrawOffer } from '../season/carousel';
import { counterTerms, TERM_LABEL } from '../season/terms';
import {
  CAROUSEL_ADVANCE, CAROUSEL_ROWS, CAROUSEL_TABS, carouselActionRect, carouselRowRect, carouselTabAt as carouselTabAt0, chairChipRect, drawCarousel, hiringRows,
  leagueRows, newCarouselView, openChairs, staffRows, termChipRect, termChips, type CarouselView,
} from '../render/carouselScreen';
import {
  actionRect, ADVANCE_BTN, BOARD_ROWS, boardRows, chipRect, drawPortal, LEAVING_ROWS, leavingRows, newPortalView, PORTAL_TABS, portalClosed, portalTabAt as portalTabAt0, POS_CHIPS,
  rowRect, type PortalView,
} from '../render/portalScreen';
import {
  departureRowCount, DEPARTURE_ROWS, DEPARTURE_TABS, DEPARTURES_ADVANCE, departuresRowRect, departuresTabAt as departuresTabAt0, drawDepartures, MEET_BTN, OFFER_BTN, PROMISE_BTN,
  newDeparturesView, watchRows, type DeparturesView,
} from '../render/departuresScreen';
import { meetOnWatch, promiseOnWatch } from '../season/departures';
import { answerMeeting, pendingMeetings, PROMISE_LABEL, promiseBlock, retentionAsk, type DoorAnswer } from '../season/meetings';
import { autoGamePlan, setUserDepth, useStaffDepth } from '../season/staff';
import { loadStarred, toggleStar } from './starred';
import { squadFor, staffFor } from '../season/world';
import { attentionNews, BOX, gainAttention } from '../season/attention';
import { circle, poachNews } from '../season/poach';
import { devCall } from '../season/calls';
import { mergeFilm, rosterRead } from './offModel';
import { driveSteps, driveStream, engineTry, playReq, runDrive, SnapRun, type EngineDrive, type EngineSide, type EngineSnap, type SnapBack, type SnapReq } from './engineDrive';
import { newOcBrain, ocAdjustments, ocHalftime, type OcBrain } from './ocBrain';
import { offIdentity } from '../data/offIdentity';
import { adjustments, anticFor, callFor, checkFor, recheckFor, releanFor, lastRead, halftime as brainHalftime, headline, laneOf, ourLine, teamSmarts, leansFor, newBrain, newDrive, observe, type DefBrain, type DefenseIq } from './defBrain';
import { successful } from '../season/grades';
import { SCOUT_TIERS } from '../season/scouting';
import { driveLog } from '../season/simGame';
import { engineCredit } from '../season/cast';
import { newStory, type DriveCredit, type GameStory, type StoryDrive } from '../season/story';
import type { DriveLog, GameResult, LoggedPlay, KeyLevel, Moment, OfficeState, SeasonGame, SeasonState } from '../season/types';
import type { SimPlay as LiveSimPlay } from './rules';
import { cueShow, drawShow, drawShowStill, keyShow, prefetchShow, showFocus, updateShow, type KeyShow, type ShowCtx } from './highlights';
import { WATCH_LEVELS, KEY_PLAYS, KEY_TITLE, keyLevels, pickDrive, pickGame, type KeyPlay } from './keyPlays';
import { CALM, fgDistance, predictKick, type Wind } from '../sim/kicking';
import { text, textWidth } from '../render/text';
import {
  adminStop, advanceSim, afterPlay, clockText, inOvertime, inTwoMinute, mmss, newClock, nextQuarter, penaltySpot, playClockText,
  DEFAULT_QUARTER, QUARTER_DRIVES, QUARTER_LABELS, QUARTER_OPTIONS, quarterName, readyForPlay, runoffAtSnap, snapClock, tickBetween, tickLive,
  timeLeftInHalf, timeoutStop, KNEEL_SECS, PLAY_CLOCK_ADMIN, SPIKE_SECS, type Clock, type Tempo,
} from './clock';
import { KickPlay } from './kickPlay';
import { AUTO_INPUT } from './autopilot';
import { CpuKicker, forecast, kickoffCall, puntCall, returnCall, windAlong, type KickContext, type KickForecast } from './cpuKicker';
import { KICKOFF_FROM, kickCaption, kickoffRun, puntRun, returnerOf, SAFETY_KICK_FROM, type EngineKick, type KickRun } from './engineKick';
import { HARD_COUNT, Play, type DefFx } from './playState';
import { zoneSpot } from '../sim/ai';
import type { Player } from '../sim/player';
import { personnelOf, resolvePlay } from './resolvePlay';
import {
  applyKick, applyOutcome, applyTry, downDistance, fieldLabel, movesChains, OVERTIME, PAT, snapSituation, xpOdds, startDrive, userStartAfter,
  type Applied, type Drive, type DriveClock, type KickOutcome, type PlayOutcome, type SimPlay,
} from './rules';
import { newWind, nextQuarterWind, windLabel } from './wind';

/** How long a screen's note (what just happened) stays: `base` seconds, plus one a `charsPerSec` characters, at most `max`. */
const NOTE_SECS = { base: 3, charsPerSec: 25, max: 7 };

/**
 * A list's picked row and first row shown: the wheel moves the window (and the pick along with it, kept in
 * view), the keys move the pick and the window follows it.
 */
function listScroll(sel: number, top: number, n: number, shown: number, wheel: number): { sel: number; top: number } {
  const maxTop = Math.max(0, n - shown);
  if (wheel) {
    top = Math.max(0, Math.min(maxTop, top + Math.sign(wheel)));
    sel = Math.max(top, Math.min(top + shown - 1, sel));
  }
  top = Math.max(0, Math.min(maxTop, Math.min(Math.max(top, sel - shown + 1), sel)));
  return { sel, top };
}

type Screen = 'title' | 'worlds' | 'exhibition' | 'slots' | 'newWorld' | 'newTeam' | 'newSettings' | 'settings' | 'roster' | 'season' | 'team' | 'program' | 'league' | 'office' | 'playbook' | 'prep' | 'portal' | 'carousel' | 'departures' | 'recruit' | 'redshirts' | 'meetings' | 'staffMeeting' | 'call' | 'play' | 'kick' | 'defense' | 'notice' | 'final' | 'game' | 'wrap' | 'audio' | 'review' | 'growth';

/**
 * What the call screen offers: the full playbook, the choice after a touchdown,
 * the playbook for a two-point try, or kickoff calls.
 */
type CallMode = 'normal' | 'pat' | 'try' | 'kickoff';

type Card = { kind: 'play'; def: PlayDef } | { kind: 'kick'; def: KickDef } | { kind: 'twoPt' } | { kind: 'kneel' } | { kind: 'spike' };

/** The clock plays' tips on the call screen. */
const CLOCK_TIP = { kneel: 'Victory formation: take a knee. The clock keeps running.', spike: 'Spike it: stops the clock, costs a down.' };

/** NCAA kickoffs are from the kicking team's 35. */
const KICKOFF_LINE = OWN_GOAL + 35;
/** Field goal attempts longer than this get flagged on the card. */
const FG_RANGE_HINT = 55;
/** Injury settings for a new season, as I cycles them. */
const INJURY_OPTIONS: InjuryLevel[] = ['normal', 'light', 'off'];

const KEY_LABELS = ['LEAN', 'NORMAL', 'FULL'];

/** A play's name for the DC's lines. */
const playName = (id: string) => (PLAYBOOK.find((p) => p.id === id)?.name ?? id).toUpperCase();

/** How much the CPU defense learns your offense in a game (game/defBrain.ts). */
const IQ_OPTIONS: DefenseIq[] = ['STATIC', 'NORMAL', 'SHARP'];
/** Daylight for the runner (render/renderer.ts): always, until the handoff, or never. */
const ASSIST_OPTIONS: RunAssist[] = ['FULL', 'LIGHT', 'OFF'];
const READ_OPTIONS: NonNullable<SeasonConfig['readHelp']>[] = ['FULL', 'SHELL', 'OFF'];
const WRAP_OPTIONS: NonNullable<SeasonConfig['wrap']>[] = ['all', 'big', 'off'];
type LiveDefense = NonNullable<SeasonConfig['liveDefense']>;
const LIVE_DEF: LiveDefense[] = ['off', 'key', 'all'];
const LIVE_DEF_LABEL: Record<LiveDefense, string> = { off: 'OFF', key: 'BIG PLAYS', all: 'EVERY SNAP' };
/**
 * PLAY DEFENSE can't go past CPU DRIVES: a snap he plays is a snap that's shown. A summary shows none, the key
 * plays leave room for the big snaps, and every snap for every snap.
 */
const liveDefCap = (keys: KeyLevel): LiveDefense => (keys === 'off' ? 'off' : keys === 'all' ? 'all' : 'key');
const capLiveDef = (live: LiveDefense, keys: KeyLevel): LiveDefense =>
  LIVE_DEF[Math.min(LIVE_DEF.indexOf(live), LIVE_DEF.indexOf(liveDefCap(keys)))];

/**
 * A CPU possession with the user on a defender (docs/USERDEF.md): the drive's steps (`driveSteps`) and what
 * they've logged, the clock it started on, the snap on the field (stepped live), the snaps the user played, and
 * where the drive goes when it ends.
 */
interface DefLive {
  gen: Generator<SnapReq, EngineDrive, SnapBack>;
  plays: SimPlay[];
  snaps: (EngineSnap | undefined)[];
  clock0: Clock;
  run: SnapRun | null;
  req: SnapReq | null;
  /** Before the snap (picking the man), stepping it, or the whistle's banner. */
  stage: 'pre' | 'live' | 'over';
  /**
   * A snap CPU DRIVES shows but PLAY DEFENSE doesn't give him: run live on the field with the AI on every
   * defender, in its place in the drive (SPACE skips to the whistle).
   */
  watch: boolean;
  /** The man the user is on; the ones he can pick (the back seven, top to bottom). */
  pick: Player | null;
  picks: Player[];
  userTimeout: boolean;
  acc: number;
  overT: number;
  /** The snaps on the field, played or watched, and the key plays already shown (`DriveShown`). */
  shown: DriveShown;
  /** The drive's place in the game, for its key plays' shows before it's over (`flushKeyPlays`). */
  frame: DriveFrame;
  /** The snap he plays next, held while the key plays before it are shown. */
  pending: SnapReq | null;
  /** The hit-stop left; the QB's vision cone as the user's man sees it (angle, how visible); the last verdict. */
  stop: number;
  cone: { ang: number; vis: number } | null;
  verdict: { grade: string; ms: number; result: string; kind: 'play' | 'swat'; edge: number; at: number } | null;
  done: (r: { sim: EngineDrive; plays: SimPlay[]; credit: DriveCredit; snaps: (EngineSnap | undefined)[] }, shown: DriveShown) => void;
}

/**
 * What of a CPU drive the user has seen so far with PLAY DEFENSE on, so its key plays stay in order: the snaps
 * on the field (`played`, never shown again), the snap index the shows have caught up to (`from`), and how many
 * key plays have been shown (`used`, out of `KEY_PLAYS.perDrive`).
 */
interface DriveShown {
  played: Set<SimPlay>;
  from: number;
  used: number;
}

/** A CPU drive's place in the game: its story without the snaps and the result. */
type DriveFrame = Pick<StoryDrive, 'off' | 'half' | 'left' | 'qSecs' | 'score' | 'start'>;

/**
 * The dynasty settings, one row each: its options, the one picked first for a new dynasty, what it
 * sets, and which option a dynasty has now (the hub's SETTINGS page). A new setting is one more entry.
 */
const SETTINGS: {
  /** The group it's listed under (the page scrolls: `drawSettings`). */
  section: string;
  label: string; help: string; options: string[]; start: number; apply: (c: SeasonConfig, i: number) => void; read: (c: SeasonConfig) => number;
  /** Set when the dynasty starts: shown on the hub's page, but fixed. */
  newOnly?: boolean;
}[] = [
  {
    section: 'GAME DAY', label: 'GAME LENGTH', help: 'QUARTER LENGTH IN THE GAMES YOU PLAY',
    options: QUARTER_OPTIONS.map((q, i) => `${QUARTER_LABELS[i]} ${q}:00`), start: QUARTER_OPTIONS.indexOf(DEFAULT_QUARTER),
    apply: (c, i) => (c.quarter = QUARTER_OPTIONS[i]),
    read: (c) => Math.max(0, QUARTER_OPTIONS.indexOf(c.quarter ?? DEFAULT_QUARTER)),
  },
  {
    section: 'GAME DAY', label: 'KICKS', help: 'PUNTS AND KICKOFFS: WATCH THEM (SPACE SKIPS), OR JUMP TO THE RESULT',
    options: ['WATCH', 'RESULT ONLY'], start: 0,
    apply: (c, i) => (c.kicks = i === 1 ? 'result' : 'watch'),
    read: (c) => (c.kicks === 'result' ? 1 : 0),
  },
  {
    section: 'GAME DAY', label: 'SLOW AIM', help: 'SLOW MOTION WHILE AIMING A PASS',
    options: ['OFF', 'ON'], start: 0,
    apply: (c, i) => (c.aimSlow = i === 1),
    read: (c) => (c.aimSlow ? 1 : 0),
  },
  {
    section: 'GAME DAY', label: 'RUN ASSIST', help: 'LANES SHOWN TO THE RUNNER: ALWAYS, UNTIL THE HANDOFF, OR NEVER',
    options: ASSIST_OPTIONS, start: 0,
    apply: (c, i) => (c.runAssist = ASSIST_OPTIONS[i]),
    read: (c) => ASSIST_OPTIONS.indexOf(c.runAssist ?? 'FULL'),
  },
  {
    section: 'GAME DAY', label: 'READ HELP', help: 'THE PRESNAP READ OVER THE FIELD: THE WHOLE LOOK, THE SHELL ONLY, OR NOTHING',
    options: READ_OPTIONS, start: 0,
    apply: (c, i) => (c.readHelp = READ_OPTIONS[i]),
    read: (c) => READ_OPTIONS.indexOf(c.readHelp ?? 'FULL'),
  },
  {
    section: 'DEFENSE', label: 'CPU DRIVES', help: 'IN GAMES YOU PLAY: A SUMMARY, THE KEY PLAYS OF EACH CPU DRIVE, OR EVERY SNAP',
    options: ['SUMMARY', ...KEY_LABELS, 'EVERY SNAP'], start: 2,
    apply: (c, i) => (c.keyPlays = { ...c.keyPlays, defense: WATCH_LEVELS[i] }),
    read: (c) => WATCH_LEVELS.indexOf(keyLevels(c).defense),
  },
  {
    section: 'DEFENSE', label: 'PLAY DEFENSE', help: 'PLAY ONE DEFENDER ON CPU DRIVES: NEVER, THE BIG SNAPS, OR EVERY SNAP',
    options: ['OFF', 'BIG PLAYS', 'EVERY SNAP'], start: 0,
    apply: (c, i) => (c.liveDefense = LIVE_DEF[i]),
    read: (c) => Math.max(0, LIVE_DEF.indexOf(c.liveDefense ?? 'off')),
  },
  {
    section: 'DEFENSE', label: 'DEFENSE IQ', help: 'HOW MUCH THE CPU DEFENSE LEARNS YOUR OFFENSE DURING A GAME',
    options: IQ_OPTIONS, start: 1,
    apply: (c, i) => (c.defIq = IQ_OPTIONS[i]),
    read: (c) => IQ_OPTIONS.indexOf(c.defIq ?? 'NORMAL'),
  },
  {
    section: 'DEFENSE', label: 'DISGUISES', help: 'THE CPU DEFENSE SHOWS ONE COVERAGE AND SPINS TO ANOTHER AT THE SNAP',
    options: ['ON', 'OFF'], start: 0,
    apply: (c, i) => (c.disguises = i === 0),
    read: (c) => (c.disguises === false ? 1 : 0),
  },
  {
    section: 'SIMULATION', label: 'SIM GAMES', help: 'SIMULATED GAMES AND QUARTERS: THE RESULT, THE KEY PLAYS, OR EVERY SNAP',
    options: ['RESULT ONLY', ...KEY_LABELS, 'EVERY SNAP'], start: 0,
    apply: (c, i) => (c.keyPlays = { ...c.keyPlays, sim: WATCH_LEVELS[i] }),
    read: (c) => WATCH_LEVELS.indexOf(keyLevels(c).sim),
  },
  {
    section: 'SIMULATION', label: 'INJURIES', help: 'HOW OFTEN PLAYERS GET HURT', options: INJURY_OPTIONS.map((o) => o.toUpperCase()), start: 0,
    apply: (c, i) => (c.injuries = INJURY_OPTIONS[i]),
    read: (c) => INJURY_OPTIONS.indexOf(c.injuries ?? 'normal'),
  },
  {
    section: 'DYNASTY', label: 'WEEK WRAP', help: 'AFTER EACH WEEK: ALL ITS MOMENTS, THE BIG ONES, OR NONE',
    options: WRAP_OPTIONS.map((o) => o.toUpperCase()), start: 1,
    apply: (c, i) => (c.wrap = WRAP_OPTIONS[i]),
    read: (c) => WRAP_OPTIONS.indexOf(c.wrap ?? 'big'),
  },
  {
    section: 'DYNASTY', label: 'HISTORY', help: 'EVERY PROGRAM\'S HISTORY TO 2025, OR EVERY TEAM STARTS FROM NOTHING',
    options: ['HISTORY', 'FRESH START'], start: 0, newOnly: true,
    apply: (c, i) => (c.history = i === 1 ? 'fresh' : 'real'),
    read: (c) => (c.history === 'fresh' ? 1 : 0),
  },
  {
    section: 'DYNASTY', label: 'PLAYER MEETINGS', help: 'IN SEASON, PLAYERS COME TO YOUR DOOR, OR YOUR STAFF HEARS THEM OUT',
    options: ['YOUR DOOR', 'STAFF'], start: 0,
    apply: (c, i) => {
      if (i) c.delegate.meetings = true;
      else delete c.delegate.meetings;
    },
    read: (c) => (c.delegate.meetings ? 1 : 0),
  },
  {
    section: 'DYNASTY', label: "COACH'S CALLS", help: 'QUICK DECISIONS DURING THE SEASON: YOU MAKE THEM, OR YOUR STAFF DOES',
    options: ['YOU', 'STAFF'], start: 0,
    apply: (c, i) => {
      if (i) c.delegate.calls = true;
      else delete c.delegate.calls;
    },
    read: (c) => (c.delegate.calls ? 1 : 0),
  },
  {
    section: 'DYNASTY', label: 'PROGRAM BUILD', help: 'WHO YOUR PROGRAM IS ON DAY ONE. IT MOVES WITH WHAT YOU DO',
    options: BUILDS.map((b) => b.label), start: 0, newOnly: true,
    apply: (c, i) => {
      if (i) {
        c.build = BUILDS[i].id;
        c.buildTeam = c.userTeamId;
      } else {
        delete c.build;
        delete c.buildTeam;
      }
    },
    read: (c) => Math.max(0, BUILDS.findIndex((b) => b.id === (c.build ?? 'default'))),
  },
];

/** PLAY GAME's choices: the quarter the user takes over in (1 plays the whole game). */
const PLAY_FROM = [1, 2, 3, 4];

interface Notice {
  title: string;
  sub: string;
  extra: string;
  color?: string;
  /** Scorebug state when the notice was queued (later notices may already have advanced the clock and score). */
  clock?: string;
  score?: { user: number; cpu: number };
  /** Timeouts left then. */
  to?: { user: number; cpu: number };
  /** A key play shown on the field in place of the banner (game/highlights.ts). */
  show?: KeyShow;
  /** A line over the banner: the user's DC on a CPU drive. */
  note?: string;
}

/** The receiving team's look, as the kick HUD names it. */
function lookText(unit: string, ret: ReturnScheme): string {
  if (ret === 'block') return 'THEY SHOW: PUNT BLOCK, NINE COMING';
  if (ret === 'safe') return 'THEY SHOW: SAFE, NOBODY RUSHING';
  if (ret === 'hands') return 'THEY SHOW: THE HANDS TEAM';
  return unit === 'punt' ? 'THEY SHOW: A RETURN' : 'THEY SHOW: A RETURN, FRONT LINE BACK';
}

/** Seconds the receivers' look is on screen before the CPU kicker snaps the punt or approaches the ball. */
const KICK_SHOW = 0.9;

/** Slow motion while the QB (or a punter) aims, when the SLOW AIM setting is on. */
const AIM_TIME_SCALE = 0.65;
/** The share of the screen a postgame highlight's thumbnail shows, around the ball. */
const REEL_CROP = 0.42;
/**
 * A called run is played zoomed in from the huddle to the whistle: the camera spreads the field `x`
 * times along and `y` times across (sprites keep their size, so the line comes apart), and the snap
 * runs at `slow` speed (game clock included) so the blocks can be read.
 */
const RUN_ZOOM = { x: 1.3, y: 1.9, slow: 0.7 };
/** The CPU DRIVES and PLAY DEFENSE rows, kept in step (`Game.fitLiveDef`). */
const DRIVES_ROW = SETTINGS.findIndex((r) => r.label === 'CPU DRIVES');
const LIVE_ROW = SETTINGS.findIndex((r) => r.label === 'PLAY DEFENSE');

/**
 * PLAY DEFENSE's feel (docs/USERDEF.md): the live snap in slow motion (`slow`), slower still with a ball in the
 * air coming to him (`ballSlow`, while the ball meter is up); the field spread a little about the QB and your man (`spreadX`, `spreadY`);
 * the hit-stop (`hitStop` s of game time frozen) and the shake (`shake` px, `shakeTime` s) on a play you make;
 * the ball meter over his head (`meter`: `w` by `h` px, `y` px over his feet, or `below` px under them when that's above `top`, `fade` s in); the QB's vision cone (`cone`: its length in yd, its half-width from `wide` to `tight` degrees
 * and its lag from `lagLo` to `lagHi` s by your man's `prc` 40 to 99, `fade` s in and out); the verdict
 * shown `verdictTime` s.
 */
/**
 * PROTOTYPE, display only: the user's QB sees only his vision cone while he holds the ball on a live snap
 * (F2 toggles). It points where he's aiming, else where he's moving, else where it last was; its half-width
 * runs `tightDeg` to `wideDeg` by his accuracy (SAC/MAC/DAC on the QB curve, 40 to 99); `near` yd around him
 * stay lit; `dark` is the alpha over the rest; the angle's lag `lagAim` / `lagRun` s.
 */
const QB_VISION = { on: false, wideDeg: 45, tightDeg: 18, len: 80, near: 2.5, dark: 0.93, lagAim: 0.05, lagRun: 0.15, minSpeed: 1.0 };

/** The DEFENSE DRILL's offense calls only these: throws a defender can play (no runs, screens or RPOs). */
const DRILL_FAMILIES: readonly string[] = ['quick', 'dropback', 'shot', 'pa', 'boot'];
const DEF_FEEL = {
  slow: 0.75, ballSlow: 0.55, spreadX: 1.15, spreadY: 1.3,
  hitStop: 0.12, shake: 3, shakeTime: 0.25,
  meter: { w: 34, h: 4, y: 40, top: 60, below: 10, fade: 0.1 },
  cone: { len: 24, wide: 22, tight: 7, lagLo: 0.35, lagHi: 0.05, fade: 0.15 },
  verdictTime: 1.3,
  /** A watched snap (`DefLive.watch`): how long it sits at the line before it snaps itself (s). */
  watchHold: 0.9,
};

// Call screen layout: tip, playbook tabs, formation chips, then a 3x3 grid of cards.
const CALL_Y = 92;
const CARD_W = 196;
const CARD_H = 62;
const CARD_GAP = 8;
const CARD_ROW_GAP = 5;
const CARD_X0 = (VIEW_W - (3 * CARD_W + 2 * CARD_GAP)) / 2;
const CARD_Y0 = 144;
/** Cards on one page of the call screen. */
const PAGE = 9;
const TAB_W = 120;
const TAB_H = 14;
const TAB_Y = 110;
const CHIP_Y = 128;
const CHIP_H = 11;

function cardRect(i: number) {
  return { x: CARD_X0 + (i % 3) * (CARD_W + CARD_GAP), y: CARD_Y0 + Math.floor(i / 3) * (CARD_H + CARD_ROW_GAP), w: CARD_W, h: CARD_H };
}

/**
 * Filter chips for one playbook tab: the user's starred plays, then each personnel package the tab uses.
 * A package is what the defense sees come on the field (`lookOf` keys on it, and an audible can't change
 * it), so the book is grouped the way a coach calls it: pick the personnel, then the play. Within a
 * package, plays go formation by formation (`FORMATIONS` order).
 */
type Chip = string;

const PACKAGES: { pers: string; label: string }[] = [
  { pers: '10', label: '10 4-WIDE' },
  { pers: '11', label: '11 3-WIDE' },
  { pers: '20', label: '20 SPLIT' },
  { pers: '12', label: '12 2-TE' },
  { pers: '21', label: '21 2-BACK' },
  { pers: '22', label: '22 HEAVY' },
];

function chipsFor(plays: PlayDef[]): Chip[] {
  return ['starred', ...PACKAGES.filter((k) => plays.some((p) => personnelOf(p.formation) === k.pers)).map((k) => k.pers)];
}

/** A package's plays, formation by formation. */
function packagePlays(plays: PlayDef[], pers: string): PlayDef[] {
  return plays.filter((p) => personnelOf(p.formation) === pers).map((p, i) => ({ p, i })).sort((a, b) => FORMATIONS.indexOf(a.p.formation) - FORMATIONS.indexOf(b.p.formation) || a.i - b.i).map((e) => e.p);
}

const chipLabel = (f: Chip) => (f === 'starred' ? 'STARRED' : PACKAGES.find((k) => k.pers === f)?.label ?? `${f} PERS`);

/** Room the chip row has, leaving the arrows at each end. */
const CHIP_ROOM = VIEW_W - 40;

/** The chips shown: all of them if they fit, else the widest run around `at` that does. */
export function chipWindow(widths: number[], gap: number, at: number): [number, number] {
  const span = (lo: number, hi: number) => widths.slice(lo, hi + 1).reduce((a, b) => a + b, 0) + gap * (hi - lo);
  if (span(0, widths.length - 1) <= CHIP_ROOM) return [0, widths.length - 1];
  let lo = at;
  let hi = at;
  for (let grew = true; grew; ) {
    grew = false;
    if (hi + 1 < widths.length && span(lo, hi + 1) <= CHIP_ROOM) { hi++; grew = true; }
    if (lo > 0 && span(lo - 1, hi) <= CHIP_ROOM) { lo--; grew = true; }
  }
  return [lo, hi];
}
/** Room for the star icon in front of the STARRED label. */
const STAR_ICON_W = 10;

function tabRect(i: number, n: number) {
  const x0 = (VIEW_W - (n * TAB_W + (n - 1) * 4)) / 2;
  return { x: x0 + i * (TAB_W + 4), y: TAB_Y, w: TAB_W, h: TAB_H };
}

/** Hit tests: each reports to engine/clicks.ts, so a click's sound plays only on a hit. */
function inRect(x: number, y: number, r: { x: number; y: number; w: number; h: number }): boolean {
  return noteHit(x, y, x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
}
const bookCardAt = tracked(bookCardAt0);
const bookTabAt = tracked(bookTabAt0);
const careerRowAt = tracked(careerRowAt0);
const careerTabAt = tracked(careerTabAt0);
const carouselTabAt = tracked(carouselTabAt0);
const decisionAt = tracked(decisionAt0);
const departuresTabAt = tracked(departuresTabAt0);
const gameReelAt = tracked(gameReelAt0);
const gameTabAt = tracked(gameTabAt0);
const linkAt = tracked(linkAt0);
const modeAt = tracked(modeAt0);
const navAt = tracked(navAt0);
const officeTabAt = tracked(officeTabAt0);
const portalTabAt = tracked(portalTabAt0);
const prepTabAt = tracked(prepTabAt0);
const programTabAt = tracked(programTabAt0);
const recruitTabAt = tracked(recruitTabAt0);
const rowAt = tracked(rowAt0);
const slotAt = tracked(slotAt0);
const storyAt = tracked(storyAt0);
const subRowAt = tracked(subRowAt0);
const tabAt = tracked(tabAt0);
const inBox = tracked(inBox0);

export class Game {
  private screen: Screen = 'title';
  private userIdx = Math.max(0, TEAMS.findIndex((t) => t.id === 'georgia'));
  private cpuIdx = Math.max(0, TEAMS.findIndex((t) => t.id === 'alabama'));
  /** Roster screen: whose roster and which page. */
  private rosterIdx = 0;
  private rosterPage = 0;
  private qIdx = QUARTER_OPTIONS.indexOf(DEFAULT_QUARTER);
  /** Main menu: the highlighted item. */
  private menuSel = 0;
  /** The SOUND page (the title's SETTINGS, or V on the hub's): its row, and the screen it goes back to. */
  private audioSel = 0;
  private audioBack: Screen = 'title';
  /** Last step's screen, toast and hover, for the sounds of what changed (`sounds`). */
  private lastScreen: Screen = 'title';
  private lastToast: unknown = undefined;
  private lastHover = false;
  /** The final's stinger has played for this game. */
  private finalSung = false;
  private audioLoaded = false;
  /** The dynasty save slots, and the slot being played (1 to `SLOTS`; 0 outside a dynasty). */
  private slotsView: SlotsView = { sel: 0, top: 0, confirm: -1, loading: -1, mx: 0, my: 0 };
  /** The WORLDS page (docs/WORLDFILE.md). */
  private worldsView: WorldsView = { sel: 0, top: 0, confirm: -1, note: '', folder: [], scroll: 0, busy: false, mx: 0, my: 0 };
  /** CHOOSE A WORLD, a new dynasty's first step: the picked row, the first shown, and a world loading. */
  private pickWorld = { sel: 0, top: 0, busy: false, skipped: false };
  /** The exhibition's world (an installed world's id, or null for the default) and its loading. */
  private exhWorld: string | null = null;
  private exhBusy = false;
  private slot = 0;
  /** A new dynasty: its school, the settings rows' picks, and the highlighted row. */
  private newTeamIdx = this.userIdx;
  private settingIdx = SETTINGS.map((r) => r.start);
  private settingSel = 0;
  /** The dynasty settings list's scroll (view px), and a note under its help for a moment (`settingsInput`). */
  private settingScroll = 0;
  private settingNote: { text: string; until: number } | null = null;
  /** Mouse on the menus, for hover, and whether it moved this step. */
  private menuMouse = { x: 0, y: 0 };
  private mouseMoved = false;
  private user!: Team;
  private cpu!: Team;
  /** The two squads in this game: the season's (injuries, the user's depth chart) in a season game. */
  private userSquad!: Squad;
  private cpuSquad!: Squad;
  private userRoster!: Record<string, RosterPlayer>;
  private cpuRoster!: Record<string, RosterPlayer>;
  /** The user's squad as it came into the game; `userSquad` is it with `lineup` laid over (game/lineup.ts, docs/SUBS.md). */
  private baseUserSquad!: Squad;
  /** Who the user has in each slot this game, and who's done for the day. */
  private lineup: Lineup = {};
  private outForGame = new Set<string>();
  /** The subs panel on the call screen, while it's open. */
  private subs: SubsView | null = null;
  /** The lineup when the huddle formed, for the panel's changed slots, and a line about the last change for the scorebug. */
  private huddleLineup: Lineup = {};
  private subNote: string | null = null;
  /** The offense subbed this snap: the defense gets to match, so no hurry-up until it's snapped. */
  private subHold = false;
  /** The current snap's leverage (data/confidence.ts), logged with it for the grades. */
  private snapLev = 0;
  private crowd: HTMLCanvasElement | null = null;
  /** The title screen's highlight reel, once loaded (null: missing, the still field instead). */
  private titleReel: TitleReel | null = null;
  private reelAsked = false;
  /**
   * The title's world: the most recently played save's (docs/WORLDFILE.md). `slot` is whose world `world`
   * holds (0: none loaded yet); `ready` is false while it loads, which holds the reel back so it doesn't
   * flash in the wrong world; `tok` drops a load that a newer one overtook.
   */
  private titleWorld: { slot: number; world: Awaited<ReturnType<typeof loadSlotWorld>>; ready: boolean; tok: number; asked: boolean } = { slot: 0, world: null, ready: false, tok: 0, asked: false };
  /** The two teams the menus' crowd was painted for. */
  private crowdKey = '';
  private cam = new Camera();
  private rng = Math.random;
  private score = { user: 0, cpu: 0 };
  private clock: Clock = newClock(6);
  /** Huddle (the accelerated clock runs to :14 at the snap) or hurry-up (:28). H on the call screen. */
  private tempo: Tempo = 'normal';
  /** The quarter the hurry-up last switched itself on in, so the user can switch it back off. */
  private autoHurryQ = 0;
  private drive: Drive = startDrive(25);
  /** Timeouts left this half (one each overtime period; game/timeouts.ts), and the game's record of them (`GameResult.tos`). */
  private to = { user: TIMEOUTS.perHalf, cpu: TIMEOUTS.perHalf };
  private tosLog: GameTimeout[] = [];
  /** A timeout is on: the clocks are stopped on the call screen until the user resumes (Space, or calling a play). */
  private timeout: { by: 'user' | 'cpu'; clock: boolean } | null = null;
  /** Seconds left on the call screen's "NO TIMEOUTS LEFT". */
  private toFlash = 0;
  private play: Play | null = null;
  private kick: KickPlay | null = null;
  /** The kicker on the user's punts and kickoffs (the user calls them; field goals and extra points stay the user's). */
  private kicker: CpuKicker | null = null;
  /** The kick is being run to the whistle (SPACE, or the KICKS: RESULT ONLY setting). */
  private kickFast = false;
  /** The CPU's look on the user's punt or kickoff, and the user's ST coach's call against it. */
  private kickLook: ReturnScheme = 'return';
  private kickTip: string | null = null;
  /** The user's onside kicks this game (the CPU's hands team stays alert for another). */
  private onsides = 0;
  /** The tee for the user's next kickoff: the 35, or the 20 for the free kick after a safety. */
  private kickoffLine = KICKOFF_LINE;
  /** Each kick card's forecast for this snap (`forecast`). */
  private kickCast = new Map<string, KickForecast>();
  private callMode: CallMode = 'normal';
  /**
   * Overtime on the field (null in regulation): who has the ball first in the odd periods (the toss
   * loser; the winner defers) and whose possession of the period this is. The period is the clock's
   * quarter past the 4th.
   */
  private ot: { userFirst: boolean; turn: 0 | 1 } | null = null;
  private wind: Wind = CALM;
  private windQuarter = 1;
  /** Side-profile flight sketches for the kick cards, by kick id. */
  private kickSketch = new Map<string, Vec3[]>();
  private defCall: DefCall | null = null;
  private press: Record<string, boolean> = {};
  /** The CPU defense's in-game learning (null at STATIC), its tags on this snap, and its newest line for the user. */
  private brain: DefBrain | null = null;
  private defTags: DefTags = {};
  /** The look the CPU defense shows this snap, if it's disguising its call. */
  private disguise: Disguise | null = null;
  /** Hard counts the user has left this drive (`HARD_COUNT.perDrive`). */
  private hardCountsLeft = HARD_COUNT.perDrive;
  private dcNote: string | null = null;
  /** The presnap check: whether this snap has had its chance (an audible keeps the defense), and the line if it checked. */
  private checkDone = false;
  private checkNote: string | null = null;
  /** This snap's defenders' anticipation and leans (re-read after a shift), whether an audible shifted, and the play's flip. */
  private snapAntic: Partial<Record<string, number>> | undefined;
  private snapReads: ReturnType<typeof leansFor> | undefined;
  private snapShifted = false;
  private snapFlip = false;
  /** The audible picker over the field (Esc before the snap): its tab, page and the card under the mouse. */
  private audibleOpen = false;
  private audTab = 0;
  private audPage = 0;
  private audHover = -1;
  private exhibitionIq: DefenseIq = 'NORMAL';
  private exhibitionAssist: RunAssist = 'FULL';
  private exhibitionAimSlow = false;
  /** PLAY DEFENSE in an exhibition (a dynasty's is `SeasonConfig.liveDefense`). */
  private exhibitionLiveDef: LiveDefense = 'off';
  /** A CPU drive with the user on a defender, and the slot he played last (picked first next time). */
  private defLive: DefLive | null = null;
  /** QB_VISION prototype: the cone's angle on this play, and whether it's on (F2). */
  private qbVision: { ang: number; play: Play } | null = null;
  private visionOn = QB_VISION.on;
  private defSlot: string | null = null;
  /** The half (0, 1, then overtime) of the CPU's last snap: its first snap of a half is a big one. */
  private cpuSnapHalf = -1;
  /** The DEFENSE DRILL (temporary, for testing PLAY DEFENSE): random CPU snaps back to back, and how many so far. */
  private drill: { reps: number } | null = null;
  /** The screen shake left (s) and its size (px). */
  private shakeT = 0;
  private shakeAmp = 0;
  /** When the ball meter came up (game time), for its fade in; -1 while it is down. */
  private meterAt = -1;
  private applied: Applied | null = null;
  private notices: Notice[] = [];
  /** Where the game goes once the notice queue is empty. */
  private afterNotices: 'call' | 'final' | 'kickoff' | 'pat' | 'game' | 'cpuKick' | 'defense' = 'call';
  /** The CPU's punt or kickoff to the user, played live after the notices (`startCpuKick`), and the one on the field. */
  private pendingCpuKick: { unit: 'punt' | 'kickoff'; yard: number } | null = null;
  private cpuKick: { run: KickRun; unit: 'punt' | 'kickoff'; yard: number; result: EngineKick | null; banner: { title: string; line: string } | null } | null = null;
  private tab = 0;
  /** Formation chip picked on each playbook tab (index into `chipsFor`), and the page within it. */
  private chip: Record<number, number> = {};
  private page = 0;
  private hover = -1;
  /** The user mirrored the next play (F on the play-call screen). */
  private flipCall = false;
  /** The season in progress (the hub screen), and the season game being played on the field. */
  private season: SeasonState | null = null;
  private seasonGame: SeasonGame | null = null;
  /** The home team on the field (`setupField`), which wears the home kit. */
  private homeId = '';
  /** A season game's drives for the progression grades: the user's snaps and kicks first, then each CPU drive. */
  private liveDrives: DriveLog[] | null = null;
  /**
   * The CPU's possessions, played through the engine (docs/ENGINEDRIVES.md, Phase 3): its offense and the
   * user's defense as the engine plays them, the user's DC learning their offense, and their OC learning
   * the user's defense.
   */
  private cpuOff: EngineSide | null = null;
  private userDef: EngineSide | null = null;
  private userDc: DefBrain | null = null;
  private cpuOc: OcBrain | null = null;
  /** The two teams as the key plays show them. */
  private showCtx: ShowCtx | null = null;
  /** Key plays for the CPU's drives in an exhibition (K on its setup screen). */
  private exhibitionKeys: KeyLevel = 'normal';
  /** A season game's box score and story, built as it's played (season/liveBox.ts). */
  private liveBox: LiveBox | null = null;
  /** Where the user's snap now in play falls in the game, from its snap. */
  private snapAt: SnapAt | null = null;
  /** The user's last snap or kick as the story has it, for a score the defense makes on it. */
  private lastSnap: LiveSimPlay | null = null;
  /** The snap now in play on tape, and the best tapes this game (game/tape.ts). */
  private tapeRec: TapeRecorder | null = null;
  private tapes = new Map<LiveSimPlay, { tape: Tape; score: number }>();
  /** The game page (render/gameScreen.ts). */
  private gameView?: GameView;
  /** The game a SIM GAME with key plays is showing, for its page after the final. */
  private watchGame: string | null = null;
  /** Watching a simulated game's key plays: the result is already in the season. */
  private watchOnly = false;
  private seasonView: SeasonView = newSeasonView();
  /** The Week Wrap, or a replay of moments (render/momentScreen.ts). */
  private wrapView?: WrapView;
  /** Where the wrap returns when it closes (missing: the hub). */
  private wrapBack?: () => void;
  private teamView: TeamView = { pos: 0, sel: 0, drag: null, mx: 0, my: 0 };
  private programView?: ProgramView;
  /** EDIT THE LEAGUE, and the screen it goes back to. */
  private leagueView?: LeagueView;
  private leagueBack: Screen = 'season';
  /** The league edits (world/edit.ts `editCount`) the dynasty's slot holds, and its edited world's library id. */
  private pinnedEdits = 0;
  private worldLib: string | null = null;
  /** Where Esc goes from a program page: the screen it was opened from, or the program page before. */
  private programBack: ({ screen: Screen } | { view: ProgramView } | { game: GameView })[] = [];
  private bookView: BookView = { tab: 1, page: 0, open: null, flip: false, mx: 0, my: 0 };
  private prepView: PrepView = { tab: 0, scroll: 0, page: 0, sel: 0, mx: 0, my: 0, report: null };
  private portalView: PortalView = { tab: 0, chip: 0, sel: 0, top: 0, mx: 0, my: 0, note: '' };
  private carouselView: CarouselView = newCarouselView();
  private departuresView: DeparturesView = { tab: 0, sel: 0, top: 0, mx: 0, my: 0, note: '' };
  /** The offseason review and its growth page (render/reviewScreen.ts, render/growthScreen.ts). */
  private reviewView: ReviewView = newReviewView();
  private growthView: GrowthView = newGrowthView();
  private recruitView: RecruitView = { tab: 0, chip: 0, filter: 1, sel: 0, top: 0, mx: 0, my: 0, note: '', prow: 0, ppos: 0 };
  private redshirtView: RedshirtView = newRedshirtView();
  private meetingView: MeetingView = newMeetingView();
  /** The week whose door opened on its own (`year:week`): after that the players wait on HOME. */
  private meetingsShown = '';
  private staffMeetingView: StaffMeetingView = newStaffMeetingView();
  /** The staff meeting already opened on its own (`kind:year`); after that it waits on the recruit screen. */
  private staffMeetingShown = '';
  private staffMeetingBack: () => void = () => this.nextDoor();
  /** The week whose redshirt requests opened on their own (`year:week`): after that they wait on HOME. */
  private redshirtsShown = '';
  /** Starred play ids: the playbook page sets them, the call screen's STARRED chip shows them. */
  private starred = loadStarred();
  /** The user's book for this game: his OC's (`data/offStyles.ts`). */
  private book: readonly PlayDef[] = LEGACY;
  /** Mouse on the call screen, for the cards' star hover. */
  private callMouse = { x: 0, y: 0 };
  private debug = false;
  private t = 0;
  private officeView: OfficeView = { tab: 0, scroll: 0, mx: 0, my: 0 };
  /** The office's unlocks already announced, per dynasty (an office carried into the next season keeps its count). */
  private officeWatch?: { season: SeasonState; office?: OfficeState; rev: number; tier: number };
  /** "NEW IN YOUR OFFICE" toasts, shown one at a time off the field. */
  private toasts: { title: string; sub: string; until?: number }[] = [];

  /** On the field: a play, a kick, the call screen, a notice or the final. */
  private inGame(): boolean {
    return this.screen === 'call' || this.screen === 'play' || this.screen === 'kick' || this.screen === 'defense' || this.screen === 'notice' || this.screen === 'final';
  }

  /** The READ HELP setting: the dynasty's in a season game; exhibitions show the whole read. */
  private readHelp(): NonNullable<SeasonConfig['readHelp']> {
    return this.seasonGame && this.season ? this.season.config.readHelp ?? 'FULL' : 'FULL';
  }

  /** The PLAY DEFENSE setting: the dynasty's in a season game, the exhibition's otherwise. */
  private liveDefense(): LiveDefense {
    const live = this.seasonGame && this.season ? this.season.config.liveDefense ?? 'off' : this.exhibitionLiveDef;
    return capLiveDef(live, this.keyLevel('defense'));
  }

  /** The SLOW AIM setting: the dynasty's in a season game, the exhibition's otherwise. */
  private aimSlow(): boolean {
    return this.seasonGame && this.season ? this.season.config.aimSlow ?? false : this.exhibitionAimSlow;
  }

  /** The exhibition setup's options line, one segment per key (clicks pick a segment). */
  private exhibitionOptions(): string[] {
    return [
      `DRIVES: ${this.exhibitionKeys === 'off' ? 'SUMMARY' : this.exhibitionKeys === 'all' ? 'EVERY SNAP' : this.exhibitionKeys.toUpperCase()} (K)`,
      `IQ: ${this.exhibitionIq} (I)`,
      `ASSIST: ${this.exhibitionAssist} (L)`,
      `SLOW AIM: ${this.exhibitionAimSlow ? 'ON' : 'OFF'} (M)`,
    ];
  }

  timeScale(): number {
    const slow = this.aimSlow();
    if (slow && this.screen === 'play' && this.play?.aim) return AIM_TIME_SCALE;
    if (this.screen === 'play' && this.play?.playDef.kind === 'run' && this.play.phase !== 'presnap' && this.play.phase !== 'over') return RUN_ZOOM.slow;
    if (slow && this.screen === 'kick' && this.kick?.aim && this.kick.unit === 'punt') return AIM_TIME_SCALE;
    if (this.screen === 'defense' && this.defLive?.stage === 'live' && !this.defLive.watch) {
      const p = this.defLive.run?.play;
      return p?.ballMeter() ? DEF_FEEL.ballSlow : DEF_FEEL.slow;
    }
    return 1;
  }

  /** When each view's note first showed, to clear it after a few seconds (`expireNotes`). */
  private noteSeen = new WeakMap<object, { s: string; t: number }>();

  /**
   * A line saying what just happened (EXPORTED, OFFER MADE, OPENED THE WORLDS FOLDER...) clears after a few
   * seconds, longer for a longer line, and the screen's key hints come back. A line ending in "..." is still
   * working and stays until it's replaced.
   */
  private expireNotes(): void {
    const views: { note?: string }[] = [
      this.worldsView, this.portalView, this.departuresView, this.recruitView, this.carouselView,
      this.meetingView, this.staffMeetingView, ...(this.programView ? [this.programView.staff] : []), ...(this.leagueView ? [this.leagueView] : []),
    ];
    for (const v of views) {
      const s = v.note ?? '';
      if (!s || s.endsWith('...')) {
        this.noteSeen.delete(v);
        continue;
      }
      const seen = this.noteSeen.get(v);
      if (!seen || seen.s !== s) this.noteSeen.set(v, { s, t: this.t });
      else if (this.t - seen.t > Math.min(NOTE_SECS.max, NOTE_SECS.base + s.length / NOTE_SECS.charsPerSec)) {
        v.note = typeof v.note === 'string' ? '' : undefined;
        this.noteSeen.delete(v);
      }
    }
  }

  update(dt: number, input: Input): void {
    this.t += dt;
    this.mouseMoved = input.mouse.x !== this.menuMouse.x || input.mouse.y !== this.menuMouse.y;
    this.menuMouse = { x: input.mouse.x, y: input.mouse.y };
    if (input.mouse.pressed) armClick(input.mouse.x, input.mouse.y);
    if (input.hit('F1', 'Backquote')) this.debug = !this.debug;
    if (input.hit('F2')) this.visionOn = !this.visionOn;
    this.watchOffice();
    this.expireNotes();
    switch (this.screen) {
      case 'title':
        this.updateTitle(input, dt);
        break;
      case 'exhibition':
        this.updateExhibition(input);
        break;
      case 'slots':
        this.updateSlots(input);
        break;
      case 'newWorld':
        this.updatePickWorld(input);
        break;
      case 'newTeam':
        this.updateNewTeam(input);
        break;
      case 'newSettings':
        this.updateNewSettings(input);
        break;
      case 'roster':
        this.updateRoster(input);
        break;
      case 'season':
        this.updateSeason(input);
        break;
      case 'team':
        this.updateTeam(input);
        break;
      case 'program':
        this.updateProgram(input);
        break;
      case 'league':
        this.updateLeagueEdit(input);
        break;
      case 'office':
        this.updateOffice(input);
        break;
      case 'game':
        this.updateGame(dt, input);
        break;
      case 'playbook':
        this.updateBook(input);
        break;
      case 'prep':
        this.updatePrep(input);
        break;
      case 'portal':
        this.updatePortal(input);
        break;
      case 'carousel':
        this.updateCarousel(input);
        break;
      case 'departures':
        this.updateDepartures(input);
        break;
      case 'review':
        this.reviewAction(updateReview(this.season!, this.reviewView, input, dt), 'growth');
        break;
      case 'growth':
        this.reviewAction(updateGrowth(this.season!, this.growthView, input, dt), 'season');
        break;
      case 'recruit':
        this.updateRecruit(input);
        break;
      case 'redshirts':
        this.updateRedshirts(input);
        break;
      case 'meetings':
        this.updateMeetings(input);
        break;
      case 'staffMeeting':
        this.updateStaffMeeting(input);
        break;
      case 'call':
        this.updateCall(dt, input);
        break;
      case 'play':
        this.updatePlay(dt, input);
        break;
      case 'kick':
        this.updateKick(dt, input);
        break;
      case 'defense':
        this.updateDefense(dt, input);
        break;
      case 'notice':
        if (this.notices[0]?.show) this.updateShows(dt, input);
        else if (input.hit('Space', 'Enter') || input.mouse.pressed) this.nextNotice();
        break;
      case 'final':
        if (input.hit('Space', 'Enter') || input.mouse.pressed) {
          if (this.seasonGame) {
            this.finishSeasonGame();
          } else if (this.watchOnly) {
            this.watchOnly = false;
            // A season's SIM GAME goes to its game page; a simulated exhibition back to its setup.
            if (this.watchGame) this.toGame(this.watchGame, true);
            else this.screen = 'exhibition';
            this.watchGame = null;
          } else this.screen = 'exhibition';
        }
        break;
      case 'settings':
        this.updateDynastySettings(input);
        break;
      case 'wrap':
        this.updateWrap(dt, input);
        break;
      case 'audio':
        this.updateAudio(input);
        break;
      case 'worlds':
        this.updateWorlds(input);
        break;
    }
    this.sounds(input);
    if (this.inGame() && this.clock.quarter !== this.windQuarter) {
      this.windQuarter = this.clock.quarter;
      this.wind = nextQuarterWind(this.wind, this.rng);
    }
    this.cam.update(dt);
  }

  // ------------------------------------------------------------ main menu

  private menuItems(): MenuItem[] {
    const items: MenuItem[] = [];
    const last = latestSlot();
    const m = last ? slotMeta(last) : null;
    if (m) items.push({ id: 'continue', label: `CONTINUE: ${slotTeam(m).school.toUpperCase()}`.slice(0, 32), desc: `${m.year}  ${m.phase}`.slice(0, 32) });
    items.push({ id: 'dynasty', label: 'DYNASTY', desc: 'BUILD A PROGRAM OVER SEASONS' });
    items.push({ id: 'exhibition', label: 'EXHIBITION', desc: 'PICK TWO TEAMS AND KICK OFF' });
    const nWorlds = listWorlds().length;
    items.push({ id: 'worlds', label: 'WORLDS', desc: nWorlds ? `${nWorlds} WORLD${nWorlds === 1 ? '' : 'S'}: IMPORT, EXPORT, SHARE` : 'IMPORT, EXPORT AND SHARE WORLDS' });
    items.push({ id: 'sound', label: 'SETTINGS', desc: 'SOUND AND CREDITS' });
    return items;
  }

  /** Back to the main menu (from the hub, or the setup screens). */
  private toTitle(): void {
    this.screen = 'title';
    this.menuSel = 0;
    this.applyTitleWorld();
  }

  /** The title in the world of the most recently played save, the default with no saves (docs/WORLDFILE.md). */
  private applyTitleWorld(): void {
    const t = this.titleWorld;
    t.asked = true;
    const last = latestSlot();
    const tok = ++t.tok;
    if (!last || last === t.slot) {
      useWorld(last ? t.world : null);
      t.ready = true;
      return;
    }
    t.ready = false;
    void loadSlotWorld(last).then((w) => {
      if (tok !== t.tok) return;
      Object.assign(t, { slot: last, world: w, ready: true });
      if (this.screen === 'title') useWorld(w);
    });
  }

  private updateTitle(input: Input, dt: number): void {
    // At boot the title opens without toTitle.
    if (!this.titleWorld.asked) this.applyTitleWorld();
    if (!this.reelAsked) {
      this.reelAsked = true;
      void loadReel().then((r) => (this.titleReel = r));
    }
    if (this.titleWorld.ready) this.titleReel?.update(dt);
    const items = this.menuItems();
    const n = items.length;
    const m = input.mouse;
    if (input.hit('KeyW', 'ArrowUp')) this.menuSel = (this.menuSel + n - 1) % n;
    if (input.hit('KeyS', 'ArrowDown')) this.menuSel = (this.menuSel + 1) % n;
    this.menuSel = Math.min(this.menuSel, n - 1);
    // The mouse picks an item when it moves onto it, so the keys still work with it resting there.
    const hover = items.findIndex((_, i) => inRect(m.x, m.y, menuRect(i)));
    if (hover >= 0 && (this.mouseMoved || m.pressed)) this.menuSel = hover;
    const go = input.hit('Enter', 'Space') || (m.pressed && hover >= 0);
    if (!go) {
      this.cam.follow(32, 0.5);
      return;
    }
    const item = items[this.menuSel];
    if (item.id === 'continue') this.openSlot(latestSlot());
    else if (item.id === 'sound') this.toAudio('title');
    else if (item.id === 'worlds') this.toWorlds();
    else if (item.id === 'dynasty') this.toSlots();
    else this.toExhibition();
  }

  // ------------------------------------------------------------ worlds

  private toWorlds(): void {
    this.worldsView = { sel: 0, top: 0, confirm: -1, note: '', folder: [], scroll: 0, busy: false, mx: 0, my: 0 };
    this.screen = 'worlds';
    this.scanFolder();
  }

  /** The worlds folder's new and changed files (desktop), read again whenever the page opens or the library changes. */
  private scanFolder(): void {
    if (!hasWorldsFolder()) return;
    const v = this.worldsView;
    v.busy = true;
    void scanWorldsFolder()
      .then((files) => (v.folder = folderWorldRows(folderRows(files))))
      .catch((e) => (v.note = `COULDN'T READ THE WORLDS FOLDER: ${String(e)}`.toUpperCase()))
      .finally(() => (v.busy = false));
  }

  /** The library's rows: the folder's news first, then the default world and the installed ones. */
  private libraryRows(): WorldRow[] {
    return [...this.worldsView.folder, ...worldRows(listWorlds())];
  }

  /** The WORLDS page: the player's worlds. Import one (checked first), export one to share, delete one, open the folder. */
  private updateWorlds(input: Input): void {
    const v = this.worldsView;
    const m = input.mouse;
    v.mx = m.x;
    v.my = m.y;
    if (v.busy) return;
    if (v.check) return this.updateWorldCheck(input);
    const rows = this.libraryRows();
    const n = rows.length;
    v.sel = Math.min(v.sel, n - 1);
    if (v.confirm >= 0) {
      if (input.hit('Enter')) {
        const r = rows[v.confirm];
        if (r.id) deleteWorld(r.id);
        v.note = `DELETED ${r.name.toUpperCase()}`;
        v.sel = Math.max(0, v.confirm - 1);
        v.confirm = -1;
        this.scanFolder();
      } else if (input.hit('Escape', 'Backspace') || m.pressed) v.confirm = -1;
      return;
    }
    if (input.hit('Escape', 'Backspace')) {
      this.toTitle();
      return;
    }
    if (input.hit('KeyW', 'ArrowUp')) v.sel = (v.sel + n - 1) % n;
    if (input.hit('KeyS', 'ArrowDown')) v.sel = (v.sel + 1) % n;
    const folder = hasWorldsFolder();
    let act: WorldAction | 'add' | null = input.hit('KeyI') ? 'import' : input.hit('KeyE') ? 'export' : input.hit('Delete', 'KeyX') ? 'delete' : folder && input.hit('KeyF') ? 'folder' : null;
    if (input.hit('Enter', 'Space')) act = rows[v.sel].folder ? 'add' : 'export';
    if (m.pressed) {
      for (let k = 0; k < WORLD_ROWS; k++) {
        if (v.top + k >= n || !inRect(m.x, m.y, worldRowRect(k))) continue;
        // A click on a folder file's row checks it; on a world, it picks it.
        if (v.sel === v.top + k && rows[v.sel].folder) act = 'add';
        v.sel = v.top + k;
      }
      act = worldButtonRects(folder).find((b) => inRect(m.x, m.y, b.box))?.id ?? act;
    }
    Object.assign(v, listScroll(v.sel, v.top, n, WORLD_ROWS, m.wheel));
    const sel = rows[v.sel];
    if (act === 'add' && sel.folder) {
      const f = sel.folder;
      v.check = { ...readPicked(f.file), file: f.file.name, from: { source: f.file.name, hash: f.hash }, ...(f.replaces ? { replaces: { id: f.replaces.id, name: f.replaces.name } } : {}) };
      v.scroll = 0;
    } else if (act === 'delete' && sel.kind === 'world') v.confirm = v.sel;
    else if (act === 'folder') {
      v.note = 'OPENING THE WORLDS FOLDER...';
      void openWorldsFolder().then((ok) => {
        v.note = ok ? 'OPENED THE WORLDS FOLDER' : 'COULD NOT OPEN THE FOLDER. RESTART THE GAME AND TRY AGAIN.';
      });
    }
    else if (act === 'import') {
      v.busy = true;
      void pickWorldFile()
        .then((p) => {
          if (!p) return;
          // A file already in the library comes back as an update to it.
          const was = listWorlds().find((e) => e.source === p.name);
          v.check = { ...readPicked(p), file: p.name, from: { source: p.name, hash: sourceHash(p) }, ...(was ? { replaces: { id: was.id, name: was.name } } : {}) };
          v.scroll = 0;
        })
        .catch((e) => (v.note = `COULDN'T READ THE FILE: ${String(e)}`.toUpperCase()))
        .finally(() => (v.busy = false));
    } else if (act === 'export' && !sel.folder) {
      v.busy = true;
      void (sel.id ? loadWorld(sel.id) : Promise.resolve(null))
        .then((w) => {
          // A world's export is the full world it makes, so the default's is the template to start from.
          const was = activeWorld();
          useWorld(w);
          const file = exportWorld(sel.id ? undefined : { name: 'My World', author: '', description: 'Made from the default world.' });
          useWorld(was);
          return saveWorldFile(file);
        })
        .then((saved) => {
          if (saved) noteExported(saved.name, saved.text, sel.id);
          v.note = saved ? `EXPORTED ${sel.name.toUpperCase()}${folder ? ' TO THE WORLDS FOLDER' : ''}` : 'NOT EXPORTED';
        })
        .catch((e) => (v.note = `COULDN'T EXPORT: ${String(e)}`.toUpperCase()))
        .finally(() => (v.busy = false));
    }
  }

  /** An imported file's check: scroll it, then ADD WORLD (or UPDATE WORLD for one already in the library) or CANCEL. */
  private updateWorldCheck(input: Input): void {
    const v = this.worldsView;
    const c = v.check!;
    const m = input.mouse;
    const max = Math.max(0, checkLines(c).length - CHECK_ROWS);
    if (input.hit('KeyW', 'ArrowUp')) v.scroll = Math.max(0, v.scroll - 1);
    if (input.hit('KeyS', 'ArrowDown')) v.scroll = Math.min(max, v.scroll + 1);
    if (m.wheel) v.scroll = Math.min(max, Math.max(0, v.scroll + Math.sign(m.wheel) * 3));
    const b = checkButtonRects();
    const add = c.world && (input.hit('Enter') || (m.pressed && inRect(m.x, m.y, b.add)));
    if (add) {
      const e = installWorld(c.world!, c.from, c.replaces?.id);
      v.check = undefined;
      v.folder = v.folder.filter((r) => r.folder?.file.name !== c.from?.source);
      const rows = this.libraryRows();
      v.sel = Math.max(0, rows.findIndex((r) => r.id === e.id));
      v.top = Math.max(0, v.sel - WORLD_ROWS + 1);
      v.note = `${c.replaces ? 'UPDATED' : 'ADDED'}: ${e.name.toUpperCase()}`;
    } else if (input.hit('Escape', 'Backspace') || (m.pressed && inRect(m.x, m.y, b.cancel))) v.check = undefined;
  }

  // ------------------------------------------------------------ sound

  private toAudio(back: Screen): void {
    this.audioBack = back;
    this.audioSel = 0;
    this.screen = 'audio';
  }

  private audioRows(): { label: string; value: number; help: string; key: keyof AudioPrefs }[] {
    const p = audioPrefs();
    return [
      { key: 'music', label: 'MUSIC', value: p.music, help: 'THE SOUNDTRACK IN THE MENUS AND THE HUB' },
      { key: 'sfx', label: 'EFFECTS', value: p.sfx, help: 'CLICKS, HITS AND STINGERS' },
    ];
  }

  /** The SOUND page: W/S picks a row, A/D (or its arrows) sets it; changes save at once. */
  private updateAudio(input: Input): void {
    const m = input.mouse;
    if (input.hit('Escape', 'Backspace', 'Enter', 'Space') || (m.pressed && inRect(m.x, m.y, GO_BTN))) {
      this.screen = this.audioBack;
      return;
    }
    const rows = this.audioRows();
    const n = rows.length;
    if (input.hit('KeyW', 'ArrowUp')) this.audioSel = (this.audioSel + n - 1) % n;
    if (input.hit('KeyS', 'ArrowDown')) this.audioSel = (this.audioSel + 1) % n;
    const change = (i: number, d: number) => {
      setAudioPref(rows[i].key, rows[i].value + d);
      // A taste of the new level on the effects rows.
      if (rows[i].key !== 'music') sfx('toggle');
    };
    if (input.hit('KeyA', 'ArrowLeft')) change(this.audioSel, -1);
    if (input.hit('KeyD', 'ArrowRight')) change(this.audioSel, 1);
    if (m.pressed) {
      for (let i = 0; i < n; i++) {
        if (!inRect(m.x, m.y, settingRect(i))) continue;
        this.audioSel = i;
        const a = settingArrows(i);
        if (inRect(m.x, m.y, a.prev)) change(i, -1);
        else if (inRect(m.x, m.y, a.next)) change(i, 1);
      }
    }
  }

  /**
   * Every step, after the screen's update: the music's mode, the field's sounds
   * (game/sounds.ts) and the menus' clicks. Display only: nothing here touches game state.
   */
  private sounds(input: Input): void {
    const scr = this.screen;
    const prev = this.lastScreen;
    this.lastScreen = scr;
    if (audioRunning() && !this.audioLoaded) {
      this.audioLoaded = true;
      preloadSfx();
    }
    const onField = this.inGame();
    const menu = scr === 'title' || scr === 'worlds' || scr === 'exhibition' || scr === 'slots' || scr === 'newWorld' || scr === 'newTeam' || scr === 'newSettings' || scr === 'roster' || (scr === 'audio' && this.audioBack === 'title');
    const mode: MusicMode = onField ? 'silent' : menu ? 'theme' : 'hub';
    music.setMode(mode);
    music.update();
    // The field: what's on screen.
    const show = scr === 'notice' ? this.notices[0]?.show : undefined;
    fieldSounds.play(scr === 'play' || scr === 'defense' ? this.play : (show?.play ?? null));
    fieldSounds.kick(scr === 'kick' ? this.kick : (show?.kick ?? null));
    fieldSounds.update();
    if (scr === 'final' && !this.finalSung) {
      this.finalSung = true;
      sfx(this.score.user > this.score.cpu ? 'jingleWin' : 'jingleLoss', { delay: 0.3 });
    } else if (scr !== 'final') this.finalSung = false;
    // The office's toasts, as each one shows (off the field and out of the wrap).
    if (!onField && scr !== 'wrap') {
      const t = this.toasts[0];
      if (t && t !== this.lastToast) sfx('jingleUnlock');
      this.lastToast = t;
    }
    // The menus: keys and clicks. The field's own keys (and the wrap, which has its own) stay quiet.
    if (scr === 'play' || scr === 'kick' || scr === 'defense' || scr === 'wrap' || prev === 'play' || prev === 'kick' || prev === 'defense') {
      this.lastHover = false;
      return;
    }
    // A click sounds only when it hit something: a button, tab, card, row or link (engine/clicks.ts),
    // a click that changed the screen, or a screen where a click anywhere goes on.
    const clicked = takeClick() || (input.mouse.pressed && (scr !== prev || scr === 'notice' || scr === 'final' || scr === 'roster'));
    if (input.hit('Escape', 'Backspace')) sfx('back');
    else if (input.hit('Enter', 'Space') || clicked || input.hit('Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9')) sfx('select');
    else if (input.hit('ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'Tab')) sfx('nav');
    else if (scr !== prev && input.anyHit()) sfx('select');
    const hover = overLink();
    if (hover && !this.lastHover) sfx('hover');
    this.lastHover = hover;
  }

  // ------------------------------------------------------------ exhibition

  /** The exhibition, in the world last picked there (the default if none, or if it was deleted). */
  private toExhibition(): void {
    this.screen = 'exhibition';
    this.setExhibitionWorld(exhibitionWorldId());
  }

  /** Puts the exhibition's world in place and remembers it. The teams stay picked by their place in the list. */
  private setExhibitionWorld(id: string | null): void {
    this.exhWorld = id;
    setExhibitionWorld(id);
    this.exhBusy = true;
    void (id ? loadWorld(id) : Promise.resolve(null)).then((w) => {
      this.exhBusy = false;
      if (this.screen !== 'exhibition') return;
      if (id && !w) this.exhWorld = null;
      useWorld(w);
    });
  }

  /** The exhibition's world's name, or '' when the library has none to choose from. */
  private exhibitionWorldName(): string {
    const list = listWorlds();
    if (!list.length) return '';
    return list.find((e) => e.id === this.exhWorld)?.name ?? 'DEFAULT WORLD';
  }

  private updateExhibition(input: Input): void {
    const nq = QUARTER_OPTIONS.length;
    if (input.hit('Escape', 'Backspace')) {
      this.toTitle();
      return;
    }
    if (this.exhBusy) return;
    const worlds = listWorlds();
    const [wy0, wy1] = EXHIBITION_WORLD_Y;
    const worldClick = input.mouse.pressed && worlds.length > 0 && input.mouse.y >= wy0 && input.mouse.y < wy1;
    if (worlds.length && (input.hit('KeyO') || worldClick)) {
      const ids = [null, ...worlds.map((e) => e.id)];
      const d = worldClick && input.mouse.x < VIEW_W / 2 ? -1 : 1;
      this.setExhibitionWorld(ids[(ids.indexOf(this.exhWorld) + d + ids.length) % ids.length]);
      return;
    }
    if (input.hit('KeyA')) this.userIdx = this.stepTeam(this.userIdx, -1, this.cpuIdx);
    if (input.hit('KeyD')) this.userIdx = this.stepTeam(this.userIdx, 1, this.cpuIdx);
    if (input.hit('KeyW')) this.userIdx = this.stepConference(this.userIdx, -1, this.cpuIdx);
    if (input.hit('KeyS')) this.userIdx = this.stepConference(this.userIdx, 1, this.cpuIdx);
    if (input.hit('ArrowLeft')) this.cpuIdx = this.stepTeam(this.cpuIdx, -1, this.userIdx);
    if (input.hit('ArrowRight')) this.cpuIdx = this.stepTeam(this.cpuIdx, 1, this.userIdx);
    if (input.hit('ArrowUp')) this.cpuIdx = this.stepConference(this.cpuIdx, -1, this.userIdx);
    if (input.hit('ArrowDown')) this.cpuIdx = this.stepConference(this.cpuIdx, 1, this.userIdx);
    if (input.hit('KeyQ')) this.qIdx = (this.qIdx + nq - 1) % nq;
    if (input.hit('KeyE')) this.qIdx = (this.qIdx + 1) % nq;
    const cycleKeys = () => {
      this.exhibitionKeys = WATCH_LEVELS[(WATCH_LEVELS.indexOf(this.exhibitionKeys) + 1) % WATCH_LEVELS.length];
      this.exhibitionLiveDef = capLiveDef(this.exhibitionLiveDef, this.exhibitionKeys);
    };
    if (input.hit('KeyK')) cycleKeys();
    const cycleIq = () => (this.exhibitionIq = IQ_OPTIONS[(IQ_OPTIONS.indexOf(this.exhibitionIq) + 1) % IQ_OPTIONS.length]);
    if (input.hit('KeyI')) cycleIq();
    const cycleAssist = () => (this.exhibitionAssist = ASSIST_OPTIONS[(ASSIST_OPTIONS.indexOf(this.exhibitionAssist) + 1) % ASSIST_OPTIONS.length]);
    if (input.hit('KeyL')) cycleAssist();
    const toggleAim = () => (this.exhibitionAimSlow = !this.exhibitionAimSlow);
    if (input.hit('KeyM')) toggleAim();
    // Past what DRIVES shows, it wraps to OFF (`capLiveDef`).
    const cycleDef = () => {
      const next = LIVE_DEF[(LIVE_DEF.indexOf(this.exhibitionLiveDef) + 1) % LIVE_DEF.length];
      this.exhibitionLiveDef = capLiveDef(next, this.exhibitionKeys) === next ? next : 'off';
    };
    if (input.hit('KeyP')) cycleDef();
    if (input.hit('KeyG')) {
      this.startDrill();
      return;
    }
    const userRoster = input.hit('KeyR');
    if (userRoster || input.hit('KeyT')) {
      this.rosterIdx = userRoster ? this.userIdx : this.cpuIdx;
      this.rosterPage = 0;
      this.screen = 'roster';
      return;
    }
    if (input.mouse.pressed) {
      const { x, y } = input.mouse;
      const user = x < VIEW_W / 2;
      const d = x < (user ? 160 : 480) ? -1 : 1;
      if (y >= PANEL_TEAM_Y[0] && y < PANEL_TEAM_Y[1]) {
        if (user) this.userIdx = this.stepTeam(this.userIdx, d, this.cpuIdx);
        else this.cpuIdx = this.stepTeam(this.cpuIdx, d, this.userIdx);
      } else if (y >= PANEL_CONF_Y[0] && y < PANEL_CONF_Y[1]) {
        if (user) this.userIdx = this.stepConference(this.userIdx, d, this.cpuIdx);
        else this.cpuIdx = this.stepConference(this.cpuIdx, d, this.userIdx);
      } else if (y >= 262 && y < 280) {
        this.qIdx = (this.qIdx + (x < VIEW_W / 2 ? nq - 1 : 1)) % nq;
      } else if (y >= 280 && y < 290) {
        // The options line's four segments, centered: which one the click lands in.
        const segs = this.exhibitionOptions();
        const gap = 2 * 8;
        let at = VIEW_W / 2 - (segs.reduce((n, s) => n + s.length * 8, 0) + gap * (segs.length - 1)) / 2;
        const hit = segs.findIndex((s) => x < (at += s.length * 8 + gap) - gap / 2);
        [cycleKeys, cycleIq, cycleAssist, toggleAim][hit < 0 ? segs.length - 1 : hit]();
      } else if (y >= EXHIBITION_LINE2_Y[0] && y < EXHIBITION_LINE2_Y[1]) {
        cycleDef();
      } else if (inRect(x, y, GO_BTN)) {
        this.startGame();
        return;
      } else if (inRect(x, y, SIM_GAME_BTN)) {
        this.simExhibition();
        return;
      }
    }
    if (input.hit('KeyX')) {
      this.simExhibition();
      return;
    }
    if (input.hit('Enter', 'Space')) this.startGame();
    this.cam.follow(32, 0.5);
  }

  // ------------------------------------------------------------ dynasty slots

  /** The world in place, by name, for the dynasty screens' subtitles. */
  private worldLabel(): string {
    return (activeWorld()?.name ?? 'the default world').toUpperCase();
  }

  /** The DYNASTY page: + NEW DYNASTY, then the saves, most recently played first. */
  private toSlots(): void {
    useWorld(null);
    this.screen = 'slots';
    const sel = usedSlots().length ? 1 : 0;
    this.slotsView = { sel, top: 0, confirm: -1, loading: -1, mx: 0, my: 0 };
  }

  /** Load a slot's dynasty and open its hub. The save loads in the background; its row shows LOADING. */
  private openSlot(slot: number): void {
    if (!slot || this.slotsView.loading >= 0) return;
    this.slotsView.loading = slot;
    void Promise.all([loadSlot(slot), loadSlotWorld(slot), loadSlotWorldLib(slot)]).then(([s, world, lib]) => {
      this.slotsView.loading = -1;
      if (!s) return;
      // The dynasty's own world first: its teams, names and history (docs/WORLDFILE.md).
      useWorld(world);
      this.pinnedEdits = editCount();
      this.worldLib = lib;
      Object.assign(this.titleWorld, { slot, world });
      // A save from before the portal moved ahead of signing day opens on the portal.
      if (migrateOffseason(s)) saveSlot(slot, s);
      s.config.staffMeetings ??= true;
      this.season = s;
      this.slot = slot;
      this.toSeason();
    });
  }

  private updateSlots(input: Input): void {
    const v = this.slotsView;
    const m = input.mouse;
    v.mx = m.x;
    v.my = m.y;
    if (v.loading >= 0) return;
    const saves = usedSlots();
    const n = saves.length + 1;
    v.sel = Math.min(v.sel, n - 1);
    const shown = (slot: number) => saves.indexOf(slot) + 1 - v.top;
    if (v.confirm >= 0) {
      const k = shown(v.confirm);
      const c = slotConfirmRects(k);
      if (input.hit('Enter') || (m.pressed && inRect(m.x, m.y, c.yes))) {
        deleteSlot(v.confirm);
        if (this.titleWorld.slot === v.confirm) this.titleWorld.slot = 0;
        v.confirm = -1;
        v.sel = Math.min(v.sel, saves.length - 1);
      } else if (input.hit('Escape', 'Backspace') || m.pressed) v.confirm = -1;
      return;
    }
    if (input.hit('Escape', 'Backspace')) {
      this.toTitle();
      return;
    }
    const moved = input.hit('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown');
    if (input.hit('KeyW', 'ArrowUp')) v.sel = (v.sel + n - 1) % n;
    if (input.hit('KeyS', 'ArrowDown')) v.sel = (v.sel + 1) % n;
    // The wheel scrolls the list; the keys bring the picked row into view.
    if (m.wheel) v.top = Math.max(0, Math.min(n - SAVE_ROWS, v.top + Math.sign(m.wheel)));
    if (moved) v.top = Math.max(0, Math.min(v.top, v.sel), v.sel - SAVE_ROWS + 1);
    let go = input.hit('Enter', 'Space');
    if (m.pressed) {
      for (let k = 0; k < SAVE_ROWS; k++) {
        const i = v.top + k;
        if (i >= n || !inRect(m.x, m.y, slotRect(k))) continue;
        v.sel = i;
        if (i > 0 && inRect(m.x, m.y, slotDeleteRect(k))) {
          v.confirm = saves[i - 1];
          return;
        }
        go = true;
      }
    }
    if (input.hit('Delete') && v.sel > 0) {
      v.confirm = saves[v.sel - 1];
      return;
    }
    if (!go) return;
    if (v.sel > 0) this.openSlot(saves[v.sel - 1]);
    else {
      const slot = freeSlot();
      if (!slot) return;
      this.slot = slot;
      this.toPickWorld();
    }
  }

  /** A new dynasty's first step, CHOOSE A WORLD; skipped when the library has only the default world. */
  private toPickWorld(): void {
    const skip = !listWorlds().length;
    this.pickWorld = { sel: 0, top: 0, busy: false, skipped: skip };
    if (skip) {
      useWorld(null);
      this.toNewTeam();
    } else this.screen = 'newWorld';
  }

  private updatePickWorld(input: Input): void {
    const p = this.pickWorld;
    if (p.busy) return;
    const rows = worldRows(listWorlds());
    const n = rows.length;
    const m = input.mouse;
    if (input.hit('Escape', 'Backspace')) {
      this.toSlots();
      return;
    }
    if (input.hit('KeyW', 'ArrowUp')) p.sel = (p.sel + n - 1) % n;
    if (input.hit('KeyS', 'ArrowDown')) p.sel = (p.sel + 1) % n;
    let go = input.hit('Enter', 'Space');
    if (m.pressed) {
      for (let k = 0; k < PICK_ROWS; k++) {
        if (p.top + k >= n || !inRect(m.x, m.y, worldRowRect(k))) continue;
        go ||= p.sel === p.top + k;
        p.sel = p.top + k;
      }
    }
    Object.assign(p, listScroll(p.sel, p.top, n, PICK_ROWS, m.wheel));
    if (!go) return;
    const id = rows[p.sel].id;
    p.busy = true;
    void (id ? loadWorld(id) : Promise.resolve(null)).then((w) => {
      p.busy = false;
      // A world that no longer reads stays out; the default stands in.
      useWorld(w);
      this.toNewTeam();
    });
  }

  private toNewTeam(): void {
    this.newTeamIdx = this.userIdx;
    this.screen = 'newTeam';
  }

  /** Choosing the new dynasty's school: A/D within the conference, W/S the conference. */
  private updateNewTeam(input: Input): void {
    const m = input.mouse;
    if (input.hit('Escape', 'Backspace')) {
      if (this.pickWorld.skipped) this.toSlots();
      else this.screen = 'newWorld';
      return;
    }
    if (input.hit('KeyA', 'ArrowLeft')) this.newTeamIdx = this.stepTeam(this.newTeamIdx, -1, -1);
    if (input.hit('KeyD', 'ArrowRight')) this.newTeamIdx = this.stepTeam(this.newTeamIdx, 1, -1);
    if (input.hit('KeyW', 'ArrowUp')) this.newTeamIdx = this.stepConference(this.newTeamIdx, -1, -1);
    if (input.hit('KeyS', 'ArrowDown')) this.newTeamIdx = this.stepConference(this.newTeamIdx, 1, -1);
    let next = input.hit('Enter', 'Space');
    if (m.pressed) {
      const d = m.x < VIEW_W / 2 ? -1 : 1;
      if (m.y >= PANEL_TEAM_Y[0] && m.y < PANEL_TEAM_Y[1]) this.newTeamIdx = this.stepTeam(this.newTeamIdx, d, -1);
      else if (m.y >= PANEL_CONF_Y[0] && m.y < PANEL_CONF_Y[1]) this.newTeamIdx = this.stepConference(this.newTeamIdx, d, -1);
      else if (inRect(m.x, m.y, GO_BTN)) next = true;
    }
    if (!next) return;
    this.settingIdx = SETTINGS.map((r) => r.start);
    this.settingSel = 0;
    this.settingScroll = 0;
    this.settingNote = null;
    this.screen = 'newSettings';
  }

  /**
   * `hub`: a started dynasty, where the settings fixed at the start can't change. CPU DRIVES' help says it caps
   * PLAY DEFENSE, and PLAY DEFENSE's says how far CPU DRIVES lets it go (dim when it can't be on at all).
   */
  private settingRows(hub = false): SettingRow[] {
    const cap = liveDefCap(WATCH_LEVELS[this.settingIdx[DRIVES_ROW]]);
    return SETTINGS.map((r, i) => {
      let help = hub && r.newOnly ? 'SET WHEN THE DYNASTY STARTED: IT CAN\'T CHANGE NOW' : r.help;
      let dim = false;
      if (i === DRIVES_ROW) help += '\nPLAY DEFENSE CAN\'T GO HIGHER THAN THIS';
      if (i === LIVE_ROW) {
        if (cap === 'off') {
          help += '\nNEEDS CPU DRIVES ABOVE SUMMARY: A SNAP YOU PLAY IS A SNAP SHOWN';
          dim = true;
        } else if (cap === 'key') help += '\nEVERY SNAP NEEDS CPU DRIVES ON EVERY SNAP';
      }
      return { section: r.section, label: r.label, value: r.options[this.settingIdx[i]], help, dim };
    });
  }

  /**
   * W/S, A/D, the wheel and clicks on a dynasty settings page (new or the hub's). `changed` is told each row
   * changed (and PLAY DEFENSE when CPU DRIVES pulled it down). The list scrolls to keep the picked row in view.
   */
  private settingsInput(input: Input, hub: boolean, changed: (row: number) => void): void {
    const m = input.mouse;
    const n = SETTINGS.length;
    const rows = this.settingRows(hub);
    const sel0 = this.settingSel;
    let follow = false;
    if (input.hit('KeyW', 'ArrowUp')) {
      this.settingSel = (this.settingSel + n - 1) % n;
      follow = true;
    }
    if (input.hit('KeyS', 'ArrowDown')) {
      this.settingSel = (this.settingSel + 1) % n;
      follow = true;
    }
    const change = (row: number, d: number) => {
      if (hub && SETTINGS[row].newOnly) return;
      const k = SETTINGS[row].options.length;
      this.settingIdx[row] = (this.settingIdx[row] + d + k) % k;
      const before = this.settingIdx[LIVE_ROW];
      this.fitLiveDef(row, d);
      changed(row);
      if (row !== LIVE_ROW && this.settingIdx[LIVE_ROW] !== before) {
        changed(LIVE_ROW);
        this.settingNote = { text: `PLAY DEFENSE LOWERED TO ${SETTINGS[LIVE_ROW].options[this.settingIdx[LIVE_ROW]]}`, until: performance.now() + 2500 };
      }
    };
    if (input.hit('KeyA', 'ArrowLeft')) change(this.settingSel, -1);
    if (input.hit('KeyD', 'ArrowRight')) change(this.settingSel, 1);
    if (m.wheel) this.settingScroll = Math.max(0, Math.min(settingMaxScroll(rows), this.settingScroll + m.wheel * 17));
    if (m.pressed && inSettingView(m.x, m.y)) {
      for (let i = 0; i < n; i++) {
        const r = settingRowRect(rows, i, this.settingScroll);
        if (!r || !inRect(m.x, m.y, r)) continue;
        // A click picks the card (its help shows); only the arrows of the picked card change it.
        const picked = this.settingSel === i;
        this.settingSel = i;
        follow = true;
        if (!picked) continue;
        const a = settingArrows(r);
        if (inRect(m.x, m.y, a.prev)) change(i, -1);
        else if (inRect(m.x, m.y, a.next)) change(i, 1);
      }
    }
    if (follow) this.settingScroll = settingScrollTo(rows, this.settingSel, this.settingScroll);
    // The note is about the row it was made on.
    if (this.settingSel !== sel0) this.settingNote = null;
  }

  /** The note under the settings' help, while it lasts. */
  private settingNoteText(): string {
    const n = this.settingNote;
    return n && performance.now() < n.until ? n.text : '';
  }

  /** The new dynasty's settings: W/S or a click picks a row, A/D or the picked row's arrows change it; Enter starts the dynasty. */
  private updateNewSettings(input: Input): void {
    const m = input.mouse;
    if (input.hit('Escape', 'Backspace')) {
      this.screen = 'newTeam';
      return;
    }
    this.settingsInput(input, false, () => {});
    const start = input.hit('Enter', 'Space') || (m.pressed && inRect(m.x, m.y, GO_BTN));
    if (!start) return;
    const config: SeasonConfig = { ...defaultConfig(TEAMS[this.newTeamIdx].id), length: 'open', staffMeetings: true };
    SETTINGS.forEach((r, i) => r.apply(config, this.settingIdx[i]));
    this.userIdx = this.newTeamIdx;
    this.season = newSeason(config, (Math.random() * 2 ** 31) >>> 0);
    pinSlotWorld(this.slot, activeWorld());
    this.pinnedEdits = editCount();
    this.worldLib = null;
    Object.assign(this.titleWorld, { slot: this.slot, world: activeWorld() });
    this.save();
    this.toSeason();
  }

  /** Save the dynasty in progress to its slot (and its world, if the league was edited or realigned since). */
  private save(): void {
    if (!this.season || !this.slot) return;
    this.syncWorld();
    saveSlot(this.slot, this.season);
  }

  /**
   * The world in place, changed by EDIT THE LEAGUE or a realignment as the season turned, goes with the
   * dynasty's slot and into the library as the dynasty's own world (created once, then updated).
   */
  private syncWorld(): void {
    const w = activeWorld();
    if (!this.slot || editCount() === this.pinnedEdits) return;
    this.pinnedEdits = editCount();
    pinSlotWorld(this.slot, w);
    if (this.titleWorld.slot === this.slot) this.titleWorld.world = w;
    if (!w) return;
    const lib = this.worldLib && listWorlds().some((e) => e.id === this.worldLib) ? this.worldLib : undefined;
    const e = installWorld(w, undefined, lib);
    this.worldLib = e.id;
    setSlotWorldLib(this.slot, e.id);
  }

  // ------------------------------------------------------------ EDIT THE LEAGUE

  /** The league editor, on `team`'s row; Esc goes back to where it opened. */
  private toLeague(team: string): void {
    const s = this.season!;
    this.leagueBack = this.screen;
    this.leagueView = newLeagueView(editRows(s.realign), leagueConfs(), team, realignYear(s), activeWorld()?.name ?? 'DEFAULT WORLD');
    this.screen = 'league';
  }

  private updateLeagueEdit(input: Input): void {
    const v = this.leagueView!;
    const act = updateLeague(v, input);
    if (act === 'back') {
      this.screen = this.leagueBack;
      this.leagueView = undefined;
    } else if (act === 'save') this.saveLeague();
  }

  /**
   * SAVE: names, abbreviations and colors go in place now, in the dynasty's own world (named the first
   * time); conference moves wait for the next season (season/realign.ts); both make news.
   */
  private saveLeague(): void {
    const s = this.season!;
    const v = this.leagueView!;
    if (leagueRules(v.rows, v.confs).errors.length) return;
    const edits: Record<string, TeamEdit> = {};
    for (const [id, e] of Object.entries(editsBetween(v.was, v.rows))) {
      const { conference: _c, ...rest } = e;
      if (Object.keys(rest).length) edits[id] = rest;
    }
    // The first edit makes the dynasty's own world; after that the name stays.
    const meta = this.worldLib ? undefined : { name: editedName(activeWorld(), teamById(s.config.userTeamId).school), description: 'EDITED IN A DYNASTY' };
    const errs = applyEdits(edits, meta, confRenames(v.confsWas, v.confs));
    if (errs.length) {
      v.note = errs[0];
      return;
    }
    const n = announceEdits(s, v.was, v.rows, v.confsWas, v.confs);
    this.save();
    resetLeagueView(v, editRows(s.realign), leagueConfs());
    v.world = activeWorld()?.name ?? v.world;
    const parts = [
      n.renames && `${n.renames} CONFERENCE${n.renames === 1 ? '' : 'S'} RENAMED`,
      n.rebrands && `${n.rebrands} REBRAND${n.rebrands === 1 ? '' : 'S'} NOW`,
      n.moves && `${n.moves} CONFERENCE MOVE${n.moves === 1 ? '' : 'S'} IN ${v.year}`,
    ].filter(Boolean);
    v.note = `SAVED${parts.length ? `: ${parts.join(', ')}` : ''}. ON WORLDS: ${v.world.toUpperCase()}`;
  }

  /** Next or previous team in the same conference, skipping `other` (the team on the other side). */
  private stepTeam(i: number, d: number, other: number): number {
    const conf = TEAMS[i].conference;
    const list = TEAMS.map((_, j) => j).filter((j) => TEAMS[j].conference === conf && (j === i || j !== other));
    const at = list.indexOf(i);
    return list[(at + d + list.length) % list.length];
  }

  /** First team of the next or previous conference, skipping `other`. */
  private stepConference(i: number, d: number, other: number): number {
    const n = CONFERENCES.length;
    let c = CONFERENCES.indexOf(TEAMS[i].conference);
    for (let k = 0; k < n; k++) {
      c = (c + d + n) % n;
      const j = TEAMS.findIndex((t, jj) => t.conference === CONFERENCES[c] && jj !== other);
      if (j >= 0) return j;
    }
    return i;
  }

  private updateRoster(input: Input): void {
    const n = rosterPages(buildSquad(TEAMS[this.rosterIdx]));
    if (input.hit('KeyA', 'ArrowLeft')) this.rosterPage = (this.rosterPage + n - 1) % n;
    if (input.hit('KeyD', 'ArrowRight') || input.mouse.pressed) this.rosterPage = (this.rosterPage + 1) % n;
    if (input.hit('Escape', 'Enter', 'Backspace')) this.screen = 'exhibition';
  }

  /** Put two teams on the field: squads, rosters, crowd, and how the key plays show them. */
  private setupField(user: Team, cpu: Team, squads?: { user: Squad; cpu: Squad }, homeId = this.seasonGame?.home ?? user.id): void {
    this.user = user;
    this.cpu = cpu;
    this.baseUserSquad = squads?.user ?? buildSquad(user);
    this.userSquad = this.baseUserSquad;
    this.lineup = lineupOf(this.baseUserSquad);
    this.huddleLineup = this.lineup;
    this.outForGame = new Set();
    this.subs = null;
    this.subNote = null;
    this.subHold = false;
    this.cpuSquad = squads?.cpu ?? buildSquad(cpu);
    this.userRoster = onField(this.userSquad);
    this.cpuRoster = onField(this.cpuSquad);
    this.crowd = makeCrowd(this.user, this.cpu);
    this.crowdKey = '';
    const s = this.season;
    const own = this.seasonGame && s && !s.config.delegate.gamePlan ? s.teamState[user.id]?.plan : undefined;
    // A season game's home team wears the home kit on every snap and replay; in an exhibition, the user's team.
    this.homeId = homeId;
    const userHome = this.homeId === user.id;
    this.showCtx = {
      user, cpu, userSide: { team: user, roster: this.userRoster, home: userHome, dc: this.dcOf(user) }, cpuSide: { team: cpu, roster: this.cpuRoster, home: !userHome, dc: this.dcOf(cpu) },
      userPass: (own ?? autoGamePlan(this.userSquad, this.cpuSquad, this.ocOf(this.user))).passShare, cpuPass: autoGamePlan(this.cpuSquad, this.userSquad, this.ocOf(this.cpu)).passShare,
      userOc: { book: ocBook(this.ocOf(user)), style: ocStyle(this.ocOf(user)) }, cpuOc: { book: ocBook(this.ocOf(cpu)), style: ocStyle(this.ocOf(cpu)) },
    };
  }

  /** Kick off a game on the field; a season game can be simulated up to quarter `from` first (PLAY GAME's choices). */
  private startGame(user: Team = TEAMS[this.userIdx], cpu: Team = TEAMS[this.cpuIdx], squads?: { user: Squad; cpu: Squad }, from = 1): void {
    this.setupField(user, cpu, squads);
    this.notices = [];
    this.watchOnly = false;
    this.ot = null;
    this.score = { user: 0, cpu: 0 };
    // A dynasty's games use its own quarter length; exhibitions use the picker's.
    this.clock = newClock(this.seasonGame ? this.season?.config.quarter ?? DEFAULT_QUARTER : QUARTER_OPTIONS[this.qIdx]);
    this.tempo = 'normal';
    this.autoHurryQ = 0;
    this.to = { user: TIMEOUTS.perHalf, cpu: TIMEOUTS.perHalf };
    this.tosLog = [];
    this.timeout = null;
    this.drive = this.freshDrive(25);
    this.wind = newWind(this.rng);
    this.windQuarter = 1;
    this.kickSketch.clear();
    this.onsides = 0;
    this.kickoffLine = KICKOFF_LINE;
    this.tab = 0;
    this.liveDrives = this.seasonGame ? [{ off: user.id, plays: [] }] : null;
    // The box score is built as the game goes (exhibitions keep none). Its casting stream is its own.
    this.liveBox = this.seasonGame
      ? newLiveBox({ id: user.id, on: starters(this.userSquad) }, { id: cpu.id, on: starters(this.cpuSquad) }, mulberry32((Math.random() * 2 ** 31) >>> 0), {
        home: this.seasonGame.home, away: this.seasonGame.away,
      })
      : null;
    this.tapes.clear();
    this.tapeRec = null;
    this.lastSnap = null;
    const s = this.season;
    this.book = ocBook(this.ocOf(user));
    const dc = this.dcOf(cpu);
    const qbSpd = this.userRoster.QB?.r.spd ?? 70;
    this.brain = newBrain({
      iq: this.seasonGame && s ? s.config.defIq ?? 'NORMAL' : this.exhibitionIq,
      adjust: dcAdjust(dc), scout: dc.r.scout, qbMobility: Math.max(0, Math.min(1, (qbSpd - 70) / 20)), seed: (this.rng() * 2 ** 31) >>> 0,
      smarts: teamSmarts(DEF_SLOTS.map((sl) => this.cpuRoster[sl]?.r.prc ?? 60)),
      // What he knows before kickoff: the user's OC's book and style (public), and the user's roster.
      book: this.book, style: ocStyle(this.ocOf(user)), roster: rosterRead(this.userRoster),
      film: this.seasonGame && s ? s.teamState[user.id]?.film : undefined,
    });
    this.setupEngine();
    this.dcNote = null;
    if (from > 1 && this.seasonGame) this.simAhead(from);
    else {
      // The opening kickoff: the CPU kicks to the user (who kicks off the second half).
      this.pendingCpuKick = { unit: 'kickoff', yard: KICKOFF_FROM };
      this.startCpuKick();
    }
  }

  /** The key-play level for the CPU's drives in this game, or for simulated stretches. */
  private keyLevel(kind: 'sim' | 'defense'): KeyLevel {
    if (this.seasonGame || (this.watchOnly && this.watchGame)) return keyLevels(this.season?.config)[kind];
    // An exhibition: its DRIVES setting for both (a simulated exhibition is watched at it).
    return this.exhibitionKeys;
  }

  /**
   * Queue key plays to show, each on the field in its own notice: a snap the engine played (`watch`) as
   * its tape, with the call over it.
   */
  private queueShows(picks: KeyPlay[], watch?: SnapWatch): void {
    for (const k of picks) {
      const s = watch?.get(k.play);
      const opts = s?.tape ? { tape: s.tape, ...(isEngineSnap(s) ? { note: this.snapNote(s, k.drive.off === this.user.id) } : {}) } : {};
      this.notify({ title: '', sub: '', extra: '', show: keyShow(k, this.showCtx!, (Math.random() * 2 ** 31) >>> 0, opts) });
    }
  }

  /** The two sides of this game for the engine (`engineGame`, `enginePart`): the season's staffs and settings, or an exhibition's. */
  private engineTeams(): { user: EngineTeamIn; cpu: EngineTeamIn } {
    const s = this.season;
    const g = this.seasonGame;
    if (g && s) {
      const own = !s.config.delegate.gamePlan ? s.teamState[this.user.id]?.plan : undefined;
      const plan = own ?? autoGamePlan(this.userSquad, this.cpuSquad, this.ocOf(this.user));
      return {
        user: engineTeam(s, this.user.id, this.userSquad, plan),
        cpu: engineTeam(s, this.cpu.id, this.cpuSquad, autoGamePlan(this.cpuSquad, this.userSquad, this.ocOf(this.cpu))),
      };
    }
    const team = (t: Team, squad: Squad, opp: Squad): EngineTeamIn => {
      const st = buildStaff(t);
      return { squad, oc: st.OC, dc: st.DC, passShare: autoGamePlan(squad, opp, st.OC).passShare };
    };
    return { user: team(this.user, this.userSquad, this.cpuSquad), cpu: { ...team(this.cpu, this.cpuSquad, this.userSquad), iq: this.exhibitionIq } };
  }

  /**
   * Simulate the season game's first quarters through the engine (`enginePart`, on this game's clock)
   * until quarter `from`, show their key plays (on tape), and hand the field the score, the clock and the ball.
   */
  private simAhead(from: number): void {
    const g = this.seasonGame!;
    const story = newStory(g.home, g.away);
    // Through the engine, both sides; the user's DC, the CPU's DC and OC go on learning into the live part.
    const teams = this.engineTeams();
    const watch: SnapWatch = new Map();
    const r = enginePart(
      { ...teams.user, dcBrain: this.userDc }, { ...teams.cpu, dcBrain: this.brain, ocBrain: this.cpuOc }, g.home === this.user.id, this.clock.qSecs / 60, from, this.rng,
      { drives: this.liveDrives ?? undefined, story, watch, record: this.keyLevel('sim') !== 'off' },
    );
    // The simulated quarters' stats carry into the live box score.
    if (this.liveBox) {
      const uh = g.home === this.user.id;
      this.liveBox = newLiveBox(this.liveBox.user, this.liveBox.cpu, this.liveBox.user.cast, {
        home: g.home, away: g.away, story: r.story,
        from: { user: uh ? r.box.home : r.box.away, cpu: uh ? r.box.away : r.box.home, players: r.box.players },
      });
      for (const [p, a] of r.against) this.liveBox.against.set(p, a);
    }
    this.score = { user: r.user, cpu: r.cpu };
    this.clock.quarter = r.quarter;
    this.clock.time = r.time;
    // The half's timeouts the simulated stretch left (halftime refills them).
    this.to = { ...r.timeouts };
    this.tosLog = [...r.tos];
    adminStop(this.clock);
    this.queueShows(pickGame(story, this.keyLevel('sim')), watch);
    const to = ['', '', 'THE 2ND QUARTER', 'HALFTIME', 'THE 4TH QUARTER'][from];
    const summary = (extra: string) => this.notify({ title: `SIMULATED TO ${to}`, sub: this.scoreLine(), extra, color: '#9ad7ff' });
    switch (r.next.kind) {
      case 'user':
        this.drive = this.freshDrive(r.next.start);
        summary(`${r.next.mid ? 'Your drive goes on' : 'Your ball'} at the ${fieldLabel(this.drive.los)}  ${clockText(this.clock)}`);
        this.showNotices('call');
        return;
      case 'userKickoff':
        summary(`You kick off  ${clockText(this.clock)}`);
        this.showNotices('kickoff');
        return;
      case 'cpu':
        summary(`${this.cpu.abbr} ${r.next.mid ? 'drive goes on' : 'ball'}  ${clockText(this.clock)}`);
        this.cpuDrive(r.next.start);
        return;
      case 'halftime':
        this.halftime();
        return;
      default:
        this.showNotices('final');
    }
  }

  /**
   * SIM GAME with key plays on: the week is simulated (and saved) first, so the result is in
   * whatever happens next, then the user's game is shown from its story, ending on the final.
   */
  private watchSim(game: SeasonGame): void {
    const s = this.season!;
    const u = s.config.userTeamId;
    const opp = game.home === u ? game.away : game.home;
    // The squads as they took the field, before the week's injuries and progression.
    const squads = { user: squadFor(s, u), cpu: squadFor(s, opp) };
    const story = newStory(game.home, game.away);
    const level = keyLevels(s.config).sim;
    const watch: SnapWatch = new Map();
    advanceWeek(s, undefined, undefined, story, { snaps: watch, record: level !== 'off' });
    this.save();
    this.seasonGame = null;
    this.watchGame = game.id;
    this.setupField(teamById(u), teamById(opp), squads, game.home);
    this.showSimmed(story, game.result!, game.home === u, level, watch);
  }

  /**
   * The exhibition's SIM GAME: the whole game through the engine (`engineGame`), both sides' staffs, then
   * watched at the DRIVES level (EVERY SNAP plays them all), ending on the final.
   */
  private simExhibition(): void {
    this.seasonGame = null;
    this.watchGame = null;
    const user = TEAMS[this.userIdx];
    this.setupField(user, TEAMS[this.cpuIdx]);
    const teams = this.engineTeams();
    const story = newStory(user.id, this.cpu.id);
    const watch: SnapWatch = new Map();
    const r = engineGame(teams.user, teams.cpu, this.rng, { story, watch, record: this.exhibitionKeys !== 'off' });
    this.showSimmed(story, r, true, this.exhibitionKeys, watch);
  }

  /** Show a simulated game's plays at `level` (`watch`: its snaps on tape), then its final. */
  private showSimmed(story: GameStory, r: GameResult, userHome: boolean, level: KeyLevel, watch: SnapWatch): void {
    const u = this.user.id;
    this.watchOnly = true;
    this.notices = [];
    this.score = { user: userHome ? r.home : r.away, cpu: userHome ? r.away : r.home };
    this.ot = null;
    this.clock = newClock(15);
    // The final's clock: the 4th quarter, or the overtime period it ended in.
    this.clock.quarter = 4 + r.ot;
    this.clock.time = 0;
    this.drive = this.freshDrive(25);
    this.play = null;
    this.kick = null;
    this.applied = null;
    this.callMode = 'normal';
    this.cam.follow(OWN_GOAL + 50, 0.5);
    const picks = pickGame(story, level);
    this.queueShows(picks.filter((k) => k.drive.half < 2), watch);
    const firstOt = story.drives.find((d) => d.half >= 2);
    if (firstOt) {
      // Tied after four: say so before the overtime's plays.
      const tied = firstOt.score[u] ?? 0;
      this.notices.push({
        title: 'OVERTIME', sub: `${this.user.abbr} ${tied}  -  ${this.cpu.abbr} ${tied}`, extra: 'Tied at the end of regulation',
        color: '#9ad7ff', clock: 'OT', score: { user: tied, cpu: tied },
      });
    }
    this.queueShows(picks.filter((k) => k.drive.half >= 2), watch);
    this.showNotices('final');
  }

  /** On a key play: play it, Space to skip it, Esc to skip the rest. The next one searches meanwhile. */
  private updateShows(dt: number, input: Input): void {
    if (input.hit('Escape', 'Backspace')) {
      while (this.notices[0]?.show) this.notices.shift();
      if (!this.notices.length) this.finishNotices();
      return;
    }
    if (input.hit('Space', 'Enter') || input.mouse.pressed) {
      this.nextNotice();
      return;
    }
    const next = this.notices[1]?.show;
    if (next) prefetchShow(next);
    if (updateShow(this.notices[0].show!, dt)) this.nextNotice();
  }

  // ------------------------------------------------------------ season hub

  private toSeason(): void {
    // A new season out of the offseason opens on its review, before the hub (render/reviewScreen.ts).
    if (this.season?.review && !this.season.review.seen) {
      this.toReview(false);
      return;
    }
    this.screen = 'season';
    this.seasonView = newSeasonView();
    // A week just played: its moments first (season/moments.ts). With the wrap off they're just marked seen.
    const s = this.season;
    if (s && (s.seenMoments ?? 0) < (s.moments?.length ?? 0)) {
      const list = unseenWrap(s);
      if (list.length) {
        this.openWrap(list, false);
        return;
      }
      markSeen(s);
      this.save();
    }
    // The week's redshirt requests come after its wrap (season/redshirts.ts), then the door (season/meetings.ts).
    this.nextDoor();
  }

  /** After a week's wrap: the redshirt requests, the staff's recruiting meeting, then the door; else the hub. */
  private nextDoor(): void {
    if (!this.maybeRedshirts() && !this.maybeStaffMeeting() && !this.maybeMeetings()) this.screen = 'season';
  }

  /** The week's redshirt requests, once a week on the way to the hub; after that they wait on HOME. */
  private maybeRedshirts(): boolean {
    const s = this.season;
    if (!s || !pendingAsks(s).length || this.redshirtsShown === `${s.year}:${s.week}`) return false;
    this.redshirtsShown = `${s.year}:${s.week}`;
    this.toRedshirts();
    return true;
  }

  private toRedshirts(): void {
    this.redshirtView = newRedshirtView();
    this.screen = 'redshirts';
  }

  /** Redshirt requests: a row (or its number) toggles GRANT/DENY; Enter or CONFIRM sends them, Esc leaves them on HOME. */
  private updateRedshirts(input: Input): void {
    const s = this.season!;
    const v = this.redshirtView;
    const { x, y, pressed } = input.mouse;
    v.mx = x;
    v.my = y;
    const asks = pendingAsks(s);
    if (!asks.length || input.hit('Escape', 'Backspace')) {
      this.nextDoor();
      return;
    }
    const send = (deny: Set<string>) => {
      answerRedshirts(s, deny);
      sfx('select');
      this.save();
      this.nextDoor();
    };
    if (input.hit('Enter', 'Space') || (pressed && inBox(CONFIRM_BTN, x, y))) return send(v.deny);
    const keys = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
    for (let i = 0; i < Math.min(asks.length, REDSHIRT_ROWS); i++) {
      if (!input.hit(keys[i]) && !(pressed && inBox(redshirtRowRect(i), x, y))) continue;
      const id = asks[i].id;
      if (v.deny.has(id)) v.deny.delete(id);
      else v.deny.add(id);
      sfx('nav');
    }
  }

  /** The week's door (season/meetings.ts), once a week on the way to the hub; after that it waits on HOME. */
  private maybeMeetings(): boolean {
    const s = this.season;
    if (!s || !pendingMeetings(s).length || this.meetingsShown === `${s.year}:${s.week}`) return false;
    this.meetingsShown = `${s.year}:${s.week}`;
    this.toMeetings();
    return true;
  }

  /**
   * The staff's recruiting meeting (docs/RECRUIT_PLAN.md), once on its own on the way to the hub or the
   * portal; `back` is where it returns.
   */
  private maybeStaffMeeting(back: () => void = () => this.nextDoor()): boolean {
    const m = this.season?.staffMtg;
    if (!m || this.staffMeetingShown === `${m.kind}:${m.year}`) return false;
    this.staffMeetingShown = `${m.kind}:${m.year}`;
    this.staffMeetingView = newStaffMeetingView();
    this.staffMeetingBack = back;
    this.recruitView.prow = 0;
    this.screen = 'staffMeeting';
    return true;
  }

  /**
   * The meeting: 1 takes the staff's priorities, 2 goes over the plan (its rows, Enter or DONE ends it),
   * 3 or Esc keeps the plan. Every answer closes the meeting; the plan stays open on RECRUIT: PLAN.
   */
  private updateStaffMeeting(input: Input): void {
    const s = this.season!;
    const v = this.staffMeetingView;
    const { x, y, pressed } = input.mouse;
    v.mx = x;
    v.my = y;
    const close = () => {
      delete s.staffMtg;
      // The summer waited on the spring meeting: it runs now, on the plan as it stands.
      if (s.recruiting?.summerDue) runSummer(s);
      this.save();
      sfx('select');
      this.staffMeetingBack();
    };
    if (v.page === 1) {
      if (input.hit('Escape', 'Backspace', 'Enter') || (pressed && inBox(MEETING_DONE_BTN, x, y))) return close();
      const note = this.planInput(input);
      if (note !== undefined) {
        v.note = note;
        this.save();
      }
      return;
    }
    if (input.hit('Escape', 'Backspace')) return close();
    let pick = -1;
    for (let i = 0; i < MEETING_ANSWER_BTNS.length; i++) if (input.hit(`Digit${i + 1}`) || (pressed && inBox(MEETING_ANSWER_BTNS[i], x, y))) pick = i;
    if (pick === 0) {
      setPlan(s, withSuggestions(s.teamState[s.config.userTeamId]?.rplan ?? DEFAULT_PLAN, suggest(s)));
      return close();
    }
    if (pick === 1) {
      v.page = 1;
      sfx('nav');
    }
    if (pick === 2) close();
  }

  private toMeetings(): void {
    this.meetingView = newMeetingView();
    this.screen = 'meetings';
  }

  /**
   * The door: one player at a time. An ask: 1 promise, 2 straight, 3 not now; a check-in: 1 stand by it,
   * 2 take it back. F hands the door to the staff (the players still waiting are heard, nothing promised).
   * Esc leaves them on HOME.
   */
  private updateMeetings(input: Input): void {
    const s = this.season!;
    const v = this.meetingView;
    const { x, y, pressed } = input.mouse;
    v.mx = x;
    v.my = y;
    const asks = pendingMeetings(s);
    if (input.hit('KeyF')) {
      s.config.delegate.meetings = true;
      delete s.teamState[s.config.userTeamId]?.mtg;
      this.save();
      this.screen = 'season';
      return;
    }
    if (!asks.length || input.hit('Escape', 'Backspace')) {
      this.screen = 'season';
      return;
    }
    const ask = asks[0];
    const n = meetingLabels(ask).length;
    let pick = -1;
    for (let i = 0; i < n; i++) if (input.hit(`Digit${i + 1}`) || (pressed && inBox(MEETING_BTNS[i], x, y))) pick = i;
    if (pick < 0) return;
    const ans: DoorAnswer = ask.check ? (pick === 0 ? 'keep' : 'release') : (['promise', 'straight', 'later'] as const)[pick];
    if (ans === 'promise') {
      const block = promiseBlock(s, ask.id, ask.kind);
      if (block) {
        v.note = block;
        sfx('nav');
        return;
      }
    }
    v.note = answerMeeting(s, ask, ans);
    sfx('select');
    this.save();
    if (!pendingMeetings(s).length) this.screen = 'season';
  }

  /**
   * Show moments one scene at a time: the Week Wrap, or a replay from HOME or STORYLINES. `back` is
   * where it returns (an offseason stage's reveal goes back to the offseason's screens).
   */
  openWrap(list: Moment[], replay: boolean, back?: () => void): void {
    if (!list.length) return;
    this.wrapView = newWrapView(list, replay);
    this.wrapBack = back;
    this.screen = 'wrap';
  }

  private closeWrap(): void {
    const s = this.season!;
    if (!this.wrapView?.replay) {
      markSeen(s);
      this.save();
    }
    this.wrapView = undefined;
    const back = this.wrapBack;
    this.wrapBack = undefined;
    if (back) back();
    else this.nextDoor();
  }

  /**
   * The wrap: a click or Space finishes the scene's animation, then moves on; Esc goes home. A decision
   * waits for 1 or 2 (or a click on a side); Esc leaves it for HOME.
   */
  private updateWrap(dt: number, input: Input): void {
    const v = this.wrapView;
    const s = this.season;
    if (!v || !s) {
      this.screen = 'season';
      return;
    }
    v.t += dt;
    v.mx = input.mouse.x;
    v.my = input.mouse.y;
    const m = v.list[v.i];
    if (!m || input.hit('Escape', 'Backspace')) {
      if (m) sfx('back');
      this.closeWrap();
      return;
    }
    const d = m.kind === 'decision' ? storyOf(s, m)?.decision : undefined;
    if (d && d.chosen === undefined) {
      const n = d.options.length;
      const call = d.act === 'call';
      const i = input.hit('Digit1') ? 0 : input.hit('Digit2') ? 1 : n > 2 && input.hit('Digit3') ? 2 : input.mouse.pressed ? decisionAt(input.mouse.x, input.mouse.y, n, call) : -1;
      if (i >= 0 && d.options[i]) {
        decide(s, m.arc!, d.options[i].id);
        sfx('jingleDecide');
        this.save();
        v.t = Math.max(v.t, sceneDur(m));
      }
      return;
    }
    if (input.hit('Space', 'Enter', 'ArrowRight', 'KeyD') || input.mouse.pressed) {
      if (v.t < sceneDur(m)) {
        v.t = sceneDur(m) + 0.01;
        sfx('nav');
      } else if (++v.i >= v.list.length) {
        sfx('select');
        this.closeWrap();
      } else {
        sfx('swipe');
        v.t = 0;
      }
    }
  }

  /**
   * The hub's story controls: on HOME, M replays the week's moments, Y opens STORYLINES and Enter (or
   * the gold card) takes a waiting decision; on STORYLINES, a click replays a storyline's moments.
   * True when it handled the input.
   */
  private updateStories(input: Input): boolean {
    const s = this.season!;
    const v = this.seasonView;
    const m = input.mouse;
    const at = (b: { x: number; y: number; w: number; h: number }) => m.pressed && inRect(m.x, m.y, b);
    if (v.nav === 'STORYLINES') {
      if (m.wheel) v.scroll = Math.max(0, Math.min(storiesMaxScroll(s), v.scroll + m.wheel));
      // A name on a row is a link; the rest of the row replays the storyline.
      const st = m.pressed && !linkAt(m.x, m.y) ? storyAt(s, v, m.x, m.y) : undefined;
      if (st) {
        const ms = (s.moments ?? []).filter((x) => x.arc === st.id);
        this.openWrap(ms, true);
        return true;
      }
    }
    if (v.nav !== 'HOME') return false;
    const week = lastWeekMoments(s);
    if ((input.hit('KeyM') || at(REPLAY_BTN)) && week.length) {
      this.openWrap(week, true);
      return true;
    }
    if ((input.hit('KeyY') || at(STORIES_BTN)) && s.stories?.length) {
      Object.assign(v, { nav: 'STORYLINES', scroll: 0 });
      return true;
    }
    const pend = pendingDecisions(s)[0];
    if (pend && (input.hit('Enter') || at(DECIDE_BTN))) {
      const d = (s.moments ?? []).filter((x) => x.kind === 'decision' && x.arc === pend.id).pop();
      if (d) this.openWrap([d], true);
      return !!d;
    }
    // Redshirt requests left for later share the decision's card (render/seasonScreen.ts), then the door.
    if (!pend && pendingAsks(s).length && (input.hit('Enter') || at(DECIDE_BTN))) {
      this.toRedshirts();
      return true;
    }
    if (!pend && pendingMeetings(s).length && (input.hit('Enter') || at(DECIDE_BTN))) {
      this.toMeetings();
      return true;
    }
    return false;
  }

  /** Dev builds: one moment of every kind from the user's roster, to look at (`window.game.momentGallery()`). */
  momentGallery(): void {
    if (this.season) this.openWrap(galleryMoments(this.season), true);
  }

  /** Open a sidebar page. */
  private openPage(item: NavItem): void {
    if (item.off) return;
    // A page is its own screen: coming back from it lands on HOME, never on a page's item.
    Object.assign(this.seasonView, { nav: 'HOME', sub: 0, scroll: 0 });
    if (item.page === 'team') this.toTeam();
    else if (item.page === 'playbook') this.toBook();
    else if (item.page === 'prep') this.toPrep();
    else if (item.page === 'staff') this.toProgram(this.season!.config.userTeamId, PROGRAM_TABS.indexOf('STAFF'));
    else if (item.page === 'recruit') this.toRecruit();
    else if (item.page === 'program') this.toProgram(this.season!.config.userTeamId);
    else if (item.page === 'office') this.toOffice();
    else if (item.page === 'settings') this.toSettings();
  }

  /**
   * The hub: W/S or a click picks a sidebar item (panels show at once, Enter opens a page), A/D or
   * the header arrows step the panel's week, conference or poll, the hotkeys open pages, Space or the
   * big button runs the week's action, X sims.
   */
  private updateSeason(input: Input): void {
    const s = this.season!;
    const v = this.seasonView;
    const m = input.mouse;
    v.mx = m.x;
    v.my = m.y;
    if (v.playMenu !== undefined) {
      this.updatePlayMenu(input);
      return;
    }
    if (input.hit('Escape', 'Backspace')) {
      if (v.nav === 'STORYLINES') Object.assign(v, { nav: 'HOME', scroll: 0 });
      else this.toTitle();
      return;
    }
    if (this.updateStories(input)) return;
    const items = navItems(s);
    // W/S step through the panels only (HOME, SCHEDULE, then AROUND THE FBS); pages open by click or hotkey.
    const live = items.filter((it) => !it.off && !it.page);
    const select = (id: string) => {
      if (id !== v.nav) Object.assign(v, { nav: id, sub: 0, scroll: 0 });
    };
    const at = Math.max(0, live.findIndex((it) => it.id === v.nav));
    if (input.hit('KeyW', 'ArrowUp')) select(live[(at + live.length - 1) % live.length].id);
    if (input.hit('KeyS', 'ArrowDown')) select(live[(at + 1) % live.length].id);
    // A/D or the arrows: the week (newest first, so "next" is a smaller step back), conference or poll.
    if (SUB_PANELS.has(v.nav)) {
      const d = (input.hit('KeyD', 'ArrowRight') || (m.pressed && inRect(m.x, m.y, SUB_NEXT)) ? 1 : 0)
        - (input.hit('KeyA', 'ArrowLeft') || (m.pressed && inRect(m.x, m.y, SUB_PREV)) ? 1 : 0);
      if (d) {
        v.sub += v.nav === 'SCORES' || v.nav === 'NEWS' ? -d : d;
        v.scroll = 0;
      }
    }
    if (v.nav === 'NEWS') {
      const step = m.wheel * 3 + (input.hit('KeyE') ? 3 : 0) - (input.hit('KeyQ') ? 3 : 0);
      if (step) v.scroll = Math.max(0, Math.min(newsMaxScroll(s, v.sub), v.scroll + step));
    }
    const hot: Record<string, string> = { KeyT: 'team', KeyP: 'playbook', KeyO: 'prep', KeyK: 'staff', KeyH: 'program', KeyR: 'recruit', KeyC: 'office', KeyG: 'settings' };
    for (const [key, id] of Object.entries(hot)) {
      const it = items.find((x) => x.id === id);
      if (it && !it.off && input.hit(key)) {
        this.openPage(it);
        return;
      }
    }
    if (m.pressed) {
      const it = navAt(s, m.x, m.y);
      if (it && !it.off) {
        if (it.page) this.openPage(it);
        else select(it.id);
        return;
      }
      const link = linkAt(m.x, m.y);
      if (link) {
        this.followLink(link);
        return;
      }
    }
    const game = userGameThisWeek(s);
    const sim = input.hit('KeyX') || (!!game && m.pressed && inRect(m.x, m.y, SIM_BTN));
    const act = input.hit('Space') || (m.pressed && inRect(m.x, m.y, PRIMARY_BTN));
    if ((!act && !sim) || primaryAction(s).off) return;
    if (s.phase === 'offseason') {
      this.toOffseason();
      return;
    }
    if (seasonOver(s)) {
      // An open-ended season goes into its offseason, starting with the coaching carousel.
      if (s.config.length !== 'open') return;
      startOffseason(s);
      this.save();
      this.toOffseason();
      return;
    }
    if (game && !sim) {
      // Choose how much of it to play first.
      v.playMenu = 0;
      return;
    }
    if (game && keyLevels(s.config).sim !== 'off') {
      this.watchSim(game);
      return;
    }
    advanceWeek(s);
    this.save();
    this.toSeason();
  }

  /**
   * PLAY GAME's choices: the whole game, or simulate to the 2nd quarter, halftime or the 4th and
   * take over there. 1-4, W/S and Enter, or a click; K (or its line) cycles the simulated
   * stretch's key plays; Esc closes it.
   */
  private updatePlayMenu(input: Input): void {
    const s = this.season!;
    const v = this.seasonView;
    const m = input.mouse;
    const n = PLAY_FROM.length;
    if (input.hit('Escape', 'Backspace')) {
      v.playMenu = undefined;
      return;
    }
    if (input.hit('KeyW', 'ArrowUp')) v.playMenu = (v.playMenu! + n - 1) % n;
    if (input.hit('KeyS', 'ArrowDown')) v.playMenu = (v.playMenu! + 1) % n;
    if (input.hit('KeyK') || (m.pressed && inRect(m.x, m.y, PLAY_KEYS_BTN))) {
      const lv = keyLevels(s.config).sim;
      s.config.keyPlays = { ...s.config.keyPlays, sim: WATCH_LEVELS[(WATCH_LEVELS.indexOf(lv) + 1) % WATCH_LEVELS.length] };
      this.save();
      return;
    }
    let pick = -1;
    ['Digit1', 'Digit2', 'Digit3', 'Digit4'].forEach((k, i) => {
      if (input.hit(k)) pick = i;
    });
    if (input.hit('Enter', 'Space')) pick = v.playMenu!;
    if (m.pressed) {
      const i = PLAY_FROM.findIndex((_, j) => inRect(m.x, m.y, playMenuRect(j)));
      if (i >= 0) pick = i;
    }
    const game = userGameThisWeek(s);
    if (pick < 0 || !game) return;
    v.playMenu = undefined;
    // Play it on the field; the final screen writes the result back.
    const u = s.config.userTeamId;
    const opp = game.home === u ? game.away : game.home;
    this.seasonGame = game;
    this.startGame(teamById(u), teamById(opp), { user: squadFor(s, u), cpu: squadFor(s, opp) }, PLAY_FROM[pick]);
  }

  // ------------------------------------------------------------ dynasty settings

  /**
   * Keep PLAY DEFENSE at or under CPU DRIVES after a row changed by `d`: stepping PLAY DEFENSE past the cap
   * skips on to the next option it allows (wrapping to OFF), and lowering CPU DRIVES pulls it down.
   */
  private fitLiveDef(row: number, d: number): void {
    const idx = this.settingIdx;
    const cap = LIVE_DEF.indexOf(liveDefCap(WATCH_LEVELS[idx[DRIVES_ROW]]));
    const k = LIVE_DEF.length;
    if (row === LIVE_ROW) while (idx[LIVE_ROW] > cap) idx[LIVE_ROW] = (idx[LIVE_ROW] + (d || 1) + k) % k;
    else idx[LIVE_ROW] = Math.min(idx[LIVE_ROW], cap);
  }

  private toSettings(): void {
    const c = this.season!.config;
    this.settingIdx = SETTINGS.map((r) => Math.max(0, r.read(c)));
    this.fitLiveDef(DRIVES_ROW, 0);
    this.settingSel = 0;
    this.settingScroll = 0;
    this.settingNote = null;
    this.screen = 'settings';
  }

  /** The hub's SETTINGS page: the new-dynasty rows, each change applied and saved at once. Enter or Esc goes back. */
  private updateDynastySettings(input: Input): void {
    const m = input.mouse;
    const c = this.season!.config;
    if (input.hit('Escape', 'Backspace', 'Enter', 'Space') || (m.pressed && inRect(m.x, m.y, GO_BTN))) {
      this.screen = 'season';
      return;
    }
    if (input.hit('KeyV')) {
      this.toAudio('settings');
      return;
    }
    if (input.hit('KeyL') || (m.pressed && inRect(m.x, m.y, LEAGUE_BTN))) {
      this.toLeague(this.season!.config.userTeamId);
      return;
    }
    let dirty = false;
    this.settingsInput(input, true, (row) => {
      SETTINGS[row].apply(c, this.settingIdx[row]);
      dirty = true;
    });
    if (dirty) this.save();
  }

  // ------------------------------------------------------------ team page

  /** The roster, on a player's card if one is given. */
  private toTeam(id?: string): void {
    this.screen = 'team';
    this.teamView = { pos: 0, sel: 0, drag: null, mx: 0, my: 0 };
    const s = this.season!;
    const squad = squadFor(s, s.config.userTeamId);
    const a = id ? squad.athletes.find((x) => x.id === id) : undefined;
    if (!a) return;
    this.teamView.pos = POSITIONS.indexOf(a.pos);
    this.teamView.sel = Math.max(0, depthView(squad, a.pos).rows.findIndex((x) => x.id === id));
  }

  private setTeamPos(i: number): void {
    Object.assign(this.teamView, { pos: i, sel: 0, drag: null });
  }

  /** G or the header toggle: take the depth chart from the staff (starting from theirs), or hand it back. */
  private toggleStaffDepth(): void {
    const s = this.season!;
    if (s.config.delegate.depthChart) setUserDepth(s, { ...squadFor(s, s.config.userTeamId).depth });
    else useStaffDepth(s);
    this.save();
  }

  /** Depth chart and player cards: click a tab for its card, drag it to a new spot to reorder. */
  private updateTeam(input: Input): void {
    const s = this.season!;
    const v = this.teamView;
    const { x, y } = input.mouse;
    v.mx = x;
    v.my = y;
    if (input.hit('Escape', 'Backspace', 'KeyT')) {
      this.screen = 'season';
      return;
    }
    const n = POSITIONS.length;
    if (input.hit('KeyA', 'ArrowLeft')) this.setTeamPos((v.pos + n - 1) % n);
    if (input.hit('KeyD', 'ArrowRight')) this.setTeamPos((v.pos + 1) % n);
    if (input.hit('KeyG')) this.toggleStaffDepth();
    if (s.review && (input.hit('KeyO') || (input.mouse.pressed && inBox(REVIEW_BTN, x, y)))) {
      this.toReview(true);
      return;
    }
    const squad = squadFor(s, s.config.userTeamId);
    const pos = POSITIONS[v.pos];
    const view = depthView(squad, pos);
    if (input.hit('KeyC') && view.rows.length) {
      this.toRegistry(view.rows[Math.min(v.sel, view.rows.length - 1)].id);
      return;
    }
    const rows = view.rows.length;
    if (input.hit('KeyW', 'ArrowUp')) v.sel = (v.sel + rows - 1) % rows;
    if (input.hit('KeyS', 'ArrowDown')) v.sel = (v.sel + 1) % rows;
    if (input.mouse.pressed) {
      const tab = tabAt(x, y);
      const row = rowAt(x, y, view);
      const link = linkAt(x, y);
      if (link?.kind === 'player') {
        // The name on the card: his page in the registry.
        this.toRegistry(link.id);
        return;
      }
      if (tab >= 0) this.setTeamPos(tab);
      else if (inBox(DEPTH_BTN, x, y)) this.toggleStaffDepth();
      else if (row >= 0) v.drag = { from: row, y0: y, moved: false };
    }
    if (!v.drag) return;
    if (input.mouse.down) {
      // The injured can be selected but not dragged: they're off the depth chart until they heal.
      if (Math.abs(y - v.drag.y0) > 4 && v.drag.from < view.avail) v.drag.moved = true;
      return;
    }
    // Released: a click selects; a drag drops the tab into its new spot.
    const d = v.drag;
    v.drag = null;
    if (!d.moved) {
      v.sel = d.from;
      return;
    }
    const to = dropIndex(y, d.from, view.avail);
    v.sel = to;
    if (to === d.from) return;
    const [from, at] = fullMove(view, d.from, to);
    setUserDepth(s, reorderPosition(squad, pos, from, at));
    this.save();
  }

  // ------------------------------------------------------------ the coach's office

  private toOffice(): void {
    const s = this.season!;
    this.officeView = { tab: 0, scroll: 0, mx: 0, my: 0, moved: newRoom(s) };
    this.screen = 'office';
  }

  /** Leaving the office: what was new has been seen. */
  private leaveOffice(): void {
    const s = this.season!;
    if (!this.officeView.show) {
      seeOffice(s);
      this.save();
    }
    this.screen = 'season';
  }

  /** The office: Tab or the tabs switch OFFICE and LIST, a clicked item from this season opens its game, Esc goes back. In dev, Y toggles the showroom, [ ] step its room and L its items' level (top, mixed, then 1 up). */
  private updateOffice(input: Input): void {
    const s = this.season!;
    const v = this.officeView;
    const { x, y } = input.mouse;
    v.mx = x;
    v.my = y;
    if (input.hit('Escape', 'Backspace', 'KeyC')) {
      this.leaveOffice();
      return;
    }
    if (input.hit('Tab')) Object.assign(v, { tab: (v.tab + 1) % OFFICE_TABS.length, scroll: 0 });
    if (import.meta.env.DEV) {
      if (input.hit('KeyY')) v.show = v.show ? undefined : { items: sampleOffice(s), tier: ROOMS.length - 1, level: Infinity };
      if (v.show && input.hit('KeyL')) {
        const lv = v.show.level === Infinity ? -1 : v.show.level === -1 ? 1 : v.show.level >= 7 ? Infinity : v.show.level + 1;
        Object.assign(v.show, { level: lv, items: sampleOffice(s, lv) });
      }
      if (v.show && input.hit('BracketLeft')) v.show.tier = Math.max(0, v.show.tier - 1);
      if (v.show && input.hit('BracketRight')) v.show.tier = Math.min(ROOMS.length - 1, v.show.tier + 1);
    }
    if (input.mouse.pressed) {
      const tab = officeTabAt(x, y);
      if (tab >= 0) {
        Object.assign(v, { tab, scroll: 0 });
        return;
      }
      const link = linkAt(x, y);
      if (link) {
        this.followLink(link);
        return;
      }
    }
    if (v.tab === 1) {
      const step = input.mouse.wheel + (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0);
      if (step) v.scroll = Math.max(0, Math.min(officeScrollMax(), v.scroll + step));
    }
  }

  /**
   * Dev: `n` open seasons and their offseasons simmed (staff on every side), then the user's ALUMNI page,
   * from the console (`game.devAlumni(4)`). Not saved.
   */
  devAlumni(n = 3): void {
    const cfg = { ...defaultConfig(TEAMS[this.userIdx].id), length: 'open' as const, delegate: { depthChart: true, gamePlan: true } };
    let s = newSeason(cfg, 1);
    for (let i = 0; i < n; i++) {
      simSeason(s);
      s = simOffseason(s);
    }
    this.season = s;
    this.slot = 0;
    this.programBack = [{ screen: 'season' }];
    this.screen = 'season';
    this.toProgram(s.config.userTeamId, PROGRAM_TABS.indexOf('ALUMNI'));
  }

  /**
   * Dev: the coaching carousel for `team` after `n` simmed seasons (seed `seed`), from the console
   * (`game.devCarousel('kansas', 5)`), with any CALLS FOR YOUR STAFF. Not saved.
   */
  devCarousel(team = TEAMS[this.userIdx].id, seed = 1, n = 1): void {
    const cfg = { ...defaultConfig(team), length: 'open' as const, delegate: { depthChart: true, gamePlan: true } };
    let s = newSeason(cfg, seed);
    for (let i = 0; i < n; i++) {
      simSeason(s);
      if (i < n - 1) s = simOffseason(s);
    }
    startOffseason(s);
    this.season = s;
    this.slot = 0;
    this.toOffseason();
  }

  /**
   * Dev: the user's player `id` (or his best box-score starter) gains national attention now, from the
   * console (`game.devAttention()`); his storyline and calls follow from the next week. Not saved.
   */
  devAttention(id?: string): string | undefined {
    const s = this.season;
    if (!s) return undefined;
    const u = s.config.userTeamId;
    const sq = squadFor(s, u);
    const a = id ? sq.athletes.find((x) => x.id === id) : Object.values(starters(sq)).filter((x) => BOX[x.pos]).sort((x, y) => overall(y.r, y.pos) - overall(x.r, x.pos))[0];
    if (!a) return undefined;
    const e = gainAttention(s, u, a, 4, 1, 1, undefined, s.week, mulberry32(s.week + 1));
    s.news.push({ week: s.week, kind: 'progress', teams: [u], text: attentionNews(e) });
    return `${a.id}: potential ${e.pot[0]} to ${e.pot[1]}, overall ${e.ovr[0]} to ${e.ovr[1]}`;
  }

  /**
   * Dev: rivals circling (season/poach.ts). `game.devPoach()` marks the user's program falling now and
   * circles its young stars; `game.devPoach('alabama')` another program's. Their storylines and calls
   * follow from the next week. Not saved.
   */
  devPoach(team?: string): string | undefined {
    const s = this.season;
    if (!s) return undefined;
    const t = team ?? s.config.userTeamId;
    (s.teamState[t] ??= {}).fall = { y: s.year, w: s.week };
    const circled = circle(s, undefined, t, s.week);
    s.news.push({ week: s.week, kind: 'progress', teams: [t], text: poachNews({ team: t, reason: 'pace', circled }) });
    return circled.map((c) => `${c.athlete.id} (${c.athlete.pos}): ${c.by.join(', ')}`).join('\n') || 'nobody circled: no suitor needs them';
  }

  /** Dev: a special call now (`game.devCall('pursuit' | 'poach' | 'heisman')`), shown on HOME as YOUR CALL. */
  devCall(group: 'poach' | 'pursuit' | 'heisman'): string | undefined {
    return this.season ? devCall(this.season, group) : undefined;
  }

  /** Dev: the office showroom in room `tier`, every item on show, from the console (`game.devOffice(3)`). */
  devOffice(tier = ROOMS.length - 1, level = Infinity): void {
    if (!this.season) this.season = newSeason(defaultConfig(TEAMS[this.userIdx].id), 1);
    this.toOffice();
    this.officeView.show = { items: sampleOffice(this.season, level), tier, level };
  }

  /** Queue a toast for each new office item (and a new room) since last look. Not on the field. */
  private watchOffice(): void {
    const s = this.season;
    // The wrap has the screen: the office's toast waits for the hub.
    if (!s || this.screen === 'wrap') return;
    let w = this.officeWatch;
    if (!w || w.season !== s) {
      // A loaded save starts quiet; a season rolled over keeps counting from the same office.
      const carried = !!w && !!s.office && w.office === s.office;
      w = this.officeWatch = { season: s, office: s.office, rev: carried ? w!.rev : s.office?.rev ?? 0, tier: carried ? w!.tier : s.office?.tier ?? 0 };
      if (!carried && s.office) w.tier = Math.max(w.tier, newRoom(s) ?? 0);
    }
    w.office = s.office;
    if (this.inGame()) return;
    const o = s.office;
    if (o && o.rev > w.rev) {
      for (const it of o.items) {
        const name = achievement(it.id)?.name ?? it.id;
        if (it.rev > w.rev) this.toasts.push({ title: 'NEW IN YOUR OFFICE', sub: name });
        else if ((it.up ?? 0) > w.rev) this.toasts.push({ title: 'LEVEL UP IN YOUR OFFICE', sub: `${name}: LV ${levelOf(it)}` });
      }
      w.rev = o.rev;
    }
    const room = newRoom(s);
    if (room !== undefined && room > w.tier) {
      this.toasts.push({ title: 'OFFICE UPGRADE', sub: roomName(room) });
      w.tier = room;
    }
  }

  private drawToast(g: CanvasRenderingContext2D): void {
    if (this.inGame() || !this.toasts.length) return;
    const toast = this.toasts[0];
    toast.until ??= this.t + 3.2;
    if (this.t > toast.until) {
      this.toasts.shift();
      return;
    }
    const w = Math.max(toast.title.length, toast.sub.length) * 8 + 32;
    const x = Math.round((VIEW_W - w) / 2);
    const y = 300;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(x + 2, y + 2, w, 34);
    g.fillStyle = '#141b26';
    g.fillRect(x, y, w, 34);
    g.fillStyle = '#ffd23f';
    g.fillRect(x, y, w, 2);
    text(g, toast.title, VIEW_W / 2, y + 7, { align: 'center', color: '#9ad7ff', shadow: false });
    text(g, toast.sub, VIEW_W / 2, y + 20, { align: 'center', color: '#ffd23f', shadow: false });
  }

  // ------------------------------------------------------------ program pages

  /** A team's program page from wherever the user is; Esc comes back here. */
  private toProgram(team: string, tab = 0, player?: string): void {
    const s = this.season!;
    if (this.screen === 'program' && this.programView) {
      if (this.programView.team === team && player === undefined) {
        this.programView.tab = tab;
        return;
      }
    }
    this.pushBack();
    const alumni = tab === PROGRAM_TABS.indexOf('ALUMNI');
    this.programView = { team, tab, scroll: 0, career: newCareerView(squadFor(s, team), alumni ? undefined : player), staff: newStaffView(), alumni: newAlumniView(alumni ? player : undefined), mx: 0, my: 0 };
    this.screen = 'program';
  }

  /** Remember where the user is for Esc: a program or game page goes on the stack, any other screen starts it. */
  private pushBack(): void {
    if (this.screen === 'program' && this.programView) this.programBack.push({ view: this.programView });
    else if (this.screen === 'game' && this.gameView) this.programBack.push({ game: this.gameView });
    else this.programBack = [{ screen: this.screen }];
  }

  /** A game's page (render/gameScreen.ts). `postgame`: right after the user's game, Space goes on to the hub. */
  private toGame(id: string, postgame = false): void {
    if (postgame) this.programBack = [{ screen: 'season' }];
    else this.pushBack();
    this.gameView = { game: id, tab: 0, scroll: 0, postgame, mx: 0, my: 0 };
    this.screen = 'game';
  }

  /** A game page: 1-3 or the tabs pick the page, the wheel or W/S scroll PLAYS, names are links, Esc goes back (Space too after the user's game). */
  private updateGame(dt: number, input: Input): void {
    const s = this.season!;
    const v = this.gameView!;
    const { x, y } = input.mouse;
    v.mx = x;
    v.my = y;
    const reel = this.reelOn(v);
    if (reel) this.cueReel(dt);
    if (reel && input.hit('KeyH')) {
      this.playReel(0, true);
      return;
    }
    if (input.hit('Escape', 'Backspace') || (v.postgame && input.hit('Space', 'Enter'))) {
      if (v.postgame && this.programBack.length <= 1) {
        this.programBack = [];
        this.gameView = undefined;
        this.toSeason();
      } else this.programBackOut();
      return;
    }
    const n = GAME_TABS.length;
    const setTab = (i: number) => Object.assign(v, { tab: i, scroll: 0 });
    ['Digit1', 'Digit2', 'Digit3'].forEach((k, i) => input.hit(k) && setTab(i));
    if (input.hit('Tab')) setTab((v.tab + 1) % n);
    if (input.mouse.pressed) {
      const tab = gameTabAt(x, y);
      if (tab >= 0) {
        setTab(tab);
        return;
      }
      const hl = reel ? gameReelAt(x, y, reel.items.length) : -1;
      if (hl >= 0) {
        this.playReel(hl, false);
        return;
      }
      const link = linkAt(x, y);
      if (link) {
        this.followLink(link);
        return;
      }
    }
    const step = input.mouse.wheel * 3 + (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0);
    if (step) v.scroll = Math.max(0, Math.min(gameScrollMax(s, v), v.scroll + step));
  }

  /** The last played game's highlights, when this page is that game's SUMMARY. */
  private reelOn(v: GameView): Game['reel'] {
    return this.reel && this.reel.game === v.game && v.tab === 0 ? this.reel : null;
  }

  /** Set up the next highlight's opening frame and draw its thumbnail, one at a time. */
  private cueReel(dt: number): void {
    const r = this.reel!;
    const it = r.items.find((i) => !i.still);
    if (!it || !cueShow(it.cue, dt)) return;
    const full = document.createElement('canvas');
    full.width = VIEW_W;
    full.height = VIEW_H;
    const fg = full.getContext('2d')!;
    fg.imageSmoothingEnabled = false;
    drawShowStill(fg, it.cue, r.ctx, r.crowd);
    // Cropped around the ball, so the players read at thumbnail size.
    const f = showFocus(it.cue);
    const at = it.cue.cam.toScreen(f.x, f.y, 0);
    const w = VIEW_W * REEL_CROP;
    const h = VIEW_H * REEL_CROP;
    const sx = Math.max(0, Math.min(VIEW_W - w, at.x - w / 2));
    const sy = Math.max(0, Math.min(VIEW_H - h, at.y - h / 2));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(full, sx, sy, w, h, 0, 0, w, h);
    it.still = c;
  }

  /** Watch highlight `from` (and the rest, with `all`), then back to the game page. */
  private playReel(from: number, all: boolean): void {
    const r = this.reel!;
    // The teams on the field are the reel's game's, whatever was watched since.
    this.showCtx = r.ctx;
    this.crowd = r.crowd;
    this.notices = r.items.slice(from, all ? undefined : from + 1).map((it) => ({
      title: '', sub: '', extra: '',
      show: keyShow(it.k, r.ctx, it.seed, { tape: it.tape, label: 'HIGHLIGHT' }),
    }));
    this.showNotices('game');
  }

  /** The user's PLAYER REGISTRY on one of his players. */
  private toRegistry(id: string): void {
    this.toProgram(this.season!.config.userTeamId, PROGRAM_TABS.indexOf('REGISTRY'), id);
  }

  /** A press on a link this frame: follow it. */
  private clickLink(input: Input): boolean {
    if (!input.mouse.pressed) return false;
    const link = linkAt(input.mouse.x, input.mouse.y);
    if (!link) return false;
    this.followLink(link);
    return true;
  }

  /**
   * A clicked name (already resolved to where he is now, render/links.ts `live`): a team's page, a coach's
   * STAFF card, a recruit's row, a former player's plaque, the user's player's roster card or registry page,
   * or another team's player in its registry.
   */
  private followLink(l: Link): void {
    const s = this.season!;
    if (l.kind === 'team') this.toProgram(l.id);
    else if (l.kind === 'game') this.toGame(l.id);
    else if (l.kind === 'coach') {
      // His card on his program's STAFF tab (render/staffScreen.ts).
      const at = staffPageRows(s, l.team).findIndex((r) => r.id === l.id);
      if (at < 0) return;
      if (!(this.screen === 'program' && this.programView?.team === l.team)) this.toProgram(l.team, PROGRAM_TABS.indexOf('STAFF'));
      const pv = this.programView!;
      pv.tab = PROGRAM_TABS.indexOf('STAFF');
      Object.assign(pv.staff, { sel: at, scroll: 0, note: undefined });
    }
    // A high school recruit: his row on the recruiting page.
    else if (this.toRecruitOn(l.id)) return;
    // A former player of the user's opens on his plaque.
    else if (l.team === s.config.userTeamId && s.alumni?.[l.id]?.exit) this.toProgram(l.team, PROGRAM_TABS.indexOf('ALUMNI'), l.id);
    // From a game or program page (a box score, a story, a plaque) every player opens in the registry, so
    // Esc comes back there; from anywhere else the user's own player opens on his roster card.
    else if (l.team === s.config.userTeamId && this.screen !== 'game' && this.screen !== 'program') this.toTeam(l.id);
    else this.toProgram(l.team, PROGRAM_TABS.indexOf('REGISTRY'), l.id);
  }

  private programBackOut(): void {
    const b = this.programBack.pop();
    if (b && 'view' in b) {
      this.programView = b.view;
      this.screen = 'program';
      return;
    }
    if (b && 'game' in b) {
      this.gameView = b.game;
      this.screen = 'game';
      return;
    }
    this.screen = b?.screen ?? 'season';
    this.programView = undefined;
    this.gameView = undefined;
  }

  /**
   * A program page: 1-5 or the tabs pick the page, Tab steps through them, the wheel or W/S scroll
   * HISTORY and NEWS, names are links, Esc goes back. On REGISTRY the registry's keys work (A/D
   * position, W/S player, G seasons or growth).
   */
  private updateProgram(input: Input): void {
    const s = this.season!;
    const v = this.programView!;
    const { x, y } = input.mouse;
    v.mx = v.career.mx = x;
    v.my = v.career.my = y;
    const alumniTab = PROGRAM_TABS.indexOf('ALUMNI');
    // Typing a search or an open dropdown takes every key and click, Esc included.
    if (v.tab === alumniTab && alumniCaptures(v.alumni)) {
      if (updateAlumni(s, v.alumni, input)) this.save();
      return;
    }
    if (input.hit('Escape', 'Backspace') || (input.hit('KeyH') && v.team === s.config.userTeamId && this.programBack.length <= 1)) {
      this.programBackOut();
      return;
    }
    const n = programTabCount(s, v.team);
    const setTab = (i: number) => Object.assign(v, { tab: i, scroll: 0 });
    ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'].slice(0, n).forEach((k, i) => input.hit(k) && setTab(i));
    if (input.hit('Tab')) setTab((v.tab + 1) % n);
    if (input.mouse.pressed) {
      if (programNameAt(x, y)) {
        this.toLeague(v.team);
        return;
      }
      const tab = programTabAt(x, y, n);
      if (tab >= 0) {
        setTab(tab);
        return;
      }
      const link = linkAt(x, y);
      if (link) {
        this.followLink(link);
        return;
      }
    }
    if (v.tab === alumniTab) {
      if (updateAlumni(s, v.alumni, input)) this.save();
      return;
    }
    if (v.tab === PROGRAM_TABS.indexOf('REGISTRY')) {
      this.updateRegistry(input, v);
      return;
    }
    if (v.tab === PROGRAM_TABS.indexOf('STAFF')) {
      this.updateStaffPage(input, v);
      return;
    }
    const step = input.mouse.wheel * 3 + (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0);
    if (step) v.scroll = Math.max(0, Math.min(programScrollMax(s, v), v.scroll + step));
  }

  /** The STAFF tab: W/S or a click picks a coach, A/D or the card's tabs switch OVERVIEW, CAREER, ROOM and TREE, the wheel scrolls. */
  private updateStaffPage(input: Input, pv: ProgramView): void {
    const v = pv.staff;
    const { x, y } = input.mouse;
    v.mx = x;
    v.my = y;
    const rows = staffPageRows(this.season!, pv.team).length;
    const pick = (i: number) => Object.assign(v, { sel: i, scroll: 0, note: undefined });
    const tab = (i: number) => Object.assign(v, { tab: i, scroll: 0, note: undefined });
    if (input.hit('KeyW', 'ArrowUp')) pick((v.sel + rows - 1) % rows);
    if (input.hit('KeyS', 'ArrowDown')) pick((v.sel + 1) % rows);
    if (input.hit('KeyA', 'ArrowLeft')) tab((v.tab + STAFF_TABS - 1) % STAFF_TABS);
    if (input.hit('KeyD', 'ArrowRight')) tab((v.tab + 1) % STAFF_TABS);
    // Clamped to the card's length when it's drawn.
    if (input.mouse.wheel) v.scroll = Math.max(0, v.scroll + input.mouse.wheel * 2);
    if (!input.mouse.pressed) return;
    const row = staffRowAt(x, y, rows);
    const t = staffTabAt(x, y);
    const btn = staffButtonAt(x, y);
    if (row >= 0) pick(row);
    else if (t >= 0) tab(t);
    else if (btn && pv.team === this.season!.config.userTeamId) {
      // A PROJ toggle in a position coach's room (season/projects.ts).
      const role = staffPageRows(this.season!, pv.team)[v.sel]?.role;
      if (!role || !(GROUPS as string[]).includes(role)) return;
      const why = toggleProject(this.season!, role as Group, btn);
      v.note = why ?? 'PROJECTS SET';
      if (!why) this.save();
    }
  }

  /** The REGISTRY tab: position tabs and rows pick a player; G or the toggles switch SEASONS and GROWTH; the wheel scrolls his story. */
  private updateRegistry(input: Input, pv: ProgramView): void {
    const s = this.season!;
    const v = pv.career;
    const { x, y } = input.mouse;
    const setPos = (i: number) => Object.assign(v, { pos: i, sel: 0, scroll: 0 });
    const n = POSITIONS.length;
    if (input.hit('KeyA', 'ArrowLeft')) setPos((v.pos + n - 1) % n);
    if (input.hit('KeyD', 'ArrowRight')) setPos((v.pos + 1) % n);
    const rows = Math.max(1, careerList(squadFor(s, pv.team), POSITIONS[v.pos]).length);
    const pick = (i: number) => Object.assign(v, { sel: i, scroll: 0 });
    if (input.hit('KeyW', 'ArrowUp')) pick((v.sel + rows - 1) % rows);
    if (input.hit('KeyS', 'ArrowDown')) pick((v.sel + 1) % rows);
    if (input.hit('KeyG')) v.mode = 1 - v.mode;
    // Clamped to the story's length when it's drawn.
    if (input.mouse.wheel) v.scroll = Math.max(0, v.scroll + input.mouse.wheel);
    if (!input.mouse.pressed) return;
    const tab = careerTabAt(x, y);
    const row = careerRowAt(x, y, rows);
    const mode = modeAt(x, y);
    if (tab >= 0) setPos(tab);
    else if (row >= 0) pick(row);
    else if (mode >= 0) v.mode = mode;
  }

  /**
   * The CPU's drives through the engine: its OC calling his book with his identity (`offIdentity`) and
   * learning the user's defense as it goes (`OcBrain`); the user's DC calling the defense from his identity
   * and learning their offense (`DefBrain`). What the user's DC knows at kickoff is what a CPU DC knows
   * of the user: their OC's book and style (public) and their roster. The DEFENSE IQ setting is the CPU
   * defense's; the user's DC is always himself.
   */
  private setupEngine(): void {
    this.cpuSnapHalf = -1;
    this.defLive = null;
    const oc = this.ocOf(this.cpu);
    const userDc = this.dcOf(this.user);
    const userOc = this.ocOf(this.user);
    this.cpuOff = {
      team: this.cpu, roster: this.cpuRoster, conf: teamConf(this.cpuSquad), ident: defIdentity(this.cpu, this.dcOf(this.cpu)),
      oc: { book: ocBook(oc), style: ocStyle(oc), passShare: autoGamePlan(this.cpuSquad, this.userSquad, oc).passShare, id: offIdentity(oc, this.cpuRoster) },
    };
    this.userDef = {
      team: this.user, roster: this.userRoster, conf: teamConf(this.userSquad), ident: defIdentity(this.user, userDc),
      oc: { book: ocBook(userOc), style: ocStyle(userOc), passShare: 0.5 },
    };
    const qbSpd = this.cpuRoster.QB?.r.spd ?? 70;
    this.userDc = newBrain({
      iq: 'NORMAL', adjust: dcAdjust(userDc), scout: userDc.r.scout, qbMobility: Math.max(0, Math.min(1, (qbSpd - 70) / 20)), seed: (this.rng() * 2 ** 31) >>> 0,
      smarts: teamSmarts(DEF_SLOTS.map((sl) => this.userRoster[sl]?.r.prc ?? 60)),
      book: this.cpuOff.oc.book, style: this.cpuOff.oc.style, roster: rosterRead(this.cpuRoster), table: 'engine',
    });
    this.cpuOc = newOcBrain({
      adjust: ocAdjust(oc), scout: oc.r.scout, qbPrc: this.cpuRoster.QB?.r.prc ?? 60, def: this.userDef.ident, seed: (this.rng() * 2 ** 31) >>> 0, defRoster: this.userRoster,
    });
  }

  // ------------------------------------------------------------ substitutions (docs/SUBS.md)

  /** Where the user's lineup differs from his depth chart's: what the grades need to know (`DriveLog.subs`). */
  private lineupDiff(): Lineup {
    const chart = lineupOf(this.baseUserSquad);
    return Object.fromEntries(Object.entries(this.lineup).filter(([slot, id]) => chart[slot] !== id));
  }

  /** A CPU drive's log, with the lineup the user's defense played it with. */
  private withSubs(log: DriveLog): DriveLog {
    const diff = this.lineupDiff();
    return Object.keys(diff).length ? { ...log, subs: [{ team: this.user.id, from: 0, lineup: diff }] } : log;
  }

  /**
   * Put the lineup on the field: the squad, the snap's roster, the engine's side for the CPU's drives, the
   * box score's on-field players and the user's drive log (from his next snap). The brains keep what they've
   * learned and their pregame read of the roster.
   */
  private applyLineup(): void {
    this.userSquad = withLineup(this.baseUserSquad, this.lineup);
    this.userRoster = onField(this.userSquad);
    if (this.showCtx) this.showCtx.userSide = { ...this.showCtx.userSide, roster: this.userRoster };
    if (this.userDef) this.userDef = { ...this.userDef, roster: this.userRoster, conf: teamConf(this.userSquad) };
    if (this.liveBox) this.liveBox.user.on = starters(this.userSquad);
    const log = this.liveDrives?.[0];
    if (log) {
      const at = { team: this.user.id, from: log.plays.length, lineup: this.lineupDiff() };
      const subs = (log.subs ?? []).filter((x) => x.from !== at.from);
      log.subs = [...subs, at];
    }
  }

  /** Put `id` in at `slot`, as the user picked in the panel. Offensive subs end the hurry-up for this snap. */
  private makeSub(slot: string, id: string): void {
    const next = substitute(this.baseUserSquad, this.lineup, slot, id, this.outForGame);
    const changed = changedSlots(this.lineup, next);
    if (!changed.length) return;
    this.lineup = next;
    this.applyLineup();
    const a = this.userSquad.athletes.find((x) => x.id === id);
    if (a) this.subNote = `${a.last.toUpperCase()} IN AT ${slotLabel(slot)}`;
    if (changed.some((s) => sideOf(s) === 'off') && this.callMode === 'normal') {
      if (this.tempo === 'hurry') this.subNote = 'SUBS: NO HURRY-UP, THE DEFENSE MATCHES';
      this.tempo = 'normal';
      this.subHold = true;
    }
  }

  /**
   * A player done for the game (an injury, when the game has them mid-game): out of the lineup for good,
   * the next man up in his slot, and a notice. Nothing calls it yet.
   */
  forceSub(id: string, why = 'IS OUT'): void {
    this.outForGame.add(id);
    const slot = Object.entries(this.lineup).find(([, x]) => x === id)?.[0];
    if (!slot) return;
    const gone = this.baseUserSquad.athletes.find((a) => a.id === id);
    const up = nextManUp(this.baseUserSquad, this.lineup, slot, this.outForGame);
    const next = { ...this.lineup };
    if (up) next[slot] = up.id;
    else delete next[slot];
    this.lineup = next;
    this.applyLineup();
    const name = (a?: { num: number; last: string }) => (a ? `#${a.num} ${a.last.toUpperCase()}` : 'NOBODY');
    this.notify({ title: `${name(gone)} ${why}`, sub: `${name(up)} IN AT ${slotLabel(slot)}`, extra: 'U ON THE PLAY CALL: SUBS', color: '#ff5a5a' });
  }

  private updateSubs(input: Input): void {
    const v = this.subs!;
    const { x, y } = input.mouse;
    v.mx = x;
    v.my = y;
    if (input.hit('Escape', 'Backspace', 'KeyU')) {
      this.subs = null;
      return;
    }
    const tabs: SubSide[] = ['off', 'def', 'st'];
    const step = (input.hit('KeyE', 'Tab') ? 1 : 0) - (input.hit('KeyQ') ? 1 : 0);
    if (step) setSubsTab(v, tabs[(tabs.indexOf(v.side) + step + tabs.length) % tabs.length]);
    const rows = subCandidates(this.baseUserSquad, this.lineup, v.slot, this.outForGame);
    if (input.mouse.wheel) v.scroll = Math.max(0, Math.min(Math.max(0, rows.length - SUB_ROWS), v.scroll + Math.sign(input.mouse.wheel)));
    if (!input.mouse.pressed) return;
    if (inBox(SUBS_DONE, x, y)) {
      this.subs = null;
      return;
    }
    const tab = tabs.find((_, i) => inBox(subsTabRect(i), x, y));
    if (tab) return setSubsTab(v, tab);
    const slot = slotAt(v.side, x, y);
    if (slot) {
      v.slot = slot;
      v.scroll = 0;
      return;
    }
    const r = subRowAt(x, y);
    const row = r >= 0 ? rows[v.scroll + r] : undefined;
    if (row) this.makeSub(v.slot, row.a.id);
  }

  // ------------------------------------------------------------ playbook page

  private toBook(): void {
    this.screen = 'playbook';
    this.bookView = { tab: this.starred.size ? 0 : 1, page: 0, open: null, flip: false, mx: 0, my: 0 };
  }

  /** A team's OC this game: the season's chair, or the generated staff's in an exhibition. */
  private ocOf(t: Team): Coach {
    const s = this.season;
    return (this.seasonGame && s ? staffFor(s, t.id) : buildStaff(t)).OC;
  }

  /** The DC in the chair: the season's staff in a season game, else the generated one. */
  private dcOf(t: Team): Coach {
    const s = this.season;
    return (this.seasonGame && s ? staffFor(s, t.id) : buildStaff(t)).DC;
  }

  /** The dynasty's book: the user's OC, his style, and the plays he brings. */
  private userBook(): BookOwner {
    const s = this.season!;
    const oc = staffFor(s, s.config.userTeamId).OC;
    return { book: ocBook(oc), oc: coachName(oc), style: STYLES[ocStyle(oc)].name };
  }

  /** Play cards by tab; click one to see it drawn with your starters, click a star to save it. */
  private updateBook(input: Input): void {
    const v = this.bookView;
    const { x, y } = input.mouse;
    v.mx = x;
    v.my = y;
    const book = this.userBook().book;
    const list = bookPlays(v.tab, this.starred, book);
    if (v.open) {
      const at = list.findIndex((p) => p.id === v.open);
      if (input.hit('Escape', 'Backspace')) {
        v.open = null;
        return;
      }
      // Unstarring a play on the STARRED tab keeps it open; A/D then steps through what's left.
      const d = (input.hit('KeyD', 'ArrowRight') ? 1 : 0) - (input.hit('KeyA', 'ArrowLeft') ? 1 : 0);
      if (d && list.length) {
        const next = at < 0 ? (d > 0 ? 0 : list.length - 1) : (at + d + list.length) % list.length;
        v.open = list[next].id;
        v.page = Math.floor(next / BOOK_PAGE);
      }
      if (input.hit('KeyF')) v.flip = !v.flip;
      if (input.hit('Space') || (input.mouse.pressed && inBox(STAR_BTN, x, y))) toggleStar(this.starred, v.open);
      return;
    }
    if (input.hit('Escape', 'Backspace', 'KeyP')) {
      this.screen = 'season';
      return;
    }
    const n = BOOK_TABS.length;
    const tabWas = v.tab;
    if (input.hit('KeyA', 'ArrowLeft')) v.tab = (v.tab + n - 1) % n;
    if (input.hit('KeyD', 'ArrowRight')) v.tab = (v.tab + 1) % n;
    if (v.tab !== tabWas) v.page = 0;
    const pages = bookPages(v.tab, this.starred, book);
    v.page = Math.min(v.page, pages - 1);
    if (input.hit('KeyS', 'ArrowDown')) v.page = (v.page + 1) % pages;
    if (input.hit('KeyW', 'ArrowUp')) v.page = (v.page + pages - 1) % pages;
    // The wheel flips once a swipe and stops at the ends (the keys wrap).
    if (input.mouse.flip) v.page = Math.max(0, Math.min(pages - 1, v.page + input.mouse.flip));
    if (!input.mouse.pressed) return;
    const tab = bookTabAt(x, y);
    if (tab >= 0) {
      v.tab = tab;
      v.page = 0;
      return;
    }
    const shown = bookPlays(v.tab, this.starred, book).slice(v.page * BOOK_PAGE, v.page * BOOK_PAGE + BOOK_PAGE);
    const i = bookCardAt(x, y, shown.length);
    if (i < 0) return;
    if (inBox(starRect(bookCardRect(i)), x, y)) toggleStar(this.starred, shown[i].id);
    else {
      v.open = shown[i].id;
      v.flip = false;
    }
  }

  // ------------------------------------------------------------ coaching carousel

  /** The offseason's current stage. */
  /**
   * An offseason stage just ran: its reveal (season/offseasonMoments.ts), back to the offseason's
   * screens after. False when there's nothing to show.
   */
  private stageWrap(): boolean {
    const s = this.season;
    const list = s ? unseenWrap(s).filter((m) => m.os && m.os !== 'opener') : [];
    if (!list.length) return false;
    const screen = this.screen;
    this.openWrap(list, false, () => (screen === 'portal' && s!.offseason?.stage === 'portal' ? (this.screen = 'portal') : this.toOffseason()));
    return true;
  }

  /** The offseason review; `again` from the TEAM page, once it's been seen. */
  toReview(again = true): void {
    if (!this.season?.review) return;
    this.reviewView = newReviewView(again);
    this.screen = 'review';
  }

  /**
   * What the review or growth page asked for: a link (the user's players open in the registry, so Esc
   * comes back here), the next page, or back. The first time through, growth goes on to the hub (the
   * opener's wrap); seen again, both go back where they came from.
   */
  private reviewAction(a: 'done' | 'back' | Link | undefined, next: 'growth' | 'season'): void {
    const s = this.season!;
    if (!a) return;
    if (typeof a === 'object') {
      if (a.kind === 'player' && a.team === s.config.userTeamId && !s.alumni?.[a.id]?.exit) this.toProgram(a.team, PROGRAM_TABS.indexOf('REGISTRY'), a.id);
      else this.followLink(a);
      return;
    }
    const again = next === 'growth' ? this.reviewView.again : this.growthView.again;
    if (a === 'back') {
      this.screen = again ? 'team' : 'season';
      return;
    }
    if (next === 'growth') {
      this.growthView = newGrowthView(again);
      this.screen = 'growth';
      sfx('select');
      return;
    }
    sfx('select');
    if (again) {
      this.screen = 'team';
      return;
    }
    if (s.review) s.review.seen = true;
    this.save();
    this.toSeason();
  }

  /**
   * Dev: `n` open seasons and their offseasons simmed (staff on every side), then the new season's
   * offseason review, from the console (`game.devReview('kansas', 2)`). Not saved.
   */
  devReview(team = TEAMS[this.userIdx].id, seed = 1, n = 1): void {
    const cfg = { ...defaultConfig(team), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, carousel: true, departures: true } };
    let s = newSeason(cfg, seed);
    for (let i = 0; i < n; i++) {
      simSeason(s);
      s = simOffseason(s);
    }
    this.season = s;
    this.slot = 0;
    this.toReview(false);
  }

  private toOffseason(): void {
    const stage = this.season?.offseason?.stage;
    if (stage === 'carousel') {
      this.screen = 'carousel';
      this.carouselView = newCarouselView();
      // Schools calling about your staff come first.
      if (callsNow(this.season!).some((c) => !c.ans)) this.carouselView.tab = CAROUSEL_TABS.indexOf('MY STAFF');
    } else if (stage === 'departures') this.toDepartures();
    else if (stage === 'signing') this.toRecruit();
    else this.toPortal();
  }

  // ------------------------------------------------------------ HS recruiting and signing day

  private toRecruit(): void {
    this.screen = 'recruit';
    this.recruitView = newRecruitView(this.season!);
  }

  /**
   * Recruiting on one prospect (a clicked recruit's name): his row on the BOARD, else in the CLASS,
   * else in SEARCH with every prospect shown. False when he isn't in this cycle's class.
   */
  private toRecruitOn(id: string): boolean {
    const s = this.season!;
    if (!s.recruiting || !prospect(id)) return false;
    const tries = [{ tab: RECRUIT_TABS.indexOf('BOARD'), filter: 1 }, { tab: RECRUIT_TABS.indexOf('CLASS'), filter: 1 }, { tab: RECRUIT_TABS.indexOf('SEARCH'), filter: 0 }];
    for (const t of tries) {
      const v = { ...newRecruitView(s), ...t, chip: 0 };
      const rows = recruitRows(s, v);
      const at = rows.indexOf(id);
      if (at < 0) continue;
      const shown = RECRUIT_TABS[v.tab] === 'CLASS' ? 22 : RECRUIT_ROWS;
      Object.assign(v, { sel: at, top: Math.max(0, Math.min(at - Math.floor(shown / 2), rows.length - shown)) });
      this.recruitView = v;
      this.screen = 'recruit';
      return true;
    }
    return false;
  }

  /**
   * Recruiting (season/recruiting.ts): A/D tabs, Q/E position groups, W/S rows, R the SEARCH filter,
   * 1-5 (or the card's buttons) offer, host a visit, in-home, top target and add or drop; G fills the
   * board as the staff would; F hands recruiting to staff. On signing day Space runs it, then opens the
   * portal. Every change is saved.
   */
  /**
   * The recruiting plan's rows (render/planScreen.ts), on the recruit screen's PLAN tab and in a staff
   * meeting: W/S a row, 1-4 or a click a step, Q/E a position on PRIORITIES, R the staff's priorities.
   * Returns the note to show when the plan changed.
   */
  private planInput(input: Input): string | undefined {
    const s = this.season!;
    const v = this.recruitView;
    const { x, y, pressed } = input.mouse;
    const step = (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0);
    if (step) v.prow = (v.prow + step + PLAN_ROWS.length) % PLAN_ROWS.length;
    const pstep = (input.hit('KeyE') ? 1 : 0) - (input.hit('KeyQ') ? 1 : 0);
    if (pstep) {
      v.prow = PLAN_ROWS.findIndex((r) => r.kind === 'pri');
      v.ppos = (v.ppos + pstep + PRI_POS.length) % PRI_POS.length;
    }
    const u = s.config.userTeamId;
    const plan = s.teamState[u]?.rplan ?? DEFAULT_PLAN;
    if (input.hit('KeyR')) {
      const sug = suggest(s);
      setPlan(s, withSuggestions(plan, sug));
      return sug.length ? `PRIORITIES SET THE STAFF'S WAY: ${sug.map((x) => `${x.pos} ${x.pri > 0 ? 'MUST-GET' : 'LIGHT'}`).join(', ')}` : 'THE STAFF HAS NO PRIORITIES TO SUGGEST: ALL BACK TO NORMAL';
    }
    let pick = -1;
    for (let i = 0; i < 4; i++) if (input.hit(`Digit${i + 1}`)) pick = i;
    if (pressed) {
      const hit = planChipAt(x, y);
      if (hit) {
        v.prow = hit.row;
        if (PLAN_ROWS[hit.row].kind === 'pri') {
          // A click on a position cycles NORMAL, MUST-GET, LIGHT.
          v.ppos = hit.i;
          const cur = plan.pri?.[PRI_POS[hit.i]] ?? 0;
          pick = cur === 0 ? 2 : cur === 1 ? 0 : 1;
        } else pick = hit.i;
      }
    }
    if (pick < 0) return undefined;
    const row = PLAN_ROWS[v.prow];
    if (row.kind === 'dial' && row.id === 'mix' && mixLocked(s)) return 'CLASS MIX IS SET: THE PORTAL IS OPEN';
    const pos = PRI_POS[v.ppos];
    const next = setStep(plan, row, pick, pos);
    if (JSON.stringify(next) === JSON.stringify(plan)) return undefined;
    setPlan(s, next);
    const r = rowSteps(next, row, pos);
    return `${row.kind === 'pri' ? pos : r.label}: ${r.steps[r.at]}`;
  }

  private updateRecruit(input: Input): void {
    const s = this.season!;
    const v = this.recruitView;
    const { x, y, pressed } = input.mouse;
    v.mx = x;
    v.my = y;
    if (input.hit('Escape', 'Backspace')) {
      this.screen = 'season';
      return;
    }
    // A name on the page opens his page (Esc comes back here).
    if (this.clickLink(input)) return;
    const signingDay = s.phase === 'offseason' && s.offseason?.stage === 'signing';
    if (signingDay && (input.hit('Space', 'Enter') || (pressed && inBox(RECRUIT_ADVANCE, x, y)))) {
      const next = advanceOffseason(s);
      if (next !== s) {
        this.season = next;
        this.save();
        this.toSeason();
        return;
      }
      this.save();
      if (!this.stageWrap()) this.toOffseason();
      return;
    }
    const n = RECRUIT_TABS.length;
    let tab = v.tab;
    if (input.hit('KeyA', 'ArrowLeft')) tab = (tab + n - 1) % n;
    if (input.hit('KeyD', 'ArrowRight')) tab = (tab + 1) % n;
    if (pressed && recruitTabAt(x, y) >= 0) tab = recruitTabAt(x, y);
    if (RECRUIT_TABS[tab] === 'PLAN' || RECRUIT_TABS[v.tab] === 'PLAN') {
      if (tab !== v.tab) {
        Object.assign(v, { tab, sel: 0, top: 0, note: '' });
        return;
      }
      const note = this.planInput(input);
      if (note !== undefined) {
        v.note = note;
        this.save();
      }
      return;
    }
    let chip = v.chip;
    const nc = GROUP_CHIPS.length;
    if (input.hit('KeyQ')) chip = (chip + nc - 1) % nc;
    if (input.hit('KeyE')) chip = (chip + 1) % nc;
    if (pressed) for (let i = 0; i < nc; i++) if (inBox(groupChipRect(i), x, y)) chip = i;
    let filter = v.filter;
    if (RECRUIT_TABS[tab] === 'SEARCH' && (input.hit('KeyR') || (pressed && inBox(FILTER_BTN, x, y)))) filter = (filter + 1) % SEARCH_FILTERS.length;
    if (tab !== v.tab || chip !== v.chip || filter !== v.filter) {
      Object.assign(v, { tab, chip, filter, sel: 0, top: 0, note: '' });
      return;
    }
    const rows = recruitRows(s, v);
    const shown = RECRUIT_TABS[v.tab] === 'CLASS' ? 22 : RECRUIT_ROWS;
    const step = (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0) + Math.sign(input.mouse.wheel);
    if (step && rows.length) v.sel = Math.max(0, Math.min(rows.length - 1, v.sel + step));
    if (pressed) for (let i = 0; i < shown; i++) if (inBox(recruitRowRect(i), x, y) && v.top + i < rows.length) v.sel = v.top + i;
    v.sel = Math.min(v.sel, Math.max(0, rows.length - 1));
    if (v.sel < v.top) v.top = v.sel;
    if (v.sel >= v.top + shown) v.top = v.sel - shown + 1;
    const id = rows[v.sel];
    if (!id || RECRUIT_TABS[v.tab] === 'CLASS' || (signingDay && s.offseason!.round > 0)) return;
    const keys = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];
    const act = RECRUIT_ACTIONS.findIndex((_, i) => input.hit(keys[i]) || (pressed && inBox(recruitActionRect(i), x, y)));
    if (act < 0) return;
    const u = s.config.userTeamId;
    // What a move added to his interest in you, in numbers.
    const before = s.recruiting!.interest[id]?.[u] ?? 0;
    const gained = () => {
      const d = (s.recruiting!.interest[id]?.[u] ?? 0) - before;
      return d > 0.005 ? ` (+${d.toFixed(2)} INTEREST)` : '';
    };
    switch (RECRUIT_ACTIONS[act]) {
      case 'OFFER': {
        const r = toggleOffer(s, id);
        v.note = {
          offered: `YOUR OFFER IS OUT: YOUR STAFF WON'T PULL IT${gained()}`, withdrawn: 'OFFER WITHDRAWN: YOUR STAFF WILL LEAVE HIM ALONE',
          full: 'NO OFFERS LEFT: WITHDRAW ONE OF YOURS FIRST', no: 'CAN\'T OFFER HIM NOW',
        }[r];
        break;
      }
      case 'VISIT': {
        const r = toggleVisit(s, id);
        v.note = { hosted: 'HE VISITS AT YOUR NEXT HOME GAME', cancelled: 'VISIT CANCELLED', full: 'THAT GAME IS FULL', used: 'HE HAS NO OFFICIAL VISITS LEFT FOR YOU', none: 'NO HOME GAMES LEFT', no: 'CAN\'T HOST HIM' }[r];
        break;
      }
      case 'IN-HOME':
        v.note = inHome(s, u, id) ? `YOU SIT DOWN IN HIS LIVING ROOM${gained()}` : 'IN-HOMES OPEN AFTER THE REGULAR SEASON (AND YOU HAVE A FEW)';
        break;
      case 'PRIORITY':
        v.note = toggleTop(s, id) ? 'PRIORITY: HIS COACH WORKS HIM FIRST, AND HE GETS VISITS AND IN-HOMES FIRST' : 'NO LONGER A PRIORITY: THE STAFF WORKS HIM AS IT SEES FIT';
        break;
      case 'PASS': {
        const r = togglePass(s, id);
        v.note = { passed: 'PASSED: YOUR STAFF WON\'T WORK OR OFFER HIM THIS CYCLE', unpassed: 'PASS TAKEN BACK: YOUR STAFF MAY WORK HIM AGAIN', no: 'HE\'S COMMITTED TO YOU: CAN\'T PASS' }[r];
        break;
      }
    }
    this.save();
  }

  // ------------------------------------------------------------ departures and the draft

  private toDepartures(): void {
    this.screen = 'departures';
    this.departuresView = newDeparturesView(this.season!);
  }

  /**
   * Departures (season/departures.ts): tabs, rows, 1 (or the button) to meet a player on the declare
   * watch, F to hand the watch to staff, Space to run the stage and then to open the portal. Every
   * change is saved.
   */
  private updateDepartures(input: Input): void {
    const s = this.season!;
    const v = this.departuresView;
    const { x, y, pressed } = input.mouse;
    v.mx = x;
    v.my = y;
    if (input.hit('Escape', 'Backspace')) {
      this.screen = 'season';
      return;
    }
    // A name on the page opens his page (Esc comes back here).
    if (this.clickLink(input)) return;
    const n = DEPARTURE_TABS.length;
    let tab = v.tab;
    if (input.hit('KeyA', 'ArrowLeft')) tab = (tab + n - 1) % n;
    if (input.hit('KeyD', 'ArrowRight')) tab = (tab + 1) % n;
    if (pressed && departuresTabAt(x, y) >= 0) tab = departuresTabAt(x, y);
    if (tab !== v.tab) {
      Object.assign(v, { tab, sel: 0, top: 0, note: '' });
      return;
    }
    if (input.hit('KeyF') && !s.offseason?.round) {
      s.config.delegate.departures = !s.config.delegate.departures;
      v.note = s.config.delegate.departures ? 'YOUR STAFF MEETS THEM (F: TAKE IT BACK)' : 'YOU MEET THEM';
      this.save();
      return;
    }
    if (input.hit('Space', 'Enter') || (pressed && inBox(DEPARTURES_ADVANCE, x, y))) {
      advanceOffseason(s);
      this.save();
      if (!this.stageWrap()) this.toOffseason();
      return;
    }
    const count = departureRowCount(s, v.tab);
    const watch = DEPARTURE_TABS[v.tab] === 'DECLARE WATCH';
    const shown = watch ? 14 : DEPARTURE_ROWS;
    const step = (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0) + Math.sign(input.mouse.wheel);
    if (step && count) v.sel = Math.max(0, Math.min(count - 1, v.sel + step));
    if (pressed) for (let i = 0; i < shown; i++) if (inBox(departuresRowRect(i), x, y) && v.top + i < count) v.sel = v.top + i;
    if (v.sel < v.top) v.top = v.sel;
    if (v.sel >= v.top + shown) v.top = v.sel - shown + 1;
    if (!watch || s.config.delegate.departures) return;
    const id = watchRows(s)[v.sel];
    if (!id) return;
    const promise = input.hit('Digit2') || (pressed && inBox(PROMISE_BTN, x, y)) ? 'ask' : input.hit('Digit3') || (pressed && inBox(OFFER_BTN, x, y)) ? 'alt' : null;
    if (promise) {
      // A promise for next season (season/meetings.ts): his ask, or the counter.
      const want = retentionAsk(s, id, 'draft');
      if (!want) return;
      const kind = want[promise];
      const block = promiseBlock(s, id, kind);
      if (block || !promiseOnWatch(s, id, kind)) {
        v.note = block ?? 'ALREADY PROMISED HIM';
        return;
      }
      v.note = `PROMISED ${PROMISE_LABEL[kind]} NEXT SEASON. KEEP IT`;
      this.save();
      return;
    }
    if (!(input.hit('Digit1') || (pressed && inBox(MEET_BTN, x, y)))) return;
    if (!meetOnWatch(s, id)) {
      v.note = s.departures?.watch[id]?.met ? 'YOU ALREADY MET HIM' : 'NO MEETINGS LEFT';
      return;
    }
    v.note = s.departures!.watch[id].ok ? 'GOOD TALK: HE IS LEANING TOWARD COMING BACK' : 'HE HEARD YOU OUT, BUT HIS MIND IS ON THE PROS';
    this.save();
  }

  /**
   * The carousel (season/carousel.ts): tabs; on HIRING, Q/E picks the open chair, 1 offers (or
   * withdraws), 2 interviews; on MY STAFF, 1 fires; F hands hiring to staff; Space ends the round. The
   * last round's advance opens the portal. Every change is saved.
   */
  private updateCarousel(input: Input): void {
    const s = this.season!;
    const v = this.carouselView;
    const { x, y, pressed } = input.mouse;
    v.mx = x;
    v.my = y;
    if (input.hit('Escape', 'Backspace')) {
      this.screen = 'season';
      return;
    }
    // A name on the page opens his page (Esc comes back here).
    if (this.clickLink(input)) return;
    const n = CAROUSEL_TABS.length;
    let tab = v.tab;
    if (input.hit('KeyA', 'ArrowLeft')) tab = (tab + n - 1) % n;
    if (input.hit('KeyD', 'ArrowRight')) tab = (tab + 1) % n;
    if (pressed && carouselTabAt(x, y) >= 0) tab = carouselTabAt(x, y);
    if (tab !== v.tab) {
      Object.assign(v, { tab, sel: 0, top: 0, note: '' });
      return;
    }
    if (input.hit('KeyF')) {
      s.config.delegate.carousel = !s.config.delegate.carousel;
      v.note = s.config.delegate.carousel ? 'YOUR STAFF HIRES (F: TAKE IT BACK)' : 'YOU HIRE';
      this.save();
      return;
    }
    if (input.hit('Space', 'Enter') || (pressed && inBox(CAROUSEL_ADVANCE, x, y))) {
      advanceOffseason(s);
      this.save();
      if (s.offseason?.stage !== 'carousel') {
        if (!this.stageWrap()) this.toOffseason();
        return;
      }
      Object.assign(v, { sel: 0, top: 0, chair: Math.min(v.chair, Math.max(0, openChairs(s).length - 1)), note: `ROUND ${s.offseason.round}: SEE WHO SIGNED ON AROUND THE LEAGUE` });
      if (callsNow(s).some((c) => !c.ans)) Object.assign(v, { tab: CAROUSEL_TABS.indexOf('MY STAFF'), note: 'NEW CALLS FOR YOUR STAFF' });
      return;
    }
    const which = CAROUSEL_TABS[v.tab];
    const step = (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0) + Math.sign(input.mouse.wheel);
    if (which === 'AROUND THE LEAGUE') {
      v.top = Math.max(0, Math.min(Math.max(0, leagueRows(s).length - 24), v.top + step));
      return;
    }
    const pick = (i: number) => input.hit(`Digit${i + 1}`) || (pressed && inBox(carouselActionRect(i), x, y));
    if (which === 'MY STAFF') {
      const rows = staffRows();
      if (step) v.sel = Math.max(0, Math.min(rows.length - 1, v.sel + step));
      if (pressed) for (let i = 0; i < rows.length; i++) if (inBox(carouselRowRect(i), x, y)) v.sel = i;
      if (s.config.delegate.carousel) return;
      if (pick(0)) {
        v.note = fireAssistant(s, rows[v.sel]) ? 'FIRED: HIS CHAIR IS OPEN ON THE HIRING TAB' : 'HIS CHAIR IS ALREADY OPEN';
        this.save();
        return;
      }
      // CALLS FOR YOUR STAFF: 2 let him talk, 3 counter, 4 block.
      const coach = staffFor(s, s.config.userTeamId)[rows[v.sel]];
      const call = callsNow(s).find((c) => c.id === coach.id);
      const ans = pick(1) ? 'go' : pick(2) ? 'counter' : pick(3) ? 'block' : undefined;
      if (call && ans) {
        const chair = chairOf(s.config.userTeamId, rows[v.sel]);
        const why = answerCall(s, coach.id, ans, ans === 'counter' ? counterTerms(s, chair, coach.id, rows[v.sel]) : []);
        v.note = why ?? (ans === 'go' ? 'HE TALKS TO THEM: HE ANSWERS WHEN THE ROUND ENDS' : ans === 'counter' ? 'COUNTERED: HIS TERMS ARE HIS NOW, KEPT IF HE STAYS' : 'BLOCKED: HE STAYS THIS YEAR, AND HE WON\'T FORGET IT');
        this.save();
      }
      return;
    }
    const chairs = openChairs(s);
    let chair = v.chair;
    chair = chairs.length ? (chair + (input.hit('KeyE') ? 1 : 0) - (input.hit('KeyQ') ? 1 : 0) + chairs.length) % chairs.length : 0;
    if (pressed) chairs.forEach((_, i) => inBox(chairChipRect(i), x, y) && (chair = i));
    if (chair !== v.chair) {
      Object.assign(v, { chair, sel: 0, top: 0 });
      return;
    }
    const rows = hiringRows(s, v);
    if (step && rows.length) v.sel = Math.max(0, Math.min(rows.length - 1, v.sel + step));
    if (pressed) for (let i = 0; i < CAROUSEL_ROWS; i++) if (inBox(carouselRowRect(i), x, y) && v.top + i < rows.length) v.sel = v.top + i;
    if (v.sel < v.top) v.top = v.sel;
    if (v.sel >= v.top + CAROUSEL_ROWS) v.top = v.sel - CAROUSEL_ROWS + 1;
    const c = rows[v.sel];
    const ch = chairs[v.chair];
    if (!c || !ch || s.config.delegate.carousel) return;
    if (pick(0)) {
      if (s.carousel!.offers[ch] === c.id) {
        withdrawOffer(s, ch);
        v.note = 'OFFER WITHDRAWN';
      } else v.note = offerChair(s, ch, c.id) ? 'OFFER MADE: HE ANSWERS WHEN THE ROUND ENDS' : 'NOT NOW: HE HAS YOUR OFFER FOR ANOTHER CHAIR, OR TURNED THIS ONE DOWN';
      this.save();
    } else if (pick(1)) {
      const was = s.carousel!.talks[c.id] ?? 0;
      v.note = interview(s, c.id) ? (was ? 'SECOND INTERVIEW: EXACT RATINGS, AND WHAT HE THINKS OF THE JOB' : 'INTERVIEWED: SHARPER RATINGS, HIS MOTIVE AND WHAT HE ASKS FOR') : 'NO INTERVIEWS LEFT, OR YOU KNOW ALL YOU CAN';
      this.save();
    } else {
      // Terms on the offer: 3-6 or the chips.
      const chips = termChips(splitChair(ch).role);
      const k = chips.find((_, i) => input.hit(`Digit${i + 3}`) || (pressed && inBox(termChipRect(i), x, y)));
      if (k) {
        v.note = toggleTerm(s, ch, k) ?? ((s.carousel!.terms?.[ch] ?? []).includes(k) ? `${TERM_LABEL[k]} ON THE OFFER` : `${TERM_LABEL[k]} OFF THE OFFER`);
        this.save();
      }
    }
  }

  // ------------------------------------------------------------ transfer portal

  private toPortal(): void {
    // The portal's staff meeting comes first, once (docs/RECRUIT_PLAN.md).
    if (this.maybeStaffMeeting(() => this.toPortal())) return;
    this.screen = 'portal';
    this.portalView = newPortalView(this.season!);
  }

  /**
   * The portal (season/portal.ts): tabs, the position chips and rows, the card's actions (number keys
   * or clicks), F to hand it to staff, and Space to advance a round. The last round's advance starts
   * next season and goes back to the hub. Every change is saved.
   */
  private updatePortal(input: Input): void {
    const s = this.season!;
    const v = this.portalView;
    const { x, y, pressed } = input.mouse;
    v.mx = x;
    v.my = y;
    if (input.hit('Escape', 'Backspace')) {
      this.screen = 'season';
      return;
    }
    // A name on the page opens his page (Esc comes back here).
    if (this.clickLink(input)) return;
    const n = PORTAL_TABS.length;
    let tab = v.tab;
    if (input.hit('KeyA', 'ArrowLeft')) tab = (tab + n - 1) % n;
    if (input.hit('KeyD', 'ArrowRight')) tab = (tab + 1) % n;
    if (pressed && portalTabAt(x, y) >= 0) tab = portalTabAt(x, y);
    if (tab !== v.tab) {
      Object.assign(v, { tab, sel: 0, top: 0, note: '' });
      return;
    }
    if (input.hit('Space', 'Enter') || (pressed && inBox(ADVANCE_BTN, x, y))) {
      const round = s.offseason?.round ?? 0;
      const pending = (s.portal?.mine ?? []).filter((id) => !portalEntrant(s.portal!, id)?.out);
      const next = advanceOffseason(s);
      if (next !== s) {
        this.season = next;
        this.save();
        this.toSeason();
        return;
      }
      this.save();
      if (s.offseason?.stage !== 'portal') {
        if (!this.stageWrap()) this.toOffseason();
        return;
      }
      const closed = portalClosed(s);
      this.portalView = { ...newPortalView(s), tab: closed ? PORTAL_TABS.indexOf('MY TARGETS') : PORTAL_TABS[v.tab] === 'LEAVING' ? 0 : v.tab, chip: v.chip };
      if (round >= 1) this.portalView.note = this.portalRoundNote(s, round, pending, closed);
      this.stageWrap();
      return;
    }
    const which = PORTAL_TABS[v.tab];
    if (which === 'MY TARGETS') {
      const step = (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0) + Math.sign(input.mouse.wheel);
      v.top = Math.max(0, Math.min(Math.max(0, (s.portal?.mine?.length ?? 0) - 24), v.top + step));
      return;
    }
    if (which === 'MY ROOM') {
      // X: release the lowest HS commit still to sign, for a transfer's spot.
      const rel = releasable(s);
      if (input.hit('KeyX') && rel.length) {
        const p = prospect(rel[rel.length - 1])!;
        if (releaseForPortal(s, p.id)) {
          v.note = `RELEASED ${p.stars}* ${p.pos} ${p.a.last.toUpperCase()}: ONE MORE SPOT FOR A TRANSFER`;
          this.save();
        }
      }
      return;
    }
    if (which === 'BOARD') {
      let chip = v.chip;
      const k = POS_CHIPS.length;
      chip = (chip + (input.hit('KeyE') ? 1 : 0) - (input.hit('KeyQ') ? 1 : 0) + k) % k;
      if (pressed) POS_CHIPS.forEach((_, i) => inBox(chipRect(i), x, y) && (chip = i));
      if (chip !== v.chip) {
        Object.assign(v, { chip, sel: 0, top: 0 });
        return;
      }
    }
    const rows = which === 'BOARD' ? boardRows(s, v.chip).map((e) => e.id) : leavingRows(s);
    const shown = which === 'BOARD' ? BOARD_ROWS : LEAVING_ROWS;
    const step = (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0) + Math.sign(input.mouse.wheel);
    if (step && rows.length) v.sel = Math.max(0, Math.min(rows.length - 1, v.sel + step));
    if (pressed) for (let i = 0; i < shown; i++) if (inBox(rowRect(i), x, y) && v.top + i < rows.length) v.sel = v.top + i;
    if (v.sel < v.top) v.top = v.sel;
    if (v.sel >= v.top + shown) v.top = v.sel - shown + 1;
    const id = rows[v.sel];
    if (!id) return;
    let act = -1;
    for (let i = 0; i < 5; i++) if (input.hit(`Digit${i + 1}`) || (pressed && inBox(actionRect(i), x, y))) act = i;
    if (act < 0) return;
    v.note = which === 'BOARD' ? this.boardAction(s, id, act) : this.leavingAction(s, id, act);
    this.save();
  }

  /** What a round did to the user's targets: who signed with him, and who went where. */
  private portalRoundNote(s: SeasonState, round: number, pending: string[], closed: boolean): string {
    const u = s.config.userTeamId;
    const p = s.portal!;
    let won = 0;
    const lost: string[] = [];
    for (const id of pending) {
      const e = portalEntrant(p, id);
      if (e?.out !== 'commit') continue;
      if (p.commits[id] === u) won++;
      else lost.push(teamById(p.commits[id]).abbr);
    }
    const head = closed ? 'PORTAL CLOSED' : `ROUND ${round}`;
    if (!won && !lost.length) return `${head}: NONE OF YOUR TARGETS DECIDED${closed ? '' : ' YET'}`;
    return `${head}: ${won} SIGNED WITH YOU${lost.length ? `, ${lost.length} LOST (${[...new Set(lost)].slice(0, 3).join(' ')})` : ''}`;
  }

  /** The portal board's moves: OFFER, CALL, VISIT, PRIORITY, PASS. A note says what each did, in numbers. */
  private boardAction(s: SeasonState, id: string, act: number): string {
    const u = s.config.userTeamId;
    const p = s.portal!;
    const before = p.interest[id]?.[u] ?? 0;
    const gained = () => {
      const d = (p.interest[id]?.[u] ?? 0) - before;
      return d > 0.005 ? ` (+${d.toFixed(2)} INTEREST)` : '';
    };
    switch (act) {
      case 0:
        if (p.offers[u]?.includes(id)) {
          withdraw(s, u, id);
          return 'OFFER WITHDRAWN: YOUR STAFF WILL LEAVE HIM ALONE';
        }
        return offer(s, u, id) ? 'YOUR OFFER IS OUT: YOUR STAFF WON\'T PULL IT' : `CAN'T OFFER: ${offerBlock(s, u, id) ?? 'NOT NOW'}`;
      case 1:
        return pursue(s, u, id, 'call') ? `YOU CALLED HIM${gained()}` : 'NO CALLS LEFT THIS ROUND, OR ALREADY CALLED';
      case 2:
        return pursue(s, u, id, 'visit') ? `HE VISITED CAMPUS${gained()}` : 'NO VISITS LEFT THIS ROUND, OR ALREADY VISITED';
      case 3: {
        const on = !p.focus.includes(id);
        setTarget(s, id, on ? 'focus' : 'none');
        return on ? 'PRIORITY: HIS POSITION COACH WORKS HIM TWICE AS HARD, AND YOUR STAFF VISITS HIM FIRST' : 'NO LONGER A PRIORITY';
      }
      default: {
        const on = !p.drop.includes(id);
        setTarget(s, id, on ? 'drop' : 'none');
        return on ? 'PASSED: YOUR STAFF WON\'T WORK OR OFFER HIM' : 'PASS TAKEN BACK: YOUR STAFF MAY WORK HIM AGAIN';
      }
    }
  }

  private leavingAction(s: SeasonState, id: string, act: number): string {
    const acts = ['meet', 'promise', 'promise', 'go', 'encourage'] as const;
    const e = s.portal!.leaving[id];
    const want = retentionAsk(s, id, e.reason);
    const kind = want ? (act === 1 ? want.ask : want.alt) : 'start';
    if (acts[act] === 'promise') {
      const block = promiseBlock(s, id, kind);
      if (block && !(e.act && e.act !== 'go')) return block;
    }
    if (!actOnLeaving(s, id, acts[act], kind)) return 'NOT NOW: ALREADY DECIDED, OR NO MEETINGS LEFT';
    switch (acts[act]) {
      case 'meet':
        return e.ok ? 'GOOD TALK: HE IS LEANING TOWARD STAYING' : 'HE IS STILL THINKING ABOUT LEAVING';
      case 'promise':
        return `PROMISED ${PROMISE_LABEL[kind]} NEXT SEASON. KEEP IT`;
      case 'go':
        return 'HIS CALL';
      default:
        return 'HE WILL ENTER THE PORTAL';
    }
  }

  // ------------------------------------------------------------ weekly prep

  private toPrep(): void {
    const s = this.season!;
    const game = userGameThisWeek(s);
    this.screen = 'prep';
    this.prepView = { tab: 0, scroll: 0, page: 0, sel: 0, mx: 0, my: 0, report: game ? scoutReport(s, game, this.starred) : null };
  }

  /**
   * The next opponent, their two-deep, the scouting report (click a staff pick's star to save it) and
   * the staff, where a position coach's weekly emphasis is picked (season/emphasis.ts).
   */
  private updatePrep(input: Input): void {
    const v = this.prepView;
    const { x, y } = input.mouse;
    v.mx = x;
    v.my = y;
    if (input.hit('Escape', 'Backspace', 'KeyO')) {
      this.screen = 'season';
      return;
    }
    // A name on the page opens his page (Esc comes back here).
    if (this.clickLink(input)) return;
    const r = v.report;
    if (!r) return;
    const n = PREP_TABS.length;
    const tabWas = v.tab;
    if (input.hit('KeyA', 'ArrowLeft')) v.tab = (v.tab + n - 1) % n;
    if (input.hit('KeyD', 'ArrowRight')) v.tab = (v.tab + 1) % n;
    if (input.mouse.pressed && prepTabAt(x, y) >= 0) v.tab = prepTabAt(x, y);
    if (v.tab !== tabWas) Object.assign(v, { scroll: 0, page: 0, sel: 0 });
    const keyStep = (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0);
    const step = keyStep + Math.sign(input.mouse.wheel);
    if (PREP_TABS[v.tab] === 'ROSTER') {
      if (keyStep) v.page = 1 - v.page;
      else if (input.mouse.flip) v.page = input.mouse.flip > 0 ? 1 : 0;
    } else if (PREP_TABS[v.tab] === 'SCOUTING') {
      v.scroll = Math.max(0, Math.min(maxScroll(r), v.scroll + step * 3));
      if (input.mouse.pressed) {
        const i = r.suggestions.findIndex((_, k) => inBox(starRect(prepCardRect(k)), x, y));
        if (i >= 0) toggleStar(this.starred, r.suggestions[i].id);
      }
    }
  }

  /** The live game is over: hand the score to the season (box score to come) and go back to the hub. */
  private finishSeasonGame(): void {
    const g = this.seasonGame!;
    const s = this.season!;
    const userHome = g.home === s.config.userTeamId;
    const home = userHome ? this.score.user : this.score.cpu;
    const away = userHome ? this.score.cpu : this.score.user;
    const box = this.liveBox
      ? finishLiveBox(this.liveBox, userHome, home, away)
      : { home: { points: home, yards: 0, passYds: 0, rushYds: 0, turnovers: 0, plays: 0 }, away: { points: away, yards: 0, passYds: 0, rushYds: 0, turnovers: 0, plays: 0 }, players: [] };
    const result: GameResult = { home, away, ot: this.otPeriods(), box };
    // The highlights: the game's biggest plays, the user's own on tape (game/tape.ts).
    const reel = this.liveBox ? pickReel(this.liveBox.story, (p: LiveSimPlay) => this.tapes.has(p), this.user.id) : [];
    if (this.liveBox) result.plays = liveGamePlays(this.liveBox);
    if (this.tosLog.length) result.tos = this.tosLog;
    this.liveBox = null;
    this.seasonGame = null;
    // The film this game leaves for next week's DC (game/offModel.ts).
    if (this.brain) {
      const ts = (s.teamState[s.config.userTeamId] ??= {});
      ts.film = mergeFilm(ts.film, { ...this.brain.model.raw, throws: this.brain.habits.slice(0, 12) });
    }
    advanceWeek(s, result, this.liveDrives ?? undefined);
    this.liveDrives = null;
    this.save();
    // The highlights wait on the game page's SUMMARY, to click and watch.
    const ctx = this.showCtx;
    const crowd = this.crowd;
    this.reel = reel.length && ctx && crowd
      ? {
        game: g.id, ctx, crowd,
        items: reel.map((k) => {
          const tape = this.tapes.get(k.play)?.tape;
          const seed = (Math.random() * 2 ** 31) >>> 0;
          return { k, tape, seed, cue: keyShow(k, ctx, seed, { tape, label: 'HIGHLIGHT' }), still: null };
        }),
      }
      : null;
    this.tapes.clear();
    this.tapeRec = null;
    this.notices = [];
    this.toGame(g.id, true);
  }

  /**
   * The last played game's highlights (up to `POSTGAME.reel`), shown on its page: each with its tape
   * when the user played it, the seed its replay is found with, and a show cued to its opening frame
   * for the thumbnail. Kept in memory until the next game ends.
   */
  private reel: {
    game: string;
    ctx: ShowCtx;
    crowd: HTMLCanvasElement;
    items: { k: KeyPlay; tape?: Tape; seed: number; cue: KeyShow; still: HTMLCanvasElement | null }[];
  } | null = null;

  // ------------------------------------------------------------ play call

  /** The user's offense's situation this snap (or at `d`), for the CPU defense's call. */
  private userSituation(d: Drive = this.drive): Situation {
    const c = this.clock;
    const ot = inOvertime(c);
    return {
      down: d.down, toGo: d.firstDownX - d.los, yardsToGoal: OPP_GOAL - d.los,
      secsLeft: ot ? Infinity : timeLeftInHalf(c), qSecs: c.qSecs, finalHalf: c.quarter >= 3, lead: this.score.user - this.score.cpu,
      ot: ot && this.ot ? (this.ot.turn === 1 ? 'second' : 'first') : undefined,
      offTO: this.to.user, defTO: this.to.cpu,
    };
  }

  // ------------------------------------------------------------ timeouts

  /** Home is side 0 in the game's record. */
  private sideOf(by: 'user' | 'cpu'): 0 | 1 {
    return (by === 'user') === (this.homeId === this.user.id) ? 0 : 1;
  }

  /** `by` calls a timeout: the clock stops until the snap, and the call screen pauses until the user resumes. */
  private callTimeout(by: 'user' | 'cpu', clock = false): void {
    this.to[by] = Math.max(0, this.to[by] - 1);
    timeoutStop(this.clock);
    if (!inOvertime(this.clock)) this.tosLog.push([this.clock.quarter, Math.round(this.clock.time), this.sideOf(by)]);
    this.timeout = { by, clock };
  }

  /** T: the user's timeout, if there's one left (else the call screen says so). True when it was called. */
  private userTimeout(): boolean {
    if (this.timeout || this.watchOnly) return false;
    if (this.to.user <= 0) {
      this.toFlash = 1.6;
      return false;
    }
    this.callTimeout('user');
    return true;
  }

  /** The timeout is over: the play clock starts at 25. */
  private endTimeout(): void {
    if (!this.timeout) return;
    this.timeout = null;
    this.clock.play = PLAY_CLOCK_ADMIN;
  }

  /**
   * At the whistle of the user's snap (`a`, applied): the CPU defense may call a timeout, as every sim decides
   * it. Trailing late with the clock running, to save time (`defenseTimeout`); now and then for a look to sort
   * out (`adminOdds`).
   */
  private cpuTimeoutAfter(a: Applied): void {
    if (a.change.kind !== 'none' || inOvertime(this.clock) || this.to.cpu <= 0 || this.clock.time <= 0 || this.watchOnly) return;
    const s = this.userSituation(a.drive);
    if (this.clock.mode === 'run' && defenseTimeout(s)) this.callTimeout('cpu', true);
    else if (this.rng() < adminOdds(s).def) this.callTimeout('cpu');
    // The snap's replay shows it, as a sim's snap does.
    if (this.timeout?.by === 'cpu' && this.lastSnap) this.lastSnap.timeout = 'def';
  }

  /** The notice for a timeout just called. */
  private timeoutNotice(by: 'user' | 'cpu'): void {
    const left = this.to[by];
    const team = by === 'user' ? this.user.abbr : this.cpu.abbr;
    this.notify({
      title: `TIMEOUT: ${team}`, sub: `${left === 1 ? '1 timeout' : `${left} timeouts`} left this ${inOvertime(this.clock) ? 'period' : 'half'}. The clock is stopped at ${clockText(this.clock)}`,
      extra: by === 'cpu' && this.timeout?.clock ? `${this.cpu.abbr} wants the ball back with time on the clock` : '', color: '#9ad7ff',
    });
  }

  /** The coaching line on the timeout card: what the clock and the score say. */
  private timeoutAdvice(): string {
    const s = this.userSituation();
    if (s.ot) return 'OVERTIME: NO CLOCK. ONE TIMEOUT A PERIOD';
    if (situationTempo(s) === 'kneel') return 'VICTORY FORMATION ENDS IT: K TO KNEEL';
    if (s.finalHalf && s.lead < 0) {
      const scores = Math.ceil(-s.lead / 8);
      return `DOWN ${-s.lead}: ${scores === 1 ? 'ONE SCORE' : `${scores} SCORES`} NEEDED, ${mmss(s.secsLeft)} LEFT`;
    }
    if (s.finalHalf && s.lead > 0) return `UP ${s.lead}. ${this.cpu.abbr} CAN STOP THE CLOCK ${this.to.cpu === 1 ? 'ONCE' : `${this.to.cpu} TIMES`}`;
    if (!s.finalHalf && s.secsLeft <= 120) return `${mmss(s.secsLeft)} TO THE HALF`;
    return 'CALL THE NEXT PLAY WHEN READY';
  }

  /** The timeout card over the field. */
  private renderTimeout(g: CanvasRenderingContext2D): void {
    const by = this.timeout!.by;
    const d = this.drive;
    const lead = this.score.user - this.score.cpu;
    drawTimeoutPanel(g, {
      title: by === 'user' ? 'YOUR TIMEOUT' : `TIMEOUT: ${this.cpu.abbr}`, color: by === 'user' ? '#ffd23f' : '#9ad7ff',
      lines: [
        `${clockText(this.clock)}   ${this.callMode === 'pat' ? 'POINT AFTER' : `${downDistance(d)} AT THE ${fieldLabel(d.los)}`}`,
        `${this.user.abbr} ${this.score.user}  ${this.cpu.abbr} ${this.score.cpu}   ${lead > 0 ? `UP ${lead}` : lead < 0 ? `DOWN ${-lead}` : 'TIED'}`,
      ],
      advice: this.timeoutAdvice(),
      you: { abbr: this.user.abbr, left: this.to.user }, them: { abbr: this.cpu.abbr, left: this.to.cpu }, max: this.toMax(),
    });
  }

  /** Timeouts a team gets now: a half's, or an overtime period's. */
  private toMax(): number {
    return inOvertime(this.clock) ? TIMEOUTS.perOt : TIMEOUTS.perHalf;
  }

  /** The user's side of a punt or kickoff for the special-teams coaches (game/cpuKicker.ts). */
  private userKickContext(unit: 'punt' | 'kickoff'): KickContext {
    const c = this.clock;
    const k = this.userRoster[unit === 'punt' ? 'P' : 'K']?.r;
    return {
      lead: this.score.user - this.score.cpu, secsLeft: inOvertime(c) ? Infinity : timeLeftInHalf(c), finalHalf: c.quarter >= 3,
      ...(unit === 'punt' ? { yard: Math.round(this.drive.los - OWN_GOAL), toGo: Math.round(this.drive.firstDownX - this.drive.los) } : {}),
      kpw: k?.kpw ?? 70, kac: k?.kac ?? 70, returner: returnerOf(this.cpuRoster), along: windAlong(this.wind), onsides: this.onsides,
    };
  }

  /**
   * The CPU's return look for a punt or kickoff the user may call (shown on the call screen and the field),
   * the user's ST coach's call against it, and fresh forecasts for the cards.
   */
  private setKickLook(mode: CallMode): void {
    this.kickCast.clear();
    this.kickTip = null;
    this.kickLook = 'return';
    const unit = mode === 'kickoff' ? 'kickoff' : mode === 'normal' && this.drive.down === 4 && !this.ot ? 'punt' : null;
    if (!unit) return;
    const ctx = this.userKickContext(unit);
    this.kickLook = returnCall(unit, ctx, this.rng);
    const seen = { ...ctx, ret: this.kickLook };
    this.kickTip = unit === 'kickoff' ? kickoffCall(seen, this.rng) : puntCall(seen, this.rng);
  }

  /** A kick card's forecast: the kicker's aim for the call, then his misses, in this wind (cached for the snap). */
  private kickForecast(def: KickDef): KickForecast | null {
    if (def.unit !== 'punt' && def.unit !== 'kickoff') return null;
    let f = this.kickCast.get(def.id);
    if (!f) {
      const kp = this.newKick(def);
      f = forecast(kp, this.wind, mulberry32(hashString(`${def.id}:${Math.round(kp.los)}`)));
      this.kickCast.set(def.id, f);
    }
    return f;
  }

  private toCall(mode: CallMode = 'normal'): void {
    if (mode === 'pat' && this.mustGoForTwo()) mode = 'try';
    this.screen = 'call';
    this.callMode = mode;
    this.play = null;
    this.subs = null;
    this.subNote = null;
    this.subHold = false;
    this.huddleLineup = this.lineup;
    this.checkDone = false;
    this.checkNote = null;
    this.kick = null;
    this.kicker = null;
    this.applied = null;
    this.setKickLook(mode);
    this.cam.setZoom(1, 1, { x: this.drive.los, y: this.drive.ballY });
    // The CPU defense's identity: its own call mix (more zero blitz on third and long if that's who it is) and press rates.
    const ident = defIdentity(this.cpu, this.dcOf(this.cpu));
    const toGo = this.drive.firstDownX - this.drive.los;
    // The clock and score too: prevent against a late score, a sell-out against the clock running out.
    const sit = this.userSituation();
    if (this.brain && mode === 'normal') {
      // The DC's call with what he's learned, and maybe a line about it for the user.
      const pick = callFor(this.brain, ident, this.drive.down, toGo, OPP_GOAL - this.drive.los, this.rng, sit);
      this.defCall = pick.call;
      this.defTags = pick.tags;
      this.dcNote = headline(this.brain, playName) ?? this.dcNote;
    } else {
      this.defCall = pickDefCall(this.rng, situationMix(ident, this.drive.down, toGo, OPP_GOAL - this.drive.los, undefined, false, sit));
      this.defTags = preventLevel(sit) ? { prevent: true } : {};
    }
    // A line game on a 4-man rush, as often as this defense runs them (`IDENTITY.games`).
    if (mode === 'normal' && !this.defTags.prevent && rushers(this.defCall) === 4) {
      const game = pickLineGame(this.rng, ident);
      if (game) this.defTags = { ...this.defTags, game };
    }
    const pr = ident.press;
    this.press = { CB1: this.rng() < pr.CB1, CB2: this.rng() < pr.CB2, NB: this.rng() < pr.NB };
    // Some snaps it shows one look and spins to its call at the snap (never in prevent or on a try).
    const disguises = !(this.seasonGame && this.season?.config.disguises === false);
    this.disguise =
      disguises && mode === 'normal' && !this.defTags.prevent && this.rng() < ident.disguise ? pickDisguise(this.rng, this.defCall, sticks(toGo) >= 1) : null;
    if (mode === 'pat' || mode === 'try') this.tab = Math.min(this.tab, 2);
    readyForPlay(this.clock);
    // Inside two minutes of a half and not ahead: go no-huddle, once, so the user can still huddle up.
    if (mode === 'normal' && inTwoMinute(this.clock) && this.score.user <= this.score.cpu && this.autoHurryQ !== this.clock.quarter) {
      this.tempo = 'hurry';
      this.autoHurryQ = this.clock.quarter;
    }
    this.cam.follow(this.spotX(), 0.4);
  }

  /** Where the ball sits between plays: the line of scrimmage, or the tee before a kickoff. */
  /** The RUN ASSIST setting for this game: the dynasty's in a season game, the exhibition's otherwise. */
  private runAssist(): RunAssist {
    return this.seasonGame && this.season ? this.season.config.runAssist ?? 'FULL' : this.exhibitionAssist;
  }

  private spotX(): number {
    return this.callMode === 'kickoff' ? this.kickoffLine : this.drive.los;
  }

  /** Tabs on the call screen in this mode (none for the PAT choice and kickoffs). */
  private tabs(): typeof PLAY_TABS {
    if (this.callMode === 'normal') return PLAY_TABS;
    if (this.callMode === 'try') return PLAY_TABS.filter((t) => t.kind !== 'st');
    return [];
  }

  private cards(): Card[] {
    switch (this.callMode) {
      case 'pat':
        return [{ kind: 'kick', def: kickDef('xp') }, { kind: 'twoPt' }];
      case 'kickoff':
        return KICKOFF_CALLS.map((def) => ({ kind: 'kick', def }));
      default: {
        const tab = this.tabs()[this.tab];
        // Overtime has no punts: kick a field goal or go for it.
        if (tab.kind === 'st') {
          const kicks: Card[] = ST_TAB.filter((def) => !this.ot || def.unit === 'fg').map((def) => ({ kind: 'kick', def }));
          // The clock plays, in regulation (overtime is untimed).
          return this.ot ? kicks : [...kicks, { kind: 'kneel' }, { kind: 'spike' }];
        }
        const list = this.chipPlays();
        const page = Math.min(this.page, this.pageCount() - 1);
        return list.slice(page * PAGE, page * PAGE + PAGE).map((def) => ({ kind: 'play', def }));
      }
    }
  }

  /** The current playbook tab's plays, or null on a tab without plays (special teams, PAT, kickoff). */
  private tabPlays(): PlayDef[] | null {
    if (this.callMode === 'pat' || this.callMode === 'kickoff') return null;
    const tab = this.tabs()[this.tab];
    return tab && tab.kind !== 'st' ? playsOfKind(tab.kind, this.book) : null;
  }

  /** The chip in use on this tab: STARRED if the tab has starred plays, else the 11 package, until the user picks one. */
  private chipIndex(): number {
    const plays = this.tabPlays();
    if (!plays) return 0;
    const chips = chipsFor(plays);
    const n = chips.length;
    const starredHere = plays.some((p) => this.starred.has(p.id));
    // Opens on STARRED if the tab has stars, else the base package (11), else the first one.
    const base = Math.max(1, chips.indexOf('11'));
    return Math.min(this.chip[this.tab] ?? (starredHere || n < 2 ? 0 : base), n - 1);
  }

  /** Plays under the current chip, before paging. */
  private chipPlays(): PlayDef[] {
    const plays = this.tabPlays() ?? [];
    const f = chipsFor(plays)[this.chipIndex()];
    return f === 'starred' ? plays.filter((p) => this.starred.has(p.id)) : packagePlays(plays, f);
  }

  private pageCount(): number {
    return Math.max(1, Math.ceil(this.chipPlays().length / PAGE));
  }

  private chipRects(): { x: number; y: number; w: number; h: number }[] {
    const plays = this.tabPlays();
    if (!plays) return [];
    const widths = chipsFor(plays).map((f) => chipLabel(f).length * 8 + 8 + (f === 'starred' ? STAR_ICON_W : 0));
    const gap = 4;
    // Too many formations for one row: show the run of chips around the current one that fits (the
    // rest are off the row, marked with arrows), and A/D scrolls it.
    const [lo, hi] = chipWindow(widths, gap, this.chipIndex());
    const shown = widths.slice(lo, hi + 1);
    let x = (VIEW_W - (shown.reduce((a, b) => a + b, 0) + gap * (shown.length - 1))) / 2;
    return widths.map((w, i) => {
      if (i < lo || i > hi) return { x: -1000, y: CHIP_Y, w: 0, h: 0 };
      const r = { x, y: CHIP_Y, w, h: CHIP_H };
      x += w + gap;
      return r;
    });
  }

  private updateCall(dt: number, input: Input): void {
    if (this.toFlash > 0) this.toFlash -= dt;
    // The clocks run while the user subs: a slow change is a delay of game (docs/SUBS.md). In a timeout they don't.
    if (!this.timeout && this.tickBetweenPlays(dt)) {
      this.subs = null;
      return;
    }
    if (this.subs) {
      this.updateSubs(input);
      return;
    }
    // T: a timeout. Space ends one.
    if (this.timeout && input.hit('Space')) {
      this.endTimeout();
      return;
    }
    if (!this.timeout && this.callMode !== 'kickoff' && input.hit('KeyT') && this.userTimeout()) return;
    if (!this.watchOnly && (input.hit('KeyU') || (input.mouse.pressed && inBox(SUBS_CHIP, input.mouse.x, input.mouse.y)))) {
      input.mouse.pressed = false;
      this.subs = newSubsView(this.callMode === 'kickoff' ? 'def' : 'off');
      return;
    }
    if (input.hit('KeyH') && !this.subHold) this.tempo = this.tempo === 'hurry' ? 'normal' : 'hurry';
    const tabs = this.tabs();
    const n = tabs.length;
    if (n) {
      const tabWas = this.tab;
      if (input.hit('KeyQ')) this.tab = (this.tab + n - 1) % n;
      if (input.hit('KeyE', 'Tab')) this.tab = (this.tab + 1) % n;
      if (input.hit('KeyF')) this.flipCall = !this.flipCall;
      if (this.tab !== tabWas) this.page = 0;
    }
    const chips = this.chipRects();
    if (chips.length) {
      // A/D or the wheel: formation chip. W/S: page within it.
      const step = (input.hit('KeyD') ? 1 : 0) - (input.hit('KeyA') ? 1 : 0) + input.mouse.flip;
      if (step) {
        this.chip[this.tab] = (this.chipIndex() + step + chips.length) % chips.length;
        this.page = 0;
      }
      const pages = this.pageCount();
      const pg = Math.min(this.page, pages - 1);
      if (input.hit('KeyS')) this.page = (pg + 1) % pages;
      if (input.hit('KeyW')) this.page = (pg + pages - 1) % pages;
    }
    if (this.callMode === 'try' && !this.mustGoForTwo() && input.hit('Escape', 'Backspace')) {
      this.callMode = 'pat';
      return;
    }
    // K: victory formation. X: spike it. Regulation snaps only.
    if (this.callMode === 'normal' && !this.ot && !this.drive.try) {
      const clockPlay = input.hit('KeyK') ? 'kneel' : input.hit('KeyX') ? 'spike' : null;
      if (clockPlay) {
        this.endTimeout();
        this.startClockPlay(clockPlay);
        return;
      }
    }
    const { x, y } = input.mouse;
    this.callMouse = { x, y };
    if (input.mouse.pressed) {
      for (let i = 0; i < n; i++) {
        if (inRect(x, y, tabRect(i, n)) && this.tab !== i) {
          this.tab = i;
          this.page = 0;
        }
      }
      chips.forEach((r, i) => {
        if (inRect(x, y, r)) {
          this.chip[this.tab] = i;
          this.page = 0;
        }
      });
    }
    const cards = this.cards();
    this.hover = -1;
    for (let i = 0; i < cards.length; i++) if (inRect(x, y, cardRect(i))) this.hover = i;
    let chosen = -1;
    for (let i = 0; i < cards.length; i++) if (input.hit(`Digit${i + 1}`, `Numpad${i + 1}`)) chosen = i;
    const hc = this.hover >= 0 ? cards[this.hover] : undefined;
    if (input.mouse.pressed && hc?.kind === 'play' && inRect(x, y, starRect(cardRect(this.hover)))) {
      toggleStar(this.starred, hc.def.id); // the card's star saves the play; it doesn't call it
      return;
    }
    if (input.mouse.pressed && this.hover >= 0) chosen = this.hover;
    if (chosen >= 0) {
      input.mouse.pressed = false; // the click that picks a kick must not start its aim
      const c = cards[chosen];
      if (c.kind !== 'twoPt') this.endTimeout();
      if (c.kind === 'play') this.startPlay(c.def);
      else if (c.kind === 'kick') this.startKick(c.def);
      else if (c.kind === 'kneel' || c.kind === 'spike') this.startClockPlay(c.kind);
      else {
        this.callMode = 'try';
        this.tab = 0;
      }
    }
    this.cam.follow(this.spotX(), 0.4);
  }

  /** How much the next snap matters: the down, the red zone, late and close; a field goal counts its distance. */
  private snapLeverage(fg = false): number {
    const d = this.drive;
    const late = lateAndClose(this.clock.quarter, this.score.user - this.score.cpu);
    return leverage(d.down, OPP_GOAL - d.los, late, fg ? fgDistance(d.los, OPP_GOAL) : undefined);
  }

  /** A new drive for the user: the hard counts come back. */
  private freshDrive(start: number): Drive {
    this.hardCountsLeft = HARD_COUNT.perDrive;
    return startDrive(start);
  }

  /** The defense jumped on the hard count: 5 yards (half the distance inside the 10), a first down if it gets there. */
  private offsidePenalty(): void {
    this.play = null;
    const d = this.drive;
    const los = d.los + Math.min(5, (OPP_GOAL - d.los) / 2);
    const first = los >= d.firstDownX;
    this.drive = { ...d, los, ...(first ? { down: 1, firstDownX: Math.min(OPP_GOAL, los + 10) } : {}) };
    adminStop(this.clock);
    const yds = Math.round(los - d.los);
    this.notify({
      title: 'OFFSIDE, DEFENSE', sub: `${yds === 5 ? '5-yard' : 'Half the distance'} penalty. ${first ? 'First down' : 'Replay the down'}`,
      extra: downDistance(this.drive), color: '#ffd23f',
    });
    this.showNotices('call');
  }

  private startPlay(def: PlayDef): void {
    // The presnap check: the defense sees the personnel and formation (not the play), once a snap.
    if (!this.checkDone && this.brain && this.callMode === 'normal' && !this.drive.try && this.defCall) {
      this.checkDone = true;
      const d = this.drive;
      const c = checkFor(this.brain, defIdentity(this.cpu, this.dcOf(this.cpu)), def, this.defCall, d.down, d.firstDownX - d.los, OPP_GOAL - d.los, this.userSituation());
      if (c) {
        this.defCall = c;
        this.disguise = null; // a late check is played straight
        if (this.defTags.game && rushers(c) !== 4) this.defTags = { ...this.defTags, game: undefined };
        this.checkNote = "THEY CHECKED: THEY'VE SEEN THIS LOOK";
      }
    }
    // Everyone plays this snap with his confidence at its leverage.
    this.snapLev = this.snapLeverage();
    this.snapAt = null;
    const learn = this.brain && !this.drive.try;
    this.snapAntic = learn ? anticFor(this.brain!, this.defPrc()) : undefined;
    this.snapReads = learn ? leansFor(this.brain!, this.defPrc(), this.defCall!, def, this.snapSit()) : undefined;
    this.snapShifted = false;
    this.snapFlip = this.flipCall;
    this.play = this.buildPlay(def, this.flipCall);
    this.flipCall = false;
    this.audibleOpen = false;
    this.screen = 'play';
    this.zoomFor(def);
  }

  /** Down, distance and the goal, for the leans. */
  private snapSit() {
    return { down: this.drive.down, toGo: this.drive.firstDownX - this.drive.los, yardsToGoal: OPP_GOAL - this.drive.los };
  }

  private zoomFor(def: PlayDef): void {
    const run = def.kind === 'run';
    this.cam.setZoom(run ? RUN_ZOOM.x : 1, run ? RUN_ZOOM.y : 1, { x: this.drive.los, y: this.drive.ballY });
  }

  /** The snap on the field: this play against the defense's call as it stands, carried over from `from` on an audible. */
  private buildPlay(def: PlayDef, flip: boolean, from?: Play): Play {
    const learn = this.brain && !this.drive.try;
    return new Play({
      offTeam: this.user,
      defTeam: this.cpu,
      homeId: this.homeId,
      // The user's QB: when he's shaken, his nerves are aim lag rather than lost accuracy.
      offRoster: clutchRoster(this.userRoster, this.snapLev, true),
      defRoster: clutchRoster(this.cpuRoster, this.snapLev),
      aimNerves: shakenAimLag(this.userRoster.QB?.conf ?? 0, this.snapLev),
      autoGive: true,
      play: def,
      defCall: this.defCall!,
      press: this.press,
      tags: this.defTags,
      habits: learn ? this.brain!.habits : undefined,
      antic: this.snapAntic,
      reads: this.snapReads,
      los: this.drive.los,
      ballY: this.drive.ballY,
      flip,
      disguise: this.disguise,
      ...(from ? { from } : {}),
      rng: this.rng,
    });
  }

  /**
   * The plays the user can audible to: his book in the personnel on the field (no subs once the huddle breaks),
   * the formation he's in first, then formation by formation. `kind` narrows it to a tab.
   */
  private audiblePlays(kind: AudibleKind): PlayDef[] {
    const now = this.play!.playDef;
    const pers = personnelOf(now.formation);
    const pool = this.book.filter((p) => p.kind !== 'st' && (kind === 'all' || p.kind === kind));
    const pkg = packagePlays(pool, pers);
    return [...pkg.filter((p) => p.formation === now.formation), ...pkg.filter((p) => p.formation !== now.formation)];
  }

  /**
   * An audible to `def` (flipped or not) before the snap. A quiet check (nobody moves) is hidden: the defense stays
   * as it is. A shift is seen: the defense realigns to it, the DC may re-check in his package (`recheckFor`), and
   * the players re-read the new look (`releanFor`). The play clock keeps running.
   */
  private audible(def: PlayDef, flip: boolean): void {
    const from = this.play!;
    let next = this.buildPlay(def, flip, from);
    if (next.shift && this.brain && !this.drive.try) {
      const d = this.drive;
      const c = recheckFor(this.brain, defIdentity(this.cpu, this.dcOf(this.cpu)), def, this.defCall!, d.down, d.firstDownX - d.los, OPP_GOAL - d.los, this.clock.play, this.userSituation());
      if (c) {
        this.defCall = c;
        this.disguise = null; // a late check is played straight
        if (this.defTags.game && rushers(c) !== 4) this.defTags = { ...this.defTags, game: undefined };
      }
      this.checkNote = c ? 'THEY CHECKED AFTER THE SHIFT' : 'THEY REALIGN TO THE SHIFT';
      this.snapReads = releanFor(this.brain, this.defPrc(), this.defCall!, def, this.snapSit(), this.snapReads);
      next = this.buildPlay(def, flip, from);
    } else if (next.shift) {
      this.checkNote = null;
    }
    if (next.shift) this.snapShifted = true;
    this.snapFlip = flip;
    this.play = next;
    this.zoomFor(def);
  }

  private audView(): AudibleView {
    const now = this.play!.playDef;
    return {
      plays: this.audiblePlays(AUDIBLE_TABS[this.audTab].kind), page: this.audPage, tab: this.audTab, hover: this.audHover,
      now, flip: this.snapFlip, pers: personnelOf(now.formation),
    };
  }

  /** The audible picker's input. True when it audibled (the snap on the field is a new `Play`). */
  private updateAudible(input: Input): boolean {
    const n = AUDIBLE_TABS.length;
    if (input.hit('KeyQ')) { this.audTab = (this.audTab + n - 1) % n; this.audPage = 0; }
    if (input.hit('KeyE', 'Tab')) { this.audTab = (this.audTab + 1) % n; this.audPage = 0; }
    const v = this.audView();
    const pages = Math.max(1, Math.ceil(v.plays.length / AUDIBLE_PAGE));
    const step = (input.hit('KeyS') ? 1 : 0) - (input.hit('KeyW') ? 1 : 0);
    if (step) this.audPage = (Math.min(this.audPage, pages - 1) + step + pages) % pages;
    if (input.mouse.flip) this.audPage = Math.max(0, Math.min(pages - 1, this.audPage + input.mouse.flip));
    const cards = audiblePage({ ...v, page: this.audPage });
    const { x, y } = input.mouse;
    this.audHover = -1;
    for (let i = 0; i < cards.length; i++) if (inRect(x, y, audibleCardRect(i))) this.audHover = i;
    let chosen = -1;
    for (let i = 0; i < cards.length; i++) if (input.hit(`Digit${i + 1}`, `Numpad${i + 1}`)) chosen = i;
    if (input.mouse.pressed && this.audHover >= 0) chosen = this.audHover;
    input.mouse.pressed = false; // a click in the picker never snaps
    if (input.hit('KeyF')) {
      this.audibleOpen = false;
      this.audible(v.now, !this.snapFlip); // the same play to the other side: a shift
      return true;
    }
    if (chosen < 0) return false;
    this.audibleOpen = false;
    const p = cards[chosen];
    if (p === v.now) return false;
    // Keep the strength where it is (a play's own flip rule would mirror it: that's for F).
    this.audible(p, resolvePlay(p, this.drive.ballY, false).mirrored !== this.play!.resolved.mirrored);
    return true;
  }

  /** The CPU defenders' play recognition, by slot, for their leans. */
  private defPrc(): Partial<Record<string, number>> {
    return Object.fromEntries(DEF_SLOTS.map((sl) => [sl, this.cpuRoster[sl]?.r.prc ?? 60]));
  }

  /** The CPU defense watches the snap the user just ran. */
  private observeSnap(play: Play, o: PlayOutcome): void {
    if (!this.brain) return;
    const d = this.drive;
    const gain = Math.round((o.type === 'td' ? OPP_GOAL : o.spot) - d.los);
    const toGo = Math.round(d.firstDownX - d.los);
    const turnover = o.type === 'int' || o.type === 'pick6' || o.type === 'fumble';
    const success = successful({ gain, pass: play.playDef.kind !== 'run', down: d.down, toGo, ...(o.type === 'sack' ? { sack: true } : {}), ...(turnover ? { turnover: true } : {}) });
    observe(this.brain, {
      play: play.playDef, call: play.defCall, down: d.down, toGo, yardsToGoal: OPP_GOAL - d.los, gain, success,
      scrambled: play.scramble, kept: play.kept, air: play.ballTarget && play.thrown ? play.ballTarget.x - d.los : 0,
      handedOff: play.handedOff, lane: laneOf(play), tags: play.tags, target: play.thrown ? play.intended?.slot ?? null : null,
      lost: turnover || o.type === 'sack',
      throw: play.throwRecord(gain), antic: Object.fromEntries([...play.anticLog].map(([d, r]) => [d.slot, r])),
      ...(this.snapShifted ? { shifted: true } : {}),
    });
  }

  /**
   * A kneel or a spike: no snap on the field, just the clock and the down. A kneel snaps with the play clock run
   * down (`KNEEL_AT`) and loses a yard with the clock running; a spike snaps as soon as the line is set
   * (`SPIKE_AT`) and stops it. The DC doesn't learn from either.
   */
  private startClockPlay(kind: 'kneel' | 'spike'): void {
    const d = this.drive;
    const kneel = kind === 'kneel';
    this.play = null;
    this.snapLev = 0;
    runoffAtSnap(this.clock, kind);
    snapClock(this.clock);
    this.snapAt = this.atNow();
    this.clock.time = Math.max(0, this.clock.time - (kneel ? KNEEL_SECS : SPIKE_SECS));
    const o: PlayOutcome = kneel
      ? { type: 'tackle', spot: Math.max(d.los - 1, OWN_GOAL + 0.5), spotY: d.ballY, text: 'KNEEL', sub: 'Victory formation', color: '#ffffff' }
      : { type: 'incomplete', spot: d.los, spotY: d.ballY, text: 'SPIKE', sub: 'Clock stopped', color: '#ffffff' };
    // A kneel is graded as the sims grade it; a spike is no football rep (as `driveLog` drops it).
    if (kneel) this.logSnap(false, o);
    this.creditClockSnap(kind, o);
    const a = applyOutcome(d, o);
    afterPlay(this.clock, o.type, false);
    this.cpuTimeoutAfter(a);
    this.storySnapResult(a);
    this.applied = a;
    this.notify({
      title: kneel ? 'KNEEL DOWN' : 'SPIKE', sub: kneel ? 'Victory formation. The clock keeps running' : 'Ball spiked. The clock is stopped',
      extra: a.change.kind === 'none' ? downDistance(a.drive) : '', color: '#9ad7ff',
    });
    if (this.timeout?.by === 'cpu') this.timeoutNotice('cpu');
    if (a.change.kind !== 'none') {
      this.handleChange(a);
      return;
    }
    this.drive = a.drive;
    if (this.clock.time <= 0) this.periodOver();
    else this.showNotices('call');
  }

  /** The user's kick play for `def`, with the CPU's look on punts and kickoffs. */
  private newKick(def: KickDef, rng: Rng = this.rng): KickPlay {
    const kickoff = def.unit === 'kickoff';
    const auto = def.unit === 'punt' || kickoff;
    return new KickPlay({
      kickTeam: this.user,
      recvTeam: this.cpu,
      homeId: this.homeId,
      kickRoster: clutchRoster(this.userRoster, this.snapLev),
      recvRoster: clutchRoster(this.cpuRoster, this.snapLev),
      def,
      los: kickoff ? this.kickoffLine : this.drive.los,
      ballY: kickoff ? FIELD_W / 2 : this.drive.ballY,
      wind: this.wind,
      rng,
      ...(auto ? { ret: this.kickLook } : {}),
      ...(def.unit === 'punt' && this.drive.down === 4 ? { fake: { toGo: Math.round(this.drive.firstDownX - this.drive.los) } } : {}),
    });
  }

  private startKick(def: KickDef): void {
    this.cam.setZoom(1, 1, { x: this.drive.los, y: this.drive.ballY });
    const place = def.unit === 'fg' || def.unit === 'xp';
    this.snapLev = place ? this.snapLeverage(true) : 0;
    this.kick = this.newKick(def);
    // Punts and kickoffs: the user called it, the kicker kicks it.
    this.kicker = place ? null : new CpuKicker(this.kick, this.wind, this.rng);
    if (def.onside) this.onsides++;
    this.kickFast = false;
    this.applied = null;
    this.screen = 'kick';
  }

  /** Watching kicks, or straight to the result (the KICKS setting; exhibitions watch). */
  private kicksFast(): boolean {
    return this.seasonGame && this.season ? this.season.config.kicks === 'result' : false;
  }

  /**
   * Huddle time: runs the play clock (and the game clock if it's running).
   * Returns true if time ran out and the game moved on (end of quarter or delay of game).
   */
  private tickBetweenPlays(dt: number): boolean {
    if (this.callMode === 'kickoff') return false; // the kicking team sets up on the referee's signal
    tickBetween(this.clock, dt);
    if (this.callMode === 'normal' && this.clock.time <= 0) {
      this.play = null;
      this.periodOver();
      return true;
    }
    if (this.clock.play <= 0) {
      this.play = null;
      const before = this.drive.los;
      this.drive = { ...this.drive, los: penaltySpot(before, OWN_GOAL) };
      adminStop(this.clock);
      const yds = Math.round(before - this.drive.los);
      this.notify({
        title: 'DELAY OF GAME', sub: `${yds === 5 ? '5-yard' : 'Half the distance'} penalty. Replay the down`,
        extra: downDistance(this.drive), color: '#ffd23f',
      });
      this.kick = null;
      this.showNotices(this.callMode === 'normal' ? 'call' : 'pat');
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ live play

  private updatePlay(dt: number, input: Input): void {
    const play = this.play!;
    if (play.phase === 'presnap') {
      if (this.tickBetweenPlays(dt)) return;
      // Esc: the audible picker over the field, within the personnel on it; the play clock keeps running.
      if (input.hit('Escape', 'Backspace')) {
        this.audibleOpen = !this.audibleOpen;
        this.audPage = 0;
        this.audHover = -1;
      }
      play.clockLeft = this.clock.play;
      // T: a timeout from the line, back to the huddle (it saves a delay of game too).
      if (!this.audibleOpen && input.hit('KeyT') && this.userTimeout()) {
        this.play = null;
        this.toCall(this.callMode);
        return;
      }
      if (this.audibleOpen) {
        if (this.updateAudible(input)) return;
      } else if (input.hit('KeyM') && !play.shifting()) play.startMotion();
      if (!this.audibleOpen && input.hit('KeyH') && this.hardCountsLeft > 0 && !this.drive.try && play.canSnap()) {
        this.hardCountsLeft--;
        this.clock.play = Math.max(0.1, this.clock.play - HARD_COUNT.clock);
        if (play.hardCount()) {
          this.offsidePenalty();
          return;
        }
      }
      const snapKey = !this.audibleOpen && (input.hit('Space') || input.mouse.pressed);
      // A jet play: the snap key sends the jet man; the ball's snapped as he gets to his spot.
      if (snapKey && play.startJet()) {
        input.mouse.pressed = false;
      } else if ((snapKey || play.jetDue()) && play.canSnap()) {
        play.snap();
        if (!this.drive.try) {
          runoffAtSnap(this.clock, this.tempo); // tries are untimed
          snapClock(this.clock);
        }
        this.snapAt = this.atNow();
        input.mouse.pressed = false; // the snap click must not start an aim
      }
    }
    play.update(dt, input, this.cam);
    this.stepQbVision(play, dt);
    // Where the snap falls in the game, if it went off some other way than the snap key.
    if (!this.snapAt && play.phase !== 'presnap') this.snapAt = this.atNow();
    if (this.liveBox) {
      if (this.tapeRec?.play !== play) this.tapeRec = newRecorder(play);
      const scored = play.outcome?.type === 'td' || play.outcome?.type === 'pick6';
      if (play.phase !== 'over' || play.overTime < (scored ? TAPE.scoreTail : TAPE.tail)) recordFrame(this.tapeRec, dt);
    }
    if (play.phase !== 'presnap' && play.phase !== 'over' && !this.drive.try) tickLive(this.clock, dt);

    const lead = play.aim ? 0.22 : play.phase === 'run' ? 0.4 : play.phase === 'air' ? 0.45 : 0.35;
    this.cam.follow(play.focusX(), lead);
    if (play.playDef.kind === 'run') this.cam.zoomFollow(play.carrier?.pos ?? play.ball.pos);

    if (play.phase === 'over' && play.outcome) {
      if (!this.applied) {
        if (this.drive.try) {
          this.applied = applyTry(this.drive, play.outcome);
          this.storyTry(play, this.applied.userPoints);
        } else {
          this.logSnap(play.playDef.kind !== 'run', play.outcome, play);
          this.creditSnap(play, play.outcome);
          this.observeSnap(play, play.outcome);
          this.applied = applyOutcome(this.drive, play.outcome);
          afterPlay(this.clock, play.outcome.type, this.applied.headline === 'FIRST DOWN');
          if (play.outcome.type === 'td') adminStop(this.clock); // a score stops the clock
          else this.cpuTimeoutAfter(this.applied);
        }
        this.score.user += this.applied.userPoints;
        this.score.cpu += this.applied.cpuPoints;
        if (!this.drive.try) this.storySnapResult(this.applied);
      } else if (!this.drive.try) {
        tickBetween(this.clock, dt);
      }
      const skip = play.overTime > 0.6 && (input.hit('Space', 'Enter') || input.mouse.pressed);
      if (play.overTime > 2.6 || skip) this.handleChange(this.applied);
    }
  }

  // ------------------------------------------------------------ kicks

  private updateKick(dt: number, input: Input): void {
    if (this.cpuKick) {
      this.updateCpuKick(dt, input);
      return;
    }
    const kp = this.kick!;
    if (kp.phase === 'presnap') {
      if (this.tickBetweenPlays(dt)) return;
      if (input.hit('Escape', 'Backspace')) {
        this.screen = 'call'; // back to the call screen; the play clock keeps running
        this.kick = null;
        return;
      }
      // T: a timeout before the kick (the kicking team's), back to the call screen.
      if (kp.unit !== 'kickoff' && !this.kicker?.started && input.hit('KeyT') && this.userTimeout()) {
        this.kick = null;
        this.kicker = null;
        this.toCall(this.callMode);
        return;
      }
      // The CPU kicker goes once the look has been on screen a moment (SPACE goes now).
      const k = this.kicker;
      if (k && !k.started && (kp.time >= KICK_SHOW || input.hit('Space', 'Enter') || input.mouse.pressed)) {
        k.start();
        if (kp.unit === 'punt') {
          runoffAtSnap(this.clock, this.tempo);
          snapClock(this.clock);
        }
        input.mouse.pressed = false;
        if (this.kicksFast()) this.kickFast = true;
      }
    } else if (this.kicker && kp.phase !== 'over' && !this.kickFast && (input.hit('Space', 'Enter') || input.mouse.pressed)) {
      // Skip: run it to the whistle.
      this.kickFast = true;
      input.mouse.pressed = false;
    }
    const was = kp.phase;
    // Once it's over the kick still ticks (its `overTime` moves the game on), so the kicker's loop is skipped.
    const over = () => kp.phase === 'over';
    if (this.kicker && !over()) {
      // Fast: the whole kick in one frame (the clock runs as it would have).
      const steps = this.kickFast && kp.phase !== 'presnap' ? Math.ceil(30 / STEP) : 1;
      for (let i = 0; i < steps && !over(); i++) {
        const step = steps > 1 ? STEP : dt;
        this.kicker.step();
        kp.update(step, AUTO_INPUT);
        if (steps > 1 && kp.clockRunning()) tickLive(this.clock, step);
      }
      if (steps > 1) {
        const f = kp.focus();
        this.cam.follow(f.x, f.lead);
      }
    } else kp.update(dt, this.kicker ? AUTO_INPUT : input);
    if (was === 'presnap' && kp.phase !== 'presnap' && kp.unit === 'fg') {
      runoffAtSnap(this.clock, this.tempo);
      snapClock(this.clock);
    }
    if (kp.clockRunning() && !(this.kicker && this.kickFast)) tickLive(this.clock, dt);
    const f = kp.focus();
    this.cam.follow(f.x, f.lead);

    if (kp.phase === 'over' && kp.outcome) {
      if (!this.applied) {
        this.logKick(kp.outcome);
        this.applied = applyKick(this.drive, kp.outcome);
        if (kp.unit === 'kickoff') this.kickoffLine = KICKOFF_LINE;
        this.score.user += this.applied.userPoints;
        this.score.cpu += this.applied.cpuPoints;
        this.storyKick(kp.outcome, this.applied);
        // Every kick ends in a score or a change of possession: the clock stops until the next snap.
        adminStop(this.clock);
      } else if (kp.unit !== 'xp') {
        tickBetween(this.clock, dt);
      }
      const skip = kp.overTime > 0.6 && (input.hit('Space', 'Enter') || input.mouse.pressed);
      if (kp.overTime > 2.8 || skip) this.handleChange(this.applied);
    }
  }

  /** Move the game on after a play or kick: next down, try, kickoff, or a change of possession. */
  private handleChange(a: Applied): void {
    const c = a.change;
    if (this.brain && c.kind !== 'none' && c.kind !== 'pat') {
      newDrive(this.brain);
      this.dcNote = null;
    }
    if (this.ot) {
      this.otChange(a);
      return;
    }
    switch (c.kind) {
      case 'none':
        this.drive = a.drive;
        if (this.clock.time <= 0) this.periodOver();
        else if (this.timeout?.by === 'cpu') {
          // The CPU stopped the clock at the whistle.
          this.timeoutNotice('cpu');
          this.showNotices('call');
        } else this.toCall();
        return;
      case 'pat':
        // The try happens even with no time left, unless the six won the game on the last play (NCAA).
        if (this.userTryMoot()) {
          this.endRegulation();
          return;
        }
        this.drive = { los: OPP_GOAL - 3, ballY: FIELD_W / 2, down: 1, firstDownX: OPP_GOAL, try: true };
        this.toCall('pat');
        return;
      case 'kickoff':
        this.drive = this.freshDrive(25);
        this.kickOffNext();
        return;
      case 'pick6':
      case 'returnTd': {
        this.drive = this.freshDrive(25);
        adminStop(this.clock);
        const sub = c.kind === 'pick6' ? 'Pick six' : c.sub;
        this.notify({ title: `${this.cpu.abbr} SCORES`, sub, extra: this.scoreLine() });
        // Then the CPU's try, even with no time left, unless the six won the game on the last play (NCAA).
        const q = this.clock.quarter;
        if (!(this.clock.time <= 0 && q >= 4 && this.score.cpu > this.score.user)) this.cpuTry(null, lateAndClose(q, this.score.user - this.score.cpu));
        if (this.clock.time <= 0) this.periodOver();
        else {
          this.pendingCpuKick = { unit: 'kickoff', yard: KICKOFF_FROM };
          this.showNotices('cpuKick');
        }
        return;
      }
      case 'safety':
        // The user free-kicks from his own 20 (NCAA).
        this.drive = this.freshDrive(25);
        this.kickoffLine = OWN_GOAL + SAFETY_KICK_FROM;
        this.kickOffNext();
        return;
      default:
        break;
    }
    const cpuStart = c.cpuStart;
    if (this.clock.time > 0) {
      this.cpuDrive(cpuStart);
      return;
    }
    // Time ran out on the play that ended the possession.
    if (this.clock.quarter === 1 || this.clock.quarter === 3) {
      this.endQuarterNotice();
      nextQuarter(this.clock);
      this.cpuDrive(cpuStart);
    } else {
      this.periodOver();
    }
  }

  /** The user's touchdown won the game on the last play of regulation: no try (NCAA). */
  private userTryMoot(): boolean {
    return !this.ot && this.clock.time <= 0 && this.clock.quarter >= 4 && this.score.user > this.score.cpu;
  }

  /** The user scored: kick off, unless the scoring play ended the half or the game. */
  private kickOffNext(): void {
    if (this.clock.time > 0) {
      this.toCall('kickoff');
      return;
    }
    const q = this.clock.quarter;
    if (q === 1 || q === 3) {
      this.endQuarterNotice();
      nextQuarter(this.clock);
      this.showNotices('kickoff');
    } else if (q === 2) {
      this.halftime();
    } else {
      this.endRegulation();
    }
  }

  // ------------------------------------------------------------ clock flow

  private endQuarterNotice(): void {
    this.notify({
      title: `END OF ${quarterName(this.clock.quarter)} QUARTER`, sub: this.scoreLine(), extra: '', color: '#9ad7ff',
    });
  }

  private scoreLine(): string {
    return `${this.user.abbr} ${this.score.user}  -  ${this.cpu.abbr} ${this.score.cpu}`;
  }

  /** The game clock hit 0:00 with the user due the ball next (or mid-drive). */
  private periodOver(): void {
    const q = this.clock.quarter;
    if (q === 1 || q === 3) {
      this.endQuarterNotice();
      nextQuarter(this.clock);
      this.showNotices('call');
    } else if (q === 2) {
      this.halftime();
    } else {
      this.endRegulation();
    }
  }

  // ------------------------------------------------------------ overtime

  /** Overtime periods played: the live game's, or the watched simulated game's. */
  private otPeriods(): number {
    return Math.max(0, this.clock.quarter - 4);
  }

  /** In overtime, a touchdown's try must be two from the 2nd period on (and the shootout is all tries). */
  private mustGoForTwo(): boolean {
    return !!this.ot && this.otPeriods() >= OVERTIME.mustGoForTwo;
  }

  /** Whether the user has the ball on this overtime possession. */
  private otUserBall(): boolean {
    const ot = this.ot!;
    const userFirst = ot.userFirst === (this.otPeriods() % 2 === 1);
    return ot.turn === 0 ? userFirst : !userFirst;
  }

  /** The 4th quarter is over: the final, or FBS overtime if it's tied (`OVERTIME`, game/rules.ts). */
  private endRegulation(): void {
    if (this.score.user !== this.score.cpu) {
      this.showNotices('final');
      return;
    }
    this.notify({ title: 'END OF REGULATION', sub: this.scoreLine(), extra: 'Tied: going to overtime', color: '#9ad7ff' });
    // The toss winner defers, as nearly every FBS team does, and plays defense first.
    const userToss = this.rng() < 0.5;
    this.ot = { userFirst: !userToss, turn: 0 };
    this.clock.quarter = 5;
    this.to = { user: TIMEOUTS.perOt, cpu: TIMEOUTS.perOt };
    // Untimed from here: the game clock only has to stay off zero.
    this.clock.time = this.clock.qSecs;
    adminStop(this.clock);
    this.notify({
      title: 'OVERTIME', sub: `${userToss ? this.user.abbr : this.cpu.abbr} wins the toss and will play defense first`,
      extra: 'Each team gets the ball at the 25. No clock, no kickoffs', color: '#9ad7ff',
    });
    this.otTurn();
  }

  /** The next overtime possession: the user's on the field, the CPU's simulated. */
  private otTurn(): void {
    if (!this.otUserBall()) {
      this.otCpuTurn();
      return;
    }
    if (this.otPeriods() >= OVERTIME.shootout) {
      this.drive = { los: OPP_GOAL - 3, ballY: FIELD_W / 2, down: 1, firstDownX: OPP_GOAL, try: true };
      this.notify({ title: 'YOUR TWO-POINT TRY', sub: this.scoreLine(), extra: 'One play from the 3', color: '#9ad7ff' });
      this.showNotices('pat');
      return;
    }
    this.drive = this.freshDrive(OVERTIME.start);
    adminStop(this.clock);
    this.notify({ title: 'YOUR BALL', sub: this.scoreLine(), extra: `At the ${fieldLabel(this.drive.los)}`, color: '#9ad7ff' });
    this.showNotices('call');
  }

  /**
   * The CPU's overtime possession, simulated: an untimed drive from the 25, whose touchdown takes the
   * kick in the 1st period and goes for two after that, or one two-point play in the shootout.
   */
  private otCpuTurn(): void {
    const period = this.otPeriods();
    const second = this.ot!.turn === 1;
    if (period >= OVERTIME.shootout) {
      this.cpuTwoPoint();
      this.otNext();
      return;
    }
    // Timeouts go in for the replays' pips: nobody calls one in an untimed period.
    const otClock: DriveClock = {
      timeLeft: Infinity, hurry: false, milk: false, lead: this.score.cpu - this.score.user, ot: second ? 'second' : 'first', timeouts: { off: this.to.cpu, def: this.to.user },
    };
    const frame: DriveFrame = {
      off: this.cpu.id, half: period + 1, left: 0, qSecs: this.clock.qSecs, score: { [this.cpu.id]: this.score.cpu, [this.user.id]: this.score.user }, start: OVERTIME.start,
    };
    this.playCpuDrive(OVERTIME.start, otClock, frame, (r, shown) => this.otCpuDone(period, second, r, shown));
  }

  private otCpuDone(period: number, second: boolean, r: { sim: EngineDrive; plays: SimPlay[]; credit: DriveCredit; snaps: (EngineSnap | undefined)[] }, shown: DriveShown): void {
    const { sim, plays, credit, snaps } = r;
    this.liveDrives?.push(this.withSubs(driveLog(this.cpu.id, plays, sim, true, credit.snaps, this.cpuMade(plays, snaps))));
    // The drive sim's touchdown has the kick in it. Going second, a lead after the six ends the game;
    // otherwise kick in the 1st overtime (unless only two ties it) and go for two after that.
    const td = sim.result === 'TOUCHDOWN';
    const six = this.score.cpu + 6;
    const walkOff = td && second && six > this.score.user;
    const kick = td && !walkOff && period < OVERTIME.mustGoForTwo && !(second && this.score.user - six === 2);
    // The kick is good by the kicker's accuracy, as in regulation (`cpuTry`); the drive's log has it, always good.
    const made = kick && this.cpuXpMade(true);
    const log = td ? this.liveDrives?.[this.liveDrives.length - 1]?.plays : undefined;
    const xpAt = log ? log.findIndex((p) => p.kick?.unit === 'xp') : -1;
    if (xpAt >= 0) {
      if (!kick) log!.splice(xpAt, 1); // going for two, or no try at all
      else if (!made) log![xpAt].kick!.good = false;
    }
    const points = td ? (made ? 7 : 6) : sim.points;
    const told: StoryDrive = {
      off: this.cpu.id, half: period + 1, left: 0, qSecs: this.clock.qSecs, score: { [this.cpu.id]: this.score.cpu, [this.user.id]: this.score.user },
      start: OVERTIME.start, result: sim.result, points, plays, credit, live: true,
    };
    if (this.liveBox) creditCpuDrive(this.liveBox, sim, plays, credit.snaps, told);
    this.showCpuDrive(told, plays, snaps, shown);
    this.score.cpu += points;
    if (sim.defPoints) {
      // The user's defense scored on the CPU's overtime possession: that ends it (NCAA).
      this.score.user += sim.defPoints === 7 ? 6 : sim.defPoints;
      if (this.liveBox) storyAgainst(this.liveBox, plays[plays.length - 1], sim.defPoints === 7 ? 6 : sim.defPoints, sim.defPoints === 7 ? 'pick6' : 'safety');
      this.notify({ title: `${this.user.abbr} DEFENSE SCORES`, sub: this.scoreLine(), extra: sim.defPoints === 7 ? 'Pick six' : 'Safety', color: '#ffd23f' });
      this.showNotices('final');
      return;
    }
    this.notify({
      title: `${this.cpu.abbr} DRIVE: ${sim.result}`, sub: `${sim.plays} plays, ${sim.yards} yards`,
      extra: kick ? `Extra point is ${made ? 'good' : 'no good'}` : td && !walkOff ? 'Going for two' : '',
    });
    if (td && !walkOff && !kick) this.cpuTwoPoint();
    this.otNext();
  }

  /**
   * A CPU two-point try, simulated (`simTwoPoint`) and shown as a key play: in overtime, or after a
   * regulation touchdown (`at`: that drive's half and the half's seconds when it ended).
   */
  private cpuTwoPoint(at?: { half: number; left: number }): void {
    const lead = this.score.cpu - this.score.user;
    const sit: Situation = at
      ? { down: 1, toGo: 3, yardsToGoal: 3, secsLeft: at.left, qSecs: this.clock.qSecs, finalHalf: at.half >= 1, lead }
      : { down: 1, toGo: 3, yardsToGoal: 3, secsLeft: 0, qSecs: this.clock.qSecs, finalHalf: true, lead, ot: 'second' };
    const r = engineTry(this.cpuOff!, this.userDef!, sit, driveStream(this.rng), { brain: this.userDc, ocBrain: this.cpuOc, record: true, homeId: this.homeId });
    const good = r.good;
    const plays: SimPlay[] = [r.play];
    const told: StoryDrive = {
      off: this.cpu.id, half: at?.half ?? this.otPeriods() + 1, left: at?.left ?? 0, qSecs: this.clock.qSecs,
      score: { [this.cpu.id]: this.score.cpu, [this.user.id]: this.score.user },
      start: 97, result: good ? 'TOUCHDOWN' : 'DOWNS', points: good ? 2 : 0, try: true, plays, live: true,
      credit: { snaps: [engineCredit(r.play, r.snap, starters(this.cpuSquad), starters(this.userSquad))] },
    };
    if (this.liveBox) storyCpuDrive(this.liveBox, told);
    this.showCpuDrive(told, plays, [r.snap]);
    if (good) this.score.cpu += 2;
    this.notify({ title: `${this.cpu.abbr} TWO-POINT TRY: ${good ? 'GOOD' : 'NO GOOD'}`, sub: this.scoreLine(), extra: '', color: good ? '#ff5a5a' : '#ffd23f' });
  }

  /** The CPU's extra point: good by its kicker's accuracy and confidence (`xpOdds`). */
  private cpuXpMade(late: boolean): boolean {
    const k = starters(this.cpuSquad).K;
    const lev = leverage(1, 3, late, PAT.dist);
    return this.rng() < xpOdds(k?.r.kac ?? PAT.mid, unitEdge(teamConf(this.cpuSquad).k, lev));
  }

  /**
   * The try after a CPU touchdown in regulation: the coach reads the two-point chart (`goForTwo`), then
   * either goes for two or kicks. The kick is good by the kicker's accuracy and confidence (`xpOdds`),
   * counts on the touchdown's drive, and is shown as a replay of the kick unless key plays are off.
   * `td` null: the try after a defensive touchdown on the user's snap or kick (a pick six, a return), whose
   * kick counts on that play (`storyDefTry`).
   */
  private cpuTry(td: StoryDrive | null, late: boolean): void {
    const c = this.clock;
    const left = timeLeftInHalf(c);
    const half = c.quarter <= 2 ? 0 : 1;
    // The drive's grades log has the kick in it, always good (`driveLog`): make it the real try.
    const log = td ? this.liveDrives?.[this.liveDrives.length - 1]?.plays : undefined;
    const xpAt = log ? log.findIndex((p) => p.kick?.unit === 'xp') : -1;
    const sit: Situation = {
      down: 1, toGo: 3, yardsToGoal: 3, secsLeft: left, qSecs: c.qSecs, finalHalf: half === 1, lead: this.score.cpu - this.score.user,
    };
    if (goForTwo(sit)) {
      this.notify({ title: `${this.cpu.abbr} GOING FOR TWO`, sub: this.scoreLine(), extra: 'One play from the 3', color: '#9ad7ff' });
      if (xpAt >= 0) log!.splice(xpAt, 1);
      this.cpuTwoPoint({ half, left });
      return;
    }
    const k = starters(this.cpuSquad).K;
    const lev = leverage(1, 3, late, PAT.dist);
    const made = this.cpuXpMade(late);
    if (this.keyLevel('defense') !== 'off') {
      // Shown as its own kick from the score after the six; the story keeps it on the touchdown's drive.
      const play: SimPlay = { gain: 0, explosive: false, turnover: false, down: 1, toGo: 3, yard: 97, t: td ? td.left - left : 0, fg: { dist: PAT.dist, made }, lev };
      const from: StoryDrive = td ?? { off: this.cpu.id, half, left, qSecs: c.qSecs, score: {}, start: 97, result: 'TOUCHDOWN', points: 0, plays: [], credit: { snaps: [] }, live: true };
      const drive: StoryDrive = { ...from, score: { [this.cpu.id]: this.score.cpu, [this.user.id]: this.score.user }, points: made ? 1 : 0, plays: [play], credit: { snaps: [] } };
      this.queueShows([{ drive, play, kind: made ? 'xp' : 'xpMiss', priority: 3 }]);
    }
    if (xpAt >= 0) log![xpAt].kick!.good = made;
    if (made) {
      if (td) td.points += 1;
      else if (this.liveBox) storyDefTry(this.liveBox, 1);
      this.score.cpu += 1;
    }
    const name = k ? `${k.first[0]}. ${k.last}`.toUpperCase() : 'THE KICK';
    this.notify({
      title: `${this.cpu.abbr} EXTRA POINT: ${made ? 'GOOD' : 'NO GOOD'}`, sub: this.scoreLine(), extra: made ? `${name} adds the point` : `${name} misses`,
      color: made ? '#ff5a5a' : '#ffd23f',
    });
  }

  /**
   * A CPU possession through the engine (`engineDrive`), on a stream of its own from the game's: the drive,
   * its snaps as the story logs them, who made each (`engineCredit`: the players who did it, no casting),
   * and the engine's snaps (each on tape) aligned with `plays`.
   */
  private engineCpu(start: number, clock: DriveClock): { sim: EngineDrive; plays: SimPlay[]; credit: DriveCredit; snaps: (EngineSnap | undefined)[] } {
    const { gen, plays, snaps } = this.cpuSteps(start, clock);
    return this.cpuCredited(runDrive(gen), plays, snaps);
  }

  /** A CPU possession's steps (`driveSteps`), with the logs it fills as it goes: `engineCpu` runs them at once, PLAY DEFENSE snap by snap. */
  private cpuSteps(start: number, clock: DriveClock): { gen: Generator<SnapReq, EngineDrive, SnapBack>; plays: SimPlay[]; snaps: (EngineSnap | undefined)[] } {
    const plays: SimPlay[] = [];
    const snaps: (EngineSnap | undefined)[] = [];
    if (this.userDc) newDrive(this.userDc);
    const gen = driveSteps(this.cpuOff!, this.userDef!, start, driveStream(this.rng), clock, {
      brain: this.userDc, ocBrain: this.cpuOc, record: true, homeId: this.homeId,
      onPlay: (p, snap) => {
        plays.push(p);
        snaps.push(snap);
      },
    });
    return { gen, plays, snaps };
  }

  private cpuCredited(sim: EngineDrive, plays: SimPlay[], snaps: (EngineSnap | undefined)[]): { sim: EngineDrive; plays: SimPlay[]; credit: DriveCredit; snaps: (EngineSnap | undefined)[] } {
    return { sim, plays, credit: this.cpuCredit(plays, snaps), snaps };
  }

  /**
   * Who really made each snap of a CPU drive, by athlete id, for the grades (`LoggedPlay.to`, `by`, `tkl`): a snap
   * the user played live is his man's, as the AI's are its own.
   */
  private cpuMade(plays: SimPlay[], snaps: (EngineSnap | undefined)[]): (Pick<LoggedPlay, 'to' | 'by' | 'tkl'> | undefined)[] {
    const on = this.liveBox?.cpu.on ?? starters(this.cpuSquad);
    const dOn = this.liveBox?.user.on ?? starters(this.userSquad);
    return plays.map((p, i) => {
      const s = snaps[i];
      if (!s || p.fg || p.punt || p.kneel || p.spike) return undefined;
      const out: Pick<LoggedPlay, 'to' | 'by' | 'tkl'> = {};
      const to = on[(s.thrown ? (s.complete ? s.carrier : s.target) : s.carrier) ?? '']?.id;
      const take = s.type === 'int' || s.type === 'pick6' || s.lostFumble;
      const by = dOn[(take ? s.takeaway : s.type === 'sack' ? s.tackler : null) ?? '']?.id;
      const tkl = by ? undefined : dOn[s.tackler ?? '']?.id;
      if (to) out.to = to;
      if (by) out.by = by;
      if (tkl) out.tkl = tkl;
      return out;
    });
  }

  private cpuCredit(plays: SimPlay[], snaps: (EngineSnap | undefined)[]): DriveCredit {
    const on = this.liveBox?.cpu.on ?? starters(this.cpuSquad);
    const dOn = this.liveBox?.user.on ?? starters(this.userSquad);
    return { snaps: plays.map((p, i) => engineCredit(p, snaps[i], on, dOn)) };
  }

  /**
   * A CPU possession, then `done` with it: at once (`engineCpu`), or, with PLAY DEFENSE on, stepped with the user
   * on a defender for the snaps the setting picks (docs/USERDEF.md). `played` holds the snaps he played.
   */
  private playCpuDrive(start: number, clock: DriveClock, frame: DriveFrame, done: DefLive['done']): void {
    if (this.liveDefense() === 'off') {
      done(this.engineCpu(start, clock), { played: new Set(), from: 0, used: 0 });
      return;
    }
    const { gen, plays, snaps } = this.cpuSteps(start, clock);
    this.defLive = {
      gen, plays, snaps, clock0: { ...this.clock }, run: null, req: null, stage: 'pre', watch: false, pick: null, picks: [], userTimeout: false, acc: 0, overT: 0,
      shown: { played: new Set(), from: 0, used: 0 }, frame, pending: null, stop: 0, cone: null, verdict: null, done,
    };
    // What happened before it (the user's drive, a kick, the quarter) first.
    if (this.notices.length) this.showNotices('defense');
    else this.pumpDefense();
  }

  /**
   * What was called on an engine snap, for its show: the user's defense's call on a CPU snap ("YOUR D: COVER 1
   * ROBBER, KEYING J. SMITH"), or the user's OC's play and what it met on the user's ("YOUR O: MESH VS COVER 3").
   */
  private snapNote(s: EngineSnap, userBall: boolean): string {
    // An audible at the line: a check, or a shift the defense saw (and maybe checked on).
    const aud = s.shifted ? (s.rechecked ? ', SHIFTED, THE D CHECKED' : ', SHIFTED') : s.checked ? ', CHECKED' : '';
    if (userBall) return `YOUR O: ${s.play.name.toUpperCase()}${aud} VS ${s.call.name.toUpperCase()}${s.disguised ? ', DISGUISED' : ''}`;
    const t = s.tags;
    const bits = [s.call.name.toUpperCase()];
    if (s.shifted) bits.push(s.rechecked ? 'CHECKED ON THEIR SHIFT' : 'THEY SHIFTED');
    if (s.disguised) bits.push('DISGUISED');
    if (t.prevent) bits.push('PREVENT');
    if (t.key) bits.push(`KEYING ${(this.cpuRoster[t.key]?.name ?? t.key).toUpperCase()}`);
    if (t.spy) bits.push('QB SPY');
    if (t.contain) bits.push('CONTAIN');
    if (t.trap) bits.push('SITTING ON THE THROW');
    if (t.game) bits.push('STUNT');
    return `YOUR D: ${bits.join(', ')}`;
  }

  /**
   * Queue a CPU drive's key plays at the defense's key-play level (`all`: every snap), each the real snap on
   * tape with the user's call over it. The biggest go to the postgame reel's pool too.
   */
  private showCpuDrive(d: StoryDrive, plays: SimPlay[] = [], snaps: (EngineSnap | undefined)[] = [], shown?: DriveShown): void {
    const level = this.keyLevel('defense');
    const at = new Map(plays.map((p, i) => [p, snaps[i]] as const));
    for (const [p, s] of at) if (s?.tape) this.keepCpuTape(p, s.tape);
    if (level === 'off') return;
    // With PLAY DEFENSE, only the key plays after the last snap he played are left (`flushKeyPlays`).
    const cap = shown ? KEY_PLAYS.perDrive.defense[level] - shown.used : undefined;
    for (const k of pickDrive(d, level, 'defense', { from: shown?.from, cap })) {
      // The snaps on the field aren't shown again.
      if (shown?.played.has(k.play)) continue;
      this.showCpuSnap(k, at.get(k.play));
    }
  }

  private showCpuSnap(k: KeyPlay, s: EngineSnap | undefined): void {
    this.notify({ title: '', sub: '', extra: '', show: keyShow(k, this.showCtx!, (Math.random() * 2 ** 31) >>> 0, s ? { tape: s.tape, note: this.snapNote(s, false) } : {}) });
  }

  /**
   * Before a snap the user plays on a CPU drive: queue the drive's key plays since the last one he played, so
   * nothing is shown after a snap that came later (the key-play levels; with every snap shown, the snaps he
   * doesn't play are on the field in order already). Whether any were queued.
   */
  private flushKeyPlays(L: DefLive): boolean {
    const level = this.keyLevel('defense');
    const n = L.plays.length;
    if (this.drill || level === 'off' || level === 'all' || n <= L.shown.from) return false;
    const credit = this.cpuCredit(L.plays, L.snaps);
    const d: StoryDrive = { ...L.frame, result: 'PUNT', points: 0, plays: L.plays.slice(), credit, live: true };
    const at = new Map(L.plays.map((p, i) => [p, L.snaps[i]] as const));
    const picks = pickDrive(d, level, 'defense', { from: L.shown.from, cap: KEY_PLAYS.perDrive.defense[level] - L.shown.used, open: true })
      .filter((k) => !L.shown.played.has(k.play));
    for (const k of picks) this.showCpuSnap(k, at.get(k.play));
    L.shown.from = n;
    L.shown.used += picks.length;
    return picks.length > 0;
  }

  /** Keep a CPU snap's tape for the postgame reel if it's one of the game's best (as `keepTape`). */
  private keepCpuTape(p: LiveSimPlay, tape: Tape): void {
    const score = tapeScore(p);
    if (score <= 0 || tape.frames.length < 2) return;
    this.tapes.set(p, { tape, score });
    if (this.tapes.size > TAPE.keep) {
      const worst = [...this.tapes].sort((a, b) => a[1].score - b[1].score)[0][0];
      this.tapes.delete(worst);
    }
  }

  /** The user's overtime snap or kick is over: the possession goes on, ends, or ends the game. */
  private otChange(a: Applied): void {
    const c = a.change;
    switch (c.kind) {
      case 'none':
        this.drive = a.drive;
        this.toCall();
        return;
      case 'pat':
        // Going second, a lead after the six wins it: no try.
        if (this.ot!.turn === 1 && this.score.user > this.score.cpu) {
          this.showNotices('final');
          return;
        }
        this.drive = { los: OPP_GOAL - 3, ballY: FIELD_W / 2, down: 1, firstDownX: OPP_GOAL, try: true };
        this.toCall('pat');
        return;
      case 'pick6':
      case 'returnTd':
        // A defensive score ends overtime.
        this.notify({ title: `${this.cpu.abbr} SCORES`, sub: c.kind === 'pick6' ? 'Pick six' : c.sub, extra: 'A defensive score ends overtime' });
        this.showNotices('final');
        return;
      default:
        // A try or a field goal, or the ball lost on downs, a turnover, a missed kick or a safety.
        this.otNext();
    }
  }

  /** An overtime possession is over: the other team's, the next period, or the final. */
  private otNext(): void {
    const ot = this.ot!;
    if (ot.turn === 0) {
      ot.turn = 1;
      this.otTurn();
      return;
    }
    if (this.score.user !== this.score.cpu) {
      this.showNotices('final');
      return;
    }
    ot.turn = 0;
    this.clock.quarter++;
    this.to = { user: TIMEOUTS.perOt, cpu: TIMEOUTS.perOt };
    adminStop(this.clock);
    const p = this.otPeriods();
    const rule = p >= OVERTIME.shootout ? 'Two-point plays from the 3 until a team leads' : 'Teams must go for two after a touchdown';
    this.notify({
      title: `STILL TIED: ${quarterName(this.clock.quarter)}`, sub: this.scoreLine(),
      extra: `${rule}. ${this.otUserBall() ? 'You go' : `${this.cpu.abbr} goes`} first`, color: '#9ad7ff',
    });
    this.otTurn();
  }

  /** The user took the opening kickoff, so the user kicks off to start the second half. */
  private halftime(): void {
    this.kickoffLine = KICKOFF_LINE; // a safety's free kick doesn't carry over the half
    this.notify({ title: 'HALFTIME', sub: this.scoreLine(), extra: `You kick off to ${this.cpu.abbr}`, color: '#9ad7ff' });
    if (this.brain) {
      // Every DC closes the gap to his read at the half. Your OC sees as much of it as his scouting finds.
      brainHalftime(this.brain);
      const lines = adjustments(this.brain, playName);
      const s = this.season;
      const scout = (this.seasonGame && s ? staffFor(s, this.user.id) : buildStaff(this.user)).OC.r.scout;
      const shown = lines.slice(0, scout >= SCOUT_TIERS[3] ? 3 : scout >= SCOUT_TIERS[2] ? 2 : 1);
      if (shown.length) {
        this.notify({ title: `${this.cpu.abbr} ADJUSTS`, sub: shown[0], extra: shown.slice(1).join('. '), color: '#ffd23f' });
      }
      this.dcNote = null;
    }
    // The other side of the ball: your DC's adjustments, and theirs on offense as far as his scouting sees them.
    if (this.userDc) {
      brainHalftime(this.userDc);
      const ours = adjustments(this.userDc, playName).slice(0, 2).map(ourLine);
      if (ours.length) this.notify({ title: 'YOUR DC ADJUSTS', sub: ours[0], extra: ours[1] ?? '', color: '#9ad7ff' });
    }
    if (this.cpuOc) {
      ocHalftime(this.cpuOc);
      const scout = this.dcOf(this.user).r.scout;
      const theirs = ocAdjustments(this.cpuOc, this.cpuOff?.oc.id?.star ?? undefined).slice(0, scout >= SCOUT_TIERS[3] ? 3 : scout >= SCOUT_TIERS[2] ? 2 : 1);
      if (theirs.length) this.notify({ title: `${this.cpu.abbr} OFFENSE ADJUSTS`, sub: theirs[0], extra: theirs.slice(1).join('. '), color: '#ffd23f' });
    }
    nextQuarter(this.clock);
    this.to = { user: TIMEOUTS.perHalf, cpu: TIMEOUTS.perHalf };
    this.showNotices('kickoff');
  }

  /**
   * A season game logs the user's snaps for the progression grades: the gain, pass or run, what ended it, and
   * (from `play`) who had the ball and which CPU defender picked it, sacked him or tackled him (`LoggedPlay.to`).
   */
  private logSnap(pass: boolean, o: PlayOutcome, play?: Play): void {
    if (!this.liveDrives) return;
    const d = this.drive;
    const made: Pick<LoggedPlay, 'to' | 'by' | 'tkl'> = {};
    const box = this.liveBox;
    if (play && box) {
      const mine = (p: Player | null | undefined) => (p && p.side === 'off' ? box.user.on[p.slot]?.id : undefined);
      const theirs = (p: Player | null | undefined) => (p && p.side === 'def' ? box.cpu.on[p.slot]?.id : undefined);
      const to = mine(play.ballMan);
      const picked = o.type === 'int' || o.type === 'pick6' ? theirs(play.carrier) : undefined;
      const by = picked ?? (o.type === 'sack' ? theirs(play.tackler) : undefined);
      const tkl = by ? undefined : theirs(play.tackler);
      if (to) made.to = to;
      if (by) made.by = by;
      if (tkl) made.tkl = tkl;
    }
    const gain = Math.round((o.type === 'td' ? OPP_GOAL : o.spot) - d.los);
    const int = o.type === 'int' || o.type === 'pick6';
    this.liveDrives[0].plays.push({
      gain, pass, down: d.down, toGo: Math.round(d.firstDownX - d.los),
      ...(o.type === 'sack' ? { sack: true } : {}),
      ...(int ? { int: true, turnover: true } : {}),
      ...(gain >= 20 ? { explosive: true } : {}),
      ...(this.snapLev ? { lev: this.snapLev } : {}),
      ...made,
    });
  }

  /** A season game's box score: who threw, caught or carried the user's snap (NCAA: sacks are rushes). */
  private creditSnap(play: Play, o: PlayOutcome): void {
    if (!this.liveBox) return;
    const on = this.liveBox.user.on;
    const qb = on[play.qb.slot];
    const gain = Math.round((o.type === 'td' ? OPP_GOAL : o.spot) - this.drive.los);
    const td = o.type === 'td';
    let snap: UserSnap;
    if (o.type === 'incomplete') snap = { kind: 'inc', qb, yds: 0, td: false };
    else if (o.type === 'int' || o.type === 'pick6') snap = { kind: 'int', qb, yds: 0, td: false, turnover: true };
    else if (play.caught) snap = { kind: 'catch', qb, who: play.ballMan ? on[play.ballMan.slot] : undefined, yds: gain, td };
    else snap = { kind: o.type === 'sack' ? 'sack' : 'run', who: on[(play.ballMan ?? play.qb).slot], yds: gain, td };
    // The CPU defender who made it: the interceptor has the ball, the sacker made the tackle.
    const dOn = this.liveBox.cpu.on;
    const picker = play.carrier?.side === 'def' ? play.carrier : null;
    const stopper = snap.kind === 'int' ? picker : snap.kind === 'sack' ? play.tackler : null;
    if (stopper) snap.by = dOn[stopper.slot];
    creditUserSnap(this.liveBox, snap);

    // The story: the snap as the drive sim would log it, for the game page and the highlights.
    const d = this.drive;
    const turnover = snap.kind === 'int';
    const p: LiveSimPlay = {
      gain: turnover ? 0 : gain, explosive: gain >= 20, turnover, down: d.down, toGo: Math.round(d.firstDownX - d.los), yard: Math.round(d.los - OWN_GOAL), t: 0,
      lev: this.snapLev, first: movesChains(d, o), tol: [this.to.user, this.to.cpu],
    };
    const slotOf = (a: Athlete) => [...Object.entries(on), ...Object.entries(dOn)].find(([, x]) => x === a)?.[0];
    storyUserSnap(this.liveBox, this.snapAt ?? this.atNow(), p, userCredit(snap, slotOf, play.playDef.kind !== 'run'));
    this.lastSnap = p;
    this.keepTape(p, play);
  }

  /** Where the game is now, for the story: the half (2+ in overtime), its seconds left, the score. */
  private atNow(): SnapAt {
    const c = this.clock;
    const ot = inOvertime(c);
    return {
      half: ot ? this.otPeriods() + 1 : c.quarter <= 2 ? 0 : 1, left: ot ? 0 : timeLeftInHalf(c), qSecs: c.qSecs,
      score: { [this.user.id]: this.score.user, [this.cpu.id]: this.score.cpu },
    };
  }

  /** Keep this snap's tape if it's one of the game's best so far (`TAPE.keep`, by `tapeScore`). */
  private keepTape(p: LiveSimPlay, play: Play): void {
    const rec = this.tapeRec;
    if (!rec || rec.play !== play || rec.tape.frames.length < 2) return;
    const score = tapeScore(p);
    if (score <= 0) return;
    this.tapes.set(p, { tape: rec.tape, score });
    if (this.tapes.size > TAPE.keep) {
      const worst = [...this.tapes].sort((a, b) => a[1].score - b[1].score)[0][0];
      this.tapes.delete(worst);
    }
  }

  /** A snap's result in the story: the user's points, the CPU's (a pick six, a safety), or the drive over. */
  /** A kneel (the QB's rush) or a spike (his incompletion) in the box score and the story. No tape. */
  private creditClockSnap(kind: 'kneel' | 'spike', o: PlayOutcome): void {
    if (!this.liveBox) return;
    const on = this.liveBox.user.on;
    const qb = on.QB;
    const d = this.drive;
    const gain = Math.round(o.spot - d.los);
    const snap: UserSnap = kind === 'kneel' ? { kind, qb, who: qb, yds: gain, td: false } : { kind, qb, yds: 0, td: false };
    creditUserSnap(this.liveBox, snap);
    const p: LiveSimPlay = {
      gain, explosive: false, turnover: false, down: d.down, toGo: Math.round(d.firstDownX - d.los), yard: Math.round(d.los - OWN_GOAL), t: 0, lev: 0,
      tol: [this.to.user, this.to.cpu], ...(kind === 'kneel' ? { kneel: true } : { spike: true }),
    };
    const slotOf = (a: Athlete) => Object.entries(on).find(([, x]) => x === a)?.[0];
    storyUserSnap(this.liveBox, this.snapAt ?? this.atNow(), p, userCredit(snap, slotOf, kind === 'spike'));
    this.lastSnap = p;
  }

  private storySnapResult(a: Applied): void {
    const box = this.liveBox;
    if (!box || !this.lastSnap) return;
    if (a.userPoints) storyUserPoints(box, a.userPoints, 'TOUCHDOWN');
    if (a.cpuPoints) storyAgainst(box, this.lastSnap, a.cpuPoints, a.change.kind === 'pick6' ? 'pick6' : 'safety');
    else if (a.change.kind === 'int') storyUserEnd(box, 'TURNOVER');
    else if (a.change.kind === 'downs') storyUserEnd(box, 'DOWNS');
  }

  /**
   * A try in the story: in regulation and the first overtimes its points go on the touchdown's drive;
   * in the shootout it's its own one-snap drive, as in `simGame`.
   */
  private storyTry(play: Play, pts: number): void {
    const box = this.liveBox;
    if (!box) return;
    if (this.otPeriods() < OVERTIME.shootout) {
      storyUserPoints(box, pts);
      return;
    }
    const o = play.outcome!;
    const gain = o.type === 'td' ? 3 : 0;
    const p: LiveSimPlay = { gain, explosive: false, turnover: false, down: 1, toGo: 3, yard: 97, t: 0, lev: 1 };
    const who = play.ballMan ? box.user.on[play.ballMan.slot] : undefined;
    const slot = play.ballMan?.slot;
    const credit = { kind: (play.caught ? 'catch' : 'run') as 'catch' | 'run', pass: play.playDef.kind !== 'run', ...(who && slot ? { who: { slot, name: athleteName(who), yds: gain } } : {}) };
    storyUserSnap(box, this.atNow(), p, credit, { try: true });
    storyUserPoints(box, pts, pts ? 'TOUCHDOWN' : 'DOWNS');
    this.keepTape(p, play);
  }

  /** A kick in the story: a field goal try as a snap, the user's points, a punt ending the drive, a return the CPU scores on. */
  private storyKick(o: KickOutcome, a: Applied): void {
    const box = this.liveBox;
    if (!box) return;
    const at = this.atNow();
    const d = this.drive;
    const kick = (extra: Partial<LiveSimPlay>): LiveSimPlay => {
      const p: LiveSimPlay = { gain: 0, explosive: false, turnover: false, down: d.down, toGo: Math.round(d.firstDownX - d.los), yard: Math.round(d.los - OWN_GOAL), t: 0, lev: this.snapLev, ...extra };
      storyUserSnap(box, at, p, null);
      return p;
    };
    if (o.unit === 'fg') {
      const made = o.result === 'fgGood';
      kick({ fg: { dist: fgDistance(d.los, OPP_GOAL), made } });
      storyUserPoints(box, a.userPoints, made ? 'FIELD GOAL' : 'MISSED FG');
    } else if (o.unit === 'xp') {
      storyUserPoints(box, a.userPoints);
    }
    if (a.cpuPoints) {
      const p = o.unit === 'fg' ? box.open?.plays[box.open.plays.length - 1] ?? kick({ punt: true }) : kick({ punt: true });
      storyAgainst(box, p, a.cpuPoints, a.change.kind === 'safety' ? 'safety' : 'returnTd');
    } else if (o.unit === 'punt') storyUserEnd(box, 'PUNT');
  }

  private logKick(o: KickOutcome): void {
    if (!this.liveDrives) return;
    const good = o.unit === 'fg' ? o.result === 'fgGood' : o.unit === 'xp' ? o.result === 'xpGood' : true;
    if (o.unit === 'fg' && this.liveBox) creditUserFg(this.liveBox, this.liveBox.user.on.K, good);
    const kick = { unit: o.unit, good, ...(o.unit === 'fg' ? { dist: fgDistance(this.drive.los, OPP_GOAL) } : {}) };
    this.liveDrives[0].plays.push({ gain: 0, down: 0, toGo: 0, kick, ...(this.snapLev ? { lev: this.snapLev } : {}) });
  }

  // ------------------------------------------------------------ PLAY DEFENSE (docs/USERDEF.md)

  /**
   * The DEFENSE DRILL (temporary): the exhibition's teams, then CPU snaps one after another from random
   * situations (down, distance, spot, hash, score and clock), every one played by the user. No drives, no
   * offense, nothing kept. ESC goes back to the exhibition screen. Passes only (`DRILL_FAMILIES`: no runs,
   * screens or RPOs), to test playing the ball.
   */
  private startDrill(): void {
    this.startGame();
    this.notices = [];
    this.drill = { reps: 0 };
    const cpu = this.cpuOff!;
    const book = cpu.oc.book.filter((p) => DRILL_FAMILIES.includes(p.tags.family));
    const off: EngineSide = book.length ? { ...cpu, oc: { ...cpu.oc, book } } : cpu;
    const rng = driveStream(this.rng);
    const self = this;
    function* reps(): Generator<SnapReq, EngineDrive, SnapBack> {
      for (;;) {
        const down = 1 + Math.floor(rng() * 4);
        const yard = 5 + Math.floor(rng() * 90);
        const toGo = Math.min(100 - yard, down === 1 ? 10 : 1 + Math.floor(rng() * 14));
        const los = OWN_GOAL + yard;
        const drive = { los, ballY: FIELD_W / 2 + (rng() < 0.5 ? -1 : 1) * Math.floor(rng() * 3) * 3.1, down, firstDownX: Math.min(OPP_GOAL, los + toGo) };
        const late = rng() < 0.2;
        const lead = Math.round((rng() - 0.5) * 24);
        const clock: DriveClock = { timeLeft: late ? 30 + rng() * 150 : 300 + rng() * 1200, hurry: false, milk: false, lead, finalHalf: late || rng() < 0.5, qSecs: 900, timeouts: { off: 3, def: 3 } };
        const sit = snapSituation(clock, down, toGo, yard, 0);
        const lev = leverage(down, 100 - yard, late && Math.abs(lead) <= 8);
        self.drill!.reps++;
        yield {
          off, def: self.userDef!, drive, sit, rng, brain: self.userDc, t: 0, lev,
          opts: { lev, ocBrain: self.cpuOc, homeId: self.homeId, ...(situationTempo(sit) === 'hurry' ? { hurry: true } : {}) },
        };
      }
    }
    this.defLive = {
      gen: reps(), plays: [], snaps: [], clock0: { ...this.clock }, run: null, req: null, stage: 'pre', watch: false, pick: null, picks: [], userTimeout: false, acc: 0, overT: 0,
      shown: { played: new Set(), from: 0, used: 0 }, frame: { off: '', half: 0, left: 0, qSecs: 0, score: {}, start: 25 }, pending: null,
      stop: 0, cone: null, verdict: null, done: () => this.endDrill(),
    };
    this.pumpDefense();
  }

  private endDrill(): void {
    this.drill = null;
    this.defLive = null;
    this.play = null;
    this.cam.mirror = false;
    this.cam.setZoom(1, 1, { x: 0, y: 0 });
    this.screen = 'exhibition';
  }

  /**
   * Run the CPU's drive on to its next snap for the user (`liveSnap`), playing the rest at once; at its end, its
   * `done`. `back` is the snap he just played.
   */
  private pumpDefense(back?: SnapBack): void {
    const L = this.defLive!;
    // Back from the key plays before his snap (`flushKeyPlays`): that snap now.
    if (L.pending) {
      const q = L.pending;
      L.pending = null;
      this.startDefSnap(q);
      return;
    }
    const n = L.plays.length;
    let s = back ? L.gen.next(back) : L.gen.next();
    // The first snap it logged is the one he played.
    if (back && L.plays.length > n) L.shown.played.add(L.plays[n]);
    while (!s.done) {
      const q = s.value;
      if (this.liveSnap(q)) {
        if (this.flushKeyPlays(L)) {
          L.pending = q;
          this.showNotices('defense');
          return;
        }
        this.startDefSnap(q);
        return;
      }
      // Every snap shown: the ones he doesn't play run on the field in order, not after the drive.
      if (this.keyLevel('defense') === 'all') {
        this.startDefSnap(q, true);
        return;
      }
      s = L.gen.next({ r: playReq(q) });
    }
    const r = this.cpuCredited(s.value, L.plays, L.snaps);
    this.defLive = null;
    this.play = null;
    this.cam.mirror = false;
    this.cam.setZoom(1, 1, { x: 0, y: 0 });
    L.done(r, L.shown);
  }

  /** The game clock at a point of the drive on the field (the drive itself burns its time when it ends). */
  private defClock(L: DefLive, secs: number): Clock {
    const c = { ...L.clock0 };
    advanceSim(c, secs);
    return c;
  }

  /** Whether the user plays this CPU snap: every snap, or the big ones (`bigSnap`, and the CPU's first of a half). */
  private liveSnap(q: SnapReq): boolean {
    if (this.drill) return true;
    const level = this.liveDefense();
    const c = this.defClock(this.defLive!, q.t);
    const half = c.quarter <= 2 ? 0 : c.quarter <= 4 ? 1 : 2;
    const first = half !== this.cpuSnapHalf;
    this.cpuSnapHalf = half;
    if (level === 'all') return true;
    return level === 'key' && bigSnap(q.sit, q.lev, first);
  }

  /** Line the snap up live: the user picks his man before it (the one he played last, if he's out there). */
  private startDefSnap(q: SnapReq, watch = false): void {
    const L = this.defLive!;
    const run = new SnapRun(q.off, q.def, q.drive, q.sit, q.rng, q.brain, q.opts);
    const play = run.play;
    play.defFlip = true;
    // The back seven, top of the screen to the bottom (none to pick on a snap he watches).
    L.picks = watch ? [] : play.def.filter((d) => d.role === 'LB' || d.role === 'CB' || d.role === 'S').sort((a, b) => a.pos.y - b.pos.y);
    L.pick = L.picks.find((d) => d.slot === this.defSlot) ?? L.picks.find((d) => d.slot === 'MLB') ?? L.picks[0] ?? null;
    L.watch = watch;
    play.defControlled = L.pick;
    L.run = run;
    L.req = q;
    L.stage = 'pre';
    L.userTimeout = false;
    L.acc = 0;
    L.overT = 0;
    L.stop = 0;
    L.cone = null;
    L.verdict = null;
    this.play = play;
    this.kick = null;
    this.cam.mirror = true;
    this.cam.setZoom(1, 1, { x: q.drive.los, y: q.drive.ballY });
    this.cam.follow(play.focusX(), 0.35);
    this.screen = 'defense';
  }

  private updateDefense(dt: number, input: Input): void {
    if (this.drill && input.hit('Escape', 'Backspace')) {
      this.endDrill();
      return;
    }
    const L = this.defLive!;
    this.shakeT = Math.max(0, this.shakeT - dt);
    const run = L.run!;
    const play = run.play;
    // T: the user's timeout at the whistle (if he has one).
    if (L.stage !== 'over' && input.hit('KeyT') && (L.req!.sit.defTO ?? 0) > 0) L.userTimeout = !L.userTimeout;
    if (L.stage === 'pre' && L.watch) {
      L.acc += dt;
      if (L.acc >= DEF_FEEL.watchHold || input.hit('Space', 'Enter')) {
        L.stage = 'live';
        L.acc = 0;
        run.snap(true);
        this.cam.setZoom(DEF_FEEL.spreadX, DEF_FEEL.spreadY, this.defFocus(play));
      }
      return;
    }
    if (L.stage === 'pre') {
      const k = L.picks.length;
      if (k) {
        const i = L.pick ? L.picks.indexOf(L.pick) : 0;
        if (input.hit('KeyQ', 'KeyW', 'ArrowUp')) this.pickDefender(L.picks[(i + k - 1) % k]);
        if (input.hit('KeyE', 'KeyS', 'ArrowDown')) this.pickDefender(L.picks[(i + 1) % k]);
        if (input.mouse.pressed) {
          const w = this.cam.toWorld(input.mouse.x, input.mouse.y);
          let best: Player | null = null;
          let bd = 3;
          for (const d of L.picks) {
            const dd = Math.hypot(d.pos.x - w.x, d.pos.y - w.y);
            if (dd < bd) {
              bd = dd;
              best = d;
            }
          }
          if (best) this.pickDefender(best);
          input.mouse.pressed = false;
        }
      }
      if (input.hit('Space', 'Enter')) {
        L.stage = 'live';
        if (L.pick) this.defSlot = L.pick.slot;
        run.snap(true);
        this.cam.setZoom(DEF_FEEL.spreadX, DEF_FEEL.spreadY, this.defFocus(play));
      }
      return;
    }
    if (L.stage === 'live' && L.watch && input.hit('Space', 'Enter')) {
      // Skip a watched snap to its whistle.
      while (!run.done()) run.step();
      play.defFx.length = 0;
    }
    if (L.stage === 'live') {
      // One step a frame at the frame's (slowed) time, so the motion is smooth and no key press is lost; frozen on a hit-stop.
      if (L.stop > 0) L.stop -= dt;
      else if (dt > 0) run.step(input, dt);
      for (const f of play.defFx) this.defFeedback(L, f);
      play.defFx.length = 0;
      this.stepCone(L, dt);
      const lead = play.phase === 'run' ? 0.4 : play.phase === 'air' ? 0.45 : 0.35;
      this.cam.follow(play.focusX(), lead);
      this.cam.zoomFollow(this.defFocus(play));
      if (run.done()) {
        L.stage = 'over';
        L.overT = 0;
      }
      return;
    }
    // The whistle: the result over the field, then the drive goes on.
    L.overT += dt;
    const skip = L.overT > 0.5 && (input.hit('Space', 'Enter') || input.mouse.pressed);
    input.mouse.pressed = false;
    if (skip || L.overT > 2.4) {
      const r = run.result();
      L.run = null;
      this.pumpDefense({ r, userTimeout: L.userTimeout });
    }
  }

  /** Where the spread camera holds on a live snap: between the QB and the user's man (the carrier once there is one). */
  private defFocus(play: Play): { x: number; y: number } {
    const d = play.defControlled;
    const a = play.carrier && play.carrier !== play.qb ? play.carrier.pos : play.qb.pos;
    return d ? { x: (a.x + d.pos.x) / 2, y: (a.y + d.pos.y) / 2 } : a;
  }

  /** The user's man made something happen (`DefFx`): the sound, the hit-stop, the shake, the verdict. */
  private defFeedback(L: DefLive, f: DefFx): void {
    const F = DEF_FEEL;
    const shake = (k: number) => {
      this.shakeAmp = F.shake * k;
      this.shakeT = F.shakeTime * k;
    };
    switch (f) {
      case 'leap':
        sfx('swipe', { rate: 0.85, gain: 0.9 });
        break;
      case 'swat':
        sfx('swipe', { rate: 1.25, gain: 0.9 });
        break;
      case 'lunge':
        sfx('swipe', { rate: 0.7 });
        break;
      case 'pick':
        L.stop = F.hitStop * 1.5;
        shake(1);
        break;
      case 'pbu':
        sfx('hit', { rate: 1.3, gain: 0.9 });
        L.stop = F.hitStop;
        shake(0.6);
        break;
      case 'miss':
        sfx('ground', { gain: 0.7 });
        break;
      case 'bigHit':
        L.stop = F.hitStop;
        shake(1);
        break;
      default:
        break;
    }
    const v = L.run?.play.defVerdict;
    if ((f === 'pick' || f === 'pbu' || f === 'miss') && v) L.verdict = { grade: v.grade, ms: v.ms, result: v.result ?? '', kind: v.kind, edge: v.edge, at: this.t };
  }

  /** QB_VISION prototype: turn the cone toward the aim, else where the QB is moving. */
  private stepQbVision(play: Play, dt: number): void {
    const V = QB_VISION;
    if (this.qbVision?.play !== play) this.qbVision = { ang: 0, play };
    const v = this.qbVision;
    const qb = play.qb;
    let want: number | null = null;
    let lag = V.lagRun;
    if (play.aimDir) {
      want = Math.atan2(play.aimDir.y, play.aimDir.x);
      lag = V.lagAim;
    } else if (Math.hypot(qb.vel.x, qb.vel.y) > V.minSpeed) want = Math.atan2(qb.vel.y, qb.vel.x);
    if (want === null) return;
    let diff = want - v.ang;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    v.ang += diff * (1 - Math.exp(-dt / lag));
  }

  /** QB_VISION prototype: the cone to draw this frame, or undefined when the whole field shows. */
  private qbVisionView(play: Play): { ang: number; half: number; len: number; near: number; dark: number } | undefined {
    const v = this.qbVision;
    if (!this.visionOn || !v || v.play !== play) return undefined;
    if ((play.phase !== 'snap' && play.phase !== 'live') || play.carrier !== play.qb || play.thrown) return undefined;
    const V = QB_VISION;
    const r = play.userPasser();
    const k = clamp(((r.sac + r.mac + r.dac) / 3 - 40) / 59, 0, 1);
    return { ang: v.ang, half: (lerp(V.tightDeg, V.wideDeg, k) * Math.PI) / 180, len: V.len, near: V.near, dark: V.dark };
  }

  /** The QB's eyes as the user's man sees them (`DEF_FEEL.cone`): late and wide for a low-awareness man, fading in while he's looking. */
  private stepCone(L: DefLive, dt: number): void {
    const run = L.run;
    const play = run?.play;
    const d = play?.defControlled;
    if (!run || !play || !d) return;
    const C = DEF_FEEL.cone;
    const k = clamp((d.r.prc - 40) / 59, 0, 1);
    const at = run.qb.lookAt();
    const want = Math.atan2(at.y - play.qb.pos.y, at.x - play.qb.pos.x);
    const see = play.defEyes() && !play.thrown && (play.phase === 'snap' || play.phase === 'live') && play.carrier === play.qb;
    if (!L.cone) L.cone = { ang: want, vis: 0 };
    const c = L.cone;
    let diff = want - c.ang;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    c.ang += diff * (1 - Math.exp(-dt / lerp(C.lagLo, C.lagHi, k)));
    c.vis = clamp(c.vis + (see ? 1 : -1) * (dt / C.fade), 0, 1);
  }

  private pickDefender(d: Player): void {
    const L = this.defLive!;
    L.pick = d;
    L.run!.play.defControlled = d;
  }

  /** What the man the user is on has on this call, in a few words. */
  private defJob(play: Play, d: Player): string {
    const a = d.assign;
    if (!a) return 'READ AND REACT';
    switch (a.kind) {
      case 'man':
        return `MAN ON ${d.manTarget ? `#${d.manTarget.num} ${d.manTarget.slot}` : a.target}`;
      case 'deep':
        return 'DEEP ZONE';
      case 'robber':
        return 'ROBBER: SIT IN THE MIDDLE, READ THE QB';
      case 'zone':
        return `${a.fit ? 'FIT THE RUN, THEN ' : ''}${String(a.spot).toUpperCase()} ZONE`;
      case 'spy':
        return 'SPY THE QB';
      case 'rush':
        return a.contain ? 'RUSH: CONTAIN THE QB' : play.tags?.game ? 'RUSH (STUNT)' : 'BLITZ';
      default:
        return '';
    }
  }

  /** The defense on the field: his man's ring and job, the picks before the snap. Drawn over `drawPlay`. */
  private renderDefense(g: CanvasRenderingContext2D, L: DefLive): void {
    const play = L.run?.play ?? this.play;
    if (!play) return;
    const d = L.pick;
    const ring = (p: Player, color: string, rx: number) => {
      const s = this.cam.toScreen(p.pos.x, p.pos.y);
      g.strokeStyle = color;
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(Math.round(s.x), Math.round(s.y), rx, rx * 0.4, 0, 0, Math.PI * 2);
      g.stroke();
    };
    if (L.stage === 'live') {
      this.drawCone(g, L, play);
      // A carrier he can lay out for: SPACE.
      const c = play.carrier;
      if (c && play.diveReach()) {
        const blink = Math.floor(this.t * 6) % 2 === 0;
        ring(c, blink ? '#ff5a5a' : '#ffb0a0', 9);
      }
    }
    if (L.stage === 'pre') {
      for (const p of L.picks) if (p !== d) ring(p, 'rgba(154,215,255,0.55)', 7);
      if (d) {
        // His job: the man he has, the spot his zone is, the QB he's after.
        const s = this.cam.toScreen(d.pos.x, d.pos.y);
        const a = d.assign;
        let to: { x: number; y: number } | null = null;
        if (a?.kind === 'man' && d.manTarget) to = d.manTarget.pos;
        else if (a?.kind === 'zone') to = zoneSpot(play, a);
        else if (a?.kind === 'rush' || a?.kind === 'spy') to = play.qb.pos;
        if (to) {
          const t = this.cam.toScreen(to.x, to.y);
          g.strokeStyle = '#ffd23f';
          g.setLineDash([3, 3]);
          g.beginPath();
          g.moveTo(Math.round(s.x), Math.round(s.y));
          g.lineTo(Math.round(t.x), Math.round(t.y));
          g.stroke();
          g.setLineDash([]);
          if (a?.kind === 'zone') {
            g.beginPath();
            g.ellipse(Math.round(t.x), Math.round(t.y), 10, 4, 0, 0, Math.PI * 2);
            g.stroke();
          }
        }
      }
    }
    if (d) {
      ring(d, '#ffd23f', 8);
      const s = this.cam.toScreen(d.pos.x, d.pos.y);
      const x = Math.round(s.x);
      const y = Math.round(s.y - 27);
      g.fillStyle = '#ffd23f';
      g.fillRect(x - 3, y, 7, 1);
      g.fillRect(x - 2, y + 1, 5, 1);
      g.fillRect(x - 1, y + 2, 3, 1);
      g.fillRect(x, y + 3, 1, 1);
      // His eyes on the QB (LOOK, or squared up to him): a little eye over his head.
      if (L.stage === 'live' && play.defEyes() && !play.thrown) {
        const ey = y - 7;
        g.fillStyle = '#ffffff';
        g.fillRect(x - 3, ey, 7, 3);
        g.fillRect(x - 2, ey - 1, 5, 1);
        g.fillRect(x - 2, ey + 3, 5, 1);
        g.fillStyle = '#14202e';
        g.fillRect(x - 1, ey, 3, 3);
      }
    }
    if (L.stage === 'live') this.drawBallMeter(g, play);
  }

  /**
   * The QB's eyes as the user's man sees them (`DEF_FEEL.cone`): a wedge from the QB, tight and crisp for a
   * high-awareness man, wide and faint for a low one (`stepCone` sets its angle and how visible it is).
   */
  private drawCone(g: CanvasRenderingContext2D, L: DefLive, play: Play): void {
    const c = L.cone;
    const d = play.defControlled;
    if (!c || !d || c.vis <= 0.01) return;
    const C = DEF_FEEL.cone;
    const k = clamp((d.r.prc - 40) / 59, 0, 1);
    const half = (lerp(C.wide, C.tight, k) * Math.PI) / 180;
    const q = play.qb.pos;
    const o = this.cam.toScreen(q.x, q.y);
    const pt = (a: number, r: number) => this.cam.toScreen(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r);
    const alpha = c.vis * lerp(0.35, 0.7, k);
    // The wedge, brighter down the middle.
    g.save();
    g.fillStyle = `rgba(255,236,140,${(alpha * 0.32).toFixed(3)})`;
    g.beginPath();
    g.moveTo(o.x, o.y);
    for (let i = 0; i <= 12; i++) {
      const p = pt(c.ang - half + (2 * half * i) / 12, C.len);
      g.lineTo(p.x, p.y);
    }
    g.closePath();
    g.fill();
    g.fillStyle = `rgba(255,236,140,${(alpha * 0.3).toFixed(3)})`;
    g.beginPath();
    g.moveTo(o.x, o.y);
    for (let i = 0; i <= 6; i++) {
      const p = pt(c.ang - half * 0.4 + (0.8 * half * i) / 6, C.len * 0.9);
      g.lineTo(p.x, p.y);
    }
    g.closePath();
    g.fill();
    // Dotted edges.
    g.fillStyle = `rgba(255,236,140,${alpha.toFixed(3)})`;
    for (const side of [-1, 1]) {
      for (let r = 2; r <= C.len; r += 1.2) {
        const p = pt(c.ang + side * half, r);
        g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      }
    }
    g.restore();
  }

  /**
   * The ball meter (docs/USERDEF.md, `Play.ballMeter`): a little kick meter over his head, up only for a ball
   * coming to him. The needle sweeps to the middle `USER_DEF.lead` before the ball's down: the gold band is the
   * window for either call (SPACE goes for the pick, E swats it), its bright core PERFECT, by his hands and
   * narrower for a ball he hasn't found. A press freezes the needle where it was, colored by how it landed.
   */
  private drawBallMeter(g: CanvasRenderingContext2D, play: Play): void {
    const d = play.defControlled;
    const m = play.ballMeter();
    if (!d || !m) {
      this.meterAt = -1;
      return;
    }
    if (this.meterAt < 0) this.meterAt = this.t;
    const M = DEF_FEEL.meter;
    const s = this.cam.toScreen(d.pos.x, d.pos.y);
    const X = Math.round(s.x - M.w / 2);
    // Over his head, or under his feet when that would sit under the header lines.
    const Y = Math.round(s.y - M.y < M.top ? s.y + M.below : s.y - M.y);
    const at = (e: number) => X + Math.round(((e + 1) / 2) * M.w);
    g.save();
    g.globalAlpha = clamp((this.t - this.meterAt) / M.fade, 0, 1);
    g.fillStyle = 'rgba(8,10,14,0.85)';
    g.fillRect(X - 1, Y - 1, M.w + 2, M.h + 2);
    g.fillStyle = '#7a2c2c';
    g.fillRect(X, Y, M.w, M.h);
    const band = (half: number, color: string) => {
      const l = at(-Math.min(1, half));
      const r = at(Math.min(1, half));
      g.fillStyle = color;
      g.fillRect(l, Y, Math.max(1, r - l), M.h);
    };
    band(m.win, '#c99a1e');
    band(m.perfect, '#ffe27a');
    const e = m.pressed ?? m.e;
    let col = '#ffffff';
    if (m.pressed !== null) {
      const off = Math.abs(m.pressed);
      col = off <= m.perfect ? '#ffffff' : off <= m.win ? '#ffd23f' : '#ff5a5a';
    }
    g.fillStyle = 'rgba(8,10,14,0.9)';
    g.fillRect(at(e) - 2, Y - 3, 4, M.h + 6);
    g.fillStyle = col;
    g.fillRect(at(e) - 1, Y - 2, 2, M.h + 4);
    g.restore();
  }

  /** The verdict on his play at the ball: the timing (PERFECT, GOOD, EARLY, LATE, by how much) and what came of it. */
  private drawVerdict(g: CanvasRenderingContext2D, L: DefLive, y = 112): void {
    const v = L.verdict;
    if (!v) return;
    const age = this.t - v.at;
    if (age > DEF_FEEL.verdictTime + (L.stage === 'over' ? 1 : 0)) return;
    const good = v.grade === 'PERFECT' || v.grade === 'GOOD';
    const color = v.grade === 'PERFECT' ? '#ffd23f' : good ? '#7dff7d' : '#ff9a5a';
    // It flashes white as it lands, then settles into its color.
    const flash = age < 0.1;
    g.fillStyle = 'rgba(8,10,14,0.62)';
    g.fillRect(VIEW_W / 2 - 120, y - 6, 240, 52);
    text(g, v.grade, VIEW_W / 2, y, { size: 16, align: 'center', color: flash ? '#ffffff' : color });
    // The read he made it from: where he was on the receiver when he pressed (`Play.ballEdge`).
    const read = v.edge >= 0.4 ? 'UNDERCUT' : v.edge >= 0.1 ? 'A STEP' : v.edge > -0.2 ? 'EVEN' : 'TRAILING';
    text(g, `${v.kind === 'play' ? 'PLAY BALL' : 'SWAT'}, ${read}${v.grade === 'PERFECT' ? '' : `  ${v.ms} MS ${v.grade === 'LATE' ? 'LATE' : 'EARLY'}`}`, VIEW_W / 2, y + 23, { align: 'center', color: '#cfe3ff' });
    if (v.result) text(g, v.result, VIEW_W / 2, y + 34, { align: 'center', color: v.result === 'CAUGHT' ? '#ff9a5a' : '#ffffff' });
  }

  private renderDefenseHud(g: CanvasRenderingContext2D, L: DefLive): void {
    const play = L.run?.play ?? this.play;
    if (!play) return;
    if (this.drill) text(g, `DEFENSE DRILL: REP ${this.drill.reps}   ESC: EXIT`, 4, 352 - 14, { size: 8, color: '#9ad7ff' });
    if (L.stage === 'over' && play.outcome) {
      // Above the result's banner.
      this.drawVerdict(g, L, 40);
      const o = play.outcome;
      drawBanner(g, o.text, o.sub, o.color, L.userTimeout ? 'TIMEOUT, DEFENSE' : '');
      drawHint(g, 'CLICK OR SPACE TO CONTINUE');
      return;
    }
    const call = `YOUR D: ${play.defCall.name.toUpperCase()}${play.tags?.prevent ? ', PREVENT' : ''}`;
    text(g, call, VIEW_W / 2, 34, { size: 8, align: 'center', color: '#ffd23f' });
    const d = L.pick;
    if (d) text(g, `#${d.num} ${d.name.toUpperCase()} (${d.slot}): ${this.defJob(play, d)}`, VIEW_W / 2, 46, { align: 'center', color: '#cfe3ff' });
    else if (L.watch) text(g, 'WATCHING: THE BIG SNAPS ARE YOURS', VIEW_W / 2, 46, { align: 'center', color: '#cfe3ff' });
    if (L.userTimeout) text(g, 'TIMEOUT AT THE WHISTLE (T TO CANCEL)', VIEW_W / 2, 58, { align: 'center', color: '#ff9a5a' });
    this.drawVerdict(g, L);
    if (L.watch) {
      drawHint(g, L.stage === 'pre' ? 'SPACE: SNAP   T: TIMEOUT' : 'SPACE: SKIP   T: TIMEOUT');
      return;
    }
    if (L.stage === 'pre') {
      drawHint(g, 'Q/E OR CLICK: PICK YOUR MAN   SPACE: SNAP   T: TIMEOUT');
      return;
    }
    // What he can do right now.
    const meter = play.ballMeter();
    if (meter && !play.defBall) drawHint(g, 'ON THE GOLD:  SPACE GO FOR THE PICK   E SWAT IT DOWN');
    else if (play.phase === 'air' && d && !play.defBall && !meter) drawHint(g, 'BALL IN THE AIR: GO GET TO IT');
    else if (play.diveReach()) drawHint(g, 'SPACE: TACKLE HIM');
    else if (!play.thrown && play.carrier === play.qb && !play.defEyes()) drawHint(g, 'WASD: MOVE   SHIFT: READ THE QB   T: TIMEOUT');
    else drawHint(g, 'WASD: MOVE   SHIFT: LOOK   T: TIMEOUT');
  }

  /**
   * A CPU possession from `from` (yards from its own goal), played through the engine against the user's
   * defense (`engineCpu`), burning game clock. The spot is rounded: it's where a live play or kick ended.
   */
  private cpuDrive(from: number): void {
    const start = Math.round(from);
    const c = this.clock;
    const left = timeLeftInHalf(c);
    const diff = this.score.cpu - this.score.user;
    // Their timeouts on offense, and the user's staff calling the user's on defense (game/timeouts.ts).
    const dc: DriveClock = {
      timeLeft: left, hurry: false, milk: false, lead: diff, finalHalf: c.quarter >= 3, qSecs: c.qSecs, timeouts: { off: this.to.cpu, def: this.to.user },
    };
    const frame: DriveFrame = {
      off: this.cpu.id, half: c.quarter <= 2 ? 0 : 1, left, qSecs: c.qSecs, score: { [this.cpu.id]: this.score.cpu, [this.user.id]: this.score.user }, start,
    };
    this.playCpuDrive(start, dc, frame, (r, shown) => this.cpuDriveDone(start, left, diff, r, shown));
  }

  /** A CPU possession is over (`cpuDrive`): the timeouts, the logs and box score, its key plays, the clock, and what comes next. */
  private cpuDriveDone(
    start: number, left: number, diff: number, r: { sim: EngineDrive; plays: SimPlay[]; credit: DriveCredit; snaps: (EngineSnap | undefined)[] }, shown: DriveShown,
  ): void {
    const c = this.clock;
    const { sim, plays, credit, snaps } = r;
    const called = { user: 0, cpu: 0 };
    if (sim.timeouts) {
      this.to = { user: sim.timeouts.def, cpu: sim.timeouts.off };
      for (const t of sim.tos ?? []) {
        const by = t.side === 'off' ? 'cpu' : 'user';
        called[by]++;
        const [q, secs] = halfClock(c.quarter <= 2 ? 0 : 1, left - t.t, c.qSecs);
        this.tosLog.push([q, secs, this.sideOf(by)]);
      }
    }
    this.liveDrives?.push(this.withSubs(driveLog(this.cpu.id, plays, sim, false, credit.snaps, this.cpuMade(plays, snaps))));
    const told: StoryDrive = {
      off: this.cpu.id, half: c.quarter <= 2 ? 0 : 1, left, qSecs: c.qSecs, score: { [this.cpu.id]: this.score.cpu, [this.user.id]: this.score.user },
      start, result: sim.result, points: sim.points, plays, credit, live: true,
    };
    // The drive's touchdown counts the kick: here the six goes up first and the try is its own play.
    const td = sim.result === 'TOUCHDOWN';
    if (td) told.points = 6;
    if (this.liveBox) creditCpuDrive(this.liveBox, sim, plays, credit.snaps, told);
    this.showCpuDrive(told, plays, snaps, shown);
    const { halfOver } = advanceSim(c, sim.secs);
    this.score.cpu += told.points;
    const said = this.userDc ? headline(this.userDc, playName) : null;
    const toLine = [called.user ? `YOUR STAFF ${called.user}` : '', called.cpu ? `${this.cpu.abbr} ${called.cpu}` : ''].filter(Boolean).join(', ');
    const notice = this.notify({
      title: `${this.cpu.abbr} DRIVE: ${sim.result}`,
      sub: `${sim.plays} plays, ${sim.yards} yards, ${mmss(sim.secs)}${toLine ? `. TIMEOUTS: ${toLine}` : ''}`,
      extra: '',
      ...(said ? { note: `YOUR DC: ${ourLine(said)}` } : {}),
    });
    // A touchdown that wins the game on the final play needs no try (NCAA rules).
    if (td && !(halfOver && c.quarter >= 4 && this.score.cpu > this.score.user)) this.cpuTry(told, lateAndClose(c.quarter, diff));
    if (sim.defPoints === 7) {
      // The user's defense took it back: six, then the user's own try (even with no time left), then the kickoff.
      this.score.user += 6;
      if (this.liveBox) storyAgainst(this.liveBox, plays[plays.length - 1], 6, 'pick6');
      notice.title = `${this.user.abbr} DEFENSE: PICK SIX`;
      notice.color = '#ffd23f';
      notice.extra = this.scoreLine();
      adminStop(c);
      if (halfOver && this.userTryMoot()) {
        this.endRegulation();
        return;
      }
      this.drive = { los: OPP_GOAL - 3, ballY: FIELD_W / 2, down: 1, firstDownX: OPP_GOAL, try: true };
      this.showNotices('pat');
      return;
    }
    if (sim.defPoints === 2) {
      this.score.user += 2;
      if (this.liveBox) storyAgainst(this.liveBox, plays[plays.length - 1], 2, 'safety');
      notice.title = `${this.user.abbr} DEFENSE: SAFETY`;
      notice.color = '#ffd23f';
    }
    if (halfOver) {
      if (c.quarter === 2) {
        this.halftime();
      } else {
        this.endRegulation();
      }
      return;
    }
    // The CPU kicks to the user, live: a punt from where its drive ended, its kickoff after a score, its free kick after a safety.
    const kicks = sim.result === 'PUNT' ? { unit: 'punt' as const, yard: sim.endYard }
      : sim.defPoints === 2 ? { unit: 'kickoff' as const, yard: SAFETY_KICK_FROM }
      : sim.result === 'TOUCHDOWN' || sim.result === 'FIELD GOAL' ? { unit: 'kickoff' as const, yard: KICKOFF_FROM }
      : null;
    adminStop(c);
    if (kicks && !this.ot) {
      this.pendingCpuKick = kicks;
      notice.extra = kicks.unit === 'punt' ? `${this.cpu.abbr} punts  ${clockText(c)}` : `${this.cpu.abbr} kicks off  ${clockText(c)}`;
      this.showNotices('cpuKick');
      return;
    }
    this.drive = this.freshDrive(userStartAfter(sim, this.rng));
    notice.extra = `Your ball at the ${fieldLabel(this.drive.los)}  ${clockText(c)}`;
    this.showNotices('call');
  }

  private notify(n: Notice): Notice {
    n.clock = clockText(this.clock);
    n.score = { ...this.score };
    n.to = { ...this.to };
    this.notices.push(n);
    return n;
  }

  private showNotices(then: Game['afterNotices']): void {
    this.afterNotices = then;
    this.screen = 'notice';
    if (!this.notices.length) this.nextNotice();
  }

  private nextNotice(): void {
    if (this.notices.length) this.notices.shift();
    if (this.notices.length) return;
    this.finishNotices();
  }

  /** The notice queue is empty: go where it was leading. */
  private finishNotices(): void {
    if (this.afterNotices === 'final') this.screen = 'final';
    else if (this.afterNotices === 'game') this.screen = 'game';
    else if (this.afterNotices === 'kickoff') this.toCall('kickoff');
    else if (this.afterNotices === 'pat') this.toCall('pat');
    else if (this.afterNotices === 'cpuKick' && this.pendingCpuKick) this.startCpuKick();
    else if (this.afterNotices === 'defense' && this.defLive) this.pumpDefense();
    else this.toCall();
  }

  /**
   * The CPU kicks to the user, played live: its special-teams coach calls the kick against the user's look
   * (both by situation), its kicker kicks it, and both return units are the AI. The kick play runs in the
   * CPU's frame (it attacks +x), drawn on a mirrored camera in mirrored wind. SPACE skips to the result.
   */
  private startCpuKick(): void {
    const p = this.pendingCpuKick!;
    this.pendingCpuKick = null;
    const kick = { team: this.cpu, roster: this.cpuRoster };
    const recv = { team: this.user, roster: this.userRoster };
    const wind: Wind = { mph: this.wind.mph, dir: { x: -this.wind.dir.x, y: this.wind.dir.y } };
    const c = this.clock;
    const sit = { lead: this.score.cpu - this.score.user, secsLeft: timeLeftInHalf(c), finalHalf: c.quarter >= 3 };
    const opts = { wind, sit, homeId: this.homeId };
    const run = p.unit === 'punt' ? puntRun(kick, recv, p.yard, this.rng, opts) : kickoffRun(kick, recv, this.rng, { ...opts, from: p.yard });
    this.cpuKick = { run, unit: p.unit, yard: p.yard, result: null, banner: null };
    this.kick = run.kp;
    this.kicker = null;
    this.kickFast = false;
    this.applied = null;
    this.play = null;
    this.cam.mirror = true;
    this.cam.setZoom(1, 1, { x: run.kp.los, y: run.kp.ballY });
    this.cam.follow(run.kp.focus().x, run.kp.focus().lead);
    this.screen = 'kick';
  }

  private updateCpuKick(dt: number, input: Input): void {
    const ck = this.cpuKick!;
    const run = ck.run;
    const kp = run.kp;
    const skip = input.hit('Space', 'Enter') || input.mouse.pressed;
    input.mouse.pressed = false;
    if (!ck.result) {
      if (!run.kicker.started) {
        if (kp.time >= KICK_SHOW || skip) {
          run.start();
          if (this.kicksFast()) this.kickFast = true;
        }
      } else if (skip) this.kickFast = true;
      const steps = this.kickFast && run.kicker.started ? Math.ceil(30 / STEP) : 1;
      for (let i = 0; i < steps && !run.done(); i++) {
        run.step();
        if (kp.clockRunning()) tickLive(this.clock, STEP);
      }
      const f = kp.focus();
      this.cam.follow(f.x, f.lead);
      if (run.done()) this.endCpuKick();
      return;
    }
    // The result banner: SPACE or a moment moves the game on.
    kp.update(dt, AUTO_INPUT);
    if ((kp.overTime > 0.6 && skip) || kp.overTime > 2.8) this.afterCpuKick();
  }

  /** The whistle on the CPU's kick: where the user's ball is (or the CPU kept it, or the user scored). */
  private endCpuKick(): void {
    const ck = this.cpuKick!;
    const ek = ck.run.finish();
    ck.result = ek;
    ck.banner = kickCaption(ek, ck.unit, ck.yard);
    adminStop(this.clock);
    const box = this.liveBox;
    if (ek.recvTd) {
      this.score.user += 6;
      if (box) {
        const p: LiveSimPlay = { gain: ek.ret, explosive: true, turnover: false, down: 1, toGo: 10, yard: Math.max(1, 100 - ek.ret), t: 0, lev: 0, punt: true };
        storyUserSnap(box, this.atNow(), p, null);
        storyUserPoints(box, 6, 'TOUCHDOWN');
      }
    }
  }

  private afterCpuKick(): void {
    const ck = this.cpuKick!;
    const ek = ck.result!;
    this.cpuKick = null;
    this.kick = null;
    this.cam.mirror = false;
    if (this.brain) {
      newDrive(this.brain);
      this.dcNote = null;
    }
    if (ek.recvTd && this.userTryMoot()) {
      this.endRegulation();
      return;
    }
    if (ek.recvTd) {
      // The user's try, even with no time left.
      this.drive = { los: OPP_GOAL - 3, ballY: FIELD_W / 2, down: 1, firstDownX: OPP_GOAL, try: true };
      this.toCall('pat');
      return;
    }
    if (ek.kickStart !== null) {
      // The CPU kept it: an onside kick or a muff recovered, or a flag on the user's return team.
      this.cpuDrive(ek.kickStart);
      return;
    }
    this.drive = this.freshDrive(ek.recvStart ?? 25);
    if (this.clock.time <= 0) this.periodOver();
    else this.toCall();
  }

  // ------------------------------------------------------------ render

  render(g: CanvasRenderingContext2D): void {
    this.renderScreen(g);
    this.drawToast(g);
  }

  private renderScreen(g: CanvasRenderingContext2D): void {
    g.imageSmoothingEnabled = false;
    beginLinks(this.menuMouse.x, this.menuMouse.y, this.season ?? undefined);
    if (
      this.screen === 'title' || this.screen === 'exhibition' || this.screen === 'slots' || this.screen === 'newTeam' || this.screen === 'newSettings' ||
      this.screen === 'settings' || this.screen === 'audio' || this.screen === 'worlds' || this.screen === 'newWorld'
    ) {
      this.renderMenu(g);
      return;
    }
    if (this.screen === 'roster') {
      drawRoster(g, buildSquad(TEAMS[this.rosterIdx]), this.rosterPage);
      return;
    }
    if (this.screen === 'wrap' && this.wrapView) {
      drawWrap(g, this.season!, this.wrapView);
      return;
    }
    if (this.screen === 'season') {
      drawSeason(g, this.season!, this.seasonView);
      return;
    }
    if (this.screen === 'team') {
      const s = this.season!;
      drawTeam(g, s, squadFor(s, s.config.userTeamId), this.teamView);
      return;
    }
    if (this.screen === 'program') {
      drawProgram(g, this.season!, this.programView!);
      return;
    }
    if (this.screen === 'league' && this.leagueView) {
      drawLeague(g, this.leagueView);
      return;
    }
    if (this.screen === 'office') {
      drawOffice(g, this.season!, this.officeView, this.t);
      return;
    }
    if (this.screen === 'game') {
      const v = this.gameView!;
      const reel = this.reelOn(v);
      const thumbs: ReelThumb[] = reel?.items.map((it) => ({ still: it.still, clock: it.cue.clock, title: KEY_TITLE[it.k.kind] })) ?? [];
      drawGame(g, this.season!, v, thumbs);
      return;
    }
    if (this.screen === 'playbook') {
      const s = this.season!;
      drawPlaybook(g, squadFor(s, s.config.userTeamId), this.bookView, this.starred, this.userBook());
      return;
    }
    if (this.screen === 'portal') {
      const s = this.season!;
      drawPortal(g, s, this.portalView, staffFor(s, s.config.userTeamId));
      return;
    }
    if (this.screen === 'carousel') {
      drawCarousel(g, this.season!, this.carouselView);
      return;
    }
    if (this.screen === 'departures') {
      drawDepartures(g, this.season!, this.departuresView);
      return;
    }
    if (this.screen === 'review') {
      drawReview(g, this.season!, this.reviewView);
      return;
    }
    if (this.screen === 'growth') {
      drawGrowth(g, this.season!, this.growthView);
      return;
    }
    if (this.screen === 'recruit') {
      drawRecruit(g, this.season!, this.recruitView);
      return;
    }
    if (this.screen === 'staffMeeting' && this.season?.staffMtg) {
      drawStaffMeeting(g, this.season, this.season.staffMtg, this.staffMeetingView, { row: this.recruitView.prow, pos: this.recruitView.ppos });
      return;
    }
    if (this.screen === 'meetings') {
      drawMeetings(g, this.season!, pendingMeetings(this.season!), this.meetingView);
      return;
    }
    if (this.screen === 'redshirts') {
      drawRedshirts(g, this.season!, this.redshirtView);
      return;
    }
    if (this.screen === 'prep') {
      const s = this.season!;
      const r = this.prepView.report;
      drawPrep(g, s, r ? squadFor(s, r.opp) : null, this.prepView, this.starred, staffFor(s, s.config.userTeamId));
      return;
    }
    const show = this.screen === 'notice' ? this.notices[0]?.show : undefined;
    if (show && this.showCtx) {
      drawShow(g, show, this.showCtx, this.crowd!, this.debug);
      return;
    }
    const shaking = this.screen === 'defense' && this.shakeT > 0;
    if (shaking) {
      const a = this.shakeAmp * (this.shakeT / DEF_FEEL.shakeTime);
      g.save();
      g.translate(Math.round((Math.random() - 0.5) * 2 * a), Math.round((Math.random() - 0.5) * 2 * a));
    }
    drawField(g, this.cam, this.user, this.cpu, this.crowd!);
    const kickoff = this.callMode === 'kickoff' || this.kick?.unit === 'kickoff';
    const dl = this.screen === 'defense' ? this.defLive : null;
    if (this.cpuKick) drawLines(g, this.cam, this.cpuKick.run.kp.los, this.cpuKick.run.kp.los);
    else if (dl?.req) drawLines(g, this.cam, dl.req.drive.los, dl.req.drive.firstDownX);
    else drawLines(g, this.cam, kickoff ? this.kickoffLine : this.drive.los, kickoff || this.kick ? OPP_GOAL : this.drive.firstDownX);
    if (this.kick) drawKickPlay(g, this.cam, this.kick, this.debug);
    else if (this.play) drawPlay(g, this.cam, this.play, this.debug, !!dl, this.runAssist(), this.menuMouse, !!dl, dl || this.screen !== 'play' ? undefined : this.qbVisionView(this.play));
    else this.drawBallSpot(g);
    if (dl) this.renderDefense(g, dl);
    if (shaking) g.restore();

    const dq = dl?.req;
    const center = dq ? `${this.cpu.abbr} ${downDistance(dq.drive)}  ${fieldLabel(FIELD_LEN - dq.drive.los)}` : this.watchOnly ? 'FINAL' : this.cpuKick ? `${this.cpu.abbr} ${this.cpuKick.unit === 'punt' ? 'PUNTS' : 'KICKS OFF'}` : kickoff ? 'KICKOFF' : `${downDistance(this.drive)}  ${fieldLabel(this.drive.los)}`;
    const right = dq ? 'DEFENSE' : this.watchOnly ? 'SIMULATED' : this.kick ? this.kick.def.name.toUpperCase() : this.play ? this.play.playDef.name.toUpperCase() : 'PLAY CALL';
    const shown = this.screen === 'notice' ? this.notices[0] : undefined;
    const dp = dl?.run?.play;
    const clockNow = dl && dq ? clockText(this.defClock(dl, dq.t + (dp && dl.stage !== 'pre' ? dp.time - dp.snapTime : 0))) : clockText(this.clock);
    drawScorebug(g, this.user, this.cpu, shown?.score ?? this.score, shown?.clock ?? clockNow, center, right, {
      ...(shown?.to ?? this.to), max: this.toMax(),
    });
    const huddle =
      this.screen === 'call' || (this.screen === 'play' && this.play?.phase === 'presnap') ||
      (this.screen === 'kick' && this.kick?.phase === 'presnap' && !this.cpuKick);
    if (huddle && this.callMode !== 'kickoff') drawPlayClock(g, playClockText(this.clock), this.clock.play, this.t);
    if (huddle && this.callMode === 'normal') drawTempo(g, this.tempo === 'hurry', this.screen === 'call');
    const kicking = this.screen === 'kick' || (this.screen === 'call' && this.cards()[0]?.kind === 'kick');
    if (huddle && this.callMode !== 'kickoff' && !this.drive.try) {
      // A big snap: show the key man's nerve, the QB's or, lining up a kick, the kicker's.
      const place = kicking && this.kick?.unit !== 'punt';
      const lev = this.screen === 'call' ? this.snapLeverage(place) : this.snapLev;
      const man = this.userRoster[place ? 'K' : 'QB'];
      if (lev >= 0.5 && man) drawClutch(g, place ? 'K' : 'QB', confLabel(man.conf ?? 0), man.conf ?? 0);
    }
    if (kicking) drawWind(g, this.wind, windLabel(this.wind));

    if (this.screen === 'call') {
      this.renderCall(g);
      if (this.timeout && !this.subs) this.renderTimeout(g);
      if (!this.watchOnly) drawSubsChip(g, !this.subs && inBox(SUBS_CHIP, this.menuMouse.x, this.menuMouse.y));
      if (this.subs) {
        const kickoff = this.callMode === 'kickoff';
        drawSubs(g, {
          v: this.subs, squad: this.baseUserSquad, lineup: this.lineup, huddle: this.huddleLineup, out: this.outForGame, team: this.user,
          clock: kickoff ? null : { text: playClockText(this.clock), secs: this.clock.play },
          note: this.subs.side === 'def' ? 'DEFENSE: FROM THEIR NEXT DRIVE.' : this.subs.side === 'off' && this.tempo === 'hurry' ? 'AN OFFENSIVE SUB ENDS THE HURRY-UP.' : '',
        });
      }
    } else if (this.screen === 'notice' && this.notices.length) {
      const n = this.notices[0];
      drawBanner(g, n.title, n.sub, n.color ?? '#ffffff', n.extra);
      if (n.note) {
        g.fillStyle = 'rgba(8,10,14,0.78)';
        g.fillRect(0, 100, VIEW_W, 16);
        text(g, n.note, VIEW_W / 2, 104, { size: 8, align: 'center', color: '#9ad7ff' });
      }
      drawHint(g, 'CLICK OR SPACE TO CONTINUE');
    } else if (this.screen === 'final') this.renderFinal(g);
    else if (dl) this.renderDefenseHud(g, dl);
    else if (this.kick) this.renderKickHud(g, this.kick);
    else if (this.play) this.renderPlayHud(g, this.play);
    if (this.debug && this.brain && lastRead && (this.screen === 'call' || this.screen === 'play')) this.renderDcDebug(g);
  }

  /** F1: what the DC expects on this snap and the calls he likes against it (game/defBrain.ts `dcMix`). */
  private renderDcDebug(g: CanvasRenderingContext2D): void {
    const r = lastRead!;
    const b = this.brain!;
    const lines = [
      `DC EXPECTS: ${r.expect.slice(0, 4).map((x) => `${playName(x.id)} ${Math.round(x.w * 100)}`).join(', ')}`,
      `CALLS: ${Object.keys(r.mix).sort((x, y) => r.mix[y] - r.mix[x]).slice(0, 4).map((k) => `${k} ${Math.round(r.mix[k] * 100)}% (id ${Math.round(r.base[k] * 100)}, +${Math.round(r.gain[k] * 100)})`).join('  ')}`,
      `KEY: ${b.keyRead ? `${b.keyRead.slot} ${Math.round(b.keyRead.odds * 100)}%${b.keyed ? ' ON' : ''}` : '-'}   TRAP ${Math.round(b.trapOdds * 100)}%   HEAVY: ${b.heavy ?? '-'}   SNAPS SEEN ${b.model.n.toFixed(1)}`,
    ];
    // The players: the throw they expect right now, and who's on it.
    const e = this.play?.expect;
    if (e) {
      const who = [...this.play!.antic].map(([d, a]) => `${d.slot} ${a.role} ${Math.round(a.s * 100)}`).join(', ');
      lines.push(`THROW: ${e.slot} ${Math.round(e.spot.x - this.play!.los)} YD AT ${e.t.toFixed(1)}S, ${Math.round(e.conf * 100)}%   ${who}`);
    }
    lines.forEach((l, i) => text(g, l.toUpperCase(), 4, 40 + i * 8, { size: 6, color: '#9fe8ff' }));
  }

  private renderKickHud(g: CanvasRenderingContext2D, kp: KickPlay): void {
    const ck = this.cpuKick;
    if (ck) {
      if (ck.banner && ck.result) {
        const r = ck.result;
        const color = r.recvTd ? '#ffd23f' : r.kickStart !== null ? '#ff5a5a' : '#9ad7ff';
        const where = r.recvTd ? 'TOUCHDOWN!' : r.kickStart !== null ? `${this.cpu.abbr} BALL` : `YOUR BALL AT THE ${fieldLabel(OWN_GOAL + (r.recvStart ?? 25)).toUpperCase()}`;
        drawBanner(g, ck.banner.title, ck.banner.line, color, where);
        drawHint(g, 'CLICK OR SPACE TO CONTINUE');
        return;
      }
      text(g, `${this.cpu.abbr}: ${kp.def.name.toUpperCase()}`, VIEW_W / 2, 34, { size: 8, align: 'center', color: '#ffd23f' });
      text(g, `YOUR RETURN TEAM: ${kp.ret === 'block' ? 'PUNT BLOCK' : kp.ret === 'safe' ? 'SAFE' : kp.ret === 'hands' ? 'HANDS TEAM' : 'RETURN'}`, VIEW_W / 2, 46, { align: 'center', color: '#cfe3ff' });
      drawHint(g, 'SPACE: SKIP TO THE RESULT');
      return;
    }
    if (kp.phase === 'over' && kp.outcome && this.applied) {
      const o = kp.outcome;
      const h = this.applied.headline;
      drawBanner(g, o.text, o.sub, o.color, h && h !== o.text && h !== 'BLOCKED' ? h : '');
      drawHint(g, 'CLICK OR SPACE TO CONTINUE');
      return;
    }
    const fg = kp.unit === 'fg' || kp.unit === 'xp';
    if (this.kicker) {
      // The user called it; the kicker kicks it. Their look, the call, and the skip.
      const pre = kp.phase === 'presnap';
      text(g, `${kp.def.name.toUpperCase()}${kp.def.good ? `: ${kp.def.good}` : ''}`, VIEW_W / 2, 34, { size: 8, align: 'center', color: '#ffd23f' });
      text(g, lookText(kp.unit, kp.ret), VIEW_W / 2, 46, { align: 'center', color: kp.ret === 'return' ? '#cfe3ff' : '#ff9a5a' });
      drawHint(g, pre ? 'SPACE: GO NOW   ESC: BACK' : 'SPACE: SKIP TO THE RESULT');
      return;
    }
    if (kp.meter()?.live) {
      drawHint(g, 'SPACE: KICK IT ON THE GREEN');
      return;
    }
    switch (kp.phase) {
      case 'presnap':
        if (kp.unit === 'punt') drawHint(g, 'SPACE/CLICK: SNAP   DRAG + RELEASE, THEN SPACE ON THE GREEN');
        else drawHint(g, 'DRAG + RELEASE, THEN SPACE ON THE GREEN   W/S: LOFT   ESC: BACK');
        if (fg && !kp.aim) {
          const yds = fgDistance(this.drive.los, OPP_GOAL);
          text(g, kp.unit === 'xp' ? 'EXTRA POINT' : `${yds}-YARD ATTEMPT`, VIEW_W / 2, 40, { size: 8, align: 'center', color: '#ffd23f' });
        }
        break;
      case 'snap':
      case 'set':
        drawHint(g, kp.unit === 'punt' ? 'DRAG + RELEASE TO PUNT   W/S LOFT   GET IT OFF!' : 'KICK IS AWAY...');
        break;
      case 'approach':
      case 'flight':
      case 'loose':
        drawHint(g, fg ? 'KICK IS UP...' : 'COVER IT! (AI COVERAGE)');
        break;
      case 'return':
        drawHint(g, 'COVERAGE: TACKLE HIM! (AI PURSUIT)');
        break;
    }
  }

  private renderFinal(g: CanvasRenderingContext2D): void {
    const { user, cpu } = this.score;
    const ot = this.otPeriods();
    const final = ot ? `FINAL/${quarterName(4 + ot)}` : 'FINAL';
    const title = user === cpu ? `${final}: TIE` : user > cpu ? `${final}: ${this.user.abbr} WINS` : `${final}: ${this.cpu.abbr} WINS`;
    drawBanner(g, title, this.scoreLine(), user >= cpu ? '#ffd23f' : '#ff5a5a', `${this.user.school.toUpperCase()} VS ${this.cpu.school.toUpperCase()}`);
    drawHint(g, this.seasonGame || this.watchGame ? 'CLICK OR SPACE TO CONTINUE THE SEASON' : 'CLICK OR SPACE FOR THE EXHIBITION SCREEN');
  }

  private drawBallSpot(g: CanvasRenderingContext2D): void {
    const s = this.callMode === 'kickoff' ? this.cam.toScreen(this.kickoffLine, FIELD_W / 2) : this.cam.toScreen(this.drive.los, this.drive.ballY);
    g.fillStyle = '#7a3e14';
    g.fillRect(Math.round(s.x) - 3, Math.round(s.y) - 2, 6, 3);
  }

  private renderPlayHud(g: CanvasRenderingContext2D, play: Play): void {
    if (play.phase === 'over' && play.outcome && this.applied) {
      const o = play.outcome;
      if (this.drive.try) {
        // A try's banner is the try's result ("TWO-POINT TRY GOOD"), not the play's ("TOUCHDOWN!"); a failed one says how.
        const a = this.applied;
        const title = a.userPoints ? `${a.headline}!` : a.headline;
        const how = o.type === 'td' ? '' : o.text.replace('!', '');
        drawBanner(g, title, o.sub, a.userPoints ? o.color : a.cpuPoints ? '#ff5a5a' : o.color, how === a.headline ? '' : how);
        drawHint(g, 'CLICK OR SPACE TO CONTINUE');
        return;
      }
      const extra = this.applied.headline && this.applied.headline !== o.text.replace('!', '') ? this.applied.headline : '';
      drawBanner(g, o.text, o.sub, o.color, extra);
      this.drawReveal(g, play, extra ? 192 : 180);
      drawHint(g, 'CLICK OR SPACE TO CONTINUE');
      return;
    }
    switch (play.phase) {
      case 'presnap': {
        const hc = this.drive.try ? '' : `H: HARD COUNT (${this.hardCountsLeft})   `;
        if (this.audibleOpen) {
          drawAudible(g, this.audView());
          drawHint(g, '1-4/CLICK: AUDIBLE   CHECK: NOBODY MOVES   SHIFT: THEY SEE IT');
        } else {
          drawHint(
            g,
            play.shifting() ? 'SHIFTING: EVERYONE SET FOR A SECOND   ESC: AUDIBLE'
              : play.motion ? 'IN MOTION: WATCH WHO GOES WITH HIM   ESC: AUDIBLE'
              : `SPACE/CLICK: SNAP   M: MOTION   ${hc}ESC: AUDIBLE`,
          );
        }
        if (this.readHelp() !== 'OFF') this.drawShellRead(g);
        if (this.dcNote) this.drawDcNote(g, 34);
        if (this.checkNote) this.drawNote(g, this.checkNote, this.dcNote ? 50 : 34);
        break;
      }
      case 'snap':
      case 'live': {
        // A called give hands off on its own (`Play.autoGive`); only reads offer the choice.
        const ho = play.autoGive && play.calledGive() ? null : play.handoffOption();
        const give = ho === 'pitch' ? 'R-CLICK PITCH  ' : ho ? 'R-CLICK HAND OFF  ' : '';
        drawHint(g, play.scramble ? 'WASD RUN  SHIFT SPRINT' : play.aim ? 'RELEASE TO THROW  WHEEL/1: BULLET-TOUCH-LOB  SPACE: CANCEL' : `${give}DRAG + RELEASE TO THROW  WASD MOVE QB`);
        break;
      }
      case 'air':
        drawHint(g, play.pitch ? 'PITCH...' : 'BALL IN THE AIR...');
        break;
      case 'run':
        drawHint(
          g,
          play.carrier?.side !== 'off' ? 'TACKLE HIM! (AI PURSUIT)'
            : play.canCut(play.carrier) ? 'W/S STEER  +SPACE: CUT (ONCE)  SHIFT SPRINT  NO KEY: WAIT'
            : 'W/S STEER  A SLOW  SHIFT SPRINT',
        );
        break;
    }
  }

  private drawShellRead(g: CanvasRenderingContext2D): void {
    const s = this.shellRead();
    const w = textWidth(g, s) + 16;
    g.fillStyle = 'rgba(8,10,14,0.8)';
    g.fillRect(Math.round(VIEW_W / 2 - w / 2), 18, Math.round(w), 14);
    text(g, s, VIEW_W / 2, 21, { align: 'center', color: '#ffffff' });
  }

  /** The DC's newest adjustment, as a line over the field. */
  private drawDcNote(g: CanvasRenderingContext2D, y: number): void {
    this.drawNote(g, `DEFENSE: ${this.dcNote}`, y);
  }

  private drawNote(g: CanvasRenderingContext2D, s: string, y: number): void {
    const w = textWidth(g, s) + 16;
    g.fillStyle = 'rgba(40,28,6,0.85)';
    g.fillRect(Math.round(VIEW_W / 2 - w / 2), y - 3, Math.round(w), 14);
    text(g, s, VIEW_W / 2, y, { align: 'center', color: '#ffd23f' });
  }

  /** After the snap: the coverage they were really in, and the look it was shown as. */
  private drawReveal(g: CanvasRenderingContext2D, play: Play, y: number): void {
    const tags = play.def.some((d) => d.assign?.kind === 'spy') ? ' + SPY' : '';
    const s = `THEY WERE IN ${play.defCall.name.toUpperCase()}${tags}${play.disguise && play.isDisguised() ? `, SHOWN AS ${disguiseName(play.disguise)}` : ''}`;
    const w = textWidth(g, s) + 16;
    g.fillStyle = 'rgba(8,10,14,0.8)';
    g.fillRect(Math.round(VIEW_W / 2 - w / 2), y - 3, Math.round(w), 14);
    text(g, s, VIEW_W / 2, y, { align: 'center', color: '#9ad7ff' });
  }

  /** A light pre-snap hint so the user learns to read the shell themselves. */
  private shellRead(): string {
    const play = this.play!;
    const deep = play.def.filter((d) => d.role === 'S' && d.pos.x > play.los + 10).length;
    const walked = play.def.filter((d) => d.role === 'LB' && d.pos.x < play.los + 3).length;
    const press = play.def.filter((d) => d.press).length;
    const shell = deep >= 2 ? 'TWO HIGH' : deep === 1 ? 'SINGLE HIGH' : 'NO DEEP SAFETY';
    if (this.readHelp() === 'SHELL') return shell;
    // The front and the box count are there to see; so is a defender sitting in the middle on the QB.
    const front = play.defCall.front === 'goal' ? '  GOAL LINE' : play.defCall.front === 'bear' ? '  BEAR FRONT' : '';
    const box = play.def.filter((d) => d.pos.x < play.los + 6 && Math.abs(d.pos.y - play.ballY) < 7).length;
    const spy = play.def.some((d) => d.assign?.kind === 'spy') ? '  SPY' : '';
    return `${shell}${front}${box >= 8 ? `  ${box} IN THE BOX` : ''}${walked ? '  LBS WALKED UP' : ''}${press ? `  ${press} PRESSED` : ''}${spy}`;
  }

  private renderCall(g: CanvasRenderingContext2D): void {
    const cards = this.cards();
    const tabs = this.tabs();
    g.fillStyle = 'rgba(8,10,14,0.55)';
    g.fillRect(0, CALL_Y, VIEW_W, 346 - CALL_Y);
    const hc = this.hover >= 0 ? cards[this.hover] : undefined;
    const fallback =
      this.callMode === 'pat' ? 'TOUCHDOWN! KICK THE PAT OR GO FOR TWO'
      : this.callMode === 'kickoff' ? `KICKOFF. ${lookText('kickoff', this.kickLook)}`
      : this.callMode === 'try' ? (this.mustGoForTwo() ? 'OVERTIME: TWO-POINT TRY FROM THE 3' : 'TWO-POINT TRY FROM THE 3   ESC: BACK')
      : this.tabs()[this.tab]?.kind === 'st' && this.drive.down === 4 && !this.ot ? `4TH DOWN. ${lookText('punt', this.kickLook)}`
      : 'CHOOSE A PLAY';
    const tip = hc
      ? (hc.kind === 'twoPt' ? 'Run any play from the 3. Score for two.' : hc.kind === 'kneel' || hc.kind === 'spike' ? CLOCK_TIP[hc.kind] : hc.def.tip).toUpperCase()
      : this.toFlash > 0 ? 'NO TIMEOUTS LEFT'
      : this.timeout ? 'TIMEOUT: CALL A PLAY OR SPACE TO BREAK THE HUDDLE'
      : this.subNote ?? this.clockHint() ?? fallback;
    text(g, tip, VIEW_W / 2, CALL_Y + 6, { size: 8, align: 'center', color: '#ffd23f' });
    if (this.dcNote && this.callMode === 'normal') this.drawDcNote(g, CALL_Y - 16);
    if (!tabs.length) {
      const head = this.callMode === 'pat' ? 'POINT AFTER' : 'KICKOFF';
      text(g, head, VIEW_W / 2, TAB_Y + 3, { align: 'center', color: '#ffffff' });
    }
    tabs.forEach((t, i) => {
      const r = tabRect(i, tabs.length);
      const on = i === this.tab;
      g.fillStyle = on ? this.user.colors.primary : '#141b26';
      g.fillRect(r.x, r.y, r.w, r.h);
      if (on) {
        g.fillStyle = '#ffd23f';
        g.fillRect(r.x, r.y + r.h - 2, r.w, 2);
      }
      text(g, t.label, r.x + r.w / 2, r.y + 3, { align: 'center', color: on ? '#ffffff' : '#8fa0b8', shadow: on ? undefined : false });
    });
    const plays = this.tabPlays();
    if (plays) {
      const ci = this.chipIndex();
      const rects = this.chipRects();
      const vis = rects.filter((r) => r.w > 0);
      if (rects[0].w === 0) text(g, '<', vis[0].x - 10, CHIP_Y + 2, { color: '#8fa0b8', shadow: false });
      if (rects[rects.length - 1].w === 0) text(g, '>', vis[vis.length - 1].x + vis[vis.length - 1].w + 4, CHIP_Y + 2, { color: '#8fa0b8', shadow: false });
      chipsFor(plays).forEach((f, i) => {
        const r = rects[i];
        if (!r.w) return;
        const on = i === ci;
        g.fillStyle = on ? '#24324a' : '#101620';
        g.fillRect(r.x, r.y, r.w, r.h);
        if (on) {
          g.fillStyle = '#ffd23f';
          g.fillRect(r.x, r.y + r.h - 1, r.w, 1);
        }
        const icon = f === 'starred' ? STAR_ICON_W : 0;
        if (icon) drawStar(g, r.x + 5, r.y + 2, on || plays.some((p) => this.starred.has(p.id)));
        text(g, chipLabel(f), r.x + (r.w + icon) / 2, r.y + 2, { align: 'center', color: on ? '#ffd23f' : '#8fa0b8', shadow: false });
      });
      if (!cards.length) {
        text(g, 'NO STARRED PLAYS ON THIS TAB', VIEW_W / 2, CARD_Y0 + 40, { size: 8, align: 'center', color: '#ffffff' });
        text(g, 'A/D: PICK A PACKAGE. CLICK THE STAR ON A CARD TO SAVE IT HERE.', VIEW_W / 2, CARD_Y0 + 56, {
          align: 'center', color: '#8fa0b8', shadow: false,
        });
      }
    }
    cards.forEach((c, i) => {
      if (c.kind === 'play') this.drawCard(g, c.def, i);
      else this.drawKickCard(g, c, i);
    });
    const pages = plays ? this.pageCount() : 1;
    const paging = pages > 1 ? `  W/S PAGE ${Math.min(this.page, pages - 1) + 1}/${pages}` : '';
    drawHint(
      g,
      this.timeout ? `SPACE: BACK TO THE LINE  1-${cards.length} CALL A PLAY  Q/E TAB  U SUBS`
      : plays
        ? `1-${cards.length} PLAY  Q/E TAB  A/D FORMATION${paging}  F FLIP${this.flipCall ? ' (ON)' : ''}`
        : tabs.length ? `CLICK A CARD OR 1-${cards.length}   Q/E: SWITCH TABS` : `CLICK A CARD OR 1-${cards.length}`,
    );
  }

  /** The call screen's line when the clock matters: kneel out a win, spike a running clock in the two-minute drill. */
  private clockHint(): string | null {
    if (this.callMode !== 'normal' || this.ot || this.drive.try) return null;
    const s = this.userSituation();
    if (situationTempo(s) === 'kneel') return 'VICTORY FORMATION: K TO KNEEL IT OUT';
    if (this.clock.mode === 'run' && clockOut(s)) {
      const to = this.to.user > 0 ? `T FOR A TIMEOUT (${this.to.user} LEFT)` : 'NO TIMEOUTS LEFT';
      return s.down < 4 ? `CLOCK RUNNING: X TO SPIKE IT, ${to}` : `CLOCK RUNNING: ${to}`;
    }
    return null;
  }

  private cardFrame(g: CanvasRenderingContext2D, i: number, title: string, sub: string, subColor = '#8fa0b8') {
    const r = cardRect(i);
    const hot = this.hover === i;
    g.fillStyle = hot ? '#24324a' : '#141b26';
    g.fillRect(r.x, r.y, r.w, r.h);
    g.fillStyle = hot ? '#ffd23f' : this.user.colors.primary;
    g.fillRect(r.x, r.y, r.w, 2);
    text(g, `${i + 1} ${title.toUpperCase()}`, r.x + 6, r.y + 5, { color: hot ? '#ffd23f' : '#ffffff' });
    text(g, sub, r.x + 6, r.y + 15, { color: subColor, shadow: false });
    return r;
  }

  /** Kick card: unit and distance, plus a side-on sketch of the kick's flight shape. */
  private drawKickCard(g: CanvasRenderingContext2D, c: Exclude<Card, { kind: 'play' }>, i: number): void {
    if (c.kind === 'twoPt') {
      const r = this.cardFrame(g, i, '2-Pt Try', 'ANY PLAY FROM THE 3');
      // A sketch of the goal line inside the card, whatever its height.
      const sh = Math.max(16, Math.min(40, r.h - 34 - 6));
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(r.x + 40, r.y + 30, r.w - 80, sh);
      g.fillStyle = this.cpu.colors.primary;
      g.fillRect(r.x + r.w - 70, r.y + 30, 30, sh);
      text(g, '+2', r.x + r.w / 2 - 14, r.y + 30 + sh / 2 - 8, { size: 16, align: 'center', color: '#ffd23f' });
      return;
    }
    if (c.kind === 'kneel' || c.kind === 'spike') {
      const kneel = c.kind === 'kneel';
      const r = this.cardFrame(g, i, kneel ? 'Kneel' : 'Spike', kneel ? 'VICTORY FORMATION  (K)' : 'STOP THE CLOCK  (X)');
      text(g, kneel ? '-1 YD, CLOCK RUNS' : 'A DOWN FOR THE CLOCK', r.x + r.w / 2, r.y + r.h - 22, { align: 'center', color: kneel ? '#5ce1ff' : '#ffd23f', shadow: false });
      return;
    }
    const d = c.def;
    if (d.unit === 'punt' || d.unit === 'kickoff') {
      this.drawCallKickCard(g, d, i);
      return;
    }
    let sub = 'FROM THE 3, 20 YARDS';
    let subColor = '#8fa0b8';
    if (d.unit === 'fg') {
      const yds = fgDistance(this.drive.los, OPP_GOAL);
      sub = `${yds}-YARD ATTEMPT${yds > FG_RANGE_HINT ? '  LONG!' : ''}`;
      if (yds > FG_RANGE_HINT) subColor = '#ff9a5a';
    }
    const r = this.cardFrame(g, i, d.name, sub, subColor);
    // Flight sketch: distance across, height up, same scale for every card.
    let pts = this.kickSketch.get(d.id);
    if (!pts) {
      const kicker = this.userRoster.K;
      pts = predictKick({ x: 0, y: 26, z: 0.1 }, { power: 0.85, dir: { x: 1, y: 0 }, loft: d.loft }, kicker.r.kpw, CALM, d.bounce).pts;
      this.kickSketch.set(d.id, pts);
    }
    const x0 = r.x + 12;
    const y0 = r.y + r.h - 8;
    g.fillStyle = 'rgba(255,255,255,0.15)';
    g.fillRect(x0, y0, r.w - 24, 1);
    g.fillStyle = d.directional ? '#ff9f43' : '#5ce1ff';
    for (let k = 0; k < pts.length; k += 2) {
      const p = pts[k];
      const sx = x0 + p.x * 2.3;
      if (sx > r.x + r.w - 8) break;
      g.fillRect(Math.round(sx), Math.round(y0 - p.z * 1.4), 1, 1);
    }
    text(g, `LOFT ${d.loft}`, r.x + r.w - 6, r.y + 6, { align: 'right', color: '#5d6b80', shadow: false });
  }

  /**
   * A punt or kickoff card: where the kicker's version of it comes down and hangs in this wind, how often it
   * goes for a touchback or out of bounds, what it's for and what it risks, and the ST coach's pick.
   */
  private drawCallKickCard(g: CanvasRenderingContext2D, d: KickDef, i: number): void {
    const f = this.kickForecast(d)!;
    let line: string;
    if (d.onside) line = this.kickLook === 'hands' ? 'HANDS TEAM IS IN' : 'NOT EXPECTING IT';
    else line = `${f.land <= 0 ? 'END ZONE' : `THEIR ${Math.max(1, Math.round(f.land))}`}, ${f.hang.toFixed(1)}S HANG`;
    const r = this.cardFrame(g, i, d.name, line, '#cfe3ff');
    const pct = (x: number) => `${Math.round(x * 100)}%`;
    const odds = d.onside ? '' : d.unit === 'punt' ? `TB ${pct(f.tb)} OUT ${pct(f.oob)} IN20 ${pct(f.in20)}` : `TB ${pct(f.tb)} OUT ${pct(f.oob)}`;
    if (odds) text(g, odds, r.x + 6, r.y + 25, { color: '#8fa0b8', shadow: false });
    if (d.good) text(g, `+ ${d.good}`, r.x + 6, r.y + 37, { color: '#5cff7a', shadow: false });
    if (d.risk) text(g, `- ${d.risk}`, r.x + 6, r.y + 47, { color: '#ff9a5a', shadow: false });
    if (this.kickTip === d.id) text(g, 'ST COACH', r.x + r.w - 6, r.y + 6, { align: 'right', color: '#ffd23f', shadow: false });
  }

  private drawCard(g: CanvasRenderingContext2D, p: PlayDef, i: number): void {
    const r = cardRect(i);
    const hot = this.hover === i;
    g.fillStyle = hot ? '#24324a' : '#141b26';
    g.fillRect(r.x, r.y, r.w, r.h);
    g.fillStyle = hot ? '#ffd23f' : this.user.colors.primary;
    g.fillRect(r.x, r.y, r.w, 2);
    text(g, `${i + 1} ${p.name.toUpperCase()}`, r.x + 6, r.y + 5, { color: hot ? '#ffd23f' : '#ffffff' });
    text(g, `${p.formation.name.toUpperCase()}  ${personnelOf(p.formation)}`, r.x + 6, r.y + 15, { color: '#8fa0b8', shadow: false });

    const sb = starRect(r);
    drawStar(g, sb.x + 3, sb.y + 2, this.starred.has(p.id), inRect(this.callMouse.x, this.callMouse.y, sb));
    drawMiniPlay(g, p, { x: r.x + 8, y: r.y + 25, w: r.w - 18, h: r.h - 28 }, this.flipCall);
  }

  /** The menus before a game or dynasty, over the title backdrop. */
  private renderMenu(g: CanvasRenderingContext2D): void {
    const pick = this.screen === 'newTeam' || this.screen === 'newSettings';
    const user = this.screen === 'settings' ? teamById(this.season!.config.userTeamId) : TEAMS[pick ? this.newTeamIdx : this.userIdx];
    const cpu = TEAMS[this.cpuIdx];
    // The crowd is painted in the two teams' colors; repaint it when either changes.
    const key = `${user.id}|${cpu.id}`;
    if (!this.crowd || this.crowdKey !== key) {
      this.crowd = makeCrowd(user, cpu);
      this.crowdKey = key;
    }
    const { x, y } = this.menuMouse;
    switch (this.screen) {
      case 'title':
        // The reel waits for the title's world (applyTitleWorld), so it never flashes in the wrong one.
        if (this.titleReel && this.titleWorld.ready) this.titleReel.draw(g);
        else drawBackdrop(g, this.cam, user, cpu, this.crowd);
        drawMainMenu(g, this.menuItems(), this.menuSel);
        if (this.titleWorld.ready) this.titleReel?.drawCaption(g, 8, 348);
        break;
      case 'exhibition':
        drawBackdrop(g, this.cam, user, cpu, this.crowd, 'EXHIBITION', 'ANY TWO TEAMS, ONE GAME');
        drawExhibition(
          g, user, cpu, `${QUARTER_LABELS[this.qIdx]}: ${QUARTER_OPTIONS[this.qIdx]}:00 QUARTERS, ~${Math.round(QUARTER_DRIVES[this.qIdx])} DRIVES`,
          this.exhibitionOptions().join('  '), x, y, `PLAY DEFENSE: ${LIVE_DEF_LABEL[this.exhibitionLiveDef]} (P)   DEFENSE DRILL (G)`,
          this.exhBusy ? 'LOADING...' : this.exhibitionWorldName(),
        );
        break;
      case 'slots':
        drawBackdrop(g, this.cam, user, cpu, this.crowd, 'DYNASTY', 'PLAY A SAVE OR START A NEW ONE');
        drawSlots(g, usedSlots().map((slot) => ({ slot, meta: slotMeta(slot)! })), SLOTS, this.slotsView);
        break;
      case 'newWorld':
        drawBackdrop(g, this.cam, user, cpu, this.crowd, 'CHOOSE A WORLD', 'THE TEAMS, NAMES AND HISTORY OF THE NEW DYNASTY');
        drawPickWorld(g, worldRows(listWorlds()), this.pickWorld.sel, this.pickWorld.top, this.pickWorld.busy);
        break;
      case 'newTeam':
        drawBackdrop(g, this.cam, user, cpu, this.crowd, 'CHOOSE YOUR SCHOOL', `NEW DYNASTY IN ${this.worldLabel()}`);
        drawNewTeam(g, user, x, y);
        break;
      case 'newSettings':
        drawBackdrop(g, this.cam, user, cpu, this.crowd, 'DYNASTY SETTINGS', `NEW DYNASTY IN ${this.worldLabel()}`);
        drawSettings(g, user, this.settingRows(), this.settingSel, x, y, false, this.settingScroll, this.settingNoteText());
        break;
      case 'settings':
        drawBackdrop(g, this.cam, user, cpu, this.crowd, 'DYNASTY SETTINGS', `IN ${this.worldLabel()}. CHANGES SAVE AS YOU MAKE THEM`);
        drawSettings(g, user, this.settingRows(true), this.settingSel, x, y, true, this.settingScroll, this.settingNoteText());
        break;
      case 'audio':
        drawBackdrop(g, this.cam, user, cpu, this.crowd, 'SETTINGS', 'SOUND AND CREDITS');
        drawAudioSettings(g, this.audioRows(), this.audioSel, CREDITS, x, y);
        break;
      case 'worlds':
        drawBackdrop(g, this.cam, user, cpu, this.crowd, 'WORLDS', 'THE TEAMS, NAMES AND HISTORY YOUR GAMES USE');
        drawWorlds(g, this.libraryRows(), hasWorldsFolder(), this.worldsView);
        break;
    }
  }
}
