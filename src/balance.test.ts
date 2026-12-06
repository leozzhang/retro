import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { adaptiveRows } from './adaptive';
import { CORE_CALLS, DEF_CALLS, disguiseName, type DefCall, type GameKind } from './data/defenses';
import { LEGACY, PLAYBOOK, type PlayDef, type RouteName } from './data/plays';
import { OFF_STYLES, STYLES, styleBook } from './data/offStyles';
import { runfitReport } from './runfit';
import { buildSquad, rosterFor, teamRatings } from './data/depth';
import { kickDef, type KickDef } from './data/specialTeams';
import { teamById } from './data/teams';
import { FIELD_W, STEP } from './engine/constants';
import { add, clamp, dist, hashString, len, mulberry32, norm, scale, sub, type Rng } from './engine/math';
import type { KickPlay } from './game/kickPlay';
import { KickRun } from './game/engineKick';
import type { Play } from './game/playState';
import { resolvePlay } from './game/resolvePlay';
import { newWind } from './game/wind';
import { CALM, type KickParams, type Wind } from './sim/kicking';
import type { Player } from './sim/player';
import { THROW_KINDS, type ThrowKind } from './sim/ball';
import { RUSH } from './sim/passPro';
import * as H from './harness';
import { cam, fakeInput, LOS, median } from './harness';

/** Template players, offense 90 vs defense 88 (`referenceMatchup`), so the rows only move when the sim does. */
const M: H.Matchup = H.referenceMatchup();
const REPS = 120;
/** Runs are cheap and noisy, so they get more reps per row. */
const RUN_REPS = 180;

const newPlay = (playDef: PlayDef, call: DefCall, rng: Rng, los = LOS): Play => H.newPlay(M, playDef, call, rng, los);
const runRep = (playDef: PlayDef, call: DefCall, rng: Rng, los = LOS, x?: H.DefExtras) => H.runRep(M, playDef, call, rng, los, x);
const runKick = (kd: KickDef, los: number, params: (kp: KickPlay) => KickParams, wind: Wind, rng: Rng) =>
  H.runKick(M, kd, los, params, wind, rng);

/** Auto-QB throws to the receiver with the most separation after a fixed hold time. */
function passLine(plays: PlayDef[], call: DefCall, holdTime: number, reps: number, rng: Rng, x?: H.DefExtras, kind: ThrowKind | 'auto' = 'touch'): string {
  const stats = { n: 0, comp: 0, int: 0, sack: 0, yards: 0, sackT: 0, pbu: 0, yac: 0, td: 0 };
  for (let i = 0; i < reps; i++) {
    const { play, catchX } = H.passRep(M, plays[i % plays.length], call, holdTime, rng, x, LOS, kind);
    const o = play.outcome;
    if (!o) continue;
    stats.n++;
    if (o.type === 'sack') {
      stats.sack++;
      stats.sackT += play.time - play.snapTime;
    }
    if (o.type === 'int' || o.type === 'pick6') stats.int++;
    if (o.type === 'incomplete' && o.sub.startsWith('Broken')) stats.pbu++;
    if (play.thrown && ['tackle', 'oob', 'td'].includes(o.type)) {
      stats.comp++;
      stats.yac += o.spot - catchX;
      if (o.type === 'td') stats.td++;
    }
    if (o.type !== 'int' && o.type !== 'pick6') stats.yards += o.spot - LOS;
  }
  const att = stats.n - stats.sack;
  return (
    `comp ${((stats.comp / att) * 100).toFixed(0)}% ` +
    `int ${((stats.int / att) * 100).toFixed(1)}% pbu ${stats.pbu} sack ${stats.sack}` +
    `${stats.sack ? ` (avg ${(stats.sackT / stats.sack).toFixed(1)}s)` : ''} | ypp ${(stats.yards / stats.n).toFixed(1)} yac ${(stats.yac / Math.max(1, stats.comp)).toFixed(1)} td ${stats.td}`
  );
}

function passRows(label: string, plays: PlayDef[], rng: Rng): string[] {
  const rows: string[] = [];
  for (const call of CORE_CALLS) {
    for (const holdTime of [1.2, 2.2, 3.2]) {
      rows.push(`${label} ${call.name.padEnd(15)} hold ${holdTime}s | ${passLine(plays, call, holdTime, REPS, rng)}`);
    }
  }
  return rows;
}

/** One row per pass/PA play, so a change to one route shows up on the plays that run it. */
function perPlayRows(plays: PlayDef[], rng: Rng): string[] {
  const rows: string[] = [];
  for (const p of plays) {
    for (const call of CORE_CALLS) {
      for (const holdTime of [1.2, 2.2]) {
        rows.push(`PLAY ${p.name.padEnd(14)} ${call.name.padEnd(15)} hold ${holdTime}s | ${passLine([p], call, holdTime, REPS, rng)}`);
      }
    }
  }
  return rows;
}

/**
 * Targeted by route: throw to the receiver (not a back) running `route`, `ROUTE_THROW_AFTER` after
 * his break (the NFL time to break plus that for routes with no real break: go, post, corner).
 * NFL comp % vs man and median separation (TARGETS.md) ride along for comparison. A sanity check on
 * route running, not a tuning target.
 */
