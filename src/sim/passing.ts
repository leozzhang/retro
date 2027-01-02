import { clamp, len, scale, sub, type Vec } from '../engine/math';
import type { Camera } from '../engine/camera';
import { FIELD_W } from '../engine/constants';
import type { Ratings } from '../data/ratings';
import { THROWS, type ThrowKind } from './ball';
import { templateValue } from '../data/athletes';

/** Screen-space multiplier: the target lands this many times the pull-back distance in front of the QB. */
export const AIM_GAIN = 2.6;
/** A QB moving this fast (yd/s) is fully on the move for throw error and aim lag: the jog he aims at (about 3.4). */
export const MOVE_FULL = 3.4;
export const MIN_DRAG_PX = 6;

export interface Aim {
  start: Vec;
  /** The aim's pull point: trails the mouse by the QB's aim feel (AIM_FEEL). */
  cur: Vec;
  /** The raw mouse, which `cur` chases. */
  mouse?: Vec;
  /** The user QB's hand sway (`aimSway`), view px, on top of `cur`: the line and the throw go where both put it. */
  sway?: Vec;
}

/** Where the pull-back line ends: the lagged point plus the hand's sway. */
export function aimPull(aim: Aim): Vec {
  return aim.sway ? { x: aim.cur.x + aim.sway.x, y: aim.cur.y + aim.sway.y } : aim.cur;
}

export function maxThrowDist(arm: number, kind: ThrowKind = 'touch'): number {
  return (42 + arm * 0.28) * THROWS[kind].range;
}

/**
 * Slingshot aiming: drag back from where you pressed; the target is projected the
 * opposite way from the QB, in screen space, so you aim at what you see.
 */
export function aimTarget(aim: Aim, qbPos: Vec, cam: Camera, arm: number, kind: ThrowKind = 'touch'): Vec {
  const qbScreen = cam.toScreen(qbPos.x, qbPos.y);
  const pull = sub(aim.start, aimPull(aim));
  const tgtScreen = { x: qbScreen.x + pull.x * AIM_GAIN, y: qbScreen.y + pull.y * AIM_GAIN };
  const w = cam.toWorld(tgtScreen.x, tgtScreen.y);
  let off = sub(w, qbPos);
  const max = maxThrowDist(arm, kind);
  const l = len(off);
  if (l > max) off = scale(off, max / l);
  return { x: qbPos.x + off.x, y: clamp(qbPos.y + off.y, -4, FIELD_W + 4) };
}

export type PasserRatings = Pick<Ratings, 'sac' | 'mac' | 'dac' | 'tup' | 'pac'>;

/** Accuracy blends short -> medium over 8-14 yd and medium -> deep over 20-28 yd. */
export const ACC_BANDS = { shortEnd: 8, medStart: 14, medEnd: 20, deepStart: 28 };

/** The QB's accuracy rating for a throw of `dist` yards. */
export function accuracyAt(dist: number, r: PasserRatings): number {
  const b = ACC_BANDS;
  if (dist <= b.shortEnd) return r.sac;
  if (dist < b.medStart) return r.sac + ((r.mac - r.sac) * (dist - b.shortEnd)) / (b.medStart - b.shortEnd);
  if (dist <= b.medEnd) return r.mac;
  if (dist < b.deepStart) return r.mac + ((r.dac - r.mac) * (dist - b.medEnd)) / (b.deepStart - b.medEnd);
  return r.dac;
}

/** Scales the pressure (`pac`) and on-the-run (`tup`) penalties: 1 at 80, 1.5 at 55, 0.7 at 95. */
export function composure(rating: number): number {
  return Math.max(0.4, 1 + (80 - rating) / 50);
}

/** The throw type's error multiplier at `dist` yards: `errShort` to 8 yd, blending to `errDeep` at 28. */
export function kindError(kind: ThrowKind, dist: number, acc = KIND_ACC.at): number {
  const k = THROWS[kind];
  const t = Math.min(1, Math.max(0, (dist - 8) / 20));
  const m = k.errShort + (k.errDeep - k.errShort) * t;
  // A bullet's extra error is the passer's: an accurate arm throws a rope almost as tight as touch.
  return kind === 'bullet' ? 1 + (m - 1) * clamp(1 + (KIND_ACC.at - acc) / KIND_ACC.per, KIND_ACC.min, KIND_ACC.max) : m;
}

