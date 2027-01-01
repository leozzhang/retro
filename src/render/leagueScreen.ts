import { CONF_ABBR, CONFERENCES } from '../data/fbs/profile';
import { uniform } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import type { Input } from '../engine/input';
import { ABBR_CHARS, editsBetween, LEAGUE, leagueRules, NAME_CHARS, type LeagueCheck, type LeagueRow } from '../world/edit';
import { drawHint, drawScrollbar } from './hud';
import { inBox, type Box } from './menuScreen';
import { getSprite, type Uniform } from './sprites';
import { fitCell, text, textWidth, wrap } from './text';

/**
 * EDIT THE LEAGUE (docs/WORLDFILE.md, "Editing in a dynasty"): every team of the dynasty's world in a
 * list, its school, mascot, abbreviation, colors and next season's conference editable, the league's
 * rules (world/edit.ts `leagueRules`) beside it. Opened from a program page's name or the dynasty's
 * SETTINGS; SAVE is game/game.ts `saveLeague`. Drawing and input are both here.
 */

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const ACCENT = '#9ad7ff';
const GOLD = '#ffd23f';
const RED = '#ff7a7a';
const AMBER = '#ffb347';
const GREEN = '#7be07b';
const CARD = '#141b26';
const CARD_HOT = '#24324a';
const RULE = '#1f2a3a';

/** The columns: the two colors, the names, the conference. */
export const COLS = ['COLOR', 'SCHOOL', 'MASCOT', 'ABBR', 'CONF'] as const;
const COL_X = [10, 44, 190, 326, 368];
const COL_W = [30, 142, 132, 38, 80];
const LIST = { x: 6, y: 48, w: 450, rowH: 12 };
export const LEAGUE_ROWS = 22;
const PANEL = { x: 464, y: 36, w: 170 };
const ISSUE_Y = 176;
const ISSUE_ROWS = 14;
const ISSUE_LH = 9;
/** The issues' characters a line at size 6. */
const ISSUE_CHARS = Math.floor((PANEL.w - 14) / 6);

/** A palette of team colors for the color picker. */
export const PALETTE = [
  '#8b0000', '#b22222', '#d50a0a', '#e35205', '#ff8c00', '#ffb612', '#ffd700', '#f0e68c',
  '#004d26', '#1e7b34', '#00843d', '#2e8b57', '#00797c', '#00a3e0', '#4169e1', '#0033a0',
  '#002244', '#041e42', '#191970', '#4b0082', '#5a2d82', '#7a1f6e', '#9e1b32', '#5c0f1f',
  '#000000', '#333333', '#666666', '#a5acaf', '#c5b783', '#ffffff', '#7b4a12', '#d2b48c',
];

export interface LeagueView {
  /** Every team as edited, in the list's order (by school as it opened). */
  rows: LeagueRow[];
  /** The same teams as saved. */
  was: LeagueRow[];
  sel: number;
  col: number;
  top: number;
  /** A name being typed. */
  edit?: { text: string };
  /** The conference list open: the highlighted conference. */
  drop?: { hi: number };
  /** The color picker open: its two colors, which one the palette sets, the hex being typed. */
  color?: { primary: string; secondary: string; which: 0 | 1; hex: string };
  /** DISCARD CHANGES? before going back. */
  confirm: boolean;
  issueTop: number;
  check: LeagueCheck;
  /** The season the moves start. */
  year: number;
  world: string;
  note: string;
  mx: number;
  my: number;
}

export function newLeagueView(rows: LeagueRow[], team: string, year: number, world: string): LeagueView {
  const sorted = [...rows].sort((a, b) => a.school.localeCompare(b.school));
  const sel = Math.max(0, sorted.findIndex((r) => r.id === team));
  const v: LeagueView = {
    rows: sorted.map((r) => ({ ...r })), was: sorted.map((r) => ({ ...r })), sel, col: 1,
    top: Math.max(0, Math.min(sorted.length - LEAGUE_ROWS, sel - Math.floor(LEAGUE_ROWS / 2))),
    confirm: false, issueTop: 0, check: leagueRules(sorted), year, world, note: '', mx: 0, my: 0,
  };
  return v;
}

