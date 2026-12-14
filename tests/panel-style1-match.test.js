const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const dist = fs.readFileSync(path.join(__dirname, '..', 'dist', 'styles.css'), 'utf8');

test('Edges and Items & Gear retain the panelStyle1 outer treatment beside the new party workspace', () => {
  const selectors = [
    '.dashboard[data-active-tab="skillsAndEdges"] .edges-panel',
    '.dashboard[data-active-tab="itemsGear"] .resources-panel',
  ];
  for (const selector of selectors) assert.ok(css.includes(selector), `missing ${selector}`);
  for (const declaration of [
    'background:linear-gradient(180deg,#303c47 0%,#2d3944 100%) !important',
    'border:1px solid #5c6973 !important',
    'border-radius:9px !important',
    'box-shadow:0 3px 8px #1118204d,inset 0 1px #ffffff12 !important',
    'border-bottom:1px solid #64717b !important',
    'color:#f1f3f4 !important',
    'color:#b2bec5 !important',
    'background:#28343e !important',
  ]) assert.ok(css.includes(declaration), `missing ${declaration}`);
  assert.match(css, /\.pokemon-party-card\{min-width:0;overflow:hidden;background:#303c47;border:1px solid #5c6973;border-radius:9px/);
  assert.equal(dist, css, 'built stylesheet must match source stylesheet');
});
