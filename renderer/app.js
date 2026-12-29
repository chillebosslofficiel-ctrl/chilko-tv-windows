const services = [
  { id: 'youtube', name: 'YouTube', description: 'Vidéos, musique et direct', icon: '▶', color: '#db2937' },
  { id: 'netflix', name: 'Netflix', description: 'Films et séries', icon: 'N', color: '#b81728' },
  { id: 'prime', name: 'Prime Video', description: 'Films, séries et sport', icon: '▶', color: '#1679a8' },
  { id: 'disney', name: 'Disney+', description: 'Disney, Pixar, Marvel', icon: '✦', color: '#172f86' },
  { id: 'twitch', name: 'Twitch', description: 'Jeux et créateurs en direct', icon: '▰', color: '#6841bd' },
  { id: 'pluto', name: 'Pluto TV', description: 'Télévision gratuite', icon: 'P', color: '#5446be' },
  { id: 'apple', name: 'Apple TV+', description: 'Films et séries originales', icon: '', color: '#393b47' },
  { id: 'spotify', name: 'Spotify', description: 'Musique et podcasts', icon: '◉', color: '#187a51' }
];
const byId = (id) => document.getElementById(id);

function focusableTiles() {
  return [...document.querySelectorAll('.tile:not([hidden]), .remove-link:not([hidden])')];
}

function makeTile(item, custom = false, index = 0) {
  const wrapper = custom ? document.createElement('div') : null;
  if (wrapper) wrapper.className = 'custom-tile';
  const tile = document.createElement('button');
  tile.className = 'tile';
  tile.type = 'button';
  tile.dataset.id = item.id || `custom-${index}`;
  tile.dataset.custom = String(custom);
  tile.innerHTML = `<span class="tile-icon" style="--color:${item.color || '#514888'}">${escapeHtml(item.icon || item.name.slice(0, 1).toUpperCase())}</span><span class="tile-copy"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.description || new URL(item.url).hostname)}</small></span><span class="tile-arrow">›</span>`;
  tile.addEventListener('click', (event) => {
    window.chilko.openService(item.id, item.url);
  });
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

document.addEventListener('keydown', (event) => {
  if (byId('link-dialog').open) return;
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
    byId('link-dialog').close();
    window.chilko.sendCommand({ type: 'key', key: 'back' });
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
    event.preventDefault();
    tiles[next]?.focus();
  }
  if (event.key === 'Enter' && current < 0) tiles[0]?.focus();
});

byId('add-link').addEventListener('click', () => byId('link-dialog').showModal());
byId('link-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  let url;
  try { url = new URL(form.get('url')); } catch { return; }
  if (url.protocol !== 'https:') return;
  const links = readLinks();
  links.push({ id: crypto.randomUUID(), name: String(form.get('name')).trim(), url: url.toString() });
  localStorage.setItem('chilko-custom-links', JSON.stringify(links));
  renderCustom();
  event.currentTarget.reset();
  byId('link-dialog').close();
});
byId('connect-open').addEventListener('click', () => byId('connect-card').classList.add('open'));
byId('connect-close').addEventListener('click', () => byId('connect-card').classList.remove('open'));
byId('home').addEventListener('click', (event) => { event.preventDefault(); window.chilko.sendCommand({ type: 'home' }); window.scrollTo({ top: 0, behavior: 'smooth' }); });
byId('hero-launch').addEventListener('click', () => byId('service-tiles').querySelector('.tile')?.focus());
document.querySelectorAll('.nav').forEach((button) => button.addEventListener('click', () => byId(button.dataset.focus).scrollIntoView({ behavior: 'smooth' })));

window.chilko.onConnectionInfo((info) => {
  byId('qr-code').src = info.qr;
  byId('remote-url').textContent = info.remoteUrl;
  byId('port').textContent = info.port;
  byId('pairing-token').textContent = info.token;
});
window.chilko.onRemoteCommand((message) => {
  if (message.type === 'key') {
    if (message.key === 'ok') {
      document.activeElement.click();
      return;
    }
    const keys = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter' };
    if (keys[message.key]) document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: keys[message.key], bubbles: true }));
    if (message.key === 'back') window.chilko.sendCommand({ type: 'home' });
  }
});

