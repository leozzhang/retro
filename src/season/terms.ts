import { GROUPS, type AnyRole } from '../data/coaches';
import { COORD, SIDE_OF } from './coordDraw';
import { hashString, mulberry32 } from '../engine/math';
import { prospect } from '../data/recruits';
import { groupOf } from './emphasis';
import { motiveOf, splitChair } from './carousel';
import { careerOf } from './career';
import { chairsByYear } from './roomCredit';
import { squadFor } from './world';
import type { Position } from '../data/positions';
import { moveCred, wordOf } from './meetings';
import { coachPipe } from './recruiting';
import type { SeasonState, StaffTerm, TermKind } from './types';

/**
 * Terms (docs/COACHES.md, "The carousel: hiring and keeping"): what the user can give a coach to hire
 * him or keep him, instead of money. Each is scarce, does something, and is held like a promise against
 * the coach's word:
 * - ASSISTANT HEAD COACH (`ahc`): one on the staff. He's more loyal, and it holds him (`hold`).
 * - RECRUITING LEAD in a state (`lead`, position coaches): one lead a state. His contacts there build
 *   `lead` more interest (season/recruiting.ts).
 * - TWO PROJECTS (`two`, position coaches): a second project slot (season/projects.ts).
 * - SUCCESSOR (`heir`, coordinators): one on the staff. It holds him hardest: he's waiting for your job.
 *
 * In `willing` (season/carousel.ts) a term he asked for is worth `asked`, one he didn't `other`. A CPU
 * school's offer counts `cpu` when he has an ask (it can give him something too), so the user wins him by
 * planning, not by a free bonus. Loyalty (`CoachProgress.loy`, the user's assistants, 50 to start) moves
 * by `loy` and keeps him (`loyal` per 50 points over 50) when another school calls. Revoking a term breaks
 * it: loyalty and the word (`revokeWord`) drop.
 */
export const TERMS = {
  asked: 0.5,
  other: 0.1,
  cpu: 0.25,
  loyal: 0.6,
  hold: { ahc: 0.3, heir: 0.6, two: 0.1, lead: 0.1 } as Record<TermKind, number>,
  loy: { start: 50, asked: 15, other: 5, block: -20, revoke: -25, stayed: 5 },
  revokeWord: -0.08,
  lead: 0.3,
};

export const TERM_LABEL: Record<TermKind, string> = { ahc: 'ASST HEAD COACH', lead: 'RECRUITING LEAD', two: 'TWO PROJECTS', heir: 'SUCCESSOR' };
export const TERM_KINDS: TermKind[] = ['ahc', 'heir', 'two', 'lead'];

const isGroup = (r: AnyRole) => (GROUPS as string[]).includes(r);

/** Whether a term fits a chair. */
export function termFits(k: TermKind, role: AnyRole): boolean {
  if (role === 'HC') return false;
  if (k === 'ahc') return true;
  if (k === 'heir') return role === 'OC' || role === 'DC';
  if (k === 'two') return isGroup(role);
  return isGroup(role) && role !== 'ST';
}

/** What he asks for, from his motive and chair: one or two terms, fixed by his id. Revealed by the first interview. */
export function asksOf(id: string, role: AnyRole): TermKind[] {
  const coord = role === 'OC' || role === 'DC';
  const want: Record<string, TermKind[]> = {
    climber: coord ? ['heir', 'ahc'] : ['ahc', 'lead'],
    lifer: coord ? ['ahc'] : ['two', 'ahc'],
    mercenary: coord ? ['ahc', 'heir'] : ['lead', 'ahc'],
    homebody: coord ? ['ahc'] : ['lead', 'two'],
    loyalist: coord ? ['heir'] : ['two'],
    winner: coord ? ['ahc'] : ['two', 'lead'],
  };
  const list = (want[motiveOf(id)] ?? ['ahc']).filter((k) => termFits(k, role));
  const n = mulberry32(hashString(`asks:${id}`))() < 0.5 ? 1 : 2;
  return list.slice(0, n);
}