/**
 * The bullet's extra error (`THROWS.bullet.errShort`/`errDeep` over 1) is as listed at `at` accuracy and
 * moves by 1 × itself every `per` points off it, held to `min`..`max` of itself.
 */
export const KIND_ACC = { at: 80, per: 15, min: 0.3, max: 2.2 };

/**
 * Standard deviation (yards) of throw error. `platform`: the user's throwing platform (`awkAt`, already
 * rated), costing `PLATFORM.errPer` of the error per unit; the CPU's throws leave it 0 and use `moving`.
 */
export function throwErrorSd(dist: number, r: PasserRatings, pressure: number, moving: number, kind: ThrowKind = 'touch', platform = 0): number {
  return (
    kindError(kind, dist, accuracyAt(dist, r)) *
    (0.25 + dist * 0.022) *
    (1.6 - accuracyAt(dist, r) / 100) *
    (1 + pressure * 1.2 * composure(r.pac) * THROWS[kind].pressure + moving * 0.6 * composure(r.tup) + platform * PLATFORM.errPer)
  );
}

/**
 * The throwing platform (docs/PASSING.md, "Throwing platform"), the user's aimed throws only: a bad throw
 * comes from feet and arm out of sync, not from moving. Moving into the throw is close to free; rolling
 * across the field and throwing downfield costs some, mostly by `tup`; moving away from the throw (a
 * backpedal, a fade, rolling one way and throwing back across the body) costs everyone, a flatter `tup` curve.
 * - `stepFree` (yd/s): slower than this costs nothing; full cost at `MOVE_FULL`
 * - `rollInto`, `rollPerp`: the on-the-run cost moving into the throw and square to it (× `composure(tup)`)
 * - `awayMax`: moving straight away from the throw (× `offComposure(tup)`, `offTup` of the tup gap)
 * - the base (`stepBase`): his feet catching up to the arm. It falls toward the platform's sync in
 *   `tauDown` s and recovers over `tauUp` s (`slow` to `fast` by `(tup + acc) / 2` from `lo` to `hi`);
 *   the throw costs at least `(1 - base) × baseWeight`
 * - `errPer`: throw error per unit (`throwErrorSd`); `lagPer`: aim lag, s per unit (`aimLag`)
 * - `zipLoss`: the arm lost per unit (slower, shorter: a fade-away lands short)
 * - hit as he throws: an unblocked defender within `hitRange` yd adds `hitAwk × composure(pac)` and
 *   costs `hitZip` more arm; the ball's a duck
 * - `cleanAt`: under this it's a clean release (the spiral's streak, the plant's puff, the crisp sound)
 * - `aimStep`, `aimRun`: his speed while aiming, of his top speed, walking and with SHIFT
 */
export const PLATFORM = {
  on: true,
  stepFree: 1.0,
  rollInto: 0.1, rollPerp: 0.45,
  awayMax: 1.0, offTup: 0.7,
  tauDown: 0.05, tauUp: { slow: 0.32, fast: 0.12, lo: 60, hi: 95 }, baseWeight: 0.8,
  errPer: 0.8, lagPer: 0.16,
  zipLoss: 0.18,
  hitRange: 1.3, hitAwk: 0.8, hitZip: 0.12,
  cleanAt: 0.12,
  aimStep: 0.28, aimRun: 0.75,
};

/** The off-platform cost's `tup` scale: `composure`'s gap cut to `PLATFORM.offTup`. */
export function offComposure(tup: number): number {
  return Math.max(0.6, 1 + ((80 - tup) / 50) * PLATFORM.offTup);
}

/**
 * How awkward a throw toward `dir` is with the QB moving at `vel`, rated (0 = set; about 1 = a full
 * backpedal). `c`: the cosine between his movement and the throw (1 into it, -1 away); `s`: his speed's share.
 */
