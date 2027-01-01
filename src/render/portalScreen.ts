import { fitText, simCulture, transferLean } from '../season/culture';
import { classLabel, DEV_LABEL, type Athlete } from '../data/athletes';
import { coachName, type Staff } from '../data/coaches';
import { athleteName } from '../data/depth';
import { POSITIONS, type Position } from '../data/positions';
import { COMPOSITION } from '../data/rosterGen';
import { teamById } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import { hashString } from '../engine/math';
import { groupOf } from '../season/emphasis';
import {
  buildBoard, entrant, entryOdds, followAway, followLine, LAST_ROUND, leaning, MIN_COUNT, MOTIVE_LABEL, offerBlock, offerCap, openSpots, PORTAL, race, type Race, REASON_LABEL, rosterRoom,
  STANDING_LABEL, standing, suitors, topMotives, type Board, type Standing,
} from '../season/portal';
import { SCOUT_TIERS } from '../season/scouting';
import { commitsOf, releasable } from '../season/recruiting';
import type { PortalEntrant, PortalReason, SeasonState } from '../season/types';
import { PROMISE_SHORT, retentionAsk } from '../season/meetings';
import { drawCardLines, retentionLines, wrapLines } from './meetingScreen';
import { prospect } from '../data/recruits';
import { drawHint } from './hud';
import { ovrColor, shortName } from './rosterScreen';
import { inBox } from './teamScreen';
import { text, fitCell, nameFit } from './text';
import { coachLink, linkRun, playerLink, teamLink } from './links';
import { staffFor } from '../season/world';
import { churnLine, coordLine, leftLine } from '../season/coordDraw';

/**
 * The transfer portal (docs/PORTAL.md): the BOARD of entrants with your standing with each and his
 * suitors, MY ROOM (open spots, depth against needs, who's coming and going), and LEAVING, the players
 * considering the portal before it opens.
 */

export const PORTAL_TABS = ['BOARD', 'MY ROOM', 'LEAVING', 'MY TARGETS'] as const;
export const POS_CHIPS: ('ALL' | Position)[] = ['ALL', ...POSITIONS];

export interface PortalView {
  tab: number;
  chip: number;
  /** BOARD and LEAVING: the selected row, and the first row shown. */
  sel: number;
  top: number;
  mx: number;
  my: number;
  /** The last action's result, shown on the hint bar. */
  note: string;
}

/** The portal is closed: its results show before signing day. */
export const portalClosed = (s: SeasonState) => (s.offseason?.round ?? 0) > LAST_ROUND;

/** Opens on LEAVING before the portal opens, the BOARD while it runs, and MY TARGETS once it closes. */
export const newPortalView = (s: SeasonState): PortalView => ({ tab: portalClosed(s) ? 3 : s.offseason?.round ? 0 : 2, chip: 0, sel: 0, top: 0, mx: 0, my: 0, note: '' });

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const ACCENT = '#9ad7ff';
const GOLD = '#ffd23f';
const GREEN = '#7dff9a';
const RED = '#ff7a7a';
const ORANGE = '#ff9f43';

const TAB_Y = 32;
const TAB_H = 14;
const CHIP_Y = 50;
const CHIP_H = 11;
const LIST_Y = 76;
const LINE = 11;
export const BOARD_ROWS = 14;
export const LEAVING_ROWS = 14;
const CARD_Y = LIST_Y + BOARD_ROWS * LINE + 4;

const STANDING_COLOR: Record<Standing, string> = { high: GREEN, list: ACCENT, luke: ORANGE, not: DIM };

export function portalTabAt(x: number, y: number): number {
  if (y < TAB_Y || y >= TAB_Y + TAB_H) return -1;
  const i = Math.floor(x / (VIEW_W / PORTAL_TABS.length));
  return i >= 0 && i < PORTAL_TABS.length ? i : -1;
}

export function chipRect(i: number): { x: number; y: number; w: number; h: number } {
  let x = 8;
  for (let j = 0; j < i; j++) x += POS_CHIPS[j].length * 8 + 8 + 3;
  return { x, y: CHIP_Y, w: POS_CHIPS[i].length * 8 + 8, h: CHIP_H };
}

export function rowRect(i: number): { x: number; y: number; w: number; h: number } {
  return { x: 4, y: LIST_Y + i * LINE - 2, w: VIEW_W - 8, h: LINE };
}

/** The card's action buttons: BOARD (offer, call, visit, priority, pass) and LEAVING (meet, promise, let go, encourage). */
export const BOARD_ACTIONS = ['OFFER', 'CALL', 'VISIT', 'PRIORITY', 'PASS'] as const;
/** The leaving list's buttons: a talk, his ask, the counter (season/meetings.ts `retentionAsk`), let go, send. */
export function leavingActions(s: SeasonState, id: string, reason: PortalReason): string[] {
  const want = retentionAsk(s, id, reason);
  return ['MEET', `PROMISE ${want ? PROMISE_SHORT[want.ask] : ''}`, `OFFER ${want ? PROMISE_SHORT[want.alt] : ''}`, 'LET GO', 'ENCOURAGE'];
}

