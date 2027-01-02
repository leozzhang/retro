import { describe, expect, it } from 'vitest';
import { DEF_CALLS } from './data/defenses';
import { rosterFor } from './data/depth';
import { PLAYBOOK, ROUTES } from './data/plays';
import { OFF_SLOTS, teamById, type OffSlot } from './data/teams';
import { FIELD_W } from './engine/constants';
import { mulberry32, type Vec } from './engine/math';
import { diagramOf } from './game/diagram';
import { Play } from './game/playState';
import { POS_COLORS, slotColor } from './render/playDiagram';

// The play diagrams (game/diagram.ts) against the snap the sim lays out, for every play both ways.
const OFF = teamById('georgia');
const DEF = teamById('alabama');
const offR = rosterFor(OFF);
const defR = rosterFor(DEF);
const LOS = 35;
const BY = FIELD_W / 2;
const OL = new Set<OffSlot>(['LT', 'LG', 'C', 'RG', 'RT']);
/** Routes the sim re-aims by where the defense stands (`aimPerimeter`), and the leads that follow them. */
const PERIMETER = new Set(['toss', 'sweep', 'jet']);

/**
 * Paths the play data itself runs along the line (flagged, not fixed: the sim runs them so): the gun back's angle
 * route in Texas breaks inside a yard behind the line, through the tackle.
 */
const ALONG_LINE_KNOWN = new Set(['texas RB', 'spread-texas RB']);

const near = (a: Vec, b: Vec) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
const snap = (id: string, flip: boolean) => {
  const p = PLAYBOOK.find((q) => q.id === id)!;
  return new Play({ offTeam: OFF, defTeam: DEF, offRoster: offR, defRoster: defR, play: p, defCall: DEF_CALLS[0], press: {}, los: LOS, ballY: BY, rng: mulberry32(1), flip });
};

describe('play diagrams', () => {
  for (const flip of [false, true]) {
    it(`draw the paths the sim runs (${flip ? 'flipped' : 'as drawn'})`, () => {
      const bad: string[] = [];
      for (const p of PLAYBOOK) {
        const d = diagramOf(p, flip);
        const play = snap(p.id, flip) as unknown as { off: { pos: Vec; route: Vec[] }[]; jetSpot: Vec | null; hole: Vec };
        const carrierRn = d.carrier && d.carrier !== 'QB' ? d.rp.routes[d.carrier] : undefined;
        OFF_SLOTS.forEach((slot, i) => {
          const pl = play.off[i];
          const at = { x: pl.pos.x - LOS, y: pl.pos.y };
          if (!near(at, d.spot[slot])) bad.push(`${p.id} ${slot}: spot ${JSON.stringify(d.spot[slot])} vs sim ${JSON.stringify(at)}`);
          const rn = d.rp.routes[slot];
          if (!rn || rn === 'block' || OL.has(slot) || slot === 'QB' || ROUTES[rn].choice) return;
          if (PERIMETER.has(carrierRn ?? '') && (slot === d.carrier || ROUTES[rn].lead)) return;
          const s = d.strokes.find((k) => k.slot === slot && k.kind !== 'motion');
          const sim = pl.route.map((q) => ({ x: q.x - LOS, y: q.y }));
          const drawn = s?.pts.slice(1) ?? [];
          if (drawn.length !== sim.length || drawn.some((q, k) => !near(q, sim[k]))) bad.push(`${p.id} ${slot} ${rn}: drawn ${JSON.stringify(drawn)} vs sim ${JSON.stringify(sim)}`);
        });
        if (p.motion && play.jetSpot) {
          const m = d.strokes.find((k) => k.kind === 'motion');
          const spot = { x: play.jetSpot.x - LOS, y: play.jetSpot.y };
          if (!m || !near(m.pts[m.pts.length - 1], spot)) bad.push(`${p.id}: jet motion doesn't end at the snap spot`);
        }
        if (p.qbRun) {
          const q = d.strokes.find((k) => k.slot === 'QB' && k.kind === 'carry');
          const hole = { x: play.hole.x - LOS, y: play.hole.y };
          if (!q || !near(q.pts[q.pts.length - 1], hole)) bad.push(`${p.id}: no QB path to the hole`);
        }
      }
      expect(bad).toEqual([]);
    });
  }

  it('draw no path along the line of scrimmage through the linemen', () => {
    const bad: string[] = [];
    for (const p of PLAYBOOK) {
      for (const flip of [false, true]) {
        const d = diagramOf(p, flip);
        for (const s of d.strokes) {
          if (OL.has(s.slot) || s.kind === 'block') continue;
          // Sideways yards run inside the line's band (just behind the ball to just past it, between the tackles).
          let side = 0;
          for (let k = 1; k < s.pts.length; k++) {
            const a = s.pts[k - 1];
            const b = s.pts[k];
            for (let t = 0; t < 20; t++) {
              const u = (t + 0.5) / 20;
              const x = a.x + (b.x - a.x) * u;
              const y = a.y + (b.y - a.y) * u;
              if (x > -1.2 && x < 0.3 && Math.abs(y - BY) < 3.5) side += Math.abs(b.y - a.y) / 20;
            }
          }
          if (side > 2 && !ALONG_LINE_KNOWN.has(`${p.id} ${s.slot}`)) bad.push(`${p.id}${flip ? ' (flip)' : ''} ${s.slot} ${s.kind}: ${side.toFixed(1)} yd along the line`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('give each position one color', () => {
    for (const p of PLAYBOOK) {
      const d = diagramOf(p, false);
      for (const slot of OFF_SLOTS) {
        const cast = d.rp.cast[slot];
        expect(slotColor(d, slot)).toBe(OL.has(slot) ? POS_COLORS.OL : POS_COLORS[cast]);
      }
    }
    expect(POS_COLORS.RB).not.toBe(POS_COLORS.QB);
    const receivers = ['X', 'Z', 'SL', 'TE', 'RB', 'FB', 'QB', 'OL'].map((k) => POS_COLORS[k]);
    expect(new Set(receivers).size).toBe(receivers.length);
  });
});
