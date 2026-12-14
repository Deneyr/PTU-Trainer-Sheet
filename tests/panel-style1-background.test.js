const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const css = fs.readFileSync(path.join(__dirname, '../styles.css'), 'utf8');

test('panelStyle1 keeps Classes & Class Features untouched beside the new Pokémon workspace', () => {
  const referenceGradient = 'linear-gradient(180deg,#303c47 0%,#2d3944 100%)';
  assert.ok(css.includes('background:linear-gradient(180deg,#303c47 0%,#2d3944 100%) !important'), 'the shared shell treatment is preserved without targeting the reference panel');
  const marker = '/* v0.4.126 — make the three secondary panels match the current Classes & Class Features shell exactly. */';
  const secondaryRules = css.slice(css.indexOf(marker));
  assert.ok(secondaryRules.includes('.dashboard[data-active-tab="skillsAndEdges"] .edges-panel,\n.dashboard[data-active-tab="partyManagement"] .party-panel,\n.dashboard[data-active-tab="itemsGear"] .resources-panel{\n  ' + 'background:' + referenceGradient));
  assert.match(css, /\.pokemon-party-card\{min-width:0;overflow:hidden;background:#303c47;border:1px solid #5c6973;border-radius:9px/);
  assert.doesNotMatch(secondaryRules, /\.dashboard\[data-active-tab="trainerClasses"\] \.classes-build-panel/);
  assert.doesNotMatch(css, /--panel-style1-background/);
});
