import { teamById, type Team } from '../data/teams';
import { DEV_LABEL, type Athlete, type DevTrait } from '../data/athletes';
import { TEAM_STATE } from '../data/fbs/geo';
import { VIEW_W } from '../engine/constants';
import type { Input } from '../engine/input';
import { coachLabel as coachLabel0 } from '../season/offseasonReview';
import type { OffseasonReview, ReviewArrival, ReviewLoss, ReviewRoom, ReviewStory, SeasonState } from '../season/types';
import { drawHint } from './hud';
import { coachLink, linkAt as linkAt0, linkText, playerLink, teamLink, type Link, linkCell } from './links';
import { DIM, GOLD, GREEN, hero, RED, SOFT, starPips, wrap } from './momentArt';
import { ovrColor } from './rosterScreen';
import { text, fitCell, nameFit, textWidth } from './text';
import { SQUEEZE_MIN } from './uiAudit';
import { noteHit, tracked } from '../engine/clicks';

const linkAt = tracked(linkAt0);
import { drawTooltip } from './tooltip';
import { squadFor } from '../season/world';

/**
 * The offseason review (season/offseasonReview.ts, docs/OFFSEASON_REVIEW.md): THE NEW-LOOK <SCHOOL>,
 * shown once as the new season opens (then OFFSEASON GROWTH, render/growthScreen.ts) and again from the
 * TEAM page. Six tabs: OVERVIEW (the headlines, why they came, the season behind it), ROOMS (each
 * group's losses, arrivals and new starters), CLASS and TRANSFERS (every arrival, why he came and who
 * landed him), STAFF (the changes and the recruiting board) and HOMETOWNS (the class on a map, the pipelines).
 */

export const REVIEW_TABS = ['OVERVIEW', 'ROOMS', 'CLASS', 'TRANSFERS', 'STAFF', 'HOMETOWNS'] as const;

export interface ReviewView {
  tab: number;
  /** Selected row (CLASS, TRANSFERS, STAFF), room (ROOMS) and the list's first row shown. */
  sel: number;
  top: number;
  room: number;
  /** The detail panel's scroll (ROOMS). */
  scroll: number;
  /** CLASS sort: index into `SORTS`. */
  sort: number;
  /** The map's state under the mouse, or the one clicked. */
  st?: string;
  mx: number;
  my: number;
  /** Seconds open, for the strip's count-up. */
  t: number;
  /** Opened again from the TEAM page: CONTINUE reads BACK. */
  again: boolean;
  /** STAFF: the row under the mouse, previewed in the detail panel. */
  hover?: number;
}

export const newReviewView = (again = false): ReviewView => ({ tab: 0, sel: 0, top: 0, room: 0, scroll: 0, sort: 0, mx: 0, my: 0, t: 0, again });

const SORTS = ['RANK', 'POS', 'RECRUITER', 'STATE'] as const;

const BG = '#0d1117';
const PANEL = '#141b26';
const LINE_BG = '#1f2a3a';
const ORANGE = '#ff9f43';
const TAB_Y = 32;
const TAB_H = 14;
const TOP = 50;
const ROW = 11;
export const REVIEW_CONTINUE = { x: VIEW_W - 108, y: 6, w: 100, h: 16 };
const DETAIL_X = 410;
const DETAIL_W = VIEW_W - DETAIL_X - 6;
const LIST_Y = TOP + 16;
const LIST_ROWS = 24;

