import { TEAMS, teamById } from '../data/teams';
import { worldVersion } from '../world/registry';
import type { SeasonState, SeasonSummary } from './types';
import { attentionStanding } from './attention';
import { heismanStanding } from './heisman';

/**
 * A program's standing: its brand as recruits, transfers, coaches, voters and fans see it now. Half the
 * historical brand (`profile.prestige`, a floor that never goes away), half recent results, so a program
 * that wins for years recruits and hires like a bigger one and a blue blood that slumps loses some of
 * its pull (docs/MOVERS.md). Computed from `state.history`, never stored.
 *
 * - A season's score: the team's finish among FBS (the champion, then its final power rating, which weighs
 *   the schedule, so a G5 team's .500 in a weak conference isn't a P4 team's, plus `ap` for a final AP
 *   ranking and `conf` for a conference title: what recruits and voters see), mapped onto the league's
 *   prestige distribution by quantile, so a season at the Nth percentile scores the Nth percentile's
 *   prestige. Seasons saved before power ratings were kept rank by the CFP, the AP rank and win share.
 *   `ap`: power-rating points for a final top-25 ranking (`base`, plus `slope` per spot above 25th);
 *   `conf`: points for a conference title.
 * - `recent`: the scores of the last `seasons` seasons, each `decay` times the weight of the one after.
 * - `recentW`: recent's share once `seasons` seasons are in; fewer seasons count for less (with none it's
 *   the brand alone).
 */
export const STANDING = { recentW: 0.6, decay: 0.75, seasons: 8, ap: { base: 5, slope: 0.2 }, conf: 3 };

/** League prestige, sorted: the quantile map's target. */
/** The league's prestige, lowest first: rebuilt when a world changes it (world/registry.ts). */
const prestigeSorted = (() => {
  let at = -1;
  let list: number[] = [];
  return () => {
    if (at !== worldVersion()) [at, list] = [worldVersion(), TEAMS.map((t) => t.profile.prestige).sort((a, b) => a - b)];
    return list;
  };
})();

const scoreCache = new WeakMap<SeasonSummary, Map<string, number>>();

/** Each team's season score (prestige points) for one finished season. */
function seasonScores(h: SeasonSummary): Map<string, number> {
  const hit = scoreCache.get(h);
  if (hit) return hit;
  const key = (id: string): number => {
    const y = h.teams?.[id];
    const ap = h.ap ? h.ap.indexOf(id) + 1 : 0;
    const wp = h.wp?.[id] ?? (y ? y.w / Math.max(1, y.w + y.l) : 0.5);
    const seen = ap ? STANDING.ap.base + STANDING.ap.slope * (25 - ap) : 0;
    // National attention a player drew is the program's too (season/attention.ts).
    const rest = (h.pr ? (h.pr[id] ?? 0) + seen + (y?.cc ? STANDING.conf : 0) : (ap ? 60 - ap : 0) + wp * 30) + attentionStanding(h, id) + heismanStanding(h, id);
    // Playoff games are in the power rating; the bracket itself isn't (a G5 auto-bid isn't a top-12 season).
    return (y?.nc || h.champion === id ? 1000 : 0) + (h.pr ? 0 : y?.seed !== undefined ? 100 + 50 * (y.rd ?? 0) : 0) + rest;
  };
  const order = TEAMS.map((t) => [t.id, key(t.id)] as const).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
  const n = order.length;
  const out = new Map<string, number>();
  order.forEach(([id], i) => {
    const q = (i + 0.5) / n;
    const sorted = prestigeSorted();
    out.set(id, sorted[Math.min(n - 1, Math.floor(q * sorted.length))]);
  });
  scoreCache.set(h, out);
  return out;
}

const cache = new WeakMap<SeasonSummary[], { len: number; cfg: string; map: Map<string, number> }>();

/** Standing by team, 1-100, from the brand and the finished seasons in `state.history`. */
export function standings(state: Pick<SeasonState, 'history'>): Map<string, number> {
  const hist = state.history ?? [];
  const cfg = `${STANDING.recentW}|${STANDING.decay}|${STANDING.seasons}|${STANDING.ap.base}|${STANDING.ap.slope}|${STANDING.conf}`;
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

/** Mean prestige by tier (index 1-5): the ladder a program's standing is read against. */
export const TIER_PRESTIGE = [0, 1, 2, 3, 4, 5].map((tier) => {
  const ts = TEAMS.filter((t) => t.profile.tier === tier);
  return ts.length ? ts.reduce((a, t) => a + t.profile.prestige, 0) / ts.length : 0;
});

/**
 * Where a prestige-like value (a standing, or a profile's prestige) sits on the tier ladder, as a
 * continuous tier: 1 at tier 1's mean prestige or above, 5 at tier 5's or below, linear between.
 */
export function ladderTier(p: number): number {
  if (p >= TIER_PRESTIGE[1]) return 1;
  for (let t = 1; t < 5; t++) {
    const hi = TIER_PRESTIGE[t];
    const lo = TIER_PRESTIGE[t + 1];
    if (p >= lo) return t + (hi - p) / (hi - lo);
  }
  return 5;
}

/** A per-tier table (index 0 is tier 1) read at a continuous tier. */
export function atTier(table: readonly number[], tier: number): number {
  const t = Math.min(5, Math.max(1, tier)) - 1;
  const i = Math.min(3, Math.floor(t));
  return table[i] + (table[i + 1] - table[i]) * (t - i);
}

/**
 * How far a program has climbed (or slid) on a per-tier table: its value at the standing's place on the
 * ladder less its value at the program's own prestige. Zero when standing equals prestige, so a program
 * that holds its normal reads its own tier exactly (docs/MOVERS.md, "Rising programs").
 */
export function climbOn(table: readonly number[], standing: number, prestige: number): number {
  return atTier(table, ladderTier(standing)) - atTier(table, ladderTier(prestige));
}
