import { uniform } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import type { Input } from '../engine/input';
import { ABBR_CHARS, editsBetween, LEAGUE, leagueRules, NAME_CHARS, sameColor, type ConfRow, type LeagueCheck, type LeagueRow } from '../world/edit';
import { drawHint, drawScrollbar } from './hud';
import { inBox, type Box } from './menuScreen';
import { getSprite, type Uniform } from './sprites';
import { fitCell, text, textWidth, wrap } from './text';

/**
 * EDIT THE LEAGUE (docs/WORLDFILE.md, "Editing in a dynasty"): every team of the dynasty's world listed
 * under its conference (this season's), its school, mascot, abbreviation, colors and next season's
 * conference editable, each conference's name and abbreviation on its header row, the league's rules
 * (world/edit.ts `leagueRules`) beside it. Opened from a program page's name or the dynasty's SETTINGS;
 * SAVE is game/game.ts `saveLeague`. Drawing and input are both here.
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
const HEAD = '#1b2738';

/** The columns: the two colors, the names, the conference. A conference's header edits its name (1) and abbreviation (3). */
export const COLS = ['COLOR', 'SCHOOL', 'MASCOT', 'ABBR', 'CONF'] as const;
const COL_X = [10, 44, 190, 326, 368];
const COL_W = [30, 142, 132, 38, 80];
const HEAD_COLS = [1, 3];
const LIST = { x: 6, y: 48, w: 450, rowH: 12 };
export const LEAGUE_ROWS = 22;
const PANEL = { x: 464, y: 36, w: 170 };
const ISSUE_Y = 176;
const ISSUE_ROWS = 14;
const ISSUE_LH = 9;
/** The issues' characters a line at size 6. */
const ISSUE_CHARS = Math.floor((PANEL.w - 14) / 6);

/** A palette of team colors for the color picker; any other is typed as a hex code. */
export const PALETTE = [
  '#8b0000', '#b22222', '#d50a0a', '#e35205', '#ff8c00', '#ffb612', '#ffd700', '#f0e68c',
  '#004d26', '#1e7b34', '#00843d', '#2e8b57', '#00797c', '#00a3e0', '#4169e1', '#0033a0',
  '#002244', '#041e42', '#191970', '#4b0082', '#5a2d82', '#7a1f6e', '#9e1b32', '#5c0f1f',
  '#000000', '#333333', '#666666', '#a5acaf', '#c5b783', '#ffffff', '#7b4a12', '#d2b48c',
];

/** A line of the list: a conference's header, or a team (its index in `rows`). */
type Item = { k: 'conf'; key: string } | { k: 'team'; i: number };