const inBox = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) => noteHit(x, y, x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
const abbr = (id: string) => teamById(id).abbr;
/** "F. LAST": whole; the cell it's drawn in fits it. */
export const short = (name: string): string => {
  const parts = name.split(' ');
  return parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(' ')}` : name;
};
/** A coach's name in this review: YOU for the user. */
let youId: string | undefined;
const coachLabel = (id: string) => coachLabel0(id, youId);
/** A coach's name for a narrow cell, or `alt` (his chair) when even the fitted name would be squeezed past reading. */
const tight = (g: CanvasRenderingContext2D, name: string, w: number, alt: string) => {
  const n = nameFit(g, name, w);
  return textWidth(g, n, 6) * SQUEEZE_MIN <= w ? n : alt;
};
/** His last name (everything after the first); the cell it's drawn in fits it. */
const last = (name: string) => (name.includes(' ') ? name.slice(name.indexOf(' ') + 1) : name);
const NEED_COLOR: Record<ReviewRoom['need'], string> = { GUTTED: RED, THIN: ORANGE, RELOADED: GREEN, SET: SOFT };

/** The arrivals a list tab shows, in its order. */
export function classRows(r: OffseasonReview, sort: number): ReviewArrival[] {
  const hs = r.arrivals.filter((a) => a.kind !== 'transfer');
  const by = SORTS[sort];
  const rank = (a: ReviewArrival) => (a.kind === 'walkon' ? 99999 : a.rank ?? 9999);
  return hs.sort((a, b) =>
    by === 'POS' ? a.pos.localeCompare(b.pos) || rank(a) - rank(b)
      : by === 'RECRUITER' ? (a.recruiter ? coachLabel(a.recruiter.id) : 'ZZ').localeCompare(b.recruiter ? coachLabel(b.recruiter.id) : 'ZZ') || rank(a) - rank(b)
        : by === 'STATE' ? a.st.localeCompare(b.st) || rank(a) - rank(b) : rank(a) - rank(b));
}

/** TRANSFERS: the ones who came, then the ones who left. */
type TRow = { in: ReviewArrival } | { out: ReviewLoss } | { head: string };
export function transferRows(r: OffseasonReview): TRow[] {
  const tin = r.arrivals.filter((a) => a.kind === 'transfer').sort((a, b) => b.ovr - a.ovr);
  return [
    { head: tin.length ? `IN: ${tin.length} TRANSFER${tin.length === 1 ? '' : 'S'}` : 'IN: NONE' }, ...tin.map((a) => ({ in: a })),
    { head: portalOut(r).length ? `OUT: ${portalOut(r).length} TO THE PORTAL` : 'OUT: NONE TO THE PORTAL' }, ...portalOut(r).map((o) => ({ out: o })),
  ];
}

/** The players who left through the portal (not graduates, the draft or early entrants). */
export const portalOut = (r: OffseasonReview): ReviewLoss[] => r.out.filter((o) => o.portal);

const rowCount = (r: OffseasonReview, v: ReviewView): number => {
  const tab = REVIEW_TABS[v.tab];
  return tab === 'CLASS' ? classRows(r, v.sort).length : tab === 'TRANSFERS' ? transferRows(r).length : tab === 'STAFF' ? r.staff.length : 0;
};

// ---------------------------------------------------------------- input

/**
 * Keys and clicks: A/D (or the tabs) switch tabs, W/S or the wheel move the selection, R sorts the
 * class, a click picks a row, a room or a state, names are links. Returns what the game does next:
 * 'done' (CONTINUE, Space), 'back' (Esc), a link to follow, or nothing.
 */
export function updateReview(s: SeasonState, v: ReviewView, input: Input, dt: number): 'done' | 'back' | Link | undefined {
  const r = s.review;
  if (!r) return 'back';
  const { x, y, pressed } = input.mouse;
  v.mx = x;
  v.my = y;
  v.t += dt;
  if (input.hit('Escape', 'Backspace')) return v.again ? 'back' : 'done';
  if (input.hit('Space', 'Enter') || (pressed && inBox(REVIEW_CONTINUE, x, y))) return 'done';
  const n = REVIEW_TABS.length;
  let tab = v.tab;
  if (input.hit('KeyA', 'ArrowLeft')) tab = (tab + n - 1) % n;
  if (input.hit('KeyD', 'ArrowRight', 'Tab')) tab = (tab + 1) % n;
  if (pressed && noteHit(x, y, y >= TAB_Y && y < TAB_Y + TAB_H)) tab = Math.max(0, Math.min(n - 1, Math.floor(x / (VIEW_W / n))));
  if (tab !== v.tab) {
    Object.assign(v, { tab, sel: 0, top: 0, scroll: 0, st: undefined });
    return undefined;
  }
  if (pressed) {
    const link = linkAt(x, y);
    if (link) return link;
  }
  const name = REVIEW_TABS[v.tab];
  youId = r.you;
  if (name === 'OVERVIEW') {
    if (pressed) {
      const i = r.stories.slice(0, STORY_N).findIndex((_, k) => inBox(storyRect(k), x, y));
      if (i >= 0) openStory(r, v, r.stories[i]);
    }
    return undefined;
  }
  const step = (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0);
  const wheel = Math.sign(input.mouse.wheel);
  if (name === 'ROOMS') {
    if (pressed) for (let i = 0; i < 9; i++) if (inBox(roomRect(i), x, y)) Object.assign(v, { room: i, scroll: 0 });
    if (step) Object.assign(v, { room: (v.room + step * 3 + 9) % 9, scroll: 0 });
    if (input.hit('KeyQ')) Object.assign(v, { room: (v.room + 8) % 9, scroll: 0 });
    if (input.hit('KeyE')) Object.assign(v, { room: (v.room + 1) % 9, scroll: 0 });
    if (wheel) v.scroll = Math.max(0, Math.min(roomLines(r, r.rooms[v.room]).length - 24, v.scroll + wheel * 2));
    return undefined;
  }
  if (name === 'HOMETOWNS') {
    if (pressed) {
      const st = stateAt(x, y);
      if (st) v.st = st;
    }
    return undefined;
  }
  if (name === 'CLASS' && (input.hit('KeyR') || (pressed && inBox(SORT_BTN, x, y)))) {
    Object.assign(v, { sort: (v.sort + 1) % SORTS.length, sel: 0, top: 0 });
    return undefined;
  }
  const count = rowCount(r, v);
  if (!count) return undefined;
  const shown = name === 'STAFF' ? r.staff.length : LIST_ROWS;
  if (name === 'STAFF') v.hover = staffRowAt(r, x, y);
  const move = step + (x < DETAIL_X || name === 'STAFF' ? wheel : 0);
  if (move) v.sel = Math.max(0, Math.min(count - 1, v.sel + move));
  if (pressed) {
    const listY = name === 'STAFF' ? STAFF_Y + 4 : LIST_Y + 8;
    const i = Math.floor((y - listY + 2) / ROW);
    if (noteHit(x, y, i >= 0 && i < shown && x < (name === 'STAFF' ? VIEW_W : DETAIL_X) && v.top + i < count)) v.sel = v.top + i;
  }
  if (name === 'TRANSFERS') {
    // Section heads aren't rows to sit on.
    const rows = transferRows(r);
    if ('head' in rows[v.sel]) v.sel = Math.min(count - 1, v.sel + (step < 0 ? -1 : 1));
    if ('head' in rows[v.sel]) v.sel = Math.max(1, v.sel - 1);
  }
  if (v.sel < v.top) v.top = v.sel;
  if (v.sel >= v.top + shown) v.top = v.sel - shown + 1;
  return undefined;
}

// ---------------------------------------------------------------- drawing

export function drawReview(g: CanvasRenderingContext2D, s: SeasonState, v: ReviewView): void {
  const r = s.review;
  g.fillStyle = BG;
  g.fillRect(0, 0, VIEW_W, 360);
  if (!r) return;
  youId = r.you;
  const team = teamById(r.team);
  g.fillStyle = team.colors.primary;
  g.fillRect(0, 0, VIEW_W, 30);
  g.fillStyle = team.colors.secondary;
  g.fillRect(0, 28, VIEW_W, 2);
  text(g, `THE NEW-LOOK ${team.school.toUpperCase()}: ${r.year}`, 10, 6, { size: 8 });
  const hs = r.arrivals.filter((a) => a.kind === 'hs').length;
  const tin = r.arrivals.filter((a) => a.kind === 'transfer').length;
  const wo = r.arrivals.filter((a) => a.kind === 'walkon').length;
  const sub = `IN: ${hs} SIGNED, ${tin} TRANSFERS${wo ? `, ${wo} WALK-ONS` : ''}. OUT: ${r.out.length}`;
  const back = `. ${r.season.back}/${r.season.slots} STARTERS BACK`;
  fitCell(g, (sub + back).length <= 64 ? sub + back : sub, 10, 18, 512, { color: '#e6e6e6', size: 8 });
  const hot = inBox(REVIEW_CONTINUE, v.mx, v.my);
  g.fillStyle = hot ? '#2a3a52' : LINE_BG;
  g.fillRect(REVIEW_CONTINUE.x, REVIEW_CONTINUE.y, REVIEW_CONTINUE.w, REVIEW_CONTINUE.h);
  text(g, 'GROWTH >', REVIEW_CONTINUE.x + REVIEW_CONTINUE.w / 2, REVIEW_CONTINUE.y + 4, { align: 'center', color: GOLD, shadow: false });
  const tw = VIEW_W / REVIEW_TABS.length;
  REVIEW_TABS.forEach((t, i) => {
    const on = i === v.tab;
    if (on) {
      g.fillStyle = LINE_BG;
      g.fillRect(i * tw, TAB_Y, tw, TAB_H);
      g.fillStyle = GOLD;
      g.fillRect(i * tw, TAB_Y + TAB_H - 1, tw, 1);
    }
    text(g, t, i * tw + tw / 2, TAB_Y + 3, { align: 'center', color: on ? GOLD : SOFT, shadow: false });
  });
  switch (REVIEW_TABS[v.tab]) {
    case 'OVERVIEW': drawOverview(g, s, r, team, v); break;
    case 'ROOMS': drawRooms(g, s, r, v); break;
    case 'CLASS': drawClass(g, s, r, team, v); break;
    case 'TRANSFERS': drawTransfers(g, s, r, team, v); break;
    case 'STAFF': drawStaff(g, s, r, v); break;
    case 'HOMETOWNS': drawMap(g, s, r, team, v); break;
  }
  const keys: Record<string, string> = {
    OVERVIEW: 'A/D TABS  CLICK A STORY',
    ROOMS: 'A/D TABS  W/S/Q/E A ROOM  WHEEL SCROLLS',
    CLASS: 'A/D TABS  W/S SELECT  R SORT',
    TRANSFERS: 'A/D TABS  W/S SELECT',
    STAFF: 'A/D TABS  HOVER OR W/S A COACH',
    HOMETOWNS: 'A/D TABS  CLICK A STATE',
  };
  drawHint(g, `${keys[REVIEW_TABS[v.tab]]}  NAMES ARE LINKS  SPACE: GROWTH${v.again ? '  ESC: BACK' : ''}`);
}

function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.fillStyle = PANEL;
  g.fillRect(x, y, w, h);
}

function head(g: CanvasRenderingContext2D, s: string, x: number, y: number, color = GOLD): void {
  text(g, s, x, y, { color, shadow: false });
}

/** Lines of text wrapped to the panel, stopping at `maxY`; returns the next y. */
function para(g: CanvasRenderingContext2D, s: string, x: number, y: number, chars: number, color: string, maxY = 332): number {
  for (const l of wrap(s, chars)) {
    if (y > maxY) break;
    text(g, l, x, y, { color, shadow: false });
    y += ROW;
  }
  return y;
}

/** A short horizontal bar: the share filled. */
function bar(g: CanvasRenderingContext2D, x: number, y: number, w: number, f: number, color: string): void {
  g.fillStyle = LINE_BG;
  g.fillRect(x, y, w, 5);
  g.fillStyle = color;
  g.fillRect(x, y, Math.max(1, Math.round(w * Math.max(0, Math.min(1, f)))), 5);
}

const ease = (f: number) => 1 - (1 - Math.max(0, Math.min(1, f))) ** 3;

// ---- OVERVIEW

const STORY_Y = TOP + 58;
const STORY_N = 6;
const CARD_W = 398;
const CARD_H = 36;
const storyRect = (i: number) => ({ x: 6, y: STORY_Y + i * (CARD_H + 3), w: CARD_W, h: CARD_H });
const COL_X = 412;
const COL_W = VIEW_W - COL_X - 6;

/** A story's card opens what it's about: the player's card, or the coach on STAFF. */
function openStory(r: OffseasonReview, v: ReviewView, st: ReviewStory): void {
  const a = st.id ? r.arrivals.find((x) => x.id === st.id) : undefined;
  if (a) {
    const tab = a.kind === 'transfer' ? 'TRANSFERS' : 'CLASS';
    const sel = tab === 'CLASS' ? classRows(r, 0).findIndex((x) => x.id === a.id) : transferRows(r).findIndex((x) => 'in' in x && x.in.id === a.id);
    Object.assign(v, { tab: REVIEW_TABS.indexOf(tab), sort: 0, sel: Math.max(0, sel), top: Math.max(0, sel - 8), scroll: 0 });
    return;
  }
  if (st.id) {
    // A player who was already here (a replacement): his room.
    const room = r.rooms.findIndex((rm) => rm.depth.some((d) => d.id === st.id));
    if (room >= 0) Object.assign(v, { tab: REVIEW_TABS.indexOf('ROOMS'), room, scroll: 0 });
    return;
  }
  const c = st.coach ? r.staff.findIndex((x) => x.id === st.coach) : -1;
  if (c >= 0) Object.assign(v, { tab: REVIEW_TABS.indexOf('STAFF'), sel: c, top: 0 });
}

/** HOW THEY WERE WON: what happened on the trail, counted. Rows with nobody are left out. */
function wonRows(r: OffseasonReview): [string, ReviewArrival[]][] {
  const came = r.arrivals.filter((a) => a.kind !== 'walkon');
  const hs = came.filter((a) => a.kind === 'hs');
  const rows: [string, ReviewArrival[]][] = [
    ['OFFICIAL VISITS', hs.filter((a) => a.visit)],
    ['IN-HOMES BY YOU', hs.filter((a) => a.inHome)],
    ['IN-STATE', hs.filter((a) => a.inState)],
    ['FROM PIPELINES', hs.filter((a) => a.pipe)],
    ['FLIPPED', hs.filter((a) => a.flip)],
    ['FOLLOWED A COACH', came.filter((a) => a.followed)],
    ['PROMISED A START', came.filter((a) => a.promise)],
  ];
  return rows.filter(([, xs]) => xs.length);
}

/** BEAT OUT: the schools that finished second for the arrivals, by count. */
function beatOut(r: OffseasonReview): [string, number][] {
  const n = new Map<string, number>();
  for (const a of r.arrivals) {
    const t = a.flip ?? a.runner;
    if (t && t !== r.team) n.set(t, (n.get(t) ?? 0) + 1);
  }
  return [...n.entries()].sort((a, b) => b[1] - a[1] || abbr(a[0]).localeCompare(abbr(b[0])));
}

const WON_Y = TOP + 46;
const wonRowY = (i: number) => WON_Y + 18 + i * 12;

function drawOverview(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, team: Team, v: ReviewView): void {
  // The strip: the numbers that say what the offseason did.
  const f = ease(v.t / 0.9);
  const [o0, o1] = r.season.ovr;
  const st = r.season.standing;
  const tin = r.arrivals.filter((a) => a.kind === 'transfer').length;
  const pout = portalOut(r).length;
  const cells: [string, string, string][] = [
    ['SIGNING CLASS', r.season.classRank ? `NO. ${r.season.classRank}` : '-', `${r.season.classN} SIGNED`],
    ['TRANSFERS IN', `${tin}`, `${pout} LEFT`],
    ['DEPARTURES', `${r.out.length}`, `${r.out.filter((o) => o.slot).length} STARTERS`],
    ['TEAM OVR', `${Math.round(o0 + (o1 - o0) * f)}`, `WAS ${Math.round(o0)}`],
    ['STANDING', `${Math.round(st[0] + (st[1] - st[0]) * f)}`, `WAS ${Math.round(st[0])}`],
  ];
  const cw = (VIEW_W - 12) / cells.length;
  cells.forEach(([label, big, sub], i) => {
    const x = 6 + i * cw;
    panel(g, x + 1, TOP, cw - 2, 40);
    text(g, label, x + cw / 2, TOP + 4, { align: 'center', color: DIM, shadow: false });
    const col = i === 3 ? (o1 >= o0 ? GREEN : RED) : i === 4 ? (st[1] >= st[0] ? GREEN : RED) : '#ffffff';
    text(g, big, x + cw / 2, TOP + 14, { align: 'center', size: 12, color: col });
    fitCell(g, sub, x + cw / 2, TOP + 29, cw - 6, { align: 'center', color: SOFT, shadow: false });
  });

  // The headlines.
  head(g, 'THE STORIES OF THE OFFSEASON', 8, WON_Y);
  r.stories.slice(0, STORY_N).forEach((st2, i) => {
    const fi = ease((v.t - 0.15 * i) / 0.4);
    if (fi <= 0) return;
    const b = storyRect(i);
    g.save();
    g.globalAlpha = fi;
    storyCard(g, s, r, team, st2, b.x - (1 - fi) * 20, b.y, b.w, inBox(b, v.mx, v.my));
    g.restore();
  });
  if (!r.stories.length) text(g, 'A QUIET OFFSEASON', 8, STORY_Y + 4, { color: DIM, shadow: false });

  // How they were won: things that happened, counted.
  const x = COL_X;
  const w = COL_W;
  const rows = wonRows(r);
  const beat = beatOut(r).slice(0, 6);
  const beatRows = Math.ceil(beat.length / 3);
  const h1 = 18 + Math.max(1, rows.length) * 12 + (beat.length ? 16 + beatRows * 11 : 0) + 2;
  panel(g, x, WON_Y, w, h1);
  head(g, 'HOW THEY WERE WON', x + 6, WON_Y + 4);
  let hover: [string, ReviewArrival[]] | undefined;
  rows.forEach(([label, xs], i) => {
    const y = wonRowY(i);
    const on = v.mx >= x && v.mx < x + w && v.my >= y - 2 && v.my < y + 10;
    if (on) {
      hover = [label, xs];
      g.fillStyle = LINE_BG;
      g.fillRect(x + 2, y - 2, w - 4, 12);
    }
    text(g, label, x + 6, y, { color: '#e6e6e6', shadow: false });
    text(g, `${xs.length}`, x + w - 6, y, { align: 'right', color: GOLD, shadow: false });
  });
  if (!rows.length) text(g, 'NO ARRIVALS', x + 6, wonRowY(0), { color: DIM, shadow: false });
  if (beat.length) {
    const by = wonRowY(Math.max(1, rows.length)) + 4;
    head(g, 'BEAT OUT', x + 6, by);
    beat.forEach(([t, n], i) => {
      const bx = x + 6 + (i % 3) * 72;
      const yy = by + 13 + Math.floor(i / 3) * 11;
      linkText(g, abbr(t), bx, yy, { color: '#e6e6e6', shadow: false }, teamLink(t));
      text(g, `${n}`, bx + abbr(t).length * 8 + 6, yy, { color: GOLD, shadow: false });
    });
  }

  // Last season, the year that sold this class.
  const y1 = WON_Y + h1 + 6;
  panel(g, x, y1, w, 340 - y1);
  head(g, 'LAST SEASON', x + 6, y1 + 4);
  const chars = Math.floor((w - 12) / 8);
  let yy = y1 + 18;
  yy = para(g, `${r.season.w}-${r.season.l}${r.season.ap ? `, AP NO. ${r.season.ap}` : ', UNRANKED'}`, x + 6, yy, chars, '#ffffff');
  if (r.season.bowl) yy = para(g, r.season.bowl, x + 6, yy, chars, SOFT);
  para(g, `STANDING ${Math.round(st[0])} > ${Math.round(st[1])}`, x + 6, yy, chars, st[1] >= st[0] ? GREEN : RED);

  if (hover) {
    const names = hover[1].slice(0, 8).map((a) => `${a.pos} ${short(a.name)}`);
    drawTooltip(g, v.mx, v.my, { title: hover[0], body: names.join('\n') + (hover[1].length > 8 ? `\n${hover[1].length - 8} MORE` : '') }, 190);
  }
}

/** One headline: his sprite (or a badge), the title, one line. */
function storyCard(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, team: Team, st: ReviewStory, x: number, y: number, w: number, hot: boolean): void {
  panel(g, x, y, w, CARD_H);
  if (hot) {
    g.fillStyle = '#18202c';
    g.fillRect(x, y, w, CARD_H);
  }
  const color = st.kind === 'replace' ? ORANGE : st.kind === 'win' || st.kind === 'recruiter' ? GOLD : GREEN;
  g.fillStyle = color;
  g.fillRect(x, y, 2, CARD_H);
  const a = st.id ? r.arrivals.find((x2) => x2.id === st.id) : undefined;
  const skin = a?.skin ?? (st.id ? skinOf(s, st.id) : undefined);
  if (skin) hero(g, team, skin, x + 20, y + 34, 1.4, 'stand', 1);
  else {
    g.fillStyle = team.colors.primary;
    g.fillRect(x + 8, y + 7, 24, 24);
    const badge = st.kind === 'scheme' || st.kind === 'coach' ? (r.staff.find((c) => c.id === st.coach)?.role ?? '').slice(0, 2) : st.kind === 'pipeline' ? st.title.slice(4, 6) : st.kind === 'win' ? 'W' : st.kind === 'recruiter' ? '*' : '+';
    text(g, badge, x + 20, y + 15, { align: 'center', color: '#ffffff' });
  }
  const chars = Math.floor((w - 48) / 8);
  fitCell(g, st.title, x + 40, y + 7, (chars) * 8, { color, shadow: false });
  // A review saved by the first build has `lines`.
  const ln = st.line ?? (st as { lines?: string[] }).lines?.[0] ?? '';
  fitCell(g, ln, x + 40, y + 20, (chars) * 8, { color: '#e6e6e6', shadow: false });
  if (hot) text(g, '>', x + w - 8, y + 14, { color: DIM, shadow: false });
}

/** The user's players now, by id (memoized per state; render only): skins for sprites, ratings for the card. */
let squadMemo: { s: SeasonState; m: Map<string, Athlete> } | undefined;
function athleteOf(s: SeasonState, id: string): Athlete | undefined {
  if (squadMemo?.s !== s) squadMemo = { s, m: new Map(squadFor(s, s.config.userTeamId).athletes.map((a) => [a.id, a])) };
  return squadMemo.m.get(id);
}
const skinOf = (s: SeasonState, id: string): string | undefined => athleteOf(s, id)?.skin;

// ---- ROOMS

const GRID_X = 6;
const GRID_Y = TOP;
const TILE_W = 132;
const TILE_H = 96;

function roomRect(i: number): { x: number; y: number; w: number; h: number } {
  return { x: GRID_X + (i % 3) * (TILE_W + 4), y: GRID_Y + Math.floor(i / 3) * (TILE_H + 3), w: TILE_W, h: TILE_H };
}

function drawRooms(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, v: ReviewView): void {
  r.rooms.forEach((room, i) => {
    const b = roomRect(i);
    const on = i === v.room;
    g.fillStyle = on ? '#1c2636' : inBox(b, v.mx, v.my) ? '#18202c' : PANEL;
    g.fillRect(b.x, b.y, b.w, b.h);
    if (on) {
      g.strokeStyle = GOLD;
      g.lineWidth = 1;
      g.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    }
    const nc = NEED_COLOR[room.need];
    text(g, room.g, b.x + 6, b.y + 5, { color: '#ffffff' });
    g.fillStyle = nc;
    const nw = room.need.length * 8 + 6;
    g.fillRect(b.x + b.w - nw - 4, b.y + 3, nw, 11);
    text(g, room.need, b.x + b.w - nw - 1, b.y + 5, { color: '#0d1117', shadow: false });
    // Starters' overall: before, then now (before growth).
    const d = room.after - room.before;
    text(g, `${Math.round(room.before)}`, b.x + 6, b.y + 19, { color: SOFT, shadow: false });
    text(g, '>', b.x + 30, b.y + 19, { color: DIM, shadow: false });
    text(g, `${Math.round(room.after)}`, b.x + 44, b.y + 19, { color: ovrColor(room.after) });
    text(g, `${d >= 0 ? '+' : ''}${d.toFixed(1)}`, b.x + b.w - 6, b.y + 19, { align: 'right', color: d >= 0.05 ? GREEN : d <= -0.05 ? RED : SOFT, shadow: false });
    const lines: [string, string, string][] = [];
    const added = room.added.map((id) => r.arrivals.find((a) => a.id === id)).filter((a): a is ReviewArrival => !!a).sort((a, b) => b.ovr - a.ovr);
    const two = (list: { name: string; ovr: number }[], sign: string, c: string, dim: string) => {
      if (list[0]) lines.push([`${sign}${nameFit(g, last(list[0].name), b.w - 40)}`, `${list[0].ovr}`, c]);
      if (list.length === 2) lines.push([`${sign}${nameFit(g, last(list[1].name), b.w - 40)}`, `${list[1].ovr}`, c]);
      else if (list.length > 2) lines.push([`${sign}${list.length - 1} MORE`, '', dim]);
    };
    two(room.lost, '-', RED, '#a85050');
    two(added, '+', GREEN, '#4f9a62');
    if (!lines.length) lines.push(['NO CHANGES', '', DIM]);
    lines.slice(0, 4).forEach(([t, n, c], j) => {
      const yy = b.y + 33 + j * 11;
      if (n) text(g, n, b.x + b.w - 6, yy, { align: 'right', color: c, shadow: false });
      fitCell(g, t, b.x + 6, yy, b.w - 12 - (n ? n.length * 8 + 6 : 0), { color: c, shadow: false });
    });
    const fresh = room.fresh[0];
    if (fresh) fitCell(g, `${fresh.slot} ${nameFit(g, last(fresh.name), b.w - 12 - (fresh.slot.length + 1) * 8)}`, b.x + 6, b.y + b.h - 12, b.w - 12, { color: GOLD, shadow: false });
  });

  // The room's detail.
  const room = r.rooms[v.room];
  const x = DETAIL_X;
  panel(g, x, TOP, DETAIL_W, 340 - TOP);
  text(g, `THE ${room.g} ROOM`, x + 6, TOP + 4, { color: GOLD, shadow: false });
  text(g, room.need, x + DETAIL_W - 6, TOP + 4, { align: 'right', color: NEED_COLOR[room.need], shadow: false });
  const lines = roomLines(r, room);
  const shown = lines.slice(v.scroll, v.scroll + 24);
  shown.forEach((l, i) => {
    const yy = TOP + 18 + i * ROW;
    let lx = x + 6 + (l.indent ?? 0);
    if (l.pre) {
      text(g, l.pre, lx, yy, { color: l.c, shadow: false });
      lx += (l.pre.length + 1) * 8;
    }
    const w = x + DETAIL_W - 6 - lx - (l.r ? l.r.length * 8 + 8 : 0);
    const t = l.pre ? nameFit(g, l.t, w) : l.t;
    linkCell(g, t, lx, yy, w, { color: l.c, shadow: false }, l.link);
    if (l.r) text(g, l.r, x + DETAIL_W - 6, yy, { align: 'right', color: l.rc ?? SOFT, shadow: false });
  });
  if (lines.length > 24) text(g, `${v.scroll + 1}-${Math.min(lines.length, v.scroll + 24)}/${lines.length}`, x + DETAIL_W - 6, 334, { align: 'right', color: DIM, shadow: false, size: 6 });
  void s;
}

/** A detail line; with `pre` (a position) `t` is a name, fitted rather than wrapped. */
interface DLine { t: string; c: string; r?: string; rc?: string; link?: Link; indent?: number; pre?: string }

function roomLines(r: OffseasonReview, room: ReviewRoom): DLine[] {
  const raw: DLine[] = [];
  const out = { push: (...ls: DLine[]) => raw.push(...ls) };
  roomLines0(r, room, out);
  // Long lines wrap under themselves.
  return raw.flatMap((l) => {
    const n = 27 - Math.round((l.indent ?? 0) / 8) - (l.r ? 4 : 0);
    if (l.pre || l.t.length <= n) return [l];
    return wrap(l.t, n).map((t, i) => (i ? { t, c: l.c, indent: (l.indent ?? 0) + 8 } : { ...l, t }));
  });
}

function roomLines0(r: OffseasonReview, room: ReviewRoom, out: { push: (...ls: DLine[]) => void }): void {
  const d = room.after - room.before;
  out.push({ t: `STARTERS ${room.before} > ${room.after}`, c: '#e6e6e6', r: `${d >= 0 ? '+' : ''}${d.toFixed(1)}`, rc: d >= 0 ? GREEN : RED });
  if (room.fresh.length) {
    out.push({ t: '', c: DIM }, { t: 'NEW STARTERS', c: GOLD });
    for (const f of room.fresh) {
      out.push({ pre: f.slot, t: short(f.name), c: '#ffffff', link: playerLink(r.team, f.id) });
      out.push({ t: f.who, c: GREEN, indent: 8 });
      if (f.wasName) out.push({ t: `FOR ${short(f.wasName)}: ${f.why}`, c: SOFT, indent: 8 });
    }
  }
  out.push({ t: '', c: DIM }, { t: `LOST ${room.lost.length}`, c: RED });
  for (const l of room.lost) {
    out.push({ pre: l.pos, t: short(l.name), c: l.slot ? '#ffffff' : SOFT, r: `${l.ovr}`, rc: ovrColor(l.ovr) });
    out.push({ t: l.why, c: SOFT, indent: 8, ...(l.to ? { link: teamLink(l.to) } : {}) });
  }
  const added = room.added.map((id) => r.arrivals.find((a) => a.id === id)).filter((a): a is ReviewArrival => !!a);
  out.push({ t: '', c: DIM }, { t: `ADDED ${added.length}`, c: GREEN });
  for (const a of added.sort((p, q) => q.ovr - p.ovr)) {
    out.push({ pre: a.pos, t: short(a.name), c: '#ffffff', r: `${a.ovr}`, rc: ovrColor(a.ovr), link: playerLink(r.team, a.id) });
    out.push({ t: a.kind === 'transfer' ? `TRANSFER FROM ${abbr(a.from!)}, ${a.depth}` : a.kind === 'walkon' ? `WALK-ON, ${a.depth}` : `${a.stars}-STAR FRESHMAN, ${a.depth}`, c: SOFT, indent: 8 });
  }
  out.push({ t: '', c: DIM }, { t: 'DEPTH NOW', c: GOLD });
  for (const p of room.depth) out.push({ pre: p.pos, t: short(p.name), c: added.some((a) => a.id === p.id) ? GREEN : '#cfd6df', r: `${p.ovr}`, rc: ovrColor(p.ovr), link: playerLink(r.team, p.id) });
}

// ---- CLASS and TRANSFERS: a table and the selected player's card

const SORT_BTN = { x: DETAIL_X - 132, y: TOP + 1, w: 126, h: 11 };

function drawClass(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, team: Team, v: ReviewView): void {
  const rows = classRows(r, v.sort);
  head(g, `THE CLASS: ${rows.filter((a) => a.kind === 'hs').length} SIGNEES`, 8, TOP + 2);
  const hot = inBox(SORT_BTN, v.mx, v.my);
  g.fillStyle = hot ? '#2a3a52' : LINE_BG;
  g.fillRect(SORT_BTN.x, SORT_BTN.y, SORT_BTN.w, SORT_BTN.h);
  text(g, `SORT: ${SORTS[v.sort]} (R)`, SORT_BTN.x + SORT_BTN.w / 2, SORT_BTN.y + 2, { align: 'center', color: GOLD, shadow: false });
  const cols = { st: 8, pos: 30, name: 64, home: 186, rank: 214, ovr: 254, rec: 282, dep: 370 };
  const labels = { st: '*', pos: 'POS', name: 'NAME', home: 'ST', rank: 'RANK', ovr: 'OVR', rec: 'RECRUITER', dep: 'SPOT' };
  for (const [k, x] of Object.entries(cols)) text(g, labels[k as keyof typeof labels], x, LIST_Y - 2, { color: DIM, shadow: false, size: 6 });
  rows.slice(v.top, v.top + LIST_ROWS).forEach((a, i) => {
    const y = LIST_Y + 8 + i * ROW;
    rowBg(g, v, v.top + i, y);
    text(g, a.kind === 'walkon' ? 'WO' : `${a.stars}`, cols.st, y, { color: a.stars >= 4 ? GOLD : SOFT, shadow: false });
    text(g, a.pos, cols.pos, y, { color: SOFT, shadow: false });
    linkCell(g, nameFit(g, short(a.name), cols.home - cols.name - 8), cols.name, y, cols.home - cols.name - 8, { color: '#ffffff', shadow: false }, playerLink(r.team, a.id));
    text(g, a.st, cols.home, y, { color: a.pipe ? GOLD : SOFT, shadow: false });
    text(g, a.rank && a.kind === 'hs' ? `${a.rank}` : '-', cols.rank, y, { color: SOFT, shadow: false });
    text(g, `${a.ovr}`, cols.ovr, y, { color: ovrColor(a.ovr), shadow: false });
    fitCell(g, a.recruiter ? a.recruiter.id === r.you ? 'YOU' : tight(g, coachLabel(a.recruiter.id), 80, `${a.recruiter.role} COACH`) : '-', cols.rec, y, 80, { color: a.recruiter && a.recruiter.what.includes('LEFT') ? DIM : '#cfd6df', shadow: false });
    text(g, a.depth, cols.dep, y, { color: a.slot ? GREEN : SOFT, shadow: false });
  });
  if (!rows.length) text(g, 'NO SIGNEES THIS YEAR', 200, 120, { align: 'center', color: SOFT });
  const a = rows[v.sel];
  if (a) arrivalCard(g, s, r, team, a);
}

function rowBg(g: CanvasRenderingContext2D, v: ReviewView, i: number, y: number): void {
  if (i === v.sel) {
    g.fillStyle = LINE_BG;
    g.fillRect(4, y - 2, DETAIL_X - 8, ROW);
  } else if (v.mx < DETAIL_X && v.my >= y - 2 && v.my < y - 2 + ROW) {
    g.fillStyle = '#151c27';
    g.fillRect(4, y - 2, DETAIL_X - 8, ROW);
  }
}

function drawTransfers(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, team: Team, v: ReviewView): void {
  const rows = transferRows(r);
  const cols = { pos: 8, name: 40, from: 200, ovr: 256, dep: 290 };
  head(g, 'THE PORTAL', 8, TOP + 2);
  rows.slice(v.top, v.top + LIST_ROWS).forEach((row, i) => {
    const y = LIST_Y + 8 + i * ROW;
    if ('head' in row) {
      const isIn = row.head.startsWith('IN');
      text(g, row.head, 8, y, { color: isIn ? GREEN : RED, shadow: false });
      if (row.head.includes('NONE')) return;
      const labels = { pos: '', name: '', from: isIn ? 'FROM' : 'TO', ovr: 'OVR', dep: isIn ? 'SPOT' : 'WAS' };
      for (const [k, x] of Object.entries(labels)) if (x) text(g, x, cols[k as keyof typeof cols], y + 1, { color: DIM, shadow: false, size: 6 });
      return;
    }
    rowBg(g, v, v.top + i, y);
    if ('in' in row) {
      const a = row.in;
      text(g, a.pos, cols.pos, y, { color: SOFT, shadow: false });
      linkCell(g, nameFit(g, short(a.name), cols.from - cols.name - 8), cols.name, y, cols.from - cols.name - 8, { color: '#ffffff', shadow: false }, playerLink(r.team, a.id));
      linkText(g, abbr(a.from!), cols.from, y, { color: SOFT, shadow: false }, teamLink(a.from!));
      text(g, `${a.ovr}`, cols.ovr, y, { color: ovrColor(a.ovr), shadow: false });
      text(g, a.depth, cols.dep, y, { color: a.slot ? GREEN : SOFT, shadow: false });
    } else {
      const o = row.out;
      text(g, o.pos, cols.pos, y, { color: DIM, shadow: false });
      fitCell(g, nameFit(g, short(o.name), cols.from - cols.name - 8), cols.name, y, cols.from - cols.name - 8, { color: o.slot ? '#cfd6df' : SOFT, shadow: false });
      if (o.to) linkText(g, abbr(o.to), cols.from, y, { color: RED, shadow: false }, teamLink(o.to));
      else text(g, 'NONE', cols.from, y, { color: DIM, shadow: false });
      text(g, `${o.ovr}`, cols.ovr, y, { color: ovrColor(o.ovr), shadow: false });
      text(g, o.slot ? `${o.slot} STARTER` : 'BACKUP', cols.dep, y, { color: o.slot ? ORANGE : DIM, shadow: false });
    }
  });
  const sel = rows[v.sel];
  if (sel && 'in' in sel) arrivalCard(g, s, r, team, sel.in);
  else if (sel && 'out' in sel) lossCard(g, r, sel.out);
  else panel(g, DETAIL_X, TOP, DETAIL_W, 340 - TOP);
}

function lossCard(g: CanvasRenderingContext2D, r: OffseasonReview, o: ReviewLoss): void {
  const x = DETAIL_X;
  panel(g, x, TOP, DETAIL_W, 340 - TOP);
  fitCell(g, `${o.pos} ${nameFit(g, short(o.name), DETAIL_W - 16 - (o.pos.length + 1) * 8)}`, x + 8, TOP + 8, DETAIL_W - 16, { color: '#ffffff' });
  text(g, `${o.ovr} OVR${o.slot ? `, STARTED AT ${o.slot}` : ''}`, x + 8, TOP + 22, { color: SOFT, shadow: false });
  let y = TOP + 40;
  if (o.to) {
    text(g, 'TRANSFERRED TO', x + 8, y, { color: RED, shadow: false });
    linkCell(g, teamById(o.to).school.toUpperCase(), x + 8, y + 12, 208, { color: '#ffffff', shadow: false }, teamLink(o.to));
    y += 28;
  } else y = para(g, o.why, x + 8, y, 26, RED) + 6;
  const room = r.rooms.find((rm) => rm.lost.some((l) => l.id === o.id));
  const f = room?.fresh.find((x2) => x2.was === o.id);
  if (f) {
    text(g, 'HIS SPOT NOW', x + 8, y, { color: GOLD, shadow: false });
    linkCell(g, nameFit(g, short(f.name), DETAIL_W - 16), x + 8, y + 12, DETAIL_W - 16, { color: '#ffffff', shadow: false }, playerLink(r.team, f.id));
    para(g, f.who, x + 8, y + 24, 26, GREEN);
  }
}

/** HOW WE GOT HIM: the things that happened in his recruitment, one short line each. */
function howLines(r: OffseasonReview, a: ReviewArrival): [string, string][] {
  const out: [string, string][] = [];
  if (a.kind === 'transfer') out.push([a.round ? `PORTAL ROUND ${a.round}` : 'SIGNED BEFORE THE ROUNDS', SOFT]);
  else if (a.kind === 'hs') out.push([a.week !== undefined ? `COMMITTED IN WEEK ${a.week}` : 'SIGNED ON SIGNING DAY', SOFT]);
  if (a.followed) out.push([`FOLLOWED ${a.followed.role} ${coachLabel(a.followed.id)}`, GREEN]);
  if (a.visit) out.push([`VISIT: ${a.visit.text}`, a.visit.won ? '#e6e6e6' : SOFT]);
  if (a.inHome) out.push(['IN-HOME VISIT: YOU', '#e6e6e6']);
  if (a.pipe) out.push([a.pipe.kind === 'coach' && a.pipe.id ? `${coachLabel(a.pipe.id)}'S PIPELINE` : `PIPELINE STATE: ${a.st}`, GOLD]);
  if (a.promise) out.push([a.promise, ORANGE]);
  if (a.flip) out.push([`FLIPPED FROM ${abbr(a.flip)}`, ORANGE]);
  else if (a.runner && a.runner !== r.team) out.push([`BEAT OUT ${teamById(a.runner).school.toUpperCase()}`, '#cfd6df']);
  return out;
}

