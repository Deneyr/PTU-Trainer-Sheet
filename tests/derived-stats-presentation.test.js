const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = require('./helpers/app-source.js');

test('Derived Stats uses consistent labeled metric groups', () => {
  for (const label of ['EVASION', 'MOVEMENT', 'RANGE', 'Physical', 'Special', 'Speed', "metric('overland'", "metric('swim'", "metric('high-jump'", "metric('long-jump'", 'Throwing']) {
    assert.ok(app.includes(label), `Missing Derived Stats label: ${label}`);
  }
});

test('Capabilities shows the computed Trainer Power value', () => {
  assert.match(app, /capabilityPower'\)\.textContent=String\(power\)/);
  assert.match(app, /\{power,[^}]*\}=trainerCapabilities\(\)/);
});
