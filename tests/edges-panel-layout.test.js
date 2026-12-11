const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

test('Edge acquisition control remains above the growing category list', () => {
  const panel = html.match(/<section class="panel edges-panel"[\s\S]*?<\/section>/)?.[0];
  assert.ok(panel, 'Edges panel exists');
  assert.ok(panel.indexOf('id="edgesAddControl"') < panel.indexOf('id="edgesList"'), 'picker must precede the Edge list');
  assert.ok(panel.indexOf('id="edgesList"') < panel.indexOf('id="edgesValidation"'), 'validation remains below the category list');
  assert.match(panel, /<span class="edge-slot-count" id="edgeSlotCount">4 AVAILABLE<\/span>/);
  assert.match(app, /edgeLabel\.textContent=`\$\{p\.edges\} AVAILABLE`/);
});

test('Shorter Edge categories are rendered before the full-width Skill Edges section', () => {
  assert.match(app, /const categories=\['Crafting','Pokémon Training','Combat','Other','Skill'\]/);
  assert.match(css, /#edgesList\{display:block;column-count:2;column-gap:13px;column-fill:balance/);
  assert.match(css, /#edgesList>\.edge-category-skill\{display:block;column-span:all;width:100%/);
  assert.match(css, /break-inside:avoid/);
  assert.match(css, /@media\(max-width:900px\)\{#edgesList\{column-count:1\}/);
});

test('Skill Edges contains the Skill tracks directly with balanced parent padding', () => {
  assert.doesNotMatch(app, /skill-edge-content|skill-edge-overview|SKILL PROGRESSION TRACKS/);
  assert.match(app, /class=\"skill-edge-chain-list\">\$\{skillGroups\}/);
  assert.match(css, /#edgesList>\.edge-category-skill>\.edge-category-cards\{display:block;padding:20px 21px 22px/);
  assert.match(css, /#edgesList \.skill-edge-chain-list\{gap:14px;align-items:stretch\}/);
  assert.match(css, /#edgesList \.skill-edge-chain>header\{min-height:43px/);
  assert.match(css, /#edgesList \.skill-edge-chain-track\{gap:9px/);
  assert.match(css, /@media\(max-width:620px\)[\s\S]*#edgesList>\.edge-category-skill>\.edge-category-cards\{padding:13px 12px 15px/);
});

test('Available Edge slots retain their distinct title badge treatment', () => {
  assert.match(css, /\.edges-panel \.edge-slot-count\{[\s\S]*border:1px solid #c5a16e/);
  assert.match(css, /\.edges-panel \.edge-slot-count\{[\s\S]*background:linear-gradient\(/);
});
