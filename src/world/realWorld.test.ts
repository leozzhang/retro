import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Standout, TeamProfile } from '../data/fbs/profile';
import type { ProgramHistory } from '../data/fbs/programHistory';
import type { ConferenceRules } from '../data/season/conferences';
import type { BowlDef } from '../data/season/postseason';
import type { Rivalry } from '../data/season/rivalries';
import { checkWorld } from './validate';
import { AWARD_KEYS, WORLD_FORMAT, WORLD_VERSION, type WorldFile, type WorldName, type WorldTeam } from './schema';

/**
 * `npm run realworld`: a world file of the real 2026 FBS for local testing (docs/WORLDFILE.md), built from
 * the reference tag (docs/WORLD.md) and the research in worlds-private/research/. It writes only to the
 * gitignored worlds-private/ (the file and real-fbs-2026.txt, the import check) and holds no real names itself. Never commit or ship its output.
 */
const TAG = 'real-world-2026';
const OUT = resolve('worlds-private');
const FILES: Record<string, string> = {
  profile: 'src/data/fbs/profile.ts',
  profiles: 'src/data/fbs/profiles.ts',
  history: 'src/data/fbs/history.ts',
  postseason: 'src/data/season/postseason.ts',
  rivalries: 'src/data/season/rivalries.ts',
  conferences: 'src/data/season/conferences.ts',
  awards: 'src/season/awards.ts',
};

interface Extras {
  coaches: Record<string, WorldName>;
  verify: string[];
  confAbbr: Record<string, string>;
  labels: WorldFile['labels'];
  trophyShort: string;
  worldName: string;
}

describe.runIf(process.env.npm_lifecycle_event === 'realworld')('real world', () => {
  it('writes worlds-private/real-fbs-2026.bcfworld.json', async () => {
    const tagDir = join(OUT, '.tag');
    mkdirSync(tagDir, { recursive: true });
    const src: Record<string, string> = {};
    for (const [k, f] of Object.entries(FILES)) {
      src[k] = execFileSync('git', ['show', `${TAG}:${f}`], { encoding: 'utf8', maxBuffer: 64 << 20 });
      if (k !== 'awards') writeFileSync(join(tagDir, `${k}.ts`), src[k]);
    }
    const load = (k: string) => import(/* @vite-ignore */ join(tagDir, `${k}.ts`));
    const { CONFERENCES } = (await load('profile')) as { CONFERENCES: string[] };
    const { PROFILES } = (await load('profiles')) as { PROFILES: TeamProfile[] };
    const { TEAM_HISTORY } = (await load('history')) as { TEAM_HISTORY: Record<string, ProgramHistory> };
    const { BOWLS } = (await load('postseason')) as { BOWLS: BowlDef[] };
    const { RIVALRIES } = (await load('rivalries')) as { RIVALRIES: Rivalry[] };
    const { CONF_RULES } = (await load('conferences')) as { CONF_RULES: Record<string, ConferenceRules> };
    const awards = Object.fromEntries([...src.awards.matchAll(/\{ id: '(\w+)', name: (['"])(.*?)\2/g)].map((m) => [m[1], m[3]]));
    const ex = JSON.parse(readFileSync(join(OUT, 'research', 'real-extras.json'), 'utf8')) as Extras;

    const logos = new Map<string, string>();
    const logoDir = join(OUT, 'logos');
    if (existsSync(logoDir))
      for (const f of readdirSync(logoDir)) if (f.endsWith('.png')) logos.set(f.slice(0, -4), `data:image/png;base64,${readFileSync(join(logoDir, f)).toString('base64')}`);

    const teams: Record<string, WorldTeam> = {};
    for (const p of PROFILES) {
      teams[p.id] = {
        school: p.school, mascot: p.mascot, abbr: p.abbr, conference: p.conference,
        colors: { ...p.colors }, tier: p.tier, prestige: p.prestige, target: { ...p.target }, offense: { ...p.offense }, units: { ...p.units },
        standouts: p.standouts.map((x) => {
          const { note: _n, ...s } = x as Standout & { note?: string };
          return s;
        }),
        ...(ex.coaches[p.id] ? { coach: ex.coaches[p.id] } : {}),
        ...(logos.has(p.id) ? { logo: logos.get(p.id) } : {}),
        ...(TEAM_HISTORY[p.id] ? { history: TEAM_HISTORY[p.id] } : {}),
      };
    }
    const world: WorldFile = {
      format: WORLD_FORMAT,
      version: WORLD_VERSION,
      name: ex.worldName,
      author: 'local test file',
      description: 'For testing only. Never share or ship.',
      labels: ex.labels,
      awards: Object.fromEntries(Object.entries(awards).map(([id, name]) => [AWARD_KEYS[id], id === 'heisman' ? { name, short: ex.trophyShort } : { name }])),
      conferences: CONFERENCES.map((c) => ({
        name: c, abbr: ex.confAbbr[c] ?? c.slice(0, 3).toUpperCase(), confGames: CONF_RULES[c].confGames, champGame: CONF_RULES[c].champGame,
        ...(CONF_RULES[c].confGames === 0 && !CONF_RULES[c].champGame ? { independent: true } : {}),
      })),
      teams,
      bowls: BOWLS.map((b) => ({ name: b.name, tieIns: [...b.tieIns] })),
      rivalries: RIVALRIES.map((r) => ({ ...r })),
    };
    const c = checkWorld(world);
    const lines = [
      `real world: ${PROFILES.length} teams, ${Object.keys(ex.coaches).length} head coaches (${ex.verify.length} to verify: ${ex.verify.join(', ')}), ${logos.size} logos`,
      ...c.errors.map((e) => `ERROR ${e}`), ...c.clamps.map((e) => `CLAMP ${e}`), ...c.warnings.map((e) => `WARN  ${e}`),
    ];
    writeFileSync(join(OUT, 'real-fbs-2026.txt'), `${lines.join('\n')}\n`);
    expect(c.errors).toEqual([]);
    writeFileSync(join(OUT, 'real-fbs-2026.bcfworld.json'), JSON.stringify(c.world, null, 1));
  });
});
