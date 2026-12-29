const hostField = document.getElementById('host');
const tokenField = document.getElementById('pair-token');
const textInput = document.getElementById('text-input');
const status = document.getElementById('status');
const message = document.getElementById('message');
let socket;
const params = new URLSearchParams(location.search);
const token = params.get('token') || localStorage.getItem('chilko-pair-token') || '';
const fromLanPage = location.protocol === 'http:' && location.pathname.startsWith('/remote/') && !location.hostname.endsWith('github.io');
const port = fromLanPage ? (location.port || '80') : (localStorage.getItem('chilko-port') || '8787');
hostField.value = fromLanPage ? location.hostname : (localStorage.getItem('chilko-host') || '');
tokenField.value = token;
document.getElementById('server-port').textContent = port;
if (fromLanPage) localStorage.setItem('chilko-port', port);
if (params.get('token')) localStorage.setItem('chilko-pair-token', token);

function setStatus(connected, label) {
  status.classList.toggle('connected', connected);
  status.querySelector('span').textContent = label;
}
function connect() {
  const host = hostField.value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const addressParts = host.split('.').map(Number);
  if (addressParts.length !== 4 || addressParts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) { message.textContent = 'Saisissez une adresse IPv4 valide.'; return; }
  const pairingToken = tokenField.value.trim();
  if (!pairingToken) { message.textContent = 'Saisissez le jeton affiché sur Chilko TV.'; return; }
  localStorage.setItem('chilko-host', host);
  localStorage.setItem('chilko-port', port);
  localStorage.setItem('chilko-pair-token', pairingToken);
  if (location.protocol === 'https:') {
    location.assign(`http://${host}:${port}/remote/index.html?token=${encodeURIComponent(pairingToken)}`);
    return;
  }
  if (socket) socket.close();
  setStatus(false, 'Connexion…');
  message.textContent = '';
  socket = new WebSocket(`ws://${host}:${port}/ws?token=${encodeURIComponent(pairingToken)}`);
  socket.addEventListener('open', () => { setStatus(true, 'Connecté'); message.textContent = ''; });
  socket.addEventListener('close', () => setStatus(false, 'Déconnecté'));
  socket.addEventListener('error', () => { setStatus(false, 'Déconnecté'); message.textContent = 'Connexion impossible. Vérifiez le Wi-Fi, l’adresse et le pare-feu.'; });
  socket.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    if (data.type === 'error') message.textContent = data.message;
  });
}
function send(payload) {
  if (!socket || socket.readyState !== WebSocket.OPEN) { message.textContent = 'Connectez d’abord la télécommande au PC.'; return; }
  socket.send(JSON.stringify(payload));
}
document.getElementById('connect').addEventListener('click', connect);
hostField.addEventListener('keydown', (event) => { if (event.key === 'Enter') connect(); });
tokenField.addEventListener('keydown', (event) => { if (event.key === 'Enter') connect(); });
document.querySelectorAll('[data-key]').forEach((button) => button.addEventListener('click', () => {
  const key = button.dataset.key;
  if (key === 'home') send({ type: 'home' });
  else send({ type: 'key', key });
}));
document.querySelectorAll('[data-media]').forEach((button) => button.addEventListener('click', () => send({ type: 'media', action: button.dataset.media })));
document.querySelectorAll('[data-launch]').forEach((button) => button.addEventListener('click', () => send({ type: 'launch', id: button.dataset.launch })));
document.getElementById('text-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = textInput.value;
  if (!text.trim()) return;
  send({ type: 'type_text', text });
  textInput.value = '';
  textInput.blur();
});
if (hostField.value && token) connect();
