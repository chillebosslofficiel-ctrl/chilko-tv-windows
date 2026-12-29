const test = require('node:test');
const assert = require('node:assert/strict');
const { getKeyEvents, getServiceUrl } = require('../src/commands');

test('service shortcuts resolve to HTTPS pages and reject unsafe custom URLs', () => {
  assert.equal(getServiceUrl('youtube'), 'https://www.youtube.com/tv');
  assert.equal(getServiceUrl('custom', 'https://example.com/watch'), 'https://example.com/watch');
  assert.equal(getServiceUrl('custom', 'javascript:alert(1)'), null);
  assert.equal(getServiceUrl('custom', 'http://127.0.0.1/'), null);
});

test('direction and confirmation commands produce paired keyboard events', () => {
  assert.deepEqual(getKeyEvents('right'), [
    { type: 'keyDown', keyCode: 'RIGHT' },
    { type: 'keyUp', keyCode: 'RIGHT' }
  ]);
  assert.deepEqual(getKeyEvents('ok'), [
    { type: 'keyDown', keyCode: 'ENTER' },
    { type: 'keyUp', keyCode: 'ENTER' }
  ]);
  assert.deepEqual(getKeyEvents('back'), [
    { type: 'keyDown', keyCode: 'ESC' },
    { type: 'keyUp', keyCode: 'ESC' }
  ]);
  assert.equal(getKeyEvents('invalid'), null);
});
