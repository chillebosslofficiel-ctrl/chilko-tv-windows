const { app, BrowserWindow, ipcMain } = require('electron');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { WebSocket, WebSocketServer } = require('ws');
const QRCode = require('qrcode');
const { autoUpdater } = require('electron-updater');
const { getServiceUrl, getKeyEvents } = require('./commands');

const PORT = Number(process.env.CHILKO_PORT) || 8787;

let mainWindow;
let activeServiceContents;
let playerActive = false;
let server;
let websocketServer;
const token = crypto.randomBytes(18).toString('hex');

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;

function lanAddress() {
  const candidates = Object.values(os.networkInterfaces()).flat().filter(
    (entry) => entry && entry.family === 'IPv4' && !entry.internal
  );
  const privateAddress = candidates.find((entry) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address));
  return (privateAddress || candidates[0])?.address || '127.0.0.1';
}

function sendToRenderer(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
}

function sendUpdateState(state) {
  sendToRenderer('update-state', { version: app.getVersion(), ...state });
}

function showService(id, url) {
  const destination = getServiceUrl(id, url);
  if (!destination) return false;
  playerActive = true;
  sendToRenderer('navigate-service', { id, url: destination });
  return true;
}

function showGame(id) {
  const catalogPath = path.join(__dirname, '..', 'games', 'catalog.json');
  try {
    const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    const game = catalog.games?.find((item) => item.id === id);
    if (!game) return false;
    playerActive = true;
    sendToRenderer('navigate-game', { id, url: `http://127.0.0.1:${PORT}/games/${encodeURIComponent(id)}/index.html`, title: game.name });
    return true;
  } catch (error) {
    console.error('Catalogue de jeux illisible :', error);
    return false;
  }
}

function returnHome() {
  playerActive = false;
  sendToRenderer('return-home');
}

function goBack() {
  if (playerActive) {
    if (activeServiceContents && !activeServiceContents.isDestroyed() && activeServiceContents.navigationHistory.canGoBack()) {
      activeServiceContents.navigationHistory.goBack();
    } else {
      returnHome();
    }
    return;
  }
  const target = mainWindow && mainWindow.webContents;
  for (const input of getKeyEvents('back') || []) {
    if (target && !target.isDestroyed()) target.sendInputEvent(input);
  }
}

function sendSocketMessage(socket, message) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function dispatchCommand(message, socket) {
  if (!message || typeof message !== 'object' || Array.isArray(message)) {
    sendSocketMessage(socket, { type: 'error', message: 'Commande invalide.' });
    return;
  }
  if (message.type === 'launch' && typeof message.id === 'string') {
    if (message.id.startsWith('game:')) {
      if (!showGame(message.id.slice(5))) sendSocketMessage(socket, { type: 'error', message: 'Jeu introuvable.' });
      return;
    }
    if (!showService(message.id, message.url)) sendSocketMessage(socket, { type: 'error', message: 'Adresse de plateforme invalide.' });
    return;
  }
  if (message.type === 'game_launch' && typeof message.id === 'string') {
    if (!showGame(message.id)) sendSocketMessage(socket, { type: 'error', message: 'Jeu introuvable.' });
    return;
  }
  if (message.type === 'home') {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.focus();
    returnHome();
    return;
  }
  if (message.type === 'key') {
    if (message.key === 'search') {
      sendToRenderer('virtual-keyboard');
      return;
    }
    if (message.key === 'back' && playerActive) {
      goBack();
      return;
    }
    const target = playerActive ? activeServiceContents : mainWindow && mainWindow.webContents;
    if (target && !target.isDestroyed()) {
      for (const input of getKeyEvents(message.key) || []) target.sendInputEvent(input);
    }
    return;
  }
  if (message.type === 'type_text') {
    if (typeof message.text !== 'string' || message.text.length < 1 || message.text.length > 500) {
      sendSocketMessage(socket, { type: 'error', message: 'Le texte doit contenir entre 1 et 500 caractères.' });
      return;
    }
    if (!playerActive || !activeServiceContents || activeServiceContents.isDestroyed()) {
      sendSocketMessage(socket, { type: 'error', message: 'Ouvrez une plateforme avant de saisir du texte.' });
      return;
    }
    activeServiceContents.insertText(message.text).catch((error) => {
      console.error('Échec de la saisie dans la plateforme :', error);
      sendSocketMessage(socket, { type: 'error', message: 'La plateforme n’accepte pas la saisie de texte.' });
    });
    return;
  }
  if (message.type === 'media' && ['playPause', 'volumeUp', 'volumeDown', 'mute'].includes(message.action)) {
    const virtualKeys = { playPause: 0xB3, volumeUp: 0xAF, volumeDown: 0xAE, mute: 0xAD };
    const virtualKey = virtualKeys[message.action];
    const script = `$source = 'using System; using System.Runtime.InteropServices; public static class Native { [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); }'; Add-Type -TypeDefinition $source; [Native]::keybd_event(${virtualKey}, 0, 0, [UIntPtr]::Zero); [Native]::keybd_event(${virtualKey}, 0, 2, [UIntPtr]::Zero)`;
    const process = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true });
    let errorOutput = '';
    let spawnFailed = false;
    process.stderr.on('data', (chunk) => { errorOutput += chunk.toString(); });
    process.on('error', (error) => {
      spawnFailed = true;
      sendSocketMessage(socket, { type: 'error', message: `Contrôle média indisponible : ${error.message}` });
    });
    process.on('close', (code) => {
      if (code !== 0 && !spawnFailed) sendSocketMessage(socket, { type: 'error', message: `Contrôle média indisponible : ${errorOutput.trim() || `PowerShell a renvoyé le code ${code}.`}` });
    });
    return;
  }
  if (!['launch', 'home', 'key', 'media', 'type_text'].includes(message.type)) sendSocketMessage(socket, { type: 'error', message: 'Commande non prise en charge.' });
}

