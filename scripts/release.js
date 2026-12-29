const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const bump = process.argv[2] || 'patch';
if (!['patch', 'minor', 'major'].includes(bump)) {
  throw new Error('Usage: npm run release -- [patch|minor|major]');
}

const branch = execFileSync('git', ['branch', '--show-current'], { cwd: root, encoding: 'utf8' }).trim();
if (branch !== 'main') throw new Error(`Create releases from main (current branch: ${branch || 'detached HEAD'}).`);
const status = execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
if (status.trim()) throw new Error('Commit or stash all changes before creating a release.');

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execFileSync(npm, [
  'version',
  bump,
  '--message',
  'Release v%s\n\nCo-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>'
], { cwd: root, stdio: 'inherit' });
execFileSync('git', ['push', 'origin', 'HEAD', '--follow-tags'], { cwd: root, stdio: 'inherit' });
