import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { prospect } from './data/recruits';
import { TEAMS, teamById } from './data/teams';
import { AXES, CULTURE, cultures, type Axis, type Culture } from './season/culture';
import { moraleOf } from './season/morale';
import { simOffseason } from './season/offseason';
import { healthyOvr } from './season/programStory';
import { defaultConfig, newSeason, simSeason } from './season/season';
import { records } from './season/standings';
import type { SeasonState } from './season/types';
import { baseSquad, squadFor } from './season/world';

/**
 * `npm run culture`: does program culture (season/culture.ts) buy wins? Open-ended careers, everything
 * delegated, with culture's effects on and off (the control) on the same seeds. Each team-season's axes
 * as the season opened are set against what followed: its win share, its talent a year later, its HS
 * class, its portal traffic, its morale. Slopes are within tier (both sides less their tier's mean), so a
 * blue blood's brand isn't read as its identity. A culture that's balanced shows the same slope on as off
 * for wins and talent; the other rows show the effects doing something. -> culture.txt (docs/CULTURE.md).
 * CULTURE_SEASONS (default 5), CULTURE_CAREERS (default 2).
 */

interface Row {
  tier: number;
  c: Culture;
  /** Win share, talent next opener less this one, HS class level (signees' mean), transfers in, entrants out (young, old), morale at the end, confidence SD of starters. */
  wp: number;
  dOvr?: number;
  cls?: number;
  tin: number;
  outY: number;
  outO: number;
  mo: number;
  csd: number;
}

function career(seed: number, seasons: number): Row[] {
  const cfg = { ...defaultConfig('georgia'), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, portal: true, recruiting: true, carousel: true, departures: true } };
  let s: SeasonState = newSeason(cfg, seed);
  const rows: Row[] = [];
  let open = new Map(TEAMS.map((t) => [t.id, healthyOvr(squadFor(s, t.id))]));
  let prev: Map<string, Row> | undefined;
  for (let y = 0; y < seasons; y++) {
    const cu = cultures(s, false);
    simSeason(s);
    const rec = records(s);
    const now = new Map<string, Row>();
    for (const t of TEAMS) {
      const r = rec.get(t.id)!;
      const sq = squadFor(s, t.id);
      const ts = s.teamState[t.id];
      const mo = sq.athletes.reduce((a, x) => a + moraleOf(ts, x), 0) / sq.athletes.length;
      const cs = sq.athletes.map((x) => ts?.progress?.[x.id]?.c ?? 0).filter((v) => v !== 0);
      const m = cs.reduce((a, v) => a + v, 0) / Math.max(1, cs.length);
      const csd = Math.sqrt(cs.reduce((a, v) => a + (v - m) ** 2, 0) / Math.max(1, cs.length));
      now.set(t.id, { tier: t.profile.tier, c: cu.get(t.id)!, wp: r.w / Math.max(1, r.w + r.l), tin: 0, outY: 0, outO: 0, mo, csd });
    }
    const old = s;
    s = simOffseason(s);
    // The class that signed this offseason, the portal's traffic.
    const lv = new Map<string, number[]>();
    for (const [pid, team] of Object.entries(old.recruiting?.signed ?? {})) {
      const p = prospect(pid);
      if (!p) continue;
      let l = lv.get(team);
      if (!l) lv.set(team, (l = []));
      l.push(p.level);
    }
    const yearOf = new Map<string, string>();
    for (const t of TEAMS) for (const a of baseSquad(old, t.id).athletes) yearOf.set(a.id, a.year);
    for (const e of old.portal?.entrants ?? []) {
      const r = now.get(e.from);
      if (r) {
        const yr = yearOf.get(e.id);
        if (yr === 'FR' || yr === 'SO') r.outY++;
        else r.outO++;
      }
      const to = old.portal!.commits[e.id];
      if (to && to !== e.from && now.get(to)) now.get(to)!.tin++;
    }
    const next = new Map(TEAMS.map((t) => [t.id, healthyOvr(squadFor(s, t.id))]));
    for (const t of TEAMS) {
      const r = now.get(t.id)!;
      r.dOvr = next.get(t.id)! - open.get(t.id)!;
      const l = lv.get(t.id);
      if (l?.length) r.cls = l.reduce((a, v) => a + v, 0) / l.length;
      rows.push(r);
    }
    open = next;
    prev = now;
  }
  void prev;
  return rows;
}

