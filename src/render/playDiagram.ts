import type { PlayDef } from '../data/plays';
import type { OffSlot } from '../data/teams';
import { FIELD_W } from '../engine/constants';
import { clamp } from '../engine/math';
import { diagramOf, type Diagram, type End, type Stroke } from '../game/diagram';

/**
 * One colour per position, everywhere a play is drawn: the play cards, the playbook page, and the field's
 * route preview and number rings (render/numberTags.ts), so "the yellow one" is always the X. The receivers'
 * four stay apart under red-green and blue-yellow color blindness and on the green turf: yellow, sky blue and
 * vermillion differ in hue and lightness, and pink is far from all three. Both tight ends share pink, a fourth
 * wideout (who plays the tight end's slot) the slot's vermillion. The back is white, the fullback lavender,
 * the QB a light tan, the line grey.
 */
export const POS_COLORS: Record<string, string> = {
  X: '#ffd23f',
  Z: '#56b4e9',
  SL: '#ff5a1f',
  WR4: '#ff5a1f',
  TE: '#ff7aa8',
  TE2: '#ff7aa8',
  RB: '#ffffff',
  FB: '#b48cff',
  QB: '#e8c99a',
  OL: '#9aa6b4',
};

/** A roster slot's colour (`POS_COLORS`); the line's slots are 'OL'. */
export function posColor(cast: string): string {
  return POS_COLORS[cast] ?? POS_COLORS.OL;
}

/** The colour of whoever plays an on-field slot in a diagram. */
export function slotColor(d: Diagram, slot: OffSlot): string {
  return posColor(d.rp.cast[slot]);
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

// 7x7 pixel star.
const STAR = ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '##...##'];

/** A starred (gold) or unstarred (dim) pixel star with its top-left at x, y. */
export function drawStar(g: CanvasRenderingContext2D, x: number, y: number, on: boolean, hot = false): void {
  g.fillStyle = on ? '#ffd23f' : hot ? '#8fa0b8' : '#3a4658';
  STAR.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
  });
}

export interface PaintOpts {
  width: number;
  end: End;
  dash?: number[];
  /** The arrow's and tee's size (px). */
  size: number;
  /** A dark edge under the line, so crossing paths stay apart. */
  shadow?: boolean;
  alpha?: number;
}

/** One stroke in screen pixels: the line, then its end (an arrow, a block's tee, or a dot where he sits). */
export function paintPath(g: CanvasRenderingContext2D, pts: { x: number; y: number }[], color: string, o: PaintOpts): void {
  if (pts.length < 2) return;
  g.save();
  g.globalAlpha = o.alpha ?? 1;
  const line = (col: string, w: number) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
    g.stroke();
  };
  g.lineJoin = 'round';
  g.setLineDash(o.dash ?? []);
  if (o.shadow) line('rgba(8,20,12,0.55)', o.width + 2);
  line(color, o.width);
  g.setLineDash([]);
  const b = pts[pts.length - 1];
  const a = pts[pts.length - 2];
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / l;
  const uy = (b.y - a.y) / l;
  const s = o.size;
  g.fillStyle = color;
  g.strokeStyle = color;
  if (o.end === 'arrow') {
    g.beginPath();
    g.moveTo(b.x + ux * s, b.y + uy * s);
    g.lineTo(b.x - ux * s * 0.5 - uy * s, b.y - uy * s * 0.5 + ux * s);
    g.lineTo(b.x - ux * s * 0.5 + uy * s, b.y - uy * s * 0.5 - ux * s);
    g.closePath();
    g.fill();
  } else if (o.end === 'tee') {
    g.lineWidth = Math.max(1.5, o.width);
    g.beginPath();
    g.moveTo(b.x - uy * s, b.y + ux * s);
    g.lineTo(b.x + uy * s, b.y - ux * s);
    g.stroke();
  } else if (o.end === 'dot') {
    const r = Math.max(1.5, s * 0.5);
    g.fillRect(b.x - r, b.y - r, r * 2, r * 2);
  }
  g.restore();
}

