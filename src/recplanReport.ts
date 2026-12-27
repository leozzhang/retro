import { starters } from './data/depth';
import { REGION, TEAM_STATE } from './data/fbs/geo';
import { overall, type Position } from './data/positions';
import { prospect, recruitPool } from './data/recruits';
import { TEAMS } from './data/teams';
import { simOffseason } from './season/offseason';
import { DEFAULT_PLAN, DIALS, hoursOf, makeupScore, PLAN, setPlan, traitScore, type DialId, type Trait } from './season/recruitPlan';
import { runSummer, toggleOffer } from './season/recruiting';
import { advanceWeek, defaultConfig, newSeason, seasonOver } from './season/season';
import type { RecruitPlan, SeasonState } from './season/types';
import { squadFor } from './season/world';

/**
 * `npm run recplan` (docs/RECRUIT_PLAN.md): what each setting of the recruiting plan does to the user's
 * class, against the default plan on the same seeds (RECPLAN_ONLY=shape,... runs only those settings). One season and its offseason per run, the user's
 * team at a tier 1, 3 and 5 program (RECPLAN_TEAMS), RECPLAN_SEEDS seeds (default 2). Every dial's two
 * ends, two trait emphases, and three users: LAZY (the default plan, nothing touched), LONG-SHOT (eight
 * offers of his own to top-50 prospects before the summer's done, nothing else) and PRIORITY (QB
 * MUST-GET). Each row reads the dial's own metric (`own`) and the class's level, size and next year's
 * starters; FLAGS: a setting that moves no metric of its own (useless), one that beats the default on
 * class value in every tier (dominant), staff hours off the baseline, the long-shot user under 90% of the
 * default class.
 */

export interface Variant {
  id: string;
  plan?: RecruitPlan;
  /** The long-shot user. */
  long?: boolean;
  /** The metric this setting must move, and which way. */
  own?: { m: keyof Metrics; dir: 1 | -1 };
}

export interface Metrics {
  /** HS signees, their mean freshman level, mean potential over level, top-100 signees. */
  hs: number;
  lvl: number;
  up: number;
  top100: number;
  /** The mean level of the class's best five HS signees. */
  best: number;
  /** Share of HS signees from the home state, and the region. */
  inState: number;
  region: number;
  /** Mean makeup of the signees (makeupScore). */
  makeup: number;
  /** Share of the final class committed by week 5. */
  early: number;
  /** Flips won (commits from another school). */
  flips: number;
  /** Transfers in and their mean overall. */
  tin: number;
  tovr: number;
  /** HS signees' trait scores: offense speed, defense power. */
  spd: number;
  pow: number;
  /** QBs in the class (HS and transfers). */
  qb: number;
  /** Next season's starters out of the class, and the class's value: summed overall over a replacement level. */
  start: number;
  value: number;
}

const dial = (id: DialId, step: number): RecruitPlan => ({ ...DEFAULT_PLAN, [id]: step });

export const VARIANTS: Variant[] = [
  { id: 'DEFAULT (LAZY)' },
  { id: 'MIX HIGH SCHOOL', plan: dial('mix', 0), own: { m: 'tin', dir: -1 } },
  { id: 'MIX PORTAL', plan: dial('mix', 2), own: { m: 'tin', dir: 1 } },
  { id: 'TALENT READY NOW', plan: dial('talent', 0), own: { m: 'up', dir: -1 } },
  { id: 'TALENT UPSIDE', plan: dial('talent', 2), own: { m: 'up', dir: 1 } },
  { id: 'MAKEUP CHARACTER', plan: dial('makeup', 1), own: { m: 'makeup', dir: 1 } },
  { id: 'MAKEUP CHAR. FIRST', plan: dial('makeup', 2), own: { m: 'makeup', dir: 1 } },
  { id: 'GEO HOME', plan: dial('geo', 0), own: { m: 'region', dir: 1 } },
  { id: 'GEO NATIONAL', plan: dial('geo', 2), own: { m: 'region', dir: -1 } },
  { id: 'SHAPE FEW STARS', plan: dial('shape', 0), own: { m: 'best', dir: 1 } },
  { id: 'SHAPE WIDE NET', plan: dial('shape', 2), own: { m: 'early', dir: 1 } },
  { id: 'TIMING EARLY', plan: dial('timing', 0), own: { m: 'early', dir: 1 } },
  { id: 'TIMING LATE', plan: dial('timing', 2), own: { m: 'flips', dir: 1 } },
  { id: 'OFFENSE SPEED', plan: { ...DEFAULT_PLAN, traits: { off: 'speed' } }, own: { m: 'spd', dir: 1 } },
  { id: 'DEFENSE POWER', plan: { ...DEFAULT_PLAN, traits: { def: 'power' } }, own: { m: 'pow', dir: 1 } },
  { id: 'PRIORITY QB', plan: { ...DEFAULT_PLAN, pri: { QB: 1 } }, own: { m: 'qb', dir: 1 } },
  { id: 'LONG-SHOT USER', long: true },
];