export interface LeagueView {
  /** Every team as edited, and as saved. */
  rows: LeagueRow[];
  was: LeagueRow[];
  /** The conferences as edited, and as saved. */
  confs: ConfRow[];
  confsWas: ConfRow[];
  /** The list: each conference's header, then its teams by school. */
  items: Item[];
  sel: number;
  col: number;
  top: number;
  /** A name being typed. */
  edit?: { text: string };
  /** The conference list open: the highlighted conference. */
  drop?: { hi: number };
  /**
   * The color picker open: its two colors, which one the palette and the code set, the code being typed
   * (`fresh`: still the color's own, so the first character typed starts a new code).
   */
  color?: { primary: string; secondary: string; which: 0 | 1; hex: string; fresh: boolean };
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

function buildItems(rows: LeagueRow[], confs: ConfRow[]): Item[] {
  const out: Item[] = [];
  const placed = new Set<number>();
  for (const c of confs) {
    out.push({ k: 'conf', key: c.key });
    rows.map((r, i) => ({ r, i })).filter(({ r }) => r.now === c.key).sort((a, b) => a.r.school.localeCompare(b.r.school)).forEach(({ i }) => {
      out.push({ k: 'team', i });
      placed.add(i);
    });
  }
  rows.forEach((_, i) => placed.has(i) || out.push({ k: 'team', i }));
  return out;
}

const copyRows = <T>(xs: T[]): T[] => xs.map((x) => ({ ...x }));

export function newLeagueView(rows: LeagueRow[], confs: ConfRow[], team: string, year: number, world: string): LeagueView {
  const items = buildItems(rows, confs);
  const sel = Math.max(0, items.findIndex((it) => it.k === 'team' && rows[it.i].id === team));
  return {
    rows: copyRows(rows), was: copyRows(rows), confs: copyRows(confs), confsWas: copyRows(confs), items, sel, col: 1,
    top: Math.max(0, Math.min(items.length - LEAGUE_ROWS, sel - Math.floor(LEAGUE_ROWS / 2))),
    confirm: false, issueTop: 0, check: leagueRules(rows, confs), year, world, note: '', mx: 0, my: 0,
  };
}

/** After a save: the league as it now stands, regrouped, the same team or conference still picked. */
export function resetLeagueView(v: LeagueView, rows: LeagueRow[], confs: ConfRow[]): void {
  const it = v.items[v.sel];
  const team = it?.k === 'team' ? v.rows[it.i].id : undefined;
  const confAt = it?.k === 'conf' ? v.confs.findIndex((c) => c.key === it.key) : -1;
  Object.assign(v, { rows: copyRows(rows), was: copyRows(rows), confs: copyRows(confs), confsWas: copyRows(confs) });
  v.items = buildItems(v.rows, v.confs);
  const at = team ? v.items.findIndex((x) => x.k === 'team' && v.rows[x.i].id === team) : v.items.findIndex((x) => x.k === 'conf' && x.key === v.confs[confAt]?.key);
  v.sel = Math.max(0, at);
  keepInView(v);
  refresh(v);
}

/** The changed cells: one per name, abbreviation, color pair and conference. */
export function changeCount(v: LeagueView): number {
  let n = 0;
  for (const e of Object.values(editsBetween(v.was, v.rows))) {
    n += ['school', 'mascot', 'abbr', 'conference'].filter((k) => k in e).length;
    if ('primary' in e || 'secondary' in e) n++;
  }
  for (const c of v.confs) {
    const o = v.confsWas.find((x) => x.key === c.key)!;
    if (c.name !== o.name) n++;
    if (c.abbr !== o.abbr) n++;
  }
  return n;
}

function refresh(v: LeagueView): void {
  v.check = leagueRules(v.rows, v.confs);
  v.issueTop = Math.min(v.issueTop, Math.max(0, issueLines(v).length - ISSUE_ROWS));
}

const confOf = (v: LeagueView, key: string): ConfRow => v.confs.find((c) => c.key === key) ?? { key, name: key, abbr: key.toUpperCase() };
const confWas = (v: LeagueView, key: string): ConfRow => v.confsWas.find((c) => c.key === key) ?? confOf(v, key);
/** A conference's short name, as edited. */
const abbrOf = (v: LeagueView, key: string): string => confOf(v, key).abbr.toUpperCase() || key.toUpperCase();

/** The picked line's team, if it's a team. */
const selRow = (v: LeagueView): LeagueRow | undefined => {
  const it = v.items[v.sel];
  return it?.k === 'team' ? v.rows[it.i] : undefined;
};
const selConf = (v: LeagueView): ConfRow | undefined => {
  const it = v.items[v.sel];
  return it?.k === 'conf' ? confOf(v, it.key) : undefined;
};
/** The column a header row works in: its name unless the abbreviation is picked. */
const effCol = (v: LeagueView): number => (selConf(v) ? (v.col === 3 ? 3 : 1) : v.col);

// ------------------------------------------------------------ layout

const rowRect = (k: number): Box => ({ x: LIST.x, y: LIST.y + k * LIST.rowH, w: LIST.w, h: LIST.rowH });
const cellRect = (k: number, c: number): Box => ({ x: COL_X[c] - 2, y: LIST.y + k * LIST.rowH, w: COL_W[c] + 4, h: LIST.rowH });
/** A header's cells: the name runs across the school and mascot columns. */
const headCell = (k: number, c: number): Box => (c === 1 ? { x: COL_X[1] - 2, y: LIST.y + k * LIST.rowH, w: COL_X[3] - COL_X[1] - 4, h: LIST.rowH } : cellRect(k, c));

const BTN_Y = 322;
export const LEAGUE_BTNS: { id: 'save' | 'undo' | 'back'; label: string; box: Box }[] = [
  { id: 'save', label: 'SAVE', box: { x: 10, y: BTN_Y, w: 90, h: 18 } },
  { id: 'undo', label: 'UNDO ALL', box: { x: 108, y: BTN_Y, w: 100, h: 18 } },
  { id: 'back', label: 'BACK', box: { x: 216, y: BTN_Y, w: 90, h: 18 } },
];

/** The conference list, below the cell or above it when it would run off the screen. */
function dropRect(v: LeagueView): Box {
  const h = v.confs.length * 11 + 6;
  const cell = cellRect(v.sel - v.top, 4);
  const w = 190;
  const below = cell.y + cell.h + h <= 340;
  return { x: Math.min(cell.x + cell.w - w, VIEW_W - w - 4), y: below ? cell.y + cell.h : cell.y - h, w, h };
}
const dropRow = (d: Box, i: number): Box => ({ x: d.x + 3, y: d.y + 3 + i * 11, w: d.w - 6, h: 11 });

const PICK = { x: VIEW_W / 2 - 150, y: 46, w: 300, h: 262 };
const slotRect = (k: 0 | 1): Box => ({ x: PICK.x + 14 + k * 140, y: PICK.y + 24, w: 132, h: 22 });
const CODE: Box = { x: PICK.x + 14, y: PICK.y + 54, w: 272, h: 16 };
const SW = { x: PICK.x + 14, y: PICK.y + 82, w: 30, h: 16, gap: 4 };
const swatchRect = (i: number): Box => ({ x: SW.x + (i % 8) * (SW.w + SW.gap), y: SW.y + Math.floor(i / 8) * (SW.h + SW.gap), w: SW.w, h: SW.h });
const PICK_OK: Box = { x: PICK.x + PICK.w / 2 - 110, y: PICK.y + PICK.h - 26, w: 100, h: 18 };
const PICK_CANCEL: Box = { x: PICK.x + PICK.w / 2 + 10, y: PICK.y + PICK.h - 26, w: 100, h: 18 };

// ------------------------------------------------------------ input

export type LeagueAction = 'save' | 'back' | null;

const HEX = /^#[0-9a-fA-F]{6}$/;

function keepInView(v: LeagueView): void {
  if (v.sel < v.top) v.top = v.sel;
  if (v.sel >= v.top + LEAGUE_ROWS) v.top = v.sel - LEAGUE_ROWS + 1;
  v.top = Math.max(0, Math.min(v.top, Math.max(0, v.items.length - LEAGUE_ROWS)));
}

/** Opens the picked cell: typing, the conference list or the color picker. */
function open(v: LeagueView): void {
  const c = selConf(v);
  if (c) {
    v.col = effCol(v);
    v.edit = { text: v.col === 3 ? c.abbr : c.name };
    return;
  }
  const r = selRow(v)!;
  if (v.col === 0) v.color = { primary: r.primary, secondary: r.secondary, which: 0, hex: r.primary.toUpperCase(), fresh: true };
  else if (v.col === 4) v.drop = { hi: Math.max(0, v.confs.findIndex((x) => x.key === r.conference)) };
  else v.edit = { text: v.col === 1 ? r.school : v.col === 2 ? r.mascot : r.abbr };
}

function commitEdit(v: LeagueView): void {
  const t = v.edit!.text;
  v.edit = undefined;
  const c = selConf(v);
  if (c) {
    if (v.col === 3) c.abbr = t.toUpperCase();
    else c.name = t.trim();
  } else {
    const r = selRow(v)!;
    if (v.col === 1) r.school = t.trim();
    else if (v.col === 2) r.mascot = t.trim();
    else if (v.col === 3) r.abbr = t.toUpperCase();
  }
  refresh(v);
}

/** The typing field: characters, Backspace, Enter or Tab to keep it, Esc to drop it. */
function typeInto(v: LeagueView, input: Input): void {
  const e = v.edit!;
  const head = !!selConf(v);
  const max = v.col === 3 ? LEAGUE.abbr : head ? LEAGUE.conf : v.col === 1 ? LEAGUE.school : LEAGUE.mascot;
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
    v.col = head ? (v.col === 1 ? 3 : 1) : v.col >= 3 ? 1 : v.col + 1;
    open(v);
  }
}

