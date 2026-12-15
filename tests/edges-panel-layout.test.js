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
  assert.ok(panel.indexOf('id="edgesValidation"') < panel.indexOf('id="edgesAddControl"'), 'validation must precede the Edge picker');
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


test('General Features and Edges show panel validation before their acquisition controls', () => {
  const features = html.match(/<section class="panel general-features-panel"[\s\S]*?<\/section>/)?.[0];
  const edges = html.match(/<section class="panel edges-panel"[\s\S]*?<\/section>/)?.[0];
  assert.ok(features && edges, 'both panels exist');
  assert.ok(features.indexOf('id="featuresValidation"') < features.indexOf('id="featuresAddControl"'));
  assert.ok(edges.indexOf('id="edgesValidation"') < edges.indexOf('id="edgesAddControl"'));
  assert.match(app, /\(type==='features'\|\|type==='edges'\)\?\$\(type\+'Validation'\)/);
  assert.match(css, /#featuresValidation:not\(:empty\),\.edges-panel>#edgesValidation:not\(:empty\)/);
});

test('General Feature capacity badge mirrors the Edge available-slot badge', () => {
  const panel = html.match(/<section class="panel general-features-panel"[\s\S]*?<\/section>/)?.[0];
  assert.ok(panel, 'General Features panel exists');
  assert.match(panel, /<h2>General Features <span class="feature-slot-count" id="featureSlotCount">4 \+ 1 TRAINING<\/span><\/h2>/);
  assert.match(panel, /<span class="section-code">GENERAL FEATURE CATALOGUE<\/span>/);
  assert.ok(panel.indexOf('featureSlotCount') < panel.indexOf('GENERAL FEATURE CATALOGUE'), 'capacity badge sits beside the title, not in the catalogue label position');
  assert.match(css, /\.general-features-panel \.feature-slot-count\{[\s\S]*border:1px solid #c5a16e[\s\S]*background:linear-gradient\(145deg,#665238/);
  assert.match(css, /\.general-features-panel \.feature-slot-count\{[\s\S]*font:800 10px\/1 var\(--mono\)/);
  assert.match(css, /\.general-features-panel \.section-head h2\{display:flex;align-items:center;flex-wrap:wrap/);
});

test('no later rule cancels the single column used below 900px', () => {
  const after = css.slice(css.indexOf('@media(max-width:900px){#edgesList{column-count:1}') + 1);
  assert.doesNotMatch(after, /#edgesList\{[^}]*column-count:[2-9]/);
  assert.doesNotMatch(after, /#edgesList \.skill-edge-(?:chain-list|other \.edge-category-cards)\{[^}]*repeat\(2/);
});