const ROUTE_CHECKS: [RouteName, number, number, number][] = [
  // route, NFL time to break (s), NFL comp % vs man, NFL median separation (yd)
  ['hitch', 1.7, 58.8, 3.7],
  ['curl', 2.7, 58.8, 3.7],
  ['comeback', 2.9, 59.5, 3.2],
  ['slant', 1.6, 63.3, 2.4],
  ['quickOut', 1.9, 59.5, 3.2],
  ['deepOut', 2.9, 59.5, 3.2],
  ['in', 3.1, 50.0, 2.8],
  ['post', 2.7, 47.5, 2.7],
  ['corner', 2.8, 35.5, 2.6],
  ['go', 2.1, 31.3, 1.5],
  ['drag', 1.5, 63.9, 3.5],
];
const ROUTE_THROW_AFTER = 0.3;

function routeRows(rng: Rng): string[] {
  const rows: string[] = [];
  const nearest = (play: Play, p: Player) => Math.min(...play.def.map((d) => dist(d.pos, p.pos)));
  for (const [route, brk, nflComp, nflSep] of ROUTE_CHECKS) {
    const plays = LEGACY.filter((pd) => {
      if (pd.kind === 'run') return false;
      const r = resolvePlay(pd, 26.6, false).routes;
      return Object.entries(r).some(([slot, rn]) => rn === route && slot !== 'RB' && slot !== 'FB');
    });
    if (!plays.length) continue;
    for (const call of CORE_CALLS) {
      const s = { att: 0, comp: 0, int: 0, set: 0, sepT: [] as number[], sepA: [] as number[], yds: 0 };
      for (let i = 0; i < REPS; i++) {
        const play = newPlay(plays[i % plays.length], call, rng);
        play.snap();
        const tgt = play.off.find((o) => o.routeName === route && o.role !== 'RB' && !o.isBlocker);
        if (!tgt) continue;
        // The break is his sharpest turn (a settle route's stop doesn't count); the throw comes out of it.
        const keep = tgt.cutKeep.slice(0, tgt.settle ? -1 : undefined);
        const sharpest = Math.min(...keep);
        const bi = keep.length && sharpest < 0.97 ? keep.indexOf(sharpest) : -1;
        let brokeAt = Infinity;
        let thrown = false;
        for (let t = 0; t < 15 && play.phase !== 'over'; t += STEP) {
          if (bi >= 0 && brokeAt === Infinity && tgt.routeIdx > bi) brokeAt = play.time;
          const due = bi >= 0 ? play.time >= brokeAt + ROUTE_THROW_AFTER : play.time - play.snapTime >= brk + ROUTE_THROW_AFTER;
          if (!thrown && play.phase === 'live' && due) {
            const lead = dist(play.qb.pos, tgt.pos) / 22;
            const aim = add(tgt.pos, scale(tgt.vel, lead));
            (play as any).throwBall({ x: Math.min(aim.x, 119), y: clamp(aim.y, 1.5, FIELD_W - 1.5) });
            s.sepT.push(nearest(play, tgt));
            thrown = true;
          }
          const before = play.phase;
          play.update(STEP, fakeInput, cam);
          if (before === 'air' && play.phase !== 'air') {
            s.sepA.push(nearest(play, tgt));
            if (play.catchSet > 0.5 && play.carrier === tgt) s.set++;
          }
        }
        const o = play.outcome;
        if (!o || !thrown) continue;
        s.att++;
        if (o.type === 'int' || o.type === 'pick6') s.int++;
        else s.yds += o.spot - LOS;
        if (['tackle', 'oob', 'td'].includes(o.type)) s.comp++;
      }
      const n = Math.max(1, s.att);
      rows.push(
        `ROUTE ${route.padEnd(9)} ${call.name.padEnd(15)} | att ${String(s.att).padStart(3)} comp ${((s.comp / n) * 100).toFixed(0)}% int ${((s.int / n) * 100).toFixed(1)}% ` +
          `ypt ${(s.yds / n).toFixed(1)} sep throw ${median(s.sepT).toFixed(1)} arrive ${median(s.sepA).toFixed(1)} ` +
          `set ${((s.set / Math.max(1, s.comp)) * 100).toFixed(0)}% | NFL vs man ${nflComp}% sep ${nflSep}`,
      );
    }
  }
  return rows;
}

/**
 * Throw types (docs/PASSING.md): each kind to one route, against the man and the zone calls, thrown
 * `ROUTE_THROW_AFTER` out of his break (ON TIME) or the moment he plants (EARLY, head not around yet),
 * led along the leg he's on.
 * `ready` is the share of catch attempts where he'd found the ball in time; `tip` is tipped in flight.
 * Then the auto-QB's whole pass game per kind, and with the CPU's pick (AUTO).
 */
const THROW_ROUTES: [RouteName, number][] = [
  ['slant', 1.6], ['in', 3.1], ['quickOut', 1.9], ['curl', 2.7], ['corner', 2.8], ['go', 2.1], ['drag', 1.5], ['flat', 1.2],
];