/** Sets the color the picker is on. */
function pickColor(v: LeagueView, hex: string): void {
  const c = v.color!;
  if (c.which === 0) c.primary = hex;
  else c.secondary = hex;
}

function showSlot(v: LeagueView, k: 0 | 1): void {
  const c = v.color!;
  c.which = k;
  c.hex = (k === 0 ? c.primary : c.secondary).toUpperCase();
  c.fresh = true;
}

/** OK keeps a color only if it's a different one: the same color in other letters is no change. */
function closeColor(v: LeagueView, keep: boolean): void {
  const c = v.color!;
  v.color = undefined;
  if (!keep) return;
  const r = selRow(v)!;
  if (!sameColor(r.primary, c.primary)) r.primary = c.primary.toLowerCase();
  if (!sameColor(r.secondary, c.secondary)) r.secondary = c.secondary.toLowerCase();
  refresh(v);
}

/** The code: typing starts a new one over the color's own, and six digits set the color. */
function typeCode(v: LeagueView, input: Input): void {
  const c = v.color!;
  for (const ch of input.typed ?? []) {
    if (ch === '#') {
      c.hex = '#';
      c.fresh = false;
      continue;
    }
    if (!/^[0-9a-fA-F]$/.test(ch)) continue;
    if (c.fresh || c.hex.length >= 7) c.hex = '#';
    c.fresh = false;
    c.hex += ch.toUpperCase();
    if (HEX.test(c.hex)) pickColor(v, c.hex.toLowerCase());
  }
  if (input.hit('Backspace') && c.hex.length > 1) {
    c.hex = c.fresh ? '#' : c.hex.slice(0, -1);
    c.fresh = false;
  }
}

