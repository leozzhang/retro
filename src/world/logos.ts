import type { WorldFile } from './schema';

/**
 * A world's team logos (docs/WORLDFILE.md): PNG data URLs decoded into images, in a browser only (Node
 * has no images; the reports never draw). Display only.
 */
const images = new Map<string, HTMLImageElement>();
let gen = 0;

export function loadLogos(w: WorldFile | null): void {
  images.clear();
  const mine = ++gen;
  if (typeof Image === 'undefined' || !w?.teams) return;
  for (const [id, t] of Object.entries(w.teams)) {
    if (!t.logo) continue;
    const img = new Image();
    img.onload = () => {
      if (mine === gen) images.set(id, img);
    };
    img.src = t.logo;
  }
}

export function hasLogo(teamId: string): boolean {
  return images.has(teamId);
}

/**
 * Draws the team's logo centered on (cx, cy), as big as fits in w x h: whole-number scales when it can,
 * so pixel art stays crisp. False if the team has no logo (the caller draws its own fallback).
 */
export function drawLogo(g: CanvasRenderingContext2D, teamId: string, cx: number, cy: number, w: number, h: number): boolean {
  const img = images.get(teamId);
  if (!img) return false;
  const fit = Math.min(w / img.width, h / img.height);
  const s = fit >= 1 ? Math.floor(fit) : fit;
  const dw = img.width * s;
  const dh = img.height * s;
  const smooth = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, Math.round(cx - dw / 2), Math.round(cy - dh / 2), dw, dh);
  g.imageSmoothingEnabled = smooth;
  return true;
}