export function actionRect(i: number): { x: number; y: number; w: number; h: number } {
  return { x: VIEW_W - 136, y: CARD_Y + 2 + i * 15, w: 130, h: 13 };
}

export const ADVANCE_BTN = { x: VIEW_W - 108, y: 5, w: 100, h: 13 };

/** The board's rows: entrants at the chip's position, best first. */
export function boardRows(s: SeasonState, chip: number): PortalEntrant[] {
  const pos = POS_CHIPS[chip];
  return (s.portal?.entrants ?? []).filter((e) => pos === 'ALL' || e.pos === pos).sort((a, b) => b.ovr - a.ovr);
}

export function leavingRows(s: SeasonState): string[] {
  const l = s.portal?.leaving ?? {};
  return Object.keys(l).sort((a, b) => l[b].p - l[a].p);
}

/** What the user's position coach can see of him: potential as a range, and his dev trait if sharp enough. */
function scouted(a: Athlete, staff: Staff): { pot: string; dev: string; wants: string } {
  const scout = staff[groupOf(a.pos)].r.scout;
  const w = Math.round(Math.max(1, Math.min(8, (95 - scout) / 6)));
  const lo = a.potential - (hashString(`pot:${a.id}`) % (w + 1));
  const sharp = scout >= SCOUT_TIERS[2];
  const wants = topMotives(a).slice(0, sharp ? 2 : 1);
  return {
    pot: `${lo}-${Math.min(99, lo + w)}`,
    dev: sharp ? DEV_LABEL[a.dev].toUpperCase() : '?',
    wants: wants.map((m) => (m === 'HOME' ? 'HM' : m)).join(' '),
  };
}

function roundLabel(s: SeasonState): string {
  const r = s.offseason?.round ?? 0;
  return r === 0 ? 'BEFORE IT OPENS' : r > LAST_ROUND ? 'PORTAL CLOSED' : `ROUND ${r} OF ${LAST_ROUND}`;
}

function statusOf(s: SeasonState, e: PortalEntrant): { t: string; c: string } {
  const u = s.config.userTeamId;
  if (e.out === 'commit') {
    const to = s.portal!.commits[e.id];
    return { t: to === e.from ? 'STAYED' : `TO ${teamById(to).abbr}`, c: to === u ? GOLD : SOFT };
  }
  if (e.out === 'return') return { t: 'BACK HOME', c: DIM };
  if (e.out === 'gone') return { t: 'DROPPED DOWN', c: DIM };
  if (s.portal!.offers[u]?.includes(e.id)) return s.portal!.hc?.includes(e.id) ? { t: 'YOUR OFFER', c: GREEN } : { t: 'STAFF OFFER', c: ACCENT };
  if (s.portal!.drop.includes(e.id)) return { t: 'PASSED', c: DIM };
  return { t: '', c: SOFT };
}

export function budgetText(s: SeasonState, board: Board): string {
  const u = s.config.userTeamId;
  const p = s.portal!;
  if ((s.offseason?.round ?? 0) === 0) return `MEETINGS ${p.meets}/${PORTAL.meet.n}`;
  if (portalClosed(s)) {
    const n = Object.entries(p.commits).filter(([id, t]) => t === u && entrant(p, id)?.from !== u).length;
    return `${n} TRANSFER${n === 1 ? '' : 'S'} SIGNED`;
  }
  const sp = p.spent[u] ?? { calls: [], visits: [] };
  const own = new Set(p.hc ?? []);
  const mine = (p.offers[u] ?? []).filter((id) => own.has(id)).length;
  const staff = (p.offers[u]?.length ?? 0) - mine;
  return `OFFERS: YOURS ${mine}, STAFF ${staff} OF ${offerCap(board, u)}  VISITS ${sp.visits.length}/${PORTAL.visits}  CALLS ${sp.calls.length}/${PORTAL.calls}`;
}

