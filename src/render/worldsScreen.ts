import { VIEW_W } from '../engine/constants';
import type { WorldCheck } from '../world/validate';
import type { FolderRow, WorldEntry } from '../world/store';
import { drawHint, drawScrollbar } from './hud';
import { inBox, type Box } from './menuScreen';
import { fitText, text, textWidth, wrap } from './text';

/**
 * The WORLDS page (docs/WORLDFILE.md): the player's library (the default world, the imported ones, and on
 * the desktop the files in the worlds folder that are new or changed), an imported file's check before
 * it's added, and the new dynasty's CHOOSE A WORLD. Input is in game/game.ts.
 */

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const GOLD = '#ffd23f';
const RED = '#ff5a5a';
const GREEN = '#7be07b';
const CARD = '#141b26';
const CARD_HOT = '#24324a';

const LIST_X = 50;
const LIST_W = VIEW_W - 2 * LIST_X;
const LIST_Y = 66;
const ROW_H = 38;
const ROW_STEP = 42;
export const WORLD_ROWS = 4;
/** CHOOSE A WORLD has no buttons, so more rows. */
export const PICK_ROWS = 6;
/** Characters a row's line holds (8 px each, inside its padding). */
const ROW_CHARS = Math.floor((LIST_W - 20) / 8);

export interface WorldsView {
  sel: number;
  /** The first row shown. */
  top: number;
  /** The world asking "DELETE?", or -1. */
  confirm: number;
  /** A line under the list: what just happened. */
  note: string;
  /** The worlds folder's new and changed files, as rows (read when the page opens). */
  folder: WorldRow[];
  /** An imported file being looked at before it's added: where it came from, and the world it replaces. */
  check?: WorldCheck & { file: string; from?: { source: string; hash: string }; replaces?: { id: string; name: string } };
  /** The check's first line shown. */
  scroll: number;
  busy: boolean;
  mx: number;
  my: number;
}

/** A row: the default world, an installed world, or a file in the worlds folder that's new or changed. */
export interface WorldRow {
  kind: 'default' | 'world' | 'new' | 'changed';
  id: string | null;
  name: string;
  author: string;
  summary: string;
  /** A folder row's file and the library entry it would replace. */
  folder?: FolderRow;
}

export const DEFAULT_ROW: WorldRow = { kind: 'default', id: null, name: 'DEFAULT WORLD', author: '', summary: 'THE GAME\'S OWN TEAMS, CONFERENCES AND HISTORY. EXPORT IT FOR A TEMPLATE.' };

/** The library's rows: the default world, then the installed ones. */
export const worldRows = (list: WorldEntry[]): WorldRow[] => [
  DEFAULT_ROW,
  ...list.map((e): WorldRow => ({ kind: 'world', id: e.id, name: e.name, author: e.author, summary: e.summary })),
];

/** The folder's news as rows; the name is the file's own when it reads. */
export function folderWorldRows(rows: FolderRow[]): WorldRow[] {
  return rows.map((f) => {
    let name = f.file.name;
    try {
      const w = JSON.parse(f.file.text) as { name?: unknown };
      if (typeof w.name === 'string' && w.name.trim()) name = w.name;
    } catch {
      // Shown by its file name; the check says what's wrong.
    }
    const logos = Object.keys(f.file.logos).length;
    const summary = `FILE: ${f.file.name}${logos ? ` + ${logos} LOGOS` : ''}${f.replaces ? `. ADDING IT UPDATES ${f.replaces.name}` : ''}`;
    return { kind: f.replaces ? 'changed' : 'new', id: null, name, author: '', summary: summary.toUpperCase(), folder: f };
  });
}

export function worldRowRect(i: number): Box {
  return { x: LIST_X, y: LIST_Y + i * ROW_STEP, w: LIST_W, h: ROW_H };
}

export type WorldAction = 'import' | 'export' | 'delete' | 'folder';

export function worldButtonRects(folder: boolean): { id: WorldAction; label: string; box: Box }[] {
  const actions: { id: WorldAction; label: string }[] = [
    { id: 'import', label: 'IMPORT' }, { id: 'export', label: 'EXPORT' }, { id: 'delete', label: 'DELETE' },
    ...(folder ? [{ id: 'folder' as const, label: 'OPEN FOLDER' }] : []),
  ];
  const w = folder ? 110 : 96;
  const gap = 10;
  const x0 = (VIEW_W - (actions.length * w + (actions.length - 1) * gap)) / 2;
  return actions.map((a, i) => ({ ...a, box: { x: x0 + i * (w + gap), y: 252, w, h: 20 } }));
}

/** The check's ADD and CANCEL. */
export function checkButtonRects(): { add: Box; cancel: Box } {
  return { add: { x: VIEW_W / 2 - 130, y: 300, w: 120, h: 20 }, cancel: { x: VIEW_W / 2 + 10, y: 300, w: 120, h: 20 } };
}

