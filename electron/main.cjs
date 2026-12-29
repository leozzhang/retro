// The desktop app's main process: one game window, plus file storage for saves (src/engine/storage.ts).
// In dev (`npm run app`) the window loads the Vite dev server at VITE_DEV_URL; packaged, it loads dist/.
const { app, BrowserWindow, dialog, ipcMain } = require('electron');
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

ipcMain.handle('worlds:open', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, { title: 'Import a world file', properties: ['openFile'], filters: [{ name: 'World files', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths.length) return null;
  const file = r.filePaths[0];
  const text = await fs.readFile(file, 'utf8');
  const logos = {};
  const dir = path.join(path.dirname(file), 'logos');
  if (await exists(dir)) {
    for (const f of await fs.readdir(dir)) {
      if (!LOGO_RE.test(f)) continue;
      const data = await fs.readFile(path.join(dir, f));
      if (data.length <= LOGO_MAX_BYTES) logos[f.slice(0, -4)] = data.toString('base64');
    }
  }
  return { name: path.basename(file), text, logos };
});

ipcMain.handle('worlds:save', async (e, name, text) => {
  if (typeof name !== 'string' || typeof text !== 'string') return false;
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showSaveDialog(win, { title: 'Export the world', defaultPath: path.basename(name), filters: [{ name: 'World files', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return false;
  await fs.writeFile(r.filePath, text, 'utf8');
  return true;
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
