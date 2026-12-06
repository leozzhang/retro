/**
 * Off schedule (docs/PASSING.md, "Off schedule"): receivers working open once the play breaks down, and the
 * coverage's answer.
 *
 * A receiver hands his route over to `freelance` when one of these fires (in this order):
 * - `drill`, the scramble drill: the QB is out of the pocket (not on a designed rollout, unless he's held it
 *   past `PLASTER.after` there), still behind the line with the ball. Leaving the pocket to escape the rush
 *   isn't a broken play: a man still on his route runs it (the QB is throwing to it on the move) and breaks
 *   off only once the QB has been out `breakOff` s; a man whose route is done gives him `wait` s out there,
 *   and `settleBeat` s at the end of the route, first (both less with `rte`). Short goes deep (to `climbTo`), deep comes back (past `deepDepth`, to `backTo`), the backside
 *   works across toward the QB's side by `cross`, everyone drifts with the QB (`follow` s of his run across),
 *   a man behind the line stays the outlet at `outlet`.
 * - `end`: at the back of the end zone (`endBack`) still heading deeper, he works along the end line.
 * - `late`: his route ends on a spot (a hitch, a curl, a stick) and the ball hasn't come `hold` s after he got
 *   there: he slides along the line at most `slide` yd, at `slideSpeed` (under `SET_MAX_SPEED`, so he stays set
 *   to catch), at most `maxMoves` times. Straight routes that carry on (`routeDir`) keep running.
 *
 * The spot (`findVoid`): candidates around the rule's anchor (`ring`), scored by how open each is when he gets
 * there against defenders closing at `close` of their speed, a clear lane from the QB (`lane`, capped), spacing
 * from his teammates (`spacing`), and the trip (`travel`). He looks again every `scan` s and moves only for a spot
 * `margin` better. A worse route runner misjudges them by up to `noise` yd × (1 - rte/100): a deterministic hash,
 * not the play's rng, so nothing else in the snap moves.
 *
 * What keeps it honest: he drifts (`speed` of his top speed, no burst, no plant), so a man defender's lag
 * costs little; and once the play is extended, the coverage plasters (`PLASTER`): a man defender's lag
 * × `manLag`, underneath zones match `area` × wider and carry `leash` × farther, each `react` after it (less
 * with `prc`). The QB on the move already throws worse (sim/passing.ts `aimLag`) and the rush keeps coming.
 */
import { FIELD_W } from '../engine/constants';
import { clamp, dist, hashString, lerp, sub, type Vec } from '../engine/math';
import type { Play } from '../game/playState';
import { isEligible, maxSpeed, seek, type Player } from './player';

export const FREELANCE = {
  /** Late in the pocket: s after he settles before he works (rte 0 → 100). */
  hold: [1.0, 0.6] as [number, number],
  slide: 4,
  slideSpeed: 2.8,
  maxMoves: 2,
  /** He's only settled on a spot this far past the line (screens and flats behind it are left alone). */
  lateDepth: 2,
  /** The scramble drill: s the QB is out before a man whose route is done works it, and before one still on his route breaks it off (rte 0 → 100). */
  wait: [0.9, 0.55] as [number, number],
  breakOff: [2.1, 1.7] as [number, number],
  /** ... and a man whose route just ended sits on it this long first. */
  settleBeat: 0.4,
  speed: 0.75,
  shortDepth: 6,
  climbTo: 11,
  deepDepth: 16,
  backTo: 14,
  cross: 9,
  follow: 0.8,
  /** At his spot in the drill he doesn't stop: he keeps working across with the QB at `drift` of top speed. */
  drift: 0.45,
  outlet: 3,
  /** The end line: work along this x (the end line is 120). */
  endBack: 117.5,
  endSpeed: 0.6,
  /** How hard he pulls up short of the end line (yd/s²): the rule fires once he can only just stop by `endBack`. */
  endBrake: 12,
  /** Picking a spot. */
  scan: [0.9, 0.55] as [number, number],
  ring: 3.5,
  close: 0.5,
  openCap: 8,
  lane: 0.5,
  laneCap: 4,
  spacing: 5,
  travel: 0.15,
  margin: 1,
  noise: 2.5,
  sideline: 2.5,
};

/** `outWait`: the play counts as extended `outWait` s after the QB gets out of the pocket (or `after` s in it). */
export const PLASTER = { after: 3.5, outWait: 0.8, react: { base: 0.2, slow: 0.4 }, manLag: 0.6, area: 1.6, leash: 2 };

export type FreeMode = 'drill' | 'end' | 'late';

/** A receiver working open (`Player.free`): the rule, the spot he's going to, its origin (where he settled), when he last looked, and his moves. */
export interface Free {
  mode: FreeMode;
  spot: Vec;
  origin: Vec;
  at: number;
  moves: number;
}