/** Every point a diagram draws, for framing it: spots and strokes, minus split-out blockers (pinned to the edge instead). */
export function diagramPoints(d: Diagram): { x: number; y: number; wide: boolean }[] {
  const out: { x: number; y: number; wide: boolean }[] = [];
  for (const [slot, q] of Object.entries(d.spot) as [OffSlot, { x: number; y: number }][]) out.push({ ...q, wide: d.splitBlocker.has(slot) });
  for (const s of d.strokes) for (const q of s.pts) out.push({ ...q, wide: d.splitBlocker.has(s.slot) });
  return out;
}

/** A stroke's look: the carrier's path bold, the line's blocks thin and dim under it, pulls and motion dashed. */
export function strokeStyle(s: Stroke, small: boolean): Omit<PaintOpts, 'end'> {
  const dash = s.kind === 'pull' ? (small ? [2, 1] : [3, 2]) : s.kind === 'motion' ? (small ? [1, 1] : [2, 2]) : s.dash ? (small ? [2, 2] : [3, 2]) : undefined;
  const qbDrop = s.kind === 'qb' && s.dash;
  return {
    width: s.kind === 'carry' ? 2 : 1,
    dash: qbDrop ? (small ? [1, 1] : [2, 2]) : dash,
    size: small ? (s.kind === 'carry' ? 2.5 : 2) : s.kind === 'block' ? 3 : 4,
    alpha: s.kind === 'block' ? (small ? 0.8 : 0.7) : 1,
    shadow: !small && s.kind !== 'block',
  };
}

/**
 * Mini play diagram (offense moving right) inside `b`. Width is squashed like the game view, but each
 * diagram zooms to its own play's spread, so a tight I-Form run reads as well as a four-wide pass.
 */
export function drawMiniPlay(g: CanvasRenderingContext2D, p: PlayDef, b: Box, flip: boolean): void {
  const d = diagramOf(p, flip);
  const by = d.by;
  const pts = diagramPoints(d);
  const half = clamp(Math.max(...pts.filter((q) => !q.wide).map((q) => Math.abs(q.y - by))) + 2, 8, FIELD_W / 2);
  const minX = Math.min(...pts.map((q) => q.x)) - 1;
  const maxX = Math.min(Math.max(...pts.map((q) => q.x)), 40);
  const xScale = Math.min(8, b.w / (maxX + 2 - minX));
  const sx = (x: number) => b.x + (Math.min(x, 40) - minX) * xScale;
  const sy = (y: number) => clamp(b.y + b.h / 2 + ((y - by) / (2 * half)) * b.h, b.y, b.y + b.h);
  g.fillStyle = 'rgba(255,255,255,0.15)';
  g.fillRect(Math.round(sx(0)), b.y, 1, b.h);

  for (const s of d.strokes) {
    let sp = s.pts.map((q) => ({ x: sx(q.x), y: sy(q.y) }));
    if (s.kind === 'block') {
      // A block is a stub a few pixels long at this size.
      const [a, e] = sp;
      const l = Math.hypot(e.x - a.x, e.y - a.y) || 1;
      const k = Math.min(1, 3 / l);
      sp = [a, { x: a.x + (e.x - a.x) * k, y: a.y + (e.y - a.y) * k }];
    }
    paintPath(g, sp, slotColor(d, s.slot), { ...strokeStyle(s, true), end: s.kind === 'block' ? 'tee' : s.end });
  }
  // The players on top: the line small, everyone else a size up.
  for (const [slot, q] of Object.entries(d.spot) as [OffSlot, { x: number; y: number }][]) {
    const ol = d.rp.cast[slot] === slot && !POS_COLORS[slot];
    const n = ol ? 2 : 3;
    g.fillStyle = slotColor(d, slot);
    g.fillRect(Math.round(sx(q.x)) - 1, Math.round(sy(q.y)) - 1, n, n);
  }
}
