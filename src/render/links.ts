import { athleteName } from '../data/depth';
import { teamById } from '../data/teams';
import type { NewsItem, SeasonState } from '../season/types';
import { squadFor } from '../season/world';
import { coachHome, playerNow } from '../season/whereNow';
import { text, type TextOpts, fitCell, fitSize, textWidth } from './text';
import { auditSqueeze } from './uiAudit';

/**
 * Clickable names: team names open the team's program page, player names his card, coach names his
 * card on his program's STAFF tab, scores the game's page (render/gameScreen.ts). Screens draw a
 * link with `linkText` (or `drawRich` for a line of news), which registers its box for the frame;
 * `Game.render` clears them first, and a click in the next update reads them with `linkAt`.
 * The pixel font is monospaced: every character is `size` px wide.
 */

export type Link = { kind: 'team'; id: string } | { kind: 'player'; team: string; id: string } | { kind: 'game'; id: string } | { kind: 'coach'; team: string; id: string };

interface LinkBox {
  x: number;
  y: number;
  w: number;
  h: number;
  link: Link;
}

const GOLD = '#ffd23f';
let boxes: LinkBox[] = [];
let mx = -1;
let my = -1;
let state: SeasonState | undefined;
let resolved = new Map<string, Link | undefined>();

/** A new frame: forget last frame's links, and where the mouse is now; `s`, the season its names resolve in. */
export function beginLinks(x: number, y: number, s?: SeasonState): void {
  boxes = [];
  mx = x;
  my = y;
  if (s !== state) state = s;
  resolved = new Map();
}

/**
 * A link as it goes now (season/whereNow.ts): a player to the team he's on, or the user's for a former
 * player of his (his plaque); a coach to the staff he's on. Undefined when there's no page to open: the
 * name is drawn as plain text. Without a season (menus, tests) links stand as given.
 */
export function live(l: Link | undefined): Link | undefined {
  if (!l || !state || (l.kind !== 'player' && l.kind !== 'coach')) return l;
  const key = `${l.kind}|${l.team}|${l.id}`;
  if (resolved.has(key)) return resolved.get(key);
  const team = l.kind === 'player' ? playerNow(state, l.id, l.team) : coachHome(state, l.id);
  const out: Link | undefined = team ? { ...l, team } : undefined;
  resolved.set(key, out);
  return out;
}

const inside = (b: LinkBox, x: number, y: number) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

/** The link under (x, y) from the frame last drawn: the one drawn last wins. */
export function linkAt(x: number, y: number): Link | undefined {
  for (let i = boxes.length - 1; i >= 0; i--) if (inside(boxes[i], x, y)) return boxes[i].link;
  return undefined;
}

/** The mouse is over a link (the canvas shows a pointer). */
export const overLink = (): boolean => !!linkAt(mx, my);

/** Register a link's box without drawing; true when the mouse is over it. */
export function addLink(x: number, y: number, w: number, h: number, given: Link): boolean {
  const link = live(given);
  if (!link) return false;
  const b = { x, y: y - 1, w, h: h + 2, link };
  boxes.push(b);
  return inside(b, mx, my);
}

/** A line of text that's a link: gold and underlined under the mouse. */
export function linkText(g: CanvasRenderingContext2D, s: string, x: number, y: number, o: TextOpts, given: Link | undefined): void {
  const link = live(given);
  if (!link) {
    text(g, s, x, y, o);
    return;
  }
  const size = o.size ?? 8;
  const w = s.length * size;
  const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  const hot = addLink(x0, y, w, size, link);
  text(g, s, x, y, hot ? { ...o, color: GOLD } : o);
  if (hot) {
    g.fillStyle = GOLD;
    g.fillRect(Math.round(x0), Math.round(y) + size + 1, w, 1);
  }
}

/** `linkText` in a cell `maxW` wide, fitted like `fitCell` (smaller, then narrowed); its hover box is what's drawn. */
export function linkCell(g: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, o: TextOpts, given: Link | undefined): void {
  const link = live(given);
  if (!link) {
    fitCell(g, s, x, y, maxW, o);
    return;
  }
  const big = o.size ?? 8;
  const size = fitSize(g, s, maxW, [big, big - 1, big - 2].filter((z) => z >= 6));
  const w = Math.min(maxW, textWidth(g, s, size));
  const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  const hot = addLink(x0, y, w, size, link);
  fitCell(g, s, x, y, maxW, hot ? { ...o, color: GOLD } : o);
  if (hot) {
    g.fillStyle = GOLD;
    g.fillRect(Math.round(x0), Math.round(y) + big + 1, w, 1);
  }
}

