import { teamById } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import type { Input } from '../engine/input';
import { groupOf } from '../season/emphasis';
import type { ReviewGrowth, SeasonState } from '../season/types';
import { squadFor } from '../season/world';
import { drawHint } from './hud';
import { linkAt as linkAt0, playerLink, type Link, linkCell } from './links';
import { DIM, GOLD, GREEN, hero, SOFT } from './momentArt';
import { short } from './reviewScreen';
import { ovrColor } from './rosterScreen';
import { text, fitCell, nameFit } from './text';
import { noteHit, tracked } from '../engine/clicks';

const linkAt = tracked(linkAt0);

/**
 * OFFSEASON GROWTH (docs/OFFSEASON_REVIEW.md), after the offseason review: what winter workouts, spring
 * ball and summer did for every returning player (season/progression.ts `offseasonGrowth`), from
 * `OffseasonReview.growth`. The team's overall before and after, the biggest movers, the gains by
 * group and class, and every player in a list.
 */

export interface GrowthView {
  top: number;
  mx: number;
  my: number;
  t: number;
  again: boolean;
}

export const newGrowthView = (again = false): GrowthView => ({ top: 0, mx: 0, my: 0, t: 0, again });

const BG = '#0d1117';
const PANEL = '#141b26';
const LINE_BG = '#1f2a3a';
const TOP = 36;
const ROW = 11;
export const GROWTH_CONTINUE = { x: VIEW_W - 108, y: 6, w: 100, h: 16 };
const LIST_Y = 182;
const LIST_ROWS = 13;
const inBox = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) => noteHit(x, y, x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
const ease = (f: number) => 1 - (1 - Math.max(0, Math.min(1, f))) ** 3;
const gain = (g: ReviewGrowth) => g.to - g.from;

/** "+17 CIT +12 CTH +8 RTE", biggest first, at most `n`. */
function chips(d: Record<string, number>, n = 3): string {
  return Object.entries(d).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(' ');
}

/** Wheel or W/S scroll the list, names are links, Space (or the button) goes on, Esc goes back once seen. */
export function updateGrowth(s: SeasonState, v: GrowthView, input: Input, dt: number): 'done' | 'back' | Link | undefined {
  const r = s.review;
  if (!r) return 'done';
  const { x, y, pressed } = input.mouse;
  v.mx = x;
  v.my = y;
  v.t += dt;
  if (input.hit('Escape', 'Backspace')) return v.again ? 'back' : 'done';
  if (input.hit('Space', 'Enter') || (pressed && inBox(GROWTH_CONTINUE, x, y))) return 'done';
  if (pressed) {
    const link = linkAt(x, y);
    if (link) return link;
  }
  const step = input.mouse.wheel + (input.hit('KeyS', 'ArrowDown') ? 1 : 0) - (input.hit('KeyW', 'ArrowUp') ? 1 : 0);
  if (step) v.top = Math.max(0, Math.min(Math.max(0, r.growth.length - LIST_ROWS), v.top + step));
  return undefined;
}

export function drawGrowth(g: CanvasRenderingContext2D, s: SeasonState, v: GrowthView): void {
  g.fillStyle = BG;
  g.fillRect(0, 0, VIEW_W, 360);
  const r = s.review;
  if (!r) return;
  const team = teamById(r.team);
  g.fillStyle = team.colors.primary;
  g.fillRect(0, 0, VIEW_W, 30);
  g.fillStyle = team.colors.secondary;
  g.fillRect(0, 28, VIEW_W, 2);
  text(g, `OFFSEASON GROWTH: ${team.school.toUpperCase()}`, 10, 6);
  const up = r.growth.filter((x) => gain(x) > 0);
  text(g, `WORKOUTS, SPRING BALL, SUMMER: ${up.length} OF ${r.growth.length} GOT BETTER`, 10, 18, { color: '#e6e6e6' });
  g.fillStyle = inBox(GROWTH_CONTINUE, v.mx, v.my) ? '#2a3a52' : LINE_BG;
  g.fillRect(GROWTH_CONTINUE.x, GROWTH_CONTINUE.y, GROWTH_CONTINUE.w, GROWTH_CONTINUE.h);
  text(g, v.again ? 'DONE' : 'THE SEASON >', GROWTH_CONTINUE.x + GROWTH_CONTINUE.w / 2, GROWTH_CONTINUE.y + 4, { align: 'center', color: GOLD, shadow: false });

  // The team, before and after the offseason's work.
  const f = ease((v.t - 0.2) / 1.2);
  const [, o1, o2] = r.season.ovr;
  const units: [string, number, number][] = [['TEAM', o1, o2], ['OFFENSE', r.season.units.OFF[1], r.season.units.OFF[2]], ['DEFENSE', r.season.units.DEF[1], r.season.units.DEF[2]]];
  const avg = r.growth.length ? r.growth.reduce((a, x) => a + gain(x), 0) / r.growth.length : 0;
  const cells = [...units.map(([k, a, b]) => [k, a, b] as const)];
  const cw = 150;
  cells.forEach(([k, a, b], i) => {
    const x = 6 + i * (cw + 4);
    g.fillStyle = PANEL;
    g.fillRect(x, TOP, cw, 42);
    text(g, k, x + 8, TOP + 5, { color: DIM, shadow: false });
    text(g, `${Math.round(a)}`, x + 8, TOP + 18, { size: 16, color: SOFT });
    text(g, '>', x + 52, TOP + 22, { color: DIM, shadow: false });
    const now = a + (b - a) * f;
    text(g, `${Math.round(now)}`, x + 70, TOP + 18, { size: 16, color: ovrColor(now) });
    const d = (b - a) * f;
    text(g, `${d >= 0 ? '+' : ''}${d.toFixed(1)}`, x + cw - 8, TOP + 22, { align: 'right', color: d > 0.05 ? GREEN : SOFT, shadow: false });
  });
  const x3 = 6 + 3 * (cw + 4);
  g.fillStyle = PANEL;
  g.fillRect(x3, TOP, VIEW_W - x3 - 6, 42);
  text(g, 'AVERAGE GAIN', x3 + 8, TOP + 5, { color: DIM, shadow: false });
  text(g, `+${(avg * f).toFixed(1)}`, x3 + 8, TOP + 18, { size: 16, color: GREEN });
  if (r.bowl) text(g, 'BOWL PRACTICES +10%', x3 + 8, TOP + 34, { color: GOLD, shadow: false, size: 6 });

  // The biggest movers.
  const y0 = TOP + 50;
  text(g, 'BIGGEST MOVERS', 8, y0, { color: GOLD, shadow: false });
  const movers = r.growth.slice(0, 4);
  const sq = new Map(squadFor(s, r.team).athletes.map((a) => [a.id, a]));
  const mw = (VIEW_W - 12 - 3 * 4) / 4;
  movers.forEach((m, i) => {
    const x = 6 + i * (mw + 4);
    const y = y0 + 12;
    const fi = ease((v.t - 0.3 - i * 0.18) / 0.6);
    g.save();
    g.globalAlpha = Math.max(0, fi);
    g.fillStyle = PANEL;
    g.fillRect(x, y, mw, 72);
    g.fillStyle = GREEN;
    g.fillRect(x, y, 2, 72);
    const a = sq.get(m.id);
    if (a) hero(g, team, a.skin, x + 18, y + 40, 1.4, 'stand', 1);
    linkCell(g, nameFit(g, short(m.name), mw - 42), x + 36, y + 5, mw - 42, { color: '#ffffff', shadow: false }, playerLink(r.team, m.id));
    text(g, `${m.pos} ${m.cls}`, x + 36, y + 16, { color: SOFT, shadow: false });
    const now = Math.round(m.from + gain(m) * Math.max(0, fi));
    text(g, `${m.from}`, x + 36, y + 30, { size: 8, color: SOFT });
    text(g, '>', x + 58, y + 30, { color: DIM, shadow: false });
    text(g, `${now}`, x + 72, y + 28, { size: 12, color: ovrColor(now) });
    text(g, `+${gain(m)}`, x + mw - 6, y + 28, { align: 'right', size: 12, color: GREEN });
    const ch = chips(m.d, 2);
    fitCell(g, ch, x + 6, y + 50, (Math.floor((mw - 12) / 6)) * 6, { color: GREEN, shadow: false, size: 6 });
    const ch2 = chips(Object.fromEntries(Object.entries(m.d).sort((p, q) => q[1] - p[1]).slice(2)), 2);
    if (ch2) fitCell(g, ch2, x + 6, y + 60, (Math.floor((mw - 12) / 6)) * 6, { color: '#4f9a62', shadow: false, size: 6 });
    g.restore();
  });

  // Every returner.
  const lx = 6;
  const lw = 400;
  g.fillStyle = PANEL;
  g.fillRect(lx, LIST_Y - 16, lw, 340 - LIST_Y + 16);
  const cols = { pos: lx + 6, name: lx + 36, cls: lx + 146, ovr: lx + 200, gain: lx + 254, d: lx + 286 };
  for (const [k, x] of Object.entries({ pos: 'POS', name: 'NAME', cls: 'CLASS', ovr: 'OVR', gain: '+', d: 'RAISED' })) {
    text(g, x, cols[k as keyof typeof cols], LIST_Y - 12, { color: DIM, shadow: false, size: 6 });
  }
  r.growth.slice(v.top, v.top + LIST_ROWS).forEach((m, i) => {
    const y = LIST_Y + i * ROW;
    if (v.mx < lx + lw && v.my >= y - 2 && v.my < y - 2 + ROW) {
      g.fillStyle = '#1a2230';
      g.fillRect(lx + 2, y - 2, lw - 4, ROW);
    }
    text(g, m.pos, cols.pos, y, { color: SOFT, shadow: false });
    linkCell(g, nameFit(g, short(m.name), cols.cls - cols.name - 6), cols.name, y, cols.cls - cols.name - 6, { color: '#ffffff', shadow: false }, playerLink(r.team, m.id));
    text(g, m.cls, cols.cls, y, { color: SOFT, shadow: false });
    text(g, `${m.from}>${m.to}`, cols.ovr, y, { color: ovrColor(m.to), shadow: false });
    text(g, gain(m) ? `+${gain(m)}` : '-', cols.gain, y, { color: gain(m) ? GREEN : DIM, shadow: false });
    fitCell(g, chips(m.d, 2), cols.d, y + 1, 114, { color: '#4f9a62', shadow: false, size: 6 });
  });
  if (r.growth.length > LIST_ROWS) text(g, `${v.top + 1}-${Math.min(r.growth.length, v.top + LIST_ROWS)}/${r.growth.length}`, lx + lw - 6, 332, { align: 'right', color: DIM, shadow: false, size: 6 });

  // By group and by class.
  const rx = lx + lw + 6;
  const rw = VIEW_W - rx - 6;
  g.fillStyle = PANEL;
  g.fillRect(rx, LIST_Y - 16, rw, 340 - LIST_Y + 16);
  const byGroup = new Map<string, number[]>();
  for (const m of r.growth) {
    const k = groupOf(m.pos);
    byGroup.set(k, [...(byGroup.get(k) ?? []), gain(m)]);
  }
  text(g, 'AVERAGE GAIN BY ROOM', rx + 6, LIST_Y - 12, { color: GOLD, shadow: false });
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const groups = [...byGroup.entries()].map(([k, xs]) => [k, mean(xs)] as const);
  const gmax = Math.max(0.5, ...groups.map(([, m]) => m));
  const fb = ease((v.t - 0.5) / 1);
  groups.forEach(([k, m], i) => {
    const y = LIST_Y + i * 11;
    text(g, k, rx + 6, y, { color: SOFT, shadow: false });
    g.fillStyle = LINE_BG;
    g.fillRect(rx + 34, y + 1, rw - 80, 6);
    g.fillStyle = GREEN;
    g.fillRect(rx + 34, y + 1, Math.round(((rw - 80) * Math.max(0, m) * fb) / gmax), 6);
    text(g, `+${m.toFixed(1)}`, rx + rw - 6, y, { align: 'right', color: '#cfd6df', shadow: false });
  });
  const yc = LIST_Y + groups.length * 11 + 8;
  text(g, 'BY CLASS LAST SEASON', rx + 6, yc, { color: GOLD, shadow: false });
  const byCls = new Map<string, number[]>();
  for (const m of r.growth) {
    const k = m.cls.replace('RS ', '');
    byCls.set(k, [...(byCls.get(k) ?? []), gain(m)]);
  }
  const cmax = Math.max(0.5, ...[...byCls.values()].map(mean));
  ['FR', 'SO', 'JR', 'SR'].filter((k) => byCls.has(k)).forEach((k, i) => {
    const y = yc + 13 + i * 11;
    const m = mean(byCls.get(k)!);
    text(g, k, rx + 6, y, { color: SOFT, shadow: false });
    g.fillStyle = LINE_BG;
    g.fillRect(rx + 34, y + 1, rw - 80, 6);
    g.fillStyle = GOLD;
    g.fillRect(rx + 34, y + 1, Math.round(((rw - 80) * Math.max(0, m) * fb) / cmax), 6);
    text(g, `+${m.toFixed(1)}`, rx + rw - 6, y, { align: 'right', color: '#cfd6df', shadow: false });
  });
  drawHint(g, `WHEEL OR W/S SCROLLS  NAMES ARE LINKS  SPACE: ${v.again ? 'DONE' : 'ON TO THE SEASON'}`);
}
