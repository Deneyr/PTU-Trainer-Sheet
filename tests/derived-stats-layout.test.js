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
  const combatStart = html.indexOf('<section class="panel attributes-panel combat-card"');
  const stackStart = html.indexOf('<div class="identity-stack">');
  const stackClose = html.indexOf('</div>\n\n      <section class="panel attributes-panel combat-card"', stackStart);
  assert.ok(stackStart >= 0 && identityStart > stackStart && identityClose > identityStart);
  assert.ok(derivedStart > identityClose && derivedClose > derivedStart);
  assert.ok(stackClose > derivedClose);
  assert.ok(combatStart > derivedClose);
  assert.match(html.slice(derivedStart, derivedClose), /id="derivedGrid"/);
  assert.match(css, /\.identity-stack\{[^}]*grid-column:1;grid-row:1;display:flex;flex-direction:column;gap:8px/);
  assert.match(css, /\.derived-panel\{width:100%;margin:0/);
  assert.match(html, /SHEET v0\.4\.133/);
});

test('Promoted HUD panels retain standalone card styling without generic panel overlays', () => {
  assert.match(css, /\.dashboard\[data-active-tab="trainerHud"\] \.combat-card\{[^}]*background:#303c47/);
  assert.match(css, /\.dashboard\[data-active-tab="trainerHud"\] \.skill-matrix-card\{[^}]*background:#34424d/);
  assert.match(css, /\.combat-card:before,[\s\S]*?\.skill-matrix-card:before,[\s\S]*?\.derived-panel:before\{display:none\}/);
});

test('COMBAT PROFILE and SKILLS & EDGES wrappers are removed; their child panels are promoted', () => {
  assert.doesNotMatch(html, /<h2>COMBAT PROFILE<\/h2>/);
  assert.doesNotMatch(html, /<h2>SKILLS &amp; EDGES<\/h2>/);
  assert.match(html, /<section class="panel attributes-panel combat-card"[^>]*>[\s\S]*?<div class="card-title">COMBAT STATS<\/div>/);
  assert.match(html, /<section class="panel skills-panel skill-matrix-card"[^>]*>[\s\S]*?<div class="card-title">SKILL MATRIX<\/div>/);
  assert.doesNotMatch(html, /<div class="combat-card">/);
  assert.doesNotMatch(html, /<div class="skill-matrix-card">/);
});