/** After a save: the rows as they now stand, the order and place kept. */
export function resetLeagueView(v: LeagueView, rows: LeagueRow[]): void {
  const by = new Map(rows.map((r) => [r.id, r]));
  v.rows = v.rows.map((r) => ({ ...by.get(r.id)! }));
  v.was = v.rows.map((r) => ({ ...r }));
  refresh(v);
}

/** The changed cells: one per name, abbreviation, color pair and conference. */
export function changeCount(v: LeagueView): number {
  let n = 0;
  for (const e of Object.values(editsBetween(v.was, v.rows))) {
    n += ['school', 'mascot', 'abbr', 'conference'].filter((k) => k in e).length;
    if ('primary' in e || 'secondary' in e) n++;
  }
  return n;
}

function refresh(v: LeagueView): void {
  v.check = leagueRules(v.rows);
  v.issueTop = Math.min(v.issueTop, Math.max(0, issueLines(v).length - ISSUE_ROWS));
}

// ------------------------------------------------------------ layout

const rowRect = (k: number): Box => ({ x: LIST.x, y: LIST.y + k * LIST.rowH, w: LIST.w, h: LIST.rowH });
const cellRect = (k: number, c: number): Box => ({ x: COL_X[c] - 2, y: LIST.y + k * LIST.rowH, w: COL_W[c] + 4, h: LIST.rowH });

const BTN_Y = 322;
export const LEAGUE_BTNS: { id: 'save' | 'undo' | 'back'; label: string; box: Box }[] = [
  { id: 'save', label: 'SAVE', box: { x: 10, y: BTN_Y, w: 90, h: 18 } },
  { id: 'undo', label: 'UNDO ALL', box: { x: 108, y: BTN_Y, w: 100, h: 18 } },
  { id: 'back', label: 'BACK', box: { x: 216, y: BTN_Y, w: 90, h: 18 } },
];

/** The conference list, below the cell or above it when it would run off the screen. */
function dropRect(v: LeagueView): Box {
  const h = CONFERENCES.length * 11 + 6;
  const cell = cellRect(v.sel - v.top, 4);
  const w = 190;
  const below = cell.y + cell.h + h <= 340;
  return { x: Math.min(cell.x + cell.w - w, VIEW_W - w - 4), y: below ? cell.y + cell.h : cell.y - h, w, h };
}
const dropRow = (d: Box, i: number): Box => ({ x: d.x + 3, y: d.y + 3 + i * 11, w: d.w - 6, h: 11 });

const PICK = { x: VIEW_W / 2 - 150, y: 70, w: 300, h: 210 };
const SW = { x: PICK.x + 14, y: PICK.y + 56, w: 30, h: 16, gap: 4 };
const swatchRect = (i: number): Box => ({ x: SW.x + (i % 8) * (SW.w + SW.gap), y: SW.y + Math.floor(i / 8) * (SW.h + SW.gap), w: SW.w, h: SW.h });
const slotRect = (k: 0 | 1): Box => ({ x: PICK.x + 14 + k * 140, y: PICK.y + 24, w: 132, h: 22 });
const PICK_OK: Box = { x: PICK.x + PICK.w / 2 - 110, y: PICK.y + PICK.h - 28, w: 100, h: 18 };
const PICK_CANCEL: Box = { x: PICK.x + PICK.w / 2 + 10, y: PICK.y + PICK.h - 28, w: 100, h: 18 };

// ------------------------------------------------------------ input

export type LeagueAction = 'save' | 'back' | null;

const HEX = /^#[0-9a-fA-F]{6}$/;