export function drawPortal(g: CanvasRenderingContext2D, s: SeasonState, v: PortalView, staff: Staff): void {
  const u = s.config.userTeamId;
  const team = teamById(u);
  const board = buildBoard(s);
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, VIEW_W, 360);
  g.fillStyle = team.colors.primary;
  g.fillRect(0, 0, VIEW_W, 30);
  text(g, `${s.year} OFFSEASON: TRANSFER PORTAL`, 10, 6, { size: 8 });
  text(g, `${roundLabel(s)}  ${budgetText(s, board)}`, 10, 18, { color: '#e6e6e6' });
  const r = s.offseason?.round ?? 0;
  g.fillStyle = inBox(ADVANCE_BTN, v.mx, v.my) ? '#2a3a52' : '#1f2a3a';
  g.fillRect(ADVANCE_BTN.x, ADVANCE_BTN.y, ADVANCE_BTN.w, ADVANCE_BTN.h);
  text(g, r > LAST_ROUND ? 'SIGNING DAY' : r === LAST_ROUND ? 'CLOSE PORTAL' : 'ADVANCE', ADVANCE_BTN.x + ADVANCE_BTN.w / 2, ADVANCE_BTN.y + 3, { align: 'center', color: GOLD, shadow: false });

  const tw = VIEW_W / PORTAL_TABS.length;
  PORTAL_TABS.forEach((t, i) => {
    const on = i === v.tab;
    if (on) {
      g.fillStyle = '#1f2a3a';
      g.fillRect(i * tw, TAB_Y, tw, TAB_H);
    }
    text(g, t, i * tw + tw / 2, TAB_Y + 3, { align: 'center', color: on ? GOLD : SOFT, shadow: false });
  });

  switch (PORTAL_TABS[v.tab]) {
    case 'BOARD':
      drawBoard(g, s, board, v, staff);
      break;
    case 'MY ROOM':
      drawRoom(g, s, board);
      drawHint(g, v.note || 'A/D: TAB  SPACE: ADVANCE  F: STAFF RUNS IT  ESC: HUB');
      break;
    case 'LEAVING':
      drawLeaving(g, s, board, v);
      break;
    case 'MY TARGETS':
      drawTargets(g, s, board, v);
      break;
  }
}

function drawChips(g: CanvasRenderingContext2D, v: PortalView): void {
  POS_CHIPS.forEach((c, i) => {
    const r = chipRect(i);
    const on = i === v.chip;
    g.fillStyle = on ? '#24324a' : inBox(r, v.mx, v.my) ? '#182232' : '#101620';
    g.fillRect(r.x, r.y, r.w, r.h);
    if (on) {
      g.fillStyle = GOLD;
      g.fillRect(r.x, r.y + r.h - 1, r.w, 1);
    }
    text(g, c, r.x + r.w / 2, r.y + 2, { align: 'center', color: on ? GOLD : SOFT, shadow: false });
  });
}

function drawBoard(g: CanvasRenderingContext2D, s: SeasonState, board: Board, v: PortalView, staff: Staff): void {
  const u = s.config.userTeamId;
  if ((s.offseason?.round ?? 0) === 0) {
    text(g, 'NOBODY IS IN THE PORTAL YET', VIEW_W / 2, 120, { align: 'center', color: SOFT });
    text(g, 'SEE WHO IS CONSIDERING IT ON THE LEAVING TAB, THEN ADVANCE', VIEW_W / 2, 136, { align: 'center', color: DIM });
    drawHint(g, v.note || 'A/D: TAB  SPACE: OPEN THE PORTAL  ESC: HUB');
    return;
  }
  drawChips(g, v);
  const rows = boardRows(s, v.chip);
  const head = LIST_Y - 12;
  const cols = { name: 10, pos: 126, ovr: 158, pot: 190, cls: 236, from: 286, wants: 324, stand: 386, suit: 462, status: 548 };
  for (const [k, x] of Object.entries(cols)) {
    text(g, { name: 'NAME', pos: 'POS', ovr: 'OVR', pot: 'POT', cls: 'CLASS', from: 'FROM', wants: 'WANTS', stand: 'STANDING', suit: 'SUITORS', status: '' }[k]!, x, head, { color: DIM, shadow: false });
  }
  if (!rows.length) text(g, 'NO ONE AT THIS POSITION', VIEW_W / 2, LIST_Y + 30, { align: 'center', color: SOFT });
  rows.slice(v.top, v.top + BOARD_ROWS).forEach((e, i) => {
    const pl = board.players.get(e.id);
    if (!pl) return;
    const a = pl.a;
    const y = LIST_Y + i * LINE;
    const r = rowRect(i);
    if (v.top + i === v.sel) {
      g.fillStyle = '#1f2a3a';
      g.fillRect(r.x, r.y, r.w, r.h);
    } else if (inBox(r, v.mx, v.my)) {
      g.fillStyle = '#151c27';
      g.fillRect(r.x, r.y, r.w, r.h);
    }
    const sc = scouted(a, staff);
    const mine = e.from === u;
    fitCell(g, nameFit(g, shortName(a), 104), cols.name, y, 104, { color: a.real ? GOLD : mine ? ACCENT : '#ffffff', shadow: false });
    text(g, e.pos, cols.pos, y, { color: SOFT, shadow: false });
    text(g, String(e.ovr), cols.ovr, y, { color: ovrColor(e.ovr), shadow: false });
    text(g, sc.pot, cols.pot, y, { color: SOFT, shadow: false });
    text(g, classLabel(a), cols.cls, y, { color: SOFT, shadow: false });
    text(g, teamById(e.from).abbr, cols.from, y, { color: mine ? ACCENT : SOFT, shadow: false });
    text(g, sc.wants, cols.wants, y, { color: SOFT, shadow: false });
    if (!e.out) {
      const st = standing(s, board, e.id, u);
      g.fillStyle = '#26303f';
      g.fillRect(cols.stand, y + 1, 30, 5);
      g.fillStyle = STANDING_COLOR[st.tag];
      g.fillRect(cols.stand, y + 1, Math.round(30 * Math.max(0.05, 1 - (st.rank - 1) / 30)), 5);
      text(g, { high: 'HIGH', list: 'LIST', luke: 'LUKE', not: 'NO' }[st.tag], cols.stand + 36, y, { color: STANDING_COLOR[st.tag], shadow: false });
      const su = suitors(s, board, e.id).filter((t) => t !== u).slice(0, 2).map((t) => teamById(t).abbr);
      text(g, su.join(' '), cols.suit, y, { color: DIM, shadow: false });
    }
    const status = statusOf(s, e);
    text(g, status.t, cols.status, y, { color: status.c, shadow: false });
  });
  const e = rows[v.sel];
  if (e) drawBoardCard(g, s, board, e, v, staff);
  drawHint(g, v.note || 'W/S Q/E  1 OFFER 2 CALL 3 VISIT 4 PRIORITY 5 PASS  SPACE: NEXT (YOUR STAFF WORKS AROUND YOU)');
}

