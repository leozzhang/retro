import { VIEW_W } from '../engine/constants';
import type { WorldCheck } from '../world/validate';
import type { WorldEntry } from '../world/store';
import { drawHint } from './hud';
import { inBox, type Box } from './menuScreen';
import { text } from './text';

/**
 * The WORLDS page (docs/WORLDFILE.md): the default world and the imported ones, which one is in use, and
 * an imported file's check before it's added. Input is in game/game.ts.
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
  /** An imported file being looked at before it's added. */
  check?: WorldCheck & { file: string };
  /** The check's first line shown. */
  scroll: number;
  busy: boolean;
  mx: number;
  my: number;
}

/** The rows: the default world first, then the imported ones. */
export interface WorldRow {
  id: string | null;
  name: string;
  author: string;
  summary: string;
}

export const worldRows = (list: WorldEntry[]): WorldRow[] => [
  { id: null, name: 'DEFAULT WORLD', author: '', summary: 'THE GAME\'S OWN TEAMS, CONFERENCES AND HISTORY' },
  ...list.map((e) => ({ id: e.id, name: e.name, author: e.author, summary: e.summary })),
];

export function worldRowRect(i: number): Box {
  return { x: LIST_X, y: LIST_Y + i * ROW_STEP, w: LIST_W, h: ROW_H };
}

export type WorldAction = 'import' | 'use' | 'export' | 'delete';
const ACTIONS: { id: WorldAction; label: string }[] = [
  { id: 'import', label: 'IMPORT' }, { id: 'use', label: 'USE' }, { id: 'export', label: 'EXPORT' }, { id: 'delete', label: 'DELETE' },
];

export function worldButtonRects(): { id: WorldAction; label: string; box: Box }[] {
  const w = 96;
  const gap = 10;
  const x0 = (VIEW_W - (ACTIONS.length * w + (ACTIONS.length - 1) * gap)) / 2;
  return ACTIONS.map((a, i) => ({ ...a, box: { x: x0 + i * (w + gap), y: 252, w, h: 20 } }));
}

/** The check's ADD and CANCEL. */
export function checkButtonRects(): { add: Box; cancel: Box } {
  return { add: { x: VIEW_W / 2 - 110, y: 300, w: 100, h: 20 }, cancel: { x: VIEW_W / 2 + 10, y: 300, w: 100, h: 20 } };
}

function button(g: CanvasRenderingContext2D, b: Box, label: string, hot: boolean, on = true, color = GOLD): void {
  g.fillStyle = hot && on ? CARD_HOT : CARD;
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = hot && on ? color : DIM;
  g.fillRect(b.x, b.y, b.w, 1);
  g.fillRect(b.x, b.y + b.h - 1, b.w, 1);
  text(g, label, b.x + b.w / 2, b.y + Math.round((b.h - 8) / 2), { align: 'center', color: !on ? DIM : hot ? color : '#ffffff', shadow: false });
}

const fit = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}.` : s);

/** Words in lines of at most n characters. */
function lineWrap(s: string, n: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of s.split(' ')) {
    if (line && line.length + 1 + w.length > n) {
      out.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  return out;
}

export function drawWorlds(g: CanvasRenderingContext2D, rows: WorldRow[], activeId: string | null, v: WorldsView): void {
  if (v.check) return drawCheck(g, v);
  rows.slice(v.top, v.top + WORLD_ROWS).forEach((r, k) => {
    const i = v.top + k;
    const b = worldRowRect(k);
    const hot = i === v.sel;
    g.fillStyle = hot ? CARD_HOT : 'rgba(20,27,38,0.9)';
    g.fillRect(b.x, b.y, b.w, b.h);
    if (hot) {
      g.fillStyle = GOLD;
      g.fillRect(b.x, b.y, 2, b.h);
    }
    const inUse = r.id === activeId;
    const name = r.name.toUpperCase();
    text(g, fit(name, ROW_CHARS - 8), b.x + 10, b.y + 5, { color: hot ? GOLD : '#ffffff', shadow: false });
    if (r.author && name.length + r.author.length + 6 <= ROW_CHARS - 8) {
      text(g, `BY ${r.author.toUpperCase()}`, b.x + 10 + (name.length + 2) * 8, b.y + 5, { color: SOFT, shadow: false });
    }
    if (inUse) text(g, 'IN USE', b.x + b.w - 8, b.y + 5, { align: 'right', color: GREEN, shadow: false });
    if (v.confirm === i) text(g, 'DELETE? ENTER: YES  ESC: NO', b.x + 10, b.y + 17, { color: RED, shadow: false });
    else lineWrap(r.summary, ROW_CHARS).slice(0, 2).forEach((l, k) => text(g, l, b.x + 10, b.y + 17 + k * 10, { color: SOFT, shadow: false }));
  });
  if (rows.length > WORLD_ROWS) text(g, `${v.top + 1}-${Math.min(rows.length, v.top + WORLD_ROWS)} OF ${rows.length}`, LIST_X + LIST_W, LIST_Y - 10, { align: 'right', color: DIM, shadow: false });
  const sel = rows[v.sel];
  for (const b of worldButtonRects()) {
    const on = b.id === 'import' || b.id === 'export' || (b.id === 'use' ? sel?.id !== activeId : sel?.id !== null);
    button(g, b.box, b.label, inBox(b.box, v.mx, v.my), on && !v.busy, b.id === 'delete' ? RED : GOLD);
  }
  text(g, v.busy ? 'WORKING...' : v.note, VIEW_W / 2, 282, { align: 'center', color: v.busy ? GOLD : '#cfd6df', shadow: false });
  text(g, 'NEW DYNASTIES USE THE WORLD IN USE. A DYNASTY KEEPS ITS OWN.', VIEW_W / 2, 300, { align: 'center', color: DIM, shadow: false });
  drawHint(g, v.confirm >= 0 ? 'ENTER: DELETE   ESC: KEEP IT' : 'W/S: WORLD   ENTER: USE   I: IMPORT   E: EXPORT   DEL: DELETE   ESC: BACK');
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
  text(g, fit(c.world ? `${c.world.name.toUpperCase()}${c.world.author ? `  BY ${c.world.author.toUpperCase()}` : ''}` : c.file.toUpperCase(), 62), x + 10, 70, { color: GOLD, shadow: false });
  const lines = checkLines(c);
  lines.slice(v.scroll, v.scroll + CHECK_ROWS).forEach((l, i) => text(g, l.s, x + 10, 86 + i * 11, { color: l.c, shadow: false }));
  if (lines.length > CHECK_ROWS) text(g, `${v.scroll + 1}-${Math.min(lines.length, v.scroll + CHECK_ROWS)} OF ${lines.length}`, x + w - 8, 70, { align: 'right', color: DIM, shadow: false });
  const b = checkButtonRects();
  if (c.world) button(g, b.add, 'ADD WORLD', inBox(b.add, v.mx, v.my));
  button(g, b.cancel, c.world ? 'CANCEL' : 'BACK', inBox(b.cancel, v.mx, v.my));
  drawHint(g, c.world ? 'W/S: SCROLL   ENTER: ADD WORLD   ESC: CANCEL' : 'W/S: SCROLL   ESC: BACK');
}