/** Default teams: the first program of tiers 1, 3 and 5 by id. */
export function reportTeams(): string[] {
  const env = process.env.RECPLAN_TEAMS?.split(',').filter(Boolean);
  if (env?.length) return env;
  return [1, 3, 5].map((tier) => TEAMS.filter((t) => t.profile.tier === tier).map((t) => t.id).sort()[0]);
}

export const reportSeeds = (): number[] => Array.from({ length: Number(process.env.RECPLAN_SEEDS ?? 2) }, (_, i) => 101 + i * 17);

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** The long-shot user's offers: the eight best-ranked open prospects in the top 50, his own. */
function longShots(s: SeasonState): void {
  const rs = s.recruiting!;
  const list = recruitPool(rs.cls, rs.salt).list.filter((p) => p.rank <= 50 && !rs.commits[p.id]).sort((a, b) => a.rank - b.rank);
  let n = 0;
  for (const p of list) {
    if (n >= 8) break;
    if (toggleOffer(s, p.id) === 'offered') n++;
  }
}

/** One run: the user's team with a variant, a season and its offseason; the class's metrics. */
export function runOne(team: string, seed: number, v: Variant): Metrics {
  // The plan is set at the spring meeting, before the summer runs on it.
  const s = newSeason({ ...defaultConfig(team), length: 'open' as const, staffMeetings: true }, seed);
  if (v.plan) setPlan(s, v.plan);
  delete s.staffMtg;
  runSummer(s);
  if (v.long) longShots(s);
  let early = 0;
  while (!seasonOver(s)) {
    advanceWeek(s);
    if (s.week === 6) early = Object.values(s.recruiting!.commits).filter((t) => t === team).length;
  }
  const old = s;
  const next = simOffseason(s);
  const rs = old.recruiting!;
  const signed = Object.entries(rs.signed).filter(([, t]) => t === team).map(([id]) => prospect(id)!).filter(Boolean);
  const home = TEAM_STATE[team]!;
  const transfers = (old.portal?.entrants ?? []).filter((e) => old.portal!.commits[e.id] === team && e.from !== team);
  const cls = new Set<string>([...signed.map((p) => p.id), ...transfers.map((e) => e.id)]);
  const st = Object.values(starters(squadFor(next, team)));
  const repl = 60;
  const sq = squadFor(next, team);
  const value = sq.athletes.filter((a) => cls.has(a.id)).reduce((a, x) => a + Math.max(0, overall(x.r, x.pos) - repl), 0);
  const tr = (pos: Position) => (['QB', 'HB', 'WR', 'TE', 'FB'].includes(pos) ? 'off' : ['DE', 'DT', 'OLB', 'MLB', 'CB', 'FS', 'SS'].includes(pos) ? 'def' : '');
  const trait = (side: string, t: Trait) => mean(signed.filter((p) => tr(p.pos) === side).map((p) => traitScore(p.a, p.level, t)));
  return {
    hs: signed.length,
    lvl: mean(signed.map((p) => p.level)),
    up: mean(signed.map((p) => p.a.potential - p.level)),
    top100: signed.filter((p) => p.rank <= 100).length,
    best: mean(signed.map((p) => p.level).sort((a, b) => b - a).slice(0, 5)),
    inState: mean(signed.map((p) => (p.a.hometown.state === home ? 1 : 0))),
    region: mean(signed.map((p) => (REGION[p.a.hometown.state] === REGION[home] ? 1 : 0))),
    makeup: mean(signed.map((p) => makeupScore(p.a))),
    early: signed.length ? early / signed.length : 0,
    flips: rs.log.filter((e) => e.kind === 'commit' && e.team === team && e.from && e.from !== team).length,
    tin: transfers.length,
    tovr: mean(transfers.map((e) => e.ovr)),
    spd: trait('off', 'speed'),
    pow: trait('def', 'power'),
    qb: signed.filter((p) => p.pos === 'QB').length + transfers.filter((e) => e.pos === 'QB').length,
    start: st.filter((a) => cls.has(a.id)).length,
    value,
  };
}

