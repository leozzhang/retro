import { advanceWeek, seasonOver } from './season/season';
import type { SeasonState } from './season/types';

/**
 * Test helpers: simulated seasons shared by the tests in one file. Simulating a season is most of the
 * unit tests' time (about 10 s each), and many tests start from the same one. Season state is plain JSON
 * and its randomness comes from `seasonRng(state, ...)`, so a copy continues exactly as the original
 * would (season.test.ts checks this through a save). Every call hands out a fresh copy, so a test may
 * change what it gets. The cache lives in the test file's worker: files never share it.
 */
const memo = new Map<string, unknown>();
const weekly = new Map<string, Map<number, SeasonState>>();

/** `build()` once per key, then a copy of its result each call. */
export function cached<T>(key: string, build: () => T): T {
  if (!memo.has(key)) memo.set(key, build());
  return structuredClone(memo.get(key) as T);
}

/**
 * The season `make()` builds, after `weeks` calls of `advanceWeek` (a finished season stays as it is, so
 * `Infinity` plays it out like `simSeason`). It continues from the furthest snapshot of the same key, so
 * a test at week 8 reuses the one at week 7. `key` must name everything `make` depends on.
 */
export function seasonAfter(key: string, make: () => SeasonState, weeks: number): SeasonState {
  let snaps = weekly.get(key);
  if (!snaps) weekly.set(key, (snaps = new Map([[0, make()]])));
  let from = 0;
  for (const k of snaps.keys()) if (k <= weeks && k > from) from = k;
  let s = snaps.get(from)!;
  if (from === weeks) return structuredClone(s);
  s = structuredClone(s);
  let done = from;
  while (done < weeks && !seasonOver(s)) {
    advanceWeek(s);
    done++;
  }
  // A finished season is the same at any later count: store it under the count asked for.
  snaps.set(done, s);
  if (seasonOver(s)) snaps.set(weeks, s);
  return structuredClone(s);
}

/** The season played out (`simSeason`), from `seasonAfter`'s cache. */
export const playedOut = (key: string, make: () => SeasonState): SeasonState => seasonAfter(key, make, Infinity);
