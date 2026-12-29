import { coachName, COACH_ROLES, COACH_TITLE, GROUPS, parseCoachId, type AnyRole, type Coach, type CoachRole, type Group, type HeadCoach, type RatingName } from '../data/coaches';
import { athleteName, generatedAthlete } from '../data/depth';
import { GROUP_POS } from '../data/emphasis';
import { ocStyle, STYLES } from '../data/offStyles';
import { overall } from '../data/positions';
import { teamById, TEAMS } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import { bondOf, coachNow, coachWorth, repOf, treeOf, yearsTogether } from '../season/carousel';
import { coachStops, coachBio, STOP_ROLE } from '../season/coachBio';
import { coachEdge, coachTraits, groupXp, headDevelopZ, headRecruit, HEAD_EFFECT } from '../season/coaching';
import { coachPipe, pipeLabel } from '../season/recruiting';
import { creditPicks, roomCredits, type RoomCredit } from '../season/roomCredit';
import { haloPicks } from '../season/attention';
import { groupOf } from '../season/emphasis';
import { SCOUT_TIERS } from '../season/scouting';
import type { SeasonState } from '../season/types';
import { coachTenure } from '../season/program';
import { canChange, PROJECT, projectsOf, slotsOf, suggestProjects } from '../season/projects';
import { gasFor, headCoachFor, squadFor, staffFor } from '../season/world';
import { COORD, coordBond, coordView, gainedUnder, SCHEME_PULL, SIDE_OF } from '../season/coordDraw';
import type { Athlete } from '../data/athletes';
import { coachLink, linkCell, playerLink, type Link } from './links';
import { dotted, drawTooltip, type Tip } from './tooltip';
import { ovrColor, shortName } from './rosterScreen';
import { inBox } from './teamScreen';
import { fitCell, text, textWidth } from './text';
import { LABELS, TROPHY_SHORT, TROPHY_SHORT_UP } from '../data/world';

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
const BODY_Y = CARD_TOP + 66;
const CHARS = 44;

const CARD_TABS = ['OVERVIEW', 'CAREER', 'ROOM', 'TREE'] as const;
const CARD_TAB_BTNS = CARD_TABS.map((l, i) => {
  let x = CARD_X + 8;
  for (let j = 0; j < i; j++) x += (CARD_TABS[j].length + 2) * 8 + 4;
  return { x, y: CARD_TOP + 42, w: (l.length + 2) * 8, h: 11 };
});

export const STAFF_HINT = 'W/S: COACH  A/D: TAB  CLICK PROJ TO SET PROJECTS  HOVER UNDERLINED WORDS  ESC: BACK';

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
  return c.place === 1 ? `WON ${TROPHY_SHORT_UP}` : 'HEIS FINALIST';
}

function creditName(c: RoomCredit): string {
  if (c.name) return c.name;
  const a = generatedAthlete(c.id);
  return a ? athleteName(a) : 'A FINALIST';
}

// ------------------------------------------------------------ who's where, hover tips

const homeCache = new WeakMap<SeasonState, { key: string; at: Map<string, string> }>();

/** The program a coach is on now (head coach, assistant or GA), or undefined: no STAFF page to open. */
export function coachHome(s: SeasonState, id: string): string | undefined {
  const key = `${s.year}:${s.phase}:${s.offseason?.stage}:${s.offseason?.round}:${s.carousel?.moved.length ?? 0}:${s.carousel?.open.length ?? 0}`;
  let hit = homeCache.get(s);
  if (hit?.key !== key) {
    const at = new Map<string, string>();
    for (const t of TEAMS) {
      const open = new Set(s.carousel?.open ?? []);
      if (!open.has(`${t.id}:HC`)) at.set(headCoachFor(s, t.id).id, t.id);
      const staff = staffFor(s, t.id);
      for (const r of COACH_ROLES) if (!open.has(`${t.id}:${r}`)) at.set(staff[r].id, t.id);
      for (const ga of gasFor(s, t.id)) at.set(ga, t.id);
    }
    homeCache.set(s, (hit = { key, at }));
  }
  return hit.at.get(id);
}

