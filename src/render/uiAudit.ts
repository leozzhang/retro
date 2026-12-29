import { VIEW_H, VIEW_W } from '../engine/constants';

/**
 * The UI audit (docs/UI.md): while `globalThis.__uiAudit` is set (only the UI tour sets it), every string
 * `text()` draws is recorded as a box in view pixels, every cut `cut()` makes too, and at the end of a frame
 * `endAuditFrame` turns them into flags:
 * - OFF: a string runs past the 640x360 view;
 * - OVERLAP: two different strings' boxes cross (a panel drawn over text hides it, so that pair doesn't count);
 * - COVERED: a panel drawn later hides part of a string but not all of it;
 * - CUT: text cut to fit.
 * Off, this costs one property read a string.
 */

interface Draw {
  s: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Hidden by a panel drawn over it. */
  hidden?: boolean;
}

type Rect = { x0: number; y0: number; x1: number; y1: number };

export interface UiAudit {
  draws: Draw[];
  /** The clip in force (view pixels), as save/restore stack it; only rect clips are followed. */
  clip?: Rect | null;
  clips?: (Rect | null)[];
  lastRect?: Rect | null;
  cuts: string[];
  /** The last finished frame's flags. */
  flags: string[];
  patched?: WeakSet<CanvasRenderingContext2D>;
  /** The screen's canvas: text drawn on others (pre-rendered art) isn't on screen as drawn. */
  main?: HTMLCanvasElement;
  /** Above 0 while scenery draws (`sceneryText`): the field's numbers and names aren't UI. */
  quiet?: number;
  /** This frame's strings cut by `slice(0, n)`: the part kept, and the whole. A drawn string holding a kept part without its whole was cut. */
  slices?: Map<string, string>;
}

/**
 * While the audit runs, `slice(0, n)` on a string remembers what it cut: most cuts in the screens are a
 * slice, and this finds every one that reaches the screen without touching them. Only in the tour.
 */
function watchSlices(): void {
  const proto = String.prototype as unknown as { slice: (a?: number, b?: number) => string; __audited?: boolean };
  if (proto.__audited) return;
  proto.__audited = true;
  const orig = proto.slice;
  proto.slice = function (this: string, a?: number, b?: number): string {
    const out = orig.call(this, a, b);
    const au = uiAudit();
    if (au?.slices && a === 0 && typeof b === 'number' && b >= 0 && out.length >= 4 && out.length < this.length && /[A-Za-z]/.test(out)) au.slices.set(out, String(this));
    return out;
  };
}

/** Draws `f` without auditing its text: the field's yard numbers and end zones are scenery, not UI. */
export function sceneryText<T>(f: () => T): T {
  const a = uiAudit();
  if (!a) return f();
  a.quiet = (a.quiet ?? 0) + 1;
  try {
    return f();
  } finally {
    a.quiet--;
  }
}

export const uiAudit = (): UiAudit | undefined => (globalThis as { __uiAudit?: UiAudit }).__uiAudit;

/** A string drawn at (x, y) top-left-ish (`align` as drawn), `w` wide, `size` tall, under the context's transform. */
export function auditText(g: CanvasRenderingContext2D, a: UiAudit, s: string, x: number, y: number, w: number, size: number, align: CanvasTextAlign): void {
  if (!s.trim() || g.globalAlpha < 0.05 || a.quiet || (a.main && g.canvas !== a.main)) return;
  const left = align === 'center' ? x - w / 2 : align === 'right' || align === 'end' ? x - w : x;
  const m = g.getTransform();
  const k = g.canvas.width / VIEW_W;
  const px = (vx: number, vy: number) => ({ x: (m.a * vx + m.c * vy + m.e) / k, y: (m.b * vx + m.d * vy + m.f) / k });
  const p0 = px(left, y);
  const p1 = px(left + w, y + size);
  let d: Rect = { x0: Math.min(p0.x, p1.x), y0: Math.min(p0.y, p1.y), x1: Math.max(p0.x, p1.x), y1: Math.max(p0.y, p1.y) };
  // Inside a clip, only the part in it shows (and a string wholly outside isn't drawn at all).
  const c = a.clip;
  if (c) {
    d = { x0: Math.max(d.x0, c.x0), y0: Math.max(d.y0, c.y0), x1: Math.min(d.x1, c.x1), y1: Math.min(d.y1, c.y1) };
    if (d.x1 - d.x0 < 2 || d.y1 - d.y0 < 2) return;
  }
  a.draws.push({ s, ...d });
  if (a.slices?.size) for (const [kept, whole] of a.slices) if (s.includes(kept) && !s.includes(whole)) a.cuts.push(`"${s}" (from "${whole}")`);
}

