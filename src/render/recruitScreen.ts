import { fitText, simCulture } from '../season/culture';
import { coachName, GROUPS, type Group } from '../data/coaches';
import { athleteName } from '../data/depth';
import { heightLabel } from '../data/athletes';
import { TEAM_STATE } from '../data/fbs/geo';
import { prospect, WANT_LABEL, type Prospect } from '../data/recruits';
import { teamById } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import { groupOf } from '../season/emphasis';
import {
  classRanks, coachPipe, coverage, evaluation, inHomeCap, inHomeOpen, knownWants, marketRank, nextHomeGame, offerCap, offerCounts, passed, pipeLabel, portalHold, recruitClass,
  recruitRace, RECRUITING, RSTANDING_LABEL, standingOf3, statusOf, topSchools, visitGame, type RecruitRace, type RStanding,
  prospectLean,
} from '../season/recruiting';
import type { SeasonState } from '../season/types';
import { staffFor } from '../season/world';
import { churnLine, coordLine } from '../season/coordDraw';
import { drawHint } from './hud';
import { drawPlan, drawPlanHint } from './planScreen';
import { inBox } from './teamScreen';
import { text, fitCell, nameFit, textPair } from './text';
import { coachLink, linkRun } from './links';

/**
 * HS recruiting (season/recruiting.ts): the BOARD your staff works (stars, rank, your standing, the race,
 * his top schools, and the coach's evaluation in words), SEARCH (the national class), and the CLASS
 * (commits and signees, each position as the staff is working it, the spots held for the portal, and the
 * national class rankings). Your staff always recruits; your moves (offer, visit, in-home, priority,
 * pass) sit on top, and it recruits around them. In the offseason's signing stage, after the portal, it's national signing day: Space runs
 * it, then starts the next season.
 */

export const RECRUIT_TABS = ['BOARD', 'SEARCH', 'CLASS', 'PLAN'] as const;
export const GROUP_CHIPS: ('ALL' | Group)[] = ['ALL', ...GROUPS];
/** SEARCH filters: everyone, prospects still open, from your state, from your staff's pipelines. */
export const SEARCH_FILTERS = ['ALL', 'OPEN', 'IN-STATE', 'PIPELINE'] as const;

export interface RecruitView {
  tab: number;
  chip: number;
  filter: number;
  sel: number;
  top: number;
  mx: number;
  my: number;
  note: string;
  /** The PLAN tab's row and priority position (render/planScreen.ts). */
  prow: number;
  ppos: number;
}

export const newRecruitView = (s: SeasonState): RecruitView => ({ tab: s.offseason?.stage === 'signing' && s.offseason.round ? 2 : 0, chip: 0, filter: 1, sel: 0, top: 0, mx: 0, my: 0, note: '', prow: 0, ppos: 0 });

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const ACCENT = '#9ad7ff';
const GOLD = '#ffd23f';
const GREEN = '#7dff9a';
const ORANGE = '#ff9f43';

const TAB_Y = 32;
const TAB_H = 14;
const CHIP_Y = 50;
const CHIP_H = 11;
const LIST_Y = 76;
const LINE = 11;
export const RECRUIT_ROWS = 14;
const CARD_Y = LIST_Y + RECRUIT_ROWS * LINE + 4;

const STANDING_COLOR: Record<RStanding, string> = { high: GREEN, list: ACCENT, luke: ORANGE, not: DIM };

export const RECRUIT_ADVANCE = { x: VIEW_W - 124, y: 5, w: 116, h: 13 };

/** The card's buttons: BOARD and SEARCH. */
export const RECRUIT_ACTIONS = ['OFFER', 'VISIT', 'IN-HOME', 'PRIORITY', 'PASS'] as const;

export function recruitActionRect(i: number): { x: number; y: number; w: number; h: number } {
  return { x: VIEW_W - 136, y: CARD_Y + 2 + i * 15, w: 130, h: 13 };
}