/** The user's own head coach reads as YOU anywhere on the page. */
const isYou = (s: SeasonState, id: string) => headCoachFor(s, s.config.userTeamId).id === id;

/** A coach's name, YOU for the user, and a link to his STAFF card when he's on a staff now. */
function coachLine(s: SeasonState, id: string, role: AnyRole): { t: string; link?: Link } {
  if (isYou(s, id)) return { t: 'YOU' };
  const home = coachHome(s, id);
  return { t: coachName(coachNow(s, id, role)), link: home ? coachLink(home, id) : undefined };
}

/** The hover boxes drawn this frame; the one under the mouse is drawn last, on top. */
let tips: { b: { x: number; y: number; w: number; h: number }; tip: Tip }[] = [];

function tipAt(g: CanvasRenderingContext2D, x: number, y: number, chars: number, tip: Tip): void {
  tips.push({ b: { x: x - 1, y: y - 2, w: chars * 8 + 2, h: 12 }, tip });
  dotted(g, x, y, chars);
}

const TIPS = {
  yrs: { title: 'YEARS', body: 'Seasons in this job, this one included.' },
  ovr: { title: 'COACH OVERALL', body: 'His ratings that matter in this job, weighted.' },
  credit: { title: 'ROOM CREDIT', get body() { return `Players he coached in the last 3 drafts who were drafted, became national names or ${TROPHY_SHORT} finalists. Recruits and transfers at his position read half the program's record and half his. His half leaves with him.`; } },
  rep: { title: 'REPUTATION', body: 'What other programs think he\'s worth. Job offers and hiring read it, not his true ratings.' },
  pipes: { title: 'PIPELINES', body: 'States where he recruits best: more interest and sharper reads there. They move with him.' },
  project: { title: 'PROJECT', body: 'A player his coach works with most this season. He takes 8% of his roommates\' game XP, builds trust in his coach (less likely to transfer), and may unlock hidden upside: potential the roster doesn\'t show.' },
  bond: { title: 'BOND', body: 'How hard this coach leaving would hit him: seasons together (full at 3), or trust from being his project and growing under him. A high bond means a bigger morale hit, and a likelier move to the portal or to follow him.' },
  together: { title: 'YEARS TOGETHER', body: 'Seasons this player has had this coach.' },
  pot: { title: 'POTENTIAL', body: 'The overall he\'s expected to grow to. A project can raise it.' },
  sure: { title: 'HOW SURE HE IS', body: 'HUNCH: the most room to grow, nothing more.\nFAIRLY SURE, CONVINCED: he sees more in him than his potential shows. A coach with a better SCOUT is right more often.' },
  style: { title: 'OFFENSIVE STYLE', body: 'His offense. Your playbook is his book.' },
  dstyle: { title: 'DEFENSIVE STYLE', body: 'How often his defense pressures and how much it gives up deep.' },
  tree: { title: 'COACHING TREE', body: 'Coaches who worked under him and moved on to other programs.' },
  under: { title: 'WORKED UNDER', body: 'Head coaches and coordinators he has worked for, most recent first.' },
  nfl: { title: 'PLAYERS HE COACHED', get body() { return `Drafted players, national names and ${TROPHY_SHORT} finalists he coached, anywhere.`; } },
  draw: { title: 'DRAW', body: 'How much recruits and transfers on his side of the ball want to play for him, against the other coordinators at programs of this tier (0 is average, +1 is the top sixth). From his RECRUIT, his reputation and the players he coached who were drafted. It also keeps his own players from transferring.' },
  scheme: { title: 'SCHEME PULL', body: 'His scheme draws a little more interest at the positions it features and a little less at the ones it uses least.' },
  churn: { title: 'STAFF TURNOVER', body: 'Each coordinator change past the first in 3 years costs some interest with every recruit and transfer.' },
  cbond: { title: 'BOND', body: 'How hard his leaving would hit this player: some from seasons together, most from how much he grew while this coordinator ran his side (full at +8 overall). Fire him and the players who grew under him are the likeliest to transfer.' },
} satisfies Record<string, Tip>;