function button(g: CanvasRenderingContext2D, b: Box, label: string, hot: boolean, on = true, color = GOLD): void {
  g.fillStyle = hot && on ? CARD_HOT : CARD;
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = hot && on ? color : DIM;
  g.fillRect(b.x, b.y, b.w, 1);
  g.fillRect(b.x, b.y + b.h - 1, b.w, 1);
  text(g, label, b.x + b.w / 2, b.y + Math.round((b.h - 8) / 2), { align: 'center', color: !on ? DIM : hot ? color : '#ffffff', shadow: false });
}

const TAGS: Record<WorldRow['kind'], [string, string] | null> = { default: null, world: null, new: ['NEW IN FOLDER', GREEN], changed: ['CHANGED IN FOLDER', GOLD] };

/** One world's row: its name and author, a tag for a folder file, and its summary (smaller type when it runs long). */
function drawRow(g: CanvasRenderingContext2D, b: Box, r: WorldRow, hot: boolean, confirm: boolean): void {
  g.fillStyle = hot ? CARD_HOT : 'rgba(20,27,38,0.9)';
  g.fillRect(b.x, b.y, b.w, b.h);
  if (hot) {
    g.fillStyle = GOLD;
    g.fillRect(b.x, b.y, 2, b.h);
  }
  const tag = TAGS[r.kind];
  const tagW = tag ? textWidth(g, tag[0]) + 16 : 0;
  const name = r.name.toUpperCase();
  const room = b.w - 20 - tagW;
  // The author when there's room beside the name; the name alone otherwise.
  const by = r.author ? `  BY ${r.author.toUpperCase()}` : '';
  const both = by && textWidth(g, name + by) <= room;
  fitText(g, name, b.x + 10, b.y + 5, room, { color: hot ? GOLD : '#ffffff', shadow: false });
  if (both) text(g, by, b.x + 10 + textWidth(g, name), b.y + 5, { color: SOFT, shadow: false });
  if (tag) text(g, tag[0], b.x + b.w - 8, b.y + 5, { align: 'right', color: tag[1], shadow: false });
  if (confirm) {
    text(g, 'DELETE? DYNASTIES IN IT KEEP THEIR OWN COPY. ENTER: YES', b.x + 10, b.y + 18, { color: RED, shadow: false });
    return;
  }
  const lines = wrap(r.summary, ROW_CHARS);
  if (lines.length <= 2) lines.forEach((l, k) => text(g, l, b.x + 10, b.y + 17 + k * 10, { color: SOFT, shadow: false }));
  else wrap(r.summary, Math.floor((b.w - 20) / 6)).forEach((l, k) => text(g, l, b.x + 10, b.y + 16 + k * 7, { size: 6, color: SOFT, shadow: false }));
}

/** The list's scrollbar, right of the rows. */
function listBar(g: CanvasRenderingContext2D, top: number, shown: number, n: number): void {
  drawScrollbar(g, LIST_X + LIST_W + 5, LIST_Y, shown * ROW_STEP - (ROW_STEP - ROW_H), top, shown, n);
}

/** Centered lines of a note, wrapped to the screen, from `y`. Returns where the next line goes. */
function noteLines(g: CanvasRenderingContext2D, s: string, y: number, color: string): number {
  for (const l of wrap(s, 76)) {
    text(g, l, VIEW_W / 2, y, { align: 'center', color, shadow: false });
    y += 10;
  }
  return y;
}

/** The library: folder news first, then the default world, then the installed ones. */
export function drawWorlds(g: CanvasRenderingContext2D, rows: WorldRow[], folder: boolean, v: WorldsView): void {
  if (v.check) return drawCheck(g, v);
  rows.slice(v.top, v.top + WORLD_ROWS).forEach((r, k) => drawRow(g, worldRowRect(k), r, v.top + k === v.sel, v.confirm === v.top + k));
  listBar(g, v.top, WORLD_ROWS, rows.length);
  const sel = rows[v.sel];
  const file = sel?.kind === 'new' || sel?.kind === 'changed';
  for (const b of worldButtonRects(folder)) {
    const on = b.id === 'import' || b.id === 'folder' || (b.id === 'export' ? !file : sel?.kind === 'world');
    button(g, b.box, b.label, inBox(b.box, v.mx, v.my), on && !v.busy, b.id === 'delete' ? RED : GOLD);
  }
  let y = noteLines(g, v.busy ? 'WORKING...' : v.note, 280, v.busy ? GOLD : '#cfd6df');
  // How to make one, until the player has a world of their own.
  if (!rows.some((r) => r.kind === 'world')) {
    y = Math.max(y + 6, 298);
    text(g, 'MAKE ONE: EXPORT THE DEFAULT WORLD, EDIT IT, IMPORT IT.', VIEW_W / 2, y, { align: 'center', color: DIM, shadow: false });
    if (folder) text(g, 'THE GUIDE: HOW TO MAKE A WORLD.TXT IN THE WORLDS FOLDER.', VIEW_W / 2, y + 12, { align: 'center', color: DIM, shadow: false });
  }
  const keys = ['W/S: WORLD', file ? 'ENTER: ADD' : 'ENTER: EXPORT', 'I: IMPORT', ...(folder ? ['F: FOLDER'] : []), ...(sel?.kind === 'world' ? ['DEL: DELETE'] : []), 'ESC: BACK'];
  drawHint(g, v.confirm >= 0 ? 'ENTER: DELETE   ESC: KEEP IT' : keys.join('   '));
}

