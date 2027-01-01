import { getItem, loadItem, removeItem, setItem } from '../engine/storage';
import { teamById, teamColors, type Team, type TeamColors } from '../data/teams';
import { DEFAULT } from '../world/defaults';
import { activeWorld } from '../world/apply';
import { checkWorld } from '../world/validate';
import type { WorldFile } from '../world/schema';
import { latestPoll, rankIn } from './polls';
import { phaseLabel } from './season';
import { records, recordText } from './standings';
import { STAT_KEYS } from './stats';
import type { PlayerLine, SeasonState } from './types';

/** Bump when `SeasonState` changes shape; older saves are ignored. */
export const SAVE_VERSION = 1;
/** The single save from before dynasty slots; `migrateLegacySave` moves it into slot 1. */
export const SEASON_KEY = `season-v${SAVE_VERSION}`;

/**
 * Dynasty saves, numbered from 1: at most this many (a save is a few MB and grows each season). The
 * first three were the old fixed slots and keep their keys.
 */
export const SLOTS = 20;
/** A slot's season: loaded only when it's picked (`loadSlot`). */
const slotKey = (slot: number) => `season-v${SAVE_VERSION}-${slot}`;
/** A slot's summary for the save-slot cards: small, so every slot's is preloaded at boot. */
const metaKey = (slot: number) => `slot-v${SAVE_VERSION}-${slot}`;

/** The storage keys `initStore` must load at boot. */
export const BOOT_KEYS = [SEASON_KEY, ...Array.from({ length: SLOTS }, (_, i) => metaKey(i + 1))];

/** What a save-slot card shows, written with every save. */
export interface SlotMeta {
  teamId: string;
  /** The school's name in the dynasty's world, which may not be the one in use when the cards are drawn. */
  school?: string;
  mascot?: string;
  colors?: TeamColors;
  /** The dynasty's world (docs/WORLDFILE.md), if not the default. */
  world?: string;
  year: number;
  phase: string;
  record: string;
  rank: number;
  /** Seasons played in this dynasty, counting the current one. */
  seasons: number;
  savedAt: number;
}

/** Box-score lines are mostly zeros; saves leave them out (a full season is about 2.8 MB with them). */
function mapLines(state: SeasonState, f: (l: PlayerLine) => PlayerLine): SeasonState {
  return {
    ...state,
    games: state.games.map((g) => (g.result ? { ...g, result: { ...g.result, box: { ...g.result.box, players: g.result.box.players.map(f) } } } : g)),
  };
}

export function packSeason(state: SeasonState): string {
  return JSON.stringify(mapLines(state, (l) => {
    const out: Partial<PlayerLine> = { ...l };
    for (const k of STAT_KEYS) if (!out[k]) delete out[k];
    return out as PlayerLine;
  }));
}

export function unpackSeason(raw: string): SeasonState {
  const s = mapLines(JSON.parse(raw) as SeasonState, (l) => {
    const out = { ...l };
    // Rounded: saves from before the live game's CPU drives started on a whole yard have fractions.
    for (const k of STAT_KEYS) out[k] = Math.round(out[k] ?? 0);
    return out;
  });
  for (const g of s.games) {
    for (const tl of g.result ? [g.result.box.home, g.result.box.away] : []) {
      for (const k of Object.keys(tl) as (keyof typeof tl)[]) tl[k] = Math.round(tl[k]);
    }
  }
  return s;
}

function parse(raw: string | null): SeasonState | null {
  if (!raw) return null;
  try {
    const s = unpackSeason(raw);
    if (s.version !== SAVE_VERSION) return null;
    // The staff always recruits now (docs/RECRUIT_PLAN.md): the old delegation switches are gone.
    const d = s.config.delegate as { recruiting?: boolean; portal?: boolean };
    delete d.recruiting;
    delete d.portal;
    return s;
  } catch {
    return null;
  }
}

export function metaOf(s: SeasonState): SlotMeta {
  const u = s.config.userTeamId;
  return {
    teamId: u, school: teamById(u).school, mascot: teamById(u).mascot, colors: teamById(u).colors, ...(activeWorld() ? { world: activeWorld()!.name } : {}), year: s.year, phase: phaseLabel(s), record: recordText(records(s).get(u)!), rank: rankIn(latestPoll(s, 'ap'), u),
    // The current season is in `history` once it's over, so count it once.
    seasons: s.history.filter((h) => h.year !== s.year).length + 1, savedAt: Date.now(),
  };
}