const RATING_TIP = (role: AnyRole, k: RatingName): Tip => {
  const body: Record<RatingName, string> = {
    scout: isGroup(role) ? 'How much of the weekly scouting report he finds, and his eye for talent: whether he spots hidden upside, a player with more in him than his potential shows. He picks his projects with it.' : 'How much of the weekly scouting report he finds, and how exactly.',
    teach: 'How fast his players grow: his group\'s XP multiplier. At 75+ he takes two projects.',
    game: 'His edge on game day, in played and simulated games.',
    recruit: role === 'HC' ? 'Every recruit\'s interest in the program.' : role === 'OC' || role === 'DC'
      ? `What his name is worth to recruits and transfers at every position on his side of the ball. With his reputation and the players he coached who were drafted, it makes his DRAW.`
      : 'The interest his recruiting contacts build at his position.',
    develop: 'How fast the whole roster grows: team XP.',
    eval: 'How well he judges coaches: sharper reads on candidates when hiring.',
  };
  return { title: RATING_LABEL[k], body: body[k] };
};

// ------------------------------------------------------------ drawing

const COL = (n: number) => CARD_X + 8 + n * 8;
const RIGHT = CARD_R - 8;

export function drawStaffPage(g: CanvasRenderingContext2D, s: SeasonState, team: string, v: StaffView): void {
  tips = [];
  const rows = staffPageRows(s, team);
  const hy = LIST_TOP - 11;
  text(g, 'COACH', LIST_X + 40, hy, { color: DIM, shadow: false });
  text(g, 'AGE', LIST_X + 182, hy, { align: 'right', color: DIM, shadow: false });
  text(g, 'YRS', LIST_X + 212, hy, { align: 'right', color: DIM, shadow: false });
  tipAt(g, LIST_X + 188, hy, 3, TIPS.yrs);
  text(g, 'OVR', LIST_X + LIST_W - 6, hy, { align: 'right', color: DIM, shadow: false });
  tipAt(g, LIST_X + LIST_W - 30, hy, 3, TIPS.ovr);
  const recent = credits(s).recent;
  rows.forEach((row, i) => {
    const y = LIST_TOP + i * ROW_H;
    const sel = i === v.sel;
    const hover = staffRowAt(v.mx, v.my, rows.length) === i;
    g.fillStyle = sel ? '#22324a' : hover ? '#1a2535' : '#151d29';
    g.fillRect(LIST_X, y, LIST_W, ROW_H - 2);
    const ty = y + 3;
    text(g, shortRole(row), LIST_X + 6, ty, { color: sel ? GOLD : SOFT, shadow: false });
    fitCell(g, isUser(s, team, row) ? 'YOU' : coachName(row.c), LIST_X + 40, ty, 120, { color: '#ffffff', shadow: false });
    text(g, String(row.c.age), LIST_X + 182, ty, { align: 'right', color: SOFT, shadow: false });
    text(g, String(inChair(s, team, row)), LIST_X + 212, ty, { align: 'right', color: SOFT, shadow: false });
    const o = Math.round(coachWorth(row.c));
    text(g, String(o), LIST_X + LIST_W - 6, ty, { align: 'right', color: ovrColor(o), shadow: false });
    // A dot for a position coach carrying room credit (hover for what it is).
    if (!row.ga && isGroup(row.role) && recent.some((c) => c.coach === row.id && c.role === row.role)) {
      g.fillStyle = GOLD;
      g.fillRect(LIST_X + 218, ty + 2, 4, 4);
      tips.push({ b: { x: LIST_X + 214, y: ty - 2, w: 12, h: 12 }, tip: TIPS.credit });
    }
  });

  const row = rows[Math.min(v.sel, rows.length - 1)];
  if (row) drawCard(g, s, team, row, v);
  const hot = tips.find((t) => inBox(t.b, v.mx, v.my));
  if (hot) drawTooltip(g, v.mx, v.my, hot.tip);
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
  fitCell(g, you ? 'YOU' : `${c.first} ${c.last}`.toUpperCase(), x, CARD_TOP + 6, 240, {});
  const title = row.ga ? `GRAD ASSISTANT (${row.role})` : row.role === 'HC' ? 'HEAD COACH' : COACH_TITLE[row.role as CoachRole];
  fitCell(g, `${title}, AGE ${c.age}`, x, CARD_TOP + 18, (CHARS - 4) * 8, { color: ACCENT, shadow: false });
  const o = Math.round(coachWorth(c));
  text(g, String(o), RIGHT, CARD_TOP + 6, { size: 16, align: 'right', color: ovrColor(o) });
  const rep = Math.round(repOf(s, row.id, row.role));
  const yrs = inChair(s, team, row);
  text(g, `REPUTATION ${rep}`, x, CARD_TOP + 30, { color: '#cfd6df', shadow: false });
  tipAt(g, x, CARD_TOP + 30, 10, TIPS.rep);
  text(g, `${yrs} YR${yrs > 1 ? 'S' : ''} IN THE JOB`, RIGHT, CARD_TOP + 30, { align: 'right', color: SOFT, shadow: false });

  CARD_TAB_BTNS.forEach((b, i) => {
    const on = v.tab === i;
    g.fillStyle = on ? '#2c3b52' : inBox(b, v.mx, v.my) ? '#1f2a3a' : '#1a2230';
    g.fillRect(b.x, b.y, b.w, b.h);
    text(g, CARD_TABS[i], b.x + b.w / 2, b.y + 2, { align: 'center', color: on ? GOLD : SOFT, shadow: false });
  });

  const lines = v.tab === 1 ? careerLines(s, row) : v.tab === 2 ? roomLines(s, team, row) : v.tab === 3 ? treeLines(s, row, you) : overviewLines(s, team, row);
  const fit = Math.floor((CARD_BOTTOM - BODY_Y - 14) / LINE);
  const top = Math.max(0, Math.min(v.scroll, lines.length - fit));
  v.scroll = top;
  buttons = [];
  lines.slice(top, top + fit).forEach((l, i) => {
    const y = BODY_Y + i * LINE;
    if (l.btn) drawButton(g, COL(PROJ_COL), y, l.btn, v);
    // The line's own text up to its first colored piece (or the right-hand text), each piece up to the next:
    // fitted to its room, never cut. Pieces sit by character column (the font is monospaced, 8 px).
    const rightW = l.r ? textWidth(g, l.r) + 8 : 0;
    const end = RIGHT - rightW;
    const parts = l.parts ?? [];
    linkCell(g, l.t, x, y, (parts.length ? COL(parts[0].at) - 8 : end) - x, { color: l.c ?? '#e6e6e6', shadow: false }, l.link);
    parts.forEach((p, k) => fitCell(g, p.t, COL(p.at), y, (k + 1 < parts.length ? COL(parts[k + 1].at) - 8 : end) - COL(p.at), { color: p.c, shadow: false }));
    if (l.r) text(g, l.r, RIGHT, y, { align: 'right', color: l.rc ?? SOFT, shadow: false });
    for (const tp of l.tips ?? []) tipAt(g, COL(tp.at), y, tp.len, tp.tip);
    if (l.rtip && l.r) tipAt(g, RIGHT - l.r.length * 8, y, l.r.length, l.rtip);
  });
  const foot = CARD_BOTTOM - 11;
  if (v.note) fitCell(g, v.note, x, foot, (CHARS - 10) * 8, { color: GOLD, shadow: false });
  if (lines.length > fit) text(g, `${top + 1}-${Math.min(lines.length, top + fit)} OF ${lines.length}`, RIGHT, foot, { align: 'right', color: DIM, shadow: false });
}

