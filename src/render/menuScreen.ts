import { teamRatings, buildSquad } from '../data/depth';
import { drawLogo as drawTeamLogo } from '../world/logos';
import type { Team } from '../data/teams';
import type { Camera } from '../engine/camera';
import { VIEW_W } from '../engine/constants';
import { slotTeam, type SlotMeta } from '../season/save';
import { drawField } from './field';
import { drawHint, drawScrollbar } from './hud';
import { getSprite, teamUniform } from './sprites';
import { fitCell, text, textWidth } from './text';

/**
 * The screens before a game or a dynasty: the main menu, the exhibition setup, the dynasty save
 * slots, choosing a school and the dynasty settings. All share the title backdrop: the field and
 * crowd in the two teams' colors, dimmed. Input is in game/game.ts.
 */

export type Box = { x: number; y: number; w: number; h: number };

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const ACCENT = '#9ad7ff';
const GOLD = '#ffd23f';
const RED = '#ff5a5a';
const CARD = '#141b26';
const CARD_HOT = '#24324a';

export const inBox = (b: Box, x: number, y: number) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

/** The field and crowd behind every menu, dimmed, with an optional title. */
export function drawBackdrop(
  g: CanvasRenderingContext2D, cam: Camera, user: Team, cpu: Team, crowd: HTMLCanvasElement, title?: string, sub?: string,
): void {
  drawField(g, cam, user, cpu, crowd);
  g.fillStyle = 'rgba(8,10,14,0.72)';
  g.fillRect(0, 0, VIEW_W, 360);
  if (!title) return;
  text(g, title, VIEW_W / 2, 26, { size: 16, align: 'center', color: GOLD, shadow: '#7a3e14' });
  if (sub) text(g, sub, VIEW_W / 2, 50, { align: 'center', color: '#cfd6df' });
}

function button(g: CanvasRenderingContext2D, b: Box, label: string, hot: boolean, color = GOLD): void {
  g.fillStyle = hot ? CARD_HOT : CARD;
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = hot ? color : DIM;
  g.fillRect(b.x, b.y, b.w, 1);
  g.fillRect(b.x, b.y + b.h - 1, b.w, 1);
  g.fillRect(b.x, b.y, 1, b.h);
  g.fillRect(b.x + b.w - 1, b.y, 1, b.h);
  text(g, label, b.x + b.w / 2, b.y + Math.round((b.h - 8) / 2), { align: 'center', color: hot ? color : '#ffffff' });
}

/** The big button at the foot of the setup screens: KICK OFF, NEXT, START DYNASTY. */
export const GO_BTN: Box = { x: VIEW_W / 2 - 90, y: 290, w: 180, h: 20 };

/** The exhibition's SIM GAME, beside KICK OFF: the game played through the engine, watched at the DRIVES level. */
export const SIM_GAME_BTN: Box = { x: VIEW_W / 2 + 100, y: 290, w: 100, h: 20 };

/** The dynasty SETTINGS page's EDIT LEAGUE, beside DONE: the league editor (render/leagueScreen.ts). */
export const LEAGUE_BTN: Box = { x: VIEW_W / 2 + 100, y: 290, w: 120, h: 20 };

/** The gold GO button, like the hub's main action. */
function goButton(g: CanvasRenderingContext2D, label: string, hot: boolean): void {
  const b = GO_BTN;
  g.fillStyle = hot ? '#ffe680' : GOLD;
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = '#7a3e14';
  g.fillRect(b.x, b.y + b.h - 2, b.w, 2);
  text(g, label, b.x + b.w / 2, b.y + 6, { align: 'center', color: '#1a1206', shadow: false });
}

// ------------------------------------------------------------ main menu

export interface MenuItem {
  id: 'continue' | 'dynasty' | 'exhibition' | 'worlds' | 'sound';
  label: string;
  desc: string;
}

const MENU_W = 280;
const MENU_H = 32;
const MENU_Y = 104;
const MENU_STEP = 40;