/** The arrival's card: who he is, what he brings, how he was won, who landed him. */
function arrivalCard(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, team: Team, a: ReviewArrival): void {
  const x = DETAIL_X;
  const w = DETAIL_W;
  panel(g, x, TOP, w, 340 - TOP);
  g.fillStyle = team.colors.primary;
  g.fillRect(x, TOP, w, 46);
  hero(g, team, a.skin, x + 22, TOP + 44, 1.8, 'stand', 1);
  const full = `#${a.num} ${a.name}`;
  linkCell(g, full.length <= 16 ? full : `#${a.num} ${nameFit(g, short(a.name), 128 - (`${a.num}`.length + 2) * 6)}`, x + 44, TOP + 5, 128, { color: '#ffffff' }, playerLink(r.team, a.id));
  text(g, `${a.pos}  ${a.kind === 'transfer' ? a.cls : a.kind === 'walkon' ? 'WALK-ON' : 'FRESHMAN'}`, x + 44, TOP + 17, { color: '#e6e6e6', shadow: false });
  if (a.kind !== 'walkon') starPips(g, a.stars, x + 44, TOP + 30);
  g.fillStyle = '#0d1117';
  g.fillRect(x + w - 42, TOP + 6, 36, 34);
  text(g, `${a.ovr}`, x + w - 24, TOP + 10, { align: 'center', size: 12, color: ovrColor(a.ovr) });
  text(g, `POT ${a.pot}`, x + w - 24, TOP + 28, { align: 'center', color: SOFT, shadow: false, size: 6 });
  let y = TOP + 52;
  const chars = Math.floor((w - 14) / 8);
  const line = (t: string, c = SOFT) => {
    y = para(g, t, x + 7, y, chars, c, 334);
  };
  if (a.kind === 'hs' && a.rank) line(`NO. ${a.rank} OVERALL, NO. ${a.posRank} ${a.pos}`, '#e6e6e6');
  if (a.kind === 'transfer') {
    g.fillStyle = teamById(a.from!).colors.primary;
    g.fillRect(x + 7, y + 1, 6, 6);
    linkCell(g, `FROM ${teamById(a.from!).school.toUpperCase()}`, x + 17, y, (chars - 2) * 8, { color: '#e6e6e6', shadow: false }, teamLink(a.from!));
    y += ROW;
  }
  line(`${a.city}, ${a.st}`, SOFT);
  line(`${a.slot ? `STARTS AT ${a.slot}` : `DEPTH: ${a.depth}`}. ${DEV_LABEL[a.dev as DevTrait].toUpperCase()} DEV`, a.slot ? GREEN : SOFT);
  // What he brings: the ratings his position weighs most, before the offseason's work.
  const rt = a.rt ?? [];
  rt.forEach(([k, val], i) => {
    const cx = x + 7 + (i % 3) * Math.floor((w - 14) / 3);
    const cy = y + 2 + Math.floor(i / 3) * 11;
    text(g, k.toUpperCase(), cx, cy, { color: DIM, shadow: false });
    text(g, `${val}`, cx + 30, cy, { color: ovrColor(val), shadow: false });
  });
  y += rt.length ? 28 : 2;
  const how = howLines(r, a);
  if (how.length) {
    text(g, 'HOW WE GOT HIM', x + 7, y, { color: GOLD, shadow: false });
    y += 12;
    for (const [t, c] of how) line(t, c);
    y += 3;
  }
  const who = [...(a.recruiter ? [a.recruiter] : []), ...a.credits];
  if (who.length && y < 318) {
    text(g, a.kind === 'transfer' ? 'WHO GOT HIM' : 'WHO RECRUITED HIM', x + 7, y, { color: GOLD, shadow: false });
    y += 12;
    for (const c of who) {
      if (y > 326) break;
      const nm = c.id === r.you ? 'YOU' : `${c.role} ${coachLabel(c.id)}`;
      linkCell(g, nm, x + 7, y, (chars) * 8, { color: '#ffffff', shadow: false }, coachLink(r.team, c.id));
      // What he did, beside the name when it fits, else under it.
      const tag = c.what;
      if (nm.length + 1 + tag.length <= chars) text(g, tag, x + w - 7, y, { align: 'right', color: c.what.includes('LEFT') ? DIM : SOFT, shadow: false });
      else if (y <= 314) {
        y += ROW;
        fitCell(g, tag, x + 15, y, (chars - 1) * 8, { color: c.what.includes('LEFT') ? DIM : SOFT, shadow: false });
      }
      y += ROW;
    }
  }
  if (a.kind === 'walkon' && !how.length) line('A PREFERRED WALK-ON. HE EARNS HIS WAY.');
  void s;
}

