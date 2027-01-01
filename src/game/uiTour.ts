/* eslint-disable @typescript-eslint/no-explicit-any */
import { Input } from '../engine/input';
import { STEP } from '../engine/constants';
import { TEAMS } from '../data/teams';
import { defaultConfig, newSeason, advanceWeek, simSeason } from '../season/season';
import { startOffseason, advanceOffseason } from '../season/offseason';
import { saveSlot, usedSlots, deleteSlot } from '../season/save';
import type { SeasonState } from '../season/types';
import { stressWorld, type StressKind } from '../world/stressWorld';
import { deleteWorld, installWorld, listWorlds, setExhibitionWorld, useWorld } from '../world/store';
import type { WorldFile } from '../world/schema';
import { checkWorld } from '../world/validate';
import { leagueRules } from '../world/edit';
import type { Game } from './game';

/**
 * The UI tour (docs/UI.md, `npm run uitour`): every screen of the game set up in turn, in a world, for
 * scripts/ui-tour.mjs to screenshot and read the UI audit's flags off (render/uiAudit.ts). Dev only: it
 * reaches into the Game's private state, so it stays a tool, never a path the game takes.
 *
 * The page's own loop keeps rendering but stops updating while the tour runs (`__tourPause`): the tour
 * steps the game itself with its own input, so a stop is the same every run.
 */

/** A fake input the tour presses keys and clicks on. */
class TourInput {
  keys = new Set<string>();
  pressed = new Set<string>();
  mouse = { x: 0, y: 0, downX: 0, downY: 0, down: false, pressed: false, released: false, rpressed: false, wheel: 0, flip: 0 };
  typed: string[] = [];
}
Object.setPrototypeOf(TourInput.prototype, Input.prototype);

export interface Stop {
  name: string;
  run: (t: Tour) => void | Promise<void>;
}

export class Tour {
  /** An Input with nothing behind it: `fake` is the same object, its sets open to the tour. */
  private fake = new TourInput();
  readonly input = this.fake as unknown as Input;
  private states = new Map<string, SeasonState>();

  constructor(readonly game: Game) {}

  get g(): any {
    return this.game as any;
  }

  /** Steps the game `secs` seconds with nothing pressed (or until `until` holds). */
  step(secs: number, until?: () => boolean): boolean {
    for (let k = 0; k < Math.round(secs / STEP); k++) {
      if (until?.()) return true;
      this.game.update(STEP * this.game.timeScale(), this.input);
      this.input.endStep();
    }
    return until?.() ?? true;
  }

  press(...codes: string[]): void {
    for (const c of codes) {
      this.fake.pressed.add(c);
      this.game.update(STEP, this.input);
      this.input.endStep();
    }
  }

  /** The mouse at (x, y) in view pixels, with a click when `click`. */
  mouseAt(x: number, y: number, click = false): void {
    Object.assign(this.fake.mouse, { x, y, pressed: click, released: click });
    this.game.update(STEP, this.input);
    this.input.endStep();
  }

  wheel(n: number): void {
    this.fake.mouse.wheel = n;
    this.fake.mouse.flip = Math.sign(n);
    this.game.update(STEP, this.input);
    this.input.endStep();
  }

  screen(): string {
    return this.g.screen;
  }

  /** The user's team: the one with the longest school and mascot, so the stress worlds show their worst. */
  userTeam(): string {
    return [...TEAMS].sort((a, b) => b.school.length + b.mascot.length - (a.school.length + a.mascot.length))[0].id;
  }

  /** A season state by stage, built once a world (the tour's own; never saved over the player's). */
  season(stage: 'new' | 'mid' | 'end' | 'carousel' | 'departures' | 'portal' | 'signing' | 'next'): SeasonState {
    const make = (): SeasonState => {
      const cfg = { ...defaultConfig(this.userTeam()), length: 'open' as const, delegate: { depthChart: true, gamePlan: true } };
      if (stage === 'new') return newSeason(cfg, 7);
      if (stage === 'mid') {
        const s = this.season('new');
        for (let k = 0; k < 7; k++) advanceWeek(s);
        return s;
      }
      if (stage === 'end') {
        const s = this.season('mid');
        simSeason(s);
        return s;
      }
      if (stage === 'carousel') {
        const s = this.season('end');
        startOffseason(s);
        return s;
      }
      const order = ['carousel', 'departures', 'portal', 'signing', 'next'] as const;
      let s = this.season(order[order.indexOf(stage) - 1]);
      // Each advance moves the offseason a round; on to the next stage (a new season after signing day).
      for (let k = 0; k < 40; k++) {
        const was = s.offseason?.stage;
        s = advanceOffseason(s);
        if (stage === 'next' ? !s.offseason : s.offseason?.stage !== was) break;
      }
      return s;
    };
    if (!this.states.has(stage)) this.states.set(stage, make());
    return structuredClone(this.states.get(stage)!);
  }

