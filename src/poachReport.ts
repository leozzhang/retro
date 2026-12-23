import { starters } from './data/depth';
import { overall } from './data/positions';
import { TEAMS, teamById } from './data/teams';
import { START_SLOTS } from './season/confidence';
import { advanceOffseason, startToPortal } from './season/offseason';
import { circledNow, fallingNow, POACH } from './season/poach';
import { HEISMAN_CALL_TYPES } from './season/calls';
import { HEISMAN } from './season/heisman';
import { advanceWeek, defaultConfig, newSeason, seasonOver } from './season/season';
import { ladderTier, standingOf } from './season/standing';
import { records } from './season/standings';
import { decide, pendingDecisions } from './season/storylines';
import type { SeasonState } from './season/types';
import { squadFor } from './season/world';

/**
 * The POACH and HEISMAN sections of `npm run season` (docs/POACHING.md, docs/HEISMAN.md).
 *
 * POACH: one open-ended career with rivals circling on, against the same seed with the marks kept and
 * the effects off (`POACH.fx`), everything automated but the user's pursuit, which always reaches out.
 */

interface Career {
  seasons: number;
  falling: number[];
  byTier: number[];
  circled: number;
  entered: number;
  /** Where circled entrants went: a peer or up (standing within `band` or higher), down, home, out of FBS. */
  went: { up: number; down: number; home: number; out: number };
  /** Decommits and commits seen, for falling programs and the other tier 1-2 programs. */
  dec: { fall: [number, number]; other: [number, number] };
  /** Falling programs' wins the next season, and their count. */
  next: [number, number];
  pursuit: { calls: number; reached: number; entered: number; locked: number; caught: number };
  tiers: number[];
}

const fresh = (): Career => ({
  seasons: 0, falling: [], byTier: [0, 0, 0, 0, 0], circled: 0, entered: 0, went: { up: 0, down: 0, home: 0, out: 0 },
  dec: { fall: [0, 0], other: [0, 0] }, next: [0, 0], pursuit: { calls: 0, reached: 0, entered: 0, locked: 0, caught: 0 }, tiers: [],
});

/** Mean starter overall by profile tier. */
function tierStarters(s: SeasonState): number[] {
  return [1, 2, 3, 4, 5].map((tier) => {
    let sum = 0;
    let n = 0;
    for (const t of TEAMS.filter((x) => x.profile.tier === tier)) {
      const st = starters(squadFor(s, t.id));
      for (const slot of START_SLOTS) {
        const a = st[slot];
        if (a) {
          sum += overall(a.r, a.pos);
          n++;
        }
      }
    }
    return sum / Math.max(1, n);
  });
}

