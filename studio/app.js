function el(id) { return document.getElementById(id); }
async function renderGames() {
  const catalog = await studio.catalog();
  const grid = el('game-grid');
  grid.replaceChildren();
  (catalog.games || []).forEach((game) => {
    const card = document.createElement('article');
    card.className = 'game-card';
    card.innerHTML = `<img src="../games/${encodeURIComponent(game.id)}/${encodeURIComponent(game.icon || 'icon.png')}" onerror="this.style.opacity=.15"><h3>${game.name}</h3><select><option>Foot</option><option>Drama</option><option>Course</option><option>Arcade</option><option>Réflexion</option><option>Autres</option></select><button>Supprimer</button>`;
    const select = card.querySelector('select');
    select.value = game.category || 'Autres';
    select.addEventListener('change', () => studio.saveCategory(game.id, select.value));
    card.querySelector('button').addEventListener('click', async () => { await studio.removeGame(game.id); renderGames(); });
    grid.append(card);
  });
}
el('import').addEventListener('click', async () => {
  const result = await studio.importGame();
  if (result.ok) renderGames();
});
document.querySelectorAll('[data-tab]').forEach((button) => button.addEventListener('click', () => {
  document.querySelectorAll('main > section').forEach((section) => section.hidden = true);
  el(button.dataset.tab).hidden = false;
  document.querySelectorAll('nav button').forEach((item) => item.classList.remove('active'));
  button.classList.add('active');
}));
const themes = {
  christmas: { id: 'christmas', colors: { primary: '#e35d78', background: '#150a12' } },
  newyear: { id: 'newyear', colors: { primary: '#d2b56b', background: '#11101d' } },
  tabaski: { id: 'tabaski', colors: { primary: '#73bd83', background: '#08140e' } },
  default: { id: 'default', colors: { primary: '#8c72ff', background: '#080a12' } }
};
document.querySelectorAll('[data-theme]').forEach((button) => button.addEventListener('click', () => studio.applyTheme(themes[button.dataset.theme])));
async function renderVersions() {
  const versions = await studio.versions();
  el('windows-version').textContent = `v${versions.windows}`;
  el('remote-version').textContent = `v${versions.remote}`;
}
document.querySelectorAll('[data-bump]').forEach((button) => button.addEventListener('click', async () => {
  await studio.bump(button.dataset.kind, button.dataset.bump);
  renderVersions();
}));
renderGames();
renderVersions();