export function awkAt(vel: Vec, dir: Vec, tup: number): { awk: number; c: number; s: number } {
  const f = PLATFORM;
  if (!f.on) return { awk: 0, c: 1, s: 0 };
  const sp = len(vel);
  const dl = len(dir);
  const c = sp < 0.01 || dl < 1e-6 ? 1 : (vel.x * dir.x + vel.y * dir.y) / (sp * dl);
  const s = clamp((sp - f.stepFree) / (MOVE_FULL - f.stepFree), 0, 1);
  const awk = c >= 0
    ? s * (f.rollPerp + (f.rollInto - f.rollPerp) * c) * composure(tup)
    : s * (f.rollPerp * composure(tup) * (1 + c) + f.awayMax * -c * offComposure(tup));
  return { awk, c, s };
}

/** One step of the base (0-1) toward `1 - awk`: quick to fall, back by his `tup` and `acc`. */
export function stepBase(base: number, awk: number, tup: number, acc: number, dt: number): number {
  const f = PLATFORM;
  const sync = 1 - Math.min(1, awk);
  const u = f.tauUp;
  const tau = sync < base ? f.tauDown : u.slow + (u.fast - u.slow) * clamp(((tup + acc) / 2 - u.lo) / (u.hi - u.lo), 0, 1);
  return base + (sync - base) * (1 - Math.exp(-dt / tau));
}

/** The awkwardness a throw carries with this base: at least what his feet haven't caught up to. */
export function withBase(awk: number, base: number): number {
  return Math.max(awk, (1 - base) * PLATFORM.baseWeight);
}

/**
 * Aim feel: a worse passer's pull-back line trails the mouse. The lag `tau` (s) is three costs added up,
 * each from its own rating, so QB types feel different: a pocket passer is crisp set in the pocket and
 * heavy rolling out; a scrambler is a bit heavy everywhere but keeps it on the move.
 * - set: `(accTop - A) * accPer`, `A` the short/medium/deep accuracy average
 * - pressure (0-1): `(pacTop - pac) * pacPer`
 * - moving (0-1, his speed over `MOVE_FULL`): `(tupTop - tup) * tupPer`
 * - plus `nerves` (a shaken QB on a big snap, data/confidence.ts), worse under pressure.
 * `vmax` caps how fast the line can move, in view px per second. The ball goes where the line is.
 */
export const AIM_FEEL = {
  on: true,
  accTop: 95, accPer: 0.0043,
  pacTop: 92, pacPer: 0.0054,
  tupTop: 92, tupPer: 0.0066,
  vBase: 600, vPer: 40,
};

/**
 * The user's QB's aim feel (docs/PASSING.md, "Aim feel"): `AIM_FEEL`'s shape, heavier and spread mostly
 * downward, so a mid-pack QB drags and only an elite one is crisp. The CPU QB keeps `AIM_FEEL`. Plus the
 * hand's sway (`aimSway`): `sway.max` view px of pull at worst, growing as the accuracy average falls from
 * `sway.top` over `sway.span` (to the `sway.pow`), × `1 + pressure × sway.pac × (92 − pac) / 30`; two
 * sines a side at `sway.f1` and `sway.f2` Hz.
 */
export const USER_AIM = {
  on: true,
  accTop: 100, accPer: 0.0062,
  pacTop: 98, pacPer: 0.0076,
  tupTop: 98, tupPer: 0.0092,
  vBase: 300, vPer: 30,
  sway: { max: 5, top: 97, span: 45, pow: 1.3, pac: 1, f1: 0.55, f2: 1.45 },
};

/**
 * The user QB's hand sway at play time `t` (s): a slow drift he has to steady, from his accuracy and, with
 * a rusher close, his poise. `phase` keeps two QBs apart. Deterministic (no rng): replays don't move.
 */
export function aimSway(r: PasserRatings, pressure: number, t: number, phase = 0): Vec {
  const w = USER_AIM.sway;
  if (!USER_AIM.on) return { x: 0, y: 0 };
  const a = (r.sac + r.mac + r.dac) / 3;
  const amp = w.max * Math.pow(clamp((w.top - a) / w.span, 0, 1), w.pow) * (1 + pressure * w.pac * Math.max(0, 92 - r.pac) / 30);
  if (amp <= 0) return { x: 0, y: 0 };
  const tau = Math.PI * 2;
  const x = (Math.sin(tau * w.f1 * t + phase) + 0.6 * Math.sin(tau * w.f2 * t + 2.1 * phase)) / 1.6;
  const y = (Math.sin(tau * w.f1 * 0.83 * t + phase + 1.7) + 0.6 * Math.sin(tau * w.f2 * 1.13 * t + 0.7 * phase + 0.4)) / 1.6;
  return { x: x * amp, y: y * amp };
}

