import { it } from 'vitest';
import { mainReport, reportOn } from './seasonReport';

// `npm run season`, part 1/3/5/7: the main seasons. The parts run in parallel; see src/seasonReport.ts.
it.runIf(reportOn)('season report: main seasons', () => mainReport(), 600_000);