function career(fx: boolean, n: number, seed: number): Career {
  const was = POACH.fx;
  POACH.fx = fx;
  try {
    const out = fresh();
    const cfg = { ...defaultConfig('georgia'), length: 'open' as const, delegate: { depthChart: true, gamePlan: true, portal: true, recruiting: true, calls: false } };
    let s: SeasonState = newSeason(cfg, seed);
    let lastFall: string[] = [];
    for (let y = 1; y <= n; y++) {
      while (!seasonOver(s)) {
        advanceWeek(s);
        // The user's pursuit always reaches out; every other decision is the staff's.
        for (const st of pendingDecisions(s)) {
          const d = st.decision!;
          const pick = st.id.startsWith('call:puStar:') ? 'reach' : d.staff ?? d.options[0].id;
          decide(s, st.id, pick);
        }
      }
      // Last season's falling programs, this season's wins.
      const rec = records(s);
      for (const t of lastFall) {
        out.next[0] += rec.get(t)?.w ?? 0;
        out.next[1]++;
      }
      const fall = TEAMS.filter((t) => fallingNow(s, t.id)).map((t) => t.id);
      lastFall = fall;
      out.falling.push(fall.length);
      for (const t of fall) out.byTier[Math.min(4, Math.max(0, Math.round(ladderTier(standingOf(s, t)) - 1)))]++;
      const fallSet = new Set(fall);
      const topOther = new Set(TEAMS.filter((t) => !fallSet.has(t.id) && ladderTier(standingOf(s, t.id)) <= POACH.maxTier).map((t) => t.id));
      for (const e of s.recruiting?.log ?? []) {
        if (e.kind === 'sign') continue;
        const k = e.kind === 'decommit' ? 0 : 1;
        if (fallSet.has(e.team)) out.dec.fall[k]++;
        else if (topOther.has(e.team)) out.dec.other[k]++;
      }
      const circled: { id: string; team: string }[] = [];
      for (const t of fall) for (const [id, p] of Object.entries(s.teamState[t]?.progress ?? {})) if (circledNow(p, s.year)) circled.push({ id, team: t });
      out.circled += circled.length;
      const calls = (s.stories ?? []).filter((x) => x.kind === 'call' && x.id.startsWith(`call:puStar:${s.year}:`));
      out.pursuit.calls += calls.length;
      out.pursuit.reached += calls.filter((x) => x.decision?.chosen === 'reach').length;
      out.pursuit.caught += s.news.filter((x) => x.text.startsWith('TAMPERING:')).length;
      const eye = s.teamState.georgia?.eye?.y === s.year ? s.teamState.georgia.eye : undefined;
      startToPortal(s);
      s = advanceOffseason(s);
      const old = s;
      const entrants = new Set(old.portal!.entrants.map((e) => e.id));
      if (eye && entrants.has(eye.id)) {
        out.pursuit.entered++;
        if (old.portal!.commits[eye.id] === 'georgia') out.pursuit.locked++;
      }
      while (s.phase === 'offseason') s = advanceOffseason(s);
      for (const c of circled) {
        if (!entrants.has(c.id)) continue;
        out.entered++;
        const to = old.portal!.commits[c.id];
        if (!to) out.went.out++;
        else if (to === c.team) out.went.home++;
        else if (standingOf(old, to) >= standingOf(old, c.team) - POACH.band) out.went.up++;
        else out.went.down++;
      }
      out.seasons++;
    }
    out.tiers = tierStarters(s);
    return out;
  } finally {
    POACH.fx = was;
  }
}