// ---- STAFF

const STAFF_Y = TOP + 24;

/** The staff row under the mouse. */
function staffRowAt(r: OffseasonReview, x: number, y: number): number | undefined {
  const i = Math.floor((y - STAFF_Y - 2) / ROW);
  return x >= 4 && x < VIEW_W - 4 && i >= 0 && i < r.staff.length ? i : undefined;
}

function drawStaff(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, v: ReviewView): void {
  const changed = r.staff.filter((c) => c.hired).length;
  head(g, changed ? `${changed} NEW ON YOUR STAFF, ${r.left.length} LEFT` : 'YOUR STAFF STAYED TOGETHER', 8, TOP + 2);
  const cols = { role: 8, name: 44, st: 160, sg: 470 };
  const labels = { role: 'ROLE', name: 'COACH', st: 'THIS OFFSEASON', sg: 'SIGNED' };
  for (const [k, x] of Object.entries(cols)) text(g, labels[k as keyof typeof labels], x, STAFF_Y - 6, { color: DIM, shadow: false, size: 6 });
  const shown = v.hover ?? v.sel;
  r.staff.forEach((c, i) => {
    const y = STAFF_Y + 4 + i * ROW;
    if (i === v.sel || i === v.hover) {
      g.fillStyle = i === v.sel ? LINE_BG : '#151c27';
      g.fillRect(4, y - 2, VIEW_W - 8, ROW);
    }
    text(g, c.role, cols.role, y, { color: SOFT, shadow: false });
    if (c.id === r.you) text(g, 'YOU', cols.name, y, { color: GOLD, shadow: false });
    else linkCell(g, nameFit(g, short(c.name), cols.st - cols.name - 8), cols.name, y, cols.st - cols.name - 8, { color: '#ffffff', shadow: false }, coachLink(r.team, c.id));
    fitCell(g, c.hired ? `NEW: FROM ${c.hired}` : 'BACK', cols.st, y, 296, { color: c.hired ? GREEN : DIM, shadow: false });
    text(g, c.signees.length ? `${c.signees.length}` : '-', cols.sg, y, { color: '#cfd6df', shadow: false });
  });

  // The recruiting board, and the coach's detail.
  const y0 = STAFF_Y + 4 + r.staff.length * ROW + 8;
  const w0 = 300;
  panel(g, 6, y0, w0, 340 - y0);
  head(g, 'THE RECRUITING BOARD', 12, y0 + 4);
  const board = [...r.staff].filter((c) => c.pts).sort((a, b) => b.pts - a.pts);
  const max = board[0]?.pts ?? 1;
  board.slice(0, Math.floor((340 - y0 - 18) / 14)).forEach((c, i) => {
    const y = y0 + 17 + i * 14;
    text(g, `${c.role}`, 12, y, { color: SOFT, shadow: false });
    fitCell(g, c.id === r.you ? 'YOU' : nameFit(g, c.name, 108), 44, y, 108, { color: '#ffffff', shadow: false });
    bar(g, 160, y + 1, 70, c.pts / max, i === 0 ? GOLD : GREEN);
    text(g, `${c.signees.length} SIGNED`, w0, y, { align: 'right', color: SOFT, shadow: false });
  });
  if (!board.length) text(g, 'NO SIGNEES CREDITED', 12, y0 + 20, { color: DIM, shadow: false });

  const x1 = 6 + w0 + 6;
  const w1 = VIEW_W - x1 - 6;
  panel(g, x1, y0, w1, 340 - y0);
  const c = r.staff[shown ?? 0];
  if (!c) return;
  const chars = Math.floor((w1 - 12) / 8);
  fitCell(g, c.id === r.you ? 'YOU' : `${c.role} ${c.name}`, x1 + 6, y0 + 4, chars * 8, { color: GOLD, shadow: false });
  let y = y0 + 17;
  const sect = (title: string, ids: string[], tag?: (a: ReviewArrival) => string) => {
    const list = ids.map((id) => r.arrivals.find((a) => a.id === id)).filter((a): a is ReviewArrival => !!a);
    if (!list.length || y > 318) return;
    text(g, title, x1 + 6, y, { color: SOFT, shadow: false, size: 6 });
    y += 9;
    for (const a of list) {
      if (y > 326) break;
      const tw = tag ? tag(a).length * 8 + 8 : 0;
      const nw = w1 - 12 - tw - (a.pos.length + 1) * 8;
      text(g, a.pos, x1 + 6, y, { color: '#ffffff', shadow: false });
      linkCell(g, nameFit(g, short(a.name), nw), x1 + 6 + (a.pos.length + 1) * 8, y, nw, { color: '#ffffff', shadow: false }, playerLink(r.team, a.id));
      if (tag) text(g, tag(a), x1 + w1 - 6, y, { align: 'right', color: SOFT, shadow: false });
      y += ROW;
    }
    y += 2;
  };
  if (c.replaced) {
    text(g, 'REPLACED', x1 + 6, y, { color: SOFT, shadow: false, size: 6 });
    linkCell(g, nameFit(g, short(coachLabel(c.replaced)), w1 - 76), x1 + 70, y - 1, w1 - 76, { color: '#cfd6df', shadow: false }, coachLink(r.team, c.replaced));
    y += 13;
  }
  const star = (a: ReviewArrival) => (a.kind === 'transfer' ? 'TRANSFER' : `${a.stars}-STAR`);
  sect('FOLLOWED HIM', c.followed, star);
  if (c.role === 'OC' || c.role === 'DC') sect('CAME FOR HIS SCHEME', c.boughtIn.filter((id) => !c.followed.includes(id)), star);
  sect('RECRUITED', c.signees.filter((id) => !c.followed.includes(id)), star);
  const listed = new Set([...c.signees, ...c.followed, ...(c.role === 'OC' || c.role === 'DC' ? c.boughtIn : [])]);
  const helped = r.arrivals.filter((a) => a.credits.some((x2) => x2.id === c.id) && !listed.has(a.id)).map((a) => a.id);
  sect('HELPED ON', helped, star);
  if (y === y0 + 17) para(g, c.hired ? 'HIS FIRST FULL CYCLE COMES NEXT YEAR' : 'NO ARRIVALS CREDITED TO HIM', x1 + 6, y, chars, DIM, 334);
  void s;
}