export function menuRect(i: number): Box {
  return { x: VIEW_W / 2 - MENU_W / 2, y: MENU_Y + i * MENU_STEP, w: MENU_W, h: MENU_H };
}

/**
 * The title logo: BARELY in white over COLLEGE FOOTBALL in gold, each with a dark outline and a drop
 * shadow so it reads over the field and the highlight reel. Sizes are in view pixels.
 */
const LOGO = {
  cx: VIEW_W / 2,
  top: { s: 'BARELY', size: 24, y: 14, color: '#ffffff' },
  main: { s: 'COLLEGE FOOTBALL', size: 28, y: 46, color: GOLD, shade: '#b8860b' },
  edge: '#07060f',
  /** Outline thickness and how far the drop shadow sits down and right. */
  outline: 2, drop: 3,
  /**
   * Spacing fixes for the monospaced font, in view pixels per point of size. Most letters' ink fills
   * their cell from the left edge, so letters sit 1/8 of the size apart (3 px at 24). L's and T's ink
   * starts 1/8 in, which doubles the gap before them: `inset` takes it back. `kern` overrides a pair:
   * Y's stem sits 3/8 in, so after an L's foot LY takes 3/8 to put the stem the same 1/8 away.
   */
  inset: { L: 0.125, T: 0.125 } as Record<string, number>,
  kern: { LY: -0.375 } as Record<string, number>,
};

/** A line with a dark outline and drop shadow; `shade` is an inner shadow one pixel down and right. */
function logoLine(g: CanvasRenderingContext2D, s: string, y: number, size: number, color: string, shade?: string): void {
  const { cx, edge, outline: o, drop, kern, inset } = LOGO;
  // Letter by letter, so the spacing can move one: each letter's left edge in half pixels (the canvas
  // has two device pixels a view pixel), then the line centered.
  const cell = textWidth(g, 'M', size);
  const half = (v: number) => Math.round(v * 2) / 2;
  const xs: number[] = [];
  let x = 0;
  for (let i = 0; i < s.length; i++) {
    if (i) x += cell + half((kern[s[i - 1] + s[i]] ?? -(inset[s[i]] ?? 0)) * size);
    xs.push(x);
  }
  const left = half(cx - (x + cell) / 2);
  // text() snaps to whole pixels, so a half is a shift of the canvas.
  const glyph = (ch: string, gx: number, gy: number, c: string) => {
    const f = gx - Math.floor(gx);
    g.save();
    g.translate(f, 0);
    text(g, ch, Math.floor(gx), gy, { size, color: c, shadow: false });
    g.restore();
  };
  const at = (dx: number, dy: number, c: string) => [...s].forEach((ch, i) => glyph(ch, left + xs[i] + dx, y + dy, c));
  for (let dx = -o; dx <= o + drop; dx++) for (let dy = -o; dy <= o + drop; dy++) at(dx, dy, edge);
  if (shade) at(2, 2, shade);
  at(0, 0, color);
}

function drawLogo(g: CanvasRenderingContext2D): void {
  const { top, main } = LOGO;
  logoLine(g, top.s, top.y, top.size, top.color);
  logoLine(g, main.s, main.y, main.size, main.color, main.shade);
}

/** The title's menu, over the backdrop or the highlight reel (game/titleReel.ts). */
export function drawMainMenu(g: CanvasRenderingContext2D, items: MenuItem[], sel: number): void {
  drawLogo(g);
  items.forEach((it, i) => {
    const r = menuRect(i);
    const hot = i === sel;
    g.fillStyle = hot ? CARD_HOT : 'rgba(20,27,38,0.85)';
    g.fillRect(r.x, r.y, r.w, r.h);
    g.fillStyle = hot ? GOLD : '#2a3546';
    g.fillRect(r.x, r.y, 3, r.h);
    text(g, `${hot ? '> ' : ''}${it.label}`, r.x + 14, r.y + 6, { size: 8, color: hot ? GOLD : '#ffffff' });
    text(g, it.desc, r.x + 14, r.y + 19, { color: hot ? '#cfd6df' : SOFT, shadow: false });
  });
}

// ------------------------------------------------------------ team panels (exhibition, choosing a school)

