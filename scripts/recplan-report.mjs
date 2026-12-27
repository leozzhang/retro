// `npm run recplan`: the recruiting plan report's parts (src/recplanReport.p*.test.ts) in parallel through
// vitest, then the join (src/recplanReport.test.ts) into recplan.txt (or RECPLAN_OUT). See docs/RECRUIT_PLAN.md.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'recplan-parts-'));
const t0 = Date.now();
const vitest = (files, env) => spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...files, ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, ...env } });
try {
  let r = vitest(['src/recplanReport.p'], { RECPLAN_PARTS: dir });
  if (r.status !== 0) process.exit(r.status ?? 1);
  r = vitest(['src/recplanReport.test.ts'], { RECPLAN_JOIN: dir });
  if (r.status !== 0) process.exit(r.status ?? 1);
  console.log(`recplan report -> ${process.env.RECPLAN_OUT ?? 'recplan.txt'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