// ---- HOMETOWNS: a tile map of the states

/** Each state's tile: column, row. */
const TILES: Record<string, [number, number]> = {
  AK: [0, 0], ME: [11, 0], WI: [6, 1], VT: [10, 1], NH: [11, 1],
  WA: [1, 2], ID: [2, 2], MT: [3, 2], ND: [4, 2], MN: [5, 2], IL: [6, 2], MI: [7, 2], NY: [9, 2], MA: [10, 2],
  OR: [1, 3], NV: [2, 3], WY: [3, 3], SD: [4, 3], IA: [5, 3], IN: [6, 3], OH: [7, 3], PA: [8, 3], NJ: [9, 3], CT: [10, 3], RI: [11, 3],
  CA: [1, 4], UT: [2, 4], CO: [3, 4], NE: [4, 4], MO: [5, 4], KY: [6, 4], WV: [7, 4], VA: [8, 4], MD: [9, 4], DE: [10, 4],
  AZ: [2, 5], NM: [3, 5], KS: [4, 5], AR: [5, 5], TN: [6, 5], NC: [7, 5], SC: [8, 5], DC: [9, 5],
  OK: [4, 6], LA: [5, 6], MS: [6, 6], AL: [7, 6], GA: [8, 6],
  HI: [0, 7], TX: [4, 7], FL: [9, 7],
};
const MAP_X = 8;
const MAP_Y = TOP + 16;
const TW = 31;
const TH = 31;