function throwRows(pass: PlayDef[], rng: Rng): string[] {
  const rows: string[] = [];
  const calls = DEF_CALLS.filter((c) => !c.situational);
  const byCov = { man: calls.filter((c) => c.coverage === 'man'), zone: calls.filter((c) => c.coverage === 'zone') };
  for (const [route, brk] of THROW_ROUTES) {
    const plays = LEGACY.filter((pd) => {
      if (pd.kind === 'run') return false;
      const r = resolvePlay(pd, 26.6, false).routes;
      return Object.entries(r).some(([slot, rn]) => rn === route && slot !== 'RB' && slot !== 'FB');
    });
    if (!plays.length) continue;
    for (const early of [false, true]) {
      for (const kind of THROW_KINDS) {
        for (const cov of ['man', 'zone'] as const) {
          const s = { att: 0, comp: 0, int: 0, tip: 0, ready: 0, tries: 0, yds: 0 };
          for (let i = 0; i < THROW_REPS; i++) {
            const play = newPlay(plays[i % plays.length], byCov[cov][i % byCov[cov].length], rng);
            play.snap();
            const tgt = play.off.find((o) => o.routeName === route && o.role !== 'RB' && !o.isBlocker);
            if (!tgt) continue;
            const keep = tgt.cutKeep.slice(0, tgt.settle ? -1 : undefined);
            const sharpest = Math.min(...keep);
            const bi = keep.length && sharpest < 0.97 ? keep.indexOf(sharpest) : -1;
            let brokeAt = Infinity;
            let thrown = false;
            for (let t = 0; t < 15 && play.phase !== 'over'; t += STEP) {
              if (bi >= 0 && brokeAt === Infinity && tgt.routeIdx > bi) brokeAt = play.time;
              const after = early ? 0 : ROUTE_THROW_AFTER;
              const due = bi >= 0 ? play.time >= brokeAt + after : play.time - play.snapTime >= brk * (early ? 0.6 : 1) + after;
              if (!thrown && play.phase === 'live' && due) {
                // Led along the leg he's on now (not his velocity, which lags a break), or to the spot he settles at.
                const n = tgt.route.length;
                const next = tgt.routeIdx < n ? tgt.route[tgt.routeIdx] : null;
                const dir = next ? norm(sub(next, tgt.pos)) : tgt.routeDir ?? { x: 0, y: 0 };
                // A settle route is thrown to his spot; the rest are led by the ball's flight time.
                const aim = tgt.settle ? tgt.route[n - 1] : play.cpuAim(tgt, kind, dir, Math.max(len(tgt.vel), 6)).aim;
                play.throwBall({ x: Math.min(aim.x, 119), y: clamp(aim.y, 1.5, FIELD_W - 1.5) }, kind);
                thrown = true;
              }
              const before = play.phase;
              play.update(STEP, fakeInput, cam);
              if (before === 'air' && play.phase !== 'air' && !play.passTipped) {
                s.tries++;
                if (play.catchReady >= 0.95) s.ready++;
              }
            }
            const o = play.outcome;
            if (!o || !thrown) continue;
            s.att++;
            if (play.passTipped) s.tip++;
            if (o.type === 'int' || o.type === 'pick6') s.int++;
            else s.yds += o.spot - LOS;
            if (['tackle', 'oob', 'td'].includes(o.type)) s.comp++;
          }
          const n = Math.max(1, s.att);
          rows.push(
            `THROW ${route.padEnd(9)} ${(early ? 'EARLY' : 'ON TIME').padEnd(7)} ${kind.toUpperCase().padEnd(6)} ${cov.padEnd(4)} | att ${String(s.att).padStart(3)} ` +
              `comp ${((s.comp / n) * 100).toFixed(0).padStart(3)}% int ${((s.int / n) * 100).toFixed(1).padStart(4)}% tip ${((s.tip / n) * 100).toFixed(1).padStart(4)}% ` +
              `ready ${((s.ready / Math.max(1, s.tries)) * 100).toFixed(0).padStart(3)}% ypt ${(s.yds / n).toFixed(1)}`,
          );
        }
      }
    }
  }
  rows.push('');
  for (const kind of [...THROW_KINDS, 'auto'] as const) {
    for (const hold of [1.2, 2.2]) {
      rows.push(`THROW ALL ${kind.toUpperCase().padEnd(6)} hold ${hold}s | ${passLine(pass, calls[0], hold, REPS, rng, undefined, kind)} (vs ${calls[0].name})`);
      rows.push(`THROW ALL ${kind.toUpperCase().padEnd(6)} hold ${hold}s | ${passLine(pass, byCov.zone[1] ?? byCov.zone[0], hold, REPS, rng, undefined, kind)} (vs ${(byCov.zone[1] ?? byCov.zone[0]).name})`);
    }
  }
  return rows;
}
const THROW_REPS = 150;

