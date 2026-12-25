import { describe, expect, it } from 'vitest';
import { willParts, type Candidate } from './season/carousel';
import { credOf } from './season/meetings';
import { defaultConfig, newSeason } from './season/season';
import {
  asksOf, cpuTerms, grantTerms, hasTerm, loyOf, moveLoy, revokeTerm, TERMS, termOptions, termValue,
} from './season/terms';
import { slotsOf } from './season/projects';
import { staffFor } from './season/world';

const season = () => newSeason({ ...defaultConfig('georgia'), length: 'open' }, 7);
const cand = (id: string, from: string): Candidate => ({ id, from, worth: 60, rep: 60 });
const sum = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0);

// The carousel with terms and calls (it needs a played season) is in coaching.test.ts, on its seed 5.
describe('terms: hiring and keeping coaches', () => {
  it('a term he asked for pulls him to your job; none leaves him where a CPU offer would', () => {
    const s = season();
    // A coordinator with an ask, from another school.
    const c = ['texas', 'ohio-state', 'lsu', 'oregon', 'usc', 'clemson'].map((t) => cand(`${t}-dc`, `${t}:DC`)).find((x) => asksOf(x.id, 'DC').length)!;
    const ask = asksOf(c.id, 'DC')[0];
    const none = willParts(s, c, 'georgia:DC', undefined, []);
    const asked = willParts(s, c, 'georgia:DC', undefined, [ask]);
    expect(none.terms).toBeCloseTo(-cpuTerms(c.id, 'DC'));
    expect(asked.terms).toBeCloseTo(TERMS.asked - TERMS.cpu);
    expect(sum(asked) - sum(none)).toBeCloseTo(TERMS.asked);
    // A CPU chair's score has no terms, word or tree: CPU calibration doesn't move.
    const cpu = willParts(s, c, 'alabama:DC');
    expect(Object.keys(cpu).sort()).toEqual(['base', 'home', 'hot', 'prestige', 'step', 'win']);
    expect(termValue(c.id, 'DC', [])).toBe(0);
  });

  it('scarce terms: one assistant head coach and one successor; a lead a state; a term fits its chair', () => {
    const s = season();
    expect(termOptions(s, 'georgia:WR', 'texas-wr', 'WR')).toContain('ahc');
    expect(termOptions(s, 'georgia:WR', 'texas-wr', 'WR')).not.toContain('heir');
    expect(termOptions(s, 'georgia:OC', 'texas-oc', 'OC')).not.toContain('two');
    grantTerms(s, 'georgia-dc', 'DC', ['ahc', 'heir']);
    expect(termOptions(s, 'georgia:OC', 'texas-oc', 'OC')).not.toContain('ahc');
    expect(termOptions(s, 'georgia:OC', 'texas-oc', 'OC')).not.toContain('heir');
    // TWO PROJECTS is a second slot.
    const wr = staffFor(s, 'georgia').WR;
    const before = slotsOf(s, wr);
    grantTerms(s, wr.id, 'WR', ['two']);
    expect(slotsOf(s, wr)).toBe(2);
    expect(before).toBeLessThanOrEqual(2);
  });

  it('a broken term costs his loyalty and your word; loyalty keeps him from a CPU job', () => {
    const s = season();
    grantTerms(s, 'georgia-dc', 'DC', ['ahc']);
    const loy = loyOf(s, 'georgia-dc');
    const cred = credOf(s);
    expect(revokeTerm(s, 'georgia-dc', 'ahc')).toBe(true);
    expect(hasTerm(s, 'georgia-dc', 'ahc')).toBe(false);
    expect(loyOf(s, 'georgia-dc')).toBe(loy + TERMS.loy.revoke);
    expect(credOf(s)).toBeCloseTo(cred + TERMS.revokeWord);
    // Taking a CPU job: loyalty over 50 holds him, terms more.
    const c = cand('georgia-wr', 'georgia:WR');
    const base = sum(willParts(s, c, 'texas:WR'));
    moveLoy(s, 'georgia-wr', 40);
    const loyal = sum(willParts(s, c, 'texas:WR'));
    grantTerms(s, 'georgia-wr', 'WR', ['ahc']);
    const held = sum(willParts(s, c, 'texas:WR'));
    expect(loyal).toBeLessThan(base);
    expect(held).toBeLessThan(loyal);
  });

});