function drawBoardCard(g: CanvasRenderingContext2D, s: SeasonState, board: Board, e: PortalEntrant, v: PortalView, staff: Staff): void {
  const u = s.config.userTeamId;
  const pl = board.players.get(e.id);
  if (!pl) return;
  const a = pl.a;
  const sc = scouted(a, staff);
  const coach = staff[groupOf(a.pos)];
  g.fillStyle = '#151c27';
  g.fillRect(4, CARD_Y, VIEW_W - 8, 340 - CARD_Y);
  // His name opens his registry page, his school its program page, your coach his STAFF card.
  linkRun(g, [{ t: athleteName(a).toUpperCase(), link: playerLink(e.from, e.id) }, { t: `  ${e.pos} #${a.num}  ${classLabel(a)}  ${a.hometown.city.toUpperCase()}, ${a.hometown.state}` }], 10, CARD_Y + 4, { color: a.real ? GOLD : '#ffffff' });
  linkRun(g, [{ t: 'FROM ' }, { t: teamById(e.from).school.toUpperCase(), link: teamLink(e.from) }, { t: `  OVR ${e.ovr}  POT ${sc.pot}  DEV ${sc.dev}` }], 10, CARD_Y + 16, { color: SOFT });
  const wants = topMotives(a).slice(0, sc.wants.includes(' ') ? 2 : 1).map((m) => MOTIVE_LABEL[m]).join(' / ');
  linkRun(g, [{ t: `WANTS: ${wants}  (` }, { t: coachName(coach), link: coachLink(u, coach.id) }, { t: `, SCOUT ${coach.r.scout})` }], 10, CARD_Y + 28, { color: ACCENT });
  // How his leanings fit your program's identity (season/culture.ts).
  const fit = fitText(transferLean(a), simCulture(s, u));
  text(g, `FIT: ${fit.text}`, VIEW_W - 10, CARD_Y + 28, { align: 'right', color: fit.tone > 0 ? '#7dff9a' : fit.tone < 0 ? '#ffae5a' : '#5d6b80' });
  if (!e.out) {
    const st = standing(s, board, e.id, u);
    const su = suitors(s, board, e.id).slice(0, 5).map((t) => (t === u ? 'YOU' : teamById(t).abbr));
    text(g, `${STANDING_LABEL[st.tag]} (NO. ${st.rank} OF ALL)  SUITORS: ${su.join(' ') || 'NONE YET'}`, 10, CARD_Y + 40, { color: STANDING_COLOR[st.tag] });
    const rc = race(s, board, e.id, u);
    const line = raceText(rc, s.portal!.offers[u]?.includes(e.id) ? undefined : offerBlock(s, u, e.id));
    text(g, `RACE: ${line.t}`, 10, CARD_Y + 64, { color: line.c });
    // One of your coaches coached him at the school he's leaving (season/portal.ts `formerCoaches`).
    const fl = followLine(s, a, e.from, u);
    if (line.why) text(g, line.why, 10, CARD_Y + 76, { color: RED });
    else if (fl) text(g, fl, 10, CARD_Y + 76, { color: GREEN });
    else if (rc.wins) text(g, 'OTHER STAFFS STILL MOVE BEFORE THE ROUND ENDS', 10, CARD_Y + 76, { color: DIM });
    else {
      // Your coordinator on his side of the ball, and your staff's turnover (season/coordDraw.ts).
      const co = coordLine(s, u, a.pos);
      const cl = [co ? `YOUR ${co}` : '', churnLine(s, u) ?? ''].filter(Boolean).join('  ');
      if (cl) text(g, cl, 10, CARD_Y + 76, { color: SOFT });
    }
    const focus = s.portal!.focus.includes(e.id) ? 'PRIORITY' : s.portal!.drop.includes(e.id) ? 'PASSED' : '';
    const cl = s.teamState[e.from]?.progress?.[e.id]?.cl;
    const left = cl?.year === s.year ? `HIS ${cl.role === 'HC' ? 'HEAD COACH' : cl.role === 'OC' || cl.role === 'DC' ? cl.role : `${cl.role} COACH`} LEFT${cl.to ? ` FOR ${teamById(cl.to).abbr}` : ''}  ` : '';
    // Rivals circling (season/poach.ts): the user's eye on him during the season, or other staffs calling him then.
    const eye = s.teamState[u]?.eye;
    const po = s.teamState[e.from]?.progress?.[e.id]?.po;
    const watched = eye?.id === e.id && eye.y === s.year ? `${eye.r ? 'YOU REACHED OUT' : 'YOU WATCHED HIM'} IN WEEK ${eye.w}  ` : po?.y === s.year ? 'CIRCLED IN SEASON  ' : '';
    text(g, `${left}${watched}${focus}`, 10, CARD_Y + 52, { color: GOLD });
  } else {
    text(g, statusOf(s, e).t, 10, CARD_Y + 40, { color: SOFT });
  }
  if (e.out) return;
  const offered = s.portal!.offers[u]?.includes(e.id);
  const sp = s.portal!.spent[u];
  const labels: string[] = [
    offered ? (s.portal!.hc?.includes(e.id) ? 'WITHDRAW' : 'WITHDRAW STAFF\'S') : 'OFFER',
    sp?.calls.includes(e.id) ? 'CALLED' : 'CALL',
    sp?.visits.includes(e.id) ? 'VISITED' : 'VISIT',
    s.portal!.focus.includes(e.id) ? 'NO PRIORITY' : 'PRIORITY',
    s.portal!.drop.includes(e.id) ? 'TAKE BACK PASS' : 'PASS',
  ];
  labels.forEach((l, i) => drawButton(g, actionRect(i), `${i + 1} ${l}`, v));
}