async function startServer() {
  const remoteDir = path.join(__dirname, '..', 'remote');
  server = http.createServer(async (request, response) => {
    const pathname = new URL(request.url, `http://${request.headers.host}`).pathname;
    if (pathname === '/remote' || pathname === '/remote/') {
      response.writeHead(302, { Location: `/remote/index.html${new URL(request.url, `http://${request.headers.host}`).search}` });
      response.end();
      return;
    }
    if (pathname === '/connect') {
      const address = lanAddress();
      const url = `http://${address}:${PORT}/remote/index.html?token=${token}`;
      response.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      response.end(JSON.stringify({ address, port: PORT, token, url }));
      return;
    }
    if (pathname === '/games/catalog.json') {
      const catalogFile = path.join(__dirname, '..', 'games', 'catalog.json');
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
      fs.createReadStream(catalogFile).pipe(response);
      return;
    }
    if (pathname.startsWith('/studio/theme')) {
      if (request.method === 'POST') {
        let body = '';
        request.on('data', (chunk) => { body += chunk; if (body.length > 16384) request.destroy(); });
        request.on('end', () => {
          try {
            const data = JSON.parse(body);
            sendToRenderer('theme-change', data);
            response.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            response.end(JSON.stringify({ ok: true }));
          } catch {
            response.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            response.end(JSON.stringify({ ok: false }));
          }
        });
        return;
      }
    }
    if (pathname.startsWith('/games/')) {
      const relative = pathname.replace(/^\/games\//, '').split('/').filter(Boolean);
      if (!relative.length) { response.writeHead(404); response.end('Not found'); return; }
      const file = relative.length === 1 ? 'index.html' : relative.slice(1).join('/');
      const gameDir = path.resolve(__dirname, '..', 'games', relative[0]);
      const target = path.resolve(gameDir, file);
      if (!target.startsWith(path.resolve(gameDir) + path.sep) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        response.writeHead(404); response.end('Not found'); return;
      }
      const extension = path.extname(target).toLowerCase();
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif' };
      response.writeHead(200, { 'Content-Type': types[extension] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(target).pipe(response);
      return;
    }
    if (pathname.startsWith('/remote/')) {
      const match = pathname.match(/^\/remote\/assets\/logos\/(youtube|netflix|prime|disney|twitch|pluto|apple|spotify)\.png$/);
      const file = pathname.match(/^\/remote\/(app\.js|style\.css)$/)?.[1] || (pathname === '/remote/' || pathname === '/remote/index.html' ? 'index.html' : null);
      if (!file && !match) {
        response.writeHead(404);
        response.end('Not found');
        return;
      }
      const relativePath = match ? path.join('assets', 'logos', `${match[1]}.png`) : file;
      const contentType = match ? 'image/png' : file.endsWith('.js') ? 'text/javascript; charset=utf-8' : file.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8';
      response.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
      require('node:fs').createReadStream(path.join(remoteDir, relativePath)).pipe(response);
      return;
    }
    response.writeHead(404);
    response.end('Not found');
  });
  websocketServer = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
  websocketServer.on('connection', (socket, request) => {
    const requestedToken = new URL(request.url, 'http://localhost').searchParams.get('token');
    if (requestedToken !== token) {
      socket.close(1008, 'Invalid pairing token');
      return;
    }
    socket.send(JSON.stringify({ type: 'connected' }));
    socket.on('message', (raw) => {
      let message;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        sendSocketMessage(socket, { type: 'error', message: 'Commande invalide.' });
        return;
      }
      dispatchCommand(message, socket);
    });
  });
  websocketServer.on('error', (error) => console.error('Erreur du serveur WebSocket :', error));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, '0.0.0.0', resolve);
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    fullscreen: true,
    backgroundColor: '#080a12',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true
    }
  });
  mainWindow.removeMenu();
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const destination = getServiceUrl('', url);
    if (destination) sendToRenderer('navigate-service', { id: 'web', url: destination });
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-attach-webview', (event, preferences, params) => {
    if (params.src !== 'about:blank' && !getServiceUrl('', params.src)) {
      event.preventDefault();
      return;
    }
    params.allowpopups = false;
    preferences.nodeIntegration = false;
    preferences.contextIsolation = true;
    preferences.sandbox = true;
    preferences.webSecurity = true;
    delete preferences.preload;
  });
  mainWindow.webContents.on('did-attach-webview', (_event, contents) => {
    activeServiceContents = contents;
    contents.setWindowOpenHandler(({ url }) => {
      const destination = getServiceUrl('', url);
      if (destination) sendToRenderer('navigate-service', { id: 'web', url: destination });
      return { action: 'deny' };
    });
    contents.on('will-navigate', (event, url) => {
      if (url !== 'about:blank' && !getServiceUrl('', url)) event.preventDefault();
    });
    contents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape') {
        event.preventDefault();
        if (contents.navigationHistory.canGoBack()) contents.navigationHistory.goBack();
        else returnHome();
      }
    });
    contents.on('destroyed', () => {
      if (activeServiceContents === contents) activeServiceContents = null;
    });
  });
  await mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  const address = lanAddress();
  const remoteUrl = `http://${address}:${PORT}/remote/index.html?token=${token}`;
  const qr = await QRCode.toDataURL(remoteUrl, { margin: 1, width: 180, color: { dark: '#101522', light: '#ffffff' } });
  mainWindow.webContents.send('connection-info', { address, port: PORT, remoteUrl, qr, token });
  mainWindow.webContents.send('app-version', app.getVersion());
}

