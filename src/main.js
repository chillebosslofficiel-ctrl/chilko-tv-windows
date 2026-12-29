const { app, BrowserWindow, ipcMain, shell } = require('electron');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');

const PORT = Number(process.env.CHILKO_PORT) || 8787;
const services = {
  youtube: 'https://www.youtube.com/tv',
  netflix: 'https://www.netflix.com',
  prime: 'https://www.primevideo.com',
  disney: 'https://www.disneyplus.com',
  twitch: 'https://www.twitch.tv',
  pluto: 'https://pluto.tv',
  apple: 'https://tv.apple.com',
  spotify: 'https://open.spotify.com'
};

let mainWindow;
let playerWindow;
let server;
let websocketServer;
const token = crypto.randomBytes(18).toString('hex');

function lanAddress() {
  const candidates = Object.values(os.networkInterfaces()).flat().filter(
    (entry) => entry && entry.family === 'IPv4' && !entry.internal
  );
  const privateAddress = candidates.find((entry) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address));
  return (privateAddress || candidates[0])?.address || '127.0.0.1';
}

function sendToRemote(data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('remote-command', data);
  }
}

function openService(id, url) {
  const destination = services[id] || url;
  let parsedDestination;
  try { parsedDestination = new URL(destination); } catch { return; }
  if (parsedDestination.protocol !== 'https:') return;
  if (playerWindow && !playerWindow.isDestroyed()) playerWindow.close();
  playerWindow = new BrowserWindow({
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: '#090b12',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  playerWindow.removeMenu();
  playerWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape') {
      event.preventDefault();
      playerWindow.close();
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.focus();
    }
  });
  playerWindow.loadURL(destination);
  playerWindow.on('closed', () => { playerWindow = null; });
}

function dispatchCommand(message) {
  if (!message || typeof message !== 'object') return;
  if (message.type === 'launch' && typeof message.id === 'string') {
    openService(message.id, message.url);
    return;
  }
  if (message.type === 'home') {
    if (playerWindow && !playerWindow.isDestroyed()) playerWindow.close();
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.focus();
    return;
  }
  if (message.type === 'key' && ['up', 'down', 'left', 'right', 'ok', 'back'].includes(message.key)) {
    if (playerWindow && !playerWindow.isDestroyed()) {
      if (message.key === 'back') playerWindow.close();
      else {
        const keyCode = { up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', ok: 'ENTER' }[message.key];
        playerWindow.webContents.sendInputEvent({ type: 'keyDown', keyCode });
      }
      return;
    }
    sendToRemote({ type: 'key', key: message.key });
    return;
  }
  if (message.type === 'media' && ['playPause', 'volumeUp', 'volumeDown', 'mute'].includes(message.action)) {
    const virtualKeys = { playPause: 0xB3, volumeUp: 0xAF, volumeDown: 0xAE, mute: 0xAD };
    const virtualKey = virtualKeys[message.action];
    const script = `Add-Type -TypeDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);' -Name Native -Namespace Chilko; [Chilko.Native]::keybd_event(${virtualKey}, 0, 0, [UIntPtr]::Zero); [Chilko.Native]::keybd_event(${virtualKey}, 0, 2, [UIntPtr]::Zero)`;
    const process = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true });
    let errorOutput = '';
    process.stderr.on('data', (chunk) => { errorOutput += chunk.toString(); });
    process.on('error', (error) => sendToRemote({ type: 'error', message: `Contrôle média indisponible : ${error.message}` }));
    process.on('close', (code) => {
      if (code !== 0) sendToRemote({ type: 'error', message: `Contrôle média indisponible : ${errorOutput.trim() || `PowerShell a renvoyé le code ${code}.`}` });
    });
  }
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
    if (pathname.startsWith('/remote/')) {
      const file = pathname.endsWith('.js') ? 'app.js' : pathname.endsWith('.css') ? 'style.css' : 'index.html';
      const contentType = file.endsWith('.js') ? 'text/javascript; charset=utf-8' : file.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8';
      response.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
      require('node:fs').createReadStream(path.join(remoteDir, file)).pipe(response);
      return;
    }
    response.writeHead(404);
    response.end('Not found');
  });
  websocketServer = new WebSocketServer({ server, path: '/ws' });
  websocketServer.on('connection', (socket, request) => {
    const requestedToken = new URL(request.url, 'http://localhost').searchParams.get('token');
    if (requestedToken !== token) {
      socket.close(1008, 'Invalid pairing token');
      return;
    }
    socket.send(JSON.stringify({ type: 'connected' }));
    socket.on('message', (raw) => {
      try {
        dispatchCommand(JSON.parse(raw.toString()));
      } catch {
        socket.send(JSON.stringify({ type: 'error', message: 'Commande invalide.' }));
      }
    });
  });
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
      sandbox: true
    }
  });
  mainWindow.removeMenu();
  await mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  const address = lanAddress();
  const remoteUrl = `http://${address}:${PORT}/remote/index.html?token=${token}`;
  const qr = await QRCode.toDataURL(remoteUrl, { margin: 1, width: 180, color: { dark: '#101522', light: '#ffffff' } });
  mainWindow.webContents.send('connection-info', { address, port: PORT, remoteUrl, qr, token });
}

ipcMain.handle('open-service', (_event, id, url) => openService(id, url));
ipcMain.handle('open-external', (_event, url) => {
  if (typeof url === 'string' && /^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/|$)/i.test(url)) return shell.openExternal(url);
});
ipcMain.handle('connection-info', async () => {
  const address = lanAddress();
  const remoteUrl = `http://${address}:${PORT}/remote/index.html?token=${token}`;
  return { address, port: PORT, remoteUrl, qr: await QRCode.toDataURL(remoteUrl, { margin: 1, width: 180 }), token };
});
ipcMain.on('renderer-command', (_event, message) => dispatchCommand(message));

app.whenReady().then(async () => {
  try {
    await startServer();
    await createWindow();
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
