import { newsYears } from '../season/program';
import { COORD, drawOf } from '../season/coordDraw';
import { coachName, COACH_ROLES, parseCoachId, type AnyRole, type Coach, type CoachRole, type RatingName } from '../data/coaches';
import { ocBook, ocStyle, signatures, STYLES } from '../data/offStyles';
import { teamById } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import {
  callsNow, CAROUSEL, chairOf, coachNow, coachWorth, interestOf, motiveOf, MOTIVE_TEXT, poolFor, readOf, repOf, seenRatings, splitChair, suitorsOf, titleOf, treeOf, treeScore, userChairs, type Candidate,
} from '../season/carousel';
import type { NewsItem, SeasonState, TermKind } from '../season/types';
import { gasFor, headCoachFor, staffFor } from '../season/world';
import { drawHint } from './hud';
import { inBox } from './teamScreen';
import { text, fitCell, wrap, nameFit } from './text';
import { coachLink, linkRun } from './links';
import { coachPipe, pipeLabel } from '../season/recruiting';
import { asksOf, bringsLine, bringsOf, counterTerms, leadState, loyOf, TERM_KINDS, TERM_LABEL, termFits, termOptions, TERMS, termTags } from '../season/terms';
import { resumeLine } from './staffScreen';

/**
 * The coaching carousel (season/carousel.ts): HIRING (your open chairs and their candidates, ratings
 * blurred by your eval until you interview), MY STAFF (fire a coach to open his chair), and AROUND THE
 * LEAGUE (the offseason's coaching news).
 */

export const CAROUSEL_TABS = ['HIRING', 'MY STAFF', 'AROUND THE LEAGUE'] as const;

export interface CarouselView {
  tab: number;
  /** HIRING: the selected open chair. */
  chair: number;
  sel: number;
  top: number;
  mx: number;
  my: number;
  note: string;
}

export const newCarouselView = (): CarouselView => ({ tab: 0, chair: 0, sel: 0, top: 0, mx: 0, my: 0, note: '' });

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const ACCENT = '#9ad7ff';
const GOLD = '#ffd23f';
const GREEN = '#7dff9a';
const RED = '#ff7a7a';

const TAB_Y = 32;
const TAB_H = 14;
const CHIP_Y = 50;
const CHIP_H = 11;
const LIST_Y = 76;
const LINE = 11;
export const CAROUSEL_ROWS = 14;
const CARD_Y = LIST_Y + CAROUSEL_ROWS * LINE + 4;

export const CAROUSEL_ADVANCE = { x: VIEW_W - 108, y: 5, w: 100, h: 13 };
export const HIRING_ACTIONS = ['OFFER', 'INTERVIEW'] as const;

const SHORT: Record<RatingName, string> = { scout: 'SCT', teach: 'TCH', game: 'GAM', recruit: 'REC', develop: 'DEV', eval: 'EVL' };

export function carouselTabAt(x: number, y: number): number {
  if (y < TAB_Y || y >= TAB_Y + TAB_H) return -1;
  const i = Math.floor(x / (VIEW_W / CAROUSEL_TABS.length));
  return i >= 0 && i < CAROUSEL_TABS.length ? i : -1;
}

export function carouselRowRect(i: number): { x: number; y: number; w: number; h: number } {
  return { x: 4, y: LIST_Y + i * LINE - 2, w: VIEW_W - 8, h: LINE };
}

export function chairChipRect(i: number): { x: number; y: number; w: number; h: number } {
  return { x: 8 + i * 70, y: CHIP_Y, w: 66, h: CHIP_H };
}

export function carouselActionRect(i: number): { x: number; y: number; w: number; h: number } {
  return { x: VIEW_W - 136, y: CARD_Y + 2 + i * 15, w: 130, h: 13 };
}

/** The open chairs the user can hire for, in staff order. */
export function openChairs(s: SeasonState): string[] {
  const mine = userChairs(s);
  return COACH_ROLES.map((r) => chairOf(s.config.userTeamId, r)).filter((c) => mine.includes(c));
}

let poolMemo: { key: string; rows: Candidate[] } | undefined;

