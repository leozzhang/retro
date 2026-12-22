import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { buildDepth, starters, TEAM_WEIGHTS, fitRatings, returnRating } from './data/depth';
import { overall, SLOT_POS } from './data/positions';
import { teamById, TEAMS } from './data/teams';
import { GROUPS } from './data/coaches';
import { prospect } from './data/recruits';
import { advanceWeek, defaultConfig, newSeason, seasonOver } from './season/season';
import { simOffseason } from './season/offseason';
import { headCoachFor, squadFor, staffFor } from './season/world';
import { coachArc, coachEdge, COACH_EDGE, HEAD_EFFECT } from './season/coaching';
import { STANDING, standingOf } from './season/standing';
import { RECRUITING } from './season/recruiting';
import { PORTAL } from './season/portal';
import type { Athlete } from './data/athletes';
import type { SeasonState } from './season/types';

/**
 * `npm run movers`: why programs rise and fall over a dynasty (docs/MOVERS.md). Open-ended careers with
 * every side automated; each team-year's strength, results, luck, staff and an offseason ledger of its
 * talent change (who left, who grew, who arrived). Then the same seeds with the coaches' development and
 * recruiting dials off (`HEAD_EFFECT` zeroed), for the counterfactual. Writes movers.txt.
 * MOVERS_CAREERS (default 3), MOVERS_SEASONS (default 12), MOVERS_SEED (default 1), MOVERS_ABLATE=0 skips the ablation.
 */

const G5 = (id: string) => !['SEC', 'Big Ten', 'ACC', 'Big 12'].includes(teamById(id).conference) && id !== 'notre-dame';
const QB_SHARE = 0.45 * TEAM_WEIGHTS.off.QB / Object.values(TEAM_WEIGHTS.off).reduce((a, b) => a + b, 0);

/** `teamRatings` without the rounding, on a bare roster (the staff chart rebuilt), everyone healthy. */
function strength(athletes: Athlete[]): { ovr: number; off: number; def: number; qb: number } {
  const squad = { team: TEAMS[0], athletes, depth: buildDepth(athletes) };
  const s = starters(squad);
  const unit = (w: Record<string, number>) => {
    let sum = 0;
    let tot = 0;
    for (const [slot, wt] of Object.entries(w)) {
      const a = s[slot];
      if (!a) continue;
      sum += overall(fitRatings(a), SLOT_POS[slot]) * wt;
      tot += wt;
    }
    return { sum, tot };
  };
  const o = unit(TEAM_WEIGHTS.off);
  const d = unit(TEAM_WEIGHTS.def);
  const k = unit(TEAM_WEIGHTS.st);
  const ret = [s.Z, s.RB].filter(Boolean).map((a) => returnRating({ ...a, r: fitRatings(a) }));
  const retAvg = ret.length ? ret.reduce((a, b) => a + b, 0) / ret.length : 0;
  const off = o.sum / Math.max(1, o.tot);
  const def = d.sum / Math.max(1, d.tot);
  const st = (k.sum + retAvg * 15) / Math.max(1, k.tot + (ret.length ? 15 : 0));
  return { ovr: off * 0.45 + def * 0.45 + st * 0.1, off, def, qb: s.QB ? overall(s.QB.r, 'QB') : 0 };
}

/** A team's roster as it stands, healthy, without confidence. */
const clean = (s: SeasonState, id: string): Athlete[] =>
  squadFor(s, id).athletes.map((a) => ({ ...a, injury: null, health: undefined, conf: undefined }) as Athlete);

interface Ledger { grad: number; decl: number; pout: number; dev: number; hs: number; portal: number; fill: number }
const CHANNELS: (keyof Ledger)[] = ['grad', 'decl', 'pout', 'dev', 'hs', 'portal', 'fill'];

interface TY {
  career: number;
  y: number;
  team: string;
  tier: number;
  prestige: number;
  pre: number;
  end: number;
  qb: number;
  qbId?: string;
  w: number;
  l: number;
  /** Wins over the pregame odds. */
  luck: number;
  ap?: number;
  seed?: number;
  rd?: number;
  nc?: number;
  close: [number, number];
  hc: string;
  hcName: string;
  hcDev: number;
  hcRec: number;
  /** The head coach's game rating, once it exists. */
  hcGame?: number;
  /** Game-day edge (ovr points) and program standing after the season. */
  edge?: number;
  standing?: number;
  hcArc: string;
  hcNew: boolean;
  hcYears: number;
  teach: number;
  prec: number;
  /** The offseason after this season. */
  led?: Ledger;
  hsN: number;
  hsLevel: number;
  hs45: number;
  hsTop?: { name: string; pos: string; stars: number; level: number };
  pin: number;
  pinTop?: { name: string; pos: string; ovr: number; from: string };
  pout: number;
  declN: number;
  /** Draft picks from this team this offseason. */
  picks?: number;
  /** Its player with national attention this season (season/attention.ts): 1 gaining it, 2 a national name. */
  att?: number;
}