/**
 * The race for him in a line: where you stand against the schools actually working on him, whether
 * your offer wins as things stand, and what blocks it.
 */
export function raceText(rc: Race, canOffer?: string): { t: string; c: string; why?: string } {
  if (rc.block) return { t: 'YOUR OFFER IS STUCK', c: RED, why: rc.block };
  const gap = rc.rival ? rc.v - rc.rival.v : Infinity;
  const vs = rc.rival ? `${teamById(rc.rival.team).abbr}${rc.rival.offered ? ' (OFFERED)' : ''}` : '';
  const near = Math.abs(gap) < 0.1 ? 'CLOSE' : 'CLEAR';
  const where = !rc.rival ? 'ONLY YOU ON HIM' : gap >= 0 ? `LEAD ${vs}, ${near}` : `BEHIND ${vs}, ${Math.abs(gap) < 0.1 ? 'CLOSE' : 'FAR'}`;
  if (rc.wins) return { t: `${where}: SIGNS NOW`, c: GREEN };
  if (rc.offered) return { t: `${where}: NOT READY`, c: gap >= 0 ? ACCENT : ORANGE };
  if (canOffer) return { t: `${where}: CAN'T OFFER`, c: RED, why: canOffer };
  return { t: `${where}: NO OFFER`, c: gap >= 0 ? ACCENT : ORANGE };
}