/** The selected chair's candidates, best reputation first (rebuilt only when the market changes). */
export function hiringRows(s: SeasonState, v: CarouselView): Candidate[] {
  const chair = openChairs(s)[v.chair];
  if (!chair) return [];
  const cs = s.carousel!;
  const key = `${s.seed}|${s.year}|${chair}|${s.offseason?.round}|${cs.moved.length}|${cs.open.length}|${cs.declined[chair]?.length ?? 0}`;
  if (poolMemo?.key !== key) poolMemo = { key, rows: poolFor(s, chair).sort((a, b) => b.rep - a.rep) };
  return poolMemo.rows;
}

/** MY STAFF's rows: the user's chairs. */
export const staffRows = (): CoachRole[] => COACH_ROLES;

/** This offseason's coaching news, newest first. */
export function leagueRows(s: SeasonState): NewsItem[] {
  const years = newsYears(s);
  return s.news.filter((n, i) => n.kind === 'carousel' && years[i] === s.year).reverse();
}

const fromText = (from: string) => {
  if (from === 'outside') return 'SMALL SCHOOL';
  if (from === 'ga') return 'YOUR GA';
  if (from === 'free') return 'OUT OF JOB';
  const { team, role } = splitChair(from);
  return `${teamById(team).abbr} ${role === 'TRAINER' ? 'TRN' : role}`;
};

function rowBack(g: CanvasRenderingContext2D, i: number, on: boolean, v: CarouselView): void {
  const r = carouselRowRect(i);
  if (on) {
    g.fillStyle = '#1f2a3a';
    g.fillRect(r.x, r.y, r.w, r.h);
  } else if (inBox(r, v.mx, v.my)) {
    g.fillStyle = '#151c27';
    g.fillRect(r.x, r.y, r.w, r.h);
  }
}

function drawButton(g: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, label: string, v: CarouselView): void {
  g.fillStyle = inBox(r, v.mx, v.my) ? '#2a3a52' : '#1f2a3a';
  g.fillRect(r.x, r.y, r.w, r.h);
  text(g, label, r.x + r.w / 2, r.y + 3, { align: 'center', color: '#ffffff', shadow: false });
}

export function drawCarousel(g: CanvasRenderingContext2D, s: SeasonState, v: CarouselView): void {
  const team = teamById(s.config.userTeamId);
  const cs = s.carousel!;
  const round = s.offseason?.round ?? 1;
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, VIEW_W, 360);
  g.fillStyle = team.colors.primary;
  g.fillRect(0, 0, VIEW_W, 30);
  text(g, `${s.year} OFFSEASON: COACHING CAROUSEL`, 10, 6, { size: 8 });
  const ev = headCoachFor(s, s.config.userTeamId).r.eval;
  text(g, `ROUND ${round} OF ${CAROUSEL.rounds}  ${s.config.delegate.carousel ? 'STAFF HIRES' : `INTERVIEWS LEFT ${cs.talksLeft}  YOUR EVAL ${ev}`}`, 10, 18, { color: '#e6e6e6' });
  g.fillStyle = inBox(CAROUSEL_ADVANCE, v.mx, v.my) ? '#2a3a52' : '#1f2a3a';
  g.fillRect(CAROUSEL_ADVANCE.x, CAROUSEL_ADVANCE.y, CAROUSEL_ADVANCE.w, CAROUSEL_ADVANCE.h);
  text(g, round >= CAROUSEL.rounds ? 'TO THE PORTAL' : 'ADVANCE', CAROUSEL_ADVANCE.x + CAROUSEL_ADVANCE.w / 2, CAROUSEL_ADVANCE.y + 3, { align: 'center', color: GOLD, shadow: false });
  const tw = VIEW_W / CAROUSEL_TABS.length;
  CAROUSEL_TABS.forEach((t, i) => {
    const on = i === v.tab;
    if (on) {
      g.fillStyle = '#1f2a3a';
      g.fillRect(i * tw, TAB_Y, tw, TAB_H);
    }
    text(g, t, i * tw + tw / 2, TAB_Y + 3, { align: 'center', color: on ? GOLD : SOFT, shadow: false });
  });
  switch (CAROUSEL_TABS[v.tab]) {
    case 'HIRING':
      drawHiring(g, s, v);
      break;
    case 'MY STAFF':
      drawStaff(g, s, v);
      break;
    default:
      drawLeague(g, s, v);
  }
}

