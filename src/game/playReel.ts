/* eslint-disable @typescript-eslint/no-explicit-any */
import { Camera } from '../engine/camera';
import { RENDER_SCALE, STEP, VIEW_H, VIEW_W } from '../engine/constants';
import { buildSquad } from '../data/depth';
import { drawPlaybook } from '../render/playbookScreen';
import { drawMiniPlay } from '../render/playDiagram';
import { dist } from '../engine/math';
import { DEF_CALLS } from '../data/defenses';
import { PLAYBOOK } from '../data/plays';
import { CONCEPTS } from '../data/concepts';
import { fakeInput } from '../harness';
import { isEligible, type Player } from '../sim/player';
import { FIELD_W } from '../engine/constants';
import { Tour } from './uiTour';
import { TEAMS } from '../data/teams';
import type { Game } from './game';

/**
 * The play reel (`npm run reel:plays`, scripts/play-reel.mjs): one play against one defensive call, played live
 * in the game as the user sees it up to the snap (the route preview, motion, the jet), then on the film room's
 * autopilot (the auto-runner, the reading QB), drawn as a contact sheet: frames over time and every player's
 * path. Dev only, a tool for looking at plays; it reaches into the Game's private state.
 */

const READ_OPEN = 2.5;
const READ_CAP = 20;

/** Colors by slot for the paths panel. */
const SLOT_COLOR: Record<string, string> = {
  QB: '#ffd23f', RB: '#ff8c1a', SL: '#ff6fb5', FB: '#ff6fb5', X: '#4fb3ff', Z: '#7ff0ff', TE: '#ffffff', TE2: '#d0d0d0', WR4: '#7dff7a',
  LT: '#8a8a8a', LG: '#8a8a8a', C: '#8a8a8a', RG: '#8a8a8a', RT: '#8a8a8a',
};

interface ReelOpts {
  /** When the auto-QB throws, in seconds after the snap (the film room: 1.2 quick game and screens, else 2.2). */
  hold?: number;
  /** An RPO: hand it off (true) or pull and throw its tagged routes. */
  give?: boolean;
  /** Frame times after the snap. */
  at?: number[];
  /** How long to run after the snap. */
  secs?: number;
  flip?: boolean;
}

