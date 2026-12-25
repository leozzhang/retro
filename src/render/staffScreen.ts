import { coachName, COACH_ROLES, COACH_TITLE, GROUPS, parseCoachId, type AnyRole, type Coach, type CoachRole, type Group, type HeadCoach, type RatingName } from '../data/coaches';
import { athleteName, generatedAthlete } from '../data/depth';
import { GROUP_POS } from '../data/emphasis';
import { ocStyle, STYLES } from '../data/offStyles';
import { overall } from '../data/positions';
import { teamById } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import { bondOf, coachNow, coachWorth, repOf, treeOf, yearsTogether } from '../season/carousel';
import { coachStops, coachBio, STOP_ROLE } from '../season/coachBio';
import { coachEdge, coachTraits, groupXp, headDevelopZ, headRecruit, HEAD_EFFECT } from '../season/coaching';
import { coachPipe, pipeLabel } from '../season/recruiting';
import { creditPicks, roomCredits, ROOM, type RoomCredit } from '../season/roomCredit';
import { haloPicks } from '../season/attention';
import { groupOf } from '../season/emphasis';
import { SCOUT_TIERS } from '../season/scouting';
import type { SeasonState } from '../season/types';
import { coachTenure } from '../season/program';
import { canChange, PROJECT, projectSlots, projectsOf, slotsOf, suggestProjects } from '../season/projects';
import { gasFor, headCoachFor, squadFor, staffFor } from '../season/world';
import type { Athlete } from '../data/athletes';
import { linkText } from './links';
import { ovrColor, shortName } from './rosterScreen';
import { inBox, wrap } from './teamScreen';
import { text } from './text';

/**
 * The STAFF tab of a program page (render/programScreen.ts), for any team; the hub's STAFF item opens the
 * user's own. Every coach on the left; on the right the selected one's card: OVERVIEW (his ratings and what
 * each does for the program now, his room credit), CAREER (where he played, every stop), ROOM (his players,
 * and the drafted players and national names he coached), TREE (who came up under him, who he came up
 * under). See docs/COACHES.md, "Staff page".
 */

export interface StaffView {
  sel: number;
  /** 0 OVERVIEW, 1 CAREER, 2 ROOM, 3 TREE. */
  tab: number;
  scroll: number;
  mx: number;
  my: number;
  /** What the last click did, or why it couldn't. */
  note?: string;
}

export const newStaffView = (): StaffView => ({ sel: 0, tab: 0, scroll: 0, mx: 0, my: 0 });

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const ACCENT = '#9ad7ff';
const GOLD = '#ffd23f';
const GREEN = '#7dff9a';
const RED = '#ff7a7a';

const LIST_X = 6;
const LIST_W = 250;
const LIST_TOP = 50;
const ROW_H = 16;
const CARD_X = 264;
const CARD_R = VIEW_W - 6;
const CARD_TOP = 36;
const CARD_BOTTOM = 342;
const LINE = 11;
const BODY_Y = CARD_TOP + 60;
const CHARS = 44;

const CARD_TABS = ['OVERVIEW', 'CAREER', 'ROOM', 'TREE'] as const;
const CARD_TAB_BTNS = CARD_TABS.map((l, i) => {
  let x = CARD_X + 8;
  for (let j = 0; j < i; j++) x += (CARD_TABS[j].length + 2) * 8 + 4;
  return { x, y: CARD_TOP + 42, w: (l.length + 2) * 8, h: 11 };
});

export const STAFF_HINT = 'W/S COACH  A/D: OVERVIEW CAREER ROOM TREE  ROOM: CLICK PROJ  WHEEL SCROLL  ESC BACK';

/** One row on the left: the head coach, the assistants, then the GAs. */
export interface StaffRow {
  role: AnyRole;
  ga?: boolean;
  id: string;
  c: Coach | HeadCoach;
}

export function staffPageRows(s: SeasonState, team: string): StaffRow[] {
  const staff = staffFor(s, team);
  const hc = headCoachFor(s, team);
  const out: StaffRow[] = [{ role: 'HC', id: hc.id, c: hc }, ...COACH_ROLES.map((role) => ({ role: role as AnyRole, id: staff[role].id, c: staff[role] as Coach | HeadCoach }))];
  for (const id of gasFor(s, team)) {
    const at = parseCoachId(id);
    if (at) out.push({ role: at.role, ga: true, id, c: coachNow(s, id, at.role) });
  }
  return out;
}