export function recruitTabAt(x: number, y: number): number {
  if (y < TAB_Y || y >= TAB_Y + TAB_H) return -1;
  const i = Math.floor(x / (VIEW_W / RECRUIT_TABS.length));
  return i >= 0 && i < RECRUIT_TABS.length ? i : -1;
}

export function groupChipRect(i: number): { x: number; y: number; w: number; h: number } {
  let x = 8;
  for (let j = 0; j < i; j++) x += GROUP_CHIPS[j].length * 8 + 8 + 3;
  return { x, y: CHIP_Y, w: GROUP_CHIPS[i].length * 8 + 8, h: CHIP_H };
}

export const FILTER_BTN = { x: VIEW_W - 108, y: CHIP_Y, w: 100, h: CHIP_H };

export function recruitRowRect(i: number): { x: number; y: number; w: number; h: number } {
  return { x: 4, y: LIST_Y + i * LINE - 2, w: VIEW_W - 8, h: LINE };
}

const signing = (s: SeasonState) => s.phase === 'offseason' && s.offseason?.stage === 'signing';
const signed = (s: SeasonState) => signing(s) && (s.offseason?.round ?? 0) > 0;

/** The rows a tab lists, as prospect ids: the board (your class first on CLASS), or the national class filtered. */
export function recruitRows(s: SeasonState, v: Pick<RecruitView, 'tab' | 'chip' | 'filter'>): string[] {
  const rs = s.recruiting;
  if (!rs) return [];
  const u = s.config.userTeamId;
  const chip = GROUP_CHIPS[v.chip];
  const inChip = (p: Prospect) => chip === 'ALL' || groupOf(p.pos) === chip;
  const tab = RECRUIT_TABS[v.tab];
  if (tab === 'CLASS') {
    return recruitClass(s).filter((p) => rs.commits[p.id] === u && inChip(p)).map((p) => p.id);
  }
  if (tab === 'BOARD') {
    const top = new Set(rs.top);
    return (rs.boards[u] ?? [])
      .map((id) => prospect(id)!)
      .filter((p) => inChip(p) && statusOf(s, p.id).kind !== 'gone')
      .sort((a, b) => Number(top.has(b.id)) - Number(top.has(a.id)) || a.rank - b.rank)
      .map((p) => p.id);
  }
  const f = SEARCH_FILTERS[v.filter];
  const home = TEAM_STATE[u] ?? '';
  const pipes = f === 'PIPELINE' ? userPipes(s) : undefined;
  return recruitClass(s)
    .filter((p) => {
      if (!inChip(p)) return false;
      if (f === 'OPEN') return statusOf(s, p.id).kind === 'open';
      if (f === 'IN-STATE') return p.a.hometown.state === home;
      if (f === 'PIPELINE') return (pipes!.get(groupOf(p.pos))?.[p.a.hometown.state] ?? 0) >= 0.2 || (s.teamState[u]?.pipe?.[p.a.hometown.state] ?? 0) >= 0.2;
      return true;
    })
    .map((p) => p.id);
}


function userPipes(s: SeasonState): Map<Group, Record<string, number>> {
  const staff = staffFor(s, s.config.userTeamId);
  return new Map(GROUPS.map((g) => [g, coachPipe(s, staff[g].id)]));
}

function budget(s: SeasonState): string {
  const rs = s.recruiting!;
  const u = s.config.userTeamId;
  const n = offerCounts(s);
  const g = nextHomeGame(s);
  const visits = g ? `VISITS ${(rs.visits[g.id] ?? []).length}/${RECRUITING.visit.n} WK ${g.week}` : 'NO HOME GAMES LEFT';
  const homes = inHomeOpen(s) ? `IN-HOMES ${(rs.homes[u] ?? []).length}/${inHomeCap(s, u)}` : 'IN-HOMES FROM WK 15';
  return `OFFERS: YOURS ${n.hc}, STAFF ${n.staff} OF ${offerCap(s)}  ${visits}  ${homes}`;
}

