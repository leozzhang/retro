// `npm run season`: runs the season report's parts (src/seasonReport*.test.ts) in parallel through
// vitest, then joins them in order into season.txt (or SEASON_OUT). Extra arguments go to vitest.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'season-parts-'));
const t0 = Date.now();
try {
  const r = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'src/seasonReport', ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: { ...process.env, npm_lifecycle_event: 'season', SEASON_PARTS: dir },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
  const parts = readdirSync(dir).filter((f) => f.endsWith('.txt')).sort();
  if (!parts.length) throw new Error('season report: no parts were written');
  const out = process.env.SEASON_OUT ?? 'season.txt';
  writeFileSync(out, parts.map((f) => readFileSync(join(dir, f), 'utf8')).join('\n'));
  console.log(`season report: ${parts.length} parts -> ${out} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