function runRows(plays: PlayDef[], rng: Rng): string[] {
  const rows: string[] = [];
  const all: number[] = [];
  for (const playDef of plays) {
    for (const call of CORE_CALLS) {
      const s = { fum: 0, td: 0, none: 0, keep: 0, keepY: 0, contact: 0, list: [] as number[] };
      for (let i = 0; i < RUN_REPS; i++) {
        const { play, o, ran, yds, contact } = runRep(playDef, call, rng);
        if (!o) continue;
        if (!ran) {
          s.none++;
          continue;
        }
        if (play.kept) {
          s.keep++;
          s.keepY += yds;
        }
        s.list.push(yds);
        s.contact += contact;
        if (o.type === 'fumble') s.fum++;
        if (o.type === 'td') s.td++;
      }
      all.push(...s.list);
      rows.push(
        `RUN  ${playDef.name.padEnd(13)} ${call.name.padEnd(15)} | ${runLine(s.list)} contact ${(s.contact / Math.max(1, s.list.length)).toFixed(1)} ` +
          `fum ${s.fum} td ${s.td}${s.none ? ` no-handoff ${s.none}` : ''}` +
          `${s.keep ? ` keep ${s.keep} (${(s.keepY / s.keep).toFixed(1)} ypc)` : ''}`,
      );
    }
  }
  rows.push(`RUN  ALL | ${runLine(all)}`);
  return rows;
}

/** YPC, median, stuffs (0 or less), opportunity rate (4+) and explosive runs (10+). */
function runLine(list: number[]): string {
  const n = Math.max(1, list.length);
  const pct = (k: number) => `${((k / n) * 100).toFixed(0)}%`;
  const sum = list.reduce((a, b) => a + b, 0);
  return (
    `ypc ${(sum / n).toFixed(1)} median ${median(list).toFixed(1)} stuff ${pct(list.filter((y) => y <= 0).length)} ` +
    `4+ ${pct(list.filter((y) => y >= 4).length)} 10+ ${pct(list.filter((y) => y >= 10).length)}`
  );
}

/** The core runs (and the harness's core calls) that the TALENT GAP rows measure. */
const CORE_RUNS = ['inside-zone', 'outside-zone', 'power', 'toss', 'zone-read'];
const GAP_REPS = 24;

/**
 * TALENT GAP: the core runs as the defense gets better or worse than the offense (reference rosters,
 * offense 70; level alone doesn't move the run game, the gap does), then real generated rosters.
 * Targets in TARGETS.md (run game vs. talent gap).
 */
function gapRows(rng: Rng): string[] {
  const plays = CORE_RUNS.map((id) => PLAYBOOK.find((p) => p.id === id)!);
  const cell = (m: H.Matchup) => {
    const list: number[] = [];
    let contact = 0;
    for (const call of CORE_CALLS) {
      for (const playDef of plays) {
        for (let i = 0; i < GAP_REPS; i++) {
          const r = H.runRep(m, playDef, call, rng);
          if (!r.o || !r.ran) continue;
          list.push(r.yds);
          contact += r.contact;
        }
      }
    }
    return `${runLine(list)} contact ${(contact / Math.max(1, list.length)).toFixed(1)}`;
  };
  const rows: string[] = [];
  for (const gap of [-20, -10, -5, 0, 5, 10, 20]) {
    const label = `off 70 def ${70 + gap} (${gap > 0 ? '+' : ''}${gap})`;
    rows.push(`GAP  ${label.padEnd(26)} | ${cell(H.referenceMatchup(70, 70 + gap))}`);
  }
  const real = (o: string, d: string) => {
    const off = teamById(o);
    const def = teamById(d);
    return { off, def, offR: rosterFor(off), defR: rosterFor(def) };
  };
  for (const [o, d] of [['northernillinois', 'kentstate'], ['kentstate', 'northernillinois'], ['georgia', 'alabama'], ['georgia', 'kentstate'], ['northernillinois', 'georgia']]) {
    const m = real(o, d);
    const label = `${m.off.abbr} ${teamRatings(buildSquad(m.off)).off} v ${m.def.abbr} ${teamRatings(buildSquad(m.def)).def}`;
    rows.push(`GAP  ${label.padEnd(26)} | ${cell(m)}`);
  }
  return rows;
}

/** Third and 1: how often each short-yardage run (`short`) gets the yard. */
function shortRows(plays: PlayDef[], rng: Rng): string[] {
  const rows: string[] = [];
  for (const playDef of plays) {
    const conv = CORE_CALLS.map((call) => {
      let n = 0;
      let made = 0;
      for (let i = 0; i < RUN_REPS; i++) {
        const r = runRep(playDef, call, rng);
        if (!r.o || !r.ran) continue;
        n++;
        if (r.yds >= 1) made++;
      }
      return `${call.name.trim()} ${((made / Math.max(1, n)) * 100).toFixed(0)}%`;
    });
    rows.push(`SHORT ${playDef.name.padEnd(12)} 3rd & 1 | ${conv.join('  ')}`);
  }
  return rows;
}

/**
 * Each style book as a whole: its passes at a normal hold and its runs, against the core calls. Each book
 * has its own stream (from its style's id), so adding or changing one book never moves another's rows.
 */
