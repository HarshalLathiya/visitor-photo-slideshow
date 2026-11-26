const test = require('node:test');
const assert = require('node:assert/strict');
const { generateCode, normalizeCode, hashCode } = require('../src/visitorCode');

test('generated codes look like XXXX-XXXX and are unique', () => {
  const codes = new Set();
  for (let i = 0; i < 1000; i++) {
    const c = generateCode();
    assert.match(c, /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    codes.add(c);
  }
  assert.equal(codes.size, 1000);
});

test('codes are normalized from sloppy input', () => {
  assert.equal(normalizeCode('k7qx-2m9p'), 'K7QX-2M9P');
  assert.equal(normalizeCode(' K7QX 2M9P '), 'K7QX-2M9P');
  assert.equal(normalizeCode('K7QX2M9P'), 'K7QX-2M9P');
  // O, I and L are read as 0, 1 and 1
  assert.equal(normalizeCode('OOOO-ILIL'), '0000-1111');
});

test('invalid codes are rejected', () => {
  for (const bad of ['', 'ABC', 'K7QX-2M9PX', 'UUUU-UUUU', 'K7Q!-2M9P', null, 42]) {
    assert.equal(normalizeCode(bad), null, String(bad));
  }
});

test('the hash is stable and does not contain the code', () => {
  const h = hashCode('K7QX-2M9P');
  assert.equal(h, hashCode('K7QX-2M9P'));
  assert.match(h, /^[0-9a-f]{64}$/);
});