/** The PROJ column in a room's table. */
const PROJ_COL = 28;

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
  t: string; c?: string; r?: string; rc?: string; link?: Link; parts?: { at: number; t: string; c: string }[];
  /** A PROJ toggle in the PROJ column: his player id, whether he's a project, and whether the user can click it. */
  btn?: { id: string; on: boolean; live: boolean };
  /** Hover boxes over the line by character column, and over its right-hand text. */
  tips?: { at: number; len: number; tip: Tip }[];
  rtip?: Tip;
};
const head = (t: string, tip?: Tip): Line => ({ t, c: ACCENT, tips: tip ? [{ at: 0, len: t.length, tip }] : undefined });
const gap: Line = { t: '' };

const RATING_LABEL: Record<RatingName, string> = { scout: 'SCOUT', teach: 'TEACH', game: 'GAME', recruit: 'RECRUIT', develop: 'DEVELOP', eval: 'EVAL' };

/** His ratings now, against the season before's row: the offseason's growth. Hover a rating for what it does. */
function ratingLines(s: SeasonState, row: StaffRow, jobs: Partial<Record<RatingName, string>>): Line[] {
  const rows = s.coachCareers?.[row.id]?.seasons ?? [];
  const prev = rows.find((r) => r.year === s.year - 1);
  return (Object.entries(row.c.r) as [RatingName, number][]).map(([k, n]) => {
    const was = prev?.role === row.role ? (prev.r as unknown as Record<string, number>)[k] : undefined;
    const d = was === undefined ? 0 : n - was;
    return {
      t: RATING_LABEL[k], c: '#ffffff', r: d ? `${d > 0 ? '+' : ''}${d}` : '', rc: d > 0 ? GREEN : RED,
      parts: [{ at: 8, t: String(n).padStart(2), c: ovrColor(n) }, { at: 12, t: jobs[k] ?? '', c: SOFT }],
      tips: [{ at: 0, len: RATING_LABEL[k].length, tip: RATING_TIP(row.role, k) }],
    };
  });
}