/**
 * The user QB's rating curve (docs/PASSING.md, "QB rating curve and the arc"): each passing rating
 * against what a level-`anchor` QB has for it (`templateValue`). Below, each point counts `below` times;
 * above, a knee adds `knee × (r − a)²`, so a 95 separates from an 85. User only until the CPU port.
 */
export const QB_CURVE = { on: true, anchor: 85, below: 1.3, knee: 0.04 };
const CURVED = ['arm', 'sac', 'mac', 'dac', 'tup', 'pac'] as const;

/** One rating on the curve, `a` its anchor. */
export function talent(r: number, a: number): number {
  const c = QB_CURVE;
  return r < a ? a - (a - r) * c.below : r + c.knee * (r - a) * (r - a);
}

/** The ratings a passer throws with on the curve (`QB_CURVE`); the rest unchanged. */
export function passerRatings<R extends Pick<Ratings, (typeof CURVED)[number]>>(r: R): R {
  if (!QB_CURVE.on) return r;
  const out = { ...r };
  for (const k of CURVED) out[k] = talent(r[k], templateValue('QB', k, QB_CURVE.anchor));
  return out;
}

/** Dev only (`window.QB_TEST`): play the user's QB at a level's passing ratings (`templateValue`), to compare QBs. */
export const QB_TEST: { level: number | null } = { level: null };

/** The user QB's raw passing ratings: his own, or `QB_TEST.level`'s. */
export function testPasser<R extends Pick<Ratings, (typeof CURVED)[number]>>(r: R): R {
  if (QB_TEST.level === null) return r;
  const out = { ...r };
  for (const k of CURVED) out[k] = templateValue('QB', k, QB_TEST.level);
  return out;
}

/**
 * How far down the arc the user's QB sees (yd; docs/PASSING.md): past it the aim's arc fades out and the
 * landing ring hides. `base + per × (curved (mac + dac) / 2 − from)`, at least `min`, cut by `pressureCut` of the pressure.
 * `fade`: the last yards of dots fading.
 */
export const ARC_SIGHT = { on: true, base: 16, per: 0.3, from: 55, min: 14, pressureCut: 0.2, fade: 3 };

/** `r`: the curved ratings (`passerRatings`). */
export function arcSight(r: Pick<Ratings, 'mac' | 'dac'>, pressure: number): number {
  const f = ARC_SIGHT;
  if (!f.on) return Infinity;
  return Math.max(f.min, f.base + f.per * ((r.mac + r.dac) / 2 - f.from)) * (1 - pressure * f.pressureCut);
}

/** `moving`: 0-1 (`Play.passContext`); `nerves`: extra seconds from a shaken QB on a big snap (`shakenAimLag`). */
export function aimLag(
  r: PasserRatings, pressure: number, moving: number, nerves = 0, platform = 0, f: Omit<typeof AIM_FEEL, 'on'> & { on: boolean } = AIM_FEEL,
): { tau: number; vmax: number } {
  if (!f.on) return { tau: 0, vmax: Infinity };
  const a = (r.sac + r.mac + r.dac) / 3;
  const tau =
    Math.max(0, f.accTop - a) * f.accPer +
    pressure * Math.max(0, f.pacTop - r.pac) * f.pacPer +
    moving * Math.max(0, f.tupTop - r.tup) * f.tupPer +
    platform * PLATFORM.lagPer +
    nerves * (1 + pressure);
  return { tau, vmax: Math.max(200, f.vBase + (a - 50) * f.vPer) };
}
/** One real-time step of the lagged aim point toward the mouse. */
export function stepAimCursor(cur: Vec, mouse: Vec, tau: number, vmax: number, step: number): Vec {
  if (tau <= 0 && vmax === Infinity) return { x: mouse.x, y: mouse.y };
  const k = tau > 0 ? 1 - Math.exp(-step / tau) : 1;
  let d = scale(sub(mouse, cur), k);
  const l = len(d);
  const cap = vmax * step;
  if (l > cap) d = scale(d, cap / l);
  return { x: cur.x + d.x, y: cur.y + d.y };
}
