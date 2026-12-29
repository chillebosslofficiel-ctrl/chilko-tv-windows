const services = [
  { id: 'youtube', name: 'YouTube', description: 'Vidéos, musique et direct', icon: '▶' },
  { id: 'netflix', name: 'Netflix', description: 'Films et séries', icon: 'N' },
  { id: 'prime', name: 'Prime Video', description: 'Films, séries et sport', icon: '▶' },
  { id: 'disney', name: 'Disney+', description: 'Disney, Pixar, Marvel', icon: '✦' },
  { id: 'twitch', name: 'Twitch', description: 'Jeux et créateurs en direct', icon: '▰' },
  { id: 'pluto', name: 'Pluto TV', description: 'Télévision gratuite', icon: 'P' },
  { id: 'apple', name: 'Apple TV+', description: 'Films et séries originales', icon: '' },
  { id: 'spotify', name: 'Spotify', description: 'Musique et podcasts', icon: '◉' }
];
const byId = (id) => document.getElementById(id);
const streamView = byId('stream-view');
const playerLayer = byId('player-layer');
let toolbarTimer;
let updateAvailable = false;
let loadTimeout;
let keyboardText = '';

function focusableTiles() {
  return [...document.querySelectorAll('.tile:not([hidden]), .remove-link:not([hidden]), #add-link, .nav, #connect-open')];
}

function makeTile(item, custom = false, index = 0) {
  const wrapper = custom ? document.createElement('div') : null;
  if (wrapper) wrapper.className = 'custom-tile';
  const tile = document.createElement('button');
  tile.className = 'tile';
  tile.type = 'button';
  tile.dataset.id = item.id || `custom-${index}`;
  tile.dataset.custom = String(custom);
  const fallback = escapeHtml(item.icon || item.name.slice(0, 1).toUpperCase());
  const logo = services.some((service) => service.id === item.id)
    ? `<img src="assets/logos/${item.id}.png" alt="" loading="eager">`
    : fallback;
  tile.innerHTML = `<span class="tile-icon">${logo}</span><span class="tile-copy"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.description || new URL(item.url).hostname)}</small></span><span class="tile-arrow">›</span>`;
  const image = tile.querySelector('.tile-icon img');
  if (image) image.addEventListener('error', () => { image.parentElement.textContent = fallback; }, { once: true });
  tile.addEventListener('click', () => window.chilko.openService(item.id, item.url));
  if (!custom) return tile;
  const remove = document.createElement('button');
  remove.className = 'remove-link';
  remove.type = 'button';
  remove.setAttribute('aria-label', `Supprimer ${item.name}`);
  remove.textContent = '×';
  remove.addEventListener('click', () => {
    localStorage.setItem('chilko-custom-links', JSON.stringify(readLinks().filter((link) => link.id !== item.id)));
    renderCustom();
  });
  wrapper.append(tile, remove);
  return wrapper;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function readLinks() {
  try {
    const items = JSON.parse(localStorage.getItem('chilko-custom-links') || '[]');
    return Array.isArray(items) ? items.filter((item) => {
      if (!item || typeof item.id !== 'string' || typeof item.url !== 'string' || typeof item.name !== 'string') return false;
      try { return new URL(item.url).protocol === 'https:'; } catch { return false; }
    }) : [];
  } catch (error) {
    console.error('Raccourcis locaux illisibles :', error);
    return [];
  }
}

function renderCustom() {
  const container = byId('custom-tiles');
  container.replaceChildren();
  const links = readLinks();
  if (!links.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Ajoutez vos sites préférés pour les retrouver ici.';
    container.append(empty);
  } else {
    links.forEach((link, index) => container.append(makeTile(link, true, index)));
  }
}

services.forEach((service) => byId('service-tiles').append(makeTile(service)));
renderCustom();

async function renderGames() {
  const container = byId('game-tiles');
  try {
    const catalog = await window.chilko.getGamesCatalog();
    container.replaceChildren();
    (catalog.games || []).forEach((game) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tile game-tile';
      tile.dataset.id = game.id;
      tile.innerHTML = `<span class="tile-icon"><img src="/games/${encodeURIComponent(game.id)}/${encodeURIComponent(game.icon || 'icon.png')}" alt="" onerror="this.parentElement.textContent='🎮'"></span><span class="tile-copy"><strong>${escapeHtml(game.name)}</strong><small>${escapeHtml(game.category || 'Jeu')} · Manette</small></span><span class="tile-arrow">›</span>`;
      tile.addEventListener('click', () => window.chilko.openService(`game:${game.id}`, `http://127.0.0.1:8787/games/${encodeURIComponent(game.id)}/index.html`));
      container.append(tile);
    });
  } catch (error) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Aucun jeu installé. Utilisez Chilko TV Studio pour importer un jeu.';
    container.replaceChildren(empty);
  }
}
renderGames();