function scoutReach(scout: number): string {
  return scout >= SCOUT_TIERS[3] ? 'FINDS EVERY READ' : scout >= SCOUT_TIERS[2] ? 'FINDS THE GOOD READS' : 'FINDS THE BASICS';
}

const signed = (n: number, d = 2) => `${n >= 0 ? '+' : ''}${n.toFixed(d)}`;

/** A player as a line: his name, a link to his card. */
function playerLine(s: SeasonState, team: string, a: Athlete, c = '#e6e6e6'): Line {
  return { t: athleteName(a).toUpperCase(), c, link: playerLink(team, a.id) };
}

function overviewLines(s: SeasonState, team: string, row: StaffRow): Line[] {
  const out: Line[] = [head('RATINGS')];
  const r = row.c.r as unknown as Record<string, number>;
  if (row.role === 'HC') {
    const dz = headDevelopZ(s, team);
    out.push(...ratingLines(s, row, {
      develop: `TEAM XP X${(1 + HEAD_EFFECT.devXp * dz).toFixed(2)}`,
      recruit: `INTEREST X${headRecruit(s, team).toFixed(2)}`,
      eval: 'SEES PAST REP',
      game: `GAME DAY ${signed(coachEdge(s, team), 1)} OVR`,
    }));
  } else if (isGroup(row.role) && !row.ga) {
    const g = row.role;
    out.push(...ratingLines(s, row, { scout: scoutReach(r.scout), teach: `${g} XP X${groupXp(s, team, g).toFixed(2)}` }));
  } else if ((row.role === 'OC' || row.role === 'DC') && !row.ga && COORD.on) {
    const cv = coordView(s, team);
    out.push(...ratingLines(s, row, { scout: scoutReach(r.scout), recruit: `DRAW ${cv.draw[row.role] >= 0 ? '+' : ''}${cv.draw[row.role].toFixed(1)}` }));
  } else {
    out.push(...ratingLines(s, row, { scout: scoutReach(r.scout) }));
  }
  if (row.role === 'OC' && !row.ga) out.push(gap, { t: 'STYLE', c: ACCENT, r: STYLES[ocStyle(row.c as Coach)].name.toUpperCase(), rc: '#e6e6e6', tips: [{ at: 0, len: 5, tip: TIPS.style }] });
  if (row.role === 'DC' && !row.ga && (row.c as Coach).style) out.push(gap, { t: 'STYLE', c: ACCENT, r: (row.c as Coach).style!.toUpperCase(), rc: '#e6e6e6', tips: [{ at: 0, len: 5, tip: TIPS.dstyle }] });

  // A coordinator: what recruits and transfers on his side see in him (season/coordDraw.ts).
  if ((row.role === 'OC' || row.role === 'DC') && !row.ga && COORD.on) {
    const side = row.role;
    const cv = coordView(s, team);
    const st = cv.style[side];
    const pull = Object.entries(SCHEME_PULL[st]).filter(([, n]) => n).sort((a, b) => b[1]! - a[1]!).map(([g, n]) => `${n! > 0 ? '+' : '-'}${g}`).join(' ');
    out.push(gap, { ...head('DRAW', TIPS.draw), r: `${cv.draw[side] >= 0 ? '+' : ''}${cv.draw[side].toFixed(1)}`, rc: cv.draw[side] >= 0.5 ? GREEN : cv.draw[side] <= -0.5 ? RED : '#e6e6e6' });
    out.push({ t: 'SCHEME PULL', c: SOFT, r: pull || 'NONE', rc: SOFT, rtip: TIPS.scheme });
    const mine = credits(s).recent.filter((c) => c.coach === row.id && c.role === side);
    const drafted = mine.filter((c) => c.k === 'draft').length;
    out.push({ t: `HIS SIDE'S PLAYERS DRAFTED`, c: SOFT, r: String(drafted), rc: GOLD });
    if (cv.churn > 0) out.push({ t: `STAFF TURNOVER: ${cv.changes} CHANGES IN ${COORD.churnYears} YRS`, c: RED, tips: [{ at: 0, len: 14, tip: TIPS.churn }] });
  }
  if (isGroup(row.role) && !row.ga) {
    const g = row.role;
    const cr = credits(s);
    const mine = cr.recent.filter((c) => c.coach === row.id && c.role === g);
    const picks = mine.reduce((n, c) => n + c.share * creditPicks(c, () => 1), 0);
    const drafted = mine.filter((c) => c.k === 'draft');
    const first = drafted.filter((c) => c.round === 1).length;
    out.push(gap, head('ROOM CREDIT', TIPS.credit));
    out.push({ t: `HIS: ${drafted.length} DRAFTED${first ? ` (${first} RD 1)` : ''}${mine.length > drafted.length ? `, ${mine.length - drafted.length} NAMES` : ''}`, r: picks.toFixed(1), rc: GOLD });
    out.push({ t: `PROGRAM AT ${g}`, r: (cr.program.get(`${team}:${g}`) ?? 0).toFixed(1) });
  }
  if (!row.ga && row.role !== 'TRAINER' && row.role !== 'HC') {
    out.push(gap, { t: 'PIPELINES', c: ACCENT, r: pipeLabel(coachPipe(s, row.id)), rc: '#e6e6e6', tips: [{ at: 0, len: 9, tip: TIPS.pipes }] });
  }
  if (PROJECT.on && isGroup(row.role) && !row.ga) {
    const ids = projectsOf(s, team)[row.role] ?? [];
    const sq = squadFor(s, team).athletes;
    const pl = ids.map((id) => sq.find((a) => a.id === id)).filter((a): a is Athlete => !!a);
    const past = s.coaches?.[row.id]?.pj ?? [];
    const found = past.filter((x) => x.u > 0);
    out.push(gap, { ...head(ids.length > 1 ? 'PROJECTS' : 'PROJECT', TIPS.project), r: pl.length ? '' : 'NONE', rc: SOFT });
    out.push(...pl.map((a) => playerLine(s, team, a, GOLD)));
    if (past.length) out.push({ t: `PAST PROJECTS ${past.length}`, c: SOFT, r: `${found.length} FOUND UPSIDE, +${found.reduce((n, x) => n + x.u, 0)} POT`, rc: found.length ? GREEN : SOFT });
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
    out.push({ t: t.school.toUpperCase(), link: { kind: 'team', id: p.team }, parts: [{ at: 24, t: p.pos, c: SOFT }], r: `${p.from}-${String(p.to).slice(2)}` });
    out.push({ t: p.line, c: p.line === 'ALL-CONFERENCE' || p.player ? GOLD : SOFT });
    if (p.player) out.push({ t: 'HIS PLAYER CARD', link: playerLink(p.team, p.player) });
    if (p.nfl) out.push({ t: `${LABELS.pro}: ${p.nfl.years} SEASON${p.nfl.years > 1 ? 'S' : ''}, ${p.nfl.city.toUpperCase()}`, c: GOLD });
  } else {
    out.push({ t: 'DID NOT PLAY IN COLLEGE', c: SOFT });
  }
  out.push(gap, { t: 'YEARS', c: DIM, parts: [{ at: 8, t: 'WHERE', c: DIM }], r: 'W-L', rc: DIM });
  for (const st of coachStops(s, row.id).reverse()) {
    const yrs = st.from === st.to ? `${st.from}` : `${st.from}-${String(st.to).slice(2)}`;
    const where = st.team ? teamById(st.team).abbr : st.label!;
    const rec = st.w !== undefined ? `${st.w}-${st.l}` : '';
    const role = STOP_ROLE(st.role);
    out.push({ t: yrs, c: SOFT, parts: [{ at: 8, t: `${where} ${role}`, c: st.to >= s.year - 1 && st.team ? '#ffffff' : '#cfd6df' }], r: rec });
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
      const slots = slotsOf(s, row.c as Coach);
      const locked = mine && !canChange(s, g);
      out.push({ ...head('PROJECTS', TIPS.project), r: `${slots} SLOT${slots > 1 ? 'S' : ''}${locked ? ', SET' : ''}`, rc: SOFT });
      out.push({ t: 'HIS PICK', c: SOFT, r: pick.length ? (sg.sees ? sg.sure : 'HUNCH') : 'NOBODY', rc: sg.sees ? GOLD : SOFT, rtip: pick.length ? TIPS.sure : undefined });
      out.push(...pick.map((a) => playerLine(s, team, a)));
      out.push(gap);
    }
    out.push(head(`HIS ROOM (${room.length})`));
    out.push({
      t: 'NAME', c: DIM, r: 'BOND', rc: DIM, rtip: TIPS.bond,
      parts: [{ at: 16, t: 'POS', c: DIM }, { at: 20, t: 'OVR', c: DIM }, { at: 24, t: 'POT', c: DIM }, { at: 34, t: 'YRS', c: DIM }],
      tips: [{ at: 24, len: 3, tip: TIPS.pot }, { at: 34, len: 3, tip: TIPS.together }],
    });
    for (const a of room) {
      const yrs = yearsTogether(s, a, ts?.progress?.[a.id], row.id);
      const pr = ts?.progress?.[a.id];
      const bond = Math.max(bondOf(yrs), pr?.ctc === row.id ? pr.ct ?? 0 : 0);
      const o = overall(a.r, a.pos);
      const on = proj.includes(a.id);
      out.push({
        t: shortName(a), c: on ? GOLD : '#e6e6e6', link: playerLink(team, a.id),
        parts: [{ at: 16, t: a.pos, c: SOFT }, { at: 20, t: String(o), c: ovrColor(o) }, { at: 24, t: String(a.potential), c: SOFT }, { at: 35, t: String(yrs).padStart(2), c: SOFT }],
        r: `${Math.round(bond * 100)}%`, rc: bond >= 1 ? GOLD : SOFT,
        btn: PROJECT.on && a.year !== 'SR' ? { id: a.id, on, live: mine && canChange(s, g) } : undefined,
      });
    }
    out.push(gap);
  }
  // A coordinator: his whole side, by bond, so you can see who his leaving would shake (season/coordDraw.ts).
  if ((row.role === 'OC' || row.role === 'DC') && !row.ga && COORD.on) {
    const side = row.role;
    const ts = s.teamState[team];
    const players = squadFor(s, team).athletes.filter((a) => SIDE_OF[groupOf(a.pos)] === side)
      .map((a) => {
        const yrs = yearsTogether(s, a, ts?.progress?.[a.id], row.id);
        return { a, yrs, gain: gainedUnder(s, a.id, team, row.id, side), bond: coordBond(s, a, team, row.id, side, yrs) };
      })
      .sort((x, y) => y.bond - x.bond || overall(y.a.r, y.a.pos) - overall(x.a.r, x.a.pos));
    out.push(head(`HIS SIDE (${players.length})`));
    out.push({
      t: 'NAME', c: DIM, r: 'BOND', rc: DIM, rtip: TIPS.cbond,
      parts: [{ at: 16, t: 'POS', c: DIM }, { at: 20, t: 'OVR', c: DIM }, { at: 25, t: 'GAIN', c: DIM }, { at: 34, t: 'YRS', c: DIM }],
      tips: [{ at: 34, len: 3, tip: TIPS.together }],
    });
    for (const { a, yrs, gain, bond } of players) {
      const o = overall(a.r, a.pos);
      out.push({
        t: shortName(a), c: '#e6e6e6', link: playerLink(team, a.id),
        parts: [{ at: 16, t: a.pos, c: SOFT }, { at: 20, t: String(o), c: ovrColor(o) }, { at: 25, t: gain ? `+${gain}` : '-', c: gain ? GREEN : DIM }, { at: 35, t: String(yrs).padStart(2), c: SOFT }],
        r: `${Math.round(bond * 100)}%`, rc: bond >= 0.7 ? GOLD : SOFT,
      });
    }
    out.push(gap);
  }
  const mine = credits(s).all.filter((c) => c.coach === row.id).sort((a, b) => b.y - a.y || rankOf(a) - rankOf(b));
  out.push(head(`PLAYERS HE COACHED (${mine.length})`, TIPS.nfl));
  if (!mine.length) out.push({ t: s.history.some((h) => h.draft) ? 'NONE YET' : 'NONE YET: THE FIRST DRAFT IS AFTER THIS SEASON', c: SOFT });
  for (const c of mine) {
    out.push({
      t: creditName(c).toUpperCase(), c: c.k === 'draft' && c.round === 1 ? GOLD : '#e6e6e6', link: playerLink(c.team, c.id),
      parts: [{ at: 15, t: c.pos, c: SOFT }, { at: 19, t: teamById(c.team).abbr, c: SOFT }, { at: 25, t: String(c.y), c: DIM }],
      r: creditText(c), rc: c.k === 'draft' ? SOFT : ACCENT,
    });
  }
  return out;
}