function updateColor(v: LeagueView, input: Input): void {
  const c = v.color!;
  const m = input.mouse;
  typeCode(v, input);
  if (input.hit('Tab', 'ArrowLeft', 'ArrowRight')) showSlot(v, c.which === 0 ? 1 : 0);
  if (input.hit('Escape')) return closeColor(v, false);
  if (input.hit('Enter', 'NumpadEnter')) return closeColor(v, true);
  if (!m.pressed) return;
  if (inBox(PICK_OK, m.x, m.y)) return closeColor(v, true);
  if (inBox(PICK_CANCEL, m.x, m.y) || !inBox(PICK, m.x, m.y)) return closeColor(v, false);
  for (const k of [0, 1] as const) if (inBox(slotRect(k), m.x, m.y)) showSlot(v, k);
  // A click in the code box clears it for typing.
  if (inBox(CODE, m.x, m.y)) Object.assign(c, { hex: '#', fresh: false });
  PALETTE.forEach((hex, i) => {
    if (!inBox(swatchRect(i), m.x, m.y)) return;
    pickColor(v, hex);
    Object.assign(c, { hex: hex.toUpperCase(), fresh: true });
  });
}

function updateDrop(v: LeagueView, input: Input): void {
  const d = v.drop!;
  const m = input.mouse;
  const n = v.confs.length;
  if (input.hit('KeyW', 'ArrowUp')) d.hi = (d.hi + n - 1) % n;
  if (input.hit('KeyS', 'ArrowDown')) d.hi = (d.hi + 1) % n;
  const box = dropRect(v);
  if (inBox(box, m.x, m.y)) v.confs.forEach((_, i) => inBox(dropRow(box, i), m.x, m.y) && (d.hi = i));
  const choose = () => {
    selRow(v)!.conference = v.confs[d.hi].key;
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
  const n = v.items.length;
  const move = (d: number) => {
    v.sel = Math.max(0, Math.min(n - 1, v.sel + d));
    keepInView(v);
  };
  if (input.hit('KeyW', 'ArrowUp')) move(-1);
  if (input.hit('KeyS', 'ArrowDown')) move(1);
  if (input.hit('PageUp')) move(-LEAGUE_ROWS);
  if (input.hit('PageDown')) move(LEAGUE_ROWS);
  const cols = selConf(v) ? HEAD_COLS : [0, 1, 2, 3, 4];
  const step = (d: number) => {
    const at = cols.indexOf(effCol(v));
    v.col = cols[(Math.max(0, at) + d + cols.length) % cols.length];
  };
  if (input.hit('KeyA', 'ArrowLeft')) step(-1);
  if (input.hit('KeyD', 'ArrowRight', 'Tab')) step(1);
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
    v.sel = v.top + k;
    const head = v.items[v.sel].k === 'conf';
    const c = head ? HEAD_COLS.find((i) => inBox(headCell(k, i), m.x, m.y)) ?? -1 : COL_X.findIndex((_, i) => inBox(cellRect(k, i), m.x, m.y));
    if (c >= 0) {
      v.col = c;
      open(v);
    }
    break;
  }
  return null;
}

