/**
 * What a world change has to reset (docs/WORLDFILE.md). Caches built from world data (rosters, staffs,
 * identities, recruit pools...) register here, and `applyWorld` (world/apply.ts) clears them all.
 * No imports, so any module can use it without a cycle.
 */

const clears: (() => void)[] = [];
let version = 0;

/** Registers `fn` to run on every world change. */
export function onWorldChange(fn: () => void): void {
  clears.push(fn);
}

/** A cache that empties when the world changes: `const cache = worldCache(new Map())`. */
export function worldCache<M extends { clear(): void }>(m: M): M {
  clears.push(() => m.clear());
  return m;
}

/** Bumped on each world change: a key for anything that caches lazily. */
export function worldVersion(): number {
  return version;
}

/** Called by `applyWorld` after it has changed the data. */
export function worldChanged(): void {
  version++;
  for (const fn of clears) fn();
}
