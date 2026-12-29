import { isTeamId } from './defaults';
import { checkWorld, type WorldCheck } from './validate';
import type { WorldFile } from './schema';
import type { WorldSource } from './store';

/**
 * Reading and writing world files (docs/WORLDFILE.md): the desktop app's file dialogs and its worlds folder
 * (electron/preload.cjs), or in a browser a file picker and a download. Logos can come as PNGs named by team
 * id (`alabama.png`) next to the file, in a `logos/` folder (desktop) or picked along with it (browser);
 * they're folded into the world, so it's one file from then on.
 */
type Picked = WorldSource;

/** Logos come from the desktop app as base64. */
type Raw = { name: string; text: string; logos: Record<string, string> };

interface DesktopWorlds {
  open(): Promise<Raw | null>;
  /** The saved file's name (relative to the worlds folder when it's in it), or null if not saved. */
  save(name: string, text: string): Promise<string | null>;
  /** Every world file in the worlds folder (a file at the top, or a folder with one file and its logos/). */
  scan(): Promise<Raw[]>;
  /** Opens the worlds folder in the system's file browser; an error message, or empty when it opened. */
  folder(): Promise<string>;
  /** Writes the schema and the guide into the worlds folder. */
  setup(files: { name: string; text: string }[]): Promise<void>;
}

const desktop = (): DesktopWorlds | undefined =>
  typeof window === 'undefined' ? undefined : (window as unknown as { gridironWorlds?: DesktopWorlds }).gridironWorlds;

const readAs = (f: File, how: 'text' | 'url') =>
  new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => fail(r.error);
    if (how === 'text') r.readAsText(f);
    else r.readAsDataURL(f);
  });

async function pickInBrowser(): Promise<Picked | null> {
  const input = document.createElement('input');
  input.type = 'file';
  input.multiple = true;
  input.accept = '.json,.png,application/json,image/png';
  const files = await new Promise<File[]>((ok) => {
    input.onchange = () => ok([...(input.files ?? [])]);
    input.addEventListener('cancel', () => ok([]));
    input.click();
  });
  const json = files.find((f) => f.name.toLowerCase().endsWith('.json'));
  if (!json) return null;
  const logos: Record<string, string> = {};
  for (const f of files) if (f.name.toLowerCase().endsWith('.png')) logos[f.name.slice(0, -4).toLowerCase()] = await readAs(f, 'url');
  return { name: json.name, text: await readAs(json, 'text'), logos };
}

const fromRaw = (r: Raw): Picked => ({ ...r, logos: Object.fromEntries(Object.entries(r.logos).map(([id, b64]) => [id, `data:image/png;base64,${b64}`])) });

/** Asks for a world file. Null if the player backed out. */
export async function pickWorldFile(): Promise<Picked | null> {
  const d = desktop();
  if (d) {
    const r = await d.open();
    return r && fromRaw(r);
  }
  return pickInBrowser();
}

/** The desktop app has a worlds folder; a browser doesn't. */
export const hasWorldsFolder = (): boolean => !!desktop();

/** The worlds folder's files (none in a browser). */
export async function scanWorldsFolder(): Promise<Picked[]> {
  const d = desktop();
  return d ? (await d.scan()).map(fromRaw) : [];
}

export async function openWorldsFolder(): Promise<boolean> {
  try {
    const err = await desktop()?.folder();
    return !err;
  } catch {
    return false;
  }
}

/** Puts the schema and the guide in the worlds folder (desktop; at boot). */
export async function setupWorldsFolder(files: { name: string; text: string }[]): Promise<void> {
  await desktop()?.setup(files);
}

/** Reads a picked file: its JSON, its logos folded in, and the check. */
export function readPicked(p: Picked): WorldCheck {
  let raw: unknown;
  try {
    raw = JSON.parse(p.text);
  } catch (e) {
    return { errors: [`${p.name.toUpperCase()} ISN'T VALID JSON: ${String((e as Error).message).toUpperCase()}`], clamps: [], warnings: [] };
  }
  if (raw && typeof raw === 'object' && Object.keys(p.logos).length) {
    const w = raw as Partial<WorldFile>;
    w.teams ??= {};
    for (const [id, url] of Object.entries(p.logos)) if (isTeamId(id)) w.teams[id] = { ...w.teams[id], logo: w.teams[id]?.logo ?? url };
  }
  return checkWorld(raw);
}

/** Saves a world as one file: the saved name and its text, or null if it wasn't saved. */
export async function saveWorldFile(w: WorldFile): Promise<{ name: string; text: string } | null> {
  const name = `${w.name.replace(/[^A-Za-z0-9 _-]+/g, '').trim() || 'world'}.bcfworld.json`;
  const text = JSON.stringify(w, null, 1);
  const d = desktop();
  if (d) {
    const saved = await d.save(name, text);
    return saved ? { name: saved, text } : null;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { name, text };
}
