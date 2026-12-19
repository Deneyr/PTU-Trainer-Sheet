const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

test('existing panel styles remain intact and the Pokémon workspace uses its independent cards', () => {
  assert.match(css, /\.dashboard\[data-active-tab="skillsAndEdges"\] \.edges-panel,[\s\S]*?\.dashboard\[data-active-tab="partyManagement"\] \.party-panel\{[\s\S]*?linear-gradient\(180deg,#303c47 0%,#2d3944 100%\) !important/);
  assert.match(html, /id="partyManagement"[^>]*data-tab-panel="partyManagement"/);
  assert.match(css, /\.pokemon-party-card\{min-width:0;overflow:hidden;background:#303c47;border:1px solid #5c6973;border-radius:9px/);
});