function bookRows(): string[] {
  const rows: string[] = [];
  for (const st of OFF_STYLES) {
    const rng = mulberry32(hashString(`book:${st}`));
    const book = styleBook(st);
    const pass = book.filter((p) => p.kind === 'pass' || (p.kind === 'pa' && p.block === 'pass'));
    const runs = book.filter((p) => p.kind === 'run' && !p.short);
    const tag = `BOOK ${STYLES[st].name.padEnd(13)}`;
    for (const call of CORE_CALLS) {
      rows.push(`${tag} ${call.name.padEnd(15)} pass 2.2s | ${passLine(pass, call, 2.2, REPS, rng)}`);
      const list: number[] = [];
      for (const p of runs) for (let i = 0; i < RUN_REPS; i++) {
        const r = runRep(p, call, rng);
        if (r.o && r.ran) list.push(r.yds);
      }
      rows.push(`${tag} ${call.name.padEnd(15)} run       | ${runLine(list)}`);
    }
  }
  return rows;
}

/**
 * The whole defensive playbook, one block per call: the pass book at a quick and a normal hold, the
 * PA book, every run, and the short-yardage runs on 3rd and 1. The core rows above stay on the
 * original three calls so they compare against the baseline.
 */
function defenseRows(pass: PlayDef[], pa: PlayDef[], runs: PlayDef[], rng: Rng): string[] {
  const rows: string[] = [];
  const short = LEGACY.filter((p) => p.short);
  for (const call of DEF_CALLS) {
    const tag = `DEF  ${call.name.padEnd(15)}`;
    rows.push(`${tag} pass 1.2s | ${passLine(pass, call, 1.2, REPS, rng)}`);
    rows.push(`${tag} pass 2.2s | ${passLine(pass, call, 2.2, REPS, rng)}`);
    rows.push(`${tag} PA   2.2s | ${passLine(pa, call, 2.2, REPS, rng)}`);
    const all: number[] = [];
    for (let i = 0; i < RUN_REPS * 4; i++) {
      const r = runRep(runs[i % runs.length], call, rng);
      if (r.o && r.ran) all.push(r.yds);
    }
    rows.push(`${tag} runs      | ${runLine(all)}`);
    const conv = short.map((p) => {
      const ys: number[] = [];
      for (let i = 0; i < RUN_REPS / 2; i++) {
        const r = runRep(p, call, rng);
        if (r.o && r.ran) ys.push(r.yds);
      }
      const made = ys.filter((y) => y >= 1).length;
      return `${p.name} ${((made / Math.max(1, ys.length)) * 100).toFixed(0)}% ${(ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length)).toFixed(1)}y`;
    });
    rows.push(`${tag} short     | ${conv.join('  ')}`);
  }
  return rows;
}

/**
 * What a disguise costs the defense: each call played straight, then in each of its disguises
 * (data/defenses.ts), from the same seed. The pass book at a quick and a normal hold, and every run.
 */
function disguiseRows(pass: PlayDef[], runs: PlayDef[]): string[] {
  const rows: string[] = [];
  for (const call of DEF_CALLS) {
    if (!call.disguises?.length) continue;
    for (const dz of [null, ...call.disguises]) {
      const tag = `DISG ${call.name.padEnd(15)} ${(dz ? `as ${disguiseName(dz)}` : 'straight').padEnd(24)}`;
      const x = { disguise: dz };
      rows.push(`${tag} pass 1.2s | ${passLine(pass, call, 1.2, REPS, mulberry32(29), x)}`);
      rows.push(`${tag} pass 2.2s | ${passLine(pass, call, 2.2, REPS, mulberry32(31), x)}`);
      const rng = mulberry32(37);
      const all: number[] = [];
      for (let i = 0; i < RUN_REPS * 2; i++) {
        const r = runRep(runs[i % runs.length], call, rng, LOS, x);
        if (r.o && r.ran) all.push(r.yds);
      }
      rows.push(`${tag} runs      | ${runLine(all)}`);
    }
  }
  return rows;
}

// ---------------------------------------------------------------- special teams

const KREPS = 200;
const OWN = (yd: number) => 10 + yd;
const fieldLbl = (x: number) => (x - 10 <= 50 ? `own ${x - 10}` : `opp ${110 - x}`);

