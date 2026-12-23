import { it } from 'vitest';
import { fullReport, portalPart, reportOn } from './seasonReport';

// `npm run season`, part 4: the portal's career and its control (the slowest part).
it.runIf(reportOn && fullReport)('season report: portal career', () => portalPart(), 600_000);