export function staffRowAt(x: number, y: number, n: number): number {
  if (x < LIST_X || x >= LIST_X + LIST_W || y < LIST_TOP) return -1;
  const i = Math.floor((y - LIST_TOP) / ROW_H);
  return i < n ? i : -1;
}

export function staffTabAt(x: number, y: number): number {
  return CARD_TAB_BTNS.findIndex((b) => inBox(b, x, y));
}

export const STAFF_TABS = CARD_TABS.length;

const isGroup = (r: AnyRole): r is Group => (GROUPS as string[]).includes(r);
const shortRole = (row: StaffRow) => (row.ga ? 'GA' : row.role === 'TRAINER' ? 'TRN' : row.role);
const isUser = (s: SeasonState, team: string, row: StaffRow) => row.role === 'HC' && team === s.config.userTeamId;

// ------------------------------------------------------------ room credit, cached per state

const creditCache = new WeakMap<SeasonState, { key: string; all: RoomCredit[]; recent: RoomCredit[]; program: Map<string, number> }>();

/** Every credit in the history, the last three drafts' (what recruiting and the portal read), and the programs' picks over those drafts. */
function credits(s: SeasonState) {
  const key = `${s.year}:${s.phase}:${s.history.length}:${s.offseason?.stage ?? ''}`;
  const hit = creditCache.get(s);
  if (hit?.key === key) return hit;
  const drafts = s.history.filter((h) => h.draft).slice(-3);
  const program = new Map<string, number>();
  for (const h of drafts) for (const p of h.draft!) program.set(`${p.team}:${groupOf(p.pos)}`, (program.get(`${p.team}:${groupOf(p.pos)}`) ?? 0) + 1);
  for (const [k, v] of haloPicks(drafts)) program.set(k, (program.get(k) ?? 0) + v);
  const out = { key, all: roomCredits(s, s.history), recent: roomCredits(s, drafts), program };
  creditCache.set(s, out);
  return out;
}

/**
 * A candidate's résumé in a line for the hiring card: players he coached who were drafted (in his own
 * room, anywhere), his projects and the upside they found, and his last two stops.
 */
export function resumeLine(s: SeasonState, id: string): string {
  const mine = credits(s).all.filter((c) => c.coach === id && c.k === 'draft' && c.share >= 0.5);
  const first = mine.filter((c) => c.round === 1).length;
  const pj = s.coaches?.[id]?.pj ?? [];
  const found = pj.filter((x) => x.u > 0).length;
  const short = (r: string) => (r === 'GA' ? 'GA' : r === 'QC' ? 'QC' : r === 'TRAINER' ? 'TRN' : r);
  const stops = coachStops(s, id).slice(-3, -1).reverse().map((x) => `${x.team ? teamById(x.team).abbr : x.label} ${short(x.role)}`);
  const bits = [`${mine.length} DRAFTED${first ? ` (${first} RD 1)` : ''}`];
  if (pj.length) bits.push(`${pj.length} PROJECTS, ${found} FOUND UPSIDE`);
  if (stops.length) bits.push(`BEFORE: ${stops.join(', ')}`);
  return bits.join('. ');
}

/** What a credit says: RD 1 (#12), NATIONAL NAME, HEISMAN WINNER. */
function creditText(c: RoomCredit): string {
  if (c.k === 'draft') return `RD ${c.round}`;
  if (c.k === 'att') return c.stage === 2 ? 'NATIONAL NAME' : 'NATIONAL BUZZ';
  return c.place === 1 ? 'HEISMAN WINNER' : 'HEISMAN FINALIST';
}

function creditName(c: RoomCredit): string {
  if (c.name) return c.name;
  const a = generatedAthlete(c.id);
  return a ? athleteName(a) : 'A FINALIST';
}

// ------------------------------------------------------------ drawing