/** Punts and kickoffs, every call kicked by the CPU kicker (game/cpuKicker.ts) against a return look; the full grid is `npm run kicks`. */
function cpuKickRows(rng: Rng): string[] {
  const rows: string[] = [];
  const kick = { team: M.off, roster: M.offR };
  const recv = { team: M.def, roster: M.defR };
  const cases: [string, number][] = [
    ['punt', OWN(30)], ['directional', OWN(30)], ['rugby', OWN(30)], ['line-drive', OWN(30)], ['pooch', OWN(60)], ['coffin', OWN(60)],
    ['ko-deep', 45], ['ko-corner', 45], ['ko-squib', 45], ['ko-sky', 45], ['ko-onside', 45],
  ];
  for (const [id, los] of cases) {
    const kd = kickDef(id);
    const s = { n: 0, start: 0, starts: 0, tb: 0, fc: 0, ret: 0, retY: 0, blk: 0, i20: 0, td: 0, oob: 0, keep: 0, gross: 0 };
    for (let i = 0; i < KREPS; i++) {
      const run = new KickRun(kick, recv, kd, los, rng, { wind: newWind(rng) });
      run.finishPlay();
      const k = run.finish();
      const o = k.outcome;
      s.n++;
      if (o.result === 'blocked') s.blk++;
      if (k.recvTd) s.td++;
      if (k.kickStart !== null) s.keep++;
      if (o.result === 'touchback') s.tb++;
      if (o.result === 'fairCatch') s.fc++;
      if (o.result === 'oob') s.oob++;
      if (o.result === 'returned' || o.result === 'returnTd') {
        s.ret++;
        s.retY += k.ret;
      }
      const caught = run.kp.returnFrom();
      s.gross += (caught !== null && (o.result === 'returned' || o.result === 'returnTd') ? caught : Math.min(110, o.spot)) - los;
      if (k.recvStart !== null) {
        s.start += k.recvStart;
        s.starts++;
        if (k.recvStart <= 20) s.i20++;
      }
    }
    const pct = (k: number) => `${((k / s.n) * 100).toFixed(0)}%`;
    const unit = kd.unit === 'punt' ? 'PUNT' : 'KO  ';
    const at = kd.unit === 'punt' ? ` from ${fieldLbl(los)}` : '';
    rows.push(
      `${unit} ${kd.name.padEnd(14)}${at.padEnd(12)} | their start ${(s.start / Math.max(1, s.starts)).toFixed(1)}` +
        (kd.unit === 'punt' ? ` gross ${(s.gross / s.n).toFixed(1)} in20 ${pct(s.i20)}` : '') +
        ` tb ${pct(s.tb)} fc ${pct(s.fc)} oob ${pct(s.oob)} ret ${pct(s.ret)} (${(s.retY / Math.max(1, s.ret)).toFixed(1)} avg) blk ${s.blk} td ${s.td} kept ${s.keep}`,
    );
  }
  return rows;
}

function fgRows(rng: Rng): string[] {
  const rows: string[] = [];
  const kd = kickDef('fg');
  for (const windy of [false, true]) {
    const bands: string[] = [];
    for (const [lo, hi] of [[20, 29], [30, 39], [40, 49], [50, 59]]) {
      let made = 0;
      let blk = 0;
      for (let i = 0; i < KREPS; i++) {
        const yds = lo + Math.floor(rng() * (hi - lo + 1));
        const los = 110 - (yds - 17);
        const power = clamp(0.62 + (yds - 20) * 0.011, 0.62, 1);
        const { o } = runKick(kd, los, () => ({ power, dir: { x: 1, y: 0 }, loft: 38 }), windy ? newWind(rng) : CALM, rng);
        if (o?.result === 'fgGood') made++;
        if (o?.result === 'blocked') blk++;
      }
      bands.push(`${lo}-${hi}: ${((made / KREPS) * 100).toFixed(0)}%${blk ? ` (${blk} blk)` : ''}`);
    }
    rows.push(`FG   ${windy ? 'wind' : 'calm'} straight aim | ${bands.join('  ')}`);
  }
  return rows;
}

/**
 * `BAL_ONLY=a,b` limits the per-play rows (RUN, SHORT, PLAY) to plays whose id or kind is listed,
 * for checking one family at a time. The aggregate PASS / PA rows always use the whole book.
 */
/**
 * The pocket (docs/PROTECTION.md): dropbacks the QB never throws, against each core call, Fire Zone and
 * Bear, then each line game against 2 Man Under. Its shape at 2.5 s (yards behind the LOS: the tackles,
 * the interior, the cup between them, the QB; the edge rushers' angle around the QB, 90 = level with
 * him), how often he steps up, the first pressure (a free
 * defender within `PRESSURE_RANGE`) and who brought it, sacks by 3.2 s, and the tackles' win rate at 2.5 s
 * (ESPN's pass block win: still on his man).
 */
function pocketRows(pass: PlayDef[], rng: Rng): string[] {
  const plays = pass.filter((p) => !p.screen);
  const rows = CORE_CALLS.concat(DEF_CALLS.filter((c) => c.id === 'fire-zone' || c.id === 'bear')).map((call) => `POCKET ${call.name.padEnd(15)} | ${pocketLine(plays, call, rng)}`);
  // Line games (stunts) against 2 Man Under, each side; ZONE / MAN = how the line blocked the stunt's side.
  rows.push('');
  for (const kind of ['TE', 'ET', 'TT'] as const) {
    for (const side of [-1, 1] as const) rows.push(`STUNT ${kind} ${side > 0 ? '+' : '-'}${''.padEnd(12)} | ${pocketLine(plays, CORE_CALLS[0], rng, { kind, side })}`);
  }
  return rows;
}

/**
 * EXTEND (docs/PASSING.md, "Off schedule"): the same dropbacks thrown on time, held in the pocket, escaping it
 * early (at 0.8 s) and throwing on the move to the routes, and rolled out of it (at 2.0 s) and thrown late, with the receivers' off-schedule work and the coverage's plaster on
 * (ON) and off (OFF). The film room's reading QB throws (`H.extendRep`). yd/db counts sacks and picks: what the
 * dropback was worth. The guardrail: no late row beats the on-time one (FLAG).
 */