export interface Row {
  v: string;
  team: string;
  tier: number;
  seed: number;
  m: Metrics;
}

/** A part's runs: every `n`th (variant, team, seed) from `i`. */
export function runPart(i: number, n: number): Row[] {
  const jobs: { v: Variant; team: string; seed: number }[] = [];
  // RECPLAN_ONLY=shape,timing: only the settings whose name has one of these (and the default).
  const only = process.env.RECPLAN_ONLY?.toUpperCase().split(',').filter(Boolean);
  const vs = VARIANTS.filter((v, i) => !i || !only || only.some((o) => v.id.includes(o)));
  for (const v of vs) for (const team of reportTeams()) for (const seed of reportSeeds()) jobs.push({ v, team, seed });
  const out: Row[] = [];
  jobs.forEach((j, k) => {
    if (k % n !== i) return;
    out.push({ v: j.v.id, team: j.team, tier: TEAMS.find((t) => t.id === j.team)!.profile.tier, seed: j.seed, m: runOne(j.team, j.seed, j.v) });
  });
  return out;
}

const COLS: { k: keyof Metrics; h: string; d: number }[] = [
  { k: 'hs', h: 'HS', d: 1 },
  { k: 'lvl', h: 'LVL', d: 1 },
  { k: 'up', h: 'UP', d: 1 },
  { k: 'top100', h: 'T100', d: 1 },
  { k: 'best', h: 'BEST5', d: 1 },
  { k: 'region', h: 'REG%', d: 0 },
  { k: 'makeup', h: 'MKUP', d: 2 },
  { k: 'early', h: 'ERLY%', d: 0 },
  { k: 'flips', h: 'FLIP', d: 1 },
  { k: 'tin', h: 'TIN', d: 1 },
  { k: 'tovr', h: 'TOVR', d: 1 },
  { k: 'spd', h: 'SPD', d: 1 },
  { k: 'pow', h: 'POW', d: 1 },
  { k: 'qb', h: 'QB', d: 1 },
  { k: 'start', h: 'STRT', d: 1 },
  { k: 'value', h: 'VALUE', d: 0 },
];
const PCT = new Set<keyof Metrics>(['region', 'early']);

