import { isIndependent } from '../data/season/conferences';
import { teamById, TEAMS } from '../data/teams';
import { applyEdits, sameColor, type ConfRow, type LeagueRow, type TeamEdit } from '../world/edit';
import { joinedFrom } from './confNames';
import { champions } from './postseason';
import { records } from './standings';
import type { NewsItem, SeasonState } from './types';

/**
 * EDIT THE LEAGUE in the league's story (docs/WORLDFILE.md, "Editing in a dynasty"): rebrands and
 * conference moves as news, a few changes at once folded into one item, and the moves themselves,
 * which wait in `SeasonState.realign` for the next season (the schedule and standings read the
 * conferences live, so nobody changes conference mid-year).
 */

export const REALIGN = {
  /** More changes than this at once make one item instead of one each. */
  fold: 2,
  /** Names listed in a folded item before "AND N MORE". */
  listed: 3,
};

/** "the Big Eighteen", or "independent". */
const confPhrase = (c: string) => (isIndependent(c) ? 'independent' : `the ${c}`);

/** "A, B, C and 4 more", or "A and B". */
function list(names: string[]): string {
  if (names.length <= REALIGN.listed + 1) return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${names.slice(0, REALIGN.listed).join(', ')} and ${names.length - REALIGN.listed} more`;
}

/** The season the moves take effect. */
export const realignYear = (s: SeasonState): number => s.year + 1;

/**
 * The editor's save, as news and pending moves. `was` is every team as the editor opened it (next
 * season's conference with the moves already announced, by the conferences' keys), `now` as saved;
 * `confsWas` and `confs` the conferences. Names, colors and conference names have been put in place
 * already; the moves go in `realign`, by the conferences' new names. Returns what there was.
 */
export function announceEdits(
  s: SeasonState, was: LeagueRow[], now: LeagueRow[], confsWas?: ConfRow[], confs?: ConfRow[],
): { rebrands: number; moves: number; renames: number } {
  const by = new Map(was.map((r) => [r.id, r]));
  const rebrands: { id: string; text: string; name: string }[] = [];
  const moves: { id: string; text: string; name: string }[] = [];
  const renames: { id: string; text: string; name: string; teams: string[] }[] = [];
  const year = realignYear(s);
  // Renamed conferences first: the record of names, the moves already announced, the news.
  const nameOf = new Map((confs ?? []).map((c) => [c.key, c.name.trim()]));
  const to = (key: string) => nameOf.get(key) ?? key;
  for (const c of confs ?? []) {
    const o = confsWas?.find((x) => x.key === c.key);
    const nm = c.name.trim();
    if (!o || nm === o.name) continue;
    s.confRenames ??= {};
    for (const [k, v] of Object.entries(s.confRenames)) if (v === o.name) s.confRenames[k] = nm;
    s.confRenames[o.name] = nm;
    delete s.confRenames[nm];
    const members = TEAMS.filter((t) => t.conference === nm).map((t) => t.id);
    const text = isIndependent(nm) ? `The independents now go by ${nm}` : `The ${o.name} is now the ${nm}`;
    renames.push({ id: c.key, name: `the ${o.name} (now the ${nm})`, teams: members, text });
  }
  if (s.realign) for (const [id, c] of Object.entries(s.realign)) s.realign[id] = to(c);
  for (const r of now) {
    const o = by.get(r.id)!;
    const renamed = r.school !== o.school || r.mascot !== o.mascot;
    const recolored = !sameColor(r.primary, o.primary) || !sameColor(r.secondary, o.secondary);
    if (renamed) {
      rebrands.push({ id: r.id, name: r.school, text: `The ${o.school} ${o.mascot} rebrand as the ${r.school} ${r.mascot}${recolored ? ', with new colors' : ''}` });
    } else if (recolored) rebrands.push({ id: r.id, name: r.school, text: `${r.school} unveils new colors` });
    if (r.conference === o.conference) continue;
    const live = teamById(r.id).conference;
    const dest = to(r.conference);
    if (dest === live) moves.push({ id: r.id, name: r.school, text: `${r.school} stays in ${confPhrase(live)} after all` });
    else if (isIndependent(dest)) moves.push({ id: r.id, name: r.school, text: `${r.school} will leave ${confPhrase(live)} and go independent in ${year}` });
    else moves.push({ id: r.id, name: r.school, text: `${r.school} will leave ${confPhrase(live)} and join ${confPhrase(dest)} in ${year}` });
    // The move, or its reversal.
    s.realign ??= {};
    if (dest === live) delete s.realign[r.id];
    else s.realign[r.id] = dest;
  }
  if (s.realign && !Object.keys(s.realign).length) delete s.realign;
  const week = s.week;
  const push = (items: { id: string; text: string; name: string }[], folded: (n: number, names: string) => string) => {
    if (!items.length) return;
    if (items.length <= REALIGN.fold) for (const i of items) s.news.push({ week, kind: 'league', teams: [i.id], text: i.text });
    else s.news.push({ week, kind: 'league', teams: items.map((i) => i.id), text: folded(items.length, list(items.map((i) => i.name))) });
  };
  if (renames.length <= REALIGN.fold) for (const r of renames) s.news.push({ week, kind: 'league', teams: r.teams, text: r.text });
  else s.news.push({ week, kind: 'league', teams: renames.flatMap((r) => r.teams), text: `CONFERENCE NAMES: ${renames.length} conferences take new names: ${list(renames.map((r) => r.name))}` });
  push(rebrands, (n, names) => `LEAGUE REBRAND: ${n} programs take new names or colors: ${names}`);
  push(moves, (n, names) => `CONFERENCE REALIGNMENT: ${n} programs change conferences in ${year}: ${names}`);
  return { rebrands: rebrands.length, moves: moves.length, renames: renames.length };
}

/**
 * The new season's moves (season.ts `newSeason`, before the schedule): the world in place takes them,
 * and the news opens the year. Nothing without `prev.realign`.
 */
export function applyRealign(prev: SeasonState, next: SeasonState): void {
  const moves = Object.entries(prev.realign ?? {}).filter(([id, c]) => TEAMS.some((t) => t.id === id && t.conference !== c));
  if (!moves.length) return;
  const from = new Map(moves.map(([id]) => [id, teamById(id).conference]));
  const edits: Record<string, TeamEdit> = Object.fromEntries(moves.map(([id, c]) => [id, { conference: c }]));
  if (applyEdits(edits).length) return;
  const items = moves.map(([id, c]) => {
    const school = teamById(id).school;
    const text = isIndependent(c) ? `${school} leaves ${confPhrase(from.get(id)!)} and opens ${next.year} as an independent` : `${school} officially joins ${confPhrase(c)}`;
    return { id, text, name: school };
  });
  const news: NewsItem[] = items.length <= REALIGN.fold
    ? items.map((i) => ({ week: 0, kind: 'league', teams: [i.id], text: i.text }))
    : [{ week: 0, kind: 'league', teams: items.map((i) => i.id), text: `REALIGNMENT DAY: ${items.length} programs open ${next.year} in new conferences: ${list(items.map((i) => i.name))}` }];
  next.news.push(...news);
}

/**
 * The newcomers' first seasons, once the conference races are decided (season.ts `selection`): a
 * newcomer that won its new conference makes its own headline, the rest a report card, one item
 * each or folded into one. Nothing when nobody moved.
 */
export function newcomerNews(s: SeasonState, week: number): NewsItem[] {
  const ids = TEAMS.filter((t) => joinedFrom(s, t.id)).map((t) => t.id);
  if (!ids.length) return [];
  const recs = records(s);
  const champs = champions(s);
  const out: NewsItem[] = [];
  const rest: { id: string; text: string; name: string; net: number }[] = [];
  for (const id of ids) {
    const t = teamById(id);
    const r = recs.get(id)!;
    if (champs.get(t.conference) === id) out.push({ week, kind: 'league', teams: [id], text: `${t.school} wins the ${t.conference} in its first season as a member` });
    else rest.push({ id, net: r.cw - r.cl, name: `${t.school} ${r.cw}-${r.cl}`, text: `${t.school} goes ${r.cw}-${r.cl} in its first ${t.conference} season${r.cw > r.cl ? ', a winning debut' : r.cw === 0 && r.cl ? ', winless in league play' : ''}` });
  }
  if (rest.length <= REALIGN.fold) out.push(...rest.map((i): NewsItem => ({ week, kind: 'league', teams: [i.id], text: i.text })));
  else out.push({ week, kind: 'league', teams: rest.map((i) => i.id), text: `REALIGNMENT REPORT CARD: the newcomers in conference play, best first: ${list(rest.sort((a, b) => b.net - a.net || a.name.localeCompare(b.name)).map((i) => i.name))}` });
  return out;
}
