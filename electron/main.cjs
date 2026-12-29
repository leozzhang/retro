// The desktop app's main process: one game window, plus file storage for saves (src/engine/storage.ts).
// In dev (`npm run app`) the window loads the Vite dev server at VITE_DEV_URL; packaged, it loads dist/.
const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const KEY_RE = /^[a-z0-9-]+$/;

/** Saves live in the user's app data folder (%APPDATA%/Barely College Football/saves on Windows). */
function saveFile(key) {
  if (typeof key !== 'string' || !KEY_RE.test(key)) throw new Error(`bad storage key: ${key}`);
  return path.join(app.getPath('userData'), 'saves', `${key}.bin`);
}

async function exists(file) {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

ipcMain.handle('store:read', async (_e, key) => {
  try {
    return await fs.readFile(saveFile(key));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
});

// Atomic: write a temp file, keep the last good save as .bak, then rename the temp into place.
// A crash mid-write leaves either the old save or the new one, never half of one.
ipcMain.handle('store:write', async (_e, key, data) => {
  const file = saveFile(key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await fs.writeFile(tmp, data);
  if (await exists(file)) await fs.copyFile(file, `${file}.bak`);
  await fs.rename(tmp, file);
});

ipcMain.handle('store:remove', async (_e, key) => {
  await fs.rm(saveFile(key), { force: true });
});

// World files (src/world/files.ts, docs/WORLDFILE.md): the player picks one; PNG logos named by team id in a
// logos/ folder next to it come along (base64), so the game folds them into the one file it keeps.
const LOGO_RE = /^[a-z0-9]+\.png$/;
const LOGO_MAX_BYTES = 256 * 1024;

/**
 * The worlds folder, where players keep and share world files: Documents/Barely College Football/Worlds.
 * The game lists what's in it on the WORLDS page; exports and imports start there.
 */
function worldsDir() {
  return path.join(app.getPath('documents'), 'Barely College Football', 'Worlds');
}

/** The files the game itself writes into the folder (the schema and the guide). */
const SETUP_FILES = new Set(['bcf-world.schema.json', 'HOW TO MAKE A WORLD.txt']);
const WORLD_MAX_BYTES = 8 * 1024 * 1024;

/** PNG logos named by team id in a logos/ folder, as base64. */
async function readLogos(dir) {
  const logos = {};
  if (!(await exists(dir))) return logos;
  for (const f of await fs.readdir(dir)) {
    if (!LOGO_RE.test(f)) continue;
    const data = await fs.readFile(path.join(dir, f));
    if (data.length <= LOGO_MAX_BYTES) logos[f.slice(0, -4)] = data.toString('base64');
  }
  return logos;
}

const isWorldJson = (f) => f.toLowerCase().endsWith('.json') && !SETUP_FILES.has(f);

ipcMain.handle('worlds:open', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  await fs.mkdir(worldsDir(), { recursive: true });
  const r = await dialog.showOpenDialog(win, { title: 'Import a world file', defaultPath: worldsDir(), properties: ['openFile'], filters: [{ name: 'World files', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths.length) return null;
  const file = r.filePaths[0];
  const text = await fs.readFile(file, 'utf8');
  const logos = await readLogos(path.join(path.dirname(file), 'logos'));
  const rel = path.relative(worldsDir(), file);
  const name = rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel.split(path.sep).join('/') : path.basename(file);
  return { name, text, logos };
});

// Each world file at the top of the folder (its logos embedded), and each subfolder holding one world file
// with a logos/ folder beside it. Names are relative to the folder, with / between parts.
ipcMain.handle('worlds:scan', async () => {
  const dir = worldsDir();
  if (!(await exists(dir))) return [];
  const out = [];
  for (const ent of await fs.readdir(dir, { withFileTypes: true })) {
    try {
      if (ent.isFile() && isWorldJson(ent.name)) {
        const file = path.join(dir, ent.name);
        if ((await fs.stat(file)).size > WORLD_MAX_BYTES) continue;
        out.push({ name: ent.name, text: await fs.readFile(file, 'utf8'), logos: {} });
      } else if (ent.isDirectory() && ent.name !== 'logos') {
        const sub = path.join(dir, ent.name);
        const json = (await fs.readdir(sub)).find(isWorldJson);
        if (!json || (await fs.stat(path.join(sub, json))).size > WORLD_MAX_BYTES) continue;
        out.push({ name: `${ent.name}/${json}`, text: await fs.readFile(path.join(sub, json), 'utf8'), logos: await readLogos(path.join(sub, 'logos')) });
      }
    } catch (err) {
      console.error('could not read a world in the folder', ent.name, err);
    }
  }
  return out;
});

ipcMain.handle('worlds:folder', async () => {
  await fs.mkdir(worldsDir(), { recursive: true });
  // openPath resolves to an error message, empty when the folder opened.
  return shell.openPath(worldsDir());
});

ipcMain.handle('worlds:setup', async (_e, files) => {
  if (!Array.isArray(files)) return;
  await fs.mkdir(worldsDir(), { recursive: true });
  for (const f of files) {
    if (!f || !SETUP_FILES.has(f.name) || typeof f.text !== 'string') continue;
    const file = path.join(worldsDir(), f.name);
    const now = (await exists(file)) ? await fs.readFile(file, 'utf8') : null;
    if (now !== f.text) await fs.writeFile(file, f.text, 'utf8');
  }
});

// Export: the dialog opens in the worlds folder. Returns the saved file's name (relative to the folder when
// it's in it, as the scan names it), or null.
ipcMain.handle('worlds:save', async (e, name, text) => {
  if (typeof name !== 'string' || typeof text !== 'string') return null;
  const win = BrowserWindow.fromWebContents(e.sender);
  await fs.mkdir(worldsDir(), { recursive: true });
  const r = await dialog.showSaveDialog(win, { title: 'Export the world', defaultPath: path.join(worldsDir(), path.basename(name)), filters: [{ name: 'World files', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return null;
  await fs.writeFile(r.filePath, text, 'utf8');
  const rel = path.relative(worldsDir(), r.filePath);
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel.split(path.sep).join('/') : path.basename(r.filePath);
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 640,
    minHeight: 360,
    useContentSize: true,
    backgroundColor: '#0b0f0b',
    autoHideMenuBar: true,
    title: 'Barely College Football',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      // The theme plays at boot, before any click (a browser waits for the first gesture).
      autoplayPolicy: 'no-user-gesture-required',
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setMenu(null);
  // F11 toggles fullscreen (the game itself never uses F11).
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });
  const devUrl = process.env.VITE_DEV_URL;
  if (devUrl) win.loadURL(devUrl);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

/**
 * The game was called Saturday Gridiron, and its app data folder took that name. Copy the old saves over
 * once, the first time the renamed app starts without saves of its own.
 */
async function carryOldSaves() {
  const now = path.join(app.getPath('userData'), 'saves');
  const old = path.join(app.getPath('appData'), 'Saturday Gridiron', 'saves');
  if (now === old || (await exists(now)) || !(await exists(old))) return;
  await fs.mkdir(path.dirname(now), { recursive: true });
  await fs.cp(old, now, { recursive: true });
}

app.whenReady().then(async () => {
  try {
    await carryOldSaves();
  } catch (err) {
    console.error('could not copy the old saves', err);
  }
  createWindow();
});
app.on('window-all-closed', () => app.quit());
