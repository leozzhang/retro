import { FIRST_NAMES, LAST_NAMES } from './data/names';
import { PROFILES } from './data/fbs/profiles';
import { CONF_ABBR, type TeamProfile } from './data/fbs/profile';
import type { PastSeason, ProgramHistory } from './data/fbs/programHistory';
import { BOWLS } from './data/season/postseason';
import { CONF_RULES } from './data/season/conferences';
import { clamp, gauss, hashString, mulberry32, pick, type Rng } from './engine/math';

/**
 * The fictional world's program history through 2025 (docs/WORLD.md), written to data/fbs/history.ts by
 * `npm run worldhist`. Seeded, so a run gives the same file. Old history (titles, trophies, all-time records)
 * is drawn per team from its tier and prestige; 2014-2025 is played as seasons across the whole league, so
 * conference champions, playoff fields and national champions agree from one team's page to the next.
 */
export const WORLD_HISTORY = {
  seed: 2026,
  /** By tier 1..5: all-time games and win share, conference titles, bowl trips and their win share. */
  games: [1270, 1240, 1190, 950, 930],
  winPct: [0.69, 0.575, 0.535, 0.52, 0.48],
  confTitles: [25, 14, 10, 7, 6],
  bowlApps: [56, 38, 26, 14, 7],
  bowlWin: [0.54, 0.48, 0.48, 0.5, 0.4],
  /** Years the current head coach can have been there, by tier. */
  coachSpan: [10, 8, 6, 6, 4],
  /** Share of tier 4-5 programs that came up from a lower division with titles there. */
  fcsShare: 0.25,
  /** Old national titles: one a year from `natFrom` to 2013, to a program weighted by prestige ^ `natPow`. */
  natFrom: 1900,
  natPow: 9,
  /** Old top-award winners: one a year from `trophyFrom` to 2013, weighted by prestige ^ `trophyPow`. */
  trophyFrom: 1935,
  trophyPow: 6,
  /** Regular-season wins: mean from prestige, and the spread. */
  winsAt: (prestige: number) => 2.5 + (prestige / 100) * 8,
  winsSd: 2,
  /** Seasons played league-wide; the last five are each page's season-by-season rows. */
  simFrom: 2014,
  last: 2025,
  /** Playoff field: 4 teams through 2023, 12 after. */
  field: (y: number) => (y >= 2024 ? 12 : 4),
};

const W = WORLD_HISTORY;

interface SimYear {
  w: number;
  l: number;
  cw: number;
  cl: number;
  ap?: number;
  post: string[];
}

const name = (rng: Rng) => `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`;

