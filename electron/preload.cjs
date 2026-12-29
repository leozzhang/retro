// Gives the game (src/engine/storage.ts) file storage for saves, and file dialogs for world files
// (src/world/files.ts), and nothing else from Node.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gridironStore', {
  read: (key) => ipcRenderer.invoke('store:read', key),
  write: (key, data) => ipcRenderer.invoke('store:write', key, data),
  remove: (key) => ipcRenderer.invoke('store:remove', key),
});

contextBridge.exposeInMainWorld('gridironWorlds', {
  open: () => ipcRenderer.invoke('worlds:open'),
  save: (name, text) => ipcRenderer.invoke('worlds:save', name, text),
});