export function drawRecruit(g: CanvasRenderingContext2D, s: SeasonState, v: RecruitView): void {
  const team = teamById(s.config.userTeamId);
  const rs = s.recruiting;
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, VIEW_W, 360);
  g.fillStyle = team.colors.primary;
  g.fillRect(0, 0, VIEW_W, 30);
  if (!rs) {
    text(g, 'NO RECRUITING CYCLE', 10, 6, { size: 8 });
    drawHint(g, 'ESC: HUB');
    return;
  }
  const title = signing(s) ? `${rs.cls} CLASS: NATIONAL SIGNING DAY` : `RECRUITING THE CLASS OF ${rs.cls}`;
  text(g, title, 10, 6, { size: 8 });
  const sub = signed(s) ? 'THE CLASS IS IN. NEXT: THE NEW SEASON' : budget(s);
  text(g, sub, 10, 18, { color: '#e6e6e6' });
  if (signing(s)) {
    g.fillStyle = inBox(RECRUIT_ADVANCE, v.mx, v.my) ? '#2a3a52' : '#1f2a3a';
    g.fillRect(RECRUIT_ADVANCE.x, RECRUIT_ADVANCE.y, RECRUIT_ADVANCE.w, RECRUIT_ADVANCE.h);
    fitCell(g, signed(s) ? 'NEXT SEASON' : 'SIGNING DAY', RECRUIT_ADVANCE.x + RECRUIT_ADVANCE.w / 2, RECRUIT_ADVANCE.y + 3, RECRUIT_ADVANCE.w - 8, { align: 'center', color: GOLD, shadow: false });
  }
  const tw = VIEW_W / RECRUIT_TABS.length;
  RECRUIT_TABS.forEach((t, i) => {
    const on = i === v.tab;
    if (on) {
      g.fillStyle = '#1f2a3a';
      g.fillRect(i * tw, TAB_Y, tw, TAB_H);
    }
    text(g, t, i * tw + tw / 2, TAB_Y + 3, { align: 'center', color: on ? GOLD : SOFT, shadow: false });
  });
  if (RECRUIT_TABS[v.tab] === 'PLAN') {
    drawPlan(g, s, { row: v.prow, pos: v.ppos }, v.mx, v.my);
    drawPlanHint(g, v.note);
    return;
  }
  GROUP_CHIPS.forEach((c, i) => {
    const r = groupChipRect(i);
    const on = i === v.chip;
    g.fillStyle = on ? '#2a3a52' : inBox(r, v.mx, v.my) ? '#1a2433' : '#141b26';
    g.fillRect(r.x, r.y, r.w, r.h);
    text(g, c, r.x + 4, r.y + 2, { color: on ? GOLD : SOFT, shadow: false });
  });
  if (RECRUIT_TABS[v.tab] === 'SEARCH') {
    g.fillStyle = inBox(FILTER_BTN, v.mx, v.my) ? '#2a3a52' : '#1f2a3a';
    g.fillRect(FILTER_BTN.x, FILTER_BTN.y, FILTER_BTN.w, FILTER_BTN.h);
    text(g, `R: ${SEARCH_FILTERS[v.filter]}`, FILTER_BTN.x + FILTER_BTN.w / 2, FILTER_BTN.y + 2, { align: 'center', color: ACCENT, shadow: false });
  }
  if (RECRUIT_TABS[v.tab] === 'CLASS') drawClass(g, s, v);
  else drawList(g, s, v);
}

// RK fits a four-digit rank (the class runs past 1,000).
const cols = { stars: 8, rk: 54, name: 94, pos: 212, home: 242, stand: 370, status: 490, flag: 596 };