const stateAt = tracked(stateAt0);
function stateAt0(x: number, y: number): string | undefined {
  const c = Math.floor((x - MAP_X) / (TW + 2));
  const rr = Math.floor((y - MAP_Y) / (TH + 2));
  return Object.entries(TILES).find(([, [tc, tr]]) => tc === c && tr === rr)?.[0];
}

function drawMap(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, team: Team, v: ReviewView): void {
  const hs = r.arrivals.filter((a) => a.kind === 'hs');
  const states = new Set(Object.keys(r.states));
  head(g, `WHERE THE CLASS IS FROM: ${new Set(hs.map((a) => a.st)).size} STATES`, 8, TOP + 2);
  const max = Math.max(1, ...Object.values(r.states).map((x) => x.n));
  const hover = stateAt(v.mx, v.my);
  const home = team.colors.primary;
  for (const [st, [c, rr]] of Object.entries(TILES)) {
    const x = MAP_X + c * (TW + 2);
    const y = MAP_Y + rr * (TH + 2);
    const info = r.states[st];
    const n = info?.n ?? 0;
    g.fillStyle = n ? home : '#1a2230';
    g.globalAlpha = n ? 0.35 + 0.65 * (n / max) : 1;
    g.fillRect(x, y, TW, TH);
    g.globalAlpha = 1;
    const pipe = info ? Math.max(info.pipe[0], info.pipe[1]) : 0;
    if (pipe >= 0.2 || info?.coach) {
      g.strokeStyle = GOLD;
      g.lineWidth = pipe >= 0.4 || info?.coach ? 2 : 1;
      g.strokeRect(x + 1, y + 1, TW - 2, TH - 2);
    }
    if (st === TEAM_STATE[r.team]) {
      g.fillStyle = '#ffffff';
      g.fillRect(x + 3, y + TH - 5, TW - 6, 2);
    }
    if (st === v.st || st === hover) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1;
      g.strokeRect(x + 0.5, y + 0.5, TW - 1, TH - 1);
    }
    text(g, st, x + TW / 2, y + 5, { align: 'center', color: n ? '#ffffff' : DIM, shadow: false, size: 6 });
    if (n) text(g, `${n}`, x + TW / 2, y + 13, { align: 'center', color: '#ffffff' });
    // The chair of the coach who works it (his name is on the right when the state is picked).
    const chair = info?.coach ? (info.coach === r.you ? 'YOU' : [...r.staff, ...r.left].find((c) => c.id === info.coach)?.role) : undefined;
    if (chair) fitCell(g, chair, x + TW / 2, y + 22, TW - 4, { align: 'center', color: GOLD, shadow: false, size: 6 });
  }
  // Legend.
  const ly = MAP_Y + 8 * (TH + 2) + 4;
  g.strokeStyle = GOLD;
  g.lineWidth = 2;
  g.strokeRect(MAP_X + 1, ly + 1, 10, 8);
  text(g, 'PIPELINE (AND THE COACH WHO WORKS IT)', MAP_X + 18, ly + 2, { color: SOFT, shadow: false, size: 6 });
  g.fillStyle = '#ffffff';
  g.fillRect(MAP_X + 260, ly + 5, 12, 2);
  text(g, 'HOME STATE', MAP_X + 278, ly + 2, { color: SOFT, shadow: false, size: 6 });

  // The side list: the state picked (or under the mouse), else the top states.
  const x = DETAIL_X;
  panel(g, x, TOP, DETAIL_W, 340 - TOP);
  const pick = hover && states.has(hover) ? hover : v.st;
  const chars = Math.floor((DETAIL_W - 14) / 8);
  if (pick) {
    const info = r.states[pick];
    text(g, `${pick}: ${info?.n ?? 0} SIGNEE${info?.n === 1 ? '' : 'S'}`, x + 7, TOP + 5, { color: GOLD, shadow: false });
    let y = TOP + 18;
    if (info) y = para(g, `PROGRAM PIPELINE ${Math.round(info.pipe[0] * 100)} > ${Math.round(info.pipe[1] * 100)}${info.coach ? `. ${coachLabel(info.coach)}'S TERRITORY` : ''}`, x + 7, y, chars, SOFT);
    y += 4;
    for (const a of hs.filter((h) => h.st === pick).sort((p, q) => (p.rank ?? 9999) - (q.rank ?? 9999))) {
      if (y > 320) break;
      linkCell(g, `${a.stars}* ${a.pos} ${nameFit(g, short(a.name), (chars - 4 - a.pos.length) * 8)}`, x + 7, y, (chars) * 8, { color: '#ffffff', shadow: false }, playerLink(r.team, a.id));
      y += ROW;
      fitCell(g, a.city, x + 15, y, (chars - 2) * 8, { color: SOFT, shadow: false });
      y += ROW + 2;
    }
  } else {
    text(g, 'TOP STATES', x + 7, TOP + 5, { color: GOLD, shadow: false });
    const top = Object.entries(r.states).filter(([, i]) => i.n).sort((p, q) => q[1].n - p[1].n).slice(0, 12);
    top.forEach(([st, info], i) => {
      const y = TOP + 20 + i * 18;
      text(g, st, x + 7, y, { color: '#ffffff', shadow: false });
      bar(g, x + 32, y + 1, DETAIL_W - 80, info.n / max, info.coach ? GOLD : GREEN);
      text(g, `${info.n}`, x + DETAIL_W - 7, y, { align: 'right', color: SOFT, shadow: false });
      if (info.coach) fitCell(g, nameFit(g, coachLabel(info.coach), DETAIL_W - 80), x + 32, y + 9, DETAIL_W - 80, { color: GOLD, shadow: false, size: 6 });
    });
    text(g, 'HOVER OR CLICK A STATE', x + 7, 326, { color: DIM, shadow: false, size: 6 });
  }
  if (hover && !states.has(hover)) drawTooltip(g, v.mx, v.my, { title: hover, body: 'NO SIGNEES' }, 110);
  void s;
}