/**
 * Narrower than this is past readable: its layout should give it room. A name at the world file's limit
 * (a 24-letter last name) in a table's column may narrow to here.
 */
export const SQUEEZE_MIN = 0.65;

/** Text narrowed past readable (`fitCell` below `SQUEEZE_MIN`). */
export function auditSqueeze(s: string, k: number): void {
  const a = uiAudit();
  if (a && k < SQUEEZE_MIN) a.cuts.push(`SQUEEZED to ${Math.round(k * 100)}% "${s}"`);
}

export function auditCut(full: string, shown: string): void {
  const a = uiAudit();
  if (a) a.cuts.push(`"${full}" -> "${shown}"`);
}

/** Whether a fill hides what's under it: a hex color, or an rgba with alpha 0.85+, at full global alpha. */
function opaque(g: CanvasRenderingContext2D): boolean {
  if (g.globalAlpha < 0.85 || typeof g.fillStyle !== 'string') return false;
  const f = g.fillStyle;
  if (f.startsWith('#')) return f.length === 7 || f.length === 4;
  const m = /rgba\([^)]*,\s*([\d.]+)\)/.exec(f);
  return m ? Number(m[1]) >= 0.85 : f.startsWith('rgb(');
}

/** A rect in view pixels under the context's transform (no rotation). */
function viewRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): Rect {
  const m = g.getTransform();
  const k = g.canvas.width / VIEW_W;
  const xa = (m.a * x + m.e) / k;
  const xb = (m.a * (x + w) + m.e) / k;
  const ya = (m.d * y + m.f) / k;
  const yb = (m.d * (y + h) + m.f) / k;
  return { x0: Math.min(xa, xb), y0: Math.min(ya, yb), x1: Math.max(xa, xb), y1: Math.max(ya, yb) };
}