function drawList(g: CanvasRenderingContext2D, s: SeasonState, v: RecruitView): void {
  const rs = s.recruiting!;
  const u = s.config.userTeamId;
  const ids = recruitRows(s, v);
  const heads: Record<keyof typeof cols, string> = { stars: 'STAR', rk: 'RK', name: 'NAME', pos: 'POS', home: 'HOMETOWN', stand: 'YOUR STANDING', status: 'STATUS', flag: '' };
  for (const [k, x] of Object.entries(cols)) text(g, heads[k as keyof typeof cols], x, LIST_Y - 12, { color: DIM, shadow: false });
  if (!ids.length) {
    const msg = RECRUIT_TABS[v.tab] === 'BOARD' ? 'NOBODY ON THE BOARD HERE. YOUR STAFF BUILDS IT AS THE CYCLE RUNS' : 'NOBODY MATCHES';
    text(g, msg, VIEW_W / 2, 120, { align: 'center', color: SOFT });
  }
  const offered = new Set(rs.offers[u] ?? []);
  const own = new Set(rs.hc?.offers ?? []);
  const top = new Set(rs.top);
  ids.slice(v.top, v.top + RECRUIT_ROWS).forEach((id, i) => {
    const p = prospect(id)!;
    const y = LIST_Y + i * LINE;
    const r = recruitRowRect(i);
    if (v.top + i === v.sel) {
      g.fillStyle = '#1f2a3a';
      g.fillRect(r.x, r.y, r.w, r.h);
    } else if (inBox(r, v.mx, v.my)) {
      g.fillStyle = '#151c27';
      g.fillRect(r.x, r.y, r.w, r.h);
    }
    text(g, '*'.repeat(p.stars), cols.stars, y, { color: p.stars >= 5 ? GOLD : p.stars === 4 ? GREEN : SOFT, shadow: false });
    text(g, String(p.rank), cols.rk, y, { color: SOFT, shadow: false });
    fitCell(g, `${p.a.first[0]}. ${p.a.last}`.toUpperCase(), cols.name, y, 112, { color: top.has(id) ? GOLD : '#ffffff', shadow: false });
    text(g, p.pos, cols.pos, y, { color: SOFT, shadow: false });
    fitCell(g, `${p.a.hometown.city.toUpperCase()}, ${p.a.hometown.state}`, cols.home, y, 120, { color: SOFT, shadow: false });
    const st = statusOf(s, id);
    if (st.kind === 'open' || (st.kind === 'committed' && st.team !== u)) {
      const tag = standingOf3(marketRank(s, p, u));
      text(g, RSTANDING_LABEL[tag], cols.stand, y, { color: STANDING_COLOR[tag], shadow: false });
    }
    const [t, c] = st.kind === 'signed' ? [`SIGNED ${teamById(st.team!).abbr}`, st.team === u ? GOLD : DIM]
      : st.kind === 'committed' ? [`COMMIT ${teamById(st.team!).abbr}`, st.team === u ? GOLD : ORANGE]
      : st.kind === 'gone' ? ['UNSIGNED', DIM] : ['OPEN', GREEN];
    fitCell(g, t, cols.status, y, 96, { color: c, shadow: false });
    // Your offer (O) or your staff's (S), a visit coming (V), an in-home (H); a pass (X).
    const flags = passed(s, id) ? 'X' : `${own.has(id) ? 'O' : offered.has(id) ? 'S' : ''}${visitGame(s, id) ? 'V' : ''}${rs.homes[u]?.includes(id) ? 'H' : ''}`;
    text(g, flags, cols.flag, y, { color: passed(s, id) ? DIM : ACCENT, shadow: false });
  });
  const id = ids[v.sel];
  if (id) drawCard(g, s, v, id);
  const base = RECRUIT_TABS[v.tab] === 'BOARD' ? 'W/S  Q/E: GROUP  1-5: ACTIONS' : 'W/S  Q/E: GROUP  R: FILTER  1-5: ACTIONS';
  drawHint(g, v.note || `A/D: TAB  ${base}${signing(s) ? '  SPACE: SIGNING DAY' : ''}  ESC: HUB`);
}

