import { VIEW_W } from '../engine/constants';
import { wrap } from './teamScreen';
import { text } from './text';

/**
 * A floating box explaining what's under the mouse (the STAFF page's terms; the office draws its own):
 * a gold title and wrapped plain text, above the mouse, or below it near the top, kept on screen.
 */
export interface Tip {
  title: string;
  body: string;
}

export const TIP_DIM = '#5d6b80';

export function drawTooltip(g: CanvasRenderingContext2D, mx: number, my: number, tip: Tip, w = 230): void {
  const lines = tip.body.split('\n').flatMap((p) => wrap(p, Math.floor((w - 16) / 8)));
  const h = 24 + lines.length * 11;
  const x = Math.max(4, Math.min(VIEW_W - w - 4, Math.round(mx - w / 2)));
  let y = my - h - 8;
  if (y < 32) y = my + 14;
  y = Math.max(32, Math.min(346 - h, y));
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fillRect(x + 2, y + 2, w, h);
  g.fillStyle = '#10161f';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#ffd23f';
  g.fillRect(x, y, w, 1);
  text(g, tip.title, x + 8, y + 6, { color: '#ffd23f', shadow: false });
  g.fillStyle = '#26324a';
  g.fillRect(x, y + 17, w, 1);
  lines.forEach((l, i) => text(g, l, x + 8, y + 22 + i * 11, { color: '#d8dde4', shadow: false }));
}

/** A dotted underline under text that explains itself on hover. */
export function dotted(g: CanvasRenderingContext2D, x: number, y: number, chars: number, color = TIP_DIM): void {
  g.fillStyle = color;
  for (let i = 0; i < chars * 8; i += 2) g.fillRect(Math.round(x) + i, Math.round(y) + 9, 1, 1);
}
