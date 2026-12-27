import { teamById } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import { MEETING_TITLE, staffReport, suggest } from '../season/planSuggest';
import { DEFAULT_PLAN } from '../season/recruitPlan';
import type { SeasonState, StaffMeeting } from '../season/types';
import { drawHint } from './hud';
import { drawPlan, planHint, wrap, type PlanView } from './planScreen';
import { inBox } from './teamScreen';
import { text } from './text';

/**
 * A staff recruiting meeting (docs/RECRUIT_PLAN.md): SPRING as the season opens, MIDSEASON after week 6,
 * PORTAL as the portal opens. First the staff's read and their suggested priorities, with three answers
 * (take their priorities, go over the plan, keep it as it is); going over it opens the plan itself, the
 * same rows as the recruit screen's PLAN tab.
 */

export interface StaffMeetingView {
  page: 0 | 1;
  mx: number;
  my: number;
  note: string;
}

export const newStaffMeetingView = (): StaffMeetingView => ({ page: 0, mx: 0, my: 0, note: '' });

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const GOLD = '#ffd23f';
const GREEN = '#7dff9a';
const ORANGE = '#ff9f43';

export const MEETING_ANSWERS = ['TAKE THEIR PRIORITIES', 'GO OVER THE PLAN', 'KEEP THE PLAN'];
export const MEETING_ANSWER_BTNS = MEETING_ANSWERS.map((_, i) => ({ x: 20 + i * 204, y: 312, w: 192, h: 18 }));
export const MEETING_DONE_BTN = { x: VIEW_W / 2 - 90, y: 316, w: 180, h: 16 };

function button(g: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, label: string, v: StaffMeetingView): void {
  const hot = inBox(b, v.mx, v.my);
  g.fillStyle = hot ? '#3a3010' : '#1f2a3a';
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = GOLD;
  g.fillRect(b.x, b.y, b.w, 1);
  text(g, label, b.x + b.w / 2, b.y + Math.floor((b.h - 8) / 2) + 1, { align: 'center', color: hot ? GOLD : '#ffffff', shadow: false });
}

/** When it is, and what it decides, under the title. */
const WHEN: Record<StaffMeeting['kind'], string> = {
  spring: 'THE NEW CLASS: SET THE PLAN BEFORE THE SUMMER CAMPS AND VISITS',
  mid: 'HALFWAY THROUGH THE SEASON: WHERE THE CLASS STANDS',
  portal: 'THE PORTAL OPENS: WHAT DEPARTURES TOOK AND WHO TO HUNT',
};

export function drawStaffMeeting(g: CanvasRenderingContext2D, s: SeasonState, mtg: StaffMeeting, v: StaffMeetingView, plan: PlanView): void {
  const team = teamById(s.config.userTeamId);
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, VIEW_W, 360);
  g.fillStyle = team.colors.primary;
  g.fillRect(0, 0, VIEW_W, 30);
  text(g, MEETING_TITLE[mtg.kind], 10, 6, { size: 8 });
  text(g, WHEN[mtg.kind], 10, 18, { color: '#dde6f0', shadow: false });
  if (v.page === 1) {
    drawPlan(g, s, plan, v.mx, v.my, 38);
    button(g, MEETING_DONE_BTN, 'DONE', v);
    drawHint(g, v.note || `${planHint().replace('A/D: TAB  ', '').replace('ESC: HUB', 'ENTER: DONE')}`);
    return;
  }
  let y = 42;
  text(g, 'THE STAFF\'S READ', 10, y, { color: DIM, shadow: false });
  for (const l of staffReport(s, mtg.kind)) {
    for (const part of wrap(l.t, 76)) {
      y += 12;
      text(g, part, 10, y, { color: l.tone === 'good' ? GREEN : l.tone === 'bad' ? ORANGE : '#ffffff', shadow: false });
    }
  }
  y += 22;
  const sug = suggest(s);
  const cur = s.teamState[s.config.userTeamId]?.rplan ?? DEFAULT_PLAN;
  text(g, sug.length ? 'THE STAFF SUGGESTS' : 'THE STAFF HAS NO PRIORITIES TO SUGGEST', 10, y, { color: DIM, shadow: false });
  for (const x of sug) {
    const have = (cur.pri?.[x.pos] ?? 0) === x.pri;
    wrap(`${x.pri > 0 ? 'MUST-GET' : 'LIGHT'}  ${x.why}`, 72).forEach((part, i) => {
      y += 12;
      text(g, part, i ? 26 : 10, y, { color: x.pri > 0 ? GOLD : SOFT, shadow: false });
      if (have && !i) text(g, 'SET', VIEW_W - 10, y, { align: 'right', color: GREEN, shadow: false });
    });
  }
  const set = Object.entries(cur.pri ?? {}).filter(([, n]) => n);
  y += 22;
  for (const part of wrap(`YOUR PRIORITIES NOW: ${set.length ? set.map(([p, n]) => `${p} ${n! > 0 ? 'MUST-GET' : 'LIGHT'}`).join(', ') : 'NONE'}`, 76)) {
    text(g, part, 10, y, { color: SOFT, shadow: false });
    y += 12;
  }
  text(g, 'MUST-GET: 1.5X THE SPOTS, WORKED FIRST. LIGHT: HALF. THE TOTAL STAYS THE SAME', 10, y, { color: DIM, shadow: false });
  MEETING_ANSWERS.forEach((t, i) => button(g, MEETING_ANSWER_BTNS[i], `${i + 1} ${t}`, v));
  drawHint(g, v.note || '1-3: ANSWER  ESC: KEEP THE PLAN (IT CAN CHANGE ANY TIME ON RECRUIT: PLAN)');
}