function drawCard(g: CanvasRenderingContext2D, s: SeasonState, v: RecruitView, id: string): void {
  const rs = s.recruiting!;
  const u = s.config.userTeamId;
  const p = prospect(id)!;
  const a = p.a;
  g.fillStyle = '#151c27';
  g.fillRect(4, CARD_Y, VIEW_W - 8, 342 - CARD_Y);
  const line = (i: number) => CARD_Y + 4 + i * 11;
  const tail = `  ${p.pos}  ${heightLabel(a.heightIn)} ${a.weightLb}`;
  fitCell(g, `${nameFit(g, athleteName(a).toUpperCase(), 480 - tail.length * 6)}${tail}`, 10, line(0), 480);
  fitCell(g, `${'*'.repeat(p.stars)}  NO. ${p.rank} NATIONALLY, NO. ${p.posRank} ${p.pos}  ${a.hometown.city.toUpperCase()}, ${a.hometown.state}`, 10, line(1), 480, { color: SOFT, shadow: false });
  const coach = staffFor(s, u)[groupOf(p.pos)];
  const ev = evaluation(s, id);
  // The evaluating coach: his STAFF card.
  linkRun(g, [{ t: coachName(coach).toUpperCase(), link: coachLink(u, coach.id) }, { t: ` (${groupOf(p.pos)}):` }], 10, line(2), { color: DIM, shadow: false });

  if (ev) {
    fitCell(g, `${ev.ready}, ${ev.ceiling}`, 10, line(3), 480, { color: GREEN, shadow: false });
    fitCell(g, `${ev.sure}${ev.notes.length ? ': ' + ev.notes.join(', ') : ''}`, 10, line(4), 480, { color: ev.sure === 'HUNCH' ? ORANGE : ACCENT, shadow: false });
  } else text(g, 'NOT EVALUATED YET: PUT HIM ON THE BOARD', 10, line(3), { color: DIM, shadow: false });
  const wants = knownWants(s, id);
  // What he wants, and how his leanings fit your program's identity (season/culture.ts) once you know them,
  // left of the action buttons.
  const wantText = `WANTS: ${wants.length ? wants.map((w) => WANT_LABEL[w]).join(', ') : '?'}`;
  const fit = wants.length ? fitText(prospectLean(p), simCulture(s, u)) : undefined;
  textPair(g, wantText, fit ? `FIT: ${fit.text}` : '', 10, VIEW_W - 142, line(5), { color: SOFT, shadow: false },
    { color: fit && fit.tone > 0 ? GREEN : fit && fit.tone < 0 ? ORANGE : DIM, shadow: false });
  const tops = topSchools(s, p, 4);
  const st = statusOf(s, id);
  const rank = marketRank(s, p, u);
  fitCell(g, `TOP SCHOOLS: ${tops.length ? tops.map((t) => teamById(t).abbr).join(', ') : 'NONE YET'}`, 10, line(6), 480, { color: SOFT, shadow: false });
  const visits = rs.ov[id] ?? [];
  const vg = visitGame(s, id);
  const vibe = rs.vibe[id];
  const vibeText = vibe === undefined ? '' : vibe >= 0.25 ? '  LOVED HIS VISIT' : vibe >= -0.05 ? '  LIKED HIS VISIT' : '  COOL ON HIS VISIT';
  text(g, `OFFICIAL VISITS ${visits.length}/${RECRUITING.visit.max}${vg ? `  VISITS YOU WK ${vg.week}` : ''}${vibeText}`, 10, line(7), { color: SOFT, shadow: false });
  const status = st.kind === 'signed' ? `SIGNED WITH ${teamById(st.team!).school.toUpperCase()}` : st.kind === 'committed' && st.team === u ? `COMMITTED TO ${teamById(st.team!).school.toUpperCase()}`
    : st.kind === 'gone' ? 'WENT UNSIGNED' : undefined;
  const race = status ? undefined : recruitRaceText(s, id, st.kind === 'committed' ? st.team : undefined);
  text(g, status ?? `NO. ${rank} FOR HIM. ${race!.t}`, 10, line(8), { color: status ? (st.team === u ? GOLD : ORANGE) : race!.c, shadow: false });
  // Your coordinator on his side, and your staff's turnover (season/coordDraw.ts), under the card's facts.
  const co = [coordLine(s, u, p.pos), churnLine(s, u)].filter(Boolean).join('  ');
  if (co) fitCell(g, `YOUR ${co}`, 10, line(9), 464, { color: SOFT, shadow: false });
  if (signed(s)) return;
  const offered = (rs.offers[u] ?? []).includes(id);
  const labels: Record<(typeof RECRUIT_ACTIONS)[number], string> = {
    OFFER: offered ? (rs.hc?.offers?.includes(id) ? 'WITHDRAW OFFER' : 'WITHDRAW STAFF\'S') : 'OFFER',
    VISIT: vg ? 'CANCEL VISIT' : nextHomeGame(s) ? `HOST WK ${nextHomeGame(s)!.week}` : 'HOST VISIT',
    'IN-HOME': 'IN-HOME VISIT',
    PRIORITY: rs.top.includes(id) ? 'NO PRIORITY' : 'PRIORITY',
    PASS: passed(s, id) ? 'TAKE BACK PASS' : 'PASS',
  };
  RECRUIT_ACTIONS.forEach((k, i) => {
    const r = recruitActionRect(i);
    const off = (k === 'IN-HOME' && (!inHomeOpen(s) || rs.homes[u]?.includes(id))) || (k === 'VISIT' && !nextHomeGame(s));
    g.fillStyle = off ? '#111722' : inBox(r, v.mx, v.my) ? '#2a3a52' : '#1f2a3a';
    g.fillRect(r.x, r.y, r.w, r.h);
    fitCell(g, `${i + 1} ${labels[k]}`, r.x + 4, r.y + 3, r.w - 8, { color: off ? DIM : GOLD, shadow: false });
  });
}

