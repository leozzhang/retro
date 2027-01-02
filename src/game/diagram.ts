import { routeBranches, ROUTES, type PlayDef, type Pull } from '../data/plays';
import type { OffSlot } from '../data/teams';
import { FIELD_W } from '../engine/constants';
import { clamp, type Vec } from '../engine/math';
import { POA } from '../sim/runBlocking';
import { fakeRouteFor, fleaRouteFor, holeFor, jetSpotFor, leadPathFor, leadsCarrier, qbDropFor, routePointsFrom, routeSideFor } from './playState';
import { alignY, resolvePlay, type ResolvedPlay } from './resolvePlay';

/**
 * A play's diagram as geometry (display only, no DOM): every player's spot and the strokes to draw, in world
 * yards with x the yards from the line of scrimmage (+ downfield) and y across the field with the ball in the
 * middle. Built from the same path rules the sim uses (`routeSideFor`, `jetSpotFor`, `leadPathFor`... in
 * game/playState.ts), so a diagram shows the snap the sim runs: the jet man's motion to his snap spot, the
 * lead backs on the carrier's track, the QB's drop to the mesh. Both play diagrams (`render/playDiagram.ts`
 * `drawMiniPlay`, `render/playbookScreen.ts`) paint it; src/diagram.test.ts holds it to the sim.
 */

/** Draw order, bottom to top: the line's blocks under everything, the ball carrier's path on top. */
export const STROKE_ORDER = ['block', 'pull', 'lead', 'route', 'motion', 'qb', 'carry'] as const;
export type StrokeKind = (typeof STROKE_ORDER)[number];
export type End = 'arrow' | 'tee' | 'dot' | 'none';

export interface Stroke {
  slot: OffSlot;
  kind: StrokeKind;
  /** From the player's spot (or his snap spot after motion). */
  pts: Vec[];
  end: End;
  dash?: boolean;
}

export interface Diagram {
  rp: ResolvedPlay;
  /** The ball's y (the middle of the field). */
  by: number;
  /** Where each player lines up. */
  spot: Record<OffSlot, Vec>;
  /** In draw order (`STROKE_ORDER`). */
  strokes: Stroke[];
  /** Who carries on a designed run (the QB on a QB run), or null. */
  carrier: OffSlot | null;
  hole: Vec;
  /** +1: the play goes to +y. */
  playSign: number;
  /** A receiver split out who only blocks: the diagrams pin him to their edge rather than zoom out for him. */
  splitBlocker: Set<OffSlot>;
}

/** Diagram geometry: how far behind the line (yd) a puller runs, line blocks' length, and the pull's up-leg. */
export const DIAGRAM = { pullDepth: 2.5, pullStagger: 0.6, block: 1.2, passSet: 1.1, leadUp: 1.6, kickIn: 1.2, kickTo: -0.3, motionDrop: 0.2 };

const OL: readonly OffSlot[] = ['LT', 'LG', 'C', 'RG', 'RT'];

/**
 * Where a puller turns up on a diagram (field y), as the sim does it: a lead at the hole, or at the edge
 * (outside the outermost lineman who stays in) on a perimeter play; a kick-out just inside the end, past
 * that lineman; a kick on a perimeter scheme is a force block a couple of yards outside the edge.
 */
export function pullTurnLat(p: PlayDef, rp: ResolvedPlay, by: number, holeY: number, pl: Pull): number {
  const s = Math.sign(holeY - by) || rp.strongSign;
  const pulled = new Set(rp.pulls.map((x) => x.who));
  let edge = 0;
  for (const [slot, a] of Object.entries(rp.align)) {
    if (pulled.has(slot as Pull['who']) || slot === 'QB' || a.mode !== 'rel' || a.dx < -1.5) continue;
    const rn = rp.routes[slot as Pull['who']];
    if (rn && rn !== 'block') continue;
    edge = Math.max(edge, (alignY(a, by) - by) * s);
  }
  const scheme = p.scheme?.run;
  const rb = rp.routes[(p.carrier ?? 'RB') as OffSlot];
  const wide = scheme === 'stretch' || scheme === 'pin' || rb === 'sweep' || rb === 'toss' || rb === 'pitchPath' || rb === 'stretch' || rb === 'oz' || rb === 'jet';
  const edgeY = by + s * (edge + POA.edge);
  if (pl.job === 'kick') return wide ? edgeY + s * 2 : by + s * (edge + 1.2) - s * POA.kickInside;
  return wide ? edgeY : holeY;
}