const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(0)}%` : '-');
const f1 = (x: number) => x.toFixed(1);

/** The POACH section: rivals circling on against its control on the same seed. */
export function poachReport(n: number, seed = Number(process.env.POACH_SEED ?? 1)): string[] {
  const t0 = Date.now();
  const on = career(true, n, seed);
  const off = career(false, n, seed);
  const out = [
    '',
    `POACH (rivals circling, docs/POACHING.md; one career of ${n} seasons, seed ${seed}, on vs marks-only control; the user's pursuit always reaches out)`,
    `  targets: 3-8 programs fall a season, all tier 1-2; circled players enter the portal 1.5-2.5x the control; most who move go to a peer or up; pursuits 0-2 a season`,
  ];
  for (const [name, c] of [['on', on], ['off', off]] as const) {
    const fall = c.falling.reduce((a, b) => a + b, 0);
    out.push(
      `  ${name.padEnd(3)} falling ${f1(fall / c.seasons)} a season (${c.falling.join(' ')}; by ladder tier ${c.byTier.join('/')}); circled ${f1(c.circled / c.seasons)} a season, ` +
        `${pct(c.entered, c.circled)} entered the portal (to a peer or up ${c.went.up}, down ${c.went.down}, back home ${c.went.home}, out of FBS ${c.went.out})`,
    );
    out.push(
      `      decommits per commit: falling ${pct(c.dec.fall[0], c.dec.fall[1])} (${c.dec.fall[0]}/${c.dec.fall[1]}), other tier 1-2 ${pct(c.dec.other[0], c.dec.other[1])}; ` +
        `falling programs' wins the next season ${c.next[1] ? f1(c.next[0] / c.next[1]) : '-'} (${c.next[1]}); starter OVR by tier at the end ${c.tiers.map(f1).join(' ')}`,
    );
  }
  const ratio = on.circled && off.circled && off.entered ? on.entered / on.circled / (off.entered / off.circled) : 0;
  const p = on.pursuit;
  out.push(`  circled entry vs control: ${ratio ? `${ratio.toFixed(2)}x` : '-'}`);
  out.push(`  user pursuits: ${p.calls} calls in ${on.seasons} seasons, ${p.reached} reached out, ${p.entered} entered the portal, ${p.locked} opened it committed to the user; tampering went public ${p.caught} times`);
  const flags: string[] = [];
  const mean = on.falling.reduce((a, b) => a + b, 0) / on.seasons;
  if (mean < 3 || mean > 8) flags.push(`falling ${f1(mean)} a season, outside 3-8`);
  if (on.byTier[2] + on.byTier[3] + on.byTier[4]) flags.push('a program below tier 2 fell');
  if (ratio && (ratio < 1.5 || ratio > 2.5)) flags.push(`circled entry ${ratio.toFixed(2)}x the control, outside 1.5-2.5`);
  if (on.went.down > on.went.up) flags.push('more circled players moved down than to a peer or up');
  if (p.calls / on.seasons > 2) flags.push('more than 2 pursuits a season');
  out.push(`  FLAGS: ${flags.length ? flags.join('; ') : 'none'}`);
  out.push(`  time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return out;
}

/**
 * The HEISMAN section: one team's season per policy on the same seed (always the first option, always
 * the last, the staff), the Heisman calls only. Wins, the star's vote, his games missed hurt.
 */
export function heismanReport(): string[] {
  const team = process.env.HEISMAN_TEAM ?? 'miami';
  const seed = Number(process.env.HEISMAN_SEED ?? 102);
  const out = ['', `HEISMAN (docs/HEISMAN.md; ${teamById(team).school}, one season a policy, seed ${seed}, Heisman calls only; target records within noise, no policy best at everything)`];
  for (const policy of ['first', 'last', 'staff'] as const) {
    const s = newSeason({ ...defaultConfig(team), delegate: { ...defaultConfig(team).delegate, calls: false } }, seed);
    while (!seasonOver(s)) {
      advanceWeek(s);
      for (const st of pendingDecisions(s)) {
        const d = st.decision!;
        const hz = st.kind === 'call' && HEISMAN_CALL_TYPES.includes(st.id.split(':')[1]);
        const o = d.options;
        decide(s, st.id, !hz || policy === 'staff' ? d.staff ?? o[0].id : (policy === 'first' ? o[0] : o[o.length - 1]).id);
      }
    }
    const calls = (s.stories ?? []).filter((x) => x.kind === 'call' && HEISMAN_CALL_TYPES.includes(x.id.split(':')[1]));
    const picks = calls.map((c) => `${c.id.split(':')[1]}=${c.decision?.chosen}`).join(' ');
    const h = s.awards.find((a) => a.id === 'heisman')?.finalists ?? [];
    // The star is the card's player, except on TEAMMATES TALKING, where he's the other one.
    const star = calls.map((c) => (c.id.startsWith('call:hzTalk:') ? c.other : c.star)?.id).find(Boolean) ?? h.find((f) => f.team === team)?.id;
    const at = star ? h.findIndex((f) => f.id === star) + 1 : 0;
    const missed = star ? (s.injuryLog ?? []).filter((e) => e.id === star).reduce((t, e) => t + e.weeks, 0) : 0;
    const r = records(s).get(team)!;
    out.push(`  ${policy.padEnd(6)} ${r.w}-${r.l}; Heisman calls ${calls.length}${picks ? ` (${picks})` : ''}; star's vote ${at ? `No. ${at}` : 'not a finalist'}; star hurt ${missed} wk`);
  }
  if (!HEISMAN.on) out.push('  HEISMAN.on is false');
  return out;
}
