const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

test('Derived Stats uses consistent labeled metric groups', () => {
  for (const label of ['EVASION', 'MOVEMENT', 'RANGE', 'Physical', 'Special', 'Speed', "metric('overland'", "metric('swim'", "metric('high-jump'", "metric('long-jump'", 'Throwing']) {
    assert.ok(app.includes(label), `Missing Derived Stats label: ${label}`);
  }
  assert.match(css, /derived-group\{\s*display:grid;grid-template-columns:74px minmax\(0,1fr\)/);
  assert.match(css, /derived-metric\{\s*grid-template-columns:minmax\(0,68px\) 2\.8em;justify-content:start;column-gap:5px/);
  assert.match(css, /derived-metric span\{\s*font-size:12px/);
  assert.match(css, /derived-metric b\{\s*min-width:2\.4em;text-align:right;font-size:17px;font-variant-numeric:tabular-nums/);
  assert.match(css, /derived-group-title\{\s*align-self:stretch;display:flex;align-items:center;justify-content:flex-start/);
  assert.match(css, /border-left:2px solid #d99a5c/);
});

test('Capabilities shows the computed Trainer Power value', () => {
  assert.match(app, /capabilityPower'\)\.textContent=String\(power\)/);
  assert.match(app, /\{power,[^}]*\}=trainerCapabilities\(\)/);
  assert.match(css, /\.capability-metric\{[\s\S]*grid-template-columns:minmax\(0,1fr\) max-content/);
});

test('Narrow Derived Stats cards keep category labels beside full-height metrics', () => {
  assert.match(css, /@container \(max-width: 360px\)[\s\S]*?grid-template-columns:minmax\(46px,\.7fr\) minmax\(0,1fr\)/);
  assert.match(css, /@container \(max-width: 276px\)[\s\S]*?\.derived-panel,[\s\S]*?\.capabilities-panel\{grid-column:1\/-1\}/);
  assert.match(css, /\.identity-stack\{\s*display:grid;grid-template-columns:minmax\(0,2fr\) minmax\(0,1fr\)/);
  assert.match(css, /derived-group-title\{[\s\S]*font-size:12px/);
  assert.match(css, /derived-metric span\{[\s\S]*font-size:12px;line-height:1\.15/);
});

test('Combat Stats height is content-driven and top-aligned independently', () => {
  assert.match(css, /\.dashboard\[data-active-tab="trainerHud"\] \.combat-card\{align-self:start;height:max-content;min-height:0\}/);
});


test('HUD panel headings share Derived Stats typography and Active Features shares Combat Stats card styling', () => {
  for (const selector of ['.combat-card>.card-title', '.skill-matrix-card>.card-title', '.hud-build-summary>.card-title', '.derived-panel>.card-title', '.capabilities-panel>.card-title']) {
    assert.ok(css.includes(selector), `Missing shared heading selector: ${selector}`);
  }
  assert.match(css, /\.hud-build-summary\{\s*padding:0;background:#303c47;border:1px solid #5c6973;border-radius:9px/);
  assert.match(css, /derived-metric\{\s*grid-template-columns:minmax\(0,68px\) 2\.8em;justify-content:start;column-gap:5px/);
});
