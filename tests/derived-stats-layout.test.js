const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

test('Derived Stats is a separate sibling panel directly below Trainer Identity', () => {
  const identityStart = html.indexOf('<section class="panel identity-panel"');
  const identityClose = html.indexOf('</section>', identityStart);
  const derivedStart = html.indexOf('<section class="panel derived-card-panel derived-panel"');
  const derivedClose = html.indexOf('</section>', derivedStart);
  const capabilitiesStart = html.indexOf('<section class="panel derived-card-panel capabilities-panel"');
  const capabilitiesClose = html.indexOf('</section>', capabilitiesStart);
  const combatStart = html.indexOf('<section class="panel attributes-panel combat-card"');
  const stackStart = html.indexOf('<div class="identity-stack">');
  const stackClose = html.indexOf('</div>\n\n      <section class="panel attributes-panel combat-card"', stackStart);
  assert.ok(stackStart >= 0 && identityStart > stackStart && identityClose > identityStart);
  assert.ok(derivedStart > identityClose && derivedClose > derivedStart);
  assert.ok(capabilitiesStart > derivedClose && capabilitiesClose > capabilitiesStart);
  assert.ok(stackClose > capabilitiesClose);
  assert.ok(combatStart > capabilitiesClose);
  assert.match(html.slice(derivedStart, derivedClose), /id="derivedGrid"/);
  assert.match(html.slice(capabilitiesStart, capabilitiesClose), /id="capabilityPower"/);
  assert.match(html.slice(capabilitiesStart, capabilitiesClose), /title="Base 4; \+1 at Adept Athletics and \+1 at Expert Combat\."/);
  assert.doesNotMatch(html.slice(capabilitiesStart, capabilitiesClose), /<small>/);
  assert.match(css, /\.identity-stack\{[^}]*display:grid;grid-template-columns:minmax\(0,2fr\) minmax\(0,1fr\);gap:8px/);
  assert.match(css, /\.identity-panel\{grid-column:1\/-1\}/);
  assert.match(css, /\.derived-panel\{width:100%;margin:0/);
  assert.match(css, /@container \(max-width: 360px\)/);
  assert.match(html, /SHEET v0\.4\.133/);
});

test('Promoted HUD panels retain standalone card styling without generic panel overlays', () => {
  const matrixStackStart = html.indexOf('<div class="skill-matrix-stack">');
  const matrixStart = html.indexOf('<section class="panel skills-panel skill-matrix-card"', matrixStackStart);
  const summaryStart = html.indexOf('<section class="panel hud-build-summary"', matrixStackStart);
  assert.match(css, /\.dashboard\[data-active-tab="trainerHud"\] \.combat-card\{[^}]*background:#303c47/);
  assert.match(css, /:is\(\.dashboard\[data-active-tab="trainerHud"\],\.dashboard\[data-active-tab="skillsAndEdges"\]\) \.skill-matrix-card\{[^}]*background:#34424d/);
  assert.ok(matrixStackStart >= 0 && matrixStart > matrixStackStart && summaryStart > matrixStart);
  assert.match(css, /\.dashboard\[data-active-tab="trainerHud"\] \.skill-matrix-stack\{\s*grid-column:3;grid-row:1;display:flex;flex-direction:column;gap:8px/);
  assert.match(css, /\.combat-card:before,[\s\S]*?\.skill-matrix-card:before,[\s\S]*?\.derived-panel:before\{display:none\}/);
});

test('Skill Matrix rank controls keep the Trainer HUD styling in Skills & Edges', () => {
  assert.match(css, /:is\(\.dashboard\[data-active-tab="trainerHud"\],\.dashboard\[data-active-tab="skillsAndEdges"\]\) \.skill-row \.skill-rank-meter\{/);
  assert.match(css, /:is\(\.dashboard\[data-active-tab="trainerHud"\],\.dashboard\[data-active-tab="skillsAndEdges"\]\) \.skill-rank-segment\{/);
});

test('COMBAT PROFILE and SKILLS & EDGES wrappers are removed; their child panels are promoted', () => {
  assert.doesNotMatch(html, /<h2>COMBAT PROFILE<\/h2>/);
  assert.doesNotMatch(html, /<h2>SKILLS &amp; EDGES<\/h2>/);
  assert.match(html, /<section class="panel attributes-panel combat-card"[^>]*>[\s\S]*?<div class="card-title">COMBAT STATS<\/div>/);
  assert.match(html, /<section class="panel skills-panel skill-matrix-card"[^>]*>[\s\S]*?<div class="card-title">SKILL MATRIX<\/div>/);
  assert.doesNotMatch(html, /<div class="combat-card">/);
  assert.doesNotMatch(html, /<div class="skill-matrix-card">/);
});

test('the single Skill Matrix is shown below Trainer Identity in Skills & Edges', () => {
  const matrixPanels = html.match(/<section class="panel skills-panel skill-matrix-card"/g) || [];
  const leftColumnStart = html.indexOf('<div class="skills-identity-column">');
  const identityStackStart = html.indexOf('<div class="identity-stack">', leftColumnStart);
  const matrixStart = html.indexOf('<section class="panel skills-panel skill-matrix-card"', leftColumnStart);
  const leftColumnClose = html.indexOf('</div>\n\n      <section class="panel attributes-panel combat-card"', matrixStart);
  assert.equal(matrixPanels.length, 1, 'Skill Matrix is not duplicated');
  assert.match(html, /<section class="panel skills-panel skill-matrix-card" data-tab-panel="trainerHud skillsAndEdges">/);
  assert.ok(leftColumnStart >= 0 && identityStackStart > leftColumnStart);
  assert.ok(matrixStart > identityStackStart && leftColumnClose > matrixStart);
  assert.match(css, /\.dashboard\[data-active-tab="skillsAndEdges"\] \.skills-identity-column\{\s*grid-column:1;grid-row:1;display:flex;flex-direction:column/);
  assert.match(css, /\.dashboard\[data-active-tab="skillsAndEdges"\] \.skills-grid,\s*\.dashboard\[data-active-tab="skillsAndEdges"\] \.skill-category-items\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /\.dashboard\[data-active-tab="skillsAndEdges"\] \.edges-panel\{grid-column:2;grid-row:1\}/);
  assert.match(css, /\.skills-identity-column\{display:contents\}/);
  assert.match(css, /\.dashboard\[data-active-tab="trainerHud"\] \.skill-matrix-card/);
  assert.match(css, /@media\(max-width:900px\)\{\s*\.dashboard\[data-active-tab="trainerHud"\] \.combat-card\{grid-column:1\/-1;grid-row:2\}\s*\.dashboard\[data-active-tab="trainerHud"\] \.skill-matrix-stack\{grid-column:1\/-1;grid-row:3\}/);
});
