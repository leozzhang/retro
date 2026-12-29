import { getItem, loadItem, removeItem, setItem } from '../engine/storage';
import { DEFAULT, isTeamId } from './defaults';
import { activeWorld, applyWorld } from './apply';
import { loadLogos } from './logos';
import { checkWorld } from './validate';
import type { WorldFile } from './schema';

/**
 * The player's library of worlds (docs/WORLDFILE.md): an index, each world under its own key. Nothing is
 * "in use": a dynasty picks its world as it starts and keeps its own copy (`slot-world-N`, season/save.ts),
 * so deleting or changing a world never touches a save; the exhibition remembers the last one picked; the
 * title is always the default world.
 */
export const WORLDS_KEY = 'worlds';
/** Files the game exported, by name in the worlds folder: their hashes, so they don't show as new there. */
export const SEEN_KEY = 'worlds-seen';
/** The exhibition's world (an id), or none for the default. */
export const EXHIBITION_KEY = 'exhibition-world';
/** The world in use before worlds became per dynasty; cleared at boot. */
const OLD_ACTIVE_KEY = 'world-active';
const worldKey = (id: string) => `world-${id}`;

export interface WorldEntry {
  id: string;
  name: string;
  author: string;
  /** What it changes, in a line. */
  summary: string;
  /** The file it came from (a name in the worlds folder, or just the file's name) and its hash. */
  source?: string;
  hash?: string;
}

/** A world file as read: its text, and logos by team id (PNG data URLs). */
export interface WorldSource {
  name: string;
  text: string;
  logos: Record<string, string>;
}

export function listWorlds(): WorldEntry[] {
  try {
    return JSON.parse(getItem(WORLDS_KEY) ?? '[]') as WorldEntry[];
  } catch {
    return [];
  }
}

/** What a world changes, in a line: "138 TEAMS RENAMED, 11 CONFERENCES, 32 BOWLS, 138 COACHES, 4 LOGOS". */
export function worldSummary(w: WorldFile): string {
  const teams = Object.entries(w.teams ?? {}).filter(([id]) => isTeamId(id));
  const renamed = teams.filter(([id, t]) => {
    const p = DEFAULT.profiles.find((x) => x.id === id)!;
    return (t.school && t.school !== p.school) || (t.mascot && t.mascot !== p.mascot);
  }).length;
  const n = (k: 'coach' | 'logo' | 'roster') => teams.filter(([, t]) => t[k]).length;
  const count = (k: number, one: string, many: string) => k && `${k} ${k === 1 ? one : many}`;
  const parts = [
    count(renamed, 'TEAM RENAMED', 'TEAMS RENAMED'),
    w.conferences && count(w.conferences.length, 'CONFERENCE', 'CONFERENCES'),
    w.bowls && count(w.bowls.length, 'BOWL', 'BOWLS'),
    count(n('coach'), 'COACH', 'COACHES'),
    count(n('roster'), 'ROSTER', 'ROSTERS'),
    count(n('logo'), 'LOGO', 'LOGOS'),
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'SMALL CHANGES';
}

/** A short hash of a file as read (FNV-1a over the text and the logos), to tell a changed file from the one added. */
export function sourceHash(s: { text: string; logos?: Record<string, string> }): string {
  let h = 0x811c9dc5;
  const feed = (t: string) => {
    for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193);
  };
  feed(s.text);
  for (const k of Object.keys(s.logos ?? {}).sort()) feed(`|${k}:${s.logos![k]}`);
  return (h >>> 0).toString(36);
}

/** Adds a checked world to the library, or replaces `replace` (keeping its id and place). */
export function installWorld(w: WorldFile, from?: { source: string; hash: string }, replace?: string): WorldEntry {
  const slug = w.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'world';
  const list = listWorlds();
  const old = replace ? list.find((e) => e.id === replace) : undefined;
  const id = old?.id ?? `${slug}-${Date.now().toString(36)}`;
  const entry: WorldEntry = { id, name: w.name, author: w.author ?? '', summary: worldSummary(w), ...from };
  setItem(worldKey(id), JSON.stringify(w));
  setItem(WORLDS_KEY, JSON.stringify(old ? list.map((e) => (e.id === id ? entry : e)) : [...list, entry]));
  return entry;
}

export function deleteWorld(id: string): void {
  removeItem(worldKey(id));
  setItem(WORLDS_KEY, JSON.stringify(listWorlds().filter((e) => e.id !== id)));
  if (getItem(EXHIBITION_KEY) === id) removeItem(EXHIBITION_KEY);
}

/** An installed world, checked again (a newer game may read it differently); null if it's gone or no longer passes. */
export async function loadWorld(id: string): Promise<WorldFile | null> {
  const raw = await loadItem(worldKey(id));
  if (!raw) return null;
  try {
    return checkWorld(JSON.parse(raw)).world ?? null;
  } catch {
    return null;
  }
}

/** Puts a world in place: the data, then its logos (in the background, in a browser). */
export function useWorld(w: WorldFile | null): void {
  if (w === activeWorld()) return;
  applyWorld(w);
  loadLogos(w);
}

/** At boot, after `initStore`: worlds are per dynasty now, so the old world in use goes. */
export function bootWorld(): void {
  removeItem(OLD_ACTIVE_KEY);
}

function seen(): Record<string, string> {
  try {
    return JSON.parse(getItem(SEEN_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

/**
 * The game wrote `name` (an export of world `id`, or of the default): it isn't news when the folder is
 * scanned, and once edited it shows as that world CHANGED, so adding it replaces the world.
 */
export function noteExported(name: string, text: string, id: string | null): void {
  setItem(SEEN_KEY, JSON.stringify({ ...seen(), [name]: sourceHash({ text }) }));
  if (id) setItem(WORLDS_KEY, JSON.stringify(listWorlds().map((e) => (e.id === id ? { ...e, source: name } : e))));
}

/** A file in the worlds folder that isn't in the library as it is: new, or changed since it was added. */
export interface FolderRow {
  file: WorldSource;
  hash: string;
  /** The library entry it came from, when changed. */
  replaces?: WorldEntry;
}

/** The folder's files that are news: not in the library, and not an export the game wrote unchanged. */
export function folderRows(files: WorldSource[]): FolderRow[] {
  const lib = listWorlds();
  const wrote = seen();
  const out: FolderRow[] = [];
  for (const file of files) {
    const hash = sourceHash(file);
    if (lib.some((e) => e.hash === hash) || wrote[file.name] === hash) continue;
    out.push({ file, hash, replaces: lib.find((e) => e.source === file.name) });
  }
  return out;
}

/** The exhibition's world: the last one picked there, if it's still in the library. */
export function exhibitionWorldId(): string | null {
  const id = getItem(EXHIBITION_KEY);
  return id && listWorlds().some((e) => e.id === id) ? id : null;
}

export function setExhibitionWorld(id: string | null): void {
  if (id) setItem(EXHIBITION_KEY, id);
  else removeItem(EXHIBITION_KEY);
}
