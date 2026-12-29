import { getItem, loadItem, removeItem, setItem } from '../engine/storage';
import { DEFAULT, isTeamId } from './defaults';
import { activeWorld, applyWorld } from './apply';
import { loadLogos } from './logos';
import { checkWorld } from './validate';
import type { WorldFile } from './schema';

/**
 * Installed worlds (docs/WORLDFILE.md): an index, each world under its own key, and the one in use on
 * the title and in exhibitions. A dynasty keeps its own copy (`slot-world-N`, season/save.ts), so deleting
 * or changing a world never touches a save.
 */
export const WORLDS_KEY = 'worlds';
export const ACTIVE_KEY = 'world-active';
const worldKey = (id: string) => `world-${id}`;

export interface WorldEntry {
  id: string;
  name: string;
  author: string;
  /** What it changes, in a line. */
  summary: string;
}

/** The world in use outside a dynasty, kept in memory so going back to the title applies it at once. */
let active: { id: string; world: WorldFile } | null = null;

export function listWorlds(): WorldEntry[] {
  try {
    return JSON.parse(getItem(WORLDS_KEY) ?? '[]') as WorldEntry[];
  } catch {
    return [];
  }
}

export function activeWorldId(): string | null {
  return active?.id ?? null;
}

/** What a world changes, in a line: "138 TEAMS, 11 CONFERENCES, 32 BOWLS, 138 COACHES, 4 LOGOS". */
export function worldSummary(w: WorldFile): string {
  const teams = Object.entries(w.teams ?? {}).filter(([id]) => isTeamId(id));
  const renamed = teams.filter(([id, t]) => {
    const p = DEFAULT.profiles.find((x) => x.id === id)!;
    return (t.school && t.school !== p.school) || (t.mascot && t.mascot !== p.mascot);
  }).length;
  const n = (k: 'coach' | 'logo' | 'roster') => teams.filter(([, t]) => t[k]).length;
  const parts = [
    renamed && `${renamed} TEAMS RENAMED`,
    w.conferences && `${w.conferences.length} CONFERENCES`,
    w.bowls && `${w.bowls.length} BOWLS`,
    n('coach') && `${n('coach')} COACHES`,
    n('roster') && `${n('roster')} ROSTERS`,
    n('logo') && `${n('logo')} LOGOS`,
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'SMALL CHANGES';
}

/** Adds a checked world to the index and makes it the active world. */
export function installWorld(w: WorldFile): WorldEntry {
  const slug = w.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'world';
  const id = `${slug}-${Date.now().toString(36)}`;
  const entry = { id, name: w.name, author: w.author ?? '', summary: worldSummary(w) };
  setItem(worldKey(id), JSON.stringify(w));
  setItem(WORLDS_KEY, JSON.stringify([...listWorlds(), entry]));
  return entry;
}

export function deleteWorld(id: string): void {
  removeItem(worldKey(id));
  setItem(WORLDS_KEY, JSON.stringify(listWorlds().filter((e) => e.id !== id)));
  if (active?.id === id) void useActiveWorld(null);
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

/** Makes `id` the active world (null: the default) and applies it. */
export async function useActiveWorld(id: string | null): Promise<void> {
  const world = id ? await loadWorld(id) : null;
  active = id && world ? { id, world } : null;
  if (active) setItem(ACTIVE_KEY, active.id);
  else removeItem(ACTIVE_KEY);
  useWorld(active?.world ?? null);
}

/** At boot, after `initStore`: the world last in use. */
export async function bootWorld(): Promise<void> {
  const id = getItem(ACTIVE_KEY);
  if (id) await useActiveWorld(id);
}

/** Back to the active world (leaving a dynasty for the title). */
export function restoreActiveWorld(): void {
  useWorld(active?.world ?? null);
}