export function drawStaffPage(g: CanvasRenderingContext2D, s: SeasonState, team: string, v: StaffView): void {
  const rows = staffPageRows(s, team);
  const hy = LIST_TOP - 11;
  text(g, 'COACH', LIST_X + 6, hy, { color: DIM, shadow: false });
  text(g, 'AGE', LIST_X + 182, hy, { align: 'right', color: DIM, shadow: false });
  text(g, 'YRS', LIST_X + 212, hy, { align: 'right', color: DIM, shadow: false });
  text(g, 'OVR', LIST_X + LIST_W - 6, hy, { align: 'right', color: DIM, shadow: false });
  rows.forEach((row, i) => {
    const y = LIST_TOP + i * ROW_H;
    const sel = i === v.sel;
    const hover = staffRowAt(v.mx, v.my, rows.length) === i;
    g.fillStyle = sel ? '#22324a' : hover ? '#1a2535' : '#151d29';
    g.fillRect(LIST_X, y, LIST_W, ROW_H - 2);
    const ty = y + 3;
    text(g, shortRole(row), LIST_X + 6, ty, { color: sel ? GOLD : SOFT, shadow: false });
    text(g, isUser(s, team, row) ? 'YOU' : coachName(row.c).slice(0, 15), LIST_X + 40, ty, { color: '#ffffff', shadow: false });
    text(g, String(row.c.age), LIST_X + 182, ty, { align: 'right', color: SOFT, shadow: false });
    text(g, String(inChair(s, team, row)), LIST_X + 212, ty, { align: 'right', color: SOFT, shadow: false });
    const o = Math.round(coachWorth(row.c));
    text(g, String(o), LIST_X + LIST_W - 6, ty, { align: 'right', color: ovrColor(o), shadow: false });
    // A pip for a position coach carrying room credit.
    if (!row.ga && isGroup(row.role) && credits(s).recent.some((c) => c.coach === row.id && c.role === row.role)) {
      g.fillStyle = GOLD;
      g.fillRect(LIST_X + 216, ty + 2, 3, 3);
    }
  });
  const foot = LIST_TOP + rows.length * ROW_H + 4;
  text(g, 'YRS: SEASONS IN HIS CHAIR', LIST_X + 6, foot, { color: DIM, shadow: false });
  text(g, 'GOLD DOT: CARRIES ROOM CREDIT', LIST_X + 6, foot + LINE, { color: DIM, shadow: false });

  const row = rows[Math.min(v.sel, rows.length - 1)];
  if (row) drawCard(g, s, team, row, v);
}

/** Seasons in his chair, this one included: a GA's since he came on, the user's as the program page counts them. */
function inChair(s: SeasonState, team: string, row: StaffRow): number {
  if (row.role === 'HC') return coachTenure(s, team).year;
  const at = row.ga ? parseCoachId(row.id) : undefined;
  if (at?.year !== undefined) return Math.max(1, s.year - at.year);
  return (s.coaches?.[row.id]?.t ?? coachTraits(row.id).tenure) + 1;
}