function drawHiring(g: CanvasRenderingContext2D, s: SeasonState, v: CarouselView): void {
  const chairs = openChairs(s);
  const cs = s.carousel!;
  if (!chairs.length) {
    text(g, 'YOUR STAFF IS FULL', VIEW_W / 2, 120, { align: 'center', color: SOFT });
    text(g, 'TO REPLACE A COACH, FIRE HIM ON THE MY STAFF TAB', VIEW_W / 2, 136, { align: 'center', color: DIM });
    drawHint(g, v.note || 'A/D: TAB  SPACE: ADVANCE  F: STAFF HIRES  ESC: HUB');
    return;
  }
  chairs.forEach((c, i) => {
    const r = chairChipRect(i);
    const on = i === v.chair;
    g.fillStyle = on ? '#24324a' : inBox(r, v.mx, v.my) ? '#182232' : '#101620';
    g.fillRect(r.x, r.y, r.w, r.h);
    const role = splitChair(c).role;
    const offered = cs.offers[c] ? '*' : '';
    text(g, `${role}${offered}`, r.x + r.w / 2, r.y + 2, { align: 'center', color: on ? GOLD : SOFT, shadow: false });
  });
  const chair = chairs[v.chair];
  const role = splitChair(chair).role;
  const rows = hiringRows(s, v);
  const cols = { name: 10, age: 122, from: 156, rep: 252, r: 290, motive: 490, status: 572 };
  const head = LIST_Y - 12;
  text(g, 'NAME', cols.name, head, { color: DIM, shadow: false });
  text(g, 'AGE', cols.age, head, { color: DIM, shadow: false });
  text(g, 'NOW', cols.from, head, { color: DIM, shadow: false });
  text(g, 'REP', cols.rep, head, { color: DIM, shadow: false });
  const keys = rows[0] ? seenRatings(s, rows[0].id, role).map((x) => x.k) : [];
  keys.forEach((k, i) => text(g, SHORT[k], cols.r + i * 50, head, { color: DIM, shadow: false }));
  text(g, 'WANTS', cols.motive, head, { color: DIM, shadow: false });
  rows.slice(v.top, v.top + CAROUSEL_ROWS).forEach((c, i) => {
    const y = LIST_Y + i * LINE;
    rowBack(g, i, v.top + i === v.sel, v);
    const coach = coachNow(s, c.id, role);
    const talked = cs.talks[c.id] ?? 0;
    fitCell(g, nameFit(g, coachName(coach), cols.age - cols.name - 8), cols.name, y, cols.age - cols.name - 8, { color: talked ? ACCENT : '#ffffff', shadow: false });
    text(g, String(coach.age), cols.age, y, { color: SOFT, shadow: false });
    fitCell(g, fromText(c.from), cols.from, y, cols.rep - cols.from - 8, { color: SOFT, shadow: false });
    text(g, String(Math.round(c.rep)), cols.rep, y, { color: GOLD, shadow: false });
    seenRatings(s, c.id, role).forEach((x, j) => text(g, x.lo === x.hi ? String(x.lo) : `${x.lo}-${x.hi}`, cols.r + j * 50, y, { color: x.lo === x.hi ? '#ffffff' : SOFT, shadow: false }));
    fitCell(g, talked ? motiveOf(c.id).toUpperCase() : '?', cols.motive, y, cols.status - cols.motive - 8, { color: talked ? ACCENT : DIM, shadow: false });
    const st = cs.offers[chair] === c.id ? ['OFFERED', GREEN] : cs.declined[chair]?.includes(c.id) ? ['DECLINED', RED] : ['', SOFT];
    fitCell(g, st[0], cols.status, y, VIEW_W - 8 - cols.status, { color: st[1], shadow: false });
  });
  const c = rows[v.sel];
  if (c) drawCandidate(g, s, v, chair, c);
  const pending = callsNow(s).filter((x) => !x.ans).length;
  drawHint(g, v.note || (pending ? `CALLS FOR YOUR STAFF: ${pending} TO ANSWER ON THE MY STAFF TAB` : 'W/S Q/E: CHAIR  1 OFFER  2 INTERVIEW  3-6 TERMS  SPACE: NEXT ROUND  ESC'));
}