/** One team: its player, the < > arrows, school, conference and ratings. Clicks: y 150-222 team, 222-238 conference. */
export function drawTeamPanel(g: CanvasRenderingContext2D, t: Team, cx: number, label: string, keys: string, home: boolean): void {
  text(g, label, cx, 92, { align: 'center', color: SOFT });
  // A world file's logo stands in for the player (docs/WORLDFILE.md).
  if (!drawTeamLogo(g, t.id, cx, 156, 96, 80)) g.drawImage(getSprite(teamUniform(t, home), '#c68a5e', 'stand', home ? 1 : -1), cx - 40, 112, 80, 88);
  text(g, '<', cx - 70, 152, { size: 16, align: 'center', color: GOLD });
  text(g, '>', cx + 70, 152, { size: 16, align: 'center', color: GOLD });
  text(g, t.school.toUpperCase(), cx, 206, { size: t.school.length > 13 ? 8 : 12, align: 'center', color: '#ffffff' });
  text(g, `< ${t.conference.toUpperCase()} >`, cx, 224, { align: 'center', color: ACCENT });
  const r = teamRatings(buildSquad(t));
  text(g, `OVR ${r.ovr}  OFF ${r.off}  DEF ${r.def}`, cx, 238, { align: 'center', color: '#cfd6df' });
  text(g, keys, cx, 252, { align: 'center', color: DIM, shadow: false });
}

/** Rows the team panels' clicks use. */
export const PANEL_TEAM_Y = [110, 218] as const;
export const PANEL_CONF_Y = [218, 234] as const;

/** The exhibition's second options line, under the buttons (PLAY DEFENSE): its rows for clicks. */
export const EXHIBITION_LINE2_Y = [316, 328] as const;

/** The exhibition's WORLD row (shown when the library has worlds), for clicks. */
export const EXHIBITION_WORLD_Y = [64, 82] as const;

export function drawExhibition(g: CanvasRenderingContext2D, user: Team, cpu: Team, quarter: string, keys: string, mx: number, my: number, keys2 = '', world = ''): void {
  if (world) {
    const [y0, y1] = EXHIBITION_WORLD_Y;
    text(g, `WORLD:  <  ${world.toUpperCase()}  >   (O)`, VIEW_W / 2, y0 + 5, { align: 'center', color: my >= y0 && my < y1 ? GOLD : ACCENT, shadow: false });
  }
  drawTeamPanel(g, user, 160, 'YOUR TEAM', 'A/D TEAM  W/S CONF', true);
  drawTeamPanel(g, cpu, 480, 'OPPONENT', 'ARROW KEYS', false);
  text(g, 'VS', VIEW_W / 2, 152, { size: 16, align: 'center', color: '#ffffff' });
  text(g, `<  ${quarter}  >   (Q / E)`, VIEW_W / 2, 266, { align: 'center', color: ACCENT });
  text(g, keys, VIEW_W / 2, 280, { align: 'center', color: my >= 280 && my < 290 ? GOLD : SOFT, shadow: false });
  goButton(g, 'KICK OFF', inBox(GO_BTN, mx, my));
  const b = SIM_GAME_BTN;
  const hot = inBox(b, mx, my);
  g.fillStyle = hot ? '#2c3d58' : '#1f2a3a';
  g.fillRect(b.x, b.y, b.w, b.h);
  text(g, 'SIM GAME', b.x + b.w / 2, b.y + 6, { align: 'center', color: hot ? GOLD : '#ffffff', shadow: false });
  if (keys2) {
    const [y0, y1] = EXHIBITION_LINE2_Y;
    text(g, keys2, VIEW_W / 2, y0 + 2, { align: 'center', color: my >= y0 && my < y1 ? GOLD : SOFT, shadow: false });
  }
  drawHint(g, 'ENTER: KICK OFF   X: SIM GAME   R / T: ROSTERS   ESC: BACK');
}

