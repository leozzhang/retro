import { TEAMS, teamById } from '../data/teams';
import type { SeasonState, SeasonSummary } from './types';

/**
 * A program's standing: its brand as recruits, transfers, coaches, voters and fans see it now. Half the
 * historical brand (`profile.prestige`, a floor that never goes away), half recent results, so a program
 * that wins for years recruits and hires like a bigger one and a blue blood that slumps loses some of
 * its pull (docs/MOVERS.md). Computed from `state.history`, never stored.
 *
 * - A season's score: the team's finish among FBS (the champion, then its final power rating, which weighs
 *   the schedule, so a G5 team's .500 in a weak conference isn't a P4 team's), mapped onto the league's
 *   prestige distribution by quantile, so a season at the Nth percentile scores the Nth percentile's
 *   prestige. Seasons saved before power ratings were kept rank by the CFP, the AP rank and win share.
 * - `recent`: the scores of the last `seasons` seasons, each `decay` times the weight of the one after.
 * - `recentW`: recent's share once `seasons` seasons are in; fewer seasons count for less (with none it's
 *   the brand alone).
 */
export const STANDING = { recentW: 0.5, decay: 0.75, seasons: 8 };

/** League prestige, sorted: the quantile map's target. */
const PRESTIGE_SORTED = TEAMS.map((t) => t.profile.prestige).sort((a, b) => a - b);

const scoreCache = new WeakMap<SeasonSummary, Map<string, number>>();

/** Each team's season score (prestige points) for one finished season. */
function seasonScores(h: SeasonSummary): Map<string, number> {
  const hit = scoreCache.get(h);
  if (hit) return hit;
  const key = (id: string): number => {
    const y = h.teams?.[id];
    const ap = h.ap ? h.ap.indexOf(id) + 1 : 0;
    const wp = h.wp?.[id] ?? (y ? y.w / Math.max(1, y.w + y.l) : 0.5);
    const rest = h.pr ? h.pr[id] ?? 0 : (ap ? 60 - ap : 0) + wp * 30;
    // Playoff games are in the power rating; the bracket itself isn't (a G5 auto-bid isn't a top-12 season).
    return (y?.nc || h.champion === id ? 1000 : 0) + (h.pr ? 0 : y?.seed !== undefined ? 100 + 50 * (y.rd ?? 0) : 0) + rest;
  };
  const order = TEAMS.map((t) => [t.id, key(t.id)] as const).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
  const n = order.length;
  const out = new Map<string, number>();
  order.forEach(([id], i) => {
    const q = (i + 0.5) / n;
    out.set(id, PRESTIGE_SORTED[Math.min(n - 1, Math.floor(q * PRESTIGE_SORTED.length))]);
  });
  scoreCache.set(h, out);
  return out;
}

const cache = new WeakMap<SeasonSummary[], { len: number; cfg: string; map: Map<string, number> }>();

/** Standing by team, 1-100, from the brand and the finished seasons in `state.history`. */
export function standings(state: Pick<SeasonState, 'history'>): Map<string, number> {
  const hist = state.history ?? [];
  const cfg = `${STANDING.recentW}|${STANDING.decay}|${STANDING.seasons}`;
  const hit = cache.get(hist);
  if (hit && hit.len === hist.length && hit.cfg === cfg) return hit.map;
  const past = hist.slice(-STANDING.seasons).reverse().map(seasonScores);
  const full = Array.from({ length: STANDING.seasons }, (_, k) => STANDING.decay ** k).reduce((a, b) => a + b, 0);
  const map = new Map<string, number>();
  for (const t of TEAMS) {
    let w = 0;
    let sum = 0;
    past.forEach((s, k) => {
      const wk = STANDING.decay ** k;
      w += wk;
      sum += wk * s.get(t.id)!;
    });
    const share = w ? STANDING.recentW * (w / full) : 0;
    map.set(t.id, (1 - share) * t.profile.prestige + share * (w ? sum / w : 0));
  }
  cache.set(hist, { len: hist.length, cfg, map });
  return map;
}

/** One program's standing (its prestige before any season is played). */
export function standingOf(state: Pick<SeasonState, 'history'> | undefined, teamId: string): number {
  return state ? standings(state).get(teamId) ?? teamById(teamId).profile.prestige : teamById(teamId).profile.prestige;
}
