const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('chilko', {
  openService: (id, url) => ipcRenderer.invoke('open-service', id, url),
  returnHome: () => ipcRenderer.send('return-home'),
  backService: () => ipcRenderer.send('service-back'),
  downloadUpdate: () => ipcRenderer.invoke('download-update'),
  typeText: (text) => ipcRenderer.invoke('type-text', text),
  getConnectionInfo: () => ipcRenderer.invoke('connection-info'),
  getGamesCatalog: () => ipcRenderer.invoke('games-catalog'),
  onConnectionInfo: (callback) => ipcRenderer.on('connection-info', (_event, data) => callback(data)),
  onNavigateService: (callback) => ipcRenderer.on('navigate-service', (_event, data) => callback(data)),
  onNavigateGame: (callback) => ipcRenderer.on('navigate-game', (_event, data) => callback(data)),
  onReturnHome: (callback) => ipcRenderer.on('return-home', () => callback()),
  onUpdateState: (callback) => ipcRenderer.on('update-state', (_event, data) => callback(data)),
  onAppVersion: (callback) => ipcRenderer.on('app-version', (_event, version) => callback(version))
  ,
  onThemeChange: (callback) => ipcRenderer.on('theme-change', (_event, data) => callback(data)),
  onVirtualKeyboard: (callback) => ipcRenderer.on('virtual-keyboard', () => callback())
});
