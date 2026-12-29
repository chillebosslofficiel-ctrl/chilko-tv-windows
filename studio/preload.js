const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('studio', {
  importGame: () => ipcRenderer.invoke('studio-import'),
  catalog: () => ipcRenderer.invoke('studio-catalog'),
  saveCategory: (id, category) => ipcRenderer.invoke('studio-save-category', { id, category }),
  removeGame: (id) => ipcRenderer.invoke('studio-remove-game', id),
  applyTheme: (theme) => ipcRenderer.invoke('studio-theme', theme),
  versions: () => ipcRenderer.invoke('studio-versions'),
  bump: (kind, bump) => ipcRenderer.invoke('studio-bump', { kind, bump })
});
