/**
 * Vitest setup (vite.config.ts): with `WORLD=path` set, every test file runs in that world, so the headless
 * reports can check a world file: `WORLD=worlds-private/real-fbs-2026.bcfworld.json npm run season`.
 * Without it, nothing is imported and nothing changes.
 */
if (process.env.WORLD) {
  const { readFileSync } = await import('node:fs');
  const { checkWorld } = await import('./validate');
  const { applyWorld } = await import('./apply');
  const c = checkWorld(JSON.parse(readFileSync(process.env.WORLD, 'utf8')));
  if (!c.world) throw new Error(`WORLD ${process.env.WORLD}: ${c.errors.join(' ')}`);
  applyWorld(c.world);
}
export {};