/** MY TARGETS: everyone you offered, called or visited, with the race while it runs and where he went. */
function drawTargets(g: CanvasRenderingContext2D, s: SeasonState, board: Board, v: PortalView): void {
  const u = s.config.userTeamId;
  const p = s.portal!;
  const ids = (p.mine ?? []).map((id) => entrant(p, id)).filter((e): e is PortalEntrant => !!e);
  const signed = ids.filter((e) => e.out === 'commit' && p.commits[e.id] === u);
  const lost = ids.filter((e) => e.out && !(e.out === 'commit' && p.commits[e.id] === u));
  const open = ids.filter((e) => !e.out);
  text(g, `${portalClosed(s) ? 'HOW YOUR PORTAL WENT' : 'YOUR TARGETS'}:  SIGNED ${signed.length}  LOST ${lost.length}${open.length ? `  STILL OPEN ${open.length}` : ''}`, 10, 52, { color: GOLD });
  if (!ids.length) {
    text(g, (s.offseason?.round ?? 0) ? 'YOU HAVEN\'T OFFERED, CALLED OR VISITED ANYONE' : 'THE PORTAL HASN\'T OPENED', VIEW_W / 2, 120, { align: 'center', color: SOFT });
  }
  const rows = [...signed, ...open, ...lost].sort((a, b) => rowOrder(s, a) - rowOrder(s, b) || b.ovr - a.ovr);
  const cols = { name: 10, pos: 126, ovr: 158, from: 190, offer: 228, st: 290 };
  ([['NAME', cols.name], ['POS', cols.pos], ['OVR', cols.ovr], ['FROM', cols.from], ['YOU', cols.offer], ['', cols.st]] as const).forEach(([h, x]) => text(g, h, x, 66, { color: DIM, shadow: false }));
  rows.slice(v.top, v.top + 24).forEach((e, i) => {
    const a = board.players.get(e.id)?.a;
    if (!a) return;
    const y = 78 + i * 10;
    fitCell(g, nameFit(g, shortName(a), 104), cols.name, y, 104, { color: a.real ? GOLD : '#ffffff', shadow: false });
    text(g, e.pos, cols.pos, y, { color: SOFT, shadow: false });
    text(g, String(e.ovr), cols.ovr, y, { color: ovrColor(e.ovr), shadow: false });
    text(g, teamById(e.from).abbr, cols.from, y, { color: SOFT, shadow: false });
    const offered = p.offers[u]?.includes(e.id) || (p.log ?? []).some(([, id]) => id === e.id);
    text(g, offered ? 'OFFER' : 'TALKED', cols.offer, y, { color: offered ? ACCENT : DIM, shadow: false });
    let st: { t: string; c: string };
    if (e.out === 'commit') {
      const to = p.commits[e.id];
      const when = (p.log ?? []).find(([, id]) => id === e.id)?.[0];
      st = to === u ? { t: `SIGNED WITH YOU${when ? ` (ROUND ${when})` : ''}`, c: GOLD } : { t: to === e.from ? `STAYED AT ${teamById(to).abbr}` : `SIGNED WITH ${teamById(to).school.toUpperCase()}`, c: RED };
    } else if (e.out === 'return') st = { t: 'WENT BACK HOME', c: DIM };
    else if (e.out === 'gone') st = { t: 'DROPPED DOWN', c: DIM };
    else st = raceText(race(s, board, e.id, u), p.offers[u]?.includes(e.id) ? undefined : offerBlock(s, u, e.id));
    text(g, st.t, cols.st, y, { color: st.c, shadow: false });
  });
  drawHint(g, v.note || (portalClosed(s) ? 'W/S: SCROLL  A/D: TAB  SPACE: ON TO SIGNING DAY  ESC: HUB' : 'W/S: SCROLL  A/D: TAB  SPACE: ADVANCE  ESC: HUB'));
}

function rowOrder(s: SeasonState, e: PortalEntrant): number {
  const u = s.config.userTeamId;
  if (e.out === 'commit' && s.portal!.commits[e.id] === u) return 0;
  return e.out ? 2 : 1;
}

function drawButton(g: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, label: string, v: PortalView): void {
  g.fillStyle = inBox(r, v.mx, v.my) ? '#2a3a52' : '#1f2a3a';
  g.fillRect(r.x, r.y, r.w, r.h);
  fitCell(g, label, r.x + r.w / 2, r.y + 3, r.w - 6, { align: 'center', color: '#ffffff', shadow: false });
}

