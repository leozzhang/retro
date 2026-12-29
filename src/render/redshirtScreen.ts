import { classLabel } from '../data/athletes';
import { athleteName } from '../data/depth';
import { overall } from '../data/positions';
import { teamById } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import { DEPARTURES } from '../season/departures';
import { depthLabel, pendingAsks } from '../season/redshirts';
import type { SeasonState } from '../season/types';
import { squadFor } from '../season/world';
import { drawHint } from './hud';
import { ovrColor } from './rosterScreen';
import { inBox } from './teamScreen';
import { text, fitCell } from './text';

/**
 * Redshirt requests (season/redshirts.ts): the week's players asking to sit out the year, one screen.
 * Every row starts granted; a click (or its number) turns it to DENY and back. CONFIRM sends the
 * answers as they stand (with none denied, it grants everyone). Esc leaves them on HOME; any still
 * unanswered when the next week runs are granted.
 */

export interface RedshirtView {
  deny: Set<string>;
  mx: number;
  my: number;
}

export const newRedshirtView = (): RedshirtView => ({ deny: new Set(), mx: 0, my: 0 });

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const GOLD = '#ffd23f';
const GREEN = '#7dff9a';
const RED = '#ff7a7a';

const LIST_Y = 78;
const ROW_H = 21;
export const REDSHIRT_ROWS = 10;
export const CONFIRM_BTN = { x: VIEW_W / 2 - 90, y: 316, w: 180, h: 16 };

export function redshirtRowRect(i: number): { x: number; y: number; w: number; h: number } {
  return { x: 40, y: LIST_Y + i * ROW_H, w: VIEW_W - 80, h: ROW_H - 3 };
}

function button(g: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, label: string, v: RedshirtView): void {
  const hot = inBox(b, v.mx, v.my);
  g.fillStyle = hot ? '#3a3010' : '#1f2a3a';
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = GOLD;
  g.fillRect(b.x, b.y, b.w, 1);
  text(g, label, b.x + b.w / 2, b.y + 4, { align: 'center', color: hot ? GOLD : '#ffffff', shadow: false });
}

export function drawRedshirts(g: CanvasRenderingContext2D, s: SeasonState, v: RedshirtView): void {
  const team = teamById(s.config.userTeamId);
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, VIEW_W, 360);
  g.fillStyle = team.colors.primary;
  g.fillRect(0, 0, VIEW_W, 30);
  text(g, 'REDSHIRT REQUESTS', 10, 6, { size: 8 });
  text(g, `WEEK ${s.week}: PLAYERS ASKING TO SIT OUT THE YEAR`, 10, 18, { color: '#e6e6e6' });
  const asks = pendingAsks(s);
  text(g, 'GRANT: HE SITS THE REST OF THE YEAR, GROWS ON THE SCOUT', VIEW_W / 2, 40, { align: 'center', color: SOFT, shadow: false });
  text(g, 'TEAM AND KEEPS THE YEAR. DENY: HE CAN PLAY, BUT IT STINGS.', VIEW_W / 2, 51, { align: 'center', color: SOFT, shadow: false });
  const byId = new Map(squadFor(s, s.config.userTeamId).athletes.map((a) => [a.id, a]));
  text(g, 'PLAYER', 72, LIST_Y - 12, { color: DIM, shadow: false });
  text(g, 'CLASS  OVR  CHART     GAMES', 300, LIST_Y - 12, { color: DIM, shadow: false });
  asks.slice(0, REDSHIRT_ROWS).forEach((ask, i) => {
    const a = byId.get(ask.id);
    if (!a) return;
    const r = redshirtRowRect(i);
    const denied = v.deny.has(ask.id);
    const hot = inBox(r, v.mx, v.my);
    g.fillStyle = hot ? '#1f2a3a' : '#141b26';
    g.fillRect(r.x, r.y, r.w, r.h);
    g.fillStyle = denied ? RED : GREEN;
    g.fillRect(r.x, r.y, 2, r.h);
    const y = r.y + 6;
    text(g, `${i + 1}`, r.x + 10, y, { color: DIM, shadow: false });
    fitCell(g, `${a.pos} ${athleteName(a).toUpperCase()}`, r.x + 32, y, 208, { color: '#ffffff', shadow: false });
    text(g, classLabel(a), 300, y, { color: SOFT, shadow: false });
    const o = overall(a.r, a.pos);
    text(g, `${o}`, 356, y, { color: ovrColor(o), shadow: false });
    text(g, depthLabel(ask.depth, a.pos), 396, y, { color: SOFT, shadow: false });
    text(g, `${s.teamState[s.config.userTeamId]?.progress?.[a.id]?.gp ?? 0}/${DEPARTURES.redshirtGames}`, 476, y, { color: SOFT, shadow: false });
    text(g, denied ? 'DENY' : 'GRANT', r.x + r.w - 10, y, { align: 'right', color: denied ? RED : GREEN, shadow: false });
  });
  if (asks.length > REDSHIRT_ROWS) text(g, `+${asks.length - REDSHIRT_ROWS} MORE: GRANTED`, VIEW_W / 2, LIST_Y + REDSHIRT_ROWS * ROW_H + 2, { align: 'center', color: DIM, shadow: false });
  text(g, 'ESC: DECIDE LATER FROM HOME. UNANSWERED BY NEXT WEEK, ALL ARE GRANTED.', VIEW_W / 2, CONFIRM_BTN.y - 12, { align: 'center', color: DIM, shadow: false });
  button(g, CONFIRM_BTN, v.deny.size ? `CONFIRM (${v.deny.size} DENIED)` : 'CONFIRM', v);
  drawHint(g, '1-9, 0 OR CLICK: GRANT/DENY  ENTER: CONFIRM  ESC: DECIDE LATER');
}