const byRte = (pair: [number, number], p: Player) => lerp(pair[0], pair[1], clamp(p.r.rte / 100, 0, 1));

/** -1..1, the same for the same inputs: a misjudgment that doesn't touch the play's rng. */
function hashNoise(a: number, b: number, c: number): number {
  const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/** The QB still has it behind the line, nothing thrown: off-schedule play is on the table. */
export function qbHolding(play: Play): boolean {
  return play.phase === 'live' && play.carrier === play.qb && !play.thrown && !play.scramble && !play.qb.down;
}

/** Defender `d` has seen the play go long and plays the plaster (null: not extended, or not yet for him). */
export function plastered(play: Play, d: Player): boolean {
  const at = play.extendedAt;
  if (at === null || play.noPlaster || !qbHolding(play)) return false;
  return play.time >= at + PLASTER.react.base + (1 - d.r.prc / 100) * PLASTER.react.slow;
}

/** Which rule has him now, if any. */
function modeFor(play: Play, p: Player): FreeMode | null {
  const outAt = play.outAt;
  const done = p.routeIdx >= p.route.length;
  if (outAt !== null) {
    const out = play.time - outAt;
    // On his route, the QB's throwing to it on the move; once it's run (and he's sat on it a beat), he works the drill.
    if (done ? out >= byRte(FREELANCE.wait, p) && play.time >= p.routeDoneAt + FREELANCE.settleBeat : out >= byRte(FREELANCE.breakOff, p)) return 'drill';
  }
  const deeper = done ? !!p.routeDir && p.routeDir.x > 0.3 || p.settle : p.route[p.routeIdx].x > p.pos.x;
  // Out of room: he'd run past the end line before he could pull up (`endBrake`).
  const vx = Math.max(0, p.vel.x);
  if (p.pos.x + (vx * vx) / (2 * FREELANCE.endBrake) >= FREELANCE.endBack && deeper) return 'end';
  if (done && !p.routeDir && p.routeDoneAt !== Infinity && p.pos.x >= play.los + FREELANCE.lateDepth && play.time >= p.routeDoneAt + byRte(FREELANCE.hold, p)) {
    return 'late';
  }
  return null;
}

/** Which way the QB's going: his run across if he's moving, else the side he's out to. */
function qbSide(play: Play): number {
  const qb = play.qb;
  if (Math.abs(qb.vel.y) > 1.5) return Math.sign(qb.vel.y);
  return Math.sign(qb.pos.y - play.ballY) || 1;
}

/** The spots he'd consider, by his rule. */
function candidates(play: Play, p: Player, f: Free): Vec[] {
  const out: Vec[] = [];
  if (f.mode === 'drill') {
    const depth = p.pos.x - play.los;
    const s = qbSide(play);
    let ax: number;
    if (depth < 1) ax = play.los + FREELANCE.outlet;
    else if (depth < FREELANCE.shortDepth) ax = play.los + FREELANCE.climbTo;
    else if (depth > FREELANCE.deepDepth) ax = play.los + FREELANCE.backTo;
    else ax = p.pos.x;
    // The backside comes across to his side; the frontside stays on its landmark's line (up the sideline).
    const backside = (play.qb.pos.y - p.pos.y) * s > 0;
    const anchor = { x: ax, y: p.pos.y + (backside ? s * FREELANCE.cross : 0) + play.qb.vel.y * FREELANCE.follow };
    out.push(anchor);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      out.push({ x: anchor.x + Math.cos(a) * FREELANCE.ring, y: anchor.y + Math.sin(a) * FREELANCE.ring });
    }
    return out;
  }
  const n = 7;
  const x = f.mode === 'end' ? FREELANCE.endBack : f.origin.x;
  for (let k = 0; k < n; k++) {
    const dy = -FREELANCE.slide + (2 * FREELANCE.slide * k) / (n - 1);
    out.push({ x, y: f.origin.y + dy });
    if (f.mode === 'late') out.push({ x: x - 1, y: f.origin.y + dy });
  }
  return out;
}