/** One pick per year, to a program weighted by prestige ^ pow. */
function byYear(from: number, to: number, pow: number, rng: Rng, pool: TeamProfile[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  const wts = pool.map((p) => (p.prestige / 100) ** pow);
  const sum = wts.reduce((a, b) => a + b, 0);
  for (let y = from; y <= to; y++) {
    let r = rng() * sum;
    let i = 0;
    while (r > wts[i]) r -= wts[i++];
    const id = pool[Math.min(i, pool.length - 1)].id;
    out.set(id, [...(out.get(id) ?? []), y]);
  }
  return out;
}

/** 2014-2025 for every team: records, conference champions, the playoff and the bowls. */
function playSeasons(rng: Rng): Map<string, Map<number, SimYear>> {
  const out = new Map<string, Map<number, SimYear>>(PROFILES.map((p) => [p.id, new Map()]));
  for (let y = W.simFrom; y <= W.last; y++) {
    const rows = PROFILES.map((p) => {
      const w = clamp(Math.round(W.winsAt(p.prestige) + gauss(rng) * W.winsSd), 1, 12);
      const g = CONF_RULES[p.conference].confGames;
      const cw = clamp(Math.round((w / 12) * g + gauss(rng) * 0.8), Math.max(0, g - (12 - w)), Math.min(g, w));
      const row: SimYear = { w, l: 12 - w, cw, cl: g - cw, post: [] };
      out.get(p.id)!.set(y, row);
      return { p, row, score: w + p.prestige / 40 + rng() };
    });
    rows.sort((a, b) => b.score - a.score);
    rows.slice(0, 25).forEach((r, i) => (r.row.ap = i + 1));
    // Conference champions: the best record in each league.
    const champs = new Set<string>();
    for (const conf of new Set(PROFILES.map((p) => p.conference))) {
      if (!CONF_RULES[conf].champGame) continue;
      const top = rows.find((r) => r.p.conference === conf)!;
      champs.add(top.p.id);
      top.row.post.push(`W ${CONF_ABBR[conf]} TITLE`);
    }
    // The playoff: the top of the poll. Each game goes to the better team more often than not.
    const n = W.field(y);
    let alive = rows.slice(0, n);
    const lost = ['PLAYOFF R1', 'PLAYOFF QF', 'PLAYOFF SEMI', 'NATIONAL TITLE'];
    let round = n === 12 ? 0 : 2;
    if (n === 12) {
      // Seeds 1-4 sit out the first round.
      const [bye, play] = [alive.slice(0, 4), alive.slice(4)];
      const won = [];
      for (let i = 0; i < 4; i++) won.push(game(play[i], play[7 - i], rng, lost[0]));
      alive = [...bye, ...won];
      round = 1;
    }
    while (alive.length > 1) {
      const next = [];
      for (let i = 0; i < alive.length / 2; i++) next.push(game(alive[i], alive[alive.length - 1 - i], rng, lost[round]));
      alive = next;
      round++;
    }
    alive[0].row.post.push('W NATIONAL TITLE');
    alive[0].row.w++;
    // Bowls: six wins and not in the playoff, paired best first, two teams a bowl.
    const bowls = [...BOWLS];
    const eligible = rows.slice(n).filter((r) => r.row.w >= 6);
    for (let i = 0; i + 1 < eligible.length && bowls.length; i += 2) {
      const bowl = bowls.shift()!.name.toUpperCase();
      game(eligible[i], eligible[i + 1], rng, bowl);
      const winner = eligible[i].row.post.includes(`L ${bowl}`) ? eligible[i + 1] : eligible[i];
      winner.row.post.push(`W ${bowl}`);
    }
  }
  return out;
}

/** A playoff game: the winner moves on, the loser's season ends with `lost`. */
function game<T extends { p: TeamProfile; row: SimYear; score: number }>(a: T, b: T, rng: Rng, lost: string): T {
  const aWins = rng() < 0.5 + clamp((a.score - b.score) / 8, -0.3, 0.3);
  const [win, lose] = aWins ? [a, b] : [b, a];
  win.row.w++;
  lose.row.l++;
  lose.row.post.push(`L ${lost}`);
  return win;
}

/** Every program's history, by team id. */
export function worldHistory(): Record<string, ProgramHistory> {
  const rng = mulberry32(W.seed);
  const top = PROFILES.filter((p) => p.tier <= 3);
  const nat = byYear(W.natFrom, W.simFrom - 1, W.natPow, rng, top);
  const trophy = byYear(W.trophyFrom, W.simFrom - 1, W.trophyPow, rng, PROFILES);
  const seasons = playSeasons(rng);
  // Recent trophies: one a year to a team in that year's top five.
  for (let y = W.simFrom; y <= W.last; y++) {
    const top5 = PROFILES.filter((p) => (seasons.get(p.id)!.get(y)!.ap ?? 99) <= 5);
    const id = pick(rng, top5).id;
    trophy.set(id, [...(trophy.get(id) ?? []), y]);
  }
  const out: Record<string, ProgramHistory> = {};
  for (const p of [...PROFILES].sort((a, b) => a.id.localeCompare(b.id))) {
    const r = mulberry32(hashString(`history:${p.id}:${W.seed}`));
    const t = p.tier - 1;
    const sim = [...seasons.get(p.id)!.entries()];
    const games = Math.round(W.games[t] * (0.85 + r() * 0.3));
    const pct = clamp(W.winPct[t] + gauss(r) * 0.04, 0.35, 0.8);
    const ties = Math.round(games * 0.03 * r());
    const w = Math.round((games - ties) * pct);
    const won = (s: string) => sim.filter(([, y]) => y.post.includes(s)).map(([yr]) => yr);
    const simConf = sim.filter(([, y]) => y.post.some((s) => / TITLE$/.test(s) && !/NATIONAL/.test(s))).map(([yr]) => yr);
    const simBowls = sim.filter(([, y]) => y.post.some((s) => / BOWL$/.test(s)));
    const simBowlW = simBowls.filter(([, y]) => y.post.some((s) => /^W .* BOWL$/.test(s))).length;
    const confTitles = Math.max(simConf.length, Math.round(W.confTitles[t] * (0.5 + r())));
    const oldConf = confTitles - simConf.length;
    const apps = Math.max(simBowls.length, Math.round(W.bowlApps[t] * (0.6 + r() * 0.8)));
    const old = apps - simBowls.length;
    const oldW = Math.round(old * clamp(W.bowlWin[t] + gauss(r) * 0.08, 0.2, 0.75));
    const oldT = old - oldW > 3 && r() < 0.4 ? 1 : 0;
    const year = (from: number, to: number) => from + Math.floor(r() * (to - from + 1));
    const recent: PastSeason[] = sim
      .filter(([yr]) => yr > W.last - 5)
      .map(([yr, y]) => ({
        year: yr, conf: p.conference, w: y.w, l: y.l, cw: y.cw, cl: y.cl,
        ...(y.ap ? { ap: y.ap } : {}),
        ...(y.post.length ? { post: y.post.join(', ') } : {}),
      }));
    const h: ProgramHistory = {
      natTitles: [...(nat.get(p.id) ?? []), ...won('W NATIONAL TITLE')],
      confTitles,
      lastConf: simConf.length ? simConf[simConf.length - 1] : oldConf > 0 ? year(1960, W.simFrom - 1) : null,
      playoffs: sim.filter(([, y]) => y.post.some((s) => /PLAYOFF|NATIONAL TITLE/.test(s))).map(([yr]) => yr),
      bowls: {
        apps, w: oldW + simBowlW, l: old - oldW - oldT + simBowls.length - simBowlW, t: oldT,
        last: simBowls.length ? simBowls[simBowls.length - 1][0] : old > 0 ? year(1990, W.simFrom - 1) : null,
      },
      heisman: (trophy.get(p.id) ?? []).map((yr) => ({ name: name(r), year: yr })),
      allTime: { w, l: games - ties - w, t: ties },
      coachSince: W.last + 1 - Math.floor(r() * (W.coachSpan[t] + 1)),
      recent,
    };
    if (p.tier >= 4 && r() < W.fcsShare) {
      const n = 1 + Math.floor(r() * 3);
      h.fcsTitles = [...new Set(Array.from({ length: n }, () => year(1975, 2019)))].sort((a, b) => a - b);
    }
    out[p.id] = h;
  }
  return out;
}