  /** Puts the game in a season at `stage`, on the hub. */
  useSeason(stage: Parameters<Tour['season']>[0]): SeasonState {
    const s = this.season(stage);
    this.g.season = s;
    this.g.slot = 0;
    this.g.programBack = [{ screen: 'season' }];
    this.g.screen = 'season';
    this.g.seasonView = { nav: 'HOME', sub: 0, scroll: 0, mx: 0, my: 0 };
    return s;
  }

  /** The user's game played most recently. */
  userGame(s: SeasonState): string {
    const u = s.config.userTeamId;
    return s.games.filter((x) => x.result && (x.home === u || x.away === u)).at(-1)!.id;
  }

  forget(): void {
    this.states.clear();
  }

  /** The world the stops run in (null: the default). */
  world: WorldFile | null = null;

  /** Lets the screens' loads (a world, a save) finish. */
  settle(ms = 80): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }
}

const hubPanels = ['HOME', 'SCHEDULE', 'SCORES', 'STANDINGS', 'POLLS', 'NEWS', 'LEADERS', 'AWARDS', 'PLAYOFF'];

/** A broken world file: an import check with errors, warnings and clamps, long enough to scroll. */
function brokenCheck(): any {
  const w: any = stressWorld('spaced');
  w.conferences.push({ name: w.conferences[0].name });
  for (const t of Object.values<any>(w.teams).slice(0, 40)) {
    t.prestige = 500;
    t.colors = { primary: 'red', secondary: '#12' };
  }
  return { ...checkWorld(w), file: 'A VERY LONG FILE NAME FOR A WORLD THAT IS BROKEN IN MANY WAYS.bcfworld.json' };
}