function drawCard(g: CanvasRenderingContext2D, s: SeasonState, team: string, row: StaffRow, v: StaffView): void {
  g.fillStyle = '#151d29';
  g.fillRect(CARD_X, CARD_TOP, CARD_R - CARD_X, CARD_BOTTOM - CARD_TOP);
  const x = CARD_X + 8;
  const c = row.c;
  const you = isUser(s, team, row);
  text(g, you ? 'YOU' : `${c.first} ${c.last}`.toUpperCase().slice(0, 30), x, CARD_TOP + 6);
  const title = row.ga ? `GRAD ASSISTANT (${row.role})` : row.role === 'HC' ? 'HEAD COACH' : COACH_TITLE[row.role as CoachRole];
  text(g, `${title}  AGE ${c.age}`.slice(0, CHARS), x, CARD_TOP + 18, { color: ACCENT });
  const o = Math.round(coachWorth(c));
  text(g, String(o), CARD_R - 10, CARD_TOP + 6, { size: 16, align: 'right', color: ovrColor(o) });
  const rep = Math.round(repOf(s, row.id, row.role));
  const yrs = inChair(s, team, row);
  text(g, `REPUTATION ${rep}  IN THIS CHAIR ${yrs} YR${yrs > 1 ? 'S' : ''}`, x, CARD_TOP + 30, { color: '#cfd6df', shadow: false });

  CARD_TAB_BTNS.forEach((b, i) => {
    const on = v.tab === i;
    g.fillStyle = on ? '#2c3b52' : inBox(b, v.mx, v.my) ? '#1f2a3a' : '#1a2230';
    g.fillRect(b.x, b.y, b.w, b.h);
    text(g, CARD_TABS[i], b.x + b.w / 2, b.y + 2, { align: 'center', color: on ? GOLD : SOFT, shadow: false });
  });

  const lines = v.tab === 1 ? careerLines(s, row) : v.tab === 2 ? roomLines(s, team, row) : v.tab === 3 ? treeLines(s, row, you) : overviewLines(s, team, row);
  const fit = Math.floor((CARD_BOTTOM - BODY_Y - 4) / LINE);
  const top = Math.max(0, Math.min(v.scroll, lines.length - fit));
  v.scroll = top;
  buttons = [];
  lines.slice(top, top + fit).forEach((l, i) => {
    const y = BODY_Y + i * LINE;
    if (l.btn) drawButton(g, x + 27 * 8, y, l.btn, v);
    if (l.link) linkText(g, l.t.slice(0, CHARS), x, y, { color: l.c ?? '#e6e6e6', shadow: false }, l.link);
    else text(g, l.t.slice(0, CHARS), x, y, { color: l.c ?? '#e6e6e6', shadow: false });
    // Colored pieces over the line, by character column (the font is monospaced, 8 px).
    for (const p of l.parts ?? []) text(g, p.t, x + p.at * 8, y, { color: p.c, shadow: false });
    if (l.r) text(g, l.r, CARD_R - 8, y, { align: 'right', color: l.rc ?? SOFT, shadow: false });
  });
  if (lines.length > fit) text(g, `${top + 1}-${Math.min(lines.length, top + fit)} OF ${lines.length}`, CARD_R - 8, CARD_BOTTOM - 10, { align: 'right', color: DIM, shadow: false });
  if (v.note) text(g, v.note.slice(0, CHARS - 10), x, CARD_BOTTOM - 10, { color: GOLD, shadow: false });
}

/** The PROJ buttons drawn this frame: where, and which player. */
let buttons: { b: { x: number; y: number; w: number; h: number }; id: string }[] = [];

/** The PROJ button under the mouse: the player it's for. */
export function staffButtonAt(x: number, y: number): string | undefined {
  return buttons.find((k) => inBox(k.b, x, y))?.id;
}

function drawButton(g: CanvasRenderingContext2D, x: number, y: number, btn: NonNullable<Line['btn']>, v: StaffView): void {
  const b = { x: x - 3, y: y - 2, w: 38, h: 11 };
  if (btn.live) {
    buttons.push({ b, id: btn.id });
    g.fillStyle = btn.on ? '#4a3a10' : inBox(b, v.mx, v.my) ? '#2c3b52' : '#1a2230';
    g.fillRect(b.x, b.y, b.w, b.h);
  }
  if (btn.on || btn.live) text(g, 'PROJ', x + 1, y, { color: btn.on ? GOLD : DIM, shadow: false });
}

type Line = {
  t: string; c?: string; r?: string; rc?: string; link?: Parameters<typeof linkText>[5]; parts?: { at: number; t: string; c: string }[];
  /** A PROJ toggle at column 27: his player id, whether he's a project, and whether the user can click it. */
  btn?: { id: string; on: boolean; live: boolean };
};
const head = (t: string): Line => ({ t, c: ACCENT });
const gap: Line = { t: '' };
const para = (t: string, c = SOFT): Line[] => wrap(t, CHARS).map((x) => ({ t: x, c }));

const RATING_LABEL: Record<RatingName, string> = { scout: 'SCOUT', teach: 'TEACH', game: 'GAME', recruit: 'RECRUIT', develop: 'DEVELOP', eval: 'EVAL', eye: 'EYE' };

