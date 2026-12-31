'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

for (const styles of ['styles.css', 'pdf.css']) test(`every class styled in ${styles} is used by the page`, () => {
  const code = read('index.html') + require('./helpers/app-source.js');
  // Class names completed at run time, such as `edge-category-${tone}`.
  const prefixes = [...new Set([...code.matchAll(/([\w-]+-)\$\{/g)].map(match => match[1]))];
  const css = read(styles).replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '').replace(/@import[^;]*;/g, '');
  const styled = new Set([...css.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map(match => match[1]));
  const unused = [...styled].filter(name => !code.includes(name) && !prefixes.some(prefix => name.startsWith(prefix)));
  assert.deepEqual(unused, []);
});
