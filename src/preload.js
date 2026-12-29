const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('chilko', {
  openService: (id, url) => ipcRenderer.invoke('open-service', id, url),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  getConnectionInfo: () => ipcRenderer.invoke('connection-info'),
  sendCommand: (message) => ipcRenderer.send('renderer-command', message),
  onConnectionInfo: (callback) => ipcRenderer.on('connection-info', (_event, data) => callback(data)),
  onRemoteCommand: (callback) => ipcRenderer.on('remote-command', (_event, data) => callback(data))
});
