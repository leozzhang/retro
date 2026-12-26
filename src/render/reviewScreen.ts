import { teamById, type Team } from '../data/teams';
import { DEV_LABEL, type Athlete, type DevTrait } from '../data/athletes';
import { OVR_WEIGHTS } from '../data/positions';
import { TEAM_STATE } from '../data/fbs/geo';
import type { RatingKey } from '../data/ratings';
import { VIEW_W } from '../engine/constants';
import type { Input } from '../engine/input';
import { coachLabel, reasonLabel, REASON_LABEL, REASON_SHORT } from '../season/offseasonReview';
import { SIDE_OF } from '../season/coordDraw';
import { groupOf } from '../season/emphasis';
import type { OffseasonReview, ReviewArrival, ReviewLoss, ReviewRoom, ReviewStory, SeasonState } from '../season/types';
import { drawHint } from './hud';
import { coachLink, linkAt as linkAt0, linkText, playerLink, teamLink, type Link } from './links';
import { DIM, GOLD, GREEN, hero, RED, SOFT, starPips, wrap } from './momentArt';
import { ovrColor } from './rosterScreen';
import { text } from './text';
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
/** "MARCUS HENDERSON" as "M. HENDERSON", cut to `n`. */
export const short = (name: string, n = 14): string => {
  const parts = name.split(' ');
  const s = parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(' ')}` : name;
  return s.length > n ? s.slice(0, n) : s;
};
const fit = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);
/** His last name (everything after the first), cut to `n`. */
const last = (name: string, n: number) => fit(name.includes(' ') ? name.slice(name.indexOf(' ') + 1) : name, n);
const NEED_COLOR: Record<ReviewRoom['need'], string> = { GUTTED: RED, THIN: ORANGE, RELOADED: GREEN, SET: SOFT };
const sideOf = (a: Pick<ReviewArrival, 'pos'>) => SIDE_OF[groupOf(a.pos)];
const pct = (v: number) => `${Math.round(v * 100)}%`;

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
    { head: `IN: ${tin.length} TRANSFER${tin.length === 1 ? '' : 'S'}` }, ...tin.map((a) => ({ in: a })),
    { head: `OUT: ${r.out.length} GONE` }, ...r.out.map((o) => ({ out: o })),
  ];
}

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
  const step = (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0);
  const wheel = Math.sign(input.mouse.wheel);
  if (name === 'ROOMS') {
    if (pressed) for (let i = 0; i < 9; i++) if (inBox(roomRect(i), x, y)) Object.assign(v, { room: i, scroll: 0 });
    if (step) Object.assign(v, { room: (v.room + step * 3 + 9) % 9, scroll: 0 });
    if (input.hit('KeyQ')) Object.assign(v, { room: (v.room + 8) % 9, scroll: 0 });
    if (input.hit('KeyE')) Object.assign(v, { room: (v.room + 1) % 9, scroll: 0 });
    if (wheel) v.scroll = Math.max(0, Math.min(roomLines(r, r.rooms[v.room]).length - 20, v.scroll + wheel * 2));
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
  const move = step + (x < DETAIL_X || name === 'STAFF' ? wheel : 0);
  if (move) v.sel = Math.max(0, Math.min(count - 1, v.sel + move));
  if (pressed) {
    const listY = name === 'STAFF' ? STAFF_Y : LIST_Y;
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
  text(g, (sub + back).length <= 64 ? sub + back : sub, 10, 18, { color: '#e6e6e6', size: 8 });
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
    OVERVIEW: 'A/D TABS',
    ROOMS: 'A/D TABS  CLICK OR W/S/Q/E A ROOM  WHEEL SCROLLS',
    CLASS: 'A/D TABS  W/S SELECT  R SORT',
    TRANSFERS: 'A/D TABS  W/S SELECT',
    STAFF: 'A/D TABS  W/S SELECT A COACH',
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

function drawOverview(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, team: Team, v: ReviewView): void {
  // The strip: the numbers that say what the offseason did.
  const f = ease(v.t / 0.9);
  const [o0, o1] = r.season.ovr;
  const st = r.season.standing;
  const cells: [string, string, string][] = [
    ['SIGNING CLASS', r.season.classRank ? `NO. ${r.season.classRank}` : '-', `${r.season.classN} SIGNED`],
    ['TRANSFERS IN', `${r.arrivals.filter((a) => a.kind === 'transfer').length}`, `${r.out.filter((o) => o.to).length} WENT OUT`],
    ['DEPARTURES', `${r.out.length}`, `${r.out.filter((o) => o.slot).length} STARTERS`],
    ['TEAM OVR', `${Math.round(o0 + (o1 - o0) * f)}`, `WAS ${Math.round(o0)}`],
    ['STANDING', `${Math.round(st[0] + (st[1] - st[0]) * f)}`, `${st[1] >= st[0] ? '+' : ''}${(st[1] - st[0]).toFixed(1)} THIS YEAR`],
  ];
  const cw = (VIEW_W - 12) / cells.length;
  cells.forEach(([label, big, sub], i) => {
    const x = 6 + i * cw;
    panel(g, x + 1, TOP, cw - 2, 40);
    text(g, label, x + cw / 2, TOP + 4, { align: 'center', color: DIM, shadow: false });
    const col = i === 3 ? (o1 >= o0 ? GREEN : RED) : i === 4 ? (st[1] >= st[0] ? GREEN : RED) : '#ffffff';
    text(g, big, x + cw / 2, TOP + 14, { align: 'center', size: 12, color: col });
    text(g, fit(sub, Math.floor((cw - 6) / 8)), x + cw / 2, TOP + 29, { align: 'center', color: SOFT, shadow: false });
  });

  // The headlines.
  const y0 = TOP + 46;
  head(g, 'THE STORIES OF THE OFFSEASON', 8, y0);
  const cardW = 398;
  r.stories.slice(0, 6).forEach((st, i) => {
    const y = y0 + 12 + i * 39;
    const fi = ease((v.t - 0.15 * i) / 0.4);
    if (fi <= 0) return;
    g.save();
    g.globalAlpha = fi;
    storyCard(g, s, r, team, st, 6 - (1 - fi) * 20, y, cardW);
    g.restore();
  });

  // Why they came, over every arrival.
  const x = 412;
  const w = VIEW_W - x - 6;
  panel(g, x, y0, w, 118);
  head(g, 'WHY THEY CAME', x + 6, y0 + 4);
  const tally = new Map<string, number>();
  const came = r.arrivals.filter((a) => a.kind !== 'walkon');
  for (const a of came) for (const re of a.reasons) tally.set(re.k, (tally.get(re.k) ?? 0) + re.v);
  const tot = [...tally.values()].reduce((a, b) => a + b, 0) || 1;
  const rows = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  rows.forEach(([k, val], i) => {
    const yy = y0 + 17 + i * 16;
    text(g, fit(REASON_LABEL[k] ?? k, 20), x + 6, yy, { color: '#e6e6e6', shadow: false });
    text(g, pct(val / tot), x + w - 6, yy, { align: 'right', color: SOFT, shadow: false });
    bar(g, x + 6, yy + 9, w - 12, (val / tot / (rows[0][1] / tot)) * ease(v.t / 1.2), k === 'WIN' ? GOLD : GREEN);
  });
  if (!rows.length) text(g, 'NO ARRIVALS', x + 6, y0 + 20, { color: DIM, shadow: false });

  // The season behind the class.
  const y1 = y0 + 124;
  panel(g, x, y1, w, 340 - y1);
  head(g, 'THE SEASON BEHIND IT', x + 6, y1 + 4);
  const hs = r.arrivals.filter((a) => a.kind === 'hs');
  const forWin = hs.filter((a) => a.reasons.slice(0, 2).some((re) => re.k === 'WIN')).length;
  const visited = hs.filter((a) => a.visit).length;
  const visitedWin = hs.filter((a) => a.visit?.won).length;
  const chars = Math.floor((w - 12) / 8);
  let yy = y1 + 18;
  yy = para(g, `${r.season.w}-${r.season.l}${r.season.ap ? `, FINAL AP NO. ${r.season.ap}` : ', UNRANKED'}`, x + 6, yy, chars, '#ffffff');
  if (r.season.bowl) yy = para(g, r.season.bowl, x + 6, yy, chars, SOFT);
  yy += 3;
  yy = para(g, `${forWin} OF ${hs.length} SIGNEES CAME FOR A WINNER`, x + 6, yy, chars, forWin ? GOLD : SOFT);
  // After a losing year, what sold them instead.
  if (r.season.w < r.season.l + 3 && !r.season.ap) {
    const t2 = new Map<string, number>();
    for (const a of hs) {
      const k = a.reasons.find((re) => re.k !== 'WIN')?.k;
      if (k) t2.set(k, (t2.get(k) ?? 0) + 1);
    }
    const top = [...t2.entries()].sort((p, q) => q[1] - p[1])[0];
    if (top) yy = para(g, `WHAT SOLD THEM: ${REASON_LABEL[top[0]] ?? top[0]} (${top[1]})`, x + 6, yy, chars, '#cfd6df');
  }
  if (visited) yy = para(g, `${visited} VISITED FOR A GAME, ${visitedWin} SAW A WIN`, x + 6, yy, chars, SOFT);
  const flips = hs.filter((a) => a.flip).length;
  if (flips) para(g, `${flips} FLIPPED TO YOU`, x + 6, yy, chars, SOFT);
}

/** One headline: his sprite (or a badge), the title, two lines. */
function storyCard(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, team: Team, st: ReviewStory, x: number, y: number, w: number): void {
  panel(g, x, y, w, 36);
  const color = st.kind === 'replace' ? ORANGE : st.kind === 'win' || st.kind === 'recruiter' ? GOLD : GREEN;
  g.fillStyle = color;
  g.fillRect(x, y, 2, 36);
  const a = st.id ? r.arrivals.find((x2) => x2.id === st.id) : undefined;
  const skin = a?.skin ?? (st.id ? skinOf(s, st.id) : undefined);
  if (skin) hero(g, team, skin, x + 20, y + 34, 1.4, 'stand', 1);
  else {
    g.fillStyle = team.colors.primary;
    g.fillRect(x + 8, y + 7, 24, 24);
    const badge = st.kind === 'scheme' ? st.title.slice(8, 10) : st.kind === 'coach' ? st.title.slice(8, 10) : st.kind === 'pipeline' ? st.title.slice(4, 6) : st.kind === 'win' ? 'W' : st.kind === 'recruiter' ? '*' : '+';
    text(g, badge, x + 20, y + 15, { align: 'center', color: '#ffffff' });
  }
  const chars = Math.floor((w - 48) / 8);
  if (st.id) linkText(g, fit(st.title, chars), x + 40, y + 4, { color, shadow: false }, playerLink(r.team, st.id));
  else text(g, fit(st.title, chars), x + 40, y + 4, { color, shadow: false });
  st.lines.slice(0, 2).forEach((l, i) => text(g, fit(l, chars), x + 40, y + 15 + i * 10, { color: i ? SOFT : '#e6e6e6', shadow: false }));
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
    const lines: [string, string][] = [];
    const added = room.added.map((id) => r.arrivals.find((a) => a.id === id)).filter((a): a is ReviewArrival => !!a).sort((a, b) => b.ovr - a.ovr);
    const two = (list: { name: string; ovr: number }[], sign: string, c: string, dim: string) => {
      if (list[0]) lines.push([`${sign}${last(list[0].name, 11)} ${list[0].ovr}`, c]);
      if (list.length === 2) lines.push([`${sign}${last(list[1].name, 11)} ${list[1].ovr}`, c]);
      else if (list.length > 2) lines.push([`${sign}${list.length - 1} MORE`, dim]);
    };
    two(room.lost, '-', RED, '#a85050');
    two(added, '+', GREEN, '#4f9a62');
    if (!lines.length) lines.push(['NO CHANGES', DIM]);
    lines.slice(0, 4).forEach(([t, c], j) => text(g, fit(t, 15), b.x + 6, b.y + 33 + j * 11, { color: c, shadow: false }));
    const fresh = room.fresh[0];
    if (fresh) {
      text(g, 'NEW', b.x + 6, b.y + b.h - 11, { color: SOFT, shadow: false, size: 6 });
      text(g, fit(`${fresh.slot} ${last(fresh.name, 12)}`, 12), b.x + 28, b.y + b.h - 12, { color: GOLD, shadow: false });
    }
  });

  // The room's detail.
  const room = r.rooms[v.room];
  const x = DETAIL_X;
  panel(g, x, TOP, DETAIL_W, 340 - TOP);
  text(g, `THE ${room.g} ROOM`, x + 6, TOP + 4, { color: GOLD, shadow: false });
  text(g, room.need, x + DETAIL_W - 6, TOP + 4, { align: 'right', color: NEED_COLOR[room.need], shadow: false });
  const lines = roomLines(r, room);
  const shown = lines.slice(v.scroll, v.scroll + 25);
  shown.forEach((l, i) => {
    const yy = TOP + 18 + i * ROW;
    if (l.link) linkText(g, l.t, x + 6 + (l.indent ?? 0), yy, { color: l.c, shadow: false }, l.link);
    else text(g, l.t, x + 6 + (l.indent ?? 0), yy, { color: l.c, shadow: false });
    if (l.r) text(g, l.r, x + DETAIL_W - 6, yy, { align: 'right', color: l.rc ?? SOFT, shadow: false });
  });
  if (lines.length > 25) text(g, `${v.scroll + 1}-${Math.min(lines.length, v.scroll + 25)}/${lines.length}`, x + DETAIL_W - 6, 334, { align: 'right', color: DIM, shadow: false, size: 6 });
  void s;
}

interface DLine { t: string; c: string; r?: string; rc?: string; link?: Link; indent?: number }

function roomLines(r: OffseasonReview, room: ReviewRoom): DLine[] {
  const raw: DLine[] = [];
  const out = { push: (...ls: DLine[]) => raw.push(...ls) };
  roomLines0(r, room, out);
  // Long lines wrap under themselves.
  return raw.flatMap((l) => {
    const n = 27 - Math.round((l.indent ?? 0) / 8) - (l.r ? 4 : 0);
    if (l.t.length <= n) return [l];
    return wrap(l.t, n).map((t, i) => (i ? { t, c: l.c, indent: (l.indent ?? 0) + 8 } : { ...l, t }));
  });
}

function roomLines0(r: OffseasonReview, room: ReviewRoom, out: { push: (...ls: DLine[]) => void }): void {
  const d = room.after - room.before;
  out.push({ t: `STARTERS ${room.before} > ${room.after}`, c: '#e6e6e6', r: `${d >= 0 ? '+' : ''}${d.toFixed(1)}`, rc: d >= 0 ? GREEN : RED });
  if (room.grown !== room.after) out.push({ t: `AFTER GROWTH ${room.grown}`, c: SOFT });
  if (room.fresh.length) {
    out.push({ t: '', c: DIM }, { t: 'NEW STARTERS', c: GOLD });
    for (const f of room.fresh) {
      out.push({ t: `${f.slot} ${short(f.name, 16)}`, c: '#ffffff', link: playerLink(r.team, f.id) });
      out.push({ t: f.who, c: GREEN, indent: 8 });
      if (f.wasName) out.push({ t: `FOR ${short(f.wasName, 14)}: ${f.why}`, c: SOFT, indent: 8 });
    }
  }
  out.push({ t: '', c: DIM }, { t: `LOST ${room.lost.length}`, c: RED });
  for (const l of room.lost) {
    out.push({ t: `${l.pos} ${short(l.name, 16)}`, c: l.slot ? '#ffffff' : SOFT, r: `${l.ovr}`, rc: ovrColor(l.ovr) });
    out.push({ t: l.why, c: SOFT, indent: 8, ...(l.to ? { link: teamLink(l.to) } : {}) });
  }
  const added = room.added.map((id) => r.arrivals.find((a) => a.id === id)).filter((a): a is ReviewArrival => !!a);
  out.push({ t: '', c: DIM }, { t: `ADDED ${added.length}`, c: GREEN });
  for (const a of added.sort((p, q) => q.ovr - p.ovr)) {
    out.push({ t: `${a.pos} ${short(a.name, 16)}`, c: '#ffffff', r: `${a.ovr}`, rc: ovrColor(a.ovr), link: playerLink(r.team, a.id) });
    out.push({ t: a.kind === 'transfer' ? `TRANSFER FROM ${abbr(a.from!)}, ${a.depth}` : a.kind === 'walkon' ? `WALK-ON, ${a.depth}` : `${a.stars}-STAR FRESHMAN, ${a.depth}`, c: SOFT, indent: 8 });
  }
  out.push({ t: '', c: DIM }, { t: 'DEPTH NOW', c: GOLD });
  for (const p of room.depth) out.push({ t: `${p.pos} ${short(p.name, 16)}`, c: added.some((a) => a.id === p.id) ? GREEN : '#cfd6df', r: `${p.ovr}`, rc: ovrColor(p.ovr), link: playerLink(r.team, p.id) });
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
    linkText(g, short(a.name, 14), cols.name, y, { color: '#ffffff', shadow: false }, playerLink(r.team, a.id));
    text(g, a.st, cols.home, y, { color: a.pipe ? GOLD : SOFT, shadow: false });
    text(g, a.rank && a.kind === 'hs' ? `${a.rank}` : '-', cols.rank, y, { color: SOFT, shadow: false });
    text(g, `${a.ovr}`, cols.ovr, y, { color: ovrColor(a.ovr), shadow: false });
    text(g, a.recruiter ? fit(coachLabel(a.recruiter.id).replace(/^.\. /, ''), 10) : '-', cols.rec, y, { color: a.recruiter && a.recruiter.what.includes('LEFT') ? DIM : '#cfd6df', shadow: false });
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
  const cols = { pos: 8, name: 40, from: 162, ovr: 210, dep: 240, why: 282 };
  const labels = { pos: 'POS', name: 'NAME', from: 'FROM', ovr: 'OVR', dep: 'SPOT', why: 'CAME FOR' };
  head(g, 'THE PORTAL', 8, TOP + 2);
  for (const [k, x] of Object.entries(cols)) text(g, labels[k as keyof typeof labels], x, LIST_Y - 2, { color: DIM, shadow: false, size: 6 });
  rows.slice(v.top, v.top + LIST_ROWS).forEach((row, i) => {
    const y = LIST_Y + 8 + i * ROW;
    if ('head' in row) {
      text(g, row.head, 8, y, { color: row.head.startsWith('IN') ? GREEN : RED, shadow: false });
      return;
    }
    rowBg(g, v, v.top + i, y);
    if ('in' in row) {
      const a = row.in;
      text(g, a.pos, cols.pos, y, { color: SOFT, shadow: false });
      linkText(g, short(a.name, 14), cols.name, y, { color: '#ffffff', shadow: false }, playerLink(r.team, a.id));
      linkText(g, abbr(a.from!), cols.from, y, { color: SOFT, shadow: false }, teamLink(a.from!));
      text(g, `${a.ovr}`, cols.ovr, y, { color: ovrColor(a.ovr), shadow: false });
      text(g, a.depth, cols.dep, y, { color: a.slot ? GREEN : SOFT, shadow: false });
      const top = a.followed ? 'HIS OLD COACH' : a.reasons[0] ? REASON_SHORT[a.reasons[0].k] ?? a.reasons[0].k : '';
      text(g, fit(top, 14), cols.why, y, { color: '#cfd6df', shadow: false });
    } else {
      const o = row.out;
      text(g, o.pos, cols.pos, y, { color: DIM, shadow: false });
      text(g, short(o.name, 14), cols.name, y, { color: o.slot ? '#cfd6df' : SOFT, shadow: false });
      if (o.to) linkText(g, abbr(o.to), cols.from, y, { color: RED, shadow: false }, teamLink(o.to));
      text(g, `${o.ovr}`, cols.ovr, y, { color: ovrColor(o.ovr), shadow: false });
      text(g, o.slot ?? '', cols.dep, y, { color: ORANGE, shadow: false });
      text(g, fit(o.to ? 'TRANSFERRED' : o.why.replace(/,.*$/, ''), 14), cols.why, y, { color: SOFT, shadow: false });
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
  text(g, `${o.pos} ${short(o.name, 20)}`, x + 8, TOP + 8, { color: '#ffffff' });
  text(g, `${o.ovr} OVR${o.slot ? `, STARTED AT ${o.slot}` : ''}`, x + 8, TOP + 22, { color: SOFT, shadow: false });
  let y = para(g, o.why, x + 8, TOP + 40, 27, RED);
  if (o.to) linkText(g, `NOW AT ${teamById(o.to).school.toUpperCase()}`.slice(0, 27), x + 8, y + 4, { color: '#cfd6df', shadow: false }, teamLink(o.to));
  const room = r.rooms.find((rm) => rm.lost.some((l) => l.id === o.id));
  const f = room?.fresh.find((x2) => x2.was === o.id);
  y += 22;
  if (f) {
    text(g, 'HIS SPOT NOW', x + 8, y, { color: GOLD, shadow: false });
    linkText(g, short(f.name, 24), x + 8, y + 12, { color: '#ffffff', shadow: false }, playerLink(r.team, f.id));
    para(g, f.who, x + 8, y + 24, 27, GREEN);
  }
}

/** The arrival's card: who he is, why he came, who landed him, how it happened, where he fits. */
function arrivalCard(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, team: Team, a: ReviewArrival): void {
  const x = DETAIL_X;
  const w = DETAIL_W;
  panel(g, x, TOP, w, 340 - TOP);
  g.fillStyle = team.colors.primary;
  g.fillRect(x, TOP, w, 46);
  hero(g, team, a.skin, x + 22, TOP + 44, 1.8, 'stand', 1);
  const full = `#${a.num} ${a.name}`;
  linkText(g, full.length <= 16 ? full : fit(`#${a.num} ${short(a.name, 12)}`, 16), x + 44, TOP + 5, { color: '#ffffff' }, playerLink(r.team, a.id));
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
  if (a.kind === 'hs' && a.rank) line(`NO. ${a.rank} NATIONALLY, NO. ${a.posRank} ${a.pos}`, '#e6e6e6');
  if (a.kind === 'transfer') {
    g.fillStyle = teamById(a.from!).colors.primary;
    g.fillRect(x + 7, y + 1, 6, 6);
    linkText(g, fit(`FROM ${teamById(a.from!).school.toUpperCase()}`, chars - 2), x + 17, y, { color: '#e6e6e6', shadow: false }, teamLink(a.from!));
    y += ROW;
  }
  line(`${a.city}, ${a.st}${a.pipe ? (a.pipe.kind === 'coach' && a.pipe.id ? `: ${coachLabel(a.pipe.id)}'S PIPELINE` : ': A PROGRAM PIPELINE') : ''}`, a.pipe ? GOLD : SOFT);
  line(`${a.slot ? `STARTS AT ${a.slot}` : `DEPTH: ${a.depth}`}. ${DEV_LABEL[a.dev as DevTrait].toUpperCase()} DEV`, a.slot ? GREEN : SOFT);
  // What he brings: the ratings his position weighs most, at their values now.
  const ath = athleteOf(s, a.id);
  if (ath) {
    const keys = (Object.entries(OVR_WEIGHTS[a.pos]) as [RatingKey, number][]).sort((p, q) => q[1] - p[1]).slice(0, 6).map(([k]) => k);
    keys.forEach((k, i) => {
      const cx = x + 7 + (i % 3) * Math.floor((w - 14) / 3);
      const cy = y + 2 + Math.floor(i / 3) * 11;
      text(g, k.toUpperCase(), cx, cy, { color: DIM, shadow: false });
      text(g, `${ath.r[k]}`, cx + 30, cy, { color: ovrColor(ath.r[k]), shadow: false });
    });
    y += 26;
  }
  y += 2;
  if (a.reasons.length) {
    text(g, a.kind === 'transfer' ? 'WHY HE CAME' : 'WHY HE SIGNED', x + 7, y, { color: GOLD, shadow: false });
    y += 12;
    for (const re of a.reasons) {
      text(g, fit(reasonLabel(re.k, a.kind, sideOf(a)), chars - 5), x + 7, y, { color: '#e6e6e6', shadow: false });
      text(g, pct(re.v), x + w - 7, y, { align: 'right', color: SOFT, shadow: false });
      bar(g, x + 7, y + 9, w - 14, re.v, re.k === 'WIN' ? GOLD : GREEN);
      y += 15;
    }
  } else if (a.kind === 'walkon') line('A PREFERRED WALK-ON. HE FILLS OUT THE ROOM AND EARNS HIS WAY.');
  y += 2;
  if (a.recruiter || a.credits.length) {
    text(g, a.kind === 'transfer' ? 'WHO GOT HIM' : 'WHO RECRUITED HIM', x + 7, y, { color: GOLD, shadow: false });
    y += 12;
    for (const c of [...(a.recruiter ? [a.recruiter] : []), ...a.credits]) {
      if (y > 326) break;
      const role = c.role === 'HC' ? 'HC' : c.role;
      linkText(g, fit(`${role} ${coachLabel(c.id)}`, chars), x + 7, y, { color: '#ffffff', shadow: false }, coachLink(r.team, c.id));
      y += ROW;
      line(`  ${c.what}`, c.what.includes('LEFT') ? DIM : SOFT);
    }
  }
  if (a.visit && y < 316) {
    y += 2;
    line(`VISIT: ${a.visit.text}. ${a.visit.verdict}`, a.visit.won ? '#cfd6df' : SOFT);
  }
  if (a.followed && y < 316) line(`PLAYED ${a.followed.n} SEASON${a.followed.n > 1 ? 'S' : ''} FOR ${coachLabel(a.followed.id)} AT ${abbr(a.from!)}`, GREEN);
  if (a.promise && y < 316) line(a.promise, ORANGE);
  if (a.flip && y < 316) line(`FLIPPED FROM ${teamById(a.flip).school.toUpperCase()}`, ORANGE);
  else if (a.runner && y < 316) line(`RUNNER-UP: ${teamById(a.runner).school.toUpperCase()}`, DIM);
  void s;
}

