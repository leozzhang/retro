import type { Position } from '../data/positions';
import { VIEW_W } from '../engine/constants';
import { suggest } from '../season/planSuggest';
import { BUCKET_LABEL, BUCKETS, DEFAULT_PLAN, DIALS, hoursOf, PLAN, staffTime, TRAIT_LABEL, TRAITS, type DialId } from '../season/recruitPlan';
import type { RecruitPlan, SeasonState } from '../season/types';
import { drawHint } from './hud';
import { inBox } from './teamScreen';
import { text, wrapFit } from './text';

/** A bucket's name for a narrow segment of the hours bar. */
const BUCKET_SHORT: Record<(typeof BUCKETS)[number], string> = { contacts: 'CONT', eval: 'EVAL', travel: 'TRVL', visits: 'VIS', portal: 'PORT' };

/**
 * The recruiting plan (season/recruitPlan.ts, docs/RECRUIT_PLAN.md): the recruit screen's PLAN tab and the
 * staff meetings. One row a dial, then the trait emphases by side and the priorities by position; under
 * them, what the chosen step does, the STAFF WEEK (a position coach's hours by bucket, and what moved),
 * the numbers it comes to, and the staff's suggestions.
 */

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const ACCENT = '#9ad7ff';
const GOLD = '#ffd23f';
const GREEN = '#7dff9a';
const ORANGE = '#ff9f43';

/** The plan's rows: the dials, then OFFENSE and DEFENSE traits, then the priorities. */
export type PlanRow = { kind: 'dial'; id: DialId } | { kind: 'trait'; side: 'off' | 'def' } | { kind: 'pri' };
export const PLAN_ROWS: PlanRow[] = [...DIALS.map((d) => ({ kind: 'dial' as const, id: d.id })), { kind: 'trait', side: 'off' }, { kind: 'trait', side: 'def' }, { kind: 'pri' }];
/** Positions a priority can be set on. */
export const PRI_POS: Position[] = ['QB', 'HB', 'WR', 'TE', 'OT', 'OG', 'C', 'DE', 'DT', 'OLB', 'MLB', 'CB', 'FS', 'SS'];
export const PRI_STEPS = ['LIGHT', 'NORMAL', 'MUST-GET'];

export interface PlanView {
  row: number;
  pos: number;
}

const ROW_Y = 66;
const ROW_H = 14;
const CHIP_X = 130;

/** The labels a row offers, and which is chosen. */
export function rowSteps(plan: RecruitPlan, row: PlanRow, pos?: Position): { label: string; steps: string[]; at: number } {
  if (row.kind === 'dial') {
    const d = DIALS.find((x) => x.id === row.id)!;
    return { label: d.label, steps: d.steps, at: plan[row.id] };
  }
  if (row.kind === 'trait') {
    const t = plan.traits?.[row.side] ?? 'none';
    return { label: row.side === 'off' ? 'OFFENSE TRAIT' : 'DEFENSE TRAIT', steps: TRAITS.map((x) => TRAIT_LABEL[x]), at: TRAITS.indexOf(t) };
  }
  return { label: 'PRIORITIES', steps: PRI_STEPS, at: (plan.pri?.[pos ?? 'QB'] ?? 0) + 1 };
}

/** A step chip on a dial or trait row; the priorities row has a chip a position. */
export function planChipRect(row: number, i: number): { x: number; y: number; w: number; h: number } {
  const r = PLAN_ROWS[row];
  const y = ROW_Y + row * ROW_H - 2;
  if (r.kind === 'pri') {
    return { x: CHIP_X + i * 36, y, w: 33, h: ROW_H - 2 };
  }
  const steps = r.kind === 'dial' ? DIALS.find((d) => d.id === r.id)!.steps : TRAITS.map((x) => TRAIT_LABEL[x]);
  let x = CHIP_X;
  for (let j = 0; j < i; j++) x += steps[j].length * 8 + 12;
  return { x, y, w: steps[i].length * 8 + 8, h: ROW_H - 2 };
}

/** The row and chip under the mouse, if any. */
export function planChipAt(x: number, y: number): { row: number; i: number } | undefined {
  for (let row = 0; row < PLAN_ROWS.length; row++) {
    const r = PLAN_ROWS[row];
    const n = r.kind === 'pri' ? PRI_POS.length : r.kind === 'dial' ? DIALS.find((d) => d.id === r.id)!.steps.length : TRAITS.length;
    for (let i = 0; i < n; i++) if (inBox(planChipRect(row, i), x, y)) return { row, i };
  }
  return undefined;
}

