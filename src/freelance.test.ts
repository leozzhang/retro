import { describe, expect, it } from 'vitest';
import { DEF_CALLS } from './data/defenses';
import { PLAYBOOK, type PlayDef } from './data/plays';
import { FIELD_W, STEP } from './engine/constants';
import type { Input } from './engine/input';
import { mulberry32, type Vec } from './engine/math';
import * as H from './harness';
import { cam, fakeInput } from './harness';
import { FREELANCE } from './sim/freelance';
import { isEligible, type Player } from './sim/player';

const M = H.referenceMatchup();
const call = (id: string) => DEF_CALLS.find((c) => c.id === id)!;
const play = (id: string) => PLAYBOOK.find((p) => p.id === id)!;

/** An input steering the QB (the user's man) along `ax`, sprinting. */
function steer(ax: Vec): Input {
  return { ...fakeInput, axis: () => ax } as unknown as Input;
}

/** Runs a snap for `secs` with the QB holding it; `each` sees every step. */
function hold(p: PlayDef, callId: string, seed: number, secs: number, opts: { los?: number; ablate?: boolean; input?: (t: number) => Input } = {}, each?: (pl: ReturnType<typeof H.newPlay>) => void) {
  const rng = mulberry32(seed);
  const pl = H.newPlay(M, p, call(callId), rng, opts.los ?? H.LOS, opts.ablate ? { ablate: { freelance: true } } : undefined);
  pl.snap();
  for (let t = 0; t < secs && pl.phase !== 'over'; t += STEP) {
    pl.update(STEP, opts.input ? opts.input(pl.time - pl.snapTime) : fakeInput, cam);
    each?.(pl);
  }
  return pl;
}

const receivers = (pl: ReturnType<typeof H.newPlay>): Player[] => pl.off.filter((o) => isEligible(o) && o !== pl.qb && !o.isBlocker);

describe('off schedule (sim/freelance.ts)', () => {
  it('changes nothing before a rule fires', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const a = hold(play('double-hitch'), 'c3', seed, 1.2);
      const b = hold(play('double-hitch'), 'c3', seed, 1.2, { ablate: true });
      expect(a.players.map((p) => p.pos)).toEqual(b.players.map((p) => p.pos));
    }
  });

  it('a hitch nobody threw to slides along the line, no more than `slide`, and stays set', () => {
    let slid = 0;
    // Against Cover 2, whose corners squat on the outside hitches (against Cover 3 every hitch is open where he stands).
    for (let seed = 1; seed <= 12; seed++) {
      const origin = new Map<Player, Vec>();
      hold(play('double-hitch'), 'c2', seed, 3.4, {}, (pl) => {
        for (const o of receivers(pl)) {
          if (o.free?.mode !== 'late') continue;
          if (!origin.has(o)) origin.set(o, o.free.origin);
          const from = origin.get(o)!;
          expect(Math.abs(o.pos.y - from.y)).toBeLessThan(FREELANCE.slide + 0.8);
          expect(Math.abs(o.pos.x - from.x)).toBeLessThan(1.8);
          if (o.settle && Math.abs(o.pos.y - from.y) > 1) {
            slid++;
            expect(o.eyes).toBeGreaterThan(0.5);
          }
        }
      });
    }
    expect(slid).toBeGreaterThan(0);
  });

  it('in the end zone, a vertical works along the end line instead of sitting down', () => {
    let lateral = 0;
    for (let seed = 1; seed <= 10; seed++) {
      hold(play('double-hitch'), 'c1-robber', seed, 4, { los: 102 }, (pl) => {
        for (const o of receivers(pl)) {
          expect(o.pos.x).toBeLessThan(119);
          if (o.free?.mode === 'end') {
            expect(o.pos.y).toBeGreaterThan(0);
            expect(o.pos.y).toBeLessThan(FIELD_W);
            if (Math.abs(o.vel.y) > 1) lateral++;
          }
        }
      });
    }
    // Four verticals from the 8 run out of field: someone has to be working the end line.
    for (let seed = 1; seed <= 6; seed++) {
      hold(play('four-verts'), seed % 2 ? 'c1-robber' : 'c3', seed, 4, { los: 102 }, (pl) => {
        for (const o of receivers(pl)) {
          expect(o.pos.x).toBeLessThan(119);
          if (o.free?.mode === 'end' && Math.abs(o.vel.y) > 1) lateral++;
        }
      });
    }
    expect(lateral).toBeGreaterThan(0);
  });

  it('escaping the rush is not a broken play: receivers still on their routes keep running them', () => {
    let checked = 0;
    for (let seed = 1; seed <= 8; seed++) {
      for (const id of ['four-verts', 'dagger', 'flood']) {
        const p = PLAYBOOK.find((q) => q.id === id);
        if (!p) continue;
        hold(p, seed % 2 ? 'c3' : '2-man', seed, 2.6, { input: (t) => steer({ x: 0, y: t > 0.5 ? 1 : 0 }) }, (pl) => {
          if (pl.outAt === null || pl.time - pl.outAt > 1.5) return;
          for (const o of receivers(pl)) {
            if (o.routeIdx < o.route.length) {
              checked++;
              expect(o.free?.mode).not.toBe('drill');
            }
          }
        });
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('the scramble drill: out of the pocket, receivers flow to his side and nobody runs off deep', () => {
    let flowed = 0;
    let came = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const at = new Map<Player, Vec>();
      const pl = hold(play('double-hitch'), 'c3', seed, 3.6, { input: (t) => steer({ x: 0, y: t > 1.2 ? 1 : 0 }) }, (pl) => {
        if (pl.outAt === null) return;
        for (const o of receivers(pl)) {
          if (o.free?.mode === 'drill' && !at.has(o)) at.set(o, { ...o.pos });
        }
      });
      if (pl.outAt === null) continue;
      expect(pl.extendedAt).not.toBeNull();
      for (const [o, from] of at) {
        const dy = o.pos.y - from.y; // the QB went toward larger y
        if (from.y < pl.qb.pos.y - 8 && dy > 2) flowed++;
        if (from.x - pl.los > FREELANCE.deepDepth && o.pos.x < from.x) came++;
      }
    }
    expect(flowed).toBeGreaterThan(0);
    expect(came + flowed).toBeGreaterThan(0);
  });
});
