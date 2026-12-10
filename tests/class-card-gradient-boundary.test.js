const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const css = fs.readFileSync('styles.css', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('class-card decoration is confined to the header and cannot overlap descriptions', () => {
  // The old card-level pseudo-element was 104px tall while the header was shorter.
  assert.doesNotMatch(css, /\.classes-build-panel\s+\.class-entry-card:before\s*\{/i);
  assert.doesNotMatch(css, /\.classes-build-panel\s+\.class-entry-card::before\s*\{/i);
  assert.match(css, /\.classes-build-panel\s+\.class-entry-header:before\s*\{[\s\S]*?width:3px\s*!important/);
  assert.match(css, /\.classes-build-panel\s+\.class-entry-header:after\s*\{display:none\s*!important\}/);
  assert.match(css, /\.classes-build-panel\s+\.class-card-description\s*\{[\s\S]*?color:/);
  assert.match(html, /SHEET v0\.4\.122/);
});