export const teamLink = (id: string): Link => ({ kind: 'team', id });
export const playerLink = (team: string, id: string): Link => ({ kind: 'player', team, id });
export const gameLink = (id: string): Link => ({ kind: 'game', id });
/** A coach on a staff now: his card on that program's STAFF tab. */
export const coachLink = (team: string, id: string): Link => ({ kind: 'coach', team, id });

/** A score in a line of news ("31-28", "31-28 (2OT)"). */
const SCORE = /\b\d+-\d+(?: \((?:\d*OT)\))?/;

/**
 * The span a news item's game links from: its score, or for a line with no score (a big game by a
 * player) what comes after the colon.
 */
export function gameSpan(s: string, game: string | undefined): Span | null {
  if (!game) return null;
  const m = SCORE.exec(s);
  if (m) return { start: m.index, len: m[0].length, link: gameLink(game) };
  const at = s.lastIndexOf(': ');
  return at >= 0 && at + 2 < s.length ? { start: at + 2, len: s.length - at - 2, link: gameLink(game) } : null;
}

// ------------------------------------------------------------ rich text: news with names in it

export interface Span {
  start: number;
  len: number;
  link: Link;
}

export interface RichLine {
  t: string;
  spans: Span[];
}

/** Stands in for a space inside a name while wrapping, so a name never breaks across lines. */
const NBSP = '\u0001';

/**
 * Every name in a line of news that can be a link: its teams' school names and abbreviations, and
 * its teams' players' full names. Longest first, so GEORGIA never matches inside GEORGIA TECH and
 * a player's name wins over his school's. Matched in upper case.
 */
