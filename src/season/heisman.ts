import type { Position } from '../data/positions';
import { groupOf } from './emphasis';
import type { Progress, SeasonState, SeasonSummary } from './types';

/**
 * The Heisman Trophy's weight (docs/HEISMAN.md): what winning it, or getting to New York, does for a
 * player and his program, for every team; and the user's decisions while his player is in the race
 * (season/calls.ts `HEISMAN_CALLS`).
 *
 * - `on`: false turns the effects off (the control).
 * - `draft`: draft value points for the winner and for the other finalists (season/draft.ts `tapeValue`).
 * - `standing`: power-rating points on the winner's program's season score (season/standing.ts).
 * - `halo`: picks the winner and the other finalists are worth to their group's NFL pipeline in
 *   recruiting and the portal, for the same drafts the picks count (season/attention.ts `haloPicks`).
 * - `declare`: a logit on a junior finalist declaring for the draft (season/departures.ts).
 * - `finalists`: how many go to New York.
 * - `exAward`: his Heisman score's multiplier per point of the campaign's exposure (`Progress.hz`).
 * - `top`: his place in the weekly race (`SeasonState.buzz`) that brings the calls.
 */
export const HEISMAN = {
  on: true,
  draft: [2, 1] as [number, number],
  standing: 1.5,
  halo: [1, 0.5] as [number, number],
  declare: 0.4,
  finalists: 4,
  exAward: 0.24,
  top: 5,
};

/** His place in this season's Heisman vote: 1 the winner, 2 another finalist, 0 neither. */
export function heismanPlace(state: SeasonState, id: string): 0 | 1 | 2 {
  if (!HEISMAN.on) return 0;
  const f = state.awards.find((a) => a.id === 'heisman')?.finalists ?? [];
  const at = f.slice(0, HEISMAN.finalists).findIndex((x) => x.id === id);
  return at < 0 ? 0 : at === 0 ? 1 : 2;
}

/** Draft points for a place in the vote. */
export const heismanDraft = (place: number | undefined): number => (place ? HEISMAN.draft[place - 1] : 0);

/** A junior finalist's pull toward the draft. */
export const heismanDeclare = (state: SeasonState, id: string): number => (heismanPlace(state, id) ? HEISMAN.declare : 0);

/** Power-rating points on a program's season score for its Heisman winner (season/standing.ts). */
export function heismanStanding(h: SeasonSummary, team: string): number {
  return HEISMAN.on && h.hf?.[0]?.team === team ? HEISMAN.standing : 0;
}

/** The season's finalists for the history (`SeasonSummary.hf`), winner first. */
export function heismanRecord(state: SeasonState): SeasonSummary['hf'] {
  const f = state.awards.find((a) => a.id === 'heisman')?.finalists ?? [];
  const out = f.slice(0, HEISMAN.finalists).map((x) => ({ team: x.team, id: x.id, pos: x.pos }));
  return out.length ? out : undefined;
}

/** Picks a season's Heisman finalists are worth to each position group's pipeline (`team:group`). */
export function heismanHalo(h: SeasonSummary, out: Map<string, number>): void {
  if (!HEISMAN.on) return;
  (h.hf ?? []).forEach((r, i) => {
    const k = `${r.team}:${groupOf(r.pos as Position)}`;
    out.set(k, (out.get(k) ?? 0) + HEISMAN.halo[i === 0 ? 0 : 1]);
  });
}

/** His Heisman score's multiplier from the campaign this season (season/awards.ts). */
export function heismanAward(p: Progress | undefined, year: number): number {
  return HEISMAN.on && p?.hz?.y === year ? 1 + HEISMAN.exAward * p.hz.ex : 1;
}