/** His ratings now, against the season before's row: the offseason's growth. */
function ratingLines(s: SeasonState, row: StaffRow, jobs: Partial<Record<RatingName, string>>): Line[] {
  const rows = s.coachCareers?.[row.id]?.seasons ?? [];
  const prev = rows.find((r) => r.year === s.year - 1);
  return (Object.entries(row.c.r) as [RatingName, number][]).map(([k, n]) => {
    const was = prev?.role === row.role ? (prev.r as unknown as Record<string, number>)[k] : undefined;
    const d = was === undefined ? 0 : n - was;
    return {
      t: RATING_LABEL[k], c: '#ffffff', r: d ? `${d > 0 ? '+' : ''}${d}` : '', rc: d > 0 ? GREEN : RED,
      parts: [{ at: 8, t: String(n).padStart(2), c: ovrColor(n) }, { at: 11, t: (jobs[k] ?? '').slice(0, CHARS - 15), c: SOFT }],
    };
  });
}

function scoutReach(scout: number): string {
  return scout >= SCOUT_TIERS[3] ? 'FINDS EVERY READ' : scout >= SCOUT_TIERS[2] ? 'FINDS THE GOOD READS' : 'FINDS THE BASICS';
}

const signed = (n: number, d = 2) => `${n >= 0 ? '+' : ''}${n.toFixed(d)}`;

function overviewLines(s: SeasonState, team: string, row: StaffRow): Line[] {
  const out: Line[] = [head('RATINGS AND WHAT THEY DO NOW')];
  const r = row.c.r as unknown as Record<string, number>;
  if (row.role === 'HC') {
    const dz = headDevelopZ(s, team);
    out.push(...ratingLines(s, row, {
      develop: `TEAM XP X${(1 + HEAD_EFFECT.devXp * dz).toFixed(2)}`,
      recruit: `INTEREST X${headRecruit(s, team).toFixed(2)}`,
      eval: 'HIRING: SEES PAST REP',
      game: `GAME DAY ${signed(coachEdge(s, team), 1)} OVR`,
    }));
  } else if (isGroup(row.role) && !row.ga) {
    const g = row.role;
    out.push(...ratingLines(s, row, {
      scout: scoutReach(r.scout),
      teach: `${g} XP X${groupXp(s, team, g).toFixed(2)}`,
      game: 'WEEKLY EMPHASIS SIZE',
      recruit: 'INTEREST HE BUILDS',
    }));
  } else {
    out.push(...ratingLines(s, row, { scout: scoutReach(r.scout), teach: row.ga ? 'GROWS UNDER HIS COACH' : '', game: '', recruit: '' }));
  }
  if (row.role === 'OC' && !row.ga) out.push(gap, ...para(`RUNS THE ${STYLES[ocStyle(row.c as Coach)].name.toUpperCase()}. HIS BOOK IS THE ONE WE CALL FROM.`, '#e6e6e6'));
  if (row.role === 'DC' && !row.ga && (row.c as Coach).style) out.push(gap, ...para(`RUNS A${(row.c as Coach).style === 'aggressive' ? 'N' : ''} ${(row.c as Coach).style!.toUpperCase()} DEFENSE.`, '#e6e6e6'));

  if (isGroup(row.role) && !row.ga) {
    const g = row.role;
    const cr = credits(s);
    const mine = cr.recent.filter((c) => c.coach === row.id && c.role === g);
    const picks = mine.reduce((n, c) => n + c.share * creditPicks(c, () => 1), 0);
    const program = cr.program.get(`${team}:${g}`) ?? 0;
    out.push(gap, head('ROOM CREDIT (LAST 3 DRAFTS)'));
    const drafted = mine.filter((c) => c.k === 'draft');
    const first = drafted.filter((c) => c.round === 1).length;
    out.push({ t: `HIS: ${drafted.length} DRAFTED${first ? ` (${first} IN RD 1)` : ''}, ${mine.length - drafted.length} NAMES`, r: picks.toFixed(1), rc: GOLD });
    out.push({ t: `THE PROGRAM'S AT ${g}`, r: program.toFixed(1) });
    out.push(...para(`RECRUITS AND TRANSFERS AT ${g} READ THE NFL PULL AS ${Math.round((1 - ROOM.coach) * 100)}% THE PROGRAM'S, ${Math.round(ROOM.coach * 100)}% HIS. HIS GOES WITH HIM.`));
  }
  if (!row.ga && row.role !== 'TRAINER' && row.role !== 'HC') {
    out.push(gap, { t: 'PIPELINES', c: ACCENT, r: pipeLabel(coachPipe(s, row.id)), rc: '#e6e6e6' });
  }
  if (PROJECT.on && isGroup(row.role) && !row.ga) {
    const ids = projectsOf(s, team)[row.role] ?? [];
    const names = ids.map((id) => squadFor(s, team).athletes.find((a) => a.id === id)).filter((a): a is Athlete => !!a).map((a) => athleteName(a).toUpperCase());
    out.push(gap, { t: 'PROJECT', c: ACCENT, r: names.join(', ') || 'NONE', rc: GOLD });
    const past = s.coaches?.[row.id]?.pj ?? [];
    const found = past.filter((x) => x.u > 0);
    if (past.length) out.push({ t: `PAST: ${past.length}, ${found.length} FOUND UPSIDE (+${found.reduce((n, x) => n + x.u, 0)} POT)`, c: SOFT });
  }
  return out;
}

