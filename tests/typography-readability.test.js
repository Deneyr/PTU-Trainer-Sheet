const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const css = fs.readFileSync('styles.css', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('second readability pass keeps primary navigation and dense text comfortably legible', () => {
  assert.match(css, /\.system-nav a\{font-size:15px!important/);
  assert.match(css, /\.system-nav a\{font-size:13px!important;padding:0 9px\}/);
  assert.match(css, /\.skill-name\{font-size:13px!important/);
  assert.match(css, /\.tree-node-state\{font-size:11px!important/);
  assert.match(css, /\.tree-node-activation\{font-size:11px!important/);
  assert.match(css, /\.tree-node-note,\.tree-node-invalid-reason\{font-size:11px!important/);
  assert.match(css, /\.skill-edge-summary,\.skill-edge-invalid,\.skill-edge-entry \.validation-item\{font-size:13px!important/);
  assert.match(css, /\.tree-node\{height:156px!important/);
  assert.equal((app.match(/const nodeW=184,nodeH=156,gapX=44,gapY=18,padX=22,padY=24;/g) || []).length, 2);
  assert.match(app, /skill-dice[^>]*title="Roll this many d6 for the Skill Check"/);
  assert.doesNotMatch(html, /ROLL THE DISPLAYED d6 POOL FOR EACH SKILL CHECK/);
  assert.match(html, /SHEET v0\.4\.133/);
});


test('v0.4.113 Skill rank labels remain readable after the class-card correction', () => {
  assert.match(css, /\.skill-row \.skill-rank-readout\{[\s\S]*?font:600 11px\/1\.15 var\(--mono\)/);
  assert.match(css, /\.skill-row \.skill-rank-readout\{[\s\S]*?opacity:1/);
  assert.match(css, /\.classes-build-panel \.class-entry-header\{[\s\S]*?linear-gradient\(90deg/);
  assert.match(css, /\.classes-build-panel \.class-entry-header:before\{[\s\S]*?width:3px !important/);
  assert.match(css, /\.classes-build-panel \.class-entry-header:after\{display:none !important\}/);
  assert.match(html, /SHEET v0\.4\.133/);
});

test('narrow topbar content wraps without overlapping the section navigation', () => {
  assert.match(css, /@media\(max-width:800px\)\{\s*\.topbar\{\s*height:auto;min-height:0;flex-direction:column;align-items:stretch/);
  assert.match(css, /\.brand-title\{flex:1 1 auto;min-width:0;white-space:normal;overflow-wrap:anywhere;line-height:1\.1\}/);
  assert.match(css, /\.top-actions\{width:100%;min-width:0;flex-wrap:wrap;gap:5px\}/);
  assert.match(css, /\.top-actions \.version\{flex:0 0 100%;width:100%;margin:2px 0 0;white-space:normal\}/);
  assert.match(html, /<header class="topbar">[\s\S]*?<\/header>\s*<main class="shell">\s*<nav class="system-nav"/);
});
