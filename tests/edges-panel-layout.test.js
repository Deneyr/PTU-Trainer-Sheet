const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('Edge acquisition control remains above the growing category list', () => {
  const panel = html.match(/<section class="panel build-panel edges-panel"[\s\S]*?<\/section>/)?.[0];
  assert.ok(panel, 'Edges panel exists');
  assert.ok(panel.indexOf('id="edgesAddControl"') < panel.indexOf('id="edgesList"'), 'picker must precede the Edge list');
  assert.ok(panel.indexOf('id="edgesValidation"') < panel.indexOf('id="edgesTabs"'), 'what is wrong is above the tabs, whatever the one opened (asked by the user)');
  assert.ok(panel.indexOf('id="edgesTabs"') < panel.indexOf('id="edgesAddControl"'));
  assert.match(panel, /<span class="edge-slot-count" id="edgeSlotCount">4 AVAILABLE<\/span>/);
});

test('General Features and Edges show panel validation before their acquisition controls', () => {
  const features = html.match(/<section class="panel build-panel general-features-panel"[\s\S]*?<\/section>/)?.[0];
  const edges = html.match(/<section class="panel build-panel edges-panel"[\s\S]*?<\/section>/)?.[0];
  assert.ok(features && edges, 'both panels exist');
  assert.ok(features.indexOf('id="featuresValidation"') < features.indexOf('id="featuresAddControl"'));
  assert.ok(edges.indexOf('id="edgesValidation"') < edges.indexOf('id="edgesAddControl"'));
});

test('General Feature capacity badge mirrors the Edge available-slot badge', () => {
  const panel = html.match(/<section class="panel build-panel general-features-panel"[\s\S]*?<\/section>/)?.[0];
  assert.ok(panel, 'General Features panel exists');
  assert.match(panel, /<h2>General Features <span class="feature-slot-count" id="featureSlotCount">4 \+ 1 TRAINING<\/span><\/h2>/);
  assert.match(panel, /<span class="section-code">GENERAL FEATURE CATALOGUE<\/span>/);
  assert.ok(panel.indexOf('featureSlotCount') < panel.indexOf('GENERAL FEATURE CATALOGUE'), 'capacity badge sits beside the title, not in the catalogue label position');
});
