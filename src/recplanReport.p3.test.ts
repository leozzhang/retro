import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { runPart } from './recplanReport';

/** A part of `npm run recplan` (src/recplanReport.ts): its runs as JSON for the join. */
it.runIf(!!process.env.RECPLAN_PARTS)('recplan part 3', { timeout: 3_600_000 }, () => {
  writeFileSync(join(process.env.RECPLAN_PARTS!, 'p3.json'), JSON.stringify(runPart(3, 8)));
});