let suitorMemo: { key: string; ids: Map<string, string[]> } = { key: '', ids: new Map() };

/** ALSO TALKING TO: the open CPU chairs he's a candidate for (cached for the round). */
function suitors(s: SeasonState, id: string, role: AnyRole): string[] {
  const key = `${s.seed}|${s.year}|${s.offseason?.round}|${s.carousel?.open.length}`;
  if (suitorMemo.key !== key) suitorMemo = { key, ids: new Map() };
  const k = `${id}:${role}`;
  if (!suitorMemo.ids.has(k)) suitorMemo.ids.set(k, suitorsOf(s, id, role));
  return suitorMemo.ids.get(k)!;
}

/** The term chips on an offer: every term that fits the chair. */
export function termChips(role: AnyRole): TermKind[] {
  return TERM_KINDS.filter((k) => termFits(k, role));
}

export function termChipRect(i: number): { x: number; y: number; w: number; h: number } {
  return { x: 8 + i * 110, y: CARD_Y + 85, w: 106, h: 11 };
}

const CHIP: Record<TermKind, string> = { ahc: 'ASST HC', heir: 'SUCCESSOR', two: '2 PROJECTS', lead: 'LEAD' };

const INTEREST_COLOR: Record<string, string> = { EAGER: GREEN, OPEN: GREEN, 'ON THE FENCE': GOLD, LUKEWARM: SOFT, COLD: RED };

/**
 * The candidate's card: who he is, his INTEREST in the job (with the offer's terms) and who else is
 * talking to him, what the interviews found (his motive and asks, then what pulls him and what worries
 * him), his résumé, what he brings, and the terms on the user's offer.
 */