/** The report from every part's rows. */
export function compose(rows: Row[]): string {
  const L: string[] = [];
  const teams = [...new Set(rows.map((r) => r.team))];
  const seeds = [...new Set(rows.map((r) => r.seed))];
  L.push(`RECRUITING PLAN REPORT: ${teams.join(', ')} (tiers ${teams.map((t) => rows.find((r) => r.team === t)!.tier).join(', ')}), seeds ${seeds.join(', ')}`);
  L.push('each row: the user team\'s class after one season and offseason with that setting, mean over teams and seeds; the default on the same seeds');
  L.push('');
  const avg = (v: string, k: keyof Metrics, tier?: number) => mean(rows.filter((r) => r.v === v && (tier === undefined || r.tier === tier)).map((r) => r.m[k]));
  const fmt = (k: keyof Metrics, x: number, d: number) => (PCT.has(k) ? `${Math.round(x * 100)}` : x.toFixed(d));
  L.push(`${'SETTING'.padEnd(22)}${COLS.map((c) => c.h.padStart(7)).join('')}   OWN METRIC vs DEFAULT`);
  const flags: string[] = [];
  const base = VARIANTS[0].id;
  for (const v of VARIANTS) {
    if (!rows.some((r) => r.v === v.id)) continue;
    let own = '';
    if (v.own) {
      // Paired on the same team and seed: the mean change and its t (mean over its standard error).
      const m = v.own.m;
      const ds = rows.filter((r) => r.v === v.id).map((r) => {
        const b = rows.find((x) => x.v === base && x.team === r.team && x.seed === r.seed);
        return b ? r.m[m] - b.m[m] : NaN;
      }).filter((x) => !Number.isNaN(x));
      const d = mean(ds);
      const se = Math.sqrt(mean(ds.map((x) => (x - d) ** 2)) / Math.max(1, ds.length - 1)) || 1e-9;
      const t = (d * v.own.dir) / se;
      const k = COLS.find((c) => c.k === m)!;
      own = `${k.h} ${d >= 0 ? '+' : ''}${fmt(m, d, 2)} (t ${t.toFixed(1)})`;
      // Useless: its own metric doesn't move its way by at least one standard error.
      if (t < 1) flags.push(`USELESS? ${v.id}: its own metric ${k.h} moved ${fmt(m, d, 2)}, t ${t.toFixed(1)} (wanted ${v.own.dir > 0 ? 'up' : 'down'})`);
    }
    L.push(`${v.id.padEnd(22)}${COLS.map((c) => fmt(c.k, avg(v.id, c.k), c.d).padStart(7)).join('')}   ${own}`);
  }
  L.push('');
  L.push('CLASS VALUE BY TIER (summed overall over 60 of the class next season; the default first)');
  const tiers = [...new Set(rows.map((r) => r.tier))].sort();
  L.push(`${'SETTING'.padEnd(22)}${tiers.map((t) => `T${t}`.padStart(8)).join('')}${tiers.map((t) => `STRT T${t}`.padStart(9)).join('')}`);
  for (const v of VARIANTS) {
    if (!rows.some((r) => r.v === v.id)) continue;
    L.push(`${v.id.padEnd(22)}${tiers.map((t) => avg(v.id, 'value', t).toFixed(0).padStart(8)).join('')}${tiers.map((t) => avg(v.id, 'start', t).toFixed(1).padStart(9)).join('')}`);
    if (v.id !== base && v.plan) {
      // Dominant: more class value and more starters than the default in every tier, by a margin.
      const up = tiers.every((t) => avg(v.id, 'value', t) > avg(base, 'value', t) * 1.1 && avg(v.id, 'start', t) >= avg(base, 'start', t));
      if (up) flags.push(`DOMINANT? ${v.id}: class value 10%+ over the default in every tier, starters no fewer`);
    }
  }
  L.push('');
  const lazy = avg(base, 'value');
  const long = avg('LONG-SHOT USER', 'value');
  const lazyN = avg(base, 'hs') + avg(base, 'tin');
  const longN = avg('LONG-SHOT USER', 'hs') + avg('LONG-SHOT USER', 'tin');
  L.push(`LONG-SHOT USER: class ${longN.toFixed(1)} (default ${lazyN.toFixed(1)}), value ${long.toFixed(0)} (default ${lazy.toFixed(0)}), top-100 ${avg('LONG-SHOT USER', 'top100').toFixed(1)} (default ${avg(base, 'top100').toFixed(1)})`);
  if (rows.some((r) => r.v === 'LONG-SHOT USER') && longN < 0.9 * lazyN) flags.push(`LONG-SHOT USER signs ${longN.toFixed(1)}, under 90% of the default class ${lazyN.toFixed(1)}`);
  // Staff hours: every plan the dials allow spends the baseline.
  const total = Object.values(PLAN.hours).reduce((a, b) => a + b, 0);
  let plans: RecruitPlan[] = [{ ...DEFAULT_PLAN }];
  for (const d of DIALS) plans = plans.flatMap((p) => d.steps.map((_, i) => ({ ...p, [d.id]: i })));
  const off = plans.filter((p) => Object.values(hoursOf(p)).reduce((a, b) => a + b, 0) !== total);
  L.push(`STAFF HOURS: ${plans.length} plans, ${off.length} off the baseline ${total}`);
  if (off.length) flags.push(`STAFF HOURS: ${off.length} plans off the baseline`);
  L.push('');
  L.push('FLAGS');
  L.push(...(flags.length ? flags.map((f) => `  ${f}`) : ['  none']));
  return L.join('\n') + '\n';
}