// ---- STAFF

const STAFF_Y = TOP + 24;

function drawStaff(g: CanvasRenderingContext2D, s: SeasonState, r: OffseasonReview, v: ReviewView): void {
  const changed = r.staff.filter((c) => c.hired).length;
  head(g, changed ? `${changed} NEW ON YOUR STAFF, ${r.left.length} LEFT` : 'YOUR STAFF STAYED TOGETHER', 8, TOP + 2);
  const cols = { role: 8, name: 44, st: 148, sg: 432, pts: 478, fo: 526, bi: 580 };
  const labels = { role: 'ROLE', name: 'COACH', st: 'THIS OFFSEASON', sg: 'SIGNED', pts: 'PTS', fo: 'FOLLOW', bi: 'SCHEME' };
  for (const [k, x] of Object.entries(cols)) text(g, labels[k as keyof typeof labels], x, STAFF_Y - 6, { color: DIM, shadow: false, size: 6 });
  r.staff.forEach((c, i) => {
    const y = STAFF_Y + 4 + i * ROW;
    if (i === v.sel) {
      g.fillStyle = LINE_BG;
      g.fillRect(4, y - 2, VIEW_W - 8, ROW);
    }
    text(g, c.role, cols.role, y, { color: SOFT, shadow: false });
    linkText(g, fit(c.name, 12), cols.name, y, { color: '#ffffff', shadow: false }, coachLink(r.team, c.id));
    const replaced = c.replaced ? coachLabel(c.replaced) : '';
    text(g, fit(c.hired ? `NEW: FROM ${c.hired}${replaced ? `, FOR ${replaced}` : ''}` : 'BACK', 34), cols.st, y, { color: c.hired ? GREEN : DIM, shadow: false });
    text(g, c.signees.length ? `${c.signees.length}` : '-', cols.sg, y, { color: '#cfd6df', shadow: false });
    text(g, c.pts ? `${c.pts}` : '-', cols.pts, y, { color: '#cfd6df', shadow: false });
    text(g, c.followed.length ? `${c.followed.length}` : '-', cols.fo, y, { color: c.followed.length ? GREEN : DIM, shadow: false });
    text(g, c.boughtIn.length ? `${c.boughtIn.length}` : '-', cols.bi, y, { color: c.boughtIn.length ? GREEN : DIM, shadow: false });
  });

  // The recruiting board, and the selected coach's arrivals.
  const y0 = STAFF_Y + 4 + r.staff.length * ROW + 8;
  const w0 = 310;
  panel(g, 6, y0, w0, 340 - y0);
  head(g, 'THE RECRUITING BOARD', 12, y0 + 4);
  const board = [...r.staff].filter((c) => c.pts).sort((a, b) => b.pts - a.pts);
  const max = board[0]?.pts ?? 1;
  board.slice(0, Math.floor((340 - y0 - 18) / 14)).forEach((c, i) => {
    const y = y0 + 17 + i * 14;
    text(g, `${c.role}`, 12, y, { color: SOFT, shadow: false });
    text(g, fit(c.name.replace(/^.\. /, ''), 11), 44, y, { color: '#ffffff', shadow: false });
    bar(g, 140, y + 1, 110, c.pts / max, i === 0 ? GOLD : GREEN);
    text(g, `${c.signees.length}/${c.pts}`, w0, y, { align: 'right', color: SOFT, shadow: false });
  });
  if (!board.length) text(g, 'NO SIGNEES CREDITED', 12, y0 + 20, { color: DIM, shadow: false });

  const x1 = 6 + w0 + 6;
  const w1 = VIEW_W - x1 - 6;
  panel(g, x1, y0, w1, 340 - y0);
  const c = r.staff[v.sel];
  if (!c) return;
  const chars = Math.floor((w1 - 12) / 8);
  text(g, fit(`${c.role} ${c.name}`, chars), x1 + 6, y0 + 4, { color: GOLD, shadow: false });
  let y = y0 + 17;
  const helped = r.arrivals.filter((a) => a.credits.some((x2) => x2.id === c.id)).map((a) => a.id);
  const ids = [...new Set([...c.followed, ...c.boughtIn, ...c.signees, ...helped])];
  const left = r.left.filter((l) => l.role === c.role);
  for (const l of left) y = para(g, `REPLACED ${l.name}${l.to ? `, NOW ${l.to}` : ''}`, x1 + 6, y, chars, SOFT, 334);
  if (!ids.length) para(g, c.hired ? 'HIS FIRST FULL CYCLE COMES NEXT YEAR' : 'NO ARRIVALS CREDITED TO HIM THIS YEAR', x1 + 6, y, chars, DIM, 334);
  for (const id of ids) {
    if (y > 326) break;
    const a = r.arrivals.find((x2) => x2.id === id);
    if (!a) continue;
    const help = a.credits.find((x2) => x2.id === c.id);
    const tag = c.followed.includes(id) ? 'FOLLOWED HIM' : c.boughtIn.includes(id) ? 'HIS SCHEME' : c.signees.includes(id) ? (a.kind === 'transfer' ? 'TRANSFER' : `${a.stars}-STAR`) : fit((help?.what ?? '').replace(/^HIS /, ''), 13);
    linkText(g, fit(`${a.pos} ${short(a.name, 14)}`, chars - 13), x1 + 6, y, { color: '#ffffff', shadow: false }, playerLink(r.team, a.id));
    text(g, tag, x1 + w1 - 6, y, { align: 'right', color: c.followed.includes(id) || c.boughtIn.includes(id) ? GREEN : SOFT, shadow: false });
    y += ROW;
  }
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
    if (info?.coach) text(g, coachLabel(info.coach).slice(3, 6), x + TW / 2, y + 22, { align: 'center', color: GOLD, shadow: false, size: 6 });
  }
  // Legend.
  const ly = MAP_Y + 8 * (TH + 2) + 4;
  g.strokeStyle = GOLD;
  g.lineWidth = 2;
  g.strokeRect(MAP_X + 1, ly + 1, 10, 8);
  text(g, 'PIPELINE (WITH A COACH\'S NAME: HIS)', MAP_X + 18, ly + 2, { color: SOFT, shadow: false, size: 6 });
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
      linkText(g, fit(`${a.stars}* ${a.pos} ${short(a.name, 14)}`, chars), x + 7, y, { color: '#ffffff', shadow: false }, playerLink(r.team, a.id));
      y += ROW;
      text(g, fit(a.city, chars - 2), x + 15, y, { color: SOFT, shadow: false });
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
      if (info.coach) text(g, fit(coachLabel(info.coach), 14), x + 32, y + 9, { color: GOLD, shadow: false, size: 6 });
    });
    text(g, 'HOVER OR CLICK A STATE', x + 7, 326, { color: DIM, shadow: false, size: 6 });
  }
  if (hover && !states.has(hover)) drawTooltip(g, v.mx, v.my, { title: hover, body: 'NO SIGNEES' }, 110);
  void s;
}