function keepInView(v: LeagueView): void {
  if (v.sel < v.top) v.top = v.sel;
  if (v.sel >= v.top + LEAGUE_ROWS) v.top = v.sel - LEAGUE_ROWS + 1;
}

const cellText = (r: LeagueRow, c: number): string => (c === 1 ? r.school : c === 2 ? r.mascot : r.abbr);

/** Opens the selected cell: typing, the conference list or the color picker. */
function open(v: LeagueView): void {
  const r = v.rows[v.sel];
  if (v.col === 0) v.color = { primary: r.primary, secondary: r.secondary, which: 0, hex: r.primary.toUpperCase() };
  else if (v.col === 4) v.drop = { hi: Math.max(0, CONFERENCES.indexOf(r.conference)) };
  else v.edit = { text: cellText(r, v.col) };
}

function commitEdit(v: LeagueView): void {
  const r = v.rows[v.sel];
  const t = v.edit!.text;
  v.edit = undefined;
  if (v.col === 1) r.school = t.trim();
  else if (v.col === 2) r.mascot = t.trim();
  else if (v.col === 3) r.abbr = t.toUpperCase();
  refresh(v);
}

/** The typing field: characters, Backspace, Enter or Tab to keep it, Esc to drop it. */
function typeInto(v: LeagueView, input: Input): void {
  const e = v.edit!;
  const max = v.col === 3 ? LEAGUE.abbr : v.col === 1 ? LEAGUE.school : LEAGUE.mascot;
  const ok = v.col === 3 ? ABBR_CHARS : NAME_CHARS;
  for (const ch of input.typed ?? []) if (ok.test(ch) && e.text.length < max) e.text += v.col === 3 ? ch.toUpperCase() : ch;
  if (input.hit('Backspace')) e.text = e.text.slice(0, -1);
  if (input.hit('Escape')) {
    v.edit = undefined;
    return;
  }
  if (input.hit('Enter', 'NumpadEnter')) commitEdit(v);
  else if (input.hit('Tab')) {
    commitEdit(v);
    v.col = v.col >= 3 ? 1 : v.col + 1;
    open(v);
  }
}

function pickColor(v: LeagueView, hex: string): void {
  const c = v.color!;
  if (c.which === 0) c.primary = hex;
  else c.secondary = hex;
  c.hex = hex.toUpperCase();
}

function closeColor(v: LeagueView, keep: boolean): void {
  const c = v.color!;
  v.color = undefined;
  if (!keep) return;
  const r = v.rows[v.sel];
  r.primary = c.primary.toLowerCase();
  r.secondary = c.secondary.toLowerCase();
  refresh(v);
}

function updateColor(v: LeagueView, input: Input): void {
  const c = v.color!;
  const m = input.mouse;
  for (const ch of input.typed ?? []) {
    if (/^[0-9a-fA-F]$/.test(ch) && c.hex.length < 7) c.hex += ch.toUpperCase();
    if (HEX.test(c.hex)) pickColor(v, c.hex);
  }
  if (input.hit('Backspace') && c.hex.length > 1) c.hex = c.hex.slice(0, -1);
  if (input.hit('Tab', 'ArrowLeft', 'ArrowRight')) {
    c.which = c.which === 0 ? 1 : 0;
    c.hex = (c.which === 0 ? c.primary : c.secondary).toUpperCase();
  }
  if (input.hit('Escape')) return closeColor(v, false);
  if (input.hit('Enter', 'NumpadEnter')) return closeColor(v, true);
  if (!m.pressed) return;
  if (inBox(PICK_OK, m.x, m.y)) return closeColor(v, true);
  if (inBox(PICK_CANCEL, m.x, m.y) || !inBox(PICK, m.x, m.y)) return closeColor(v, false);
  for (const k of [0, 1] as const) {
    if (inBox(slotRect(k), m.x, m.y)) {
      c.which = k;
      c.hex = (k === 0 ? c.primary : c.secondary).toUpperCase();
    }
  }
  PALETTE.forEach((hex, i) => inBox(swatchRect(i), m.x, m.y) && pickColor(v, hex));
}