function drawCandidate(g: CanvasRenderingContext2D, s: SeasonState, v: CarouselView, chair: string, c: Candidate): void {
  const cs = s.carousel!;
  const role = splitChair(chair).role;
  const coach = coachNow(s, c.id, role);
  const talked = cs.talks[c.id] ?? 0;
  const offered = cs.offers[chair] === c.id;
  const y0 = CARD_Y;
  g.fillStyle = '#151c27';
  g.fillRect(4, y0, VIEW_W - 8, 340 - y0);
  text(g, `${coach.first.toUpperCase()} ${coach.last.toUpperCase()}, ${coach.age}  FOR ${titleOf(role)}`, 10, y0 + 4);
  const now = c.from === 'outside' ? 'SMALL SCHOOLS' : c.from === 'ga' ? 'YOUR GRAD ASSISTANT' : c.from === 'free' ? 'OUT OF A JOB' : `${teamById(splitChair(c.from).team).abbr} ${titleOf(splitChair(c.from).role)}`;
  text(g, `NOW: ${now}  REP ${Math.round(c.rep)}`, 10, y0 + 14, { color: SOFT });
  // Interest, with the terms on the offer (a what-if before he has one).
  const it = interestOf(s, c, chair);
  text(g, 'INTEREST:', 10, y0 + 24, { color: DIM, shadow: false });
  text(g, it.word, 86, y0 + 24, { color: INTEREST_COLOR[it.word], shadow: false });
  const others = c.from.includes(':') || c.from === 'free' ? suitors(s, c.id, role) : [];
  if (others.length) fitCell(g, `ALSO A CANDIDATE AT: ${others.slice(0, 3).map((ch) => teamById(splitChair(ch).team).abbr).join(', ')}${others.length > 3 ? ` +${others.length - 3}` : ''}`, 190, y0 + 24, 384, { color: SOFT, shadow: false });
  // The interviews.
  if (!talked) text(g, 'INTERVIEW HIM: HIS MOTIVE AND WHAT HE ASKS FOR, THEN WHAT HE THINKS OF YOU', 10, y0 + 34, { color: DIM });
  else {
    const asks = asksOf(c.id, role);
    fitCell(g, `${MOTIVE_TEXT[motiveOf(c.id)]}`, 10, y0 + 34, 480, { color: ACCENT });
    text(g, `HE ASKS FOR: ${asks.length ? asks.map((k) => TERM_LABEL[k]).join(', ') : 'NOTHING BUT THE JOB'}`, 10, y0 + 44, { color: ACCENT });
  }
  if (talked >= 2) {
    const r = readOf(s, c, chair);
    fitCell(g, `LIKES: ${r.likes.join(', ') || 'NOTHING IN PARTICULAR'}`, 10, y0 + 54, 608, { color: GREEN, shadow: false });
    fitCell(g, `WORRIED: ${r.worried.join(', ') || 'NOTHING'}`, 10, y0 + 64, 608, { color: RED, shadow: false });
  } else {
    fitCell(g, resumeLine(s, c.id), 10, y0 + 54, 608, { color: '#e6e6e6', shadow: false });
    const extra: string[] = [];
    // A coordinator's draw with recruits and transfers, against the league's (season/coordDraw.ts).
    if ((role === 'OC' || role === 'DC') && COORD.on) {
      const d = drawOf(s, c.id, role, (coach as Coach).r.recruit ?? 50, teamById(splitChair(chair).team).profile.tier);
      extra.push(`DRAW ${d >= 0 ? '+' : ''}${d.toFixed(1)}`);
    }
    if (role === 'OC') {
      const sig = signatures(coach as Coach).map((p) => p.name.toUpperCase()).join(', ');
      extra.push(`RUNS ${STYLES[ocStyle(coach as Coach)].name.toUpperCase()}: ${ocBook(coach as Coach).length} PLAYS${sig ? `, PLUS ${sig}` : ''}`);
    }
    else if (role !== 'HC' && role !== 'DC' && role !== 'TRAINER' && role !== 'ST') extra.push(`PIPELINES: ${pipeLabel(coachPipe(s, c.id))}`);
    fitCell(g, extra.join('. '), 10, y0 + 64, 608, { color: SOFT, shadow: false });
  }
  // What follows him from the chair he's leaving: the recruits he's working, and his players there if they transfer.
  if (c.from.includes(':')) {
    const line = bringsLine(bringsOf(s, c.from, c.id), teamById(splitChair(c.from).team).abbr);
    if (line) fitCell(g, line, 10, y0 + 74, 584, { color: GREEN, shadow: false });
  }
  // Terms: chips 3-6, live once the offer is made.
  const chips = termChips(role);
  if (s.config.delegate.carousel) return;
  if (!chips.length) {
    text(g, 'NO TERMS FOR A HEAD COACH JOB', 10, y0 + 84, { color: DIM, shadow: false });
  } else {
    const on = cs.terms?.[chair] ?? [];
    const can = offered ? termOptions(s, chair, c.id, role) : [];
    const asks = talked ? asksOf(c.id, role) : [];
    chips.forEach((k, i) => {
      const r = termChipRect(i);
      const sel = on.includes(k);
      g.fillStyle = sel ? '#2c4a2c' : inBox(r, v.mx, v.my) && offered ? '#24324a' : '#101620';
      g.fillRect(r.x, r.y, r.w, r.h);
      const st = k === 'lead' ? leadState(s, c.id) : undefined;
      const label = `${i + 3} ${k === 'lead' ? `LEAD${st ? ` ${st}` : ''}` : CHIP[k]}${asks.includes(k) ? '*' : ''}`;
      text(g, label, r.x + 4, r.y + 2, { color: sel ? GREEN : !offered ? DIM : can.includes(k) ? '#ffffff' : RED, shadow: false });
    });
    text(g, offered ? 'TERMS ARE PROMISES. * HE ASKED FOR IT. RED: SOMEONE HOLDS IT' : 'OFFER FIRST, THEN TERMS: 1 ASST HC, 1 SUCCESSOR, 1 LEAD A STATE', 10, y0 + 98, { color: DIM, shadow: false });
  }
  drawButton(g, carouselActionRect(0), offered ? '1 WITHDRAW' : '1 OFFER', v);
  drawButton(g, carouselActionRect(1), `2 INTERVIEW (${cs.talksLeft})`, v);
}