const cache = new Map<string, Diagram>();

/** The play's diagram, unflipped or mirrored (cached: plays are data). */
export function diagramOf(p: PlayDef, flip: boolean): Diagram {
  const k = `${p.id}|${flip ? 1 : 0}`;
  let d = cache.get(k);
  if (!d) cache.set(k, (d = build(p, flip)));
  return d;
}

function build(p: PlayDef, flip: boolean): Diagram {
  const by = FIELD_W / 2;
  const rp = resolvePlay(p, by, flip);
  const spot = {} as Record<OffSlot, Vec>;
  for (const [slot, a] of Object.entries(rp.align) as [OffSlot, (typeof rp.align)[OffSlot]][]) {
    spot[slot] = { x: a.dx, y: clamp(alignY(a, by), 1, FIELD_W - 1) };
  }
  const strokes: Stroke[] = [];
  const splitBlocker = new Set<OffSlot>();
  const carrierSlot = (p.carrier ?? 'RB') as OffSlot;
  const carrierRn = rp.routes[carrierSlot];
  const carrier: OffSlot | null = p.qbRun ? 'QB' : carrierRn && ROUTES[carrierRn].run ? carrierSlot : null;

  // The jet man: his route starts where the ball is snapped.
  const jetSlot = p.motion?.who as OffSlot | undefined;
  const jetRn = jetSlot ? rp.routes[jetSlot] : undefined;
  const jetSpot = jetSlot && jetRn && jetRn !== 'block' ? jetSpotFor(rp, 0, by, spot[jetSlot].y) : null;
  const startOf = (slot: OffSlot) => (slot === jetSlot && jetSpot ? jetSpot : spot[slot]);

  const qb = spot.QB;
  const qbDrop = qbDropFor(p, rp, qb, 0);

  // Each skill player's path (option routes: one per branch).
  const paths = new Map<OffSlot, Vec[][]>();
  for (const slot of Object.keys(rp.align) as OffSlot[]) {
    const rn = rp.routes[slot];
    if (!rn || rn === 'block' || slot === 'QB') continue;
    const def = ROUTES[rn];
    const from = startOf(slot);
    const side = routeSideFor(def, from, 0, by, rp.strongSign);
    let branches = routeBranches(def).map((b) => routePointsFrom(from, b, side));
    // Play action and the flea flicker: the fake's mesh off the QB's drop (the flea's back presses from it).
    if (slot === carrierSlot && (rn === 'paFake' || p.read === 'flea')) branches = [fakeRouteFor(qb, qbDrop, from)];
    if (slot === carrierSlot && p.read === 'flea') branches = [fleaRouteFor(branches[0], qb.x, 0)];
    paths.set(slot, branches);
  }
  const carrierPath = paths.get(carrierSlot)?.[0] ?? [];
  const hole = holeFor(p, rp, carrierPath, 0, by);
  const playSign = Math.sign(hole.y - by) || rp.strongSign;

  // Lead backs on the carrier's track.
  if (carrier && carrier !== 'QB') {
    const track = [startOf(carrier), ...carrierPath];
    for (const [slot, b] of paths) {
      if (slot === carrier || !leadsCarrier(rp.routes[slot], carrierRn, spot[slot].x)) continue;
      paths.set(slot, [leadPathFor(b[0], track, hole, 0, by, rp.strongSign, carrier === jetSlot)]);
    }
  }

  // The line: run blocks fire forward, angled by the scheme; pass sets step back, toward the slide.
  const scheme = p.scheme?.run ?? 'zone';
  const slideSign = p.scheme?.slide === 'weak' ? -rp.strongSign : p.scheme?.slide ? rp.strongSign : 0;
  const lineBlock = (slot: OffSlot): Vec => {
    const q = spot[slot];
    if (p.block === 'pass' || scheme === 'draw') return { x: q.x - DIAGRAM.passSet, y: q.y + slideSign * 0.7 };
    const lat = scheme === 'gap' || scheme === 'trap' || scheme === 'pin' ? -0.8 : scheme === 'stretch' ? 1.2 : 0.7;
    return { x: q.x + (scheme === 'stretch' ? 0.9 : DIAGRAM.block), y: q.y + lat * playSign };
  };
  for (const slot of OL) {
    const q = spot[slot];
    const pl = rp.pulls.find((x) => x.who === slot);
    if (!pl) {
      strokes.push({ slot, kind: 'block', pts: [q, lineBlock(slot)], end: 'tee' });
      continue;
    }
    // A pull: a drop step, flat behind the line, then up through the hole (a lead) or out onto the end (a kick).
    const ty = pullTurnLat(p, rp, by, hole.y, pl);
    const s = Math.sign(ty - q.y) || playSign;
    // A second puller runs a lane deeper, so the two paths don't lie on top of each other.
    const lane = -DIAGRAM.pullDepth - rp.pulls.indexOf(pl) * DIAGRAM.pullStagger;
    const pts =
      pl.job === 'kick'
        ? [q, { x: lane, y: q.y + s * 0.6 }, { x: lane, y: ty - s * DIAGRAM.kickIn }, { x: DIAGRAM.kickTo, y: ty }]
        : [q, { x: lane, y: q.y + s * 0.6 }, { x: lane, y: ty }, { x: DIAGRAM.leadUp, y: ty }];
    strokes.push({ slot, kind: 'pull', pts, end: 'tee', dash: true });
  }

  for (const slot of Object.keys(rp.align) as OffSlot[]) {
    if (slot === 'QB' || OL.includes(slot)) continue;
    const rn = rp.routes[slot];
    if (!rn) continue;
    const q = spot[slot];
    if (rn === 'block') {
      if (rp.align[slot].mode === 'split') splitBlocker.add(slot);
      const pts = [q, p.block === 'run' ? { x: q.x + DIAGRAM.block, y: q.y } : { x: q.x - DIAGRAM.passSet, y: q.y }];
      strokes.push({ slot, kind: 'block', pts, end: 'tee' });
      continue;
    }
    const def = ROUTES[rn];
    const from = startOf(slot);
    if (slot === jetSlot && jetSpot) {
      // The motion: he drops to his depth in his first steps and runs flat across to the snap spot.
      const into = q.y + (jetSpot.y - q.y) * DIAGRAM.motionDrop;
      strokes.push({ slot, kind: 'motion', pts: [q, { x: jetSpot.x, y: into }, jetSpot], end: 'none', dash: true });
    }
    const kind: StrokeKind = slot === carrier ? 'carry' : def.lead ? 'lead' : 'route';
    const end: End = def.lead || def.thenBlock ? 'tee' : def.cont || def.choice || def.run ? 'arrow' : 'dot';
    for (const b of paths.get(slot) ?? []) strokes.push({ slot, kind, pts: [from, ...b], end, dash: !!def.fake && !def.outlet });
  }

  // The QB: a designed run, the option's path, or his drop (the mesh on a handoff).
  if (p.qbRun) {
    const pts = [qb];
    if (Math.abs(qbDrop.x - qb.x) + Math.abs(qbDrop.y - qb.y) > 0.1) pts.push(qbDrop);
    pts.push(hole);
    strokes.push({ slot: 'QB', kind: 'carry', pts, end: 'arrow' });
  } else if (p.drop < 0) {
    strokes.push({ slot: 'QB', kind: 'qb', pts: [qb, qbDrop], end: 'arrow' });
  } else if (p.drop > 0 && !(p.kind === 'run' && carrier)) {
    // His drop, or the set he throws from; a plain handoff's drop to the mesh is left out (it only crosses the back's path).
    strokes.push({ slot: 'QB', kind: 'qb', pts: [qb, qbDrop], end: 'dot', dash: true });
  }

  strokes.sort((a, b) => STROKE_ORDER.indexOf(a.kind) - STROKE_ORDER.indexOf(b.kind));
  return { rp, by, spot, strokes, carrier, hole, playSign, splitBlocker };
}