function updateDrop(v: LeagueView, input: Input): void {
  const d = v.drop!;
  const m = input.mouse;
  const n = CONFERENCES.length;
  if (input.hit('KeyW', 'ArrowUp')) d.hi = (d.hi + n - 1) % n;
  if (input.hit('KeyS', 'ArrowDown')) d.hi = (d.hi + 1) % n;
  const box = dropRect(v);
  if (inBox(box, m.x, m.y)) CONFERENCES.forEach((_, i) => inBox(dropRow(box, i), m.x, m.y) && (d.hi = i));
  const choose = () => {
    v.rows[v.sel].conference = CONFERENCES[d.hi];
    v.drop = undefined;
    refresh(v);
  };
  if (input.hit('Escape')) v.drop = undefined;
  else if (input.hit('Enter', 'NumpadEnter', 'Space')) choose();
  else if (m.pressed) {
    if (inBox(box, m.x, m.y)) choose();
    else v.drop = undefined;
  }
}

/** The editor's keys and clicks. 'save' and 'back' are the game's to do (back asks first with changes). */
export function updateLeague(v: LeagueView, input: Input): LeagueAction {
  const m = input.mouse;
  v.mx = m.x;
  v.my = m.y;
  if (v.confirm) {
    if (input.hit('Enter', 'NumpadEnter', 'KeyY')) return 'back';
    if (input.hit('Escape', 'KeyN') || m.pressed) v.confirm = false;
    return null;
  }
  if (v.color) {
    updateColor(v, input);
    return null;
  }
  if (v.drop) {
    updateDrop(v, input);
    return null;
  }
  if (v.edit) {
    // A click elsewhere keeps what was typed, then acts.
    if (m.pressed) commitEdit(v);
    else {
      typeInto(v, input);
      return null;
    }
  }
  const back = () => {
    if (changeCount(v)) v.confirm = true;
    else return 'back' as const;
    return null;
  };
  if (input.hit('Escape', 'Backspace')) return back();
  const n = v.rows.length;
  const move = (d: number) => {
    v.sel = Math.max(0, Math.min(n - 1, v.sel + d));
    keepInView(v);
  };
  if (input.hit('KeyW', 'ArrowUp')) move(-1);
  if (input.hit('KeyS', 'ArrowDown')) move(1);
  if (input.hit('PageUp')) move(-LEAGUE_ROWS);
  if (input.hit('PageDown')) move(LEAGUE_ROWS);
  if (input.hit('KeyA', 'ArrowLeft')) v.col = (v.col + COLS.length - 1) % COLS.length;
  if (input.hit('KeyD', 'ArrowRight', 'Tab')) v.col = (v.col + 1) % COLS.length;
  if (input.hit('Enter', 'NumpadEnter')) open(v);
  if (input.hit('KeyU')) undoAll(v);
  if (input.hit('KeyL') && changeCount(v) && !v.check.errors.length) return 'save';
  if (m.wheel) {
    if (m.x >= PANEL.x) v.issueTop = Math.max(0, Math.min(Math.max(0, issueLines(v).length - ISSUE_ROWS), v.issueTop + m.wheel * 2));
    else v.top = Math.max(0, Math.min(n - LEAGUE_ROWS, v.top + m.wheel * 3));
  }
  if (!m.pressed) return null;
  for (const b of LEAGUE_BTNS) {
    if (!inBox(b.box, m.x, m.y)) continue;
    if (b.id === 'save') return changeCount(v) && !v.check.errors.length ? 'save' : null;
    if (b.id === 'undo') undoAll(v);
    if (b.id === 'back') return back();
    return null;
  }
  for (let k = 0; k < LEAGUE_ROWS && v.top + k < n; k++) {
    if (!inBox(rowRect(k), m.x, m.y)) continue;
    const c = COL_X.findIndex((_, i) => inBox(cellRect(k, i), m.x, m.y));
    v.sel = v.top + k;
    if (c >= 0) {
      v.col = c;
      open(v);
    }
    break;
  }
  return null;
}