/** A new dynasty's world: the default and each installed one; Enter takes it to the school. */
export function drawPickWorld(g: CanvasRenderingContext2D, rows: WorldRow[], sel: number, top: number, busy: boolean): void {
  rows.slice(top, top + PICK_ROWS).forEach((r, k) => drawRow(g, worldRowRect(k), r, top + k === sel, false));
  listBar(g, top, PICK_ROWS, rows.length);
  const y = LIST_Y + PICK_ROWS * ROW_STEP + 6;
  if (busy) text(g, 'LOADING...', VIEW_W / 2, y, { align: 'center', color: GOLD, shadow: false });
  else if (rows.length < 2) text(g, 'ADD WORLDS ON THE WORLDS PAGE.', VIEW_W / 2, y, { align: 'center', color: DIM, shadow: false });
  drawHint(g, 'W/S: WORLD   ENTER: NEXT   ESC: BACK');
}

/** Lines of the check, wrapped to the panel. */
export function checkLines(c: WorldCheck): { s: string; c: string }[] {
  const out: { s: string; c: string }[] = [];
  const wrap = (s: string, color: string, lead: string) => {
    const words = s.split(' ');
    let line = lead;
    for (const w of words) {
      if (line.length + w.length + 1 > 62 && line.trim()) {
        out.push({ s: line, c: color });
        line = '  ';
      }
      line += (line.trim() ? ' ' : '') + w;
    }
    if (line.trim()) out.push({ s: line, c: color });
  };
  if (c.errors.length) out.push({ s: `CAN'T IMPORT IT. FIX ${c.errors.length === 1 ? 'THIS' : `THESE ${c.errors.length}`} IN THE FILE:`, c: RED });
  for (const e of c.errors) wrap(e, '#ffb0b0', '- ');
  if (c.clamps.length) out.push({ s: `BROUGHT INTO RANGE (${c.clamps.length}):`, c: GOLD });
  for (const e of c.clamps) wrap(e, '#ffe9a0', '- ');
  if (c.warnings.length) out.push({ s: `WORTH KNOWING (${c.warnings.length}):`, c: SOFT });
  for (const e of c.warnings) wrap(e, '#cfd6df', '- ');
  if (!c.errors.length && !c.clamps.length && !c.warnings.length) out.push({ s: 'NO PROBLEMS FOUND.', c: GREEN });
  return out;
}

export const CHECK_ROWS = 17;

function drawCheck(g: CanvasRenderingContext2D, v: WorldsView): void {
  const c = v.check!;
  const x = 60;
  const w = VIEW_W - 2 * x;
  g.fillStyle = 'rgba(20,27,38,0.95)';
  g.fillRect(x, 62, w, 230);
  const lines = checkLines(c);
  const title = c.world ? `${c.world.name.toUpperCase()}${c.world.author ? `  BY ${c.world.author.toUpperCase()}` : ''}` : c.file.toUpperCase();
  fitText(g, title, x + 10, 68, w - 20, { color: GOLD, shadow: false, lineH: 7 });
  lines.slice(v.scroll, v.scroll + CHECK_ROWS).forEach((l, i) => text(g, l.s, x + 10, 86 + i * 11, { color: l.c, shadow: false }));
  drawScrollbar(g, x + w - 7, 86, CHECK_ROWS * 11 - 3, v.scroll, CHECK_ROWS, lines.length);
  const b = checkButtonRects();
  const add = c.replaces ? 'UPDATE WORLD' : 'ADD WORLD';
  if (c.world) button(g, b.add, add, inBox(b.add, v.mx, v.my));
  button(g, b.cancel, c.world ? 'CANCEL' : 'BACK', inBox(b.cancel, v.mx, v.my));
  if (c.replaces && c.world) fitText(g, `UPDATES ${c.replaces.name.toUpperCase()}; DYNASTIES KEEP THEIR COPY.`, VIEW_W / 2, 284, w - 20, { align: 'center', color: SOFT, shadow: false });
  drawHint(g, c.world ? `W/S: SCROLL   ENTER: ${add}   ESC: CANCEL` : 'W/S: SCROLL   ESC: BACK');
}