const keyboardLayout = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');
const keyboardKeys = byId('keyboard-keys');
keyboardLayout.forEach((character) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = character;
  button.addEventListener('click', () => {
    keyboardText += character;
    byId('keyboard-value').textContent = keyboardText;
  });
  keyboardKeys.append(button);
});
byId('keyboard-space').addEventListener('click', () => { keyboardText += ' '; byId('keyboard-value').textContent = keyboardText; });
byId('keyboard-backspace').addEventListener('click', () => { keyboardText = keyboardText.slice(0, -1); byId('keyboard-value').textContent = keyboardText; });
byId('keyboard-close').addEventListener('click', () => byId('virtual-keyboard').hidden = true);
byId('keyboard-send').addEventListener('click', async () => {
  const sent = await window.chilko.typeText(keyboardText);
  if (!sent) {
    byId('keyboard-value').textContent = 'La plateforme bloque actuellement la saisie. Recherchez à nouveau dans cette plateforme.';
    return;
  }
  keyboardText = '';
  byId('keyboard-value').textContent = '';
  byId('virtual-keyboard').hidden = true;
});

window.chilko.onThemeChange((theme) => {
  const colors = theme.colors || {};
  if (colors.primary) document.documentElement.style.setProperty('--purple', colors.primary);
  if (colors.background) document.documentElement.style.setProperty('--bg', colors.background);
  document.body.dataset.theme = theme.id || 'dynamic';
});
window.chilko.onVirtualKeyboard(() => {
  keyboardText = '';
  byId('keyboard-value').textContent = '';
  byId('virtual-keyboard').hidden = false;
  keyboardKeys.querySelector('button')?.focus();
});

byId('virtual-keyboard').addEventListener('keydown', (event) => {
  const buttons = [...byId('virtual-keyboard').querySelectorAll('button')];
  const current = buttons.indexOf(document.activeElement);
  if (current < 0) return;
  const columns = 6;
  let next = current;
  if (event.key === 'ArrowRight') next = Math.min(buttons.length - 1, current + 1);
  if (event.key === 'ArrowLeft') next = Math.max(0, current - 1);
  if (event.key === 'ArrowDown') next = Math.min(buttons.length - 1, current + columns);
  if (event.key === 'ArrowUp') next = Math.max(0, current - columns);
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
    event.preventDefault();
    buttons[next].focus();
  }
});