function undoAll(v: LeagueView): void {
  v.rows = v.was.map((r) => ({ ...r }));
  v.edit = v.drop = v.color = undefined;
  refresh(v);
}

/** Captures every key (typing, a list or picker open, the discard question), Esc included. */
export const leagueCaptures = (v: LeagueView): boolean => !!(v.edit || v.drop || v.color || v.confirm);

// ------------------------------------------------------------ drawing

function button(g: CanvasRenderingContext2D, b: Box, label: string, hot: boolean, on = true, color = GOLD): void {
  g.fillStyle = hot && on ? CARD_HOT : CARD;
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = hot && on ? color : DIM;
  g.fillRect(b.x, b.y, b.w, 1);
  g.fillRect(b.x, b.y + b.h - 1, b.w, 1);
  text(g, label, b.x + b.w / 2, b.y + Math.round((b.h - 8) / 2), { align: 'center', color: !on ? DIM : hot ? color : '#ffffff', shadow: false });
}

function swatch(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void {
  g.fillStyle = '#000000';
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
}

/** A conference's short name; an abbreviation the world may leave out is its first letters. */
const confShort = (c: string) => CONF_ABBR[c] ?? c.toUpperCase();

/** Errors first, then warnings, wrapped to the panel. */
function issueLines(v: LeagueView): { s: string; c: string }[] {
  const out: { s: string; c: string }[] = [];
  // Each item's later lines indented, inside the same width.
  const add = (e: string, c: string) => {
    const [first, ...rest] = wrap(e, ISSUE_CHARS);
    out.push({ s: first, c });
    if (rest.length) for (const l of wrap(rest.join(' '), ISSUE_CHARS - 1)) out.push({ s: ` ${l}`, c });
  };
  for (const e of v.check.errors) add(e, RED);
  for (const e of v.check.warnings) add(e, AMBER);
  return out;
}

export function drawLeague(g: CanvasRenderingContext2D, v: LeagueView): void {
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, VIEW_W, 360);
  // Header.
  g.fillStyle = '#18222f';
  g.fillRect(0, 0, VIEW_W, 30);
  text(g, 'EDIT THE LEAGUE', 8, 5, { color: GOLD });
  const wx = 8 + textWidth(g, 'EDIT THE LEAGUE') + 16;
  fitCell(g, v.world.toUpperCase(), VIEW_W - 8, 5, VIEW_W - 8 - wx, { align: 'right', color: SOFT, shadow: false });
  fitCell(g, `NAMES AND COLORS CHANGE WHEN YOU SAVE. CONFERENCE MOVES START IN ${v.year}.`, 8, 18, VIEW_W - 16, { size: 7, color: '#cfd6df', shadow: false });

  // Column heads.
  COLS.forEach((c, i) => text(g, c === 'CONF' ? `CONF ${v.year}` : c, COL_X[i], 37, { size: 6, color: i === v.col ? GOLD : ACCENT, shadow: false }));
  g.fillStyle = RULE;
  g.fillRect(LIST.x, 46, LIST.w, 1);

  const live = !leagueCaptures(v);
  v.rows.slice(v.top, v.top + LEAGUE_ROWS).forEach((r, k) => {
    const i = v.top + k;
    const o = v.was[i];
    const b = rowRect(k);
    const hot = i === v.sel;
    const hover = live && inBox(b, v.mx, v.my);
    g.fillStyle = hot ? CARD_HOT : hover ? '#18202c' : k % 2 ? '#10161f' : '#0d1117';
    g.fillRect(b.x, b.y, b.w, b.h);
    if (hot) {
      g.fillStyle = GOLD;
      g.fillRect(b.x, b.y, 2, b.h);
      const cr = cellRect(k, v.col);
      g.strokeStyle = GOLD;
      g.lineWidth = 1;
      g.strokeRect(cr.x + 0.5, cr.y + 0.5, cr.w - 1, cr.h - 1);
    }
    const y = b.y + 2;
    swatch(g, COL_X[0], y + 1, 8, 7, r.primary);
    swatch(g, COL_X[0] + 11, y + 1, 8, 7, r.secondary);
    if (r.primary !== o.primary || r.secondary !== o.secondary) {
      g.fillStyle = GOLD;
      g.fillRect(COL_X[0], y + 10, 19, 1);
    }
    const typing = hot && v.edit;
    const cell = (c: 1 | 2 | 3, now: string, then: string) => {
      const s = typing && v.col === c ? `${v.edit!.text}_` : now;
      fitCell(g, s.toUpperCase(), COL_X[c], y, COL_W[c], { color: typing && v.col === c ? '#ffffff' : now !== then ? GOLD : hot ? '#ffffff' : '#d8dde4', shadow: false });
    };
    cell(1, r.school, o.school);
    cell(2, r.mascot, o.mascot);
    cell(3, r.abbr, o.abbr);
    // Next season's conference; a move shows where from.
    const from = v.was[i].conference;
    const conf = r.conference === from ? confShort(r.conference) : `${confShort(from)} > ${confShort(r.conference)}`;
    fitCell(g, conf, COL_X[4], y, COL_W[4], { color: r.conference !== from ? GOLD : v.check.bad.has(r.conference) ? RED : '#d8dde4', shadow: false });
  });
  drawScrollbar(g, LIST.x + LIST.w + 2, LIST.y, LEAGUE_ROWS * LIST.rowH, v.top, LEAGUE_ROWS, v.rows.length);

  drawPanel(g, v);

  const changes = changeCount(v);
  const canSave = changes > 0 && !v.check.errors.length;
  for (const b of LEAGUE_BTNS) {
    const on = b.id === 'save' ? canSave : b.id === 'undo' ? changes > 0 : true;
    button(g, b.box, b.label, live && inBox(b.box, v.mx, v.my), on, b.id === 'save' ? GREEN : GOLD);
  }
  const status = v.note || (v.check.errors.length ? `FIX ${v.check.errors.length === 1 ? 'THE RED LINE' : `THE ${v.check.errors.length} RED LINES`} TO SAVE.` : changes ? `${changes} CHANGE${changes === 1 ? '' : 'S'} NOT SAVED.` : '');
  if (status) fitCell(g, status, 316, BTN_Y + 5, VIEW_W - 316 - 8, { size: 7, color: v.note ? GREEN : v.check.errors.length ? RED : GOLD, shadow: false });

  if (v.drop) drawDrop(g, v);
  if (v.color) drawPicker(g, v);
  if (v.confirm) {
    const b = { x: VIEW_W / 2 - 160, y: 150, w: 320, h: 44 };
    g.fillStyle = 'rgba(8,10,14,0.7)';
    g.fillRect(0, 0, VIEW_W, 346);
    g.fillStyle = CARD;
    g.fillRect(b.x, b.y, b.w, b.h);
    g.fillStyle = RED;
    g.fillRect(b.x, b.y, b.w, 1);
    text(g, `DISCARD ${changes} CHANGE${changes === 1 ? '' : 'S'}?`, VIEW_W / 2, b.y + 10, { align: 'center', color: RED, shadow: false });
    text(g, 'ENTER: YES   ESC: KEEP EDITING', VIEW_W / 2, b.y + 26, { align: 'center', color: SOFT, shadow: false });
  }
  drawHint(g, hint(v));
}