function careerLines(s: SeasonState, row: StaffRow): Line[] {
  const out: Line[] = [];
  const bio = coachBio(row.id);
  out.push(head('PLAYED'));
  const p = bio.played;
  if (p) {
    const t = teamById(p.team);
    out.push({ t: `${t.school.toUpperCase()} ${p.pos}`, link: { kind: 'team', id: p.team }, r: `${p.from}-${String(p.to).slice(2)}` });
    out.push({ t: p.line, c: p.line === 'ALL-CONFERENCE' ? GOLD : SOFT });
    if (p.nfl) out.push({ t: `NFL: ${p.nfl.years} SEASON${p.nfl.years > 1 ? 'S' : ''}, ${p.nfl.city.toUpperCase()}`, c: GOLD });
  } else {
    out.push({ t: 'DID NOT PLAY IN COLLEGE', c: SOFT });
  }
  out.push(gap, { t: 'YEARS     WHERE', c: DIM, r: 'W-L', rc: DIM });
  const stops = coachStops(s, row.id).reverse();
  for (const st of stops) {
    const yrs = st.from === st.to ? `${st.from}` : `${st.from}-${String(st.to).slice(2)}`;
    const where = st.team ? teamById(st.team).abbr : st.label!;
    const rec = st.w !== undefined ? `${st.w}-${st.l}` : '';
    out.push({ t: `${yrs.padEnd(10)}${where} ${STOP_ROLE(st.role)}`, c: st.to >= s.year - 1 && st.team ? '#ffffff' : '#cfd6df', link: st.team ? { kind: 'team', id: st.team } : undefined, r: rec });
  }
  return out;
}

