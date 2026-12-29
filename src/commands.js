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
  back: 'ESC',
  menu: 'MENU',
  info: 'I',
  guide: 'G',
  search: 'F',
  channelUp: 'PAGEUP',
  channelDown: 'PAGEDOWN',
  volumeUp: 'VOLUMEUP',
  volumeDown: 'VOLUMEDOWN',
  mute: 'VOLUMEMUTE',
  playPause: 'MEDIA_PLAY_PAUSE',
  previous: 'MEDIA_PREV_TRACK',
  next: 'MEDIA_NEXT_TRACK',
  red: 'R',
  green: 'G',
  yellow: 'Y',
  blue: 'B',
  power: 'ESC'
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
  if (keyCode) return [{ type: 'keyDown', keyCode }, { type: 'keyUp', keyCode }];
  if (/^[0-9]$/.test(key)) return [{ type: 'keyDown', keyCode: key }, { type: 'keyUp', keyCode: key }];
  if (/^[a-zA-Z]$/.test(key)) return [{ type: 'keyDown', keyCode: key.toUpperCase() }, { type: 'keyUp', keyCode: key.toUpperCase() }];
  if (key === 'space') return [{ type: 'keyDown', keyCode: 'SPACE' }, { type: 'keyUp', keyCode: 'SPACE' }];
  if (key === 'enter') return [{ type: 'keyDown', keyCode: 'ENTER' }, { type: 'keyUp', keyCode: 'ENTER' }];
  if (key === 'escape') return [{ type: 'keyDown', keyCode: 'ESC' }, { type: 'keyUp', keyCode: 'ESC' }];
  return null;
}

module.exports = { getServiceUrl, getKeyEvents, serviceIds: Object.keys(services) };