/**
 * The race for him in a line: where you stand against the best school working him, by how much (his score
 * for each: appeal plus the interest built), and whose offer is out. Committed elsewhere: a flip's odds.
 */
export function recruitRaceText(s: SeasonState, id: string, elsewhere?: string): { t: string; c: string } {
  const rc: RecruitRace | undefined = recruitRace(s, id);
  if (!rc) return { t: '', c: DIM };
  const offer = rc.offered ? (rc.mine ? 'YOUR OFFER' : 'STAFF OFFER') : 'NO OFFER';
  if (elsewhere) {
    const gap = rc.v - (rc.rival?.team === elsewhere ? rc.rival.v : rc.v);
    return { t: `COMMITTED TO ${teamById(elsewhere).abbr}: ${gap >= 0 ? 'A FLIP IS IN PLAY' : `YOU TRAIL BY ${(-gap).toFixed(2)}`}  ${offer}`, c: ORANGE };
  }
  if (!rc.rival) return { t: `RACE: ONLY YOU ON HIM  ${offer}`, c: rc.offered ? GREEN : ACCENT };
  const gap = rc.v - rc.rival.v;
  const vs = `${teamById(rc.rival.team).abbr}${rc.rival.offered ? ' (OFFERED)' : ''}`;
  const where = gap >= 0 ? `LEAD ${vs} BY ${gap.toFixed(2)}` : `BEHIND ${vs} BY ${(-gap).toFixed(2)}`;
  return { t: `RACE: ${where}  ${offer}`, c: gap >= 0 ? (rc.offered ? GREEN : ACCENT) : ORANGE };
}