function hint(v: LeagueView): string {
  if (v.confirm) return 'ENTER: DISCARD   ESC: KEEP EDITING';
  if (v.color) return 'CLICK A COLOR OR TYPE A HEX   TAB: OTHER COLOR   ENTER: OK   ESC: CANCEL';
  if (v.drop) return 'W/S: CONFERENCE   ENTER OR CLICK: PICK   ESC: CLOSE';
  if (v.edit) return 'TYPE   BACKSPACE: DELETE   ENTER: KEEP   TAB: NEXT   ESC: CANCEL';
  return 'W/S: TEAM   A/D: COLUMN   ENTER OR CLICK: EDIT   L: SAVE   U: UNDO   ESC: BACK';
}

/** Each conference's teams next season, then what's wrong and what's worth knowing. */
function drawPanel(g: CanvasRenderingContext2D, v: LeagueView): void {
  const { x, y, w } = PANEL;
  g.fillStyle = CARD;
  g.fillRect(x, y, w, 300);
  text(g, `TEAMS IN ${v.year}`, x + 6, y + 4, { size: 7, color: ACCENT, shadow: false });
  g.fillStyle = RULE;
  g.fillRect(x, y + 14, w, 1);
  // Two columns of conferences.
  const half = Math.ceil(CONFERENCES.length / 2);
  CONFERENCES.forEach((c, i) => {
    const cx = x + 6 + (i >= half ? w / 2 : 0);
    const cy = y + 20 + (i % half) * 11;
    const n = v.check.sizes.get(c) ?? 0;
    const was = v.was.filter((r) => r.conference === c).length;
    const color = v.check.bad.has(c) ? RED : v.check.warn.has(c) ? AMBER : n !== was ? GOLD : '#d8dde4';
    fitCell(g, confShort(c), cx, cy, w / 2 - 34, { size: 7, color: SOFT, shadow: false });
    text(g, String(n), cx + w / 2 - 14, cy, { size: 7, align: 'right', color, shadow: false });
  });
  const iy = ISSUE_Y;
  g.fillStyle = RULE;
  g.fillRect(x, iy - 6, w, 1);
  const lines = issueLines(v);
  if (!lines.length) {
    text(g, 'NO PROBLEMS.', x + 6, iy, { size: 7, color: GREEN, shadow: false });
    wrap(`A CONFERENCE KEEPS ${LEAGUE.minTeams}-${LEAGUE.maxTeams} TEAMS; AT MOST ${LEAGUE.maxIndep} INDEPENDENTS.`, ISSUE_CHARS).forEach((l, i) => text(g, l, x + 6, iy + 14 + i * ISSUE_LH, { size: 6, color: DIM, shadow: false }));
    return;
  }
  lines.slice(v.issueTop, v.issueTop + ISSUE_ROWS).forEach((l, i) => text(g, l.s, x + 6, iy + i * ISSUE_LH, { size: 6, color: l.c, shadow: false }));
  drawScrollbar(g, x + w - 4, iy, ISSUE_ROWS * ISSUE_LH, v.issueTop, ISSUE_ROWS, lines.length);
}

