'use strict';

// What every file of the application respects. A line that fits on the screen can be read and reviewed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const { appScripts } = require('../scripts/site-files.js');

const LIMIT = 150;

test('the lines of the application are short', () => {
  const longLines = appScripts.flatMap(file => fs.readFileSync(file, 'utf8').split('\n')
    .map((line, index) => line.length > LIMIT ? `${file}:${index + 1}` : '')
    .filter(Boolean));
  assert.deepEqual(longLines, [], `no line of app/ is over ${LIMIT} characters`);
});

test('no name of the shared scope is declared twice', () => {
  // The scripts share one scope: a second function of the same name silently replaces the first one, in its file too.
  const names = appScripts.flatMap(file => [...fs.readFileSync(file, 'utf8').matchAll(/^(?:async )?(?:function|const|let) ([\w$]+)/gm)].map(([, name]) => name));
  assert.ok(names.length > 500, 'the names are found');
  assert.deepEqual(names.filter((name, index) => names.indexOf(name) !== index), []);
});