function drawRoom(g: CanvasRenderingContext2D, s: SeasonState, board: Board): void {
  const u = s.config.userTeamId;
  const school = board.schools.get(u)!;
  const p = s.portal!;
  const round = s.offseason?.round ?? 0;
  const y0 = 54;
  text(g, `ROSTER ${school.size}/${PORTAL.rosterMax}  HS COMMITS ${school.held}  ROOM ${rosterRoom(board, u)}  OPEN TO TRANSFERS ${round ? Math.max(0, openSpots(board, u)) : '-'}`, 10, y0, { color: GOLD });
  const rel = releasable(s);
  const over = commitsOf(s, u).open - school.held;
  text(g, over > 0 ? `${over} OVER PLAN: CUT ON SIGNING DAY IF NO ROOM` : `TRANSFER SPOTS: ${school.hold} HELD + HALF YOUR ENTRANTS`, 10, y0 + 12, { color: over > 0 ? ORANGE : DIM });
  if (rel.length) {
    const last = prospect(rel[rel.length - 1])!;
    fitCell(g, `X: RELEASE ${last.stars}* ${last.pos} ${last.a.last.toUpperCase()} (1 OF ${rel.length})`, VIEW_W - 8, y0 + 12, 260, { align: 'right', color: ORANGE, shadow: false });
  }
  // Depth by position against its usual count and minimum.
  // Each header sits over its column.
  const col = { pos: 10, have: 50, top: 138, out: 170, in: 202 };
  ([['POS', col.pos], ['HAVE/USUAL', col.have], ['TOP', col.top], ['OUT', col.out], ['IN', col.in]] as const).forEach(([h, hx]) => text(g, h, hx, y0 + 28, { color: DIM, shadow: false }));
  const out = new Map<string, number>();
  const inn = new Map<string, number>();
  for (const e of p.entrants) {
    if (e.from === u && !(e.out === 'commit' && p.commits[e.id] === u) && e.out !== 'return') out.set(e.pos, (out.get(e.pos) ?? 0) + 1);
    if (e.out === 'commit' && p.commits[e.id] === u && e.from !== u) inn.set(e.pos, (inn.get(e.pos) ?? 0) + 1);
  }
  COMPOSITION.forEach(([pos, usual], i) => {
    const y = y0 + 40 + i * 10;
    const have = school.count.get(pos) ?? 0;
    const top = school.chart.get(pos)?.[0];
    const c = have < MIN_COUNT[pos] ? RED : have < usual ? ORANGE : '#ffffff';
    text(g, pos, col.pos, y, { color: SOFT, shadow: false });
    text(g, `${have}/${usual}`, col.have, y, { color: c, shadow: false });
    text(g, top ? String(top) : '-', col.top, y, { color: top ? ovrColor(top) : DIM, shadow: false });
    text(g, String(out.get(pos) ?? ''), col.out, y, { color: RED, shadow: false });
    text(g, String(inn.get(pos) ?? ''), col.in, y, { color: GREEN, shadow: false });
  });
  // Who's coming and going.
  const x = 226;
  text(g, 'SIGNED', x, y0 + 28, { color: GREEN, shadow: false });
  const signed = p.entrants.filter((e) => e.out === 'commit' && p.commits[e.id] === u && e.from !== u).sort((a, b) => b.ovr - a.ovr);
  signed.slice(0, 11).forEach((e, i) => {
    const a = board.players.get(e.id)?.a;
    if (!a) return;
    const y = y0 + 40 + i * 10;
    text(g, e.pos, x, y, { shadow: false });
    fitCell(g, nameFit(g, shortName(a), 84), x + 32, y, 84, { shadow: false });
    text(g, String(e.ovr), x + 120, y, { shadow: false });
    text(g, teamById(e.from).abbr, x + 144, y, { shadow: false });
  });
  if (!signed.length) text(g, 'NONE YET', x, y0 + 40, { color: DIM, shadow: false });
  // Leaving: position, name and overall, then where he went (up to 9 characters) against the edge.
  const x2 = 408;
  text(g, 'LEAVING', x2, y0 + 28, { color: RED, shadow: false });
  const gone = p.entrants.filter((e) => e.from === u).sort((a, b) => b.ovr - a.ovr);
  gone.slice(0, 22).forEach((e, i) => {
    const a = board.players.get(e.id)?.a;
    const st = statusOf(s, e);
    if (!a) return;
    const y = y0 + 40 + i * 10;
    const c = e.out ? SOFT : '#ffffff';
    text(g, e.pos, x2, y, { color: c, shadow: false });
    fitCell(g, nameFit(g, shortName(a), 92), x2 + 32, y, 92, { color: c, shadow: false });
    text(g, String(e.ovr), x2 + 128, y, { color: c, shadow: false });
    text(g, st.t, VIEW_W - 8, y, { align: 'right', color: st.c, shadow: false });
  });
  if (!gone.length) text(g, round ? 'NO ONE ENTERED' : 'NOT OPEN YET', x2, y0 + 40, { color: DIM, shadow: false });
}

/** One of the user's projects this season (season/projects.ts). */
function isProject(s: SeasonState, id: string): boolean {
  const pj = s.teamState[s.config.userTeamId]?.proj;
  return pj?.y === s.year && Object.values(pj.g).some((ids) => ids?.includes(id));
}

