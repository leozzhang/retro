import type { AnyRole, Group } from '../data/coaches';
import type { Position } from '../data/positions';
import { ATTENTION } from './attention';
import { careerOf } from './career';
import { groupOf } from './emphasis';
import { HEISMAN } from './heisman';
import type { SeasonState, SeasonSummary } from './types';

/**
 * Room credit: what a position room's NFL players are worth to recruiting and the portal belongs to the
 * coaches who coached them, not only to the program (docs/COACHES.md, "Room credit"). A drafted player,
 * a national name or a Heisman finalist credits every coach who coached him, by the share of his seasons
 * at that school they coached him: his position coach in full, his side's coordinator `coord`, his head
 * coach `head`. The credit goes with the coach wherever he goes.
 *
 * Computed from the history (the draft, attention and Heisman records), the coaches' career rows and the
 * players' career rows, never stored, so an old save gets credit for the drafts it has already had.
 *
 * - `coach`: the coach's share of a school's NFL pipeline at a group in recruiting and the portal; the
 *   program keeps `1 - coach` (a brand outlives its coaches). 0 is the control: the old pipeline exactly.
 * - `scale`: the coach part's multiplier, so a league where coaches move keeps the pipeline's mean
 *   (a pick some years before the coach arrived counts only for the years he coached him).
 */
export const ROOM = { coach: 0.5, scale: 1.25, coord: 0.3, head: 0.2 };

const SIDE: Partial<Record<Group, 'OC' | 'DC'>> = { QB: 'OC', RB: 'OC', WR: 'OC', TE: 'OC', OL: 'OC', DL: 'DC', LB: 'DC', DB: 'DC' };

/** One player a coach gets credit for. */
export interface RoomCredit {
  coach: string;
  /** His chair while he coached him: the group, its coordinator or the head coach. */
  role: AnyRole;
  /** The player, his school, his position and group, and the season it happened. */
  id: string;
  name?: string;
  team: string;
  pos: Position;
  g: Group;
  y: number;
  /** A draft pick (`round`), national attention (`stage`), or a Heisman finalist (`place`, 1 the winner). */
  k: 'draft' | 'att' | 'heis';
  round?: number;
  stage?: 1 | 2;
  place?: number;
  /** The share of his seasons at that school this coach coached him, 0..1. */
  share: number;
}

/** Who sat in each chair each season, from the coaches' career rows: `team:year:role` to coach id. */
const chairCache = new WeakMap<SeasonState, { key: string; at: Map<string, string> }>();
export function chairsByYear(state: SeasonState): Map<string, string> {
  const key = `${state.year}:${state.phase}:${state.history.length}`;
  const hit = chairCache.get(state);
  if (hit?.key === key) return hit.at;
  const at = new Map<string, string>();
  for (const [cid, career] of Object.entries(state.coachCareers ?? {})) for (const r of career.seasons) at.set(`${r.team}:${r.year}:${r.role}`, cid);
  chairCache.set(state, { key, at });
  return at;
}

/**
 * The last season `coachId` coached this player as his position coach (`g`), from both career rows; or
 * undefined if he never did. The portal reads it: a school whose coach once coached him pulls him.
 */
/** Every coach who had a player at his group, and the last season he did (`coachedLast` for all of them at once). */
export function coachesOf(state: SeasonState, playerId: string, g: Group | 'OC' | 'DC'): Map<string, number> {
  const at = chairsByYear(state);
  const out = new Map<string, number>();
  for (const r of careerOf(state, playerId)?.seasons ?? []) {
    const c = at.get(`${r.team}:${r.year}:${g}`);
    if (c) out.set(c, Math.max(out.get(c) ?? 0, r.year));
  }
  return out;
}

export function coachedLast(state: SeasonState, playerId: string, coachId: string, g: Group): number | undefined {
  const at = chairsByYear(state);
  let last: number | undefined;
  for (const r of careerOf(state, playerId)?.seasons ?? []) if (at.get(`${r.team}:${r.year}:${g}`) === coachId) last = Math.max(last ?? 0, r.year);
  return last;
}

/** Every credit from these seasons' records. */
export function roomCredits(state: SeasonState, seasons: SeasonSummary[]): RoomCredit[] {
  const at = chairsByYear(state);
  const out: RoomCredit[] = [];
  const credit = (y: number, team: string, id: string, pos: Position, name: string | undefined, rest: Pick<RoomCredit, 'k' | 'round' | 'stage' | 'place'>) => {
    const g = groupOf(pos);
    if (!g) return;
    // His seasons at the school through `y`; a player with no rows counts the season it happened.
    const years = (careerOf(state, id)?.seasons ?? []).filter((r) => r.team === team && r.year <= y).map((r) => r.year);
    if (!years.includes(y)) years.push(y);
    const roles: [AnyRole, number][] = [[g, 1], ...(SIDE[g] ? [[SIDE[g]!, ROOM.coord] as [AnyRole, number]] : []), ['HC', ROOM.head]];
    for (const [role, w] of roles) {
      const by = new Map<string, number>();
      for (const yr of years) {
        const c = at.get(`${team}:${yr}:${role}`);
        if (c) by.set(c, (by.get(c) ?? 0) + 1);
      }
      for (const [coach, n] of by) out.push({ coach, role, id, name, team, pos, g, y, ...rest, share: (w * n) / years.length });
    }
  };
  for (const h of seasons) {
    for (const p of h.draft ?? []) credit(h.year, p.team, p.id, p.pos, p.name, { k: 'draft', round: p.round });
    for (const r of h.att ?? []) credit(h.year, r.team, r.id, r.pos, r.name, { k: 'att', stage: r.s });
    if (HEISMAN.on) (h.hf ?? []).forEach((r, i) => credit(h.year, r.team, r.id, r.pos as Position, undefined, { k: 'heis', place: i + 1 }));
  }
  return out;
}

/** A credit's worth in picks: a draft pick by `pick` (its round), attention and the Heisman by their halos. */
export function creditPicks(c: RoomCredit, pick: (round: number) => number): number {
  if (c.k === 'draft') return pick(c.round ?? 7);
  if (c.k === 'att') return ATTENTION.halo[(c.stage ?? 1) - 1];
  return HEISMAN.halo[c.place === 1 ? 0 : 1];
}

/**
 * Picks each position coach carries at his group over these seasons (`coach id:group`), wherever he
 * earned them, for the coach part of a school's NFL pipeline. Only the position coach's own credit
 * counts for his room.
 */
export function coachPicks(state: SeasonState, seasons: SeasonSummary[], pick: (round: number) => number): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of roomCredits(state, seasons)) {
    if (c.role !== c.g) continue;
    const k = `${c.coach}:${c.g}`;
    out.set(k, (out.get(k) ?? 0) + c.share * creditPicks(c, pick));
  }
  return out;
}

/** A school's picks at a group: the program's and its position coach's, blended by `ROOM.coach`. */
export function blendPicks(program: number, coach: number): number {
  return (1 - ROOM.coach) * program + ROOM.coach * ROOM.scale * coach;
}