function drawDrop(g: CanvasRenderingContext2D, v: LeagueView): void {
  const d = dropRect(v);
  const r = v.rows[v.sel];
  g.fillStyle = 'rgba(8,10,14,0.45)';
  g.fillRect(0, 0, VIEW_W, 346);
  g.fillStyle = '#0a0e14';
  g.fillRect(d.x - 1, d.y - 1, d.w + 2, d.h + 2);
  g.fillStyle = CARD;
  g.fillRect(d.x, d.y, d.w, d.h);
  CONFERENCES.forEach((c, i) => {
    const b = dropRow(d, i);
    const hot = i === v.drop!.hi;
    if (hot) {
      g.fillStyle = CARD_HOT;
      g.fillRect(b.x, b.y, b.w, b.h);
    }
    // Its size with this team in it.
    const n = (v.check.sizes.get(c) ?? 0) + (r.conference === c ? 0 : 1);
    const color = c === r.conference ? GOLD : hot ? '#ffffff' : '#d8dde4';
    fitCell(g, c.toUpperCase(), b.x + 4, b.y + 2, b.w - 40, { size: 7, color, shadow: false });
    text(g, String(n), b.x + b.w - 4, b.y + 2, { size: 7, align: 'right', color: SOFT, shadow: false });
  });
}

