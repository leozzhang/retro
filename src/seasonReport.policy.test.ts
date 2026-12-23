import { it } from 'vitest';
import { fullReport, policyReport, reportOn } from './seasonReport';

// `npm run season`, part 2: farming, meetings and calls, each on its own season.
it.runIf(reportOn && fullReport)('season report: policies', () => policyReport(), 600_000);
