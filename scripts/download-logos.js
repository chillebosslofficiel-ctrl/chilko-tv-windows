const fs = require('node:fs/promises');
const path = require('node:path');

const logos = {
  youtube: 'youtube.com',
  netflix: 'netflix.com',
  prime: 'primevideo.com',
  disney: 'disneyplus.com',
  twitch: 'twitch.tv',
  pluto: 'pluto.tv',
  apple: 'tv.apple.com',
  spotify: 'open.spotify.com'
};
const destinations = [
  path.join(__dirname, '..', 'renderer', 'assets', 'logos'),
  path.join(__dirname, '..', 'remote', 'assets', 'logos')
];

async function downloadLogo([name, domain]) {
  const iconUrl = `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(`https://${domain}`)}&sz=128`;
  const response = await fetch(iconUrl, { headers: { 'user-agent': 'Chilko TV logo asset downloader' } });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) {
    throw new Error(`Failed to download ${name} favicon: HTTP ${response.status}`);
  }
  const image = Buffer.from(await response.arrayBuffer());
  if (image.length < 100) throw new Error(`Downloaded ${name} favicon is unexpectedly small.`);
  await Promise.all(destinations.map(async (directory) => {
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, `${name}.png`), image);
  }));
  console.log(`Downloaded ${name} favicon (${image.length} bytes).`);
}

Promise.all(Object.entries(logos).map(downloadLogo)).catch((error) => {
  console.error('Unable to update platform favicons:', error);
  process.exitCode = 1;
});
