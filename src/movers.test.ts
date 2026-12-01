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
import { coachArc, HEAD_EFFECT } from './season/coaching';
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
}

function career(c: number, n: number, seed: number): TY[] {
  const cfg = { ...defaultConfig('georgia'), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, portal: true, recruiting: true, carousel: true, departures: true } };
  let s = newSeason(cfg, seed);
  const rows: TY[] = [];
  const prevHc = new Map<string, { id: string; years: number }>();
  for (let y = 1; y <= n; y++) {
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
        hc: hc.id, hcName: `${hc.first} ${hc.last}`, hcDev: hc.r.develop, hcRec: hc.r.recruit, hcArc: coachArc(hc.id), hcNew: isNew, hcYears: years,
        teach: gs.reduce((a, g) => a + (st[g].r.teach ?? 50), 0) / gs.length, prec: gs.reduce((a, g) => a + (st[g].r.recruit ?? 50), 0) / gs.length,
      }];
    }));
    const xw = new Map(TEAMS.map((t) => [t.id, s.teamState[t.id]?.xw ?? 0]));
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
        ...co, led, hsN: hsP.length, hsLevel: hsP.length ? hsP.reduce((a, b) => a + b.level, 0) / hsP.length : 0, hs45: hsP.filter((x) => x.stars >= 4).length,
        hsTop: top ? { name: `${top.a.first} ${top.a.last}`, pos: top.pos, stars: top.stars, level: top.level } : undefined,
        pin: ins.length, pinTop: topIn ? { name: topInA ? `${topInA.first} ${topInA.last}` : topIn.id, pos: topIn.pos, ovr: topIn.ovr, from: topIn.from } : undefined,
        pout: entrants.filter((e) => e.from === id && pcommits[e.id] !== id).length, declN: declOut.size,
      });
    }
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
function zIn(b: Book, r: TY, k: 'hcDev' | 'hcRec' | 'teach' | 'prec'): number {
  const peers = b.rows.filter((x) => x.career === r.career && x.y === r.y && x.tier === r.tier).map((x) => x[k]);
  return (r[k] - mean(peers)) / (sd(peers) || 1);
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

function coachSection(b: Book, abl?: Book): string[] {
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
  if (abl) {
    out.push('', '  ABLATION: the same seeds with HEAD_EFFECT zeroed (head coach develop and position coach teach out of XP, the head', '  coach\'s recruit out of portal and HS pull). Position coaches\' recruit and teach still sway appeal.');
    const stat = (bk: Book) => {
      const maxY = Math.max(...bk.rows.map((r) => r.y));
      const last = bk.rows.filter((r) => r.y === maxY).map((r) => rel(bk, r));
      const d3 = bk.rows.flatMap((r) => { const n = bk.get(r.career, r.team, r.y + 3); return n ? [n.pre - r.pre] : []; });
      const dw = bk.rows.flatMap((r) => { const n = bk.get(r.career, r.team, r.y + 1); return n ? [Math.abs(n.w - r.w)] : []; });
      const comp = bk.rows.map((r) => zIn(bk, r, 'hcDev') + zIn(bk, r, 'hcRec'));
      const d3c = bk.rows.flatMap((r, i) => { const n = bk.get(r.career, r.team, r.y + 3); return n ? [[comp[i], n.pre - r.pre]] : []; });
      return `talent spread in the last year ${sd(last).toFixed(2)}, SD of 3-yr change ${sd(d3).toFixed(2)}, mean |Δwins| ${mean(dw).toFixed(2)}, ` +
        `r(head coach, 3-yr change) ${corr(d3c.map((x) => x[0]), d3c.map((x) => x[1])).toFixed(2)}`;
    };
    out.push(`    coaches on:  ${stat(b)}`);
    out.push(`    coaches off: ${stat(abl)}`);
  }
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

function moversSection(b: Book): { lines: string[]; flags: string[] } {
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
    const ranked = Object.entries(sum).sort((a, c) => Math.abs(c[1]) - Math.abs(a[1])).slice(0, 3).map(([k, v]) => `${k} ${f(v, 1)}`).join(', ');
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
    return [
      `  c${m.r.career} ${t.school} (T${t.profile.tier}, ${t.conference}) yrs ${m.r.y}-${m.r.y + 2}: ${mean(m.before.map((x) => x.w)).toFixed(1)} -> ${mean(m.after.map((x) => x.w)).toFixed(1)} wins (${res})`,
      `      expected wins ${f(dx, 1)}, luck ${f(dl, 1)} | talent ${f(dT, 1)} (gap to profile ${f(rel(b, m.before[2]), 1)} -> ${f(rel(b, m.after[2]), 1)}): ${ranked}`,
      `      ${[stay, ...hcs].join('; ')}${qbUp ? `; QB ${qbUp.qb > 0 ? `${Math.round(qbUp.qb)} ovr` : ''} yr ${qbUp.y}` : ''}`,
      `      best HS ${hsBest ? `${hsBest.stars}* ${hsBest.pos} ${hsBest.name} (${hsBest.level})` : '-'}; best transfer ${pBest ? `${pBest.pos} ${pBest.name} ${pBest.ovr} from ${pBest.from}` : '-'}`,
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
  return { lines: out, flags: flagsSection(b) };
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
  return [
    '', `FLAGS: how often the stories happen, per 10 seasons (${seasons} seasons simulated). Real-FBS rates are rough.`,
    `  T1 losing season: ${per10(slumps)} (real: ~10, about one a year among ${t1Teams} blue bloods)`,
    `  T1 three straight years unranked (starting runs): ${per10(t1out3)} (real: a few a decade)`,
    `  G5 in the CFP: ${per10(g5cfp)} (12-team era guarantees ~10); G5 winning a CFP game: ${per10(g5win)} (real: ~1); G5 in the final: ${per10(g5final)} (real: ~0.2)`,
    `  T4-T5 in the final AP top 25: ${per10(lowTop25)} (real: ~10-15); in the top 10: ${per10(lowTop10)} (real: ~1-2)`,
    `  national champion from T3 or lower: ${per10(t3champ)} (real: ~0.5); distinct champions: ${champs.size} [${[...champs].sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}]`,
  ];
}

it.runIf(process.env.npm_lifecycle_event === 'movers')('movers report', () => {
  const careers = Number(process.env.MOVERS_CAREERS ?? 3);
  const n = Number(process.env.MOVERS_SEASONS ?? 12);
  const seed0 = Number(process.env.MOVERS_SEED ?? 1);
  const t0 = Date.now();
  const rows: TY[] = [];
  const ar: TY[] = [];
  if (process.env.MOVERS_LOAD) {
    // Combine careers run in separate processes (each with MOVERS_DUMP).
    for (const file of process.env.MOVERS_LOAD.split(',')) {
      const d = JSON.parse(readFileSync(file, 'utf8')) as { rows: TY[]; abl: TY[] };
      rows.push(...d.rows);
      ar.push(...d.abl);
    }
  } else {
    for (let c = 0; c < careers; c++) rows.push(...career(seed0 + c, n, seed0 + c));
    if (process.env.MOVERS_ABLATE !== '0') {
      const saved = { ...HEAD_EFFECT };
      Object.assign(HEAD_EFFECT, { devXp: 0, teachXp: 0, recruit: 0 });
      for (let c = 0; c < careers; c++) ar.push(...career(seed0 + c, n, seed0 + c));
      Object.assign(HEAD_EFFECT, saved);
    }
  }
  const b = book(rows);
  const abl = ar.length ? book(ar) : undefined;
  meansCache = undefined;
  const mv = moversSection(b);
  const nC = new Set(rows.map((r) => r.career)).size;
  const nS = Math.max(...rows.map((r) => r.y));
  const lines = [
    `MOVERS (docs/MOVERS.md): ${nC} careers x ${nS} seasons, every side automated, ${((Date.now() - t0) / 1000).toFixed(0)} s.`,
    '', 'PERSISTENCE: how much of a team\'s standing carries from year to year.',
    ...persistence(b, 'coaches on'), ...(abl ? persistence(abl, 'coaches off (ablation)') : []),
    ...winsSection(b), ...talentSection(b), ...driversSection(b), ...coachSection(b, abl), ...qbSection(b), ...mv.lines, ...mv.flags,
  ];
  writeFileSync(process.env.MOVERS_OUT ?? 'movers.txt', lines.join('\n') + '\n');
  if (process.env.MOVERS_DUMP) writeFileSync(process.env.MOVERS_DUMP, JSON.stringify({ rows, abl: ar }));
}, 24 * 3600_000);