export function findSpans(state: SeasonState, s: string, teams: string[]): Span[] {
  const up = s.toUpperCase();
  const cands: { name: string; link: Link }[] = [];
  for (const id of new Set(teams)) {
    const t = teamById(id);
    cands.push({ name: t.school.toUpperCase(), link: teamLink(id) });
    if (t.abbr.length >= 2) cands.push({ name: t.abbr.toUpperCase(), link: teamLink(id) });
    for (const a of squadFor(state, id).athletes) cands.push({ name: athleteName(a).toUpperCase(), link: playerLink(id, a.id) });
    // The user's former players: their plaques (after the current roster, so a namesake on it wins).
    if (id === state.config.userTeamId) for (const p of Object.values(state.alumni ?? {})) if (p.exit) cands.push({ name: p.name.toUpperCase(), link: playerLink(id, p.id) });
  }
  // Longest first; a stable sort keeps the roster ahead of a plaque of the same name.
  cands.sort((a, b) => b.name.length - a.name.length);
  const taken = new Uint8Array(up.length);
  const out: Span[] = [];
  const isWord = (c: string | undefined) => !!c && /[A-Z0-9]/.test(c);
  for (const c of cands) {
    if (!c.name) continue;
    let at = up.indexOf(c.name);
    while (at >= 0) {
      const end = at + c.name.length;
      // Whole words only, and not inside a longer match.
      if (!isWord(up[at - 1]) && !isWord(up[end]) && !taken.subarray(at, end).some((x) => x)) {
        taken.fill(1, at, end);
        out.push({ start: at, len: c.name.length, link: c.link });
      }
      at = up.indexOf(c.name, at + 1);
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Wrap `s` to `n` characters per line (later lines indented two), keeping each span whole. */
export function wrapSpans(s: string, spans: Span[], n: number): RichLine[] {
  const chars = [...s];
  for (const sp of spans) for (let i = sp.start; i < sp.start + sp.len; i++) if (chars[i] === ' ') chars[i] = NBSP;
  const glued = chars.join('');
  // Where each word starts in the original.
  const words: { w: string; at: number }[] = [];
  let i = 0;
  for (const w of glued.split(' ')) {
    words.push({ w, at: i });
    i += w.length + 1;
  }
  const out: RichLine[] = [];
  let line = '';
  let map: number[] = [];
  // A span split over lines (a long name) links its part on each.
  const flush = () => {
    const spansIn: Span[] = [];
    for (const sp of spans) {
      const js = map.flatMap((o, j) => (o >= sp.start && o < sp.start + sp.len ? [j] : []));
      if (js.length) spansIn.push({ start: js[0], len: js.length, link: sp.link });
    }
    out.push({ t: line.split(NBSP).join(' '), spans: spansIn });
  };
  const next = () => {
    flush();
    line = '  ';
    map = [-1, -1];
  };
  for (const { w, at } of words) {
    if (line.trim() && (line + ' ' + w).length > n) next();
    else if (line.trim()) {
      line += ' ';
      map.push(-1);
    }
    // A word longer than a line breaks where the line ends.
    for (let k = 0; k < w.length; k++) {
      if (line.length >= n && line.trim()) next();
      map.push(at + k);
      line += w[k];
    }
  }
  if (line.trim()) flush();
  return out;
}

const cache = new WeakMap<SeasonState, Map<string, RichLine[]>>();

/** A news item as wrapped lines with its names linked (memoized per season state and text). */
export function newsRich(state: SeasonState, n: Pick<NewsItem, 'text' | 'teams' | 'game'>, width: number): RichLine[] {
  let m = cache.get(state);
  if (!m) cache.set(state, (m = new Map()));
  const key = `${width}|${n.teams.join(',')}|${n.game ?? ''}|${n.text}`;
  let lines = m.get(key);
  if (!lines) {
    const up = n.text.toUpperCase();
    const spans = findSpans(state, up, n.teams);
    const g = gameSpan(up, n.game);
    // The score's span, unless a name already covers it.
    if (g && !spans.some((sp) => sp.start < g.start + g.len && g.start < sp.start + sp.len)) {
      spans.push(g);
      spans.sort((a, b) => a.start - b.start);
    }
    lines = wrapSpans(up, spans, width);
    m.set(key, lines);
  }
  return lines;
}

const lineCache = new WeakMap<SeasonState, Map<string, RichLine>>();

/** One line of text, unwrapped, with its teams' and players' names linked (memoized). */
export function richText(state: SeasonState, t: string, teams: string[]): RichLine {
  let m = lineCache.get(state);
  if (!m) lineCache.set(state, (m = new Map()));
  const up = t.toUpperCase();
  const key = `${teams.join(',')}|${up}`;
  let l = m.get(key);
  if (!l) m.set(key, (l = { t: up, spans: findSpans(state, up, teams) }));
  return l;
}

/** A rich line at (x, y): its text, and its links (gold and underlined under the mouse). */
export function drawRich(g: CanvasRenderingContext2D, l: RichLine, x: number, y: number, o: TextOpts, maxW?: number): void {
  // In `maxW`: smaller type (8 down to 6), then narrowed sideways, like `fitCell`; the links move with it.
  const big = o.size ?? 8;
  const size = maxW === undefined ? big : fitSize(g, l.t, maxW, [big, big - 1, big - 2].filter((z) => z >= 6));
  const full = textWidth(g, l.t, size);
  const k = maxW !== undefined && full > maxW ? Math.max(0.5, maxW / full) : 1;
  if (k < 1) auditSqueeze(l.t, k);
  const ty = y + Math.floor((big - size) / 2);
  const put = (s: string, at: number, opts: TextOpts) => {
    if (k === 1) return text(g, s, at, ty, { ...opts, size });
    g.save();
    g.translate(at, ty);
    g.scale(k, 1);
    text(g, s, 0, 0, { ...opts, size });
    g.restore();
  };
  put(l.t, x, o);
  const cw = (full / Math.max(1, l.t.length)) * k;
  for (const sp of l.spans) {
    const x0 = x + sp.start * cw;
    const w = sp.len * cw;
    const link = live(sp.link);
    if (!link || !addLink(x0, ty, w, size, link)) continue;
    put(l.t.slice(sp.start, sp.start + sp.len), x0, { ...o, color: GOLD });
    g.fillStyle = GOLD;
    g.fillRect(Math.round(x0), Math.round(ty) + size + 1, w, 1);
  }
}

/** A line drawn in pieces left to right, some of them links (a name inside a sentence); returns its width. */
export function linkRun(g: CanvasRenderingContext2D, parts: { t: string; link?: Link; color?: string }[], x: number, y: number, o: TextOpts): number {
  const size = o.size ?? 8;
  let at = x;
  for (const p of parts) {
    if (!p.t) continue;
    const po = p.color ? { ...o, color: p.color } : o;
    if (p.link) linkText(g, p.t, at, y, po, p.link);
    else text(g, p.t, at, y, po);
    at += p.t.length * size;
  }
  return at - x;
}
