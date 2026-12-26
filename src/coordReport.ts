import { starters } from './data/depth';
import { overall } from './data/positions';
import { prospect } from './data/recruits';
import { TEAMS } from './data/teams';
import { fireAssistant } from './season/carousel';
import { coordViews, sideOfPos, type Side } from './season/coordDraw';
import { advanceOffseason, startOffseason } from './season/offseason';
import { defaultConfig, newSeason, simSeason } from './season/season';
import type { SeasonState } from './season/types';
import { squadFor } from './season/world';

/**
 * The season report's COORDINATORS section (docs/COACHES.md, "Coordinators"): what a coordinator's draw
 * buys a side, what his leaving costs, and whether firing them every year pays.
 */

/** Read off the portal career: each team-side's draw before and after the carousel, and where talent went. */
export interface CoordSample {
  /** Per team-side and offseason: draw change, the side's net portal overall and its HS signees' stars over 3. */
  sides: { d: number; inn: number; out: number; hs: number }[];
  /** Players whose coordinator left: their bond and whether they entered. */
  left: { bond: number; in: boolean }[];
}

export const newCoordSample = (): CoordSample => ({ sides: [], left: [] });

/** Before the carousel: each team-side's draw. */
export function coordBefore(s: SeasonState): Map<string, number> {
  const out = new Map<string, number>();
  for (const [t, v] of coordViews(s)) for (const side of ['OC', 'DC'] as Side[]) out.set(`${t}:${side}`, v.draw[side]);
  return out;
}

/** After the offseason (`old` the finished offseason's state): the portal and class on each side, against the draw's change. */
export function coordAfter(old: SeasonState, mid: Map<string, number>, before: Map<string, number>, x: CoordSample): void {
  const inn = new Map<string, number>();
  const out = new Map<string, number>();
  const hs = new Map<string, number>();
  const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  const portal = old.portal!;
  const entered = new Set(portal.entrants.map((e) => e.id));
  for (const e of portal.entrants) {
    const side = sideOfPos(e.pos);
    if (!side) continue;
    const to = e.out === 'commit' ? portal.commits[e.id] : undefined;
    if (to === e.from) continue;
    add(out, `${e.from}:${side}`, e.ovr);
    if (to) add(inn, `${to}:${side}`, e.ovr);
  }
  for (const [id, team] of Object.entries(old.recruiting?.signed ?? {})) {
    const p = prospect(id);
    const side = p && sideOfPos(p.pos);
    if (side) add(hs, `${team}:${side}`, p.stars - 3);
  }
  for (const [k, d0] of before) {
    const d1 = mid.get(k) ?? d0;
    x.sides.push({ d: d1 - d0, inn: inn.get(k) ?? 0, out: out.get(k) ?? 0, hs: hs.get(k) ?? 0 });
  }
  for (const t of TEAMS) {
    for (const [id, p] of Object.entries(old.teamState[t.id]?.progress ?? {})) {
      const cl = p.cl;
      if (cl?.year !== old.year || (cl.role !== 'OC' && cl.role !== 'DC')) continue;
      x.left.push({ bond: cl.bond, in: entered.has(id) });
    }
  }
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const signed = (x: number, dp = 1) => `${x >= 0 ? '+' : ''}${x.toFixed(dp)}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;

export function coordRows(x: CoordSample): string[] {
  const band = (lo: number, hi: number) => x.sides.filter((r) => r.d >= lo && r.d < hi);
  const rows = ['', 'COORDINATORS (docs/COACHES.md): what a coordinator\'s draw buys his side, per team-side and offseason.',
    '  overall points of transfers (in, out), and HS signees\' stars over 3; a change of coordinator also pushes his players out',
    '  draw change      n      in      out      net   HS stars'];
  for (const [label, lo, hi] of [['fell 1+', -Infinity, -1], ['within 1', -1, 1], ['rose 1+', 1, Infinity]] as const) {
    const b = band(lo, hi);
    const f = (k: 'inn' | 'out') => mean(b.map((r) => r[k])).toFixed(0).padStart(7);
    rows.push(`  ${label.padEnd(12)} ${String(b.length).padStart(5)} ${f('inn')}  ${f('out')}  ${signed(mean(b.map((r) => r.inn - r.out)), 0).padStart(7)}   ${signed(mean(b.map((r) => r.hs)), 2)}`);
  }
  const up = band(1, Infinity);
  const flat = band(-1, 1);
  if (up.length >= 5 && mean(up.map((r) => r.inn)) <= mean(flat.map((r) => r.inn))) rows.push('  <-- a rising draw should bring transfers to its side');
  rows.push('  portal entry when his coordinator left, by bond (risers bonded, veterans not):');
  for (const [label, lo, hi] of [['<0.4', 0, 0.4], ['0.4-0.7', 0.4, 0.7], ['0.7+', 0.7, 2]] as const) {
    const b = x.left.filter((r) => r.bond >= lo && r.bond < hi);
    rows.push(`    bond ${label.padEnd(8)} ${String(b.length).padStart(5)} players, ${pct(mean(b.map((r) => (r.in ? 1 : 0))))} entered`);
  }
  return rows;
}

/**
 * The churn check: the same careers with the user firing both coordinators every offseason (the staff
 * hires their replacements) against keeping them. Firing every year must not leave him better off.
 */
export function churnReport(careers: number, seasons: number, team = 'northernillinois'): string[] {
  const cfg = { ...defaultConfig(team), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, portal: true, recruiting: true, carousel: true, departures: true } };
  const side = (s: SeasonState) => {
    const st = starters(squadFor(s, team));
    const v = { OC: [] as number[], DC: [] as number[] };
    for (const a of Object.values(st)) {
      const sd = a && sideOfPos(a.pos);
      if (a && sd) v[sd].push(overall(a.r, a.pos));
    }
    return { OC: mean(v.OC), DC: mean(v.DC) };
  };
  const run = (seed: number, churn: boolean) => {
    let s = newSeason(cfg, seed);
    let left = 0;
    let fired = 0;
    for (let y = 1; y <= seasons; y++) {
      simSeason(s);
      startOffseason(s);
      if (churn) for (const r of ['OC', 'DC'] as const) if (fireAssistant(s, r)) fired++;
      const old = s;
      while (s.phase === 'offseason') s = advanceOffseason(s);
      left += old.portal?.entrants.filter((e) => e.from === team).length ?? 0;
    }
    return { ...side(s), left, fired };
  };
  const rows = ['', `COORDINATOR CHURN: ${careers} careers of ${seasons} seasons at ${team}, the user firing both coordinators every offseason vs keeping them.`,
    '  seed   keep OC/DC starters   churn OC/DC starters   transfers out keep/churn'];
  let gain = 0;
  for (let i = 1; i <= careers; i++) {
    const k = run(i, false);
    const c = run(i, true);
    gain += (c.OC + c.DC - k.OC - k.DC) / 2;
    rows.push(`  ${String(i).padStart(4)}   ${k.OC.toFixed(1)} / ${k.DC.toFixed(1)}          ${c.OC.toFixed(1)} / ${c.DC.toFixed(1)}          ${k.left} / ${c.left} (fired ${c.fired})`);
  }
  rows.push(`  churn minus keep, starters' overall: ${signed(gain / careers, 2)}` + (gain / careers > 0.5 ? '  <-- firing every year pays' : ''));
  return rows;
}