/** How good `spot` is for him: open when he gets there, a lane from the QB, room from his teammates, a short trip. */
function spotScore(play: Play, p: Player, spot: Vec, speed: number, k: number): number {
  const t = dist(p.pos, spot) / Math.max(speed, 1);
  const qb = play.qb.pos;
  let open = Infinity;
  let lane = Infinity;
  const seg = sub(spot, qb);
  const segL2 = seg.x * seg.x + seg.y * seg.y || 1;
  for (const d of play.def) {
    if (d.down || d.engagedBy.length) continue;
    open = Math.min(open, dist(d.pos, spot) - maxSpeed(d) * FREELANCE.close * Math.max(0, t - 0.3));
    // Distance from the QB's line to the spot, for a defender between them.
    const u = ((d.pos.x - qb.x) * seg.x + (d.pos.y - qb.y) * seg.y) / segL2;
    if (u > 0.1 && u < 0.95) lane = Math.min(lane, dist(d.pos, { x: qb.x + seg.x * u, y: qb.y + seg.y * u }));
  }
  let crowd = 0;
  for (const o of play.off) {
    if (o === p || !isEligible(o) || o.isBlocker || o === play.qb) continue;
    const at = o.free ? o.free.spot : o.pos;
    crowd += Math.max(0, FREELANCE.spacing - dist(at, spot));
  }
  // Keyed on his slot, not `p.id` (a global counter): the same snap misjudges the same way every time it's played.
  const misjudge = hashNoise(hashString(p.slot) % 9973, k, Math.floor((play.time - play.snapTime) * 4)) * FREELANCE.noise * (1 - p.r.rte / 100);
  return (
    Math.min(open, FREELANCE.openCap) + FREELANCE.lane * Math.min(lane, FREELANCE.laneCap) - crowd - FREELANCE.travel * dist(p.pos, spot) + misjudge
  );
}

function inPlay(play: Play, s: Vec): boolean {
  return s.y >= FREELANCE.sideline && s.y <= FIELD_W - FREELANCE.sideline && s.x <= FREELANCE.endBack && s.x >= play.los + 1;
}

/** Look again: the best spot of his rule's, kept unless the new one is `margin` better. */
function look(play: Play, p: Player, f: Free, speed: number): void {
  let best: Vec | null = null;
  let bs = -Infinity;
  const cs = candidates(play, p, f);
  for (let k = 0; k < cs.length; k++) {
    const s = cs[k];
    if (!inPlay(play, s)) continue;
    const sc = spotScore(play, p, s, speed, k);
    if (sc > bs) {
      bs = sc;
      best = s;
    }
  }
  // His first look under a new rule takes its best spot outright (a drill doesn't start by standing still).
  const first = f.at === -Infinity;
  f.at = play.time;
  if (!best) return;
  const cur = !first && inPlay(play, f.spot) ? spotScore(play, p, f.spot, speed, -1) : -Infinity;
  if (bs > cur + FREELANCE.margin) {
    if (dist(best, f.spot) > 0.5 && f.mode === 'late') f.moves++;
    f.spot = best;
  }
}

function speedOf(p: Player, mode: FreeMode): number {
  if (mode === 'late') return FREELANCE.slideSpeed;
  return maxSpeed(p) * (mode === 'drill' ? FREELANCE.speed : FREELANCE.endSpeed);
}

/**
 * Off schedule: true when he's working open (and `p.want` is set), false to run his route. Called from
 * `runRoute` (sim/ai.ts) for pass routes.
 */
export function freelance(play: Play, p: Player): boolean {
  if (play.noFreelance || p.thenBlock || p.isBlocker) return false;
  // The ball's in the air: he carries on the way he was going (the QB led him along it, `cpuAim`) until he
  // finds it, rather than pulling up at his spot.
  if (p.free && play.phase === 'air') {
    p.want = p.vel;
    return true;
  }
  if (!qbHolding(play)) return false;
  const mode = modeFor(play, p);
  let f = p.free;
  if (!mode && !f) return false;
  if (mode && (!f || f.mode !== mode)) {
    // A drill outranks the rest; an end-line or late rule doesn't take over from the drill.
    if (!f || mode === 'drill' || f.mode === 'late') {
      f = p.free = { mode, spot: { ...p.pos }, origin: { ...p.pos }, at: -Infinity, moves: 0 };
      // His head's around to the QB from here (`eyesOf`).
      p.lookAt = Math.min(p.lookAt, play.time);
    }
  }
  f = f!;
  const speed = speedOf(p, f.mode);
  if (play.time >= f.at + byRte(FREELANCE.scan, p) && (f.mode !== 'late' || f.moves < FREELANCE.maxMoves)) look(play, p, f, speed);
  if (f.mode === 'drill' && dist(p.pos, f.spot) < 1.5) {
    // Never stand still on a scramble: keep working across with him, in bounds.
    const s = qbSide(play);
    const room = s > 0 ? FIELD_W - FREELANCE.sideline - p.pos.y : p.pos.y - FREELANCE.sideline;
    p.want = room > 1 ? { x: 0, y: s * maxSpeed(p) * FREELANCE.drift } : { x: maxSpeed(p) * FREELANCE.drift * 0.5, y: 0 };
  } else p.want = seek(p, f.spot, speed, f.mode === 'drill' ? 0.3 : 0.8);
  if (f.mode !== 'drill' || dist(p.pos, f.spot) < 1.5) p.facing = play.qb.pos.x < p.pos.x ? -1 : 1;
  return true;
}
