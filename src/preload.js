const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('chilko', {
  openService: (id, url) => ipcRenderer.invoke('open-service', id, url),
  returnHome: () => ipcRenderer.send('return-home'),
  backService: () => ipcRenderer.send('service-back'),
  downloadUpdate: () => ipcRenderer.invoke('download-update'),
  getConnectionInfo: () => ipcRenderer.invoke('connection-info'),
  onConnectionInfo: (callback) => ipcRenderer.on('connection-info', (_event, data) => callback(data)),
  onNavigateService: (callback) => ipcRenderer.on('navigate-service', (_event, data) => callback(data)),
  onReturnHome: (callback) => ipcRenderer.on('return-home', () => callback()),
  onUpdateState: (callback) => ipcRenderer.on('update-state', (_event, data) => callback(data)),
  onAppVersion: (callback) => ipcRenderer.on('app-version', (_event, version) => callback(version))
});