function drawLeaving(g: CanvasRenderingContext2D, s: SeasonState, board: Board, v: PortalView): void {
  const p = s.portal!;
  const round = s.offseason?.round ?? 0;
  const ids = leavingRows(s);
  text(g, round ? 'CONSIDERED THE PORTAL' : 'CONSIDERING THE PORTAL', 10, 52, { color: GOLD });
  if (!ids.length) {
    text(g, 'EVERYONE PLANS TO STAY', VIEW_W / 2, 120, { align: 'center', color: SOFT });
    drawHint(g, v.note || 'A/D: TAB  SPACE: ADVANCE  ESC: HUB');
    return;
  }
  const head = LIST_Y - 12;
  const cols = { name: 10, pos: 132, ovr: 164, cls: 192, reason: 240, lean: 456, act: 556 };
  for (const [k, x] of Object.entries(cols)) {
    text(g, { name: 'NAME', pos: 'POS', ovr: 'OVR', cls: 'CLASS', reason: 'WHY', lean: 'LEAN', act: '' }[k]!, x, head, { color: DIM, shadow: false });
  }
  ids.slice(v.top, v.top + LEAVING_ROWS).forEach((id, i) => {
    const e = p.leaving[id];
    const pl = board.players.get(id);
    const ent = entrant(p, id);
    const a = pl?.a;
    if (!a) return;
    const y = LIST_Y + i * LINE;
    const r = rowRect(i);
    if (v.top + i === v.sel) {
      g.fillStyle = '#1f2a3a';
      g.fillRect(r.x, r.y, r.w, r.h);
    } else if (inBox(r, v.mx, v.my)) {
      g.fillStyle = '#151c27';
      g.fillRect(r.x, r.y, r.w, r.h);
    }
    fitCell(g, nameFit(g, shortName(a), 112), cols.name, y, 112, { color: a.real ? GOLD : '#ffffff', shadow: false });
    text(g, a.pos, cols.pos, y, { color: SOFT, shadow: false });
    text(g, String(pl.ovr), cols.ovr, y, { color: ovrColor(pl.ovr), shadow: false });
    text(g, classLabel(a), cols.cls, y, { color: SOFT, shadow: false });
    text(g, REASON_LABEL[e.reason], cols.reason, y, { color: SOFT, shadow: false });
    // A project of his coach (season/projects.ts): a gold tag before the reason.
    if (isProject(s, id)) text(g, 'P', cols.reason - 10, y, { color: GOLD, shadow: false });
    const lean = leaning(e);
    text(g, lean, cols.lean, y, { color: lean === 'TORN' ? ORANGE : RED, shadow: false });
    const act = round ? (ent ? 'ENTERED' : 'STAYED') : e.act === 'meet' ? (e.ok ? 'MET: OK' : 'MET: NO') : e.act === 'promise' ? `PR: ${PROMISE_SHORT[e.kind ?? 'start']}` : e.act === 'go' ? 'LET GO' : e.act === 'encourage' ? 'SENT' : '';
    text(g, act, cols.act, y, { color: round ? (ent ? RED : GREEN) : e.ok === false ? RED : GREEN, shadow: false });
  });
  const id = ids[v.sel];
  const e = id ? p.leaving[id] : undefined;
  const a = id ? board.players.get(id)?.a : undefined;
  if (e && a) {
    g.fillStyle = '#151c27';
    g.fillRect(4, CARD_Y, VIEW_W - 8, 340 - CARD_Y);
    linkRun(g, [{ t: athleteName(a).toUpperCase(), link: playerLink(s.config.userTeamId, id) }, { t: `  ${a.pos}  ${classLabel(a)}` }], 10, CARD_Y + 4, {});
    text(g, `${REASON_LABEL[e.reason]}  ${leaning(e)}`, 10, CARD_Y + 16, { color: SOFT });
    // His coach's project (season/projects.ts): it holds him, and by how much.
    const odds = !round ? entryOdds(s, board, id) : undefined;
    const coach = staffFor(s, s.config.userTeamId)[groupOf(a.pos)];
    const want = retentionAsk(s, id, e.reason);
    const pa = board.players.get(id)?.a;
    const head: { t: string; c: string }[] = [];
    // A coach of his who left, and what he grew under a coordinator (season/coordDraw.ts).
    const gone = leftLine(s, s.config.userTeamId, a, s.teamState[s.config.userTeamId]?.progress?.[id]?.cl);
    if (gone) head.push({ t: gone, c: ORANGE });
    // An old coach of his at another school pulls him there (season/portal.ts `formerCoaches`).
    const away = followAway(s, a, s.config.userTeamId, s.teamState[s.config.userTeamId]?.progress?.[id]?.cl?.to);
    if (away) head.push({ t: away, c: ORANGE });
    if (odds?.held !== undefined) head.push({ t: `PROJECT OF ${coachName(coach)}: ${Math.round(odds.p * 100)}% TO LEAVE, ${Math.round(odds.held * 100)}% IF HE WEREN'T`, c: GOLD });
    const build = (n: number) => [...wrapLines(head, n), ...(want && pa ? retentionLines(s, pa, want.ask, want.alt, n) : [])];
    drawCardLines(g, build, 60, 10, CARD_Y + 28, 340);
    if (!round && (!e.act || e.act === 'go')) {
      leavingActions(s, id, e.reason).forEach((l, i) => drawButton(g, actionRect(i), `${i + 1} ${l}`, v));
    }
  }
  drawHint(g, v.note || (round ? 'A/D: TAB  W/S: PLAYER  SPACE: ADVANCE  ESC: HUB' : `W/S: PLAYER  1 MEET (${PORTAL.meet.n - p.meets} LEFT)  2/3 PROMISE  4 LET GO  5 SEND  SPACE: OPEN`));
}
