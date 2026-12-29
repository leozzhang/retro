import { describe, expect, it } from 'vitest';
import { stressWorld } from './stressWorld';
import { checkWorld } from './validate';

/** The UI tour's worlds (docs/UI.md) must import cleanly, or the tour tests nothing. */
describe('stress worlds', () => {
  for (const kind of ['max', 'spaced', 'min'] as const) {
    it(`${kind} passes the import check`, () => {
      const c = checkWorld(JSON.parse(JSON.stringify(stressWorld(kind))));
      expect(c.errors).toEqual([]);
      expect(c.world).toBeTruthy();
    });
  }
});