export function drawNewTeam(g: CanvasRenderingContext2D, t: Team, mx: number, my: number): void {
  drawTeamPanel(g, t, VIEW_W / 2, 'YOUR SCHOOL', '', true);
  goButton(g, 'NEXT', inBox(GO_BTN, mx, my));
  drawHint(g, 'A/D: TEAM   W/S: CONFERENCE   ENTER: NEXT   ESC: BACK');
}

// ------------------------------------------------------------ save slots

/** The DYNASTY page: + NEW DYNASTY, then the saves, most recently played first, as a scrolling list. */
const SAVE_X = 70;
const SAVE_W = VIEW_W - 2 * SAVE_X;
const SAVE_Y = 66;
const SAVE_H = 42;
const SAVE_STEP = 45;
export const SAVE_ROWS = 6;

/** A save as listed: its slot number and card. */
export type SaveRow = { slot: number; meta: SlotMeta };

export interface SlotsView {
  /** The picked row: 0 is + NEW DYNASTY, then the saves in order. */
  sel: number;
  /** The first row shown. */
  top: number;
  /** The slot asking "DELETE?", or -1. */
  confirm: number;
  /** The slot whose save is loading, or -1. */
  loading: number;
  mx: number;
  my: number;
}

/** The k-th row on screen. */
export function slotRect(k: number): Box {
  return { x: SAVE_X, y: SAVE_Y + k * SAVE_STEP, w: SAVE_W, h: SAVE_H };
}

/** The small DELETE button on a save's row. */
export function slotDeleteRect(k: number): Box {
  const r = slotRect(k);
  return { x: r.x + r.w - 64, y: r.y + 3, w: 58, h: 12 };
}

/** The confirm and cancel buttons once DELETE is pressed. */
export function slotConfirmRects(k: number): { yes: Box; no: Box } {
  const r = slotRect(k);
  return { yes: { x: r.x + r.w - 160, y: r.y + 12, w: 70, h: 18 }, no: { x: r.x + r.w - 82, y: r.y + 12, w: 70, h: 18 } };
}