/** A standing player in two colors, the way the game derives a uniform from them. */
function previewUniform(primary: string, secondary: string, home: boolean): Uniform {
  const c = uniform(primary, secondary);
  return {
    key: `edit-${primary}${secondary}-${home ? 'h' : 'a'}`,
    helmet: c.helmet, stripe: c.stripe, logo: c.logo, mask: c.mask,
    jersey: home ? c.jerseyHome : c.jerseyAway, trim: home ? c.trimHome : c.trimAway,
    pants: home ? c.pantsHome : c.pantsAway, socks: c.socks, shoe: '#1b1b1b',
  };
}

function drawPicker(g: CanvasRenderingContext2D, v: LeagueView): void {
  const c = v.color!;
  const r = v.rows[v.sel];
  g.fillStyle = 'rgba(8,10,14,0.7)';
  g.fillRect(0, 0, VIEW_W, 346);
  g.fillStyle = CARD;
  g.fillRect(PICK.x, PICK.y, PICK.w, PICK.h);
  g.fillStyle = GOLD;
  g.fillRect(PICK.x, PICK.y, PICK.w, 1);
  fitCell(g, `${r.school} ${r.mascot}`.toUpperCase(), PICK.x + 10, PICK.y + 8, PICK.w - 20, { color: GOLD, shadow: false });
  for (const k of [0, 1] as const) {
    const b = slotRect(k);
    const on = c.which === k;
    g.fillStyle = on ? CARD_HOT : '#10161f';
    g.fillRect(b.x, b.y, b.w, b.h);
    if (on) {
      g.fillStyle = GOLD;
      g.fillRect(b.x, b.y + b.h - 1, b.w, 1);
    }
    swatch(g, b.x + 5, b.y + 5, 12, 12, k === 0 ? c.primary : c.secondary);
    const label = k === 0 ? 'PRIMARY' : 'SECONDARY';
    const hex = on ? `${c.hex}${c.hex.length < 7 ? '_' : ''}` : (k === 0 ? c.primary : c.secondary).toUpperCase();
    text(g, label, b.x + 22, b.y + 3, { size: 6, color: on ? GOLD : SOFT, shadow: false });
    text(g, hex, b.x + 22, b.y + 12, { size: 7, color: '#ffffff', shadow: false });
  }
  const cur = c.which === 0 ? c.primary : c.secondary;
  PALETTE.forEach((hex, i) => {
    const b = swatchRect(i);
    swatch(g, b.x, b.y, b.w, b.h, hex);
    if (hex.toLowerCase() === cur.toLowerCase() || inBox(b, v.mx, v.my)) {
      g.strokeStyle = hex.toLowerCase() === cur.toLowerCase() ? GOLD : '#ffffff';
      g.strokeRect(b.x - 1.5, b.y - 1.5, b.w + 3, b.h + 3);
    }
  });
  // The uniform, home and away, as the game will draw it.
  const py = SW.y + 4 * (SW.h + SW.gap) + 2;
  g.drawImage(getSprite(previewUniform(c.primary, c.secondary, true), '#c68a5e', 'stand', 1), PICK.x + PICK.w / 2 - 44, py - 6, 40, 44);
  g.drawImage(getSprite(previewUniform(c.primary, c.secondary, false), '#c68a5e', 'stand', -1), PICK.x + PICK.w / 2 + 4, py - 6, 40, 44);
  button(g, PICK_OK, 'OK', inBox(PICK_OK, v.mx, v.my), true, GREEN);
  button(g, PICK_CANCEL, 'CANCEL', inBox(PICK_CANCEL, v.mx, v.my));
}