function drawClass(g: CanvasRenderingContext2D, s: SeasonState, v: RecruitView): void {
  const rs = s.recruiting!;
  const u = s.config.userTeamId;
  const ids = recruitRows(s, v);
  const ranks = classRanks(s);
  const mine = ranks.findIndex((r) => r.team === u);
  const c = { stars: 8, rk: 54, name: 94, pos: 212, home: 242, status: 336 };
  for (const [k, x] of Object.entries(c)) text(g, ({ stars: 'STAR', rk: 'RK', name: 'NAME', pos: 'POS', home: 'FROM', status: '' } as Record<string, string>)[k], x, LIST_Y - 12, { color: DIM, shadow: false });
  if (!ids.length) text(g, 'NO COMMITS YET', 170, 120, { align: 'center', color: SOFT });
  ids.slice(v.top, v.top + 22).forEach((id, i) => {
    const p = prospect(id)!;
    const y = LIST_Y + i * LINE;
    if (v.top + i === v.sel) {
      g.fillStyle = '#1f2a3a';
      g.fillRect(4, y - 2, 420, LINE);
    }
    text(g, '*'.repeat(p.stars), c.stars, y, { color: p.stars >= 5 ? GOLD : p.stars === 4 ? GREEN : SOFT, shadow: false });
    text(g, String(p.rank), c.rk, y, { color: SOFT, shadow: false });
    fitCell(g, `${p.a.first[0]}. ${p.a.last}`.toUpperCase(), c.name, y, 112, { color: '#ffffff', shadow: false });
    text(g, p.pos, c.pos, y, { color: SOFT, shadow: false });
    text(g, p.a.hometown.state, c.home, y, { color: SOFT, shadow: false });
    text(g, rs.signed[id] ? 'SIGNED' : 'COMMIT', c.status, y, { color: rs.signed[id] ? GOLD : ORANGE, shadow: false });
  });
  // Right panel: the class's rank, needs left, and the national top 10.
  const x = 430;
  const me = ranks[mine];
  text(g, `CLASS NO. ${mine + 1}: ${me.n} COMMITS`, x, LIST_Y - 12, { color: GOLD, shadow: false });
  text(g, `5*${me.stars[5]} 4*${me.stars[4]} 3*${me.stars[3]} 2*${me.stars[2]}`, x, LIST_Y, { color: SOFT, shadow: false });
  // Each position as your staff is working it: still needed, your offers (and your long shots), the staff's.
  const cov = coverage(s).filter((c) => c.need >= 0.5 || c.hc + c.long > 0).sort((a, b) => b.need - a.need).slice(0, 9);
  const cc = [0, 34, 80, 116, 160];
  ['POS', 'NEED', 'YOU', 'LONG', 'STAFF'].forEach((h, i) => text(g, h, x + cc[i], LIST_Y + 14, { color: DIM, shadow: false }));
  if (!cov.length) text(g, 'NOTHING LEFT TO FILL', x, LIST_Y + 25, { color: SOFT, shadow: false });
  cov.forEach((c, i) => {
    const y = LIST_Y + 25 + i * 10;
    const vals = [c.pos, String(Math.round(c.need)), String(c.hc), String(c.long), String(c.staff)];
    // Red: still needed with nobody offered who's likely to come.
    const thin = c.need >= 0.5 && c.hc + c.staff === 0;
    vals.forEach((t, j) => text(g, t, x + cc[j], y, { color: j === 0 ? (thin ? ORANGE : '#ffffff') : j === 3 && c.long ? ORANGE : SOFT, shadow: false }));
  });
  text(g, 'NATIONAL TOP 5', x, LIST_Y + 122, { color: DIM, shadow: false });
  ranks.slice(0, 5).forEach((r, i) => {
    text(g, `${String(i + 1).padStart(2)} ${teamById(r.team).abbr.padEnd(5)} ${String(r.n).padStart(2)} ${r.pts}`, x, LIST_Y + 133 + i * 10, { color: r.team === u ? GOLD : SOFT, shadow: false });
  });
  const pipes = userPipes(s);
  const best = new Map<string, number>();
  for (const pp of pipes.values()) for (const [st, val] of Object.entries(pp)) best.set(st, Math.max(best.get(st) ?? 0, val));
  for (const [st, val] of Object.entries(s.teamState[u]?.pipe ?? {})) best.set(st, Math.max(best.get(st) ?? 0, val));
  text(g, `PIPELINES: ${pipeLabel(Object.fromEntries(best), 4)}`, x, LIST_Y + 184, { color: ACCENT, shadow: false });
  // Spots held back from the class for the transfer portal: the plan's CLASS MIX (PLAN tab).
  fitCell(g, `HELD FOR PORTAL: ${portalHold(s, u)}`, x, LIST_Y + 198, VIEW_W - 8 - x, { color: SOFT, shadow: false });
  drawHint(g, v.note || `A/D: TAB  Q/E: GROUP  W/S: SCROLL${signing(s) ? `  SPACE: ${signed(s) ? 'NEXT SEASON' : 'SIGNING DAY'}` : ''}  ESC: HUB`);
}