function drawStaff(g: CanvasRenderingContext2D, s: SeasonState, v: CarouselView): void {
  const u = s.config.userTeamId;
  const staff = staffFor(s, u);
  const open = new Set(userChairs(s));
  const head = LIST_Y - 12;
  const cols = { role: 10, name: 150, age: 262, rep: 296, ovr: 330, loy: 368, terms: 406, call: 500 };
  const me = headCoachFor(s, u);
  const tree = treeOf(s, me.id);
  const heads = tree.filter((x) => x.role === 'HC').length;
  text(g, `YOU: DEV ${me.r.develop}  REC ${me.r.recruit}  EVAL ${me.r.eval}  GAME ${me.r.game}   TREE ${treeScore(tree)}: ${heads} HC OF ${tree.length} BRANCHES`, 10, 52, { color: GOLD });
  for (const [k, label] of [['role', 'CHAIR'], ['name', 'COACH'], ['age', 'AGE'], ['rep', 'REP'], ['ovr', 'OVR'], ['loy', 'LOY'], ['terms', 'TERMS'], ['call', 'CALLS']] as const)
    text(g, label, cols[k], head, { color: DIM, shadow: false });
  const calls = s.carousel?.calls ?? [];
  const callText = (id: string): [string, string] => {
    const c = calls.filter((x) => x.id === id).pop();
    if (!c) return ['', SOFT];
    const who = teamById(splitChair(c.chair).team).abbr;
    if (c.out === 'left') return [`LEFT: ${who}`, RED];
    if (c.out === 'stayed') return [`STAYED (${who})`, GREEN];
    if (c.ans === 'block') return [`BLOCKED ${who}`, GOLD];
    if (c.ans === 'counter') return [`COUNTERED ${who}`, ACCENT];
    return [`${who} CALLS${c.ans === 'go' ? ': TALKING' : '!'}`, c.ans ? SOFT : GOLD];
  };
  staffRows().forEach((role, i) => {
    const y = LIST_Y + i * LINE;
    rowBack(g, i, i === v.sel, v);
    fitCell(g, titleOf(role), cols.role, y, cols.name - cols.role - 8, { color: SOFT, shadow: false });
    if (open.has(chairOf(u, role))) {
      text(g, 'OPEN', cols.name, y, { color: RED, shadow: false });
      return;
    }
    const c = staff[role];
    const loy = loyOf(s, c.id);
    fitCell(g, nameFit(g, coachName(c), cols.age - cols.name - 8), cols.name, y, cols.age - cols.name - 8, { shadow: false });
    text(g, String(c.age), cols.age, y, { color: SOFT, shadow: false });
    text(g, String(Math.round(repOf(s, c.id, role))), cols.rep, y, { color: GOLD, shadow: false });
    text(g, String(Math.round(coachWorth(c))), cols.ovr, y, { shadow: false });
    text(g, String(loy), cols.loy, y, { color: loy >= 65 ? GREEN : loy < 35 ? RED : SOFT, shadow: false });
    fitCell(g, termTags(s, c.id), cols.terms, y, 88, { color: ACCENT, shadow: false });
    const [ct, cc] = callText(c.id);
    text(g, ct, cols.call, y, { color: cc, shadow: false });
  });
  // The graduate assistants: promote one from the HIRING tab.
  gasFor(s, u).forEach((id, i) => {
    const y = LIST_Y + (staffRows().length + i) * LINE;
    const c = coachNow(s, id, parseCoachId(id)!.role);
    fitCell(g, `GRAD ASST (${c.role})`, cols.role, y, cols.name - cols.role - 8, { color: DIM, shadow: false });
    fitCell(g, nameFit(g, coachName(c), cols.age - cols.name - 8), cols.name, y, cols.age - cols.name - 8, { color: SOFT, shadow: false });
    text(g, String(c.age), cols.age, y, { color: SOFT, shadow: false });
    text(g, String(Math.round(repOf(s, id, c.role))), cols.rep, y, { color: GOLD, shadow: false });
    text(g, String(Math.round(coachWorth(c))), cols.ovr, y, { color: SOFT, shadow: false });
  });
  const role = staffRows()[v.sel];
  const chair = role && chairOf(u, role);
  if (!role || open.has(chair) || s.config.delegate.carousel) {
    drawHint(g, v.note || 'W/S: COACH  A/D: TAB  SPACE: NEXT ROUND  ESC: HUB');
    return;
  }
  const c = staff[role];
  const call = callsNow(s).find((x) => x.id === c.id);
  g.fillStyle = '#151c27';
  g.fillRect(4, CARD_Y, VIEW_W - 8, 340 - CARD_Y);
  // His name opens his STAFF card.
  linkRun(g, [{ t: coachName(c).toUpperCase(), link: coachLink(u, c.id) }, { t: `, ${titleOf(role)}  LOYALTY ${loyOf(s, c.id)}` }], 10, CARD_Y + 4, {});
  if (call) {
    const asks = asksOf(c.id, role);
    const ct = call.ans === 'counter' ? call.terms ?? [] : counterTerms(s, chair, c.id, role);
    fitCell(g, `${teamById(splitChair(call.chair).team).school.toUpperCase()} WANTS TO TALK TO HIM FOR ${titleOf(splitChair(call.chair).role)}.`, 10, CARD_Y + 16, 480, { color: GOLD });
    fitCell(g, `HE ASKS FOR: ${asks.length ? asks.map((k) => TERM_LABEL[k]).join(', ') : 'NOTHING'}`, 10, CARD_Y + 27, 480, { color: ACCENT });
    const lines = [
      'LET HIM TALK: HE TAKES IT IF HE LIKES IT MORE THAN HERE.',
      'YOUR TREE GROWS IF HE GOES; CLIMBERS NOTICE.',
      `COUNTER: GIVE HIM ${ct.map((k) => TERM_LABEL[k]).join(', ') || 'NOTHING LEFT TO GIVE'} NOW.`,
      `BLOCK: HE STAYS THIS YEAR. LOYALTY ${TERMS.loy.block}.`,
    ];
    lines.forEach((t, i) => fitCell(g, t, 10, CARD_Y + 42 + i * 11, 480, { color: DIM, shadow: false }));
    if (!call.ans || call.ans === 'go') {
      drawButton(g, carouselActionRect(1), call.ans === 'go' ? 'TALKING' : '2 LET HIM TALK', v);
      drawButton(g, carouselActionRect(2), '3 COUNTER', v);
      drawButton(g, carouselActionRect(3), '4 BLOCK', v);
    } else text(g, call.ans === 'block' ? 'BLOCKED' : 'COUNTERED', VIEW_W - 71, CARD_Y + 20, { align: 'center', color: GOLD, shadow: false });
  } else {
    const held = termTags(s, c.id);
    text(g, held ? `HOLDS: ${held}. TERMS KEEP HIM WHEN SCHOOLS CALL.` : 'HOLDS NO TERMS.', 10, CARD_Y + 16, { color: ACCENT });
    text(g, 'LOYALTY RISES WITH TERMS HE ASKED FOR AND STAYING; A BLOCK OR A', 10, CARD_Y + 31, { color: DIM, shadow: false });
    text(g, 'BROKEN TERM COSTS IT. OVER 50 IT KEEPS HIM WHEN OTHERS CALL.', 10, CARD_Y + 42, { color: DIM, shadow: false });
  }
  drawButton(g, carouselActionRect(0), '1 FIRE', v);
  const pending = callsNow(s).filter((x) => !x.ans).length;
  drawHint(g, v.note || (pending ? `${pending} CALL${pending > 1 ? 'S' : ''} TO ANSWER: 2 TALK  3 COUNTER  4 BLOCK. UNANSWERED, HE TALKS` : 'W/S: COACH  1: FIRE (OPENS HIS CHAIR)  A/D: TAB  SPACE: NEXT ROUND  ESC: HUB'));
}

function drawLeague(g: CanvasRenderingContext2D, s: SeasonState, v: CarouselView): void {
  const rows = leagueRows(s);
  if (!rows.length) text(g, 'NO COACHING CHANGES YET', VIEW_W / 2, 120, { align: 'center', color: SOFT });
  const n = 24;
  // From the first item scrolled to, each wrapped (later lines indented), as many as fit.
  let line = 0;
  for (const item of rows.slice(v.top)) {
    const ls = wrap(item.text.toUpperCase(), 76);
    if (line + ls.length > n) break;
    ls.forEach((t, k) => text(g, k ? `  ${t}` : t, 10, 54 + (line + k) * 11, { color: item.teams.includes(s.config.userTeamId) ? GOLD : '#e6e6e6', shadow: false }));
    line += ls.length;
  }
  drawHint(g, v.note || 'W/S: SCROLL  A/D: TAB  SPACE: NEXT ROUND  ESC: HUB');
}
