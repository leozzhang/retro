import { it } from 'vitest';
import { coordPart, fullReport, reportOn } from './seasonReport';

// `npm run season`, part 9: the coordinator churn check (src/coordReport.ts).
it.runIf(reportOn && fullReport)('season report: coordinator churn', () => coordPart(), 900_000);