/** The state a recruiting lead would be for: his strongest pipeline. */
export function leadState(state: SeasonState, id: string): string | undefined {
  return Object.entries(coachPipe(state, id)).sort((a, b) => b[1] - a[1])[0]?.[0];
}

export const termsOf = (state: SeasonState, id: string): StaffTerm[] => (state.staffTerms ?? []).filter((t) => t.id === id);
export const hasTerm = (state: SeasonState, id: string, k: TermKind): boolean => termsOf(state, id).some((t) => t.k === k);

/**
 * The terms the user can still put on an offer for a chair to this candidate: they fit the chair, and
 * nobody on the staff holds them (one assistant head coach, one successor, one lead a state), nor does
 * another of this offseason's offers.
 */
export function termOptions(state: SeasonState, chair: string, id: string, role: AnyRole): TermKind[] {
  const held = (state.staffTerms ?? []).filter((t) => t.id !== id);
  const pending = Object.entries(state.carousel?.terms ?? {}).filter(([ch]) => ch !== chair).flatMap(([, ks]) => ks);
  const st = leadState(state, id);
  return TERM_KINDS.filter((k) => {
    if (!termFits(k, role)) return false;
    if (k === 'ahc' || k === 'heir') return !held.some((t) => t.k === k) && !pending.includes(k);
    if (k === 'lead') return !!st && !held.some((t) => t.k === 'lead' && t.st === st);
    return true;
  });
}

/** What terms are worth to him in `willing`. */
export function termValue(id: string, role: AnyRole, terms: TermKind[] | undefined): number {
  if (!terms?.length) return 0;
  const asks = asksOf(id, role);
  return terms.reduce((n, k) => n + (asks.includes(k) ? TERMS.asked : TERMS.other), 0);
}

/** A CPU school's offer: it can give him something too, when he wants something. */
export const cpuTerms = (id: string, role: AnyRole): number => (asksOf(id, role).length ? TERMS.cpu : 0);

export const loyOf = (state: SeasonState, id: string): number => state.coaches?.[id]?.loy ?? TERMS.loy.start;

export function moveLoy(state: SeasonState, id: string, d: number): void {
  const p = ((state.coaches ??= {})[id] ??= {});
  p.loy = Math.max(0, Math.min(100, Math.round((p.loy ?? TERMS.loy.start) + d)));
}

/**
 * What keeps one of the user's assistants when another school offers: his loyalty, the terms he holds,
 * and any the user puts on a counter. He leaves only for an offer he likes more.
 */
export function stayScore(state: SeasonState, id: string, role: AnyRole, counter?: TermKind[]): number {
  const held = termsOf(state, id).reduce((n, t) => n + TERMS.hold[t.k], 0);
  return TERMS.loyal * (loyOf(state, id) - 50) / 50 + held + termValue(id, role, counter);
}

/** Give him terms: held from now, and his loyalty grows by what he asked for. */
export function grantTerms(state: SeasonState, id: string, role: AnyRole, terms: TermKind[] | undefined): void {
  if (!terms?.length) return;
  const asks = asksOf(id, role);
  const list = (state.staffTerms ??= []);
  for (const k of terms) {
    if (list.some((t) => t.id === id && t.k === k)) continue;
    // One assistant head coach, one successor: a new one takes it from whoever had it (that's a revoke).
    if (k === 'ahc' || k === 'heir') for (const t of list.filter((x) => x.k === k && x.id !== id)) revokeTerm(state, t.id, k);
    list.push({ id, k, y: state.year, ...(k === 'lead' ? { st: leadState(state, id) } : {}) });
    moveLoy(state, id, asks.includes(k) ? TERMS.loy.asked : TERMS.loy.other);
  }
}

/** Take a term back: a broken promise. His loyalty and the coach's word drop. */
export function revokeTerm(state: SeasonState, id: string, k: TermKind): boolean {
  const list = state.staffTerms ?? [];
  const i = list.findIndex((t) => t.id === id && t.k === k);
  if (i < 0) return false;
  list.splice(i, 1);
  moveLoy(state, id, TERMS.loy.revoke);
  moveCred(state, TERMS.revokeWord);
  wordOf(state).broken++;
  return true;
}