function undoAll(v: LeagueView): void {
  v.rows = copyRows(v.was);
  v.confs = copyRows(v.confsWas);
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

function outline(g: CanvasRenderingContext2D, b: Box): void {
  g.strokeStyle = GOLD;
  g.lineWidth = 1;
  g.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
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
  const onHead = !!selConf(v);
  COLS.forEach((c, i) => text(g, c === 'CONF' ? `CONF ${v.year}` : c, COL_X[i], 37, { size: 6, color: !onHead && i === v.col ? GOLD : ACCENT, shadow: false }));
  g.fillStyle = RULE;
  g.fillRect(LIST.x, 46, LIST.w, 1);

  const live = !leagueCaptures(v);
  v.items.slice(v.top, v.top + LEAGUE_ROWS).forEach((it, k) => {
    const hot = v.top + k === v.sel;
    const b = rowRect(k);
    const hover = live && inBox(b, v.mx, v.my);
    if (it.k === 'conf') drawHeadRow(g, v, it.key, k, b, hot, hover);
    else drawTeamRow(g, v, it.i, k, b, hot, hover);
  });
  drawScrollbar(g, LIST.x + LIST.w + 2, LIST.y, LEAGUE_ROWS * LIST.rowH, v.top, LEAGUE_ROWS, v.items.length);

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

/** A conference's header: its name and abbreviation (editable), its teams this season. */
function drawHeadRow(g: CanvasRenderingContext2D, v: LeagueView, key: string, k: number, b: Box, hot: boolean, hover: boolean): void {
  const c = confOf(v, key);
  const o = confWas(v, key);
  g.fillStyle = hot ? CARD_HOT : hover ? '#223047' : HEAD;
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = ACCENT;
  g.fillRect(b.x, b.y, b.w, 1);
  if (hot) {
    g.fillStyle = GOLD;
    g.fillRect(b.x, b.y, 2, b.h);
    outline(g, headCell(k, effCol(v)));
  }
  const y = b.y + 2;
  const typing = hot && v.edit;
  const name = typing && v.col === 1 ? `${v.edit!.text}_` : c.name;
  const abbr = typing && v.col === 3 ? `${v.edit!.text}_` : c.abbr;
  const nameW = COL_X[3] - COL_X[1] - 8;
  fitCell(g, name.toUpperCase(), COL_X[1], y, nameW, { color: typing && v.col === 1 ? '#ffffff' : c.name !== o.name ? GOLD : ACCENT, shadow: false });
  fitCell(g, abbr.toUpperCase(), COL_X[3], y, COL_W[3], { color: typing && v.col === 3 ? '#ffffff' : c.abbr !== o.abbr ? GOLD : ACCENT, shadow: false });
  const n = v.rows.filter((r) => r.now === key).length;
  fitCell(g, `${n} NOW`, COL_X[4], y, COL_W[4], { size: 7, color: SOFT, shadow: false });
}

function drawTeamRow(g: CanvasRenderingContext2D, v: LeagueView, i: number, k: number, b: Box, hot: boolean, hover: boolean): void {
  const r = v.rows[i];
  const o = v.was[i];
  g.fillStyle = hot ? CARD_HOT : hover ? '#18202c' : k % 2 ? '#10161f' : '#0d1117';
  g.fillRect(b.x, b.y, b.w, b.h);
  if (hot) {
    g.fillStyle = GOLD;
    g.fillRect(b.x, b.y, 2, b.h);
    outline(g, cellRect(k, v.col));
  }
  const y = b.y + 2;
  swatch(g, COL_X[0], y + 1, 8, 7, r.primary);
  swatch(g, COL_X[0] + 11, y + 1, 8, 7, r.secondary);
  if (!sameColor(r.primary, o.primary) || !sameColor(r.secondary, o.secondary)) {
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
  // Next season's conference; a move shows where from (gold unsaved, blue saved and waiting for the new season).
  const conf = r.conference === r.now ? abbrOf(v, r.conference) : `${abbrOf(v, r.now)} > ${abbrOf(v, r.conference)}`;
  const color = r.conference !== o.conference ? GOLD : r.conference !== r.now ? ACCENT : v.check.bad.has(r.conference) ? RED : '#d8dde4';
  fitCell(g, conf, COL_X[4], y, COL_W[4], { color, shadow: false });
}

function hint(v: LeagueView): string {
  if (v.confirm) return 'ENTER: DISCARD   ESC: KEEP EDITING';
  if (v.color) return 'TYPE A HEX CODE OR CLICK A COLOR   TAB: OTHER COLOR   ENTER: OK   ESC: CANCEL';
  if (v.drop) return 'W/S: CONFERENCE   ENTER OR CLICK: PICK   ESC: CLOSE';
  if (v.edit) return 'TYPE   BACKSPACE: DELETE   ENTER: KEEP   TAB: NEXT   ESC: CANCEL';
  if (selConf(v)) return 'A CONFERENCE: CLICK OR ENTER TO RENAME IT   A/D: NAME OR ABBR   L: SAVE   ESC: BACK';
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
  const half = Math.ceil(v.confs.length / 2);
  v.confs.forEach((c, i) => {
    const cx = x + 6 + (i >= half ? w / 2 : 0);
    const cy = y + 20 + (i % half) * 11;
    const n = v.check.sizes.get(c.key) ?? 0;
    const was = v.was.filter((r) => r.conference === c.key).length;
    const color = v.check.bad.has(c.key) ? RED : v.check.warn.has(c.key) ? AMBER : n !== was ? GOLD : '#d8dde4';
    fitCell(g, abbrOf(v, c.key), cx, cy, w / 2 - 34, { size: 7, color: SOFT, shadow: false });
    text(g, String(n), cx + w / 2 - 14, cy, { size: 7, align: 'right', color, shadow: false });
  });
  const iy = ISSUE_Y;
  g.fillStyle = RULE;
  g.fillRect(x, iy - 6, w, 1);
  const lines = issueLines(v);
  if (!lines.length) {
    text(g, 'NO PROBLEMS.', x + 6, iy, { size: 7, color: GREEN, shadow: false });
    wrap(`A CONFERENCE KEEPS ${LEAGUE.minTeams}-${LEAGUE.maxTeams} TEAMS; AT MOST ${LEAGUE.maxIndep} INDEPENDENTS. CLICK A CONFERENCE'S ROW TO RENAME IT.`, ISSUE_CHARS).forEach((l, i) => text(g, l, x + 6, iy + 14 + i * ISSUE_LH, { size: 6, color: DIM, shadow: false }));
    return;
  }
  lines.slice(v.issueTop, v.issueTop + ISSUE_ROWS).forEach((l, i) => text(g, l.s, x + 6, iy + i * ISSUE_LH, { size: 6, color: l.c, shadow: false }));
  drawScrollbar(g, x + w - 4, iy, ISSUE_ROWS * ISSUE_LH, v.issueTop, ISSUE_ROWS, lines.length);
}

function drawDrop(g: CanvasRenderingContext2D, v: LeagueView): void {
  const d = dropRect(v);
  const r = selRow(v)!;
  g.fillStyle = 'rgba(8,10,14,0.45)';
  g.fillRect(0, 0, VIEW_W, 346);
  g.fillStyle = '#0a0e14';
  g.fillRect(d.x - 1, d.y - 1, d.w + 2, d.h + 2);
  g.fillStyle = CARD;
  g.fillRect(d.x, d.y, d.w, d.h);
  v.confs.forEach((c, i) => {
    const b = dropRow(d, i);
    const hot = i === v.drop!.hi;
    if (hot) {
      g.fillStyle = CARD_HOT;
      g.fillRect(b.x, b.y, b.w, b.h);
    }
    // Its size with this team in it.
    const n = (v.check.sizes.get(c.key) ?? 0) + (r.conference === c.key ? 0 : 1);
    const color = c.key === r.conference ? GOLD : hot ? '#ffffff' : '#d8dde4';
    fitCell(g, (c.name.trim() || c.key).toUpperCase(), b.x + 4, b.y + 2, b.w - 40, { size: 7, color, shadow: false });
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
  const r = selRow(v)!;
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
    text(g, k === 0 ? 'PRIMARY' : 'SECONDARY', b.x + 22, b.y + 3, { size: 6, color: on ? GOLD : SOFT, shadow: false });
    text(g, (k === 0 ? c.primary : c.secondary).toUpperCase(), b.x + 22, b.y + 12, { size: 7, color: '#ffffff', shadow: false });
  }
  // The code box: type any color.
  const bad = !c.fresh && !HEX.test(c.hex);
  g.fillStyle = '#0a0e14';
  g.fillRect(CODE.x, CODE.y, CODE.w, CODE.h);
  g.fillStyle = bad ? AMBER : GOLD;
  g.fillRect(CODE.x, CODE.y + CODE.h - 1, CODE.w, 1);
  text(g, 'HEX CODE', CODE.x + 6, CODE.y + 5, { size: 6, color: SOFT, shadow: false });
  const blink = c.fresh ? '' : c.hex.length < 7 ? '_' : '';
  text(g, `${c.hex}${blink}`, CODE.x + 64, CODE.y + 4, { size: 8, color: c.fresh ? '#cfd6df' : '#ffffff', shadow: false });
  fitCell(g, bad ? 'SIX DIGITS, 0-9 AND A-F' : c.fresh ? 'TYPE TO ENTER YOUR OWN' : 'SET', CODE.x + CODE.w - 6, CODE.y + 5, 120, { size: 6, align: 'right', color: bad ? AMBER : DIM, shadow: false });
  const cur = c.which === 0 ? c.primary : c.secondary;
  PALETTE.forEach((hex, i) => {
    const b = swatchRect(i);
    swatch(g, b.x, b.y, b.w, b.h, hex);
    if (sameColor(hex, cur) || inBox(b, v.mx, v.my)) {
      g.strokeStyle = sameColor(hex, cur) ? GOLD : '#ffffff';
      g.strokeRect(b.x - 1.5, b.y - 1.5, b.w + 3, b.h + 3);
    }
  });
  // The uniform, home and away, as the game will draw it.
  const py = SW.y + 4 * (SW.h + SW.gap) + 2;
  g.drawImage(getSprite(previewUniform(c.primary, c.secondary, true), '#c68a5e', 'stand', 1), PICK.x + PICK.w / 2 - 44, py, 40, 44);
  g.drawImage(getSprite(previewUniform(c.primary, c.secondary, false), '#c68a5e', 'stand', -1), PICK.x + PICK.w / 2 + 4, py, 40, 44);
  button(g, PICK_OK, 'OK', inBox(PICK_OK, v.mx, v.my), true, GREEN);
  button(g, PICK_CANCEL, 'CANCEL', inBox(PICK_CANCEL, v.mx, v.my));
}