/** The slope of `y` on axis `k`, both less their tier's mean, and its standard error. */
function slope(rows: Row[], k: Axis, y: (r: Row) => number | undefined): { b: number; se: number } {
  const use = rows.filter((r) => y(r) !== undefined);
  const mean = (tier: number, f: (r: Row) => number) => {
    const t = use.filter((r) => r.tier === tier);
    return t.reduce((a, r) => a + f(r), 0) / Math.max(1, t.length);
  };
  const mx = new Map<number, number>();
  const my = new Map<number, number>();
  for (let t = 1; t <= 5; t++) {
    mx.set(t, mean(t, (r) => r.c[k]));
    my.set(t, mean(t, (r) => y(r)!));
  }
  let sxy = 0;
  let sxx = 0;
  const pts = use.map((r) => [r.c[k] - mx.get(r.tier)!, y(r)! - my.get(r.tier)!]);
  for (const [x, v] of pts) {
    sxy += x * v;
    sxx += x * x;
  }
  const b = sxy / (sxx || 1);
  const res = pts.reduce((a, [x, v]) => a + (v - b * x) ** 2, 0) / Math.max(1, pts.length - 2);
  return { b, se: Math.sqrt(res / (sxx || 1)) };
}

it.runIf(process.env.npm_lifecycle_event === 'culture')('culture report', { timeout: 3_600_000 }, () => {
  const seasons = Number(process.env.CULTURE_SEASONS ?? 5);
  const careers = Number(process.env.CULTURE_CAREERS ?? 2);
  const t0 = Date.now();
  const run = (on: boolean): Row[] => {
    CULTURE.fx.on = on;
    const out: Row[] = [];
    for (let c = 0; c < careers; c++) out.push(...career(101 + c, seasons));
    CULTURE.fx.on = true;
    return out;
  };
  const on = run(true);
  const off = run(false);
  const lines: string[] = [
    `CULTURE (docs/CULTURE.md): ${careers} careers x ${seasons} seasons, ${on.length} team-seasons a side, everything delegated; ${((Date.now() - t0) / 1000).toFixed(0)} s`,
    'Slopes per unit of an axis (-1..1; the league spans about -0.5..0.5), within tier, effects ON vs OFF (the control), and their difference',
    'with its standard error. BALANCE: wins and talent must not differ (|diff| under 2 SE, and under 0.25 wins a season).',
    '',
  ];
  const outcomes: [string, (r: Row) => number | undefined, number, string][] = [
    ['WINS A SEASON', (r) => r.wp, 12, 'balance'],
    ['TALENT A YEAR ON (OVR)', (r) => r.dOvr, 1, 'balance'],
    ['HS CLASS LEVEL', (r) => r.cls, 1, ''],
    ['TRANSFERS IN', (r) => r.tin, 1, ''],
    ['ENTRANTS OUT, FR/SO', (r) => r.outY, 1, ''],
    ['ENTRANTS OUT, JR/SR', (r) => r.outO, 1, ''],
    ['MORALE AT THE END', (r) => r.mo, 1, ''],
    ['CONFIDENCE SPREAD', (r) => r.csd, 1, ''],
  ];
  const flags: string[] = [];
  for (const [name, y, scale, kind] of outcomes) {
    lines.push(name);
    for (const k of AXES) {
      const a = slope(on, k, y);
      const b = slope(off, k, y);
      const d = (a.b - b.b) * scale;
      const se = Math.sqrt(a.se ** 2 + b.se ** 2) * scale;
      const f = (x: number) => (x >= 0 ? ' ' : '') + x.toFixed(scale === 12 ? 2 : 3);
      const bad = kind === 'balance' && Math.abs(d) > 2 * se && (scale === 12 ? Math.abs(d) > 0.25 : true);
      if (bad) flags.push(`${name} by ${k}: ${f(d)} (SE ${se.toFixed(3)})`);
      lines.push(`  ${k.padEnd(6)} on ${f(a.b * scale)}  off ${f(b.b * scale)}  diff ${f(d)}  (SE ${se.toFixed(3)})${bad ? '  <-- FLAG' : ''}`);
    }
  }
  const spread = (rows: Row[], k: Axis) => {
    const v = rows.map((r) => r.c[k]).sort((a, b) => a - b);
    return `${v[Math.floor(v.length * 0.1)].toFixed(2)}..${v[Math.floor(v.length * 0.9)].toFixed(2)}`;
  };
  lines.push('', `AXES p10..p90 (on): ${AXES.map((k) => `${k} ${spread(on, k)}`).join('  ')}`);
  const tierMean = (rows: Row[], f: (r: Row) => number) => [1, 2, 3, 4, 5].map((t) => {
    const x = rows.filter((r) => r.tier === t);
    return (x.reduce((a, r) => a + f(r), 0) / Math.max(1, x.length)).toFixed(2);
  }).join(' ');
  lines.push(`WINS BY TIER on ${tierMean(on, (r) => r.wp * 12)}  off ${tierMean(off, (r) => r.wp * 12)}`);
  lines.push(`MORALE BY TIER on ${tierMean(on, (r) => r.mo)}  off ${tierMean(off, (r) => r.mo)}`);
  lines.push('', flags.length ? `FLAGS\n${flags.map((f) => `  ${f}`).join('\n')}` : 'FLAGS none');
  void teamById;
  writeFileSync(process.env.CULTURE_OUT ?? 'culture.txt', lines.join('\n') + '\n');
});