/** Terms go with a coach who leaves the staff (kept, not broken: he left). */
export function dropTermsNotOn(state: SeasonState, staffIds: Set<string>): void {
  if (state.staffTerms) state.staffTerms = state.staffTerms.filter((t) => staffIds.has(t.id));
}

/** A recruiting lead's boost to his contacts in his state (season/recruiting.ts). */
export function leadBoost(state: SeasonState, coachId: string, st: string): number {
  return (state.staffTerms ?? []).some((t) => t.k === 'lead' && t.id === coachId && t.st === st) ? 1 + TERMS.lead : 1;
}

/**
 * What a candidate brings (the hiring card's line), by the chair he's leaving, the way they follow him:
 * `n` the uncommitted prospects his school is working at that chair's players (his group; his side for a
 * coordinator; everyone for a head coach) who have it in their top three, `top` the 4-stars and up among
 * them (they carry some interest to his new school, `carriedInterest` in season/recruiting.ts); and
 * `players` those on that school's roster he coached from that chair, who'd look at his new school if they
 * enter the portal (`formerCoaches`, season/portal.ts).
 */
export function bringsOf(state: SeasonState, from: string, id?: string): { n: number; top: number; players: number } {
  const rs = state.recruiting;
  const out = { n: 0, top: 0, players: 0 };
  if (!from.includes(':')) return out;
  const { team, role } = splitChair(from);
  const covers = (pos: Position): boolean => {
    const g = groupOf(pos);
    if (role === 'HC') return true;
    if (role === 'OC' || role === 'DC') return COORD.on && SIDE_OF[g] === role;
    return g === role;
  };
  for (const [pid, m] of Object.entries(rs?.interest ?? {})) {
    if (rs!.commits[pid] || rs!.signed[pid] || !(m[team] > 0)) continue;
    const p = prospect(pid);
    if (!p || !covers(p.pos)) continue;
    const rank = Object.values(m).filter((x) => x > m[team]).length;
    if (rank >= 3) continue;
    out.n++;
    if (p.stars >= 4) out.top++;
  }
  if (id) {
    const at = chairsByYear(state);
    for (const a of squadFor(state, team).athletes) {
      if (!covers(a.pos)) continue;
      if ((careerOf(state, a.id)?.seasons ?? []).some((r) => r.team === team && at.get(`${team}:${r.year}:${role}`) === id)) out.players++;
    }
  }
  return out;
}

/**
 * The hiring card's line: "HE IS RECRUITING 3 PROSPECTS HARD (1 4-STAR+)", "18 IOWA PLAYERS HE COACHED
 * COULD FOLLOW HIM IN THE PORTAL", or both shortened to fit one line.
 */
export function bringsLine(b: { n: number; top: number; players: number }, school: string): string {
  const rec = b.n ? `RECRUITING ${b.n} PROSPECT${b.n > 1 ? 'S' : ''} HARD${b.top ? ` (${b.top} 4-STAR+)` : ''}` : '';
  const pl = b.players ? `${b.players} ${school} PLAYER${b.players > 1 ? 'S' : ''}` : '';
  if (rec && pl) return `${rec}. ${pl} MAY FOLLOW HIM`;
  if (rec) return `HE IS ${rec}`;
  return pl ? `${pl} HE COACHED COULD FOLLOW HIM IN THE PORTAL` : '';
}

/** What a counter gives him: what he asks for that's free to give, else the first term that is. */
export function counterTerms(state: SeasonState, chair: string, id: string, role: AnyRole): TermKind[] {
  const can = termOptions(state, chair, id, role).filter((k) => !hasTerm(state, id, k));
  const asked = asksOf(id, role).filter((k) => can.includes(k));
  return asked.length ? asked : can.slice(0, 1);
}

/** Short tags for the terms a coach holds: AHC, HEIR, 2 PROJ, LEAD TX. */
export const termTags = (state: SeasonState, id: string): string =>
  termsOf(state, id).map((t) => (t.k === 'ahc' ? 'AHC' : t.k === 'heir' ? 'HEIR' : t.k === 'two' ? '2 PROJ' : `LEAD ${t.st ?? ''}`)).join(' ');