export function drawSlots(g: CanvasRenderingContext2D, saves: SaveRow[], cap: number, v: SlotsView): void {
  const full = saves.length >= cap;
  for (let k = 0; k < SAVE_ROWS; k++) {
    const i = v.top + k;
    if (i > saves.length) break;
    const r = slotRect(k);
    const hot = i === v.sel;
    g.fillStyle = hot ? CARD_HOT : 'rgba(20,27,38,0.9)';
    g.fillRect(r.x, r.y, r.w, r.h);
    if (hot) {
      g.fillStyle = GOLD;
      g.fillRect(r.x, r.y, 2, r.h);
    }
    if (i === 0) {
      text(g, '+ NEW DYNASTY', r.x + 12, r.y + 8, { color: full ? DIM : hot ? GOLD : '#ffffff', shadow: false });
      text(g, `${saves.length} OF ${cap} SAVES`, r.x + r.w - 8, r.y + 8, { align: 'right', color: DIM, shadow: false });
      text(g, full ? `${cap} SAVES: DELETE ONE TO START ANOTHER` : 'PICK A WORLD, THEN A SCHOOL', r.x + 12, r.y + 22, { color: full ? RED : SOFT, shadow: false });
      continue;
    }
    const { slot, meta: m } = saves[i - 1];
    // The team in the dynasty's own world, which may not be the one on screen (docs/WORLDFILE.md).
    const t = slotTeam(m);
    g.fillStyle = t.colors.primary;
    g.fillRect(r.x + 2, r.y, 4, r.h);
    g.drawImage(getSprite(teamUniform(t, true), '#c68a5e', 'stand', 1), r.x + 12, r.y + 4, 30, 33);
    const x = r.x + 50;
    if (v.confirm === slot) {
      g.fillStyle = '#3c0a0e';
      g.fillRect(r.x + 46, r.y, r.w - 46, r.h);
      text(g, `DELETE ${t.school.toUpperCase()}?`, x, r.y + 9, { color: RED, shadow: false });
      text(g, 'CAN\'T BE UNDONE', x, r.y + 23, { color: SOFT, shadow: false });
      const c = slotConfirmRects(k);
      button(g, c.yes, 'DELETE', inBox(c.yes, v.mx, v.my), RED);
      button(g, c.no, 'KEEP', inBox(c.no, v.mx, v.my));
      continue;
    }
    text(g, `${m.rank ? `#${m.rank} ` : ''}${t.school} ${t.mascot}`.toUpperCase(), x, r.y + 5, { color: '#ffffff', shadow: false });
    text(g, `${m.year} ${m.phase}   ${m.record}   ${m.seasons} SEASON${m.seasons === 1 ? '' : 'S'}`, x, r.y + 17, { color: '#cfd6df', shadow: false });
    text(g, (m.world ?? 'DEFAULT WORLD').toUpperCase(), x, r.y + 29, { color: DIM, shadow: false });
    if (v.loading === slot) text(g, 'LOADING...', r.x + r.w - 8, r.y + 5, { align: 'right', color: GOLD, shadow: false });
    else {
      const d = slotDeleteRect(k);
      text(g, 'DELETE', d.x + d.w - 2, d.y + 2, { align: 'right', color: inBox(d, v.mx, v.my) ? RED : DIM, shadow: false });
    }
  }
  drawScrollbar(g, SAVE_X + SAVE_W + 6, SAVE_Y, SAVE_ROWS * SAVE_STEP - (SAVE_STEP - SAVE_H), v.top, SAVE_ROWS, saves.length + 1);
  const used = v.sel > 0;
  drawHint(g, v.confirm >= 0 ? 'ENTER: DELETE   ESC: KEEP IT' : `W/S: PICK   ENTER: ${used ? 'PLAY' : 'NEW DYNASTY'}${used ? '   DEL: DELETE' : ''}   ESC: BACK`);
}

// ------------------------------------------------------------ dynasty settings

export interface SettingRow {
  label: string;
  value: string;
  help: string;
  /** The header over the rows from here on (the dynasty settings' groups). */
  section?: string;
  /** Drawn dim: the setting has no effect as the others stand (PLAY DEFENSE under a SUMMARY of CPU DRIVES). */
  dim?: boolean;
}

const SET_X = 120;
const SET_W = VIEW_W - 2 * SET_X;
const SET_Y = 88;
const SET_H = 15;
const SET_STEP = 17;
/** A section's header in the dynasty settings' list. */
const SET_HEAD = 13;
/** The dynasty settings' scrolling window: the rows scroll inside it, the help line and button stay put below. */
const SET_VIEW = { y: SET_Y, h: 158 };

/** A row of the sound page (a fixed list, no scrolling). */
export function settingRect(i: number): Box {
  return { x: SET_X, y: SET_Y + i * SET_STEP, w: SET_W, h: SET_H };
}

/** The < and > on a setting row (`settingRect`, or a dynasty settings row's `settingRowRect`). */
export function settingArrows(i: number | Box): { prev: Box; next: Box } {
  const r = typeof i === 'number' ? settingRect(i) : i;
  return { prev: { x: r.x + r.w - 196, y: r.y, w: 20, h: r.h }, next: { x: r.x + r.w - 24, y: r.y, w: 20, h: r.h } };
}

/** Each row's top in the list (a header goes before the first row of each section), and the list's height. */
function settingLayout(rows: SettingRow[]): { ys: number[]; heads: { y: number; label: string }[]; height: number } {
  const ys: number[] = [];
  const heads: { y: number; label: string }[] = [];
  let y = 0;
  rows.forEach((r, i) => {
    if (r.section && r.section !== rows[i - 1]?.section) {
      heads.push({ y, label: r.section });
      y += SET_HEAD;
    }
    ys.push(y);
    y += SET_STEP;
  });
  return { ys, heads, height: y - (SET_STEP - SET_H) };
}

/** How far the dynasty settings' list scrolls at most. */
export function settingMaxScroll(rows: SettingRow[]): number {
  return Math.max(0, settingLayout(rows).height - SET_VIEW.h);
}

/** The scroll that shows row `sel` (with its section's header when it's the first row), moving as little as it can. */
export function settingScrollTo(rows: SettingRow[], sel: number, scroll: number): number {
  const L = settingLayout(rows);
  const y = L.ys[sel] ?? 0;
  const head = L.heads.find((h) => h.y + SET_HEAD === y);
  const top = head ? head.y : y;
  let s = scroll;
  if (top < s) s = top;
  if (y + SET_H > s + SET_VIEW.h) s = y + SET_H - SET_VIEW.h;
  return Math.max(0, Math.min(settingMaxScroll(rows), s));
}

/** A dynasty settings row on screen at `scroll`, or null when it's out of the window (a click there misses it). */
export function settingRowRect(rows: SettingRow[], i: number, scroll: number): Box | null {
  const y = SET_VIEW.y + settingLayout(rows).ys[i] - scroll;
  if (y + SET_H <= SET_VIEW.y || y >= SET_VIEW.y + SET_VIEW.h) return null;
  return { x: SET_X, y, w: SET_W, h: SET_H };
}

/** Whether a point is in the dynasty settings' scrolling window. */
export function inSettingView(x: number, y: number): boolean {
  return x >= SET_X && x < SET_X + SET_W + 10 && y >= SET_VIEW.y && y < SET_VIEW.y + SET_VIEW.h;
}

/**
 * `hub`: the dynasty's SETTINGS page (changes save as they're made) instead of a new dynasty's. The rows are
 * grouped under section headers and scroll in a window (`scroll`, kept on the picked row by `settingScrollTo`);
 * `note` is a line under the help (a setting another one pulled down).
 */
export function drawSettings(
  g: CanvasRenderingContext2D, t: Team, rows: SettingRow[], sel: number, mx: number, my: number, hub = false, scroll = 0, note = '',
): void {
  g.fillStyle = t.colors.primary;
  g.fillRect(SET_X, 64, SET_W, 20);
  fitCell(g, `${t.school.toUpperCase()} ${t.mascot.toUpperCase()}`, SET_X + 8, 70, SET_W - 16);
  const L = settingLayout(rows);
  g.save();
  g.beginPath();
  g.rect(SET_X - 2, SET_VIEW.y, SET_W + 14, SET_VIEW.h);
  g.clip();
  for (const h of L.heads) {
    const y = SET_VIEW.y + h.y - scroll;
    text(g, h.label, SET_X + 2, y + 3, { size: 6, color: ACCENT, shadow: false });
    g.fillStyle = '#2a3546';
    g.fillRect(SET_X + 4 + h.label.length * 6 + 4, y + 5, SET_W - (h.label.length * 6 + 10), 1);
  }
  rows.forEach((row, i) => {
    const r = { x: SET_X, y: SET_VIEW.y + L.ys[i] - scroll, w: SET_W, h: SET_H };
    if (r.y + SET_H <= SET_VIEW.y || r.y >= SET_VIEW.y + SET_VIEW.h) return;
    const hot = i === sel;
    const live = inSettingView(mx, my);
    g.fillStyle = hot ? CARD_HOT : 'rgba(20,27,38,0.9)';
    g.fillRect(r.x, r.y, r.w, r.h);
    if (hot) {
      g.fillStyle = GOLD;
      g.fillRect(r.x, r.y, 3, r.h);
    }
    text(g, row.label, r.x + 12, r.y + 4, { color: row.dim ? DIM : hot ? GOLD : '#ffffff' });
    const a = settingArrows(r);
    text(g, '<', a.prev.x + 10, r.y + 4, { align: 'center', color: live && inBox(a.prev, mx, my) ? GOLD : row.dim ? DIM : ACCENT });
    text(g, row.value, (a.prev.x + a.next.x + 20) / 2, r.y + 4, { align: 'center', color: row.dim ? DIM : '#ffffff' });
    text(g, '>', a.next.x + 10, r.y + 4, { align: 'center', color: live && inBox(a.next, mx, my) ? GOLD : row.dim ? DIM : ACCENT });
  });
  g.restore();
  drawScrollbar(g, SET_X + SET_W + 6, SET_VIEW.y, SET_VIEW.h, scroll, SET_VIEW.h, L.height);
  // The picked row's help: a line, and a second after a newline (what another setting does to it).
  const y = SET_VIEW.y + SET_VIEW.h + 10;
  const [help, more] = (rows[sel]?.help ?? '').split('\n');
  text(g, help, VIEW_W / 2, y, { align: 'center', color: SOFT, shadow: false });
  if (more) text(g, more, VIEW_W / 2, y + 11, { align: 'center', color: ACCENT, shadow: false });
  if (note) text(g, note, VIEW_W / 2, y + 22, { align: 'center', color: GOLD, shadow: false });
  if (hub) {
    goButton(g, 'DONE', inBox(GO_BTN, mx, my));
    button(g, LEAGUE_BTN, 'EDIT LEAGUE', inBox(LEAGUE_BTN, mx, my));
    drawHint(g, 'W/S: SETTING   A/D: CHANGE   WHEEL: SCROLL   V: SOUND   L: EDIT LEAGUE   ESC: BACK');
    return;
  }
  goButton(g, 'START DYNASTY', inBox(GO_BTN, mx, my));
  drawHint(g, 'W/S: SETTING   A/D: CHANGE   WHEEL: SCROLL   ENTER: START   ESC: BACK');
}

// ------------------------------------------------------------ sound (the title's SETTINGS)

/** The sound page: a row for each volume (as a setting row, 0-10 with a bar), then the credits. */
export function drawAudioSettings(g: CanvasRenderingContext2D, rows: { label: string; value: number; help: string }[], sel: number, credits: { line: string; sub: string }[], mx: number, my: number): void {
  g.fillStyle = 'rgba(20,27,38,0.9)';
  g.fillRect(SET_X, 64, SET_W, 20);
  text(g, 'SOUND', SET_X + 8, 70, { color: GOLD });
  text(g, 'APPLIES TO EVERY GAME', SET_X + SET_W - 8, 70, { align: 'right', color: SOFT, shadow: false });
  rows.forEach((row, i) => {
    const r = settingRect(i);
    const hot = i === sel;
    g.fillStyle = hot ? CARD_HOT : 'rgba(20,27,38,0.9)';
    g.fillRect(r.x, r.y, r.w, r.h);
    if (hot) {
      g.fillStyle = GOLD;
      g.fillRect(r.x, r.y, 3, r.h);
    }
    text(g, row.label, r.x + 12, r.y + 4, { color: hot ? GOLD : '#ffffff' });
    const a = settingArrows(i);
    text(g, '<', a.prev.x + 10, r.y + 4, { align: 'center', color: inBox(a.prev, mx, my) ? GOLD : ACCENT });
    text(g, '>', a.next.x + 10, r.y + 4, { align: 'center', color: inBox(a.next, mx, my) ? GOLD : ACCENT });
    // Ten pips between the arrows.
    const x0 = a.prev.x + 26;
    const span = a.next.x - 6 - x0;
    for (let k = 0; k < 10; k++) {
      g.fillStyle = k < row.value ? (hot ? GOLD : '#cfd6df') : '#2a3546';
      g.fillRect(Math.round(x0 + (k * span) / 10), r.y + 4, Math.floor(span / 10) - 3, 7);
    }
  });
  let y = SET_Y + rows.length * SET_STEP + 6;
  if (rows[sel]) text(g, rows[sel].help, VIEW_W / 2, y, { align: 'center', color: SOFT, shadow: false });
  y += 20;
  text(g, 'CREDITS', VIEW_W / 2, y, { align: 'center', color: GOLD });
  y += 14;
  for (const c of credits) {
    text(g, c.line, VIEW_W / 2, y, { align: 'center', color: '#ffffff', shadow: false });
    text(g, c.sub, VIEW_W / 2, y + 10, { align: 'center', color: DIM, shadow: false });
    y += 22;
  }
  goButton(g, 'DONE', inBox(GO_BTN, mx, my));
  drawHint(g, 'W/S: ROW   A/D: VOLUME   ENTER / ESC: BACK');
}
