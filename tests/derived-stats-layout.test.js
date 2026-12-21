const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');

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
  // How Power is worked out is in its rules window, which a finger can open too (Core p. 16).
  assert.match(html.slice(capabilitiesStart, capabilitiesClose), /data-capability-rules="power"/);
  assert.doesNotMatch(html.slice(capabilitiesStart, capabilitiesClose), / title="/);
  assert.doesNotMatch(html.slice(capabilitiesStart, capabilitiesClose), /<small>/);
});

test('the Skill Matrix comes before the summary of the build', () => {
  const matrixStackStart = html.indexOf('<div class="skill-matrix-stack">');
  const matrixStart = html.indexOf('<section class="panel skill-matrix-card"', matrixStackStart);
  const summaryStart = html.indexOf('<section class="panel hud-build-summary"', matrixStackStart);
  assert.ok(matrixStackStart >= 0 && matrixStart > matrixStackStart && summaryStart > matrixStart);
});

test('COMBAT PROFILE and SKILLS & EDGES wrappers are removed; their child panels are promoted', () => {
  assert.doesNotMatch(html, /<h2>COMBAT PROFILE<\/h2>/);
  assert.doesNotMatch(html, /<h2>SKILLS &amp; EDGES<\/h2>/);
  assert.match(html, /<section class="panel attributes-panel combat-card"[^>]*>[\s\S]*?<div class="card-title">COMBAT STATS<\/div>/);
  assert.match(html, /<section class="panel skill-matrix-card"[^>]*>[\s\S]*?<div class="card-title">SKILL MATRIX<\/div>/);
  assert.doesNotMatch(html, /<div class="combat-card">/);
  assert.doesNotMatch(html, /<div class="skill-matrix-card">/);
});

test('the single Skill Matrix is shown below Trainer Identity in Skills & Edges', () => {
  const matrixPanels = html.match(/<section class="panel skill-matrix-card"/g) || [];
  const leftColumnStart = html.indexOf('<div class="skills-identity-column">');
  const identityStackStart = html.indexOf('<div class="identity-stack">', leftColumnStart);
  const matrixStart = html.indexOf('<section class="panel skill-matrix-card"', leftColumnStart);
  const leftColumnClose = html.indexOf('</div>\n\n      <section class="panel attributes-panel combat-card"', matrixStart);
  assert.equal(matrixPanels.length, 1, 'Skill Matrix is not duplicated');
  assert.match(html, /<section class="panel skill-matrix-card" data-tab-panel="trainerHud skillsAndEdges">/);
  assert.ok(leftColumnStart >= 0 && identityStackStart > leftColumnStart);
  assert.ok(matrixStart > identityStackStart && leftColumnClose > matrixStart);
});