/** A row's step set: the plan with it moved. */
export function setStep(plan: RecruitPlan, row: PlanRow, step: number, pos?: Position): RecruitPlan {
  const p: RecruitPlan = { ...plan, ...(plan.traits ? { traits: { ...plan.traits } } : {}), ...(plan.pri ? { pri: { ...plan.pri } } : {}) };
  if (row.kind === 'dial') {
    const d = DIALS.find((x) => x.id === row.id)!;
    p[row.id] = Math.max(0, Math.min(d.steps.length - 1, step));
  } else if (row.kind === 'trait') {
    p.traits = { ...(p.traits ?? {}), [row.side]: TRAITS[Math.max(0, Math.min(TRAITS.length - 1, step))] };
  } else if (pos) {
    p.pri = { ...(p.pri ?? {}), [pos]: Math.max(-1, Math.min(1, step - 1)) };
  }
  return p;
}

/** CLASS MIX sets the spots the class holds for the portal: it can change until the portal opens. */
export const mixLocked = (s: SeasonState) => s.phase === 'offseason' && s.offseason?.stage !== 'carousel' && s.offseason?.stage !== 'departures';

/** What the chosen step does, in a line or two. */
function says(plan: RecruitPlan, row: PlanRow, pos: Position): string {
  if (row.kind === 'dial') return DIALS.find((d) => d.id === row.id)!.says[plan[row.id]];
  if (row.kind === 'trait') {
    const t = plan.traits?.[row.side] ?? 'none';
    const side = row.side === 'off' ? 'OFFENSIVE' : 'DEFENSIVE';
    return t === 'none' ? `NO EMPHASIS: ${side} PROSPECTS BY OVERALL AND CEILING`
      : `${side} PROSPECTS STRONG IN ${TRAIT_LABEL[t]} COUNT MORE. SUMMER CAMPS SHARPEN THE READ ON THEM AND BLUR THE REST A LITTLE`;
  }
  const v = plan.pri?.[pos] ?? 0;
  return v > 0 ? `${pos} IS A MUST-GET: ${PLAN.pri.need[1]}X THE SPOTS, ITS COACH WORKS THEM FIRST, AND THE PORTAL HUNTS IT. OTHER POSITIONS GIVE UP THE SPOTS`
    : v < 0 ? `${pos} IS LIGHT: ${PLAN.pri.need[-1]}X THE SPOTS. THEY GO TO THE OTHER POSITIONS` : `${pos}: THE USUAL SHARE OF THE CLASS`;
}

/** The shared wrap (render/text.ts), kept here for this file's importers. */
export { wrap } from './text';

