import { it } from 'vitest';
import { fullReport, reportOn, userGamesPart } from './seasonReport';

// `npm run season`, part 6: the user's engine games against the drive sim.
it.runIf(reportOn && fullReport)('season report: user games', () => userGamesPart(), 600_000);
