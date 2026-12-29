import { exportWorld } from './export';
import { ACCEPTS } from './validate';
import type { WorldFile, WorldName } from './schema';

/**
 * Worlds for the UI tour (docs/UI.md), made from the default world's export with every name changed:
 * - `max`: every name at the world file's limit (`LEN`), one long word, so nothing can wrap at a space;
 * - `spaced`: the same lengths in words of 4 to 7 letters;
 * - `min`: names of one to three letters.
 * Everything else (ratings, tiers, schedules) is the default world's, so only the names differ.
 */
export type StressKind = 'max' | 'spaced' | 'min';

const LEN = ACCEPTS.LEN;
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** A unique tag for the i-th name: letters only (A, B, ..., AA, AB...). */
function tag(i: number): string {
  let s = '';
  let n = i;
  do {
    s = ABC[n % 26] + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

/** A name of `kind` from `base` (a few letters that say what it is) and a unique index, at most `max` long. */
function name(kind: StressKind, base: string, i: number, max: number): string {
  const t = tag(i);
  if (kind === 'min') return t.slice(0, max);
  if (kind === 'max') return (base.replace(/\s/g, '') + 'W'.repeat(max)).slice(0, max - t.length) + t;
  // Words of 4-7 letters, filled to the limit, the tag closing it.
  const words = ['WIDE', 'LONGER', 'NAMING', 'STRETCH', 'EXTRA', 'GRAND'];
  let s = base;
  for (let k = 0; s.length < max; k++) s += ` ${words[(i + k) % words.length]}`;
  s = s.slice(0, max - t.length - 1).trimEnd();
  return `${s} ${t}`.slice(0, max);
}

export function stressWorld(kind: StressKind): WorldFile {
  const w = exportWorld({ name: name(kind, `${kind} world`.toUpperCase(), 0, LEN.world), author: name(kind, 'AUTHOR', 0, LEN.world), description: '' });
  const n = (base: string, i: number, max: number) => name(kind, base, i, max);
  const person = (i: number): WorldName => ({ first: n('FIRST', i, LEN.name), last: n('LAST', i, LEN.name) });
  // Conferences, and the teams and bowls that name them.
  const conf = new Map<string, string>();
  w.conferences = w.conferences!.map((c, i) => {
    const to = n('CONF', i, LEN.conf);
    conf.set(c.name, to);
    return { ...c, name: to, abbr: n('C', i, LEN.confAbbr) };
  });
  Object.values(w.teams!).forEach((t, i) => {
    t.school = n('SCHOOL', i, LEN.school);
    t.mascot = n('MASCOT', i, LEN.mascot);
    t.abbr = n('T', i, LEN.abbr);
    t.conference = conf.get(t.conference!) ?? t.conference;
    t.coach = person(1000 + i);
    if (t.staff) for (const k of Object.keys(t.staff) as (keyof typeof t.staff)[]) t.staff[k] = person(2000 + i * 20 + k.length);
    if (t.roster) t.roster = t.roster.map((r, j) => ({ ...r, name: `${n('FIRST', i * 100 + j, LEN.name - 1)} ${n('LAST', i * 100 + j, LEN.name)}` }));
  });
  w.bowls = w.bowls!.map((b, i) => ({ name: n('BOWL', i, LEN.bowl), tieIns: b.tieIns?.map((c) => (c ? conf.get(c) ?? c : c)) as [string | null, string | null] }));
  w.rivalries = w.rivalries!.map((r, i) => ({ ...r, name: n('RIVALRY', i, LEN.rivalry) }));
  w.awards = Object.fromEntries(Object.entries(w.awards!).map(([k, a], i) => [k, { name: n('AWARD', i, LEN.award), ...(a.short ? { short: n('AW', i, LEN.award) } : {}) }]));
  w.labels = Object.fromEntries(Object.keys(w.labels!).map((k, i) => [k, n(k.toUpperCase(), i, LEN.label)]));
  w.draft = { cities: w.draft!.cities!.map((_, i) => n('CITY', i, LEN.city)) };
  // Name pools: enough distinct names that rosters don't repeat much.
  w.names = { first: Array.from({ length: 60 }, (_, i) => n('FIRST', 5000 + i, LEN.name)), last: Array.from({ length: 60 }, (_, i) => n('LAST', 6000 + i, LEN.name)) };
  return w;
}
