import { it } from 'vitest';
import { fullReport, poachPart, reportOn } from './seasonReport';

// `npm run season`, part 8: rivals circling's career and its control (src/poachReport.ts).
it.runIf(reportOn && fullReport)('season report: rivals circling', () => poachPart(), 600_000);
