import { auditCut, auditSqueeze, auditText, uiAudit } from './uiAudit';

export const FONT = '"Press Start 2P", "Courier New", monospace';

export interface TextOpts {
  size?: number;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  shadow?: string | false;
}

export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, o: TextOpts = {}): void {
  const size = o.size ?? 8;
  g.font = `${size}px ${FONT}`;
  g.textAlign = o.align ?? 'left';
  g.textBaseline = o.baseline ?? 'top';
  const rx = Math.round(x);
  const ry = Math.round(y);
  if (o.shadow !== false) {
    g.fillStyle = o.shadow ?? 'rgba(0,0,0,0.75)';
    g.fillText(s, rx + 1, ry + 1);
  }
  g.fillStyle = o.color ?? '#ffffff';
  g.fillText(s, rx, ry);
  const a = uiAudit();
  if (a && (o.baseline ?? 'top') === 'top') auditText(g, a, s, rx, ry, g.measureText(s).width, size, g.textAlign);
}

export function textWidth(g: CanvasRenderingContext2D, s: string, size = 8): number {
  g.font = `${size}px ${FONT}`;
  return g.measureText(s).width;
}

/**
 * Words in lines of at most `n` characters. A word longer than a line is broken across lines (a world's
 * names can be 22 letters with no space).
 */
export function wrap(s: string, n: number): string[] {
  const out: string[] = [];
  let line = '';
  for (let w of s.split(' ').filter(Boolean)) {
    // A word longer than a line starts its own line and breaks at the line's length.
    if (w.length > n && line) {
      out.push(line);
      line = '';
    }
    while (w.length > n) {
      out.push(w.substring(0, n));
      w = w.substring(n);
    }
    if (line && line.length + 1 + w.length > n) {
      out.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  return out;
}

/** The largest of `sizes` at which `s` fits in `maxW` view pixels (the smallest when none does). */
/**
 * `s` wrapped to `n` characters a line at `size`, or at smaller sizes (down to three quarters, more to a line)
 * when it needs more than `maxLines`. Every line is kept: past the smallest size it simply takes more lines.
 * `scale` is the size against `size`, for the caller's line step.
 */
export function wrapFit(s: string, n: number, maxLines: number, size = 8): { lines: string[]; size: number; scale: number } {
  const sizes = size === 8 ? [8, 7, 6] : [size, Math.round((size * 3) / 4)];
  for (const z of sizes) {
    const lines = wrap(s, Math.floor((n * size) / z));
    if (lines.length <= maxLines || z === sizes[sizes.length - 1]) return { lines, size: z, scale: z / size };
  }
  return { lines: wrap(s, n), size, scale: 1 };
}

export function fitSize(g: CanvasRenderingContext2D, s: string, maxW: number, sizes: number[] = [8, 7, 6]): number {
  return sizes.find((z) => textWidth(g, s, z) <= maxW) ?? sizes[sizes.length - 1];
}

/**
 * `s` in `maxW` view pixels: at the largest size that fits (from `opts.size`, default 8, down to 6), and
 * when even 6 doesn't, wrapped onto lines `lineH` apart at size 6. Returns the lines drawn.
 */
export function fitText(g: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, opts: TextOpts & { lineH?: number } = {}): number {
  const big = opts.size ?? 8;
  const size = fitSize(g, s, maxW, [big, big - 1, big - 2].filter((z) => z >= 6));
  if (textWidth(g, s, size) <= maxW) {
    // Smaller type sits lower, so its middle stays where the bigger type's was.
    text(g, s, x, y + Math.floor((big - size) / 2), { ...opts, size });
    return 1;
  }
  const lines = wrap(s, Math.max(1, Math.floor(maxW / 6)));
  lines.forEach((l, i) => text(g, l, x, y + i * (opts.lineH ?? 7), { ...opts, size: 6 }));
  return lines.length;
}

/** The only cut allowed: `s` to `n` characters, recorded for the UI audit when it cuts. */
export function cut(s: string, n: number): string {
  if (s.length <= n) return s;
  const out = s.substring(0, n);
  auditCut(s, out);
  return out;
}

/**
 * `s` in a cell `maxW` wide that can't take a second line (a table's name column): at the largest size from
 * `opts.size` (default 8) down to 6 that fits, and narrowed sideways (to half at most) when even 6 doesn't.
 * Nothing is cut. `align` works as in `text`. Returns the width drawn.
 */
export function fitCell(g: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, opts: TextOpts = {}): number {
  const big = opts.size ?? 8;
  const size = fitSize(g, s, maxW, [big, big - 1, big - 2].filter((z) => z >= 6));
  const w = textWidth(g, s, size);
  const dy = Math.floor((big - size) / 2);
  if (w <= maxW) {
    text(g, s, x, y + dy, { ...opts, size });
    return w;
  }
  const k = Math.max(0.5, maxW / w);
  auditSqueeze(s, k);
  g.save();
  g.translate(x, y + dy);
  g.scale(k, 1);
  text(g, s, 0, 0, { ...opts, size });
  g.restore();
  return w * k;
}

/**
 * Two texts on a row from `x0` to `x1`, one at each end (a header's school and its record, say): each at its
 * own width when both fit with `gap` between, else the row split in proportion to them and each fitted
 * (`fitCell`) to its share.
 */
export function textPair(g: CanvasRenderingContext2D, left: string, right: string, x0: number, x1: number, y: number, lo: TextOpts = {}, ro: TextOpts = {}, gap = 16): void {
  const lw = textWidth(g, left, lo.size ?? 8);
  const rw = textWidth(g, right, ro.size ?? 8);
  const room = x1 - x0 - gap;
  const share = lw + rw <= room ? 1 : room / (lw + rw);
  if (left) fitCell(g, left, x0, y, Math.max(lw * share, room - rw), { ...lo, align: 'left' });
  if (right) fitCell(g, right, x1, y, Math.max(rw * share, room - lw), { ...ro, align: 'right' });
}

/**
 * A person's name for a cell `maxW` wide: whole when it fits at 6 px, else with leading names as initials
 * ("FIRST LAST" to "F. LAST"), else the last word alone. Draw it with `fitCell` or `linkCell`.
 */
export function nameFit(g: CanvasRenderingContext2D, name: string, maxW: number): string {
  const words = name.split(' ').filter(Boolean);
  if (words.length < 2 || textWidth(g, name, 6) <= maxW) return name;
  // "FIRST MIDDLE LAST" -> "F. MIDDLE LAST" -> "F. M. LAST" -> "LAST": the first that fits at 6 px, else the
  // first that fits squeezed a little (fitCell's squeeze), else the last word alone.
  const tries: string[] = [];
  for (let k = 1; k < words.length; k++) {
    const t = [...words.slice(0, k).map((w) => (w.endsWith('.') ? w : `${w[0]}.`)), ...words.slice(k)].join(' ');
    if (tries[tries.length - 1] !== t) tries.push(t);
  }
  if (words.length > 2) tries.push(`${words[0][0]}. ${words[words.length - 1]}`);
  tries.push(words[words.length - 1]);
  return tries.find((t) => textWidth(g, t, 6) <= maxW) ?? tries.find((t) => textWidth(g, t, 6) * 0.7 <= maxW) ?? tries[tries.length - 1];
}
