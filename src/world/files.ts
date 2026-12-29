import { isTeamId } from './defaults';
import { checkWorld, type WorldCheck } from './validate';
import type { WorldFile } from './schema';

/**
 * Reading and writing world files (docs/WORLDFILE.md): the desktop app's file dialogs (electron/preload.cjs),
 * or in a browser a file picker and a download. Logos can come as PNGs named by team id (`alabama.png`)
 * next to the file, in a `logos/` folder (desktop) or picked along with it (browser); they're folded into
 * the world, so it's one file from then on.
 */
interface Picked {
  name: string;
  text: string;
  /** Team id to PNG data URL. */
  logos: Record<string, string>;
}

interface DesktopWorlds {
  open(): Promise<{ name: string; text: string; logos: Record<string, string> } | null>;
  save(name: string, text: string): Promise<boolean>;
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

/** Asks for a world file. Null if the player backed out. */
export async function pickWorldFile(): Promise<Picked | null> {
  const d = desktop();
  if (d) {
    const r = await d.open();
    return r && { ...r, logos: Object.fromEntries(Object.entries(r.logos).map(([id, b64]) => [id, `data:image/png;base64,${b64}`])) };
  }
  return pickInBrowser();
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

/** Saves a world as one file. False if it wasn't saved. */
export async function saveWorldFile(w: WorldFile): Promise<boolean> {
  const name = `${w.name.replace(/[^A-Za-z0-9 _-]+/g, '').trim() || 'world'}.bcfworld.json`;
  const text = JSON.stringify(w, null, 1);
  const d = desktop();
  if (d) return d.save(name, text);
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