/** Store the season in its slot. The write happens in the background; a failure is reported by `onStoreError`. */
export function saveSlot(slot: number, state: SeasonState): void {
  setItem(slotKey(slot), packSeason(state));
  setItem(metaKey(slot), JSON.stringify(metaOf(state)));
}

/**
 * The user's team as the slot's dynasty knows it: the names and colors of its own world, whatever world is in
 * use. A save from before world files has neither, and is in the default world.
 */
export function slotTeam(m: SlotMeta): Team {
  const t = teamById(m.teamId);
  if (m.colors) return { ...t, school: m.school ?? t.school, mascot: m.mascot ?? t.mascot, colors: m.colors };
  const p = m.world ? undefined : DEFAULT.profiles.find((x) => x.id === m.teamId);
  if (p) return { ...t, school: p.school, mascot: p.mascot, abbr: p.abbr, colors: teamColors(p), profile: p };
  return { ...t, school: m.school ?? t.school, mascot: m.mascot ?? t.mascot };
}

export function slotMeta(slot: number): SlotMeta | null {
  const raw = getItem(metaKey(slot));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SlotMeta;
  } catch {
    return null;
  }
}

export async function loadSlot(slot: number): Promise<SeasonState | null> {
  return parse(await loadItem(slotKey(slot)));
}

export function deleteSlot(slot: number): void {
  removeItem(slotKey(slot));
  removeItem(metaKey(slot));
  removeItem(worldKey(slot));
  removeItem(libKey(slot));
}

/** A slot's world (docs/WORLDFILE.md): a copy kept with the dynasty, so it always loads in the world it began in. */
const worldKey = (slot: number) => `slot-world-v${SAVE_VERSION}-${slot}`;

/** Keeps the dynasty's world with its slot, once, as it starts (null: the default world). */
export function pinSlotWorld(slot: number, w: WorldFile | null): void {
  if (w) setItem(worldKey(slot), JSON.stringify(w));
  else removeItem(worldKey(slot));
}

/** The library entry (world/store.ts) of the world the dynasty made in EDIT THE LEAGUE, by slot. */
const libKey = (slot: number) => `slot-worldlib-v1-${slot}`;

export async function loadSlotWorldLib(slot: number): Promise<string | null> {
  return loadItem(libKey(slot));
}

export function setSlotWorldLib(slot: number, id: string): void {
  setItem(libKey(slot), id);
}

/** The slot's world, or null for the default (and for every slot from before worlds). */
export async function loadSlotWorld(slot: number): Promise<WorldFile | null> {
  const raw = await loadItem(worldKey(slot));
  if (!raw) return null;
  try {
    return checkWorld(JSON.parse(raw)).world ?? null;
  } catch {
    return null;
  }
}

/** The slots in use, most recently played first (the DYNASTY page's list). */
export function usedSlots(): number[] {
  const used: { slot: number; at: number }[] = [];
  for (let i = 1; i <= SLOTS; i++) {
    const m = slotMeta(i);
    if (m) used.push({ slot: i, at: m.savedAt });
  }
  return used.sort((a, b) => b.at - a.at || a.slot - b.slot).map((u) => u.slot);
}

/** The slot saved most recently (the main menu's CONTINUE), or 0 if every slot is empty. */
export function latestSlot(): number {
  let best = 0;
  let at = -Infinity;
  for (let i = 1; i <= SLOTS; i++) {
    const m = slotMeta(i);
    if (m && m.savedAt > at) {
      best = i;
      at = m.savedAt;
    }
  }
  return best;
}

/** The first empty slot, or 0 if they're all used. */
export function freeSlot(): number {
  for (let i = 1; i <= SLOTS; i++) if (!slotMeta(i)) return i;
  return 0;
}

/** A save from before slots moves into the first free slot (slot 1 on a fresh install). Call once at boot, after `initStore`. */
export function migrateLegacySave(): void {
  const s = parse(getItem(SEASON_KEY));
  const slot = freeSlot();
  if (!s || !slot) return;
  saveSlot(slot, s);
  removeItem(SEASON_KEY);
}