/** Starts a frame: forget the last one's draws, and watch the context's panels and clips. */
export function beginAuditFrame(g: CanvasRenderingContext2D): void {
  const a = uiAudit();
  if (!a) return;
  a.draws = [];
  a.cuts = [];
  a.main = g.canvas as HTMLCanvasElement;
  a.slices = new Map();
  watchSlices();
  a.quiet = 0;
  a.clip = null;
  a.clips = [];
  a.patched ??= new WeakSet();
  if (a.patched.has(g)) return;
  a.patched.add(g);
  const { save, restore, clip, rect, beginPath } = g;
  g.save = () => {
    const au = uiAudit();
    au?.clips?.push(au.clip ?? null);
    save.call(g);
  };
  g.restore = () => {
    const au = uiAudit();
    if (au?.clips?.length) au.clip = au.clips.pop() ?? null;
    restore.call(g);
  };
  g.beginPath = () => {
    const au = uiAudit();
    if (au) au.lastRect = null;
    beginPath.call(g);
  };
  g.rect = (x: number, y: number, w: number, h: number) => {
    const au = uiAudit();
    if (au) au.lastRect = viewRect(g, x, y, w, h);
    rect.call(g, x, y, w, h);
  };
  g.clip = ((...args: unknown[]) => {
    const au = uiAudit();
    const r = au?.lastRect;
    if (au && r) {
      const c = au.clip;
      au.clip = c ? { x0: Math.max(c.x0, r.x0), y0: Math.max(c.y0, r.y0), x1: Math.min(c.x1, r.x1), y1: Math.min(c.y1, r.y1) } : r;
    }
    (clip as (...a: unknown[]) => void).apply(g, args);
  }) as typeof g.clip;
  const fill = g.fillRect.bind(g);
  g.fillRect = (x: number, y: number, w: number, h: number) => {
    fill(x, y, w, h);
    const au = uiAudit();
    if (!au || w * h < 150) return;
    // A dim over most of the screen is a modal's backdrop: what's under it steps back.
    if (!opaque(g) && w * h * (g.canvas.width / VIEW_W) ** 2 >= 0.6 * g.canvas.width * g.canvas.height && g.globalAlpha >= 0.3) {
      for (const d of au.draws) d.hidden = true;
      return;
    }
    if (!opaque(g)) return;
    let r = viewRect(g, x, y, w, h);
    const c = au.clip;
    if (c) r = { x0: Math.max(r.x0, c.x0), y0: Math.max(r.y0, c.y0), x1: Math.min(r.x1, c.x1), y1: Math.min(r.y1, c.y1) };
    if (r.x1 <= r.x0 || r.y1 <= r.y0) return;
    // A panel over most of the screen is a page or a modal on top: what's under it is just hidden.
    const modal = (r.x1 - r.x0) * (r.y1 - r.y0) >= 0.6 * VIEW_W * VIEW_H;
    for (const d of au.draws) {
      if (d.hidden || d.x1 <= r.x0 || d.x0 >= r.x1 || d.y1 <= r.y0 || d.y0 >= r.y1) continue;
      const inside = d.x0 >= r.x0 - 1 && d.x1 <= r.x1 + 1 && d.y0 >= r.y0 - 1 && d.y1 <= r.y1 + 1;
      // A panel over the whole string hides it; over part of it, the string is cut by the panel.
      d.hidden = true;
      if (!inside && !modal && (Math.min(d.x1, r.x1) - Math.max(d.x0, r.x0) > 2 && Math.min(d.y1, r.y1) - Math.max(d.y0, r.y0) > 2)) {
        au.cuts.push(`COVERED "${d.s}" by a panel at ${Math.round(r.x0)},${Math.round(r.y0)} ${Math.round(r.x1 - r.x0)}x${Math.round(r.y1 - r.y0)}`);
      }
    }
  };
}

/** Ends a frame: its flags. */
export function endAuditFrame(): void {
  const a = uiAudit();
  if (!a) return;
  const flags: string[] = [];
  const box = (d: Draw) => `${Math.round(d.x0)},${Math.round(d.y0)}-${Math.round(d.x1)},${Math.round(d.y1)}`;
  const shown = a.draws.filter((d) => !d.hidden);
  for (const d of shown) if (d.x0 < -1 || d.x1 > VIEW_W + 1 || d.y0 < -1 || d.y1 > VIEW_H + 1) flags.push(`OFF "${d.s}" at ${box(d)}`);
  for (let i = 0; i < shown.length; i++) {
    const p = shown[i];
    for (let j = i + 1; j < shown.length; j++) {
      const q = shown[j];
      // The same string twice is an outline or a glow; single letters side by side are the title's logo.
      if (p.s === q.s || (p.s.length === 1 && q.s.length === 1)) continue;
      // Two pixels of slack each way: touching rows and the font's side bearings aren't a collision.
      if (Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 2 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 2) {
        flags.push(`OVERLAP "${p.s}" (${box(p)}) x "${q.s}" (${box(q)})`);
      }
    }
  }
  for (const c of a.cuts) flags.push(/^(COVERED|SQUEEZED)/.test(c) ? c : `CUT ${c}`);
  a.flags = [...new Set(flags)];
}