function career(c: number, n: number, seed: number, riser?: Riser): TY[] {
  const cfg = { ...defaultConfig('georgia'), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, portal: true, recruiting: true, carousel: true, departures: true } };
  let s = newSeason(cfg, seed);
  const rows: TY[] = [];
  const prevHc = new Map<string, { id: string; years: number }>();
  for (let y = 1; y <= n; y++) {
    if (riser) COACH_EDGE.extra = y <= riser.years ? { [riser.team]: riser.edge } : {};
    const preAth = new Map(TEAMS.map((t) => [t.id, clean(s, t.id)]));
    const pre = new Map(TEAMS.map((t) => [t.id, strength(preAth.get(t.id)!)]));
    const t0 = Date.now();
    while (!seasonOver(s)) advanceWeek(s);
    const endAth = new Map(TEAMS.map((t) => [t.id, clean(s, t.id)]));
    const coachRow = new Map(TEAMS.map((t) => {
      const hc = headCoachFor(s, t.id);
      const st = staffFor(s, t.id);
      const gs = GROUPS.filter((g) => g !== 'ST');
      const p = prevHc.get(t.id);
      const isNew = !!p && p.id !== hc.id;
      const years = p && !isNew ? p.years + 1 : 1;
      prevHc.set(t.id, { id: hc.id, years });
      return [t.id, {
        hc: hc.id, hcName: `${hc.first} ${hc.last}`, hcDev: hc.r.develop, hcRec: hc.r.recruit, hcGame: (hc.r as { game?: number }).game, hcArc: coachArc(hc.id), hcNew: isNew, hcYears: years,
        teach: gs.reduce((a, g) => a + (st[g].r.teach ?? 50), 0) / gs.length, prec: gs.reduce((a, g) => a + (st[g].r.recruit ?? 50), 0) / gs.length,
      }];
    }));
    const xw = new Map(TEAMS.map((t) => [t.id, s.teamState[t.id]?.xw ?? 0]));
    const edge = new Map(TEAMS.map((t) => [t.id, coachEdge(s, t.id)]));
    const old = s;
    s = simOffseason(s);
    const hist = s.history.find((h) => h.year === old.year)!;
    const gone = old.departures?.gone ?? [];
    const entrants = old.portal?.entrants ?? [];
    const pcommits = old.portal?.commits ?? {};
    const signed = old.recruiting?.signed ?? {};
    for (const t of TEAMS) {
      const id = t.id;
      const ty = hist.teams?.[id];
      const E = endAth.get(id)!;
      const N = clean(s, id);
      const endIds = new Set(E.map((a) => a.id));
      const newIds = new Set(N.map((a) => a.id));
      const gradOut = new Set(gone.filter((g) => g.team === id && g.why === 'grad').map((g) => g.id));
      const declOut = new Set(gone.filter((g) => g.team === id && g.why === 'declare').map((g) => g.id));
      // Ledger: end of season -> next preseason, each step the change in (unrounded) team overall.
      const A = strength(E).ovr;
      const r1 = E.filter((a) => !gradOut.has(a.id));
      const B1 = strength(r1).ovr;
      const r2 = r1.filter((a) => !declOut.has(a.id));
      const B2 = strength(r2).ovr;
      const ret = r2.filter((a) => newIds.has(a.id));
      const B3 = strength(ret).ovr;
      const retNew = N.filter((a) => endIds.has(a.id));
      const C = strength(retNew).ovr;
      const arrivals = N.filter((a) => !endIds.has(a.id));
      const hs = arrivals.filter((a) => signed[a.id] === id);
      const tr = arrivals.filter((a) => pcommits[a.id] === id && signed[a.id] !== id);
      const D1 = strength([...retNew, ...hs]).ovr;
      const D2 = strength([...retNew, ...tr]).ovr;
      const E1 = strength([...retNew, ...hs, ...tr]).ovr;
      const F = strength(N).ovr;
      const led: Ledger = {
        grad: B1 - A, decl: B2 - B1, pout: B3 - B2, dev: C - B3,
        hs: ((D1 - C) + (E1 - D2)) / 2, portal: ((E1 - D1) + (D2 - C)) / 2, fill: F - E1,
      };
      const hsP = Object.entries(signed).filter(([, tm]) => tm === id).map(([pid]) => prospect(pid)!).filter(Boolean);
      const top = hsP.sort((a, b) => b.level - a.level)[0];
      const ins = entrants.filter((e) => pcommits[e.id] === id && e.from !== id);
      const topIn = ins.sort((a, b) => b.ovr - a.ovr)[0];
      const topInA = topIn && N.find((a) => a.id === topIn.id);
      const co = coachRow.get(id)!;
      const p = pre.get(id)!;
      const qbA = starters({ team: t, athletes: preAth.get(id)!, depth: buildDepth(preAth.get(id)!) }).QB;
      rows.push({
        career: c, y, team: id, tier: t.profile.tier, prestige: t.profile.prestige, pre: p.ovr, end: strength(E).ovr, qb: p.qb, qbId: qbA?.id,
        w: ty?.w ?? 0, l: ty?.l ?? 0, luck: xw.get(id)!, ap: ty?.ap, seed: ty?.seed, rd: ty?.rd, nc: ty?.nc, close: ty?.close ?? [0, 0],
        ...co, edge: edge.get(id), standing: standingOf(s, id), led, hsN: hsP.length, hsLevel: hsP.length ? hsP.reduce((a, b) => a + b.level, 0) / hsP.length : 0, hs45: hsP.filter((x) => x.stars >= 4).length,
        hsTop: top ? { name: `${top.a.first} ${top.a.last}`, pos: top.pos, stars: top.stars, level: top.level } : undefined,
        pin: ins.length, pinTop: topIn ? { name: topInA ? `${topInA.first} ${topInA.last}` : topIn.id, pos: topIn.pos, ovr: topIn.ovr, from: topIn.from } : undefined,
        pout: entrants.filter((e) => e.from === id && pcommits[e.id] !== id).length, declN: declOut.size,
        picks: (hist.draft ?? []).filter((d) => d.team === id).length,
        att: (hist.att ?? []).find((r) => r.team === id)?.s ?? 0,
      });
    }
    if (riser) COACH_EDGE.extra = {};
    process.stderr.write(`career ${c} year ${y}: ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
  }
  return rows;
}

// ---------- statistics ----------
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
const sd = (x: number[]) => { const m = mean(x); return Math.sqrt(mean(x.map((v) => (v - m) ** 2))); };
const cov = (x: number[], y: number[]) => { const mx = mean(x); const my = mean(y); return mean(x.map((v, i) => (v - mx) * (y[i] - my))); };
const corr = (x: number[], y: number[]) => cov(x, y) / Math.max(1e-9, sd(x) * sd(y));
const f = (x: number, d = 2) => (x >= 0 ? ' ' : '') + x.toFixed(d);
const pct = (x: number) => `${(x * 100).toFixed(0)}%`;

/** OLS on standardized predictors: each beta is y's change per +1 SD of the predictor, all else equal. */
function ols(y: number[], xs: Record<string, number[]>): { beta: Record<string, number>; r2: number } {
  const names = Object.keys(xs);
  const z = names.map((k) => { const m = mean(xs[k]); const s = sd(xs[k]) || 1; return xs[k].map((v) => (v - m) / s); });
  const k = names.length + 1;
  const X = y.map((_, i) => [1, ...z.map((c) => c[i])]);
  const A = Array.from({ length: k }, (_, a) => Array.from({ length: k + 1 }, (_, b) => (b < k ? X.reduce((s, r) => s + r[a] * r[b], 0) : X.reduce((s, r, i) => s + r[a] * y[i], 0))));
  for (let col = 0; col < k; col++) {
    let piv = col;
    for (let r = col + 1; r < k; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    [A[col], A[piv]] = [A[piv], A[col]];
    for (let r = 0; r < k; r++) {
      if (r === col || !A[col][col]) continue;
      const m = A[r][col] / A[col][col];
      for (let c2 = col; c2 <= k; c2++) A[r][c2] -= m * A[col][c2];
    }
  }
  const b = A.map((r, i) => r[k] / (A[i][i] || 1));
  const fit = X.map((r) => r.reduce((s, v, i) => s + v * b[i], 0));
  const resid = y.map((v, i) => v - fit[i]);
  return { beta: Object.fromEntries(names.map((n, i) => [n, b[i + 1]])), r2: 1 - (sd(resid) ** 2) / Math.max(1e-9, sd(y) ** 2) };
}
const olsRow = (label: string, r: { beta: Record<string, number>; r2: number }) =>
  `  ${label.padEnd(26)} R2 ${r.r2.toFixed(2)}  ` + Object.entries(r.beta).map(([k, v]) => `${k} ${f(v)}`).join('  ');

// ---------- analysis ----------
type Book = { rows: TY[]; get: (c: number, team: string, y: number) => TY | undefined; base: Map<string, number> };

function book(rows: TY[]): Book {
  const m = new Map(rows.map((r) => [`${r.career}|${r.team}|${r.y}`, r]));
  // The profile's level: the generated roster's preseason overall (year 1).
  const base = new Map(rows.filter((r) => r.y === 1 && r.career === rows[0].career).map((r) => [r.team, r.pre]));
  return { rows, get: (c, t, y) => m.get(`${c}|${t}|${y}`), base };
}

const rel = (b: Book, r: TY) => r.pre - b.base.get(r.team)!;
/** Tier-relative z of a coach rating, as the sim uses it. */
function zIn(b: Book, r: TY, k: 'hcDev' | 'hcRec' | 'hcGame' | 'teach' | 'prec'): number {
  if (r[k] === undefined) return 0;
  const peers = b.rows.filter((x) => x.career === r.career && x.y === r.y && x.tier === r.tier).map((x) => x[k] ?? 0);
  return ((r[k] ?? 0) - mean(peers)) / (sd(peers) || 1);
}

function persistence(b: Book, label: string): string[] {
  const out = [`  ${label}`];
  const maxY = Math.max(...b.rows.map((r) => r.y));
  for (const k of [1, 3, 5]) {
    const a: number[] = []; const c: number[] = []; const wa: number[] = []; const wc: number[] = [];
    for (const r of b.rows) {
      const n = b.get(r.career, r.team, r.y + k);
      if (!n || r.y === 1) continue;
      a.push(rel(b, r)); c.push(rel(b, n));
      wa.push(r.w / Math.max(1, r.w + r.l)); wc.push(n.w / Math.max(1, n.w + n.l));
    }
    if (a.length) out.push(`    lag ${k}: talent above profile r=${corr(a, c).toFixed(2)}   win% r=${corr(wa, wc).toFixed(2)}`);
  }
  const lag1 = b.rows.flatMap((r) => { const n = b.get(r.career, r.team, r.y + 1); return n && r.y > 1 ? [[rel(b, r), rel(b, n)]] : []; });
  const slope = cov(lag1.map((x) => x[0]), lag1.map((x) => x[1])) / (sd(lag1.map((x) => x[0])) ** 2 || 1);
  out.push(`    reversion: next year's gap = ${slope.toFixed(2)} x this year's gap -> half-life ${(Math.log(0.5) / Math.log(Math.max(0.01, Math.min(0.99, slope)))).toFixed(1)} seasons`);
  const byYear = [1, Math.ceil(maxY / 2), maxY].map((y) => `yr ${y} ${sd(b.rows.filter((r) => r.y === y).map((r) => rel(b, r))).toFixed(2)}`);
  out.push(`    spread of talent around the profile (SD of ovr - profile ovr): ${byYear.join('  ')}`);
  const tiers = [1, 2, 3, 4, 5].map((t) => {
    const d = b.rows.filter((r) => r.tier === t).flatMap((r) => { const n = b.get(r.career, r.team, r.y + 5); return n ? [n.pre - r.pre] : []; });
    return `T${t} ${sd(d).toFixed(2)}`;
  });
  out.push(`    SD of 5-year talent change by tier: ${tiers.join('  ')}`);
  return out;
}

function winsSection(b: Book): string[] {
  const xs = b.rows;
  const wp = xs.map((r) => r.w - r.luck);
  const out = ['', 'WINS: what a season\'s record is made of. Expected wins = the sum of each game\'s pregame odds (talent on the day,', 'injuries included); luck = wins - expected.'];
  out.push(`  expected wins explain ${pct(corr(xs.map((r) => r.w), wp) ** 2)} of the variance in wins; luck SD ${sd(xs.map((r) => r.luck)).toFixed(2)} wins a season; expected-wins SD ${sd(wp).toFixed(2)}`);
  const dW: number[] = []; const dX: number[] = []; const dL: number[] = [];
  for (const r of xs) {
    const n = b.get(r.career, r.team, r.y + 1);
    if (!n) continue;
    dW.push(n.w - r.w); dX.push((n.w - n.luck) - (r.w - r.luck)); dL.push(n.luck - r.luck);
  }
  const v = sd(dW) ** 2;
  out.push(`  year-over-year change in wins (SD ${sd(dW).toFixed(2)}): talent ${pct(cov(dX, dW) / v)}, luck ${pct(cov(dL, dW) / v)}`);
  const swings = dW.map((d, i) => [d, i] as const).filter(([d]) => Math.abs(d) >= 4);
  const luckDom = swings.filter(([d, i]) => Math.abs(dL[i]) > Math.abs(dX[i]) && Math.sign(dL[i]) === Math.sign(d)).length;
  out.push(`  swings of 4+ wins: ${swings.length} (${(swings.length / xs.length * 100).toFixed(1)}% of team-years), ${pct(luckDom / Math.max(1, swings.length))} mostly luck`);
  const ac: number[] = []; const an: number[] = [];
  for (const r of xs) { const n = b.get(r.career, r.team, r.y + 1); if (n) { ac.push(r.luck); an.push(n.luck); } }
  out.push(`  luck carries over? r=${corr(ac, an).toFixed(2)} (0 = pure luck); one-score games ${xs.reduce((a, r) => a + r.close[0], 0)}-${xs.reduce((a, r) => a + r.close[1], 0)}`);
  return out;
}

function talentSection(b: Book): string[] {
  const out = ['', 'TALENT: preseason ovr year to year = in-season growth + the offseason ledger (graduation, early declarations,', 'portal losses, returners\' offseason growth, HS class, portal arrivals, placeholder freshmen and walk-ons). Mean change,', 'and its share of the variance of the change (covariance shares; they add to 100%).'];
  const parts: Record<string, number[]> = { inseason: [], ...Object.fromEntries(CHANNELS.map((c) => [c, [] as number[]])) };
  const tot: number[] = [];
  const tierParts = new Map<number, Record<string, number[]>>();
  let maxErr = 0;
  for (const r of b.rows) {
    const n = b.get(r.career, r.team, r.y + 1);
    if (!n || !r.led) continue;
    const t = n.pre - r.pre;
    const comps: Record<string, number> = { inseason: r.end - r.pre, ...r.led };
    maxErr = Math.max(maxErr, Math.abs(t - Object.values(comps).reduce((a, x) => a + x, 0)));
    tot.push(t);
    for (const [k, v] of Object.entries(comps)) parts[k].push(v);
    const tp = tierParts.get(r.tier) ?? Object.fromEntries(Object.keys(comps).map((k) => [k, [] as number[]]));
    for (const [k, v] of Object.entries(comps)) tp[k].push(v);
    tierParts.set(r.tier, tp);
  }
  const v = sd(tot) ** 2;
  out.push(`  ${'channel'.padEnd(10)} ${'mean'.padStart(6)} ${'SD'.padStart(5)} ${'share'.padStart(6)}   mean by tier T1..T5`);
  for (const k of Object.keys(parts)) {
    const byTier = [1, 2, 3, 4, 5].map((t) => f(mean(tierParts.get(t)?.[k] ?? []), 1)).join(' ');
    out.push(`  ${k.padEnd(10)} ${f(mean(parts[k])).padStart(6)} ${sd(parts[k]).toFixed(2).padStart(5)} ${pct(cov(parts[k], tot) / v).padStart(6)}   ${byTier}`);
  }
  out.push(`  total      ${f(mean(tot)).padStart(6)} ${sd(tot).toFixed(2).padStart(5)}   (ledger closes within ${maxErr.toFixed(4)})`);
  // The QB's piece of it.
  const dq: number[] = []; const dt: number[] = [];
  for (const r of b.rows) { const n = b.get(r.career, r.team, r.y + 1); if (n) { dq.push((n.qb - r.qb) * QB_SHARE); dt.push(n.pre - r.pre); } }
  out.push(`  the starting QB alone: ${pct(cov(dq, dt) / v)} of it (his overall x ${QB_SHARE.toFixed(3)} of team ovr)`);
  return out;
}

function driversSection(b: Book): string[] {
  const out = ['', 'WHAT DRIVES EACH CHANNEL (pooled team-years; each beta = the channel\'s change in team ovr per +1 SD, all else equal;', 'coach ratings z-scored within the tier as the sim reads them; gap = ovr above the profile\'s generated level).'];
  const rs = b.rows.filter((r) => r.led && b.get(r.career, r.team, r.y + 1));
  const X = {
    hcDev: rs.map((r) => zIn(b, r, 'hcDev')), teach: rs.map((r) => zIn(b, r, 'teach')),
    hcRec: rs.map((r) => zIn(b, r, 'hcRec')), posRec: rs.map((r) => zIn(b, r, 'prec')),
    wins: rs.map((r) => r.w), prestige: rs.map((r) => r.prestige), gap: rs.map((r) => rel(b, r)),
  };
  const pick = (...k: (keyof typeof X)[]) => Object.fromEntries(k.map((x) => [x, X[x]]));
  const dev = rs.map((r) => (r.end - r.pre) + r.led!.dev);
  out.push(olsRow('development (in+off season)', ols(dev, pick('hcDev', 'teach', 'gap', 'prestige'))));
  out.push(olsRow('HS class', ols(rs.map((r) => r.led!.hs), pick('hcRec', 'posRec', 'wins', 'prestige', 'gap'))));
  out.push(olsRow('portal in', ols(rs.map((r) => r.led!.portal), pick('hcRec', 'posRec', 'wins', 'prestige', 'gap'))));
  out.push(olsRow('losses (grad+decl+portal)', ols(rs.map((r) => r.led!.grad + r.led!.decl + r.led!.pout), pick('gap', 'wins', 'prestige'))));
  out.push(olsRow('HS class true level', ols(rs.map((r) => r.hsLevel), pick('hcRec', 'posRec', 'wins', 'prestige', 'gap'))));
  // Three years on: the whole picture.
  const r3 = b.rows.filter((r) => b.get(r.career, r.team, r.y + 3));
  const d3 = r3.map((r) => b.get(r.career, r.team, r.y + 3)!.pre - r.pre);
  out.push(olsRow('3-yr talent change', ols(d3, {
    hcDev: r3.map((r) => zIn(b, r, 'hcDev')), teach: r3.map((r) => zIn(b, r, 'teach')), hcRec: r3.map((r) => zIn(b, r, 'hcRec')),
    posRec: r3.map((r) => zIn(b, r, 'prec')), luck: r3.map((r) => r.luck), gap: r3.map((r) => rel(b, r)),
  })));
  return out;
}

function coachSection(b: Book): string[] {
  const out = ['', 'COACHES: the head coach at year y and the team three years on.'];
  const r3 = b.rows.filter((r) => b.get(r.career, r.team, r.y + 3));
  const comp = r3.map((r) => zIn(b, r, 'hcDev') + zIn(b, r, 'hcRec') + 0.5 * (zIn(b, r, 'teach') + zIn(b, r, 'prec')));
  const sorted = [...comp].sort((a, c) => a - c);
  const lo = sorted[Math.floor(sorted.length * 0.1)];
  const hi = sorted[Math.floor(sorted.length * 0.9)];
  const g = (sel: (i: number) => boolean) => {
    const idx = r3.map((_, i) => i).filter(sel);
    const dt = idx.map((i) => b.get(r3[i].career, r3[i].team, r3[i].y + 3)!.pre - r3[i].pre);
    const dw = idx.map((i) => b.get(r3[i].career, r3[i].team, r3[i].y + 3)!.w - r3[i].w);
    return `n ${idx.length}, talent ${f(mean(dt))}, wins ${f(mean(dw))}`;
  };
  out.push(`  staff composite top 10%: ${g((i) => comp[i] >= hi)}`);
  out.push(`  staff composite bottom 10%: ${g((i) => comp[i] <= lo)}`);
  for (const arc of ['riser', 'late', 'steady', 'plateau', 'fading']) out.push(`  head coach arc ${arc.padEnd(8)}: ${g((i) => r3[i].hcArc === arc)}`);
  // New hires.
  const hires = r3.filter((r) => r.hcNew);
  const hz = hires.map((r) => zIn(b, r, 'hcDev') + zIn(b, r, 'hcRec'));
  const top = hires.filter((_, i) => hz[i] >= 1.5);
  out.push(`  new head coaches ${hires.length}; the ones 1.5+ SD above their tier (${top.length}): talent 3 yrs on ${f(mean(top.map((r) => b.get(r.career, r.team, r.y + 3)!.pre - r.pre)))}, ` +
    `wins ${f(mean(top.map((r) => b.get(r.career, r.team, r.y + 3)!.w - r.w)))}`);
  return out;
}

/** One line per run: what the league's movement looks like. */
function summary(bk: Book): string {
  const maxY = Math.max(...bk.rows.map((r) => r.y));
  const last = bk.rows.filter((r) => r.y === maxY).map((r) => rel(bk, r));
  const d3 = bk.rows.flatMap((r) => { const n = bk.get(r.career, r.team, r.y + 3); return n ? [n.pre - r.pre] : []; });
  const dw: number[] = []; const dX: number[] = [];
  for (const r of bk.rows) { const n = bk.get(r.career, r.team, r.y + 1); if (n) { dw.push(n.w - r.w); dX.push((n.w - n.luck) - (r.w - r.luck)); } }
  const comp = bk.rows.map((r) => zIn(bk, r, 'hcDev') + zIn(bk, r, 'hcRec') + zIn(bk, r, 'hcGame'));
  const d3c = bk.rows.flatMap((r, i) => { const n = bk.get(r.career, r.team, r.y + 3); return n ? [[comp[i], n.pre - r.pre]] : []; });
  return `talent spread ${sd(last).toFixed(2)}, SD 3-yr change ${sd(d3).toFixed(2)}, mean |dW| ${mean(dw.map(Math.abs)).toFixed(2)}, talent share of dW ${pct(cov(dX, dw) / (sd(dw) ** 2 || 1))}, ` +
    `r(HC, 3-yr) ${corr(d3c.map((x) => x[0]), d3c.map((x) => x[1])).toFixed(2)}, ${hireLine(bk)}`;
}

function ablationSection(b: Book, abl: Record<string, Book>): string[] {
  if (!Object.keys(abl).length) return [];
  const out = ['', 'ABLATIONS: the same seeds with one piece switched off. What changes is what that piece causes.'];
  out.push(`  ${'baseline'.padEnd(10)} ${summary(b)}`);
  for (const [k, bk] of Object.entries(abl)) out.push(`  ${k.padEnd(10)} ${summary(bk)}   (${ABLATIONS[k]?.what ?? ''})`);
  for (const [k, bk] of Object.entries(abl)) out.push(`  ${k.padEnd(10)} flags: ${flagsSection(bk).slice(2).map((x) => x.trim()).join(' | ')}`);
  return out;
}

/** New head coaches 1.5+ SD above their tier against the rest of the new hires: talent and wins three years on. */
function hireLine(b: Book): string {
  const hires = b.rows.filter((r) => r.hcNew && b.get(r.career, r.team, r.y + 3));
  const z = hires.map((r) => Math.max(zIn(b, r, 'hcDev'), zIn(b, r, 'hcRec'), zIn(b, r, 'hcGame')));
  const d = (xs: TY[]) => `${f(mean(xs.map((r) => b.get(r.career, r.team, r.y + 3)!.pre - r.pre)), 1)}/${f(mean(xs.map((r) => b.get(r.career, r.team, r.y + 3)!.w - r.w)), 1)}`;
  return `hires 1.5+ SD: ${d(hires.filter((_, i) => z[i] >= 1.5))} vs rest ${d(hires.filter((_, i) => z[i] < 1.5))} (talent/wins 3 yrs on)`;
}

function standingSection(b: Book): string[] {
  const rows = b.rows.filter((r) => r.standing !== undefined);
  if (!rows.length) return [];
  const q = (a: number[], p: number) => { const x = [...a].sort((u, v) => u - v); return x[Math.floor(p * (x.length - 1))]; };
  const maxY = Math.max(...rows.map((r) => r.y));
  const out = ['', 'STANDING (season/standing.ts): standing minus prestige from year 8 on, by tier. Target: medians near 0 (no tier drifts),', 'tails wide enough for a rise or a fall to show.'];
  for (const t of [1, 2, 3, 4, 5]) {
    const d = rows.filter((r) => r.tier === t && r.y >= Math.min(8, maxY)).map((r) => r.standing! - r.prestige);
    if (d.length) out.push(`  T${t}: p5 ${f(q(d, 0.05), 1)}  median ${f(q(d, 0.5), 1)}  p95 ${f(q(d, 0.95), 1)}` + (Math.abs(q(d, 0.5)) > 2.5 ? '  <-- drift' : ''));
  }
  // A new head coach's first season against the season before: game day shows at once.
  const hires = b.rows.filter((r) => r.hcNew && b.get(r.career, r.team, r.y - 1));
  const e = hires.map((r) => (r.edge ?? 0) - (b.get(r.career, r.team, r.y - 1)!.edge ?? 0));
  const dw = hires.map((r) => (r.w - r.luck) - (b.get(r.career, r.team, r.y - 1)!.w - b.get(r.career, r.team, r.y - 1)!.luck));
  if (hires.length) out.push(`  a new head coach's first season: expected wins change per +1 ovr change in game-day edge ${f(cov(e, dw) / (sd(e) ** 2 || 1))} (n ${hires.length})`);
  return out;
}

function qbSection(b: Book): string[] {
  const out = ['', 'STAR QB: a new starting QB 10+ overall better than last year\'s, and the season he brings.'];
  const ups = b.rows.filter((r) => { const p = b.get(r.career, r.team, r.y - 1); return p && r.qbId !== p.qbId && r.qb - p.qb >= 10; });
  const dw = ups.map((r) => r.w - b.get(r.career, r.team, r.y - 1)!.w);
  const dt = ups.map((r) => r.pre - b.get(r.career, r.team, r.y - 1)!.pre);
  out.push(`  n ${ups.length} (${(ups.length / b.rows.length * 100).toFixed(1)}% of team-years): wins ${f(mean(dw))}, team ovr ${f(mean(dt))}`);
  const all = b.rows.flatMap((r) => { const p = b.get(r.career, r.team, r.y - 1); return p ? [r.w - p.w] : []; });
  out.push(`  every team-year: wins ${f(mean(all))}`);
  return out;
}

interface Move { r: TY; before: TY[]; after: TY[]; d: number }

function moversSection(b: Book): { lines: string[]; flags: string[]; moves: Move[] } {
  const out = ['', 'MOVERS: the biggest swings in wins, the three seasons from year y against the three before. Each card: where the change', 'came from (talent vs luck in expected wins), the talent ledger summed over the transition, and the staff.'];
  const moves: Move[] = [];
  for (const r of b.rows) {
    const before = [1, 2, 3].map((k) => b.get(r.career, r.team, r.y - k)).filter(Boolean) as TY[];
    const after = [0, 1, 2].map((k) => b.get(r.career, r.team, r.y + k)).filter(Boolean) as TY[];
    if (before.length < 3 || after.length < 3) continue;
    moves.push({ r, before, after, d: mean(after.map((x) => x.w)) - mean(before.map((x) => x.w)) });
  }
  const pickTop = (sorted: Move[]) => {
    const seen = new Set<string>();
    const res: Move[] = [];
    for (const m of sorted) {
      const k = `${m.r.career}|${m.r.team}`;
      if (seen.has(k)) continue;
      seen.add(k);
      res.push(m);
      if (res.length >= 12) break;
    }
    return res;
  };
  const card = (m: Move) => {
    const t = teamById(m.r.team);
    const xw = (xs: TY[]) => mean(xs.map((x) => x.w - x.luck));
    const lk = (xs: TY[]) => mean(xs.map((x) => x.luck));
    const dx = xw(m.after) - xw(m.before);
    const dl = lk(m.after) - lk(m.before);
    // Ledger from the last "before" preseason to the last "after" preseason.
    const span = [...m.before].reverse().concat(m.after.slice(0, 2));
    const sum: Record<string, number> = { inseason: 0, ...Object.fromEntries(CHANNELS.map((c) => [c, 0])) };
    for (const x of span) {
      if (!x.led) continue;
      sum.inseason += x.end - x.pre;
      for (const c of CHANNELS) sum[c] += x.led[c];
    }
    const dT = m.after[2].pre - m.before[2].pre;
    // Against each channel's normal over the span: what was unusual about this team.
    const normal = channelMeans(b);
    const n0 = span.filter((x) => x.led).length;
    const ranked = Object.entries(sum).map(([k, v]) => [k, v - normal[k] * n0] as const).sort((a, c) => Math.abs(c[1]) - Math.abs(a[1])).slice(0, 3).map(([k, v]) => `${k} ${f(v, 1)}`).join(', ');
    const hcs = [...m.before].reverse().concat(m.after).filter((x) => x.hcNew).map((x) => {
      const z = zIn(b, x, 'hcDev');
      const zr = zIn(b, x, 'hcRec');
      return `new HC yr ${x.y} ${x.hcName} (${x.hcArc}, develop ${x.hcDev} z${f(z, 1)}, recruit ${x.hcRec} z${f(zr, 1)})`;
    });
    const qbUp = m.after.find((x, i) => { const p = i ? m.after[i - 1] : m.before[0]; return x.qbId !== p.qbId && Math.abs(x.qb - p.qb) >= 8; });
    const hsBest = span.map((x) => x.hsTop).filter(Boolean).sort((a, c) => c!.level - a!.level)[0];
    const pBest = span.map((x) => x.pinTop).filter(Boolean).sort((a, c) => c!.ovr - a!.ovr)[0];
    const cur = m.r;
    const stay = `HC ${cur.hcName} yr ${cur.hcYears} (${cur.hcArc}, dev z${f(zIn(b, cur, 'hcDev'), 1)}, rec z${f(zIn(b, cur, 'hcRec'), 1)})`;
    const res = m.after.map((x) => `${x.w}-${x.l}${x.ap ? ` #${x.ap}` : ''}${x.seed ? ` CFP${x.rd === 3 ? (x.nc ? ' CHAMP' : ' final') : ''}` : ''}`).join(', ');
    const causes = causesOf(b, m);
    return [
      `  c${m.r.career} ${t.school} (T${t.profile.tier}, ${t.conference}) yrs ${m.r.y}-${m.r.y + 2}: ${mean(m.before.map((x) => x.w)).toFixed(1)} -> ${mean(m.after.map((x) => x.w)).toFixed(1)} wins (${res})  causes: ${causes.join(', ') || '-'}`,
      `      expected wins ${f(dx, 1)}, luck ${f(dl, 1)} | talent ${f(dT, 1)} (gap to profile ${f(rel(b, m.before[2]), 1)} -> ${f(rel(b, m.after[2]), 1)}); vs normal: ${ranked}`,
      `      ${[stay, ...hcs].join('; ')}${qbUp ? `; QB ${qbUp.qb > 0 ? `${Math.round(qbUp.qb)} ovr` : ''} yr ${qbUp.y}` : ''}`,
      `      best HS ${hsBest ? `${hsBest.stars}* ${hsBest.pos} ${hsBest.name} (${Math.round(hsBest.level)})` : '-'}; best transfer ${pBest ? `${pBest.pos} ${pBest.name} ${pBest.ovr} from ${pBest.from}` : '-'}`,
    ];
  };
  const up = pickTop([...moves].sort((a, c) => c.d - a.d));
  const down = pickTop([...moves].sort((a, c) => a.d - c.d));
  out.push('  RISES');
  for (const m of up) out.push(...card(m));
  out.push('  FALLS');
  for (const m of down) out.push(...card(m));
  // What explains the big moves, as a whole: share of Δwins from talent vs luck across all 3-yr swings of 2.5+ wins.
  const big = moves.filter((m) => Math.abs(m.d) >= 2.5);
  const tShare = big.map((m) => { const dx = mean(m.after.map((x) => x.w - x.luck)) - mean(m.before.map((x) => x.w - x.luck)); return dx / m.d; });
  out.push(`  every 3-yr swing of 2.5+ wins a season (${big.length}): talent's share of the swing, median ${pct([...tShare].sort((a, c) => a - c)[Math.floor(tShare.length / 2)] ?? 0)}`);
  const leadCount = new Map<string, number>();
  for (const m of big) {
    const span = [...m.before].reverse().concat(m.after.slice(0, 2));
    const sum: Record<string, number> = { inseason: 0, ...Object.fromEntries(CHANNELS.map((c) => [c, 0])) };
    for (const x of span) { if (!x.led) continue; sum.inseason += x.end - x.pre; for (const c of CHANNELS) sum[c] += x.led[c]; }
    const dir = Math.sign(m.d);
    // The channel that moved most in the swing's direction, against its own normal (mean) contribution.
    const normal = channelMeans(b);
    const lead = Object.entries(sum).map(([k, v]) => [k, (v - normal[k] * span.length) * dir] as const).sort((a, c) => c[1] - a[1])[0][0];
    leadCount.set(lead, (leadCount.get(lead) ?? 0) + 1);
  }
  out.push(`  the talent channel furthest from normal in the swing's direction: ${[...leadCount].sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${pct(v / big.length)}`).join('  ')}`);
  return { lines: out, flags: flagsSection(b), moves };
}

/** The program's own normal: its career means of the HS class level and the portal channel. */
function teamNorm(b: Book, career: number, team: string): { hs: number; portal: number } {
  const xs = b.rows.filter((r) => r.career === career && r.team === team && r.led);
  return { hs: mean(xs.filter((r) => r.hsN).map((r) => r.hsLevel)), portal: mean(xs.map((r) => r.led!.portal)) };
}

/** Named causes for a swing, each with the swing's sign. */
function causesOf(b: Book, m: Move): string[] {
  const dir = Math.sign(m.d);
  const out: string[] = [];
  const span = [...m.before].reverse().concat(m.after);
  // A hire 1+ SD over (or under) the tier, from the last season before through the second after.
  const hires = span.filter((x) => x.hcNew && x.y >= m.r.y - 1 && x.y <= m.r.y + 1);
  if (hires.some((x) => dir * Math.max(...(['hcDev', 'hcRec', 'hcGame'] as const).map((k) => dir * zIn(b, x, k))) >= 1)) out.push('hire');
  const norm = teamNorm(b, m.r.career, m.r.team);
  // Classes signed after seasons y-4..y-2: freshmen in y-3..y-1, maturing into the window.
  const cls = [4, 3, 2].map((k) => b.get(m.r.career, m.r.team, m.r.y - k)).filter((x): x is TY => !!x && x.hsN > 0);
  if (cls.length && dir * (mean(cls.map((x) => x.hsLevel)) - norm.hs) >= 1) out.push('classes');
  const trans = span.filter((x) => x.led && x.y >= m.r.y - 1 && x.y <= m.r.y + 1);
  if (dir * trans.reduce((a, x) => a + x.led!.portal - norm.portal, 0) >= 1.5) out.push('portal');
  const qb0 = m.before[0].qb;
  if (m.after.some((x) => x.qbId !== m.before[0].qbId && dir * (x.qb - qb0) >= 8)) out.push('qb');
  const normal = channelMeans(b);
  if (dir * trans.reduce((a, x) => a + x.led!.grad + x.led!.decl - normal.grad - normal.decl, 0) >= 1.5) out.push('experience');
  const dx = mean(m.after.map((x) => x.w - x.luck)) - mean(m.before.map((x) => x.w - x.luck));
  if ((m.d - dx) / m.d > 0.5) out.push('luck');
  return out;
}

function causesSection(b: Book, moves: Move[]): string[] {
  const big = moves.filter((m) => Math.abs(m.d) >= 2.5);
  const counts = new Map<string, number>();
  let named = 0;
  for (const m of big) {
    const cs = causesOf(b, m);
    if (cs.some((c) => c !== 'luck')) named++;
    for (const c of cs) counts.set(c, (counts.get(c) ?? 0) + 1);
    if (!cs.length) counts.set('none', (counts.get('none') ?? 0) + 1);
  }
  return [
    '', `NAMED CAUSES: each 3-yr swing of 2.5+ wins (${big.length}) checked for causes with its sign: a hire 1+ SD over the tier, the HS classes`,
    'maturing into it 1+ over the program\'s own norm, a portal haul 1.5+ over its norm, a QB 8+ better or worse, experience (graduation and',
    'declarations 1.5+ against normal), luck (more than half the swing). Target: 70%+ with a non-luck cause.',
    `  with a named non-luck cause: ${pct(named / Math.max(1, big.length))}`,
    `  ${[...counts].sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${pct(v / Math.max(1, big.length))}`).join('  ')}`,
  ];
}

function maturationSection(b: Book): string[] {
  const xs: number[] = []; const y2: number[] = []; const y3: number[] = [];
  const norms = new Map<string, { hs: number }>();
  for (const r of b.rows) {
    if (!r.hsN) continue;
    const k = `${r.career}|${r.team}`;
    if (!norms.has(k)) norms.set(k, teamNorm(b, r.career, r.team));
    const n2 = b.get(r.career, r.team, r.y + 2);
    const n3 = b.get(r.career, r.team, r.y + 3);
    if (!n2 || !n3) continue;
    xs.push(r.hsLevel - norms.get(k)!.hs);
    y2.push(rel(b, n2) - rel(b, r));
    y3.push(rel(b, n3) - rel(b, r));
  }
  const s = sd(xs) || 1;
  return [
    '', 'MATURATION: an HS class against the program\'s own norm (signed after season y), and its talent change by y+2 and y+3.',
    `  class SD around its norm ${s.toFixed(2)}; per +1 SD: talent by y+2 ${f(cov(xs, y2) / s)} (r ${corr(xs, y2).toFixed(2)}), by y+3 ${f(cov(xs, y3) / s)} (r ${corr(xs, y3).toFixed(2)})`,
  ];
}

let meansCache: Record<string, number> | undefined;
function channelMeans(b: Book): Record<string, number> {
  if (meansCache) return meansCache;
  const rs = b.rows.filter((r) => r.led);
  meansCache = { inseason: mean(rs.map((r) => r.end - r.pre)), ...Object.fromEntries(CHANNELS.map((c) => [c, mean(rs.map((r) => r.led![c]))])) };
  return meansCache;
}

function flagsSection(b: Book): string[] {
  const seasons = new Set(b.rows.map((r) => `${r.career}|${r.y}`)).size;
  const per10 = (n: number) => (n / seasons * 10).toFixed(1);
  const t1 = b.rows.filter((r) => r.tier === 1);
  const slumps = t1.filter((r) => r.w < r.l).length;
  const t1out3 = t1.filter((r) => [0, 1, 2].every((k) => { const x = b.get(r.career, r.team, r.y + k); return x && !x.ap; }) && !!b.get(r.career, r.team, r.y - 1)?.ap).length;
  const g5cfp = b.rows.filter((r) => G5(r.team) && r.seed).length;
  const g5win = b.rows.filter((r) => G5(r.team) && r.seed && (r.rd ?? 0) >= 1).length;
  const g5final = b.rows.filter((r) => G5(r.team) && r.rd === 3).length;
  const lowTop25 = b.rows.filter((r) => r.tier >= 4 && r.ap).length;
  const lowTop10 = b.rows.filter((r) => r.tier >= 4 && r.ap && r.ap <= 10).length;
  const t3champ = b.rows.filter((r) => r.nc && r.tier >= 3).length;
  const champs = new Map<string, number>();
  for (const r of b.rows) if (r.nc) champs.set(r.team, (champs.get(r.team) ?? 0) + 1);
  const t1Teams = new Set(t1.map((r) => r.team)).size;
  const titles = [...champs.values()];
  const topShare = Math.max(0, ...titles) / Math.max(1, titles.reduce((a, c) => a + c, 0));
  return [
    '', `FLAGS: how often the stories happen, per 10 seasons (${seasons} seasons simulated). Real-FBS rates are rough.`,
    `  T1 losing season: ${per10(slumps)} (real: ~10, about one a year among ${t1Teams} blue bloods)`,
    `  T1 three straight years unranked (starting runs): ${per10(t1out3)} (real: a few a decade)`,
    `  G5 in the CFP: ${per10(g5cfp)} (12-team era guarantees ~10); G5 winning a CFP game: ${per10(g5win)} (real: ~1); G5 in the final: ${per10(g5final)} (real: ~0.2)`,
    `  T4-T5 in the final AP top 25: ${per10(lowTop25)} (real: ~10-15); in the top 10: ${per10(lowTop10)} (real: ~1-2)`,
    `  national champion from T3 or lower: ${per10(t3champ)} (real: ~0.5); distinct champions: ${champs.size} (target 12+ in 60 seasons), top program ${pct(topShare)} of titles (target 25% or less) [${[...champs].sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}]`,
  ];
}

/** Switches for the ablation runs: each turns one piece off and returns its restore. */
const ABLATIONS: Record<string, { what: string; off: () => () => void }> = {
  coach: {
    what: 'development and recruiting effects off: HEAD_EFFECT zeroed, no head coach in COACH appeal, the board or the portal pull',
    off: () => {
      const saved = { h: { ...HEAD_EFFECT }, r: { ...RECRUITING.head }, p: PORTAL.headCoach };
      Object.assign(HEAD_EFFECT, { devXp: 0, teachXp: 0, recruit: 0 });
      Object.assign(RECRUITING.head, { coach: 0, aim: 0 });
      PORTAL.headCoach = 0;
      return () => { Object.assign(HEAD_EFFECT, saved.h); Object.assign(RECRUITING.head, saved.r); PORTAL.headCoach = saved.p; };
    },
  },
  edge: {
    what: 'COACH_EDGE off: no head coach on game day',
    off: () => { const p = COACH_EDGE.perSd; COACH_EDGE.perSd = 0; return () => { COACH_EDGE.perSd = p; }; },
  },
  standing: {
    what: 'STANDING.recentW 0: the static brand (and no title brand)',
    off: () => { const w = STANDING.recentW; STANDING.recentW = 0; return () => { STANDING.recentW = w; }; },
  },
};

/** One team given a game-day edge for its first `years` seasons (a strong user), against the same seeds without it. */
interface Riser { team: string; edge: number; years: number }

/** HS class level against the tier's mean, from the control rows (same seeds, no edge). */
function riserSection(riser: Riser, on: TY[], off: TY[]): string[] {
  const of = (rows: TY[], c: number, y: number) => rows.find((r) => r.career === c && r.y === y && r.team === riser.team);
  const t = teamById(riser.team);
  const careers = [...new Set(on.map((r) => r.career))];
  const ys = [...new Set(on.map((r) => r.y))].sort((a, b) => a - b);
  const tierHs = (y: number) => mean(off.filter((r) => r.y === y && r.tier === t.profile.tier && r.hsN).map((r) => r.hsLevel));
  const out = [
    `RISER: ${t.school} (T${t.profile.tier}, prestige ${t.profile.prestige}) +${riser.edge} game-day ovr for ${riser.years} season(s), ${careers.length} careers; each cell is the mean over careers, ON | OFF (same seeds without the edge).`,
    `HS is the signed class's mean true level less the tier's mean that year (from OFF). PRE is preseason team ovr (unrounded). dPRE is PRE less year 1's.`,
    '',
    'YR  W-L ON   W-L OFF  LUCK ON  STAND ON | OFF   PRE ON | OFF    dPRE ON | OFF   HS ON | OFF    PICKS ON | OFF  PORTAL IN-OUT ON | OFF  ATTN ON | OFF',
  ];
  const m = (rows: TY[], y: number, k: (r: TY) => number) => mean(careers.map((c) => of(rows, c, y)).filter((r): r is TY => !!r).map(k));
  const pre1 = { on: m(on, 1, (r) => r.pre), off: m(off, 1, (r) => r.pre) };
  for (const y of ys) {
    const row = [
      String(y).padStart(2),
      `${m(on, y, (r) => r.w).toFixed(1)}-${m(on, y, (r) => r.l).toFixed(1)}`.padStart(9),
      `${m(off, y, (r) => r.w).toFixed(1)}-${m(off, y, (r) => r.l).toFixed(1)}`.padStart(9),
      f(m(on, y, (r) => r.luck), 1).padStart(8),
      `${m(on, y, (r) => r.standing ?? 0).toFixed(1)} | ${m(off, y, (r) => r.standing ?? 0).toFixed(1)}`.padStart(16),
      `${m(on, y, (r) => r.pre).toFixed(1)} | ${m(off, y, (r) => r.pre).toFixed(1)}`.padStart(14),
      `${f(m(on, y, (r) => r.pre) - pre1.on, 1)} | ${f(m(off, y, (r) => r.pre) - pre1.off, 1)}`.padStart(15),
      `${f(m(on, y, (r) => r.hsLevel) - tierHs(y), 1)} | ${f(m(off, y, (r) => r.hsLevel) - tierHs(y), 1)}`.padStart(14),
      `${m(on, y, (r) => r.picks ?? 0).toFixed(1)} | ${m(off, y, (r) => r.picks ?? 0).toFixed(1)}`.padStart(14),
      `${f(m(on, y, (r) => r.pin - r.pout), 1)} | ${f(m(off, y, (r) => r.pin - r.pout), 1)}`.padStart(16),
      // Share of careers with a player gaining attention that season.
      `${m(on, y, (r) => (r.att ? 1 : 0)).toFixed(2)} | ${m(off, y, (r) => (r.att ? 1 : 0)).toFixed(2)}`.padStart(13),
    ];
    out.push(row.join('  '));
  }
  const last = ys.at(-1)!;
  const gap = (y: number) => (m(on, y, (r) => r.pre) - m(off, y, (r) => r.pre));
  out.push('', `ON - OFF preseason ovr: ${ys.map((y) => `y${y} ${f(gap(y), 1)}`).join('  ')}`);
  out.push(`Lasting gain (ON - OFF, end-of-run talent): ${f(m(on, last, (r) => r.end) - m(off, last, (r) => r.end), 1)}`);
  return out;
}

it.runIf(process.env.npm_lifecycle_event === 'movers')('movers report', () => {
  if (process.env.MOVERS_RISER) {
    const [team, edge, years] = process.env.MOVERS_RISER.split(':');
    const n = Number(process.env.MOVERS_SEASONS ?? 10);
    const riser: Riser = { team, edge: Number(edge ?? 6), years: Number(years ?? n) };
    const careers = Number(process.env.MOVERS_CAREERS ?? 2);
    const seed0 = Number(process.env.MOVERS_SEED ?? 1);
    let on: TY[] = [];
    let off: TY[] = [];
    if (process.env.MOVERS_LOAD) {
      for (const file of process.env.MOVERS_LOAD.split(',')) {
        const d = JSON.parse(readFileSync(file, 'utf8')) as { on: TY[]; off: TY[] };
        on.push(...d.on);
        off.push(...d.off);
      }
    } else {
      for (let c = 0; c < careers; c++) {
        on.push(...career(seed0 + c, n, seed0 + c, riser));
        if (process.env.MOVERS_RISER_OFF !== '0') off.push(...career(seed0 + c, n, seed0 + c));
      }
      if (process.env.MOVERS_DUMP) writeFileSync(process.env.MOVERS_DUMP, JSON.stringify({ on, off }));
    }
    if (!off.length) off = on;
    on = on.filter(Boolean);
    writeFileSync(process.env.MOVERS_OUT ?? 'riser.txt', riserSection(riser, on, off).join('\n') + '\n');
    return;
  }
  const careers = Number(process.env.MOVERS_CAREERS ?? 3);
  const n = Number(process.env.MOVERS_SEASONS ?? 12);
  const seed0 = Number(process.env.MOVERS_SEED ?? 1);
  const t0 = Date.now();
  const rows: TY[] = [];
  const ar: Record<string, TY[]> = {};
  if (process.env.MOVERS_LOAD) {
    // Combine careers run in separate processes (each with MOVERS_DUMP).
    for (const file of process.env.MOVERS_LOAD.split(',')) {
      const d = JSON.parse(readFileSync(file, 'utf8')) as { rows: TY[]; abl: TY[] | Record<string, TY[]> };
      rows.push(...d.rows);
      for (const [k, v] of Object.entries(Array.isArray(d.abl) ? { coach: d.abl } : d.abl)) (ar[k] ??= []).push(...v);
    }
  } else {
    for (let c = 0; c < careers; c++) rows.push(...career(seed0 + c, n, seed0 + c));
    const which = process.env.MOVERS_ABLATE === '0' ? [] : (process.env.MOVERS_ABLATE?.split(',') ?? Object.keys(ABLATIONS));
    for (const k of which) {
      const restore = ABLATIONS[k].off();
      ar[k] = [];
      for (let c = 0; c < careers; c++) ar[k].push(...career(seed0 + c, n, seed0 + c));
      restore();
    }
  }
  const b = book(rows);
  const abl = Object.fromEntries(Object.entries(ar).filter(([, v]) => v.length).map(([k, v]) => [k, book(v)]));
  meansCache = undefined;
  const mv = moversSection(b);
  const nC = new Set(rows.map((r) => r.career)).size;
  const nS = Math.max(...rows.map((r) => r.y));
  const lines = [
    `MOVERS (docs/MOVERS.md): ${nC} careers x ${nS} seasons, every side automated, ${((Date.now() - t0) / 1000).toFixed(0)} s.`,
    '', 'PERSISTENCE: how much of a team\'s standing carries from year to year.',
    ...persistence(b, 'baseline'),
    ...winsSection(b), ...talentSection(b), ...driversSection(b), ...maturationSection(b), ...coachSection(b), ...standingSection(b), ...qbSection(b),
    ...causesSection(b, mv.moves), ...mv.lines, ...mv.flags, ...ablationSection(b, abl),
  ];
  writeFileSync(process.env.MOVERS_OUT ?? 'movers.txt', lines.join('\n') + '\n');
  if (process.env.MOVERS_DUMP) writeFileSync(process.env.MOVERS_DUMP, JSON.stringify({ rows, abl: ar }));
}, 24 * 3600_000);
