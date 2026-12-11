const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

test('panelStyle1 and panelStyle2 remain applied to the requested panels', () => {
  assert.match(css, /\.dashboard\[data-active-tab="skillsAndEdges"\] \.edges-panel,[\s\S]*?\.dashboard\[data-active-tab="itemsGear"\] \.resources-panel\{[\s\S]*?linear-gradient\(180deg,#303c47 0%,#2d3944 100%\) !important/);
  assert.match(css, /\.dashboard\[data-active-tab="partyManagement"\] \.party-panel/);
  assert.match(css, /\.dashboard\[data-active-tab="trainerHud"\] \.party-panel\{[\s\S]*?background:#303c47;border:1px solid #5c6973/);
  assert.match(html, /id="partyManagement"[^>]*data-tab-panel="trainerHud partyManagement"/);
  assert.match(html, /class="roster-completion"[^>]*aria-label="0 of 6 team slots filled"/);
  assert.doesNotMatch(html, /<span class="slot-state">STANDBY<\/span>/);
  assert.doesNotMatch(html, /<span class="section-code">0 \/ 6<\/span>/);
  assert.match(html, /class="roster-emblem"[^>]*aria-hidden="true"/);
});
