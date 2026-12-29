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

const keys = {
  up: 'UP',
  down: 'DOWN',
  left: 'LEFT',
  right: 'RIGHT',
  ok: 'ENTER',
  back: 'ESC'
};

function getServiceUrl(id, url) {
  const destination = services[id] || url;
  try {
    const parsed = new URL(destination);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function getKeyEvents(key) {
  const keyCode = keys[key];
  return keyCode ? [{ type: 'keyDown', keyCode }, { type: 'keyUp', keyCode }] : null;
}

module.exports = { getServiceUrl, getKeyEvents, serviceIds: Object.keys(services) };
