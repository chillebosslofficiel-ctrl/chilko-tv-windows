const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

let window;
const root = path.resolve(__dirname, '..');

function appVersion(kind) {
  const file = kind === 'windows' ? path.join(root, 'package.json') : path.join(root, '..', 'chilko-tv-remote', 'package.json');
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).version; } catch { return '1.0.0'; }
}
function nextVersion(current, bump) {
  const [major, minor, patch] = current.split('.').map(Number);
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}
async function importGame() {
  const result = await dialog.showOpenDialog(window, { title: 'Importer un dossier de jeu', properties: ['openDirectory'] });
  if (result.canceled || !result.filePaths[0]) return { ok: false };
  const source = result.filePaths[0];
  const entries = fs.readdirSync(source, { withFileTypes: true });
  const base = path.basename(source).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
  const id = base || `game-${Date.now()}`;
  const destination = path.join(root, 'games', id);
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of entries) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    fs.cpSync(from, to, { recursive: true });
  }
  let name = id;
  try {
    const manifest = ['package.json', 'game.json'].map((file) => path.join(source, file)).find(fs.existsSync);
    if (manifest) name = JSON.parse(fs.readFileSync(manifest, 'utf8')).name || name;
  } catch {}
  const candidates = ['icon.png', 'cover.png', 'logo.png', 'icon.jpg', 'cover.jpg', 'logo.jpg'];
  let icon = entries.find((entry) => candidates.includes(entry.name.toLowerCase()))?.name;
  if (!icon) icon = entries.find((entry) => entry.isFile() && /\.(png|jpg|jpeg|webp)$/i.test(entry.name))?.name || '';
  const catalogFile = path.join(root, 'games', 'catalog.json');
  let catalog = { games: [] };
  try { catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8')); } catch {}
  const item = { id, name, category: 'Autres', icon: icon || '', cover: icon || '' };
  catalog.games = (catalog.games || []).filter((game) => game.id !== id);
  catalog.games.push(item);
  fs.writeFileSync(catalogFile, JSON.stringify(catalog, null, 2));
  return { ok: true, game: item };
}
function postTheme(theme) {
  const request = http.request({ hostname: '127.0.0.1', port: 8787, path: '/studio/theme', method: 'POST', headers: { 'Content-Type': 'application/json' } }, (response) => response.resume());
  request.on('error', () => {});
  request.end(JSON.stringify(theme));
}
ipcMain.handle('studio-import', async () => importGame());
ipcMain.handle('studio-catalog', () => {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'games', 'catalog.json'), 'utf8')); } catch { return { games: [] }; }
});
ipcMain.handle('studio-save-category', (_event, { id, category }) => {
  const file = path.join(root, 'games', 'catalog.json');
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
  const game = catalog.games.find((item) => item.id === id);
  if (game) game.category = category;
  fs.writeFileSync(file, JSON.stringify(catalog, null, 2));
  return true;
});
ipcMain.handle('studio-remove-game', (_event, id) => {
  const catalogFile = path.join(root, 'games', 'catalog.json');
  const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
  catalog.games = catalog.games.filter((game) => game.id !== id);
  fs.writeFileSync(catalogFile, JSON.stringify(catalog, null, 2));
  fs.rmSync(path.join(root, 'games', id), { recursive: true, force: true });
  return true;
});
ipcMain.handle('studio-theme', (_event, theme) => { postTheme(theme); return true; });
ipcMain.handle('studio-versions', () => ({ windows: appVersion('windows'), remote: appVersion('remote') }));
ipcMain.handle('studio-bump', (_event, { kind, bump }) => {
  const file = kind === 'windows' ? path.join(root, 'package.json') : path.join(root, '..', 'chilko-tv-remote', 'package.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  data.version = nextVersion(data.version, bump);
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return data.version;
});
app.whenReady().then(async () => {
  window = new BrowserWindow({ width: 1180, height: 760, title: 'Chilko TV Studio', backgroundColor: '#090a12', webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false } });
  await window.loadFile(path.join(__dirname, 'index.html'));
});