export const STOPS: Stop[] = [
  // ---------------------------------------------------------------- menus
  { name: 'title', run: (t) => t.g.toTitle() },
  { name: 'sound', run: (t) => t.g.toAudio('title') },
  { name: 'worlds', run: (t) => t.g.toWorlds() },
  {
    name: 'worlds-note',
    run: (t) => {
      t.g.toWorlds();
      t.g.worldsView.note = 'COULD NOT OPEN THE FOLDER. RESTART THE GAME AND TRY AGAIN. ERROR: EACCES PERMISSION DENIED, OPEN C:\\USERS\\SOMEBODY\\DOCUMENTS\\BARELY COLLEGE FOOTBALL\\WORLDS';
    },
  },
  {
    name: 'worlds-many',
    run: (t) => {
      const have = listWorlds().length;
      for (let k = have; k < 40; k++) installWorld({ ...stressWorld(k % 2 ? 'max' : 'spaced'), name: `${'LONG WORLD NAME NUMBER'} ${k} ${'W'.repeat(14)}`.slice(0, 40) });
      t.g.toWorlds();
      for (let k = 0; k < 6; k++) t.wheel(1);
    },
  },
  {
    name: 'worlds-delete',
    run: (t) => {
      t.g.toWorlds();
      t.press('KeyS', 'KeyS', 'Delete');
    },
  },
  {
    name: 'worlds-check',
    run: (t) => {
      t.g.toWorlds();
      t.g.worldsView.check = brokenCheck();
    },
  },
  {
    name: 'worlds-check-end',
    run: (t) => {
      t.g.toWorlds();
      t.g.worldsView.check = brokenCheck();
      for (let k = 0; k < 60; k++) t.wheel(1);
    },
  },
  {
    name: 'pick-world',
    run: (t) => {
      t.g.toPickWorld();
      for (let k = 0; k < 5; k++) t.press('KeyS');
    },
  },
  {
    name: 'saves-empty',
    run: (t) => {
      for (const k of usedSlots()) deleteSlot(k);
      t.g.toSlots();
    },
  },
  {
    name: 'saves-full',
    run: (t) => {
      const s = t.season('new');
      for (let k = 1; k <= 20; k++) saveSlot(k, s);
      t.g.toSlots();
      for (let k = 0; k < 8; k++) t.press('KeyS');
    },
  },
  {
    name: 'saves-delete',
    run: (t) => {
      t.g.toSlots();
      t.press('KeyS', 'KeyS', 'Delete');
    },
  },
  { name: 'exhibition', run: (t) => t.g.toExhibition() },
  {
    name: 'new-team',
    run: (t) => {
      t.g.newTeamIdx = TEAMS.findIndex((x) => x.id === t.userTeam());
      t.g.screen = 'newTeam';
    },
  },
  {
    name: 'new-settings',
    run: (t) => {
      t.g.newTeamIdx = TEAMS.findIndex((x) => x.id === t.userTeam());
      t.g.toNewSettings?.() ?? (t.g.screen = 'newSettings');
      for (let k = 0; k < 30; k++) t.press('KeyS');
    },
  },
  {
    name: 'roster',
    run: async (t) => {
      t.g.toExhibition();
      await t.settle();
      t.press('KeyR');
    },
  },

  // ---------------------------------------------------------------- a live game
  {
    name: 'game-kickoff',
    run: (t) => {
      t.g.userIdx = TEAMS.findIndex((x) => x.id === t.userTeam());
      t.g.cpuIdx = (t.g.userIdx + 1) % TEAMS.length;
      t.g.seasonGame = null;
      t.g.season = null;
      t.g.startGame();
      t.step(0.6);
    },
  },
  { name: 'game-call', run: (t) => { if (!t.step(40, () => t.screen() === 'call')) throw new Error(`no call screen: ${t.screen()}`); } },
  { name: 'game-call-tab', run: (t) => t.press('KeyE', 'KeyE') },
  { name: 'game-subs', run: (t) => t.press('KeyU') },
  { name: 'game-presnap', run: (t) => { t.press('Escape'); t.press('Digit1'); t.step(0.2); } },
  { name: 'game-play', run: (t) => { t.press('Space'); t.step(1.5); } },
  { name: 'game-after', run: (t) => { t.step(12, () => t.screen() !== 'play'); } },
  {
    name: 'game-final',
    run: (t) => {
      t.g.score = { user: 63, cpu: 59 };
      t.g.notices = [];
      t.g.screen = 'final';
    },
  },

  // ---------------------------------------------------------------- the hub in season
  ...hubPanels.map((p): Stop => ({
    name: `hub-${p.toLowerCase()}`,
    run: (t) => {
      t.useSeason('mid');
      t.g.seasonView.nav = p;
    },
  })),
  { name: 'hub-preseason', run: (t) => t.useSeason('new') },
  { name: 'hub-play-menu', run: (t) => { t.useSeason('mid'); t.g.seasonView.playMenu = 0; } },
  { name: 'team', run: (t) => { t.useSeason('mid'); t.g.toTeam(); } },
  ...['OVERVIEW', 'SEASON', 'HISTORY', 'NEWS', 'REGISTRY', 'STAFF', 'ALUMNI'].map((tab, i): Stop => ({
    name: `program-${tab.toLowerCase()}`,
    run: (t) => {
      const s = t.useSeason('mid');
      t.g.toProgram(s.config.userTeamId, i);
    },
  })),
  { name: 'program-other', run: (t) => { t.useSeason('mid'); t.g.toProgram(TEAMS[3].id, 0); } },
  { name: 'playbook', run: (t) => { t.useSeason('mid'); t.g.toBook(); } },
  ...[0, 1, 2].map((tab): Stop => ({ name: `prep-${tab}`, run: (t) => { t.useSeason('mid'); t.g.toPrep(); t.g.prepView.tab = tab; } })),
  { name: 'office', run: (t) => { t.useSeason('mid'); t.g.devOffice(); } },
  { name: 'settings', run: (t) => { t.useSeason('mid'); t.g.toSettings(); } },
  { name: 'league', run: (t) => { const s = t.useSeason('mid'); t.g.toLeague(s.config.userTeamId); } },
  { name: 'league-conf', run: (t) => { const s = t.useSeason('mid'); t.g.toLeague(s.config.userTeamId); Object.assign(t.g.leagueView, { col: 4, drop: { hi: 0 } }); } },
  {
    name: 'league-rename',
    run: (t) => {
      // A conference's header being renamed.
      const s = t.useSeason('mid');
      t.g.toLeague(s.config.userTeamId);
      const v = t.g.leagueView;
      v.sel = v.items.findIndex((x: { k: string }) => x.k === 'conf');
      v.top = 0;
      Object.assign(v, { col: 1, edit: { text: 'The Great Lakes Conf' } });
    },
  },
  {
    name: 'league-color',
    run: (t) => {
      const s = t.useSeason('mid');
      t.g.toLeague(s.config.userTeamId);
      const v = t.g.leagueView;
      const it = v.items[v.sel];
      const r = v.rows[it.i];
      Object.assign(v, { col: 0, color: { primary: r.primary, secondary: r.secondary, which: 1, hex: '#12A', fresh: false } });
    },
  },
  {
    name: 'league-issues',
    run: (t) => {
      // Half of one conference moved to another, a long name typed: errors, warnings and edited cells.
      const s = t.useSeason('mid');
      t.g.toLeague(s.config.userTeamId);
      const v = t.g.leagueView;
      const from = v.rows[v.items[v.sel].i].conference;
      const to = v.rows.find((r: { conference: string }) => r.conference !== from).conference;
      v.rows.filter((r: { conference: string }) => r.conference === from).slice(0, 8).forEach((r: { conference: string }) => (r.conference = to));
      v.rows[v.items[v.sel].i].school = 'WWWWWWWWWWWWWWWWWWWWWW';
      v.confs[0].name = 'CONFWWWWWWWWWWWWWWWW';
      v.check = leagueRules(v.rows, v.confs);
    },
  },
  ...[0, 1, 2].map((tab): Stop => ({
    name: `game-page-${tab}`,
    run: (t) => {
      const s = t.useSeason('mid');
      t.g.toGame(t.userGame(s));
      t.g.gameView.tab = tab;
    },
  })),
  {
    name: 'wrap',
    run: (t) => {
      const s = t.useSeason('mid');
      s.seenMoments = Math.max(0, (s.moments?.length ?? 0) - 12);
      t.g.toSeason();
      t.step(2.5);
    },
  },
  // Later scenes of the same wrap.
  { name: 'wrap-1', run: (t) => t.step(5) },
  { name: 'wrap-2', run: (t) => t.step(5) },
  { name: 'hub-end', run: (t) => { t.useSeason('end'); t.g.seasonView.nav = 'PLAYOFF'; } },

  // ---------------------------------------------------------------- the offseason
  ...[0, 1, 2].map((tab): Stop => ({ name: `carousel-${tab}`, run: (t) => { t.useSeason('carousel'); t.g.toOffseason(); t.g.carouselView.tab = tab; } })),
  ...[0, 1, 2].map((tab): Stop => ({ name: `departures-${tab}`, run: (t) => { t.useSeason('departures'); t.g.toOffseason(); t.g.departuresView.tab = tab; } })),
  ...[0, 1, 2, 3].map((tab): Stop => ({ name: `portal-${tab}`, run: (t) => { t.useSeason('portal'); t.g.toOffseason(); t.g.portalView.tab = tab; } })),
  ...[0, 1, 2, 3].map((tab): Stop => ({ name: `recruit-${tab}`, run: (t) => { t.useSeason('signing'); t.g.toOffseason(); t.g.recruitView.tab = tab; } })),
  ...[0, 1, 2, 3, 4, 5].map((tab): Stop => ({ name: `review-${tab}`, run: (t) => { t.useSeason('next'); t.g.toReview(true); t.g.reviewView.tab = tab; } })),
  { name: 'growth', run: (t) => { t.useSeason('next'); t.g.toReview(true); t.g.screen = 'growth'; } },
];

/** The tour's handle on the page: `window.__tour`. */
export function installTour(game: Game): void {
  const tour = new Tour(game);
  const w = window as any;
  w.__tour = {
    stops: () => STOPS.map((s) => s.name),
    /** The world for the stops that follow: the default, or a stress world installed and used. */
    world(kind: 'default' | StressKind): void {
      tour.forget();
      for (const e of listWorlds()) deleteWorld(e.id);
      tour.world = kind === 'default' ? null : stressWorld(kind);
      // The exhibition opens in it too.
      setExhibitionWorld(tour.world ? installWorld(tour.world).id : null);
      useWorld(tour.world);
    },
    async run(i: number): Promise<string> {
      w.__tourPause = true;
      w.__uiAudit = { draws: [], cuts: [], flags: [] };
      try {
        useWorld(tour.world);
        await STOPS[i].run(tour);
        // A screen that loads its world (the title's last save, the exhibition's pick) has it by now; the tour's stands.
        await tour.settle();
        useWorld(tour.world);
        return '';
      } catch (e) {
        return String((e as Error)?.stack ?? e);
      }
    },
    screen: () => tour.screen(),
  };
}