export function drawPlan(g: CanvasRenderingContext2D, s: SeasonState, v: PlanView, mx: number, my: number, top = 52): void {
  const plan = s.teamState[s.config.userTeamId]?.rplan ?? DEFAULT_PLAN;
  text(g, 'YOUR STAFF\'S STANDING ORDERS. EVERY CHANGE MOVES THEIR TIME; NONE ADDS ANY.', 10, top, { color: DIM, shadow: false });
  const pos = PRI_POS[v.pos];
  PLAN_ROWS.forEach((r, row) => {
    const y = ROW_Y + row * ROW_H;
    const on = row === v.row;
    const { label, steps, at } = rowSteps(plan, r, pos);
    const locked = r.kind === 'dial' && r.id === 'mix' && mixLocked(s);
    text(g, label, 10, y, { color: on ? GOLD : SOFT, shadow: false });
    if (r.kind === 'pri') {
      PRI_POS.forEach((p, i) => {
        const b = planChipRect(row, i);
        const pv = plan.pri?.[p] ?? 0;
        g.fillStyle = on && i === v.pos ? '#2a3a52' : inBox(b, mx, my) ? '#1a2433' : '#141b26';
        g.fillRect(b.x, b.y, b.w, b.h);
        text(g, p, b.x + b.w / 2, b.y + 3, { align: 'center', color: pv > 0 ? GOLD : pv < 0 ? DIM : '#ffffff', shadow: false });
      });
      return;
    }
    steps.forEach((t, i) => {
      const b = planChipRect(row, i);
      g.fillStyle = i === at ? '#2a3a52' : inBox(b, mx, my) ? '#1a2433' : '#141b26';
      g.fillRect(b.x, b.y, b.w, b.h);
      text(g, t, b.x + 4, b.y + 3, { color: i === at ? (locked ? SOFT : GOLD) : DIM, shadow: false });
    });
    if (locked) text(g, 'SET (THE PORTAL IS OPEN)', VIEW_W - 10, y, { align: 'right', color: DIM, shadow: false });
  });
  // What the chosen row's step does.
  let y = ROW_Y + PLAN_ROWS.length * ROW_H + 4;
  const row = PLAN_ROWS[v.row];
  const head = row.kind === 'pri' ? `${pos}: ${PRI_STEPS[(plan.pri?.[pos] ?? 0) + 1]}` : rowSteps(plan, row).steps[rowSteps(plan, row).at];
  const said = wrapFit(`${head}. ${says(plan, row, pos)}`, 76, 2);
  for (const l of said.lines) {
    text(g, l, 10, y, { color: ACCENT, shadow: false, size: said.size });
    y += Math.round(10 * said.scale);
  }
  // The staff week: a position coach's hours by bucket, and what the plan moved.
  y += 4;
  const h = hoursOf(plan);
  const total = BUCKETS.reduce((a, b) => a + h[b], 0);
  text(g, `STAFF WEEK: ${total} HOURS A POSITION COACH`, 10, y, { color: DIM, shadow: false });
  y += 11;
  const W = VIEW_W - 20;
  const colors = ['#3d6fa8', '#6a4fa0', '#3f8a6a', '#a8763d', '#a84f5d'];
  let x = 10;
  BUCKETS.forEach((b, i) => {
    const w = Math.round((W * h[b]) / total);
    g.fillStyle = colors[i];
    if (w > 0) g.fillRect(x, y, w - 1, 10);
    const d = h[b] - PLAN.hours[b];
    // The longest label that fits the segment: the bucket's name, its short name, or the hours alone.
    const tail = `${h[b]}${d ? (d > 0 ? ` +${d}` : ` ${d}`) : ''}`;
    const label = [`${BUCKET_LABEL[b]} ${tail}`, `${BUCKET_SHORT[b]} ${tail}`, tail].find((t) => t.length * 8 + 6 <= w);
    if (label) text(g, label, x + 3, y + 2, { color: d > 0 ? GREEN : d < 0 ? ORANGE : '#ffffff', shadow: false });
    x += w;
  });
  y += 15;
  const t = staffTime(plan);
  text(g, `HIGH SCHOOL: ${t.contacts} CONTACTS A WEEK A COACH, ${t.summerVisits} SUMMER VISITS A ROUND, ${t.inHomes} IN-HOMES`, 10, y, { color: SOFT, shadow: false });
  y += 10;
  text(g, `PORTAL: ${t.hold} SPOTS HELD, ${t.portal.coachTargets} TARGETS A COACH, ${t.portal.calls} CALLS, ${t.portal.visits} VISITS A ROUND`, 10, y, { color: SOFT, shadow: false });
  // The staff's suggestions.
  y += 14;
  const sug = suggest(s);
  text(g, sug.length ? 'THE STAFF SUGGESTS (R: TAKE THEIR PRIORITIES)' : 'THE STAFF HAS NO PRIORITIES TO SUGGEST', 10, y, { color: DIM, shadow: false });
  for (const x2 of sug.slice(0, 3)) {
    y += 10;
    const have = (plan.pri?.[x2.pos] ?? 0) === x2.pri;
    text(g, `${x2.pri > 0 ? 'MUST-GET' : 'LIGHT'} ${x2.why}`, 10, y, { color: have ? DIM : x2.pri > 0 ? GOLD : SOFT, shadow: false });
  }
}

export function planHint(): string {
  return 'A/D: TAB  W/S: ROW  1-4: STEP  Q/E: POSITION  R: STAFF PRIORITIES  ESC: HUB';
}

/** Draw the tab's hint (for the recruit screen). */
export function drawPlanHint(g: CanvasRenderingContext2D, note: string): void {
  drawHint(g, note || planHint());
}
