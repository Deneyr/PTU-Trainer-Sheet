'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('every displayed or declared version matches package.json', () => {
  const { version } = JSON.parse(read('package.json')), lock = JSON.parse(read('package-lock.json'));
  assert.deepEqual([lock.version, lock.packages[''].version], [version, version]);
  assert.deepEqual([...read('index.html').matchAll(/SHEET v([\d.]+)/g)].map(match => match[1]), [version, version]);
  assert.equal(read('CHANGELOG.md').match(/^## v([\d.]+)/)[1], version, 'the latest changelog entry is this version');
});
