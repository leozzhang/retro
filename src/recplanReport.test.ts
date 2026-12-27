import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { compose, type Row } from './recplanReport';

/** `npm run recplan`'s join: every part's rows into recplan.txt (or RECPLAN_OUT). */
it.runIf(!!process.env.RECPLAN_JOIN)('recplan report', () => {
  const dir = process.env.RECPLAN_JOIN!;
  const rows: Row[] = readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Row[]);
  writeFileSync(process.env.RECPLAN_OUT ?? 'recplan.txt', compose(rows));
});