function extendRows(pass: PlayDef[], rng: Rng): string[] {
  const plays = pass.filter((p) => !p.screen);
  const calls = CORE_CALLS.concat(DEF_CALLS.filter((c) => c.id === 'c3' || c.id === 'c2' || c.id === 'c1-robber'));
  const configs: { label: string; rollAt: number | null; throwAt: number }[] = [
    { label: 'pocket 2.2s', rollAt: null, throwAt: 2.2 },
    { label: 'pocket 3.5s', rollAt: null, throwAt: 3.5 },
    { label: 'pocket 4.5s', rollAt: null, throwAt: 4.5 },
    { label: 'escape 1.8s', rollAt: 0.8, throwAt: 1.8 },
    { label: 'escape 2.6s', rollAt: 0.8, throwAt: 2.6 },
    { label: 'roll   3.5s', rollAt: 2.0, throwAt: 3.5 },
    { label: 'roll   4.5s', rollAt: 2.0, throwAt: 4.5 },
    { label: 'roll   5.5s', rollAt: 2.0, throwAt: 5.5 },
  ];
  const n = REPS * 3;
  const rows = ['EXTEND (reading QB; legacy dropbacks vs ' + calls.map((c) => c.id).join(', ') + '; ON = off-schedule receivers + plaster, OFF = ablated)'];
  const ydb: Record<string, number> = {};
  for (const on of [true, false]) {
    for (const cfg of configs) {
      const s = { n: 0, comp: 0, int: 0, sack: 0, yards: 0, sep: 0 };
      for (let i = 0; i < n; i++) {
        const play = H.extendRep(M, plays[i % plays.length], calls[i % calls.length], rng, { rollAt: cfg.rollAt, throwAt: cfg.throwAt, side: i % 2 ? 1 : -1, ablate: on ? undefined : { freelance: true } });
        const o = play.outcome;
        if (!o) continue;
        s.n++;
        if (o.type === 'sack') s.sack++;
        if (o.type === 'int' || o.type === 'pick6') {
          s.int++;
          s.yards -= 20; // a pick is worth about a 20-yard loss
          continue;
        }
        if (play.thrown && ['tackle', 'oob', 'td'].includes(o.type)) s.comp++;
        s.yards += o.spot - LOS;
      }
      const att = Math.max(1, s.n - s.sack);
      const pct = (k: number, d: number) => `${((k / Math.max(1, d)) * 100).toFixed(0)}%`.padStart(4);
      ydb[`${on}|${cfg.label}`] = s.yards / Math.max(1, s.n);
      rows.push(`EXTEND ${on ? 'ON ' : 'OFF'} ${cfg.label} | comp ${pct(s.comp, att)} int ${((s.int / att) * 100).toFixed(1).padStart(4)}% sack ${pct(s.sack, s.n)} | yd/db ${(s.yards / Math.max(1, s.n)).toFixed(1).padStart(5)}`);
    }
  }
  const onTime = ydb['true|pocket 2.2s'];
  for (const cfg of configs.slice(1)) {
    const v = ydb[`true|${cfg.label}`];
    if (v <= onTime) continue;
    const off = ydb[`false|${cfg.label}`];
    rows.push(
      cfg.label.startsWith('escape')
        ? `FLAG EXTEND ${cfg.label}: ${v.toFixed(1)} yd/db beats the on-time throw (${onTime.toFixed(1)}): leaving the pocket early outruns the rush (OFF ${off.toFixed(1)})`
        : `FLAG EXTEND ${cfg.label}: ${v.toFixed(1)} yd/db beats the on-time throw (${onTime.toFixed(1)}): holding it is the meta`,
    );
  }
  return rows;
}