ipcMain.handle('open-service', (event, id, url) => {
  if (event.sender !== mainWindow?.webContents || typeof id !== 'string') return false;
  if (id.startsWith('game:')) return showGame(id.slice(5));
  return showService(id, url);
});
ipcMain.on('return-home', (event) => {
  if (event.sender === mainWindow?.webContents) returnHome();
});
ipcMain.on('service-back', (event) => {
  if (event.sender === mainWindow?.webContents) goBack();
});
ipcMain.handle('download-update', async (event) => {
  if (event.sender !== mainWindow?.webContents) throw new Error('Appel de mise à jour non autorisé.');
  await autoUpdater.downloadUpdate();
});
ipcMain.handle('type-text', async (event, text) => {
  if (event.sender !== mainWindow?.webContents || typeof text !== 'string' || text.length > 500) return false;
  if (!activeServiceContents || activeServiceContents.isDestroyed()) return false;
  await activeServiceContents.insertText(text);
  return true;
});
ipcMain.handle('connection-info', async () => {
  const address = lanAddress();
  const remoteUrl = `http://${address}:${PORT}/remote/index.html?token=${token}`;
  return { address, port: PORT, remoteUrl, qr: await QRCode.toDataURL(remoteUrl, { margin: 1, width: 180 }), token };
});

ipcMain.handle('games-catalog', () => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'games', 'catalog.json'), 'utf8'));
  } catch {
    return { games: [] };
  }
});

app.whenReady().then(async () => {
  try {
    await startServer();
    await createWindow();
    autoUpdater.on('checking-for-update', () => sendUpdateState({ status: 'checking' }));
    autoUpdater.on('update-available', (info) => {
      const notes = Array.isArray(info.releaseNotes)
        ? info.releaseNotes.map((entry) => entry.note || '').filter(Boolean).join('\n')
        : typeof info.releaseNotes === 'string' ? info.releaseNotes : '';
      sendUpdateState({ status: 'available', version: info.version, releaseNotes: notes });
    });
    autoUpdater.on('update-not-available', () => sendUpdateState({ status: 'current' }));
    autoUpdater.on('download-progress', (progress) => sendUpdateState({
      status: 'downloading',
      percent: Math.round(progress.percent),
      bytesPerSecond: progress.bytesPerSecond,
      transferred: progress.transferred,
      total: progress.total
    }));
    autoUpdater.on('update-downloaded', (info) => {
      sendUpdateState({ status: 'downloaded', version: info.version });
      setTimeout(() => autoUpdater.quitAndInstall(false, true), 1500);
    });
    autoUpdater.on('error', (error) => {
      console.error('Erreur du service de mise à jour :', error);
      sendUpdateState({ status: 'error', message: error.message });
    });
    if (app.isPackaged) {
      autoUpdater.checkForUpdates().catch((error) => {
        console.error('Vérification de mise à jour impossible :', error);
        sendUpdateState({ status: 'error', message: error.message });
      });
    } else {
      sendUpdateState({ status: 'development' });
    }
  } catch (error) {
    console.error('Impossible de démarrer le serveur Chilko TV:', error);
    app.quit();
  }
});

app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => {
  if (websocketServer) websocketServer.close();
  if (server) server.close();
});