function roomLines(s: SeasonState, team: string, row: StaffRow): Line[] {
  const out: Line[] = [];
  if (isGroup(row.role) && !row.ga) {
    const g = row.role;
    const ts = s.teamState[team];
    const room = squadFor(s, team).athletes.filter((a) => GROUP_POS[g].includes(a.pos)).sort((a, b) => overall(b.r, b.pos) - overall(a.r, a.pos));
    const mine = team === s.config.userTeamId;
    const proj = PROJECT.on ? projectsOf(s, team)[g] ?? [] : [];
    if (PROJECT.on) {
      const sg = suggestProjects(s, team, g);
      const pick = sg.ids.map((id) => room.find((a) => a.id === id)).filter((a): a is Athlete => !!a);
      const teach = (row.c as Coach).r.teach;
      const slots = slotsOf(s, row.c as Coach);
      out.push(head(`PROJECTS: ${slots} SLOT${slots > 1 ? 'S' : ''} (${slots > projectSlots(teach) ? 'HIS TERMS' : `TEACH ${teach ?? 50}`})`));
      out.push(...para(pick.length ? `HIS PICK: ${pick.map((a) => athleteName(a).toUpperCase()).join(', ')}. ${sg.sees ? `${sg.sure}: HE SEES MORE IN HIM THAN HIS POTENTIAL SAYS.` : 'HUNCH: THE MOST ROOM TO GROW.'}` : 'HIS PICK: NOBODY UNDER A SENIOR.', '#e6e6e6'));
      if (mine) out.push(...para(canChange(s, g) ? 'A PROJECT TAKES 8% OF HIS ROOMMATES\' GAME XP, AND MAY UNLOCK UPSIDE THE ROSTER DOESN\'T SHOW. CLICK PROJ.' : 'SET FOR THE SEASON: ONE CHANGE AFTER THE FIRST GAME, MADE.', DIM));
      out.push(gap);
    }
    out.push(head(`HIS ROOM NOW (${room.length})`), { t: 'NAME            POS OVR POT', c: DIM, r: 'YRS BOND', rc: DIM });
    for (const a of room) {
      const yrs = yearsTogether(s, a, ts?.progress?.[a.id], row.id);
      const pr = ts?.progress?.[a.id];
      const bond = Math.max(bondOf(yrs), pr?.ctc === row.id ? pr.ct ?? 0 : 0);
      const o = overall(a.r, a.pos);
      const on = proj.includes(a.id);
      out.push({
        t: `${shortName(a, 15).padEnd(16)}${a.pos.padEnd(4)}${o}`, c: on ? GOLD : '#e6e6e6', link: { kind: 'player', team, id: a.id },
        parts: [{ at: 23, t: String(a.potential), c: SOFT }],
        r: `${yrs}  ${Math.round(bond * 100)}%`, rc: bond >= 1 ? GOLD : SOFT,
        btn: PROJECT.on && a.year !== 'SR' ? { id: a.id, on, live: mine && canChange(s, g) } : undefined,
      });
    }
    out.push(...para('BOND: HOW HARD HIS LEAVING WOULD LAND ON A PLAYER: SEASONS TOGETHER (FULL AT 3), OR TRUST: BEING HIS PROJECT, GROWING UNDER HIM.', DIM));
    out.push(gap);
  }
  const mine = credits(s).all.filter((c) => c.coach === row.id).sort((a, b) => b.y - a.y || rankOf(a) - rankOf(b));
  out.push(head(`NFL PLAYERS AND NAMES HE COACHED (${mine.length})`));
  if (!mine.length) out.push({ t: s.history.some((h) => h.draft) ? 'NONE YET' : 'NONE YET: THE FIRST DRAFT COMES AFTER THIS SEASON', c: SOFT });
  for (const c of mine) {
    out.push({ t: `${c.y} ${creditName(c).toUpperCase().slice(0, 16).padEnd(17)}${c.pos.padEnd(4)}${teamById(c.team).abbr}`, c: c.k === 'draft' && c.round === 1 ? GOLD : '#e6e6e6', r: creditText(c), rc: c.k === 'draft' ? SOFT : ACCENT });
  }
  return out;
}

const rankOf = (c: RoomCredit) => (c.k === 'heis' ? 0 : c.k === 'draft' ? c.round ?? 7 : 8);

function treeLines(s: SeasonState, row: StaffRow, you: boolean): Line[] {
  const out: Line[] = [];
  const tree = treeOf(s, row.id);
  out.push(head(`HIS TREE: ${tree.length} AT OTHER PROGRAMS`));
  if (!tree.length) out.push(...para(you ? 'NOBODY YET: YOUR ASSISTANTS WHO MOVE ON TO OTHER PROGRAMS GROW IT.' : 'NOBODY YET'));
  for (const n of tree.sort((a, b) => (a.role === 'HC' ? -1 : 0) - (b.role === 'HC' ? -1 : 0))) {
    const c = coachNow(s, n.id, n.role);
    out.push({ t: `${coachName(c).slice(0, 16).padEnd(17)}${teamById(n.team).abbr}`, link: { kind: 'team', id: n.team }, r: n.role === 'HC' ? 'HEAD COACH' : n.role, rc: n.role === 'HC' ? GOLD : SOFT });
  }
  const under = s.coaches?.[row.id]?.under ?? [];
  out.push(gap, head(`WORKED UNDER (${under.length})`));
  if (!under.length) out.push({ t: 'FROM HIS SEASONS HERE ON', c: SOFT });
  for (const id of [...under].reverse()) {
    const at = parseCoachId(id);
    if (!at) continue;
    const c = coachNow(s, id, at.role);
    const now = s.coachCareers?.[id]?.seasons.at(-1);
    out.push({ t: coachName(c), r: now ? `NOW ${teamById(now.team).abbr} ${now.role}` : '', rc: SOFT });
  }
  return out;
}
