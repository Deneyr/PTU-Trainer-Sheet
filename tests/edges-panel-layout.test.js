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
});

test('General Features and Edges show panel validation before their acquisition controls', () => {
  const features = html.match(/<section class="panel build-panel general-features-panel"[\s\S]*?<\/section>/)?.[0];
  const edges = html.match(/<section class="panel build-panel edges-panel"[\s\S]*?<\/section>/)?.[0];
  assert.ok(features && edges, 'both panels exist');
  assert.ok(features.indexOf('id="featuresValidation"') < features.indexOf('id="featuresTabs"'), 'above the tabs, whatever the one opened');
  assert.ok(features.indexOf('id="featuresTabs"') < features.indexOf('id="featuresAddControl"'));
  assert.ok(edges.indexOf('id="edgesValidation"') < edges.indexOf('id="edgesAddControl"'));
});

test('the slots are in the heading of both panels, which has no other label (asked by the user)', () => {
  for (const [panel, slots] of [['general-features-panel', 'featuresSlots'], ['edges-panel', 'edgesSlots']]) {
    const [, head] = html.match(new RegExp(`build-panel ${panel}"[^>]*><div class="section-head">([\\s\\S]*?)<div id="${slots}" class="slot-gauges"></div></div>`)) || [];
    assert.ok(head, panel);
    assert.doesNotMatch(head, /<span/);
  }
});