/** One POCKET or STUNT row: `REPS` dropbacks the QB never throws (`H.pocketRep`). */
function pocketLine(plays: PlayDef[], call: DefCall, rng: Rng, game?: { kind: GameKind; side: 1 | -1 }): string {
  const pct = (k: number, n: number) => `${((k / Math.max(1, n)) * 100).toFixed(0)}%`;
  const s = { n: 0, t: 0, il: 0, qb: 0, edges: [] as number[], held: 0, blocks: 0, climb: 0, pr: [] as number[], by: { edge: 0, interior: 0, other: 0 }, sack: 0 };
  const prot = { zone: [0, 0], man: [0, 0] };
  for (let i = 0; i < REPS; i++) {
    const r = H.pocketRep(M, plays[i % plays.length], call, rng, 2.5, 5, game ? { tags: { game } } : undefined);
    if (!Number.isNaN(r.shape.qb)) {
      s.n++;
      s.t += r.shape.tackles;
      s.il += r.shape.interior;
      s.qb += r.shape.qb;
      s.edges.push(...r.shape.edges);
      s.held += r.shape.held;
      s.blocks += r.shape.blocks;
    }
    if (r.play.climbed) s.climb++;
    if (r.pressure) {
      s.pr.push(r.pressure.t);
      s.by[r.pressure.by]++;
    }
    const sacked = r.sack !== null && r.sack < 3.2;
    if (sacked) s.sack++;
    if (game) {
      const ol = r.play.off.filter((o) => o.role === 'OL' && o.pro && (o.start.y - r.play.ballY) * game.side > 0.5);
      const k = ol.every((o) => o.pro!.zone) ? 'zone' : 'man';
      prot[k][0]++;
      if (sacked) prot[k][1]++;
    }
  }
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const n = Math.max(1, s.n);
  return (
    `2.5s: T ${(s.t / n).toFixed(1)} IL ${(s.il / n).toFixed(1)} cup ${((s.t - s.il) / n).toFixed(1)} QB ${(s.qb / n).toFixed(1)} ` +
    `edge ${avg(s.edges).toFixed(0)}deg (${pct(s.edges.filter((a) => a >= RUSH.pastAngle).length, s.edges.length)} past) tackles win ${pct(s.held, s.blocks)} | climb ${pct(s.climb, REPS)} | ` +
    `pressure ${pct(s.pr.filter((t) => t < 2.5).length, REPS)} <2.5s ${pct(s.pr.length, REPS)} all, avg ${avg(s.pr).toFixed(2)}s ` +
    `(edge ${pct(s.by.edge, s.pr.length)} int ${pct(s.by.interior, s.pr.length)} other ${pct(s.by.other, s.pr.length)}) | sack <3.2s ${pct(s.sack, REPS)}` +
    (game ? ` | ZONE ${prot.zone[0]} sack ${pct(prot.zone[1], prot.zone[0])}, MAN ${prot.man[0]} sack ${pct(prot.man[1], prot.man[0])}` : '')
  );
}

const only = process.env.BAL_ONLY?.split(',').map((s) => s.trim()).filter(Boolean);
const picked = (p: PlayDef) => !only || only.includes(p.id) || only.includes(p.kind);

// Run with `npm run balance`; results go to balance.txt.
it.runIf(process.env.npm_lifecycle_event === 'balance')('balance report', () => {
  const rng = mulberry32(42);
  // The aggregate rows run over the legacy 62, so new plays don't move the baseline (docs/PLAYBOOKS.md);
  // the new plays get per-play rows of their own below, and each style book a BOOK block.
  const pass = LEGACY.filter((p) => p.kind === 'pass');
  const pa = LEGACY.filter((p) => p.kind === 'pa' && p.block === 'pass');
  // RPOs ride along as runs: the auto-QB always gives, so their rows measure the run half only.
  const runs = LEGACY.filter((p) => (p.kind === 'run' || p.read === 'rpo') && picked(p));
  const added = PLAYBOOK.slice(LEGACY.length);
  // Runs get their own RNG, so a change to the pass game doesn't shift the run rows.
  const rows = [...passRows('PASS', pass, rng), '', ...passRows('PA  ', pa, rng), '', ...runRows(runs, mulberry32(43))];
  // Kicks use their own RNG so they don't shift the scrimmage rows.
  const krng = mulberry32(7);
  rows.push('', ...cpuKickRows(krng), '', ...fgRows(krng));
  // Per-play rows also get their own RNG, after everything else.
  rows.push('', ...perPlayRows([...pass, ...pa].filter(picked), mulberry32(11)));
  rows.push('', ...shortRows(LEGACY.filter((p) => p.short && picked(p)), mulberry32(13)));
  // The new plays, on streams of their own after the legacy rows.
  const addedPass = added.filter((p) => (p.kind === 'pass' || (p.kind === 'pa' && p.block === 'pass')) && picked(p));
  const addedRuns = added.filter((p) => (p.kind === 'run' || p.read === 'rpo') && picked(p));
  if (addedPass.length) rows.push('', ...perPlayRows(addedPass, mulberry32(53)));
  if (addedRuns.length) rows.push('', ...runRows(addedRuns, mulberry32(59)));
  if (added.some((p) => p.short && picked(p))) rows.push('', ...shortRows(added.filter((p) => p.short && picked(p)), mulberry32(61)));
  if (!only || only.includes('book')) rows.push('', ...bookRows());
  if (!only || only.includes('runfit')) rows.push('', ...runfitReport());
  if (!only || only.includes('gap')) rows.push('', ...gapRows(mulberry32(23)));
  if (!only || only.includes('route')) rows.push('', ...routeRows(mulberry32(17)));
  if (!only || only.includes('defense')) rows.push('', ...defenseRows(pass, pa, runs, mulberry32(19)));
  if (!only || only.includes('adaptive')) rows.push('', ...adaptiveRows());
  if (!only || only.includes('disguise')) rows.push('', ...disguiseRows(pass, runs));
  if (!only || only.includes('throw')) rows.push('', ...throwRows(pass, mulberry32(37)));
  if (!only || only.includes('pocket')) rows.push('', ...pocketRows(pass, mulberry32(47)));
  if (!only || only.includes('extend')) rows.push('', ...extendRows(pass, mulberry32(71)));
  writeFileSync(process.env.BAL_OUT ?? 'balance.txt', rows.join('\n'));
}, 1_200_000);