const rankOf = (c: RoomCredit) => (c.k === 'heis' ? 0 : c.k === 'draft' ? c.round ?? 7 : 8);

function treeLines(s: SeasonState, row: StaffRow, you: boolean): Line[] {
  const out: Line[] = [];
  const tree = treeOf(s, row.id);
  out.push(head(`HIS TREE (${tree.length})`, TIPS.tree));
  if (!tree.length) out.push({ t: you ? 'NOBODY YET: YOUR ASSISTANTS WHO MOVE ON' : 'NOBODY YET', c: SOFT }, ...(you ? [{ t: 'TO OTHER PROGRAMS GROW IT', c: SOFT }] : []));
  for (const n of tree.sort((a, b) => (a.role === 'HC' ? -1 : 0) - (b.role === 'HC' ? -1 : 0))) {
    const who = coachLine(s, n.id, n.role);
    out.push({ ...who, parts: [{ at: 19, t: teamById(n.team).abbr, c: SOFT }], r: n.role === 'HC' ? 'HEAD COACH' : COACH_TITLE[n.role as CoachRole], rc: n.role === 'HC' ? GOLD : SOFT });
  }
  const under = s.coaches?.[row.id]?.under ?? [];
  out.push(gap, head(`WORKED UNDER (${under.length})`, TIPS.under));
  if (!under.length) out.push({ t: 'FROM HIS SEASONS HERE ON', c: SOFT });
  for (const id of [...under].reverse()) {
    const at = parseCoachId(id);
    if (!at) continue;
    const who = coachLine(s, id, at.role);
    const home = coachHome(s, id);
    const now = isYou(s, id) ? { team: s.config.userTeamId, role: 'HC' } : home ? { team: home, role: roleOn(s, home, id) } : undefined;
    out.push({ ...who, r: now ? `NOW ${teamById(now.team).abbr} ${now.role}` : 'OUT OF COACHING', rc: SOFT });
  }
  return out;
}

/** His role on a staff he's on now. */
export function roleOn(s: SeasonState, team: string, id: string): string {
  if (headCoachFor(s, team).id === id) return 'HC';
  if (gasFor(s, team).includes(id)) return 'GA';
  const staff = staffFor(s, team);
  return COACH_ROLES.find((r) => staff[r].id === id) ?? '';
}