document.addEventListener('keydown', (event) => {
  if (byId('link-dialog').open || !playerLayer.hidden || updateAvailable) return;
  const tiles = focusableTiles();
  const current = tiles.indexOf(document.activeElement);
  const columns = window.innerWidth > 850 ? 4 : window.innerWidth > 550 ? 2 : 1;
  let next = current;
  if (event.key === 'ArrowRight') next = current < 0 ? 0 : Math.min(tiles.length - 1, current + 1);
  if (event.key === 'ArrowLeft') next = current < 0 ? 0 : Math.max(0, current - 1);
  if (event.key === 'ArrowDown') next = current < 0 ? 0 : Math.min(tiles.length - 1, current + columns);
  if (event.key === 'ArrowUp') next = current < 0 ? 0 : Math.max(0, current - columns);
  if (event.key === 'Escape') {
    byId('connect-card').classList.remove('open');
    if (byId('link-dialog').open) byId('link-dialog').close();
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
    event.preventDefault();
    tiles[next]?.focus();
    tiles[next]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  if (event.key === 'Enter' && current < 0) tiles[0]?.focus();
});

byId('add-link').addEventListener('click', () => byId('link-dialog').showModal());
byId('link-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  let url;
  try { url = new URL(form.get('url')); } catch { byId('link-error').textContent = 'Entrez une adresse Web valide.'; return; }
  if (url.protocol !== 'https:') { byId('link-error').textContent = 'Les raccourcis doivent utiliser HTTPS.'; return; }
  const links = readLinks();
  links.push({ id: crypto.randomUUID(), name: String(form.get('name')).trim(), url: url.toString() });
  localStorage.setItem('chilko-custom-links', JSON.stringify(links));
  renderCustom();
  event.currentTarget.reset();
  byId('link-error').textContent = '';
  byId('link-dialog').close();
});
byId('connect-open').addEventListener('click', () => byId('connect-card').classList.add('open'));
byId('connect-close').addEventListener('click', () => byId('connect-card').classList.remove('open'));
byId('home').addEventListener('click', (event) => { event.preventDefault(); window.chilko.returnHome(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
byId('hero-launch').addEventListener('click', () => byId('service-tiles').querySelector('.tile')?.focus());
document.querySelectorAll('.nav').forEach((button) => button.addEventListener('click', () => byId(button.dataset.focus).scrollIntoView({ behavior: 'smooth' })));

window.chilko.onConnectionInfo((info) => {
  byId('qr-code').src = info.qr;
  byId('remote-url').textContent = info.remoteUrl;
  byId('port').textContent = info.port;
  byId('pairing-token').textContent = info.token;
});
function openService({ id, url, title }) {
  playerLayer.hidden = false;
  byId('player-title').textContent = title || services.find((service) => service.id === id)?.name || new URL(url).hostname;
  byId('player-toolbar').classList.remove('hidden');
  byId('player-error').hidden = true;
  showToolbar();
  clearTimeout(loadTimeout);
  loadTimeout = setTimeout(() => {
    byId('player-error').hidden = false;
  }, 18000);
  if (streamView.getAttribute('src') === url) streamView.reload();
  else streamView.setAttribute('src', url);
}

function showToolbar() {
  const toolbar = byId('player-toolbar');
  toolbar.classList.remove('hidden');
  clearTimeout(toolbarTimer);
  toolbarTimer = setTimeout(() => toolbar.classList.add('hidden'), 3500);
}

function returnHome() {
  clearTimeout(toolbarTimer);
  clearTimeout(loadTimeout);
  playerLayer.hidden = true;
  streamView.setAttribute('src', 'about:blank');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  byId('service-tiles').querySelector('.tile')?.focus();
}

function goBack() {
  window.chilko.backService();
}

streamView.addEventListener('did-start-loading', () => {
  byId('player-toolbar').classList.add('loading');
});
streamView.addEventListener('did-stop-loading', () => {
  byId('player-toolbar').classList.remove('loading');
  clearTimeout(loadTimeout);
  byId('player-error').hidden = true;
});
streamView.addEventListener('did-fail-load', (event) => {
  if (event.errorCode !== -3 && event.validatedURL !== 'about:blank') {
    console.error(`Chargement de plateforme impossible (${event.errorCode}) : ${event.errorDescription}`);
    byId('player-error').hidden = false;
  }
});
byId('player-toolbar').addEventListener('pointermove', showToolbar);
byId('player-layer').addEventListener('pointermove', showToolbar);
byId('player-back').addEventListener('click', goBack);
byId('player-home').addEventListener('click', () => window.chilko.returnHome());
byId('player-reload').addEventListener('click', () => streamView.reload());
byId('player-error-home').addEventListener('click', () => window.chilko.returnHome());
window.chilko.onNavigateService(openService);
window.chilko.onNavigateGame((game) => openService(game));
window.chilko.onReturnHome(returnHome);
byId('splash').addEventListener('animationend', () => byId('splash').remove(), { once: true });
setTimeout(() => byId('splash')?.remove(), 1900);

function updateProgress(state) {
  byId('update-action').hidden = true;
  byId('update-progress').hidden = false;
  const percent = Math.max(0, Math.min(100, Number(state.percent) || 0));
  byId('download-progress').value = percent;
  const speed = Number(state.bytesPerSecond) > 0 ? `${(state.bytesPerSecond / 1024 / 1024).toFixed(1)} Mo/s` : 'Préparation…';
  byId('download-status').textContent = `${percent} % · ${speed}`;
}

function handleUpdateState(state) {
  if (!state) return;
  if (state.status === 'available') {
    updateAvailable = true;
    byId('update-version').textContent = `Version ${state.version} disponible`;
    byId('release-notes').textContent = state.releaseNotes || 'Améliorations et corrections de stabilité.';
    byId('update-gate').hidden = false;
    byId('update-action').hidden = false;
    byId('update-progress').hidden = true;
  } else if (state.status === 'downloading') {
    updateProgress(state);
  } else if (state.status === 'downloaded') {
    updateAvailable = true;
    byId('download-progress').value = 100;
    byId('download-status').textContent = 'Mise à jour prête. Redémarrage en cours…';
  } else if (state.status === 'error') {
    const notice = updateAvailable ? byId('update-error') : byId('update-notice');
    notice.hidden = false;
    notice.textContent = `Mise à jour impossible : ${state.message}`;
    if (updateAvailable) {
      byId('update-gate').hidden = false;
      byId('update-action').hidden = false;
    }
  } else if (state.status === 'current' || state.status === 'development') {
    byId('update-gate').hidden = true;
    byId('update-notice').hidden = true;
    updateAvailable = false;
  } else if (state.status === 'checking') {
    byId('connect-label').textContent = 'Vérification des mises à jour…';
  }
}

byId('update-action').addEventListener('click', async () => {
  byId('update-error').hidden = true;
  byId('download-progress').value = 0;
  byId('update-action').disabled = true;
  byId('update-action').hidden = true;
  byId('update-progress').hidden = false;
  byId('download-status').textContent = 'Téléchargement de la mise à jour…';
  try {
    await window.chilko.downloadUpdate();
  } catch (error) {
    byId('update-error').hidden = false;
    byId('update-error').textContent = `Mise à jour impossible : ${error.message}`;
    byId('update-action').hidden = false;
    byId('update-action').disabled = false;
  }
});
window.chilko.onUpdateState(handleUpdateState);
window.chilko.onAppVersion((version) => { byId('connect-label').textContent = `Télécommande · v${version}`; });