export function installReel(game: Game): void {
  const tour = new Tour(game);
  const w = window as any;
  const g = game as any;

  const toCall = (): void => {
    w.__tourPause = true;
    if (g.screen === 'call' && g.drive && !g.drive.try) return;
    // A red offense against a blue defense, so the two read apart.
    const hue = (c: string): number => {
      const [r, gg, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      return b - Math.max(r, gg);
    };
    g.userIdx = TEAMS.findIndex((t) => hue(t.colors.primary) < -120);
    g.cpuIdx = TEAMS.findIndex((t) => hue(t.colors.primary) > 60);
    g.seasonGame = null;
    g.season = null;
    g.startGame();
    tour.step(40, () => g.screen === 'call');
  };

  w.__reel = {
    plays: () => PLAYBOOK.map((p) => p.id),
    /**
     * `npm run diagrams`: a play's diagrams on one sheet (a PNG data URL): the playbook page as drawn and
     * mirrored on top, the play cards (as drawn, mirrored) under them at 2x.
     */
    diagram(playId: string): string {
      const def = PLAYBOOK.find((p) => p.id === playId);
      if (!def) throw new Error(`no play ${playId}`);
      const S = RENDER_SCALE;
      const c = document.createElement('canvas');
      c.width = VIEW_W * 2 * S;
      c.height = (VIEW_H + 200) * S;
      const x = c.getContext('2d')!;
      x.imageSmoothingEnabled = false;
      x.fillStyle = '#0d1117';
      x.fillRect(0, 0, c.width, c.height);
      const squad = buildSquad(TEAMS[0]);
      const own = { book: PLAYBOOK, oc: 'diagram', style: 'all plays' };
      [false, true].forEach((flip, i) => {
        x.setTransform(S, 0, 0, S, i * VIEW_W * S, 0);
        drawPlaybook(x, squad, { tab: 0, page: 0, open: playId, flip, mx: -99, my: -99 }, new Set(), own);
      });
      [false, true].forEach((flip, i) => {
        x.setTransform(S * 2, 0, 0, S * 2, (20 + i * 340) * S, (VIEW_H + 8) * S);
        x.fillStyle = '#141b26';
        x.fillRect(0, 0, 152, 88);
        drawMiniPlay(x, def, { x: 6, y: 28, w: 152 - 14, h: 88 - 32 }, flip);
      });
      x.setTransform(1, 0, 0, 1, 0, 0);
      return c.toDataURL('image/png');
    },
    /** A contact sheet (a PNG data URL) of `playId` against `callId`. */
    sheet(playId: string, callId: string, o: ReelOpts = {}): { sheet: string; paths: string } {
      toCall();
      const def = PLAYBOOK.find((p) => p.id === playId);
      const call = DEF_CALLS.find((c) => c.id === callId);
      if (!def || !call) throw new Error(`no play ${playId} or call ${callId}`);
      // A fresh first and 10 at the 35, between the hashes, nobody checking or disguising.
      g.drive = { ...g.drive, los: 35, ballY: FIELD_W / 2, down: 1, firstDownX: 45 };
      // Time on both clocks: no delay of game, no end of the quarter between sheets.
      Object.assign(g.clock, { quarter: 1, time: g.clock.qSecs, play: 25 });
      g.defCall = call;
      g.defTags = {};
      g.disguise = null;
      g.checkDone = true;
      g.flipCall = !!o.flip;
      g.startPlay(def);
      const play = g.play;
      const los = play.los;

      const panels: { img: HTMLCanvasElement; label: string }[] = [];
      const grab = (label: string): void => {
        const c = document.createElement('canvas');
        c.width = VIEW_W;
        c.height = VIEW_H;
        const cg = c.getContext('2d')!;
        game.render(cg);
        panels.push({ img: c, label });
      };

      // Presnap, as the user sees it: the route preview.
      tour.step(0.3);
      grab('PRESNAP');
      // The snap key: a jet play sends the jet man, and the game snaps it as he gets there.
      const paths = new Map<Player, { x: number; y: number }[]>();
      const track = (): void => {
        for (const p of [...play.off, ...play.def]) {
          const a = paths.get(p) ?? [];
          a.push({ x: p.pos.x, y: p.pos.y });
          paths.set(p, a);
        }
      };
      tour.press('Space');
      // Motion: a frame every quarter second until the snap.
      const m0 = play.time;
      let nextShot = 0.25;
      for (let k = 0; k < 600 && play.phase === 'presnap'; k++) {
        track();
        if (play.jetMan && play.time - m0 >= nextShot) {
          grab(`MOTION ${(play.time - m0).toFixed(2)} S`);
          nextShot += 0.25;
        }
        tour.step(STEP);
      }
      const preSnap = new Map<Player, number>();
      for (const [p, a] of paths) preSnap.set(p, a.length);
      const cam = g.cam as Camera;
      const quick = ['quick', 'screen'].includes(def.tags.family);
      const rpo = def.read === 'rpo';
      const hold = o.hold ?? (rpo && !o.give ? 1.3 : quick ? 1.2 : 2.2);
      const at = [...(o.at ?? [0.5, 1.0, 1.6, 2.4, 3.2])];
      const secs = o.secs ?? 4.5;
      const tag = new Set<string>();
      if (rpo && !o.give) for (const c of [def.strong, def.weak]) if (c) for (const r of Object.values(CONCEPTS[c].routes)) tag.add(r as string);
      // A pull: the QB keeps it at the mesh (the game's Play hands off on its own, `autoGive`).
      if (rpo && o.give === false) play.autoGive = false;
      let thrown = false;
      const snapT = play.snapTime;
      for (let k = 0; k < Math.round(secs / STEP) && play.phase !== 'over'; k++) {
        const t = play.time - snapT;
        if ((def.kind === 'run' || (rpo && o.give !== false)) && play.giveDue()) play.handoff();
        if (play.handedOff || play.kept || (def.qbRun && play.phase === 'run')) play.controlled = null;
        if (def.kind !== 'run' && !thrown && play.phase === 'live' && play.carrier === play.qb && t >= hold && !(rpo && o.give !== false)) {
          let best: { p: Player; sep: number } | null = null;
          let read: { p: Player; sep: number; depth: number } | null = null;
          for (const p of play.off as Player[]) {
            if (!isEligible(p) || p.isBlocker || t < p.routeDelay) continue;
            if (tag.size && !(p.routeName && tag.has(p.routeName))) continue;
            if (p.pos.y < 0.5 || p.pos.y > FIELD_W - 0.5) continue;
            let sep = Infinity;
            for (const d of play.def as Player[]) sep = Math.min(sep, dist(d.pos, p.pos));
            if (!best || sep > best.sep) best = { p, sep };
            const depth = Math.min(p.pos.x - los, READ_CAP);
            if (sep >= READ_OPEN && (!read || depth > read.depth)) read = { p, sep, depth };
          }
          const pick = read ?? best;
          if (pick) {
            const { aim, kind } = play.cpuAim(pick.p);
            play.throwBall(aim, kind);
            thrown = true;
          }
        }
        play.update(STEP, fakeInput, cam);
        track();
        const lead = play.phase === 'run' ? 0.4 : play.phase === 'air' ? 0.45 : 0.35;
        cam.follow(play.focusX(), lead);
        if (def.kind === 'run') cam.zoomFollow(play.carrier?.pos ?? play.ball.pos);
        cam.update(STEP);
        if (at.length && t + STEP >= at[0]) grab(`${at.shift()!.toFixed(1)} S`);
      }
      if (at.length) grab(`END ${(play.time - snapT).toFixed(1)} S`);

      // Every player's path on a plain plot fitted to them: dashed before the snap, a dot every half second.
      const pc = document.createElement('canvas');
      pc.width = 1400;
      pc.height = 1000;
      const pg = pc.getContext('2d')!;
      pg.fillStyle = '#1d3a1d';
      pg.fillRect(0, 0, pc.width, pc.height);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [p, pts] of paths) {
        const keep = p.side === 'off' ? pts : pts.filter((q) => q.x - los < 25);
        for (const q of keep) {
          x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
        }
      }
      x0 -= 2; x1 += 2; y0 -= 2; y1 += 2;
      // Drawn as a play diagram: upfield is up, the field's far sideline (y 0) to the left.
      const k = Math.min((pc.width - 40) / (y1 - y0), (pc.height - 40) / (x1 - x0));
      const P = (q: { x: number; y: number }) => ({ x: 20 + (q.y - y0) * k, y: 20 + (x1 - q.x) * k });
      pg.strokeStyle = 'rgba(255,255,255,0.18)';
      pg.lineWidth = 1;
      for (let yd = Math.ceil(x0); yd <= x1; yd++) {
        const sy = P({ x: yd, y: 0 }).y;
        pg.beginPath();
        pg.moveTo(0, sy);
        pg.lineTo(pc.width, sy);
        if ((yd - los) % 5 === 0) pg.stroke();
        pg.closePath();
      }
      pg.strokeStyle = '#4fb3ff';
      pg.beginPath();
      pg.moveTo(0, P({ x: los, y: 0 }).y);
      pg.lineTo(pc.width, P({ x: los, y: 0 }).y);
      pg.stroke();
      const carrier = play.carrier as Player | null;
      for (const [p, pts] of paths) {
        const off = p.side === 'off';
        const col = off ? (SLOT_COLOR[p.slot] ?? '#ffffff') : 'rgba(255,90,90,0.75)';
        const pre = preSnap.get(p) ?? 0;
        pg.strokeStyle = col;
        pg.fillStyle = col;
        for (const [from, to, dash] of [[0, pre, true], [Math.max(0, pre - 1), pts.length, false]] as [number, number, boolean][]) {
          if (to - from < 2) continue;
          pg.setLineDash(dash ? [4, 4] : []);
          pg.lineWidth = p === carrier ? 4 : off ? 2 : 1.5;
          pg.beginPath();
          for (let i = from; i < to; i++) {
            const s2 = P(pts[i]);
            if (i === from) pg.moveTo(s2.x, s2.y);
            else pg.lineTo(s2.x, s2.y);
          }
          pg.stroke();
        }
        pg.setLineDash([]);
        // A dot every half second after the snap.
        for (let i = pre; i < pts.length; i += Math.round(0.5 / STEP)) {
          const s2 = P(pts[i]);
          pg.fillRect(s2.x - 2, s2.y - 2, 4, 4);
        }
        const s0 = P(pts[0]);
        pg.font = off ? 'bold 16px monospace' : '12px monospace';
        pg.fillText(p.slot, s0.x + 4, s0.y - 4);
      }
      const o2 = play.outcome;
      const mm = play.motion;
      const stuck = play.snapTime == null || play.phase === 'presnap'
        ? ` STUCK screen ${g.screen} motion ${!!mm} turn ${mm ? `${mm.turn.x.toFixed(1)},${mm.turn.y.toFixed(1)}` : '-'} at ${mm ? `${mm.who.pos.x.toFixed(1)},${mm.who.pos.y.toFixed(1)}` : '-'} due ${play.jetDue()} can ${play.canSnap()} shift ${play.shifting()} audible ${g.audibleOpen}`
        : '';
      const result = (o2 ? `${o2.type} ${(o2.spot - los).toFixed(1)} yd` : play.phase) + stuck;
      pg.font = 'bold 22px monospace';
      pg.fillStyle = '#ffd23f';
      pg.fillText(`${def.name} vs ${call.name}${rpo ? (o.give === false ? ' PULL' : ' GIVE') : ''}: ${result}`, 12, pc.height - 12);

      // The sheet: three across.
      const cols = 3;
      const rows = Math.ceil(panels.length / cols);
      const sheet = document.createElement('canvas');
      sheet.width = VIEW_W * 2 * cols;
      sheet.height = (VIEW_H * 2 + 24) * rows + 30;
      const sg = sheet.getContext('2d')!;
      sg.fillStyle = '#000';
      sg.fillRect(0, 0, sheet.width, sheet.height);
      sg.font = '20px monospace';
      sg.fillStyle = '#fff';
      sg.fillText(`${def.name} (${def.id})  vs  ${call.name}${rpo ? (o.give === false ? '  PULL' : '  GIVE') : ''}`, 8, 22);
      panels.forEach((p, i) => {
        const x = (i % cols) * VIEW_W * 2;
        const y = 30 + Math.floor(i / cols) * (VIEW_H * 2 + 24);
        sg.imageSmoothingEnabled = false;
        sg.drawImage(p.img, x, y + 24, VIEW_W * 2, VIEW_H * 2);
        sg.fillStyle = '#ffd23f';
        sg.fillText(p.label, x + 6, y + 18);
      });
      g.play = null;
      g.screen = 'call';
      return { sheet: sheet.toDataURL('image/png'), paths: pc.toDataURL('image/png'), result } as any;
    },
  };
}
